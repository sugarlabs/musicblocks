// Copyright (c) 2021 Liza Malykhina
// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   _, CUSTOMSAMPLES
*/
/*
    Globals location
    - js/utils/utils.js
        _
    - js/utils/synthutils.js
        CUSTOMSAMPLES
*/

/* exported SamplerFiles */

function hasWaveContents(dataURL) {
    try {
        const bytes = atob(dataURL.slice(dataURL.indexOf(",") + 1));
        const uint32 = offset =>
            (bytes.charCodeAt(offset) |
                (bytes.charCodeAt(offset + 1) << 8) |
                (bytes.charCodeAt(offset + 2) << 16) |
                (bytes.charCodeAt(offset + 3) << 24)) >>>
            0;
        const uint16 = offset => bytes.charCodeAt(offset) | (bytes.charCodeAt(offset + 1) << 8);
        if (bytes.slice(0, 4) !== "RIFF" || bytes.slice(8, 12) !== "WAVE") return false;
        const end = uint32(4) + 8;
        if (end > bytes.length || end < 12) return false;
        let format = false;
        let data = false;
        let pcmBlockAlign = 0;
        const dataSizes = [];
        let offset = 12;
        for (; offset + 8 <= end;) {
            const size = uint32(offset + 4);
            const next = offset + 8 + size + (size % 2);
            if (next > end) return false;
            const type = bytes.slice(offset, offset + 4);
            if (type === "fmt ") {
                if (format || size < 16) return false;
                const encoding = uint16(offset + 8);
                const channels = uint16(offset + 10);
                const sampleRate = uint32(offset + 12);
                const byteRate = uint32(offset + 16);
                const blockAlign = uint16(offset + 20);
                const bits = uint16(offset + 22);
                if (!encoding || !channels || !sampleRate || !byteRate || !blockAlign) return false;
                if (
                    encoding === 1 &&
                    (!bits ||
                        bits % 8 !== 0 ||
                        blockAlign !== (channels * bits) / 8 ||
                        byteRate !== sampleRate * blockAlign)
                )
                    return false;
                format = true;
                pcmBlockAlign = encoding === 1 ? blockAlign : 0;
            }
            if (type === "data") {
                if (!format) return false;
                dataSizes.push(size);
                if (size > 0) data = true;
            }
            offset = next;
        }
        return (
            offset === end &&
            format &&
            data &&
            (!pcmBlockAlign || dataSizes.every(size => size % pcmBlockAlign === 0))
        );
    } catch (_) {
        return false;
    }
}

/**
 * @file SamplerFiles.js
 * @description Sampler widget loading samples: file input, drag and drop, adding a sample, and the recording and file type messages.
 *
 * The methods are moved as they were from the SampleWidget constructor. The constructor calls
 * SamplerFiles.install.call(this), so `this` is still the widget.
 */

const SamplerFiles = {
    /**
     * Adds these methods to a SampleWidget instance.
     * @returns {void}
     */
    install() {
        /**
         * Gets the length of the sample and displays a warning if it exceeds 1MB.
         * @returns {void}
         */
        this.getSampleLength = function () {
            if (this.sampleData.length > 1333333) {
                this.activity.errorMsg(_("Warning: Sample is bigger than 1MB."), this.timbreBlock);
            }
        };

        /**
         * Displays a message indicating that recording has started.
         * @returns {void}
         */
        const showStatusMessage = message => {
            const msgTarget =
                this.activity && typeof this.activity.textMsg === "function"
                    ? this.activity
                    : typeof activity !== "undefined"
                      ? activity
                      : null;
            if (msgTarget && typeof msgTarget.textMsg === "function") {
                msgTarget.textMsg(message, 3000);
            }
        };

        this.displayRecordingStartMessage = function () {
            showStatusMessage(_("Recording started"));
        };

        /**
         * Displays a message indicating that recording has stopped.
         * @returns {void}
         */
        this.displayRecordingStopMessage = function () {
            showStatusMessage(_("Recording complete"));
        };

        /**
         * Displays an error message when the uploaded sample is not a .wav file.
         * @returns {void}
         */
        this.showSampleTypeError = function () {
            this.activity.errorMsg(
                _("Upload failed: Sample is not a .wav file."),
                this.timbreBlock
            );
        };

        //To handle sample files
        this.handleFiles = sampleFile => {
            if (!sampleFile) {
                return;
            }
            this._latestSampleUpload = (this._latestSampleUpload || 0) + 1;
            const uploadId = this._latestSampleUpload;
            const reader = new FileReader();
            reader.readAsDataURL(sampleFile);

            reader.onload = () => {
                // Ignore stale reads that finished after a newer selection.
                if (uploadId !== this._latestSampleUpload) {
                    return;
                }
                // if the file is of .wav type, save it
                const mimeType = reader.result.substring(
                    reader.result.indexOf(":") + 1,
                    reader.result.indexOf(";")
                );
                const genericType = ["", "application/octet-stream"].includes(mimeType);
                if (genericType && reader.result.length > 1333333) {
                    this.activity.errorMsg(
                        _("Warning: Your sample cannot be loaded because it is >1MB."),
                        this.timbreBlock
                    );
                    return;
                }
                if (
                    ["audio/wav", "audio/wave", "audio/x-wav", "audio/x-pn-wav"].includes(
                        mimeType
                    ) ||
                    (genericType && hasWaveContents(reader.result))
                ) {
                    if (reader.result.length <= 1333333) {
                        this.sampleData = genericType
                            ? "data:audio/wav" + reader.result.slice(reader.result.indexOf(";"))
                            : reader.result;
                        this.sampleName = sampleFile.name;
                        this._isRecordedSample = false;
                        this._sampleSelectionRevision = (this._sampleSelectionRevision || 0) + 1;
                        this._addSample();
                    } else {
                        this.activity.errorMsg(
                            _("Warning: Your sample cannot be loaded because it is >1MB."),
                            this.timbreBlock
                        );
                    }
                } else {
                    this.showSampleTypeError();
                }
            };

            reader.onerror = () => {
                if (uploadId !== this._latestSampleUpload) {
                    return;
                }
                this.activity.errorMsg(
                    _("Upload failed: Could not read the sample file."),
                    this.timbreBlock
                );
            };

            reader.onabort = () => {
                if (uploadId !== this._latestSampleUpload) {
                    return;
                }
                this.activity.errorMsg(
                    _("Upload failed: Reading the sample file was aborted."),
                    this.timbreBlock
                );
            };
        };

        //Drag-and-Drop sample files
        this._dragOverHandler = e => {
            e.preventDefault();
        };

        this._dropHandler = e => {
            e.preventDefault();
            const sampleFiles = e.dataTransfer.files[0];
            this.handleFiles(sampleFiles);
        };

        this.drag_and_drop = () => {
            this._dropZone = document.getElementsByClassName("samplerCanvas")[0];
            if (this._dropZone) {
                this._dropZone.addEventListener("dragover", this._dragOverHandler);
                this._dropZone.addEventListener("drop", this._dropHandler);
            }
        };

        /**
         * Adds the current sample to the list of custom samples.
         * @returns {void}
         */
        this._addSample = function () {
            for (let i = 0; i < CUSTOMSAMPLES.length; i++) {
                if (CUSTOMSAMPLES[i][0] === this.sampleName) {
                    // Update existing sample with new data and cent adjustment
                    CUSTOMSAMPLES[i] = [
                        this.sampleName,
                        this.sampleData,
                        this.samplePitch,
                        this.sampleOctave,
                        this.centAdjustmentValue || 0
                    ];
                    return;
                }
            }
            // Add new sample with cent adjustment
            CUSTOMSAMPLES.push([
                this.sampleName,
                this.sampleData,
                this.samplePitch,
                this.sampleOctave,
                this.centAdjustmentValue || 0
            ]);
        };
    }
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = SamplerFiles;
}
