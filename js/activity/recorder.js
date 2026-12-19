// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global Synth, ErrorHandler, debugLog, _ */

/* exported doRecordButton, setupActivityRecorder */

let isExecuting = false; // Guard against re-entrant button clicks

/**
 * Calls _doRecordButton on the activity instance, guarded against
 * re-entrant invocations. isExecuting is reset by the recording flow
 * itself (inside saveFile / error paths) so subsequent recordings work.
 * @param {object} activity - The activity context.
 */
const doRecordButton = activity => {
    if (isExecuting) {
        return;
    }

    if (!activity || typeof activity._doRecordButton !== "function") {
        console.warn("doRecordButton called without valid activity context");
        return;
    }

    isExecuting = true;
    try {
        activity._doRecordButton();
    } catch (error) {
        isExecuting = false;
        if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
            ErrorHandler.recoverable(error, { operation: "recording" });
        } else {
            console.error(error);
        }
    }
};

/**
 * Attaches _doRecordButton to the activity instance.
 * @param {object} activityInstance - The activity instance.
 */
const setupActivityRecorder = activityInstance => {
    let sharedDisplayStream = null;
    let activeRecorderStop = null;

    const isStreamActive = stream => {
        if (!stream) {
            return false;
        }
        if (typeof stream.active === "boolean" && !stream.active) {
            return false;
        }
        const tracks = typeof stream.getTracks === "function" ? stream.getTracks() : [];
        return tracks.length > 0 && tracks.every(track => track.readyState !== "ended");
    };

    const stopStreamTracks = stream => {
        if (!stream) {
            return;
        }
        stream.oninactive = null;
        const tracks = typeof stream.getTracks === "function" ? stream.getTracks() : [];
        tracks.forEach(track => track.stop());
        if (stream === sharedDisplayStream) {
            sharedDisplayStream = null;
        }
    };

    const releaseSharedDisplayStream = () => {
        stopStreamTracks(sharedDisplayStream);
    };

    activityInstance.releaseSharedDisplayStream = releaseSharedDisplayStream;

    activityInstance._doRecordButton = () => {
        const that = activityInstance;
        const start = document.getElementById("record");
        let mediaRecorder;
        const clickEvent = new Event("click");
        let flag = 0;
        let currentStream = null;
        let audioDestination = null;
        let startupPending = false;
        let activeMode = "screen";

        /**
         * Dispatches to canvas-only or full-screen recording based on
         * the stored user preference.
         * @returns {Promise<MediaStream>}
         */
        async function recordScreen() {
            let mode = null;
            try {
                mode = localStorage.getItem("musicBlocksRecordMode");
            } catch (e) {
                mode = null;
            }

            if (mode === "canvas") {
                activeMode = "canvas";
                releaseSharedDisplayStream();
                return await recordCanvasOnly();
            } else {
                activeMode = "screen";
                return await recordScreenWithTools();
            }
        }

        async function recordCanvasOnly() {
            flag = 1;
            const canvas = document.getElementById("myCanvas");
            if (!canvas) {
                throw new Error("Canvas element not found");
            }

            const toolbar = document.getElementById("toolbars");
            // The canvas has devicePixelRatio pixels per CSS pixel; crop in canvas pixels.
            const pixelRatio = canvas.width / (canvas.clientWidth || canvas.width);
            const toolbarHeight = (toolbar ? toolbar.offsetHeight : 0) * pixelRatio;
            const canvasWidth = canvas.width;
            const canvasHeight = canvas.height;
            const visibleHeight = canvasHeight - toolbarHeight;

            const recordCanvas = document.createElement("canvas");
            recordCanvas.width = canvasWidth;
            recordCanvas.height = canvasHeight;
            const recordCtx = recordCanvas.getContext("2d");

            recordCtx.fillStyle = "#f5f5f5";
            let animationFrameId;

            const copyFrame = () => {
                // Re-read the crop each frame: the canvas is resized when the window
                // or its pixel density changes; scale it into the fixed recording size.
                const ratio = canvas.width / (canvas.clientWidth || canvas.width);
                const top = (toolbar ? toolbar.offsetHeight : 0) * ratio;
                recordCtx.fillRect(0, 0, canvasWidth, canvasHeight);
                recordCtx.drawImage(
                    canvas,
                    0,
                    top,
                    canvas.width,
                    canvas.height - top,
                    0,
                    0,
                    canvasWidth,
                    visibleHeight
                );

                if (flag === 1) {
                    animationFrameId = requestAnimationFrame(copyFrame);
                }
            };

            copyFrame();

            const canvasStream = recordCanvas.captureStream(30);
            currentStream = canvasStream;

            const Tone = that.logo.synth.tone;
            if (Tone && Tone.context) {
                const dest = Tone.context.createMediaStreamDestination();
                audioDestination = dest;
                Tone.Destination.connect(dest);
                const audioTrack = dest.stream.getAudioTracks()[0];
                if (audioTrack) {
                    canvasStream.addTrack(audioTrack);
                }
            }

            canvasStream.getTracks()[0].addEventListener("ended", () => {
                if (animationFrameId) {
                    cancelAnimationFrame(animationFrameId);
                }
            });

            return canvasStream;
        }

        async function recordScreenWithTools() {
            flag = 1;

            if (isStreamActive(sharedDisplayStream)) {
                currentStream = sharedDisplayStream;
                return currentStream;
            }

            stopStreamTracks(sharedDisplayStream);

            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({
                    preferCurrentTab: "True",
                    systemAudio: "include",
                    audio: "True",
                    video: { mediaSource: "tab" },
                    bandwidthProfile: {
                        video: {
                            clientTrackSwitchOffControl: "auto",
                            contentPreferencesMode: "auto"
                        }
                    },
                    preferredVideoCodecs: "auto"
                });
                sharedDisplayStream = stream;
                currentStream = stream;

                const tracks = typeof stream.getTracks === "function" ? stream.getTracks() : [];
                tracks.forEach(track => {
                    if (typeof track.addEventListener === "function") {
                        track.addEventListener("ended", () => {
                            if (sharedDisplayStream !== stream) {
                                return;
                            }
                            if (activeRecorderStop) {
                                sharedDisplayStream = null;
                                activeRecorderStop();
                            } else {
                                stopStreamTracks(stream);
                            }
                        });
                    }
                });

                return currentStream;
            } catch (error) {
                ErrorHandler.capture(error, { operation: "screenCapture" });
                flag = 0;
                throw error;
            }
        }

        /**
         * Cleans up active media tracks and recorder state.
         * @param {object} [options] - Cleanup options.
         * @param {boolean} [options.preserveDisplayStream=false] - Keep the
         *     shared display-capture stream alive so subsequent screen
         *     recordings do not re-prompt for permission.
         */
        function cleanupStreams(options = {}) {
            const preserveDisplayStream =
                Boolean(options.preserveDisplayStream) &&
                currentStream &&
                currentStream === sharedDisplayStream;

            if (currentStream) {
                currentStream.oninactive = null;
                if (!preserveDisplayStream) {
                    stopStreamTracks(currentStream);
                }
                currentStream = null;
            }
            if (audioDestination) {
                // Stopping the tracks doesn't take the node out of the audio
                // graph, so disconnect it too. Otherwise every canvas recording
                // leaves one more node connected for the rest of the session.
                const Tone = that.logo && that.logo.synth && that.logo.synth.tone;
                try {
                    if (Tone && Tone.Destination) {
                        Tone.Destination.disconnect(audioDestination);
                    }
                } catch (e) {
                    // already disconnected
                }
                if (audioDestination.stream) {
                    audioDestination.stream.getTracks().forEach(track => track.stop());
                }
                audioDestination = null;
            }
            activeRecorderStop = null;
            mediaRecorder = null;
        }

        /**
         * Saves the recorded chunks in the format selected by the browser using a single
         * prompt/download flow (MBDialog when available, native prompt
         * otherwise). isExecuting is reset here so subsequent recordings
         * are allowed.
         * @param {Blob[]} recordedChunks - The accumulated recorded chunks.
         * @param {string} recorderType - MIME type reported by the recorder.
         */
        function saveFile(recordedChunks, recorderType) {
            start.classList.remove("recording");

            const showAlert = message => {
                try {
                    if (window.MBDialog && typeof window.MBDialog.alert === "function") {
                        Promise.resolve(window.MBDialog.alert(message, _("Save recording"))).catch(
                            alertError => {
                                if (
                                    typeof ErrorHandler !== "undefined" &&
                                    ErrorHandler.recoverable
                                ) {
                                    ErrorHandler.recoverable(alertError, {
                                        operation: "saveRecordingAlert"
                                    });
                                }
                            }
                        );
                    } else {
                        alert(message);
                    }
                } catch (alertError) {
                    if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                        ErrorHandler.recoverable(alertError, { operation: "saveRecordingAlert" });
                    }
                }
            };

            if (!recordedChunks || recordedChunks.length === 0) {
                cleanupStreams({ preserveDisplayStream: activeMode === "screen" });
                showAlert(_("Recorded file is empty. File not saved."));
                flag = 0;
                isExecuting = false;
                recording();
                return;
            }

            // Create blob once and reuse throughout this function
            const type =
                recordedChunks.find(chunk => chunk.type)?.type || recorderType || "video/webm";
            const extension = Synth.recordingExtension(type, "video");
            const blob = new Blob(recordedChunks, { type });

            if (blob.size === 0) {
                cleanupStreams({ preserveDisplayStream: activeMode === "screen" });
                showAlert(_("Recorded file is empty. File not saved."));
                flag = 0;
                isExecuting = false;
                recording();
                return;
            }

            cleanupStreams({ preserveDisplayStream: activeMode === "screen" });

            const finalizeSave = filename => {
                try {
                    if (filename === null || filename === undefined || filename.trim() === "") {
                        showAlert(_("File save canceled"));
                        return;
                    }

                    try {
                        const url = URL.createObjectURL(blob);
                        const downloadLink = document.createElement("a");
                        downloadLink.href = url;
                        downloadLink.download = `${filename}${extension}`;
                        document.body.appendChild(downloadLink);
                        downloadLink.click();
                        URL.revokeObjectURL(url);
                        document.body.removeChild(downloadLink);

                        that.textMsg(_("Recording stopped. File saved."));
                    } catch (saveError) {
                        if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                            ErrorHandler.recoverable(saveError, { operation: "saveRecordingFile" });
                        }
                        showAlert(_("Could not save recording."));
                    }
                } finally {
                    flag = 0;
                    isExecuting = false;
                    recording();
                }
            };

            // Single save flow: prefer MBDialog, fall back to native prompt
            if (window.MBDialog && typeof window.MBDialog.prompt === "function") {
                const handlePromptFailure = error => {
                    if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                        ErrorHandler.recoverable(error, { operation: "saveRecordingPrompt" });
                    }
                    finalizeSave(null);
                };

                try {
                    Promise.resolve(
                        window.MBDialog.prompt({
                            title: _("Save recording"),
                            message: _("Filename:"),
                            defaultValue: _("recording"),
                            okText: _("Save"),
                            cancelText: _("Cancel")
                        })
                    ).then(result => finalizeSave(result), handlePromptFailure);
                } catch (error) {
                    handlePromptFailure(error);
                }
            } else {
                const filename = window.prompt(_("Enter file name"));
                finalizeSave(filename);
            }
        }

        /**
         * Stops the media recorder and tears down the current stream.
         */
        function stopRec() {
            flag = 0;
            activeRecorderStop = null;

            if (
                mediaRecorder &&
                mediaRecorder.state !== "inactive" &&
                typeof mediaRecorder.stop === "function"
            ) {
                mediaRecorder.stop();
            }

            if (currentStream) {
                stopStreamTracks(currentStream);
            }

            debugLog("Stopped recording");
        }

        /**
         * Creates and starts a MediaRecorder for the given stream.
         * @param {MediaStream} stream - The stream to record.
         * @param {boolean} resizeBeforeStart - Whether to sync canvas size
         *     before starting the recorder (for screen-share banners).
         * @returns {MediaRecorder}
         */
        function createRecorder(stream, resizeBeforeStart) {
            flag = 1;
            start.classList.add("recording");
            that.textMsg(_("Recording started. Click stop to finish."));
            start.removeEventListener("click", createRecorder, true);
            let recordedChunks = [];
            mediaRecorder = new MediaRecorder(stream);
            activeRecorderStop = () => {
                stopRec();
            };
            stream.oninactive = function () {
                debugLog("Recording stream ended; saving.");
                if (sharedDisplayStream === stream) {
                    sharedDisplayStream = null;
                }
                stopRec();
                flag = 0;
            };

            mediaRecorder.onstop = function () {
                saveFile(recordedChunks, this.mimeType);
                recordedChunks = [];
            };

            mediaRecorder.ondataavailable = function (e) {
                if (e.data.size > 0) {
                    recordedChunks.push(e.data);
                }
            };

            if (resizeBeforeStart && typeof that._onResize === "function") {
                debugLog("Resizing for Record", that.canvas && that.canvas.height);
                that._onResize();
            }

            mediaRecorder.start(200);
            return mediaRecorder;
        }

        /**
         * Arms the record button for the next click. Cleans up any
         * previously attached handler first to prevent duplicate listeners.
         */
        function recording() {
            if (start._recordHandler) {
                start.removeEventListener("click", start._recordHandler);
            }

            const handler = async function handler() {
                if (startupPending) {
                    return;
                }

                startupPending = true;
                try {
                    const stream = await recordScreen();
                    mediaRecorder = createRecorder(stream, activeMode !== "canvas");
                    if (flag === 1) {
                        start.removeEventListener("click", handler);

                        const stopHandler = function stopHandler() {
                            if (mediaRecorder && mediaRecorder.state === "recording") {
                                mediaRecorder.stop();
                                start.classList.remove("recording");
                                flag = 0;
                                cleanupStreams({
                                    preserveDisplayStream: activeMode === "screen"
                                });
                            }
                            start.removeEventListener("click", stopHandler);
                            // Do NOT call recording() here — onstop fires saveFile
                            // which always calls recording() as its final step.
                        };
                        start.addEventListener("click", stopHandler);
                    }
                } catch (error) {
                    ErrorHandler.recoverable(error, { operation: "recording" });
                    that.textMsg(_("Recording failed: %s").replace(/%s/g, error.message));
                    flag = 0;
                    start.classList.remove("recording");
                    cleanupStreams();
                    isExecuting = false;
                    recording();
                } finally {
                    startupPending = false;
                }
            };

            start.addEventListener("click", handler);
            start._recordHandler = handler;
        }

        if (flag === 0 && isExecuting) {
            recording();
            start.dispatchEvent(clickEvent);
        }
    };
};

// Proper AMD module definition. RequireJS will call this factory after
// loading the listed dependencies, receive the returned object as the
// module value, and make both symbols available to requiring modules.
// The window assignments are kept so activity.js /* global */ references
// resolve without requiring activity.js to accept an AMD return value.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.doRecordButton = doRecordButton;
        window.setupActivityRecorder = setupActivityRecorder;
        return { doRecordButton, setupActivityRecorder };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { doRecordButton, setupActivityRecorder };
}
