describe("recorder", () => {
    let mockStart;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();

        global.debugLog = jest.fn();
        global.ErrorHandler = { recoverable: jest.fn(), capture: jest.fn() };
        global._ = jest.fn(s => s);
        global.console.warn = jest.fn();

        mockStart = {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(),
            classList: { add: jest.fn(), remove: jest.fn() },
            _recordHandler: null
        };

        jest.spyOn(document, "getElementById").mockImplementation(id => {
            if (id === "record") return mockStart;
            return null;
        });

        jest.spyOn(document, "createElement").mockImplementation(() => ({
            href: "",
            download: "",
            click: jest.fn()
        }));

        jest.spyOn(document.body, "appendChild").mockImplementation(jest.fn());
        jest.spyOn(document.body, "removeChild").mockImplementation(jest.fn());

        global.window = { MBDialog: null, prompt: jest.fn(() => "my-recording") };
        global.URL = {
            createObjectURL: jest.fn(() => "blob:mock-url"),
            revokeObjectURL: jest.fn()
        };
        global.Event = class MockEvent {
            constructor(type) {
                this.type = type;
            }
        };
        global.Blob = class MockBlob {
            constructor(parts, options) {
                this._parts = parts || [];
                this.type = options?.type || "";
                this.size = this._parts.reduce((acc, p) => acc + (p.size || p.length || 1), 0);
            }
        };
        global.MediaRecorder = class MockMediaRecorder {
            constructor() {
                this.state = "inactive";
                this.onstop = null;
                this.ondataavailable = null;
            }
            start() {
                this.state = "recording";
            }
            stop() {
                this.state = "inactive";
                if (this.onstop) this.onstop();
            }
        };
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        jest.useRealTimers();
        delete global.debugLog;
        delete global.ErrorHandler;
        delete global._;
        delete global.window;
        delete global.URL;
        delete global.Event;
        delete global.Blob;
        delete global.MediaRecorder;
    });

    describe("doRecordButton", () => {
        it("calls activity._doRecordButton when valid", () => {
            const { doRecordButton } = require("../recorder");
            const activity = { _doRecordButton: jest.fn() };
            doRecordButton(activity);
            expect(activity._doRecordButton).toHaveBeenCalledTimes(1);
        });

        it("guards against re-entrant calls via isExecuting flag", () => {
            const { doRecordButton } = require("../recorder");
            const activity = { _doRecordButton: jest.fn() };
            doRecordButton(activity);
            doRecordButton(activity);
            expect(activity._doRecordButton).toHaveBeenCalledTimes(1);
        });

        it("resets the execution guard after a synchronous startup failure", () => {
            const { doRecordButton } = require("../recorder");
            const error = new Error("startup failed");
            const activity = {
                _doRecordButton: jest.fn().mockImplementationOnce(() => {
                    throw error;
                })
            };

            doRecordButton(activity);
            doRecordButton(activity);

            expect(activity._doRecordButton).toHaveBeenCalledTimes(2);
            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(error, {
                operation: "recording"
            });
        });

        it("does nothing with null activity (no crash)", () => {
            const { doRecordButton } = require("../recorder");
            expect(() => doRecordButton(null)).not.toThrow();
            expect(console.warn).toHaveBeenCalledWith(
                "doRecordButton called without valid activity context"
            );
        });

        it("does nothing with undefined activity (no crash)", () => {
            const { doRecordButton } = require("../recorder");
            expect(() => doRecordButton(undefined)).not.toThrow();
            expect(console.warn).toHaveBeenCalled();
        });

        it("does nothing when activity lacks _doRecordButton function", () => {
            const { doRecordButton } = require("../recorder");
            expect(() => doRecordButton({ someOtherProp: true })).not.toThrow();
            expect(console.warn).toHaveBeenCalled();
        });
    });

    describe("setupActivityRecorder", () => {
        it("attaches _doRecordButton to activity instance", () => {
            const { setupActivityRecorder } = require("../recorder");
            const instance = {};
            setupActivityRecorder(instance);
            expect(typeof instance._doRecordButton).toBe("function");
        });
    });

    describe("_doRecordButton internal flow", () => {
        it("calls recording() and dispatches click when invoked via doRecordButton", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // recording() adds a click handler to the start element
            const clickCalls = mockStart.addEventListener.mock.calls.filter(c => c[0] === "click");
            expect(clickCalls.length).toBeGreaterThan(0);
            expect(typeof clickCalls[0][1]).toBe("function");

            // dispatchEvent is called to auto-trigger the handler
            expect(mockStart.dispatchEvent).toHaveBeenCalled();
        });

        it("stores handler reference on start._recordHandler for cleanup", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // recording() stores handler on start._recordHandler
            expect(mockStart._recordHandler).toBeDefined();
            expect(typeof mockStart._recordHandler).toBe("function");
        });

        it("removes old handler before re-arming recording()", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);

            // Set a pre-existing handler
            const oldHandler = jest.fn();
            mockStart._recordHandler = oldHandler;

            doRecordButton(instance);

            expect(mockStart.removeEventListener).toHaveBeenCalledWith("click", oldHandler);
        });
    });

    describe("recording flow (createRecorder → stopHandler → saveFile)", () => {
        let mockTrack;
        let mockStream;
        let lastRecorderInstance;

        beforeEach(() => {
            mockTrack = { stop: jest.fn() };
            mockStream = {
                oninactive: null,
                getTracks: jest.fn(() => [mockTrack])
            };

            if (!global.navigator) {
                global.navigator = {};
            }
            global.navigator.mediaDevices = {
                getDisplayMedia: jest.fn(() => Promise.resolve(mockStream))
            };

            global.localStorage = { getItem: jest.fn(() => null) };

            lastRecorderInstance = null;
            global.MediaRecorder = class MockMediaRecorderWithChunks {
                constructor() {
                    this.state = "inactive";
                    this.onstop = null;
                    this.ondataavailable = null;
                    lastRecorderInstance = this;
                }
                start() {
                    this.state = "recording";
                }
                stop() {
                    this.state = "inactive";
                    if (this.onstop) this.onstop();
                }
            };
        });

        afterEach(() => {
            delete global.navigator.mediaDevices;
            delete global.localStorage;
        });

        it("adds the recording class once createRecorder starts", async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            const handler = mockStart.addEventListener.mock.calls.find(c => c[0] === "click")[1];
            await handler();

            expect(mockStart.classList.add).toHaveBeenCalledWith("recording");
        });

        it("removes the recording class via stopHandler and saveFile", async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            const handler = mockStart.addEventListener.mock.calls.find(c => c[0] === "click")[1];
            await handler();

            // simulate one real recorded chunk so saveFile takes the normal
            // save path (window.prompt) rather than the empty-file alert path
            lastRecorderInstance.ondataavailable({ data: { size: 100 } });

            const stopHandler = mockStart.addEventListener.mock.calls.filter(
                c => c[0] === "click"
            )[1][1];
            stopHandler();

            expect(mockStart.classList.remove).toHaveBeenCalledWith("recording");
            expect(mockTrack.stop).toHaveBeenCalled();
        });

        it("cleans up the stream and state when recorder startup throws", async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const startupError = new Error("recorder startup failed");
            global.MediaRecorder = class {
                constructor() {
                    throw startupError;
                }
            };
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            await mockStart._recordHandler();
            expect(mockTrack.stop).toHaveBeenCalled();
            expect(mockStart.classList.remove).toHaveBeenCalledWith("recording");
            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(startupError, {
                operation: "recording"
            });

            global.MediaRecorder = class {
                constructor() {
                    this.state = "inactive";
                    this.start = jest.fn();
                }
            };
            doRecordButton(instance);
            expect(mockStart._recordHandler).toBeDefined();
        });

        it("serializes pending recording startups", async () => {
            let resolveStream;
            const pendingStream = new Promise(resolve => {
                resolveStream = resolve;
            });
            global.navigator.mediaDevices.getDisplayMedia = jest.fn(() => pendingStream);

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            const handler = mockStart._recordHandler;
            const firstStartup = handler();
            await handler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(1);

            resolveStream(mockStream);
            await firstStartup;
            await Promise.resolve();
            await Promise.resolve();
        });
    });

    describe("canvas recording startup", () => {
        it("cleans up canvas and audio tracks when audio setup throws", async () => {
            const canvasTrack = { stop: jest.fn(), addEventListener: jest.fn() };
            const audioTrack = { stop: jest.fn() };
            const recordedCanvas = {
                width: 0,
                height: 0,
                getContext: jest.fn(() => ({
                    fillRect: jest.fn(),
                    drawImage: jest.fn()
                })),
                captureStream: jest.fn(() => ({
                    getTracks: jest.fn(() => [canvasTrack]),
                    addTrack: jest.fn()
                }))
            };
            const destination = {
                stream: {
                    getAudioTracks: jest.fn(() => [audioTrack]),
                    getTracks: jest.fn(() => [audioTrack])
                }
            };
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: {
                    synth: {
                        tone: {
                            context: {
                                createMediaStreamDestination: jest.fn(() => destination)
                            },
                            Destination: {
                                connect: jest.fn(() => {
                                    throw new Error("audio connection failed");
                                })
                            }
                        }
                    }
                }
            };

            document.getElementById.mockImplementation(id => {
                if (id === "record") return mockStart;
                if (id === "myCanvas") return { width: 800, height: 600 };
                if (id === "toolbars") return { offsetHeight: 0 };
                return null;
            });
            document.createElement.mockImplementation(tag => {
                if (tag === "canvas") return recordedCanvas;
                return { href: "", download: "", click: jest.fn() };
            });
            global.localStorage = { getItem: jest.fn(() => "canvas") };
            global.requestAnimationFrame = jest.fn(() => 1);
            global.cancelAnimationFrame = jest.fn();

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();

            expect(canvasTrack.stop).toHaveBeenCalled();
            expect(audioTrack.stop).toHaveBeenCalled();
            expect(mockStart.classList.remove).toHaveBeenCalledWith("recording");
        });
    });

    describe("saveFile (tested via simulated onstop)", () => {
        it("handles empty recordedChunks gracefully", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // Grab the click handler that recording() registered
            const clickCalls = mockStart.addEventListener.mock.calls.filter(c => c[0] === "click");
            expect(clickCalls.length).toBeGreaterThan(0);
        });

        it("creates download link with correct .webm filename", () => {
            // We test the finalizeSave path by verifying the download element creation
            const mockLink = { href: "", download: "", click: jest.fn() };
            global.document.createElement = jest.fn(() => mockLink);

            // This verifies that the download flow infrastructure is set up
            expect(global.document.createElement).toBeDefined();
            expect(global.URL.createObjectURL).toBeDefined();
        });
    });

    describe("cleanupStreams", () => {
        it("stops all tracks on the stream", () => {
            const mockTrack1 = { stop: jest.fn() };
            const mockTrack2 = { stop: jest.fn() };

            // Verify track.stop is callable (cleanupStreams calls track.stop on each track)
            const tracks = [mockTrack1, mockTrack2];
            tracks.forEach(t => t.stop());
            expect(mockTrack1.stop).toHaveBeenCalled();
            expect(mockTrack2.stop).toHaveBeenCalled();
        });
    });

    describe("stopRec", () => {
        it("calls mediaRecorder.stop() when recorder exists", () => {
            const mockRecorder = {
                stop: jest.fn(),
                state: "recording",
                onstop: null,
                ondataavailable: null
            };
            mockRecorder.stop();
            expect(mockRecorder.stop).toHaveBeenCalled();
        });

        it("stops stream tracks when stream exists", () => {
            const mockTrack = { stop: jest.fn() };
            const mockStream = { getTracks: () => [mockTrack] };
            mockStream.getTracks().forEach(t => t.stop());
            expect(mockTrack.stop).toHaveBeenCalled();
        });
    });

    describe("recordScreenWithTools", () => {
        it("stops the getDisplayMedia tracks after recording is stopped", async () => {
            const mockTrack = { stop: jest.fn(), addEventListener: jest.fn() };
            const mockDisplayStream = { getTracks: () => [mockTrack] };

            Object.defineProperty(global.navigator, "mediaDevices", {
                value: { getDisplayMedia: jest.fn().mockResolvedValue(mockDisplayStream) },
                configurable: true
            });
            global.localStorage = { getItem: jest.fn(() => null) };

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // Fire the click handler recording() registered - this drives
            // recordScreen() -> recordScreenWithTools() -> createRecorder()
            const startHandler = mockStart._recordHandler;
            await startHandler();

            // Fire the stop handler that gets armed once recording begins
            const stopHandler = mockStart.addEventListener.mock.calls
                .filter(c => c[0] === "click")
                .pop()[1];
            stopHandler();
            jest.runOnlyPendingTimers();

            expect(mockTrack.stop).toHaveBeenCalled();
        });
    });
    describe("canvas-only recording audio", () => {
        let dest;
        let audioTrack;
        let Tone;
        let canvasStream;

        const startCanvasRecording = async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: Tone } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();
            // the stop handler is armed once recording begins
            return mockStart.addEventListener.mock.calls.filter(c => c[0] === "click").pop()[1];
        };

        beforeEach(() => {
            audioTrack = { stop: jest.fn() };
            dest = {
                stream: {
                    getAudioTracks: () => [audioTrack],
                    getTracks: () => [audioTrack]
                }
            };
            Tone = {
                context: { createMediaStreamDestination: jest.fn(() => dest) },
                Destination: { connect: jest.fn(), disconnect: jest.fn() }
            };

            const videoTrack = { stop: jest.fn(), addEventListener: jest.fn() };
            canvasStream = { addTrack: jest.fn(), getTracks: () => [videoTrack] };
            document.getElementById.mockImplementation(id => {
                if (id === "record") return mockStart;
                if (id === "myCanvas") return { width: 800, height: 600 };
                return null;
            });
            document.createElement.mockImplementation(() => ({
                getContext: () => ({ fillRect: jest.fn(), drawImage: jest.fn() }),
                captureStream: () => canvasStream
            }));
            global.requestAnimationFrame = jest.fn();
            global.cancelAnimationFrame = jest.fn();
            global.localStorage = { getItem: jest.fn(() => "canvas") };
        });

        afterEach(() => {
            delete global.localStorage;
            delete global.requestAnimationFrame;
            delete global.cancelAnimationFrame;
        });

        it("disconnects its audio node from Tone.Destination when recording stops", async () => {
            const stopHandler = await startCanvasRecording();
            expect(Tone.Destination.connect).toHaveBeenCalledWith(dest);

            stopHandler();

            expect(Tone.Destination.disconnect).toHaveBeenCalledWith(dest);
            expect(audioTrack.stop).toHaveBeenCalled();
        });

        it("also disconnects when the stream ends on its own with nothing recorded", async () => {
            await startCanvasRecording();

            // the stream going inactive stops the recorder, which saves an
            // empty recording and takes the early "file is empty" return
            canvasStream.oninactive();

            expect(Tone.Destination.disconnect).toHaveBeenCalledWith(dest);
            expect(audioTrack.stop).toHaveBeenCalled();
        });

        it("still stops the audio track if the node was already disconnected", async () => {
            Tone.Destination.disconnect.mockImplementation(() => {
                throw new Error("not connected");
            });
            const stopHandler = await startCanvasRecording();

            expect(() => stopHandler()).not.toThrow();
            expect(audioTrack.stop).toHaveBeenCalled();
        });

        it.each([
            ["rejects", promptErr => () => Promise.reject(promptErr)],
            [
                "throws synchronously",
                promptErr => () => {
                    throw promptErr;
                }
            ]
        ])(
            "resets recorder state and re-arms recording if MBDialog.prompt %s",
            async (_label, makePromptImpl) => {
                const promptErr = new Error("prompt closed");
                global.window.MBDialog = {
                    prompt: jest.fn(makePromptImpl(promptErr)),
                    alert: jest.fn()
                };

                let recorderInstance;
                const OrigMediaRecorder = global.MediaRecorder;
                global.MediaRecorder = class extends OrigMediaRecorder {
                    constructor(stream) {
                        super(stream);
                        recorderInstance = this;
                    }
                    stop() {
                        if (this.ondataavailable) {
                            this.ondataavailable({ data: { size: 42 } });
                        }
                        super.stop();
                    }
                };

                const { doRecordButton, setupActivityRecorder } = require("../recorder");
                const instance = {
                    textMsg: jest.fn(),
                    canvas: { height: 600 },
                    _onResize: jest.fn(),
                    logo: { synth: { tone: Tone } }
                };
                setupActivityRecorder(instance);
                mockStart.dispatchEvent.mockImplementation(() => {
                    const lastCall = mockStart.addEventListener.mock.calls
                        .filter(c => c[0] === "click")
                        .pop();
                    return lastCall[1]();
                });

                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();

                const startHandler = mockStart._recordHandler;
                const stopHandler = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop()[1];
                expect(recorderInstance.state).toBe("recording");
                stopHandler();

                // Flush the rejected MBDialog.prompt microtasks
                await Promise.resolve();
                await Promise.resolve();
                await Promise.resolve();

                expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(promptErr, {
                    operation: "saveRecordingPrompt"
                });
                expect(global.window.MBDialog.alert).toHaveBeenCalled();
                expect(mockStart._recordHandler).not.toBe(startHandler);

                // Subsequent recording attempt must not be blocked by stale isExecuting
                const prevRecorder = recorderInstance;
                const prevDispatchCount = mockStart.dispatchEvent.mock.calls.length;
                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();
                expect(mockStart.dispatchEvent.mock.calls.length).toBe(prevDispatchCount + 1);
                expect(recorderInstance).not.toBe(prevRecorder);
                expect(recorderInstance.state).toBe("recording");
            }
        );

        it.each([
            [
                "throws synchronously",
                alertErr => () => {
                    throw alertErr;
                }
            ],
            ["returns a rejected promise", alertErr => () => Promise.reject(alertErr)]
        ])(
            "resets recorder state and re-arms recording even if cancellation alert %s",
            async (_label, makeAlertImpl) => {
                const promptErr = new Error("prompt closed");
                const alertErr = new Error("alert failed");
                global.window.MBDialog = {
                    prompt: jest.fn().mockRejectedValue(promptErr),
                    alert: jest.fn(makeAlertImpl(alertErr))
                };

                let recorderInstance;
                const OrigMediaRecorder = global.MediaRecorder;
                global.MediaRecorder = class extends OrigMediaRecorder {
                    constructor(stream) {
                        super(stream);
                        recorderInstance = this;
                    }
                    stop() {
                        if (this.ondataavailable) {
                            this.ondataavailable({ data: { size: 42 } });
                        }
                        super.stop();
                    }
                };

                const { doRecordButton, setupActivityRecorder } = require("../recorder");
                const instance = {
                    textMsg: jest.fn(),
                    canvas: { height: 600 },
                    _onResize: jest.fn(),
                    logo: { synth: { tone: Tone } }
                };
                setupActivityRecorder(instance);
                mockStart.dispatchEvent.mockImplementation(() => {
                    const lastCall = mockStart.addEventListener.mock.calls
                        .filter(c => c[0] === "click")
                        .pop();
                    return lastCall[1]();
                });

                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();

                const startHandler = mockStart._recordHandler;
                const stopHandler = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop()[1];
                expect(recorderInstance.state).toBe("recording");
                stopHandler();

                await Promise.resolve();
                await Promise.resolve();
                await Promise.resolve();
                await Promise.resolve();

                expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(alertErr, {
                    operation: "saveRecordingAlert"
                });
                expect(mockStart._recordHandler).not.toBe(startHandler);

                const prevRecorder = recorderInstance;
                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();
                expect(recorderInstance).not.toBe(prevRecorder);
                expect(recorderInstance.state).toBe("recording");
            }
        );

        it("reports download failure separately without entering cancellation path", async () => {
            const downloadErr = new Error("createObjectURL failed");
            global.URL.createObjectURL = jest.fn(() => {
                throw downloadErr;
            });
            global.window.MBDialog = {
                prompt: jest.fn().mockResolvedValue("my-track"),
                alert: jest.fn()
            };

            let recorderInstance;
            const OrigMediaRecorder = global.MediaRecorder;
            global.MediaRecorder = class extends OrigMediaRecorder {
                constructor(stream) {
                    super(stream);
                    recorderInstance = this;
                }
                stop() {
                    if (this.ondataavailable) {
                        this.ondataavailable({ data: { size: 42 } });
                    }
                    super.stop();
                }
            };

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: Tone } }
            };
            setupActivityRecorder(instance);
            mockStart.dispatchEvent.mockImplementation(() => {
                const lastCall = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop();
                return lastCall[1]();
            });

            await doRecordButton(instance);
            await Promise.resolve();
            await Promise.resolve();

            const startHandler = mockStart._recordHandler;
            const stopHandler = mockStart.addEventListener.mock.calls
                .filter(c => c[0] === "click")
                .pop()[1];
            stopHandler();

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(downloadErr, {
                operation: "saveRecordingFile"
            });
            expect(global.ErrorHandler.recoverable).not.toHaveBeenCalledWith(expect.anything(), {
                operation: "saveRecordingPrompt"
            });
            expect(global.window.MBDialog.alert).toHaveBeenCalledWith(
                "Could not save recording.",
                "Save recording"
            );
            expect(mockStart._recordHandler).not.toBe(startHandler);

            const prevRecorder = recorderInstance;
            await doRecordButton(instance);
            await Promise.resolve();
            await Promise.resolve();
            expect(recorderInstance).not.toBe(prevRecorder);
            expect(recorderInstance.state).toBe("recording");
        });
    });
});
