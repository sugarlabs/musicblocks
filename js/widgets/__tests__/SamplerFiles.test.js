/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const SamplerFiles = require("../SamplerFiles.js");

const METHODS = [
    "getSampleLength",
    "displayRecordingStartMessage",
    "displayRecordingStopMessage",
    "showSampleTypeError",
    "handleFiles",
    "_dragOverHandler",
    "_dropHandler",
    "drag_and_drop",
    "_addSample"
];
const DEPS = undefined;

const makeWidget = (deps = DEPS) => {
    const widget = {};
    SamplerFiles.install.call(widget, deps);
    return widget;
};

describe("SamplerFiles", () => {
    test("install adds exactly the methods moved out of SampleWidget", () => {
        expect(Object.keys(makeWidget()).sort()).toEqual([...METHODS].sort());
    });

    test("each widget gets its own methods", () => {
        const first = makeWidget();
        const second = makeWidget();
        for (const name of METHODS) {
            expect(typeof first[name]).toBe("function");
            expect(first[name]).not.toBe(second[name]);
        }
    });

    beforeEach(() => {
        global._ = text => text;
    });

    test("getSampleLength warns only about samples over 1MB", () => {
        const widget = makeWidget();
        widget.activity = { errorMsg: jest.fn() };
        widget.timbreBlock = 7;

        widget.sampleData = "x".repeat(10);
        widget.getSampleLength();
        expect(widget.activity.errorMsg).not.toHaveBeenCalled();

        widget.sampleData = "x".repeat(1333334);
        widget.getSampleLength();
        expect(widget.activity.errorMsg).toHaveBeenCalledWith(
            "Warning: Sample is bigger than 1MB.",
            7
        );
    });

    test("showSampleTypeError reports a non-wav upload on the timbre block", () => {
        const widget = makeWidget();
        widget.activity = { errorMsg: jest.fn() };
        widget.timbreBlock = 3;
        widget.showSampleTypeError();
        expect(widget.activity.errorMsg).toHaveBeenCalledWith(
            "Upload failed: Sample is not a .wav file.",
            3
        );
    });

    test.each([
        ["audio/wav", true],
        ["audio/wave", true],
        ["audio/x-wav", true],
        ["audio/x-pn-wav", true],
        ["audio/mpeg", false]
    ])("handles a sample labelled %s", async (type, accepted) => {
        const originalFileReader = global.FileReader;
        global.FileReader = class {
            readAsDataURL(file) {
                this.result = `data:${file.type};base64,UklGRg==`;
                queueMicrotask(() => this.onload());
            }
        };
        try {
            const widget = makeWidget();
            widget.activity = { errorMsg: jest.fn() };
            widget._addSample = jest.fn();
            widget.handleFiles({ name: "sample.wav", type });
            await Promise.resolve();

            if (accepted) {
                expect(widget.sampleName).toBe("sample.wav");
                expect(widget._isRecordedSample).toBe(false);
                expect(widget._sampleSelectionRevision).toBe(1);
                expect(widget._addSample).toHaveBeenCalledTimes(1);
                expect(widget.activity.errorMsg).not.toHaveBeenCalled();
            } else {
                expect(widget._addSample).not.toHaveBeenCalled();
                expect(widget._sampleSelectionRevision).toBeUndefined();
                expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                    "Upload failed: Sample is not a .wav file.",
                    undefined
                );
            }
        } finally {
            global.FileReader = originalFileReader;
        }
    });

    describe("upload ordering and read failures", () => {
        let originalFileReader;
        let readers;

        beforeEach(() => {
            originalFileReader = global.FileReader;
            readers = [];
            global.FileReader = class {
                constructor() {
                    readers.push(this);
                }

                readAsDataURL() {}
            };
        });

        afterEach(() => {
            global.FileReader = originalFileReader;
        });

        const makeUploadWidget = () => {
            const widget = makeWidget();
            widget.activity = { errorMsg: jest.fn() };
            widget._addSample = jest.fn();
            return widget;
        };

        const makeWave = () => {
            const bytes = Buffer.alloc(46);
            bytes.write("RIFF");
            bytes.writeUInt32LE(38, 4);
            bytes.write("WAVEfmt ", 8);
            bytes.writeUInt32LE(16, 16);
            bytes.writeUInt16LE(1, 20);
            bytes.writeUInt16LE(1, 22);
            bytes.writeUInt32LE(8000, 24);
            bytes.writeUInt32LE(16000, 28);
            bytes.writeUInt16LE(2, 32);
            bytes.writeUInt16LE(16, 34);
            bytes.write("data", 36);
            bytes.writeUInt32LE(2, 40);
            return bytes;
        };

        test.each(["", "application/octet-stream"])("validates WAV bytes for type %s", type => {
            const bytes = makeWave();
            const widget = makeUploadWidget();
            widget.handleFiles({ name: "sample.wav", type });
            readers[0].result = `data:${type};base64,${bytes.toString("base64")}`;
            readers[0].onload();
            expect(widget.sampleData).toBe(`data:audio/wav;base64,${bytes.toString("base64")}`);
            expect(widget._addSample).toHaveBeenCalledTimes(1);
            expect(widget.activity.errorMsg).not.toHaveBeenCalled();
        });

        test.each([
            [
                "data before format",
                bytes =>
                    Buffer.concat([
                        bytes.subarray(0, 12),
                        bytes.subarray(36),
                        bytes.subarray(12, 36)
                    ])
            ],
            ["zero channels", bytes => bytes.writeUInt16LE(0, 22)],
            ["zero sample rate", bytes => bytes.writeUInt32LE(0, 24)],
            ["zero alignment", bytes => bytes.writeUInt16LE(0, 32)],
            ["zero bit depth", bytes => bytes.writeUInt16LE(0, 34)],
            ["invalid alignment", bytes => bytes.writeUInt16LE(4, 32)],
            ["invalid byte rate", bytes => bytes.writeUInt32LE(8000, 28)],
            ["padded incomplete PCM frame", bytes => bytes.writeUInt32LE(1, 40)],
            [
                "duplicate format after incomplete PCM data",
                bytes => {
                    bytes.writeUInt32LE(1, 40);
                    const secondFormat = Buffer.from(bytes.subarray(12, 36));
                    secondFormat.writeUInt16LE(6, 8);
                    const result = Buffer.concat([bytes, secondFormat]);
                    result.writeUInt32LE(result.length - 8, 4);
                    return result;
                }
            ],
            [
                "incomplete stereo frame",
                bytes => {
                    bytes.writeUInt16LE(2, 22);
                    bytes.writeUInt32LE(32000, 28);
                    bytes.writeUInt16LE(4, 32);
                }
            ],
            [
                "partial trailing chunk",
                bytes => {
                    const result = Buffer.concat([bytes, Buffer.from("JUNK")]);
                    result.writeUInt32LE(result.length - 8, 4);
                    return result;
                }
            ],
            [
                "missing chunk padding",
                bytes => {
                    const result = bytes.subarray(0, 45);
                    result.writeUInt32LE(37, 4);
                    result.writeUInt32LE(1, 40);
                    return result;
                }
            ]
        ])("rejects generic WAV with %s", (name, mutate) => {
            let bytes = makeWave();
            const result = mutate(bytes);
            if (Buffer.isBuffer(result)) bytes = result;
            const widget = makeUploadWidget();
            widget.handleFiles({ name: "sample.wav", type: "" });
            readers[0].result = `data:application/octet-stream;base64,${bytes.toString("base64")}`;
            readers[0].onload();
            expect(widget._addSample).not.toHaveBeenCalled();
            expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                "Upload failed: Sample is not a .wav file.",
                undefined
            );
        });

        test.each(["unknown padded chunk", "non-PCM encoding", "padded 8-bit PCM"])(
            "accepts %s",
            variant => {
                let bytes = makeWave();
                if (variant === "unknown padded chunk") {
                    const chunk = Buffer.alloc(10);
                    chunk.write("JUNK");
                    chunk.writeUInt32LE(1, 4);
                    bytes = Buffer.concat([bytes.subarray(0, 12), chunk, bytes.subarray(12)]);
                    bytes.writeUInt32LE(bytes.length - 8, 4);
                } else if (variant === "padded 8-bit PCM") {
                    bytes.writeUInt32LE(8000, 28);
                    bytes.writeUInt16LE(1, 32);
                    bytes.writeUInt16LE(8, 34);
                    bytes.writeUInt32LE(1, 40);
                } else {
                    // Preserve non-PCM WAV encoding support.
                    bytes.writeUInt16LE(6, 20);
                    bytes.writeUInt32LE(8000, 28);
                    bytes.writeUInt16LE(1, 32);
                    bytes.writeUInt16LE(8, 34);
                }
                const widget = makeUploadWidget();
                widget.handleFiles({ name: "sample.wav", type: "" });
                readers[0].result = `data:application/octet-stream;base64,${bytes.toString("base64")}`;
                readers[0].onload();
                expect(widget._addSample).toHaveBeenCalledTimes(1);
                expect(widget.activity.errorMsg).not.toHaveBeenCalled();
            }
        );

        test("rejects malformed base64 without registering a sample", () => {
            const widget = makeUploadWidget();
            widget.handleFiles({ name: "sample.wav", type: "" });
            readers[0].result = "data:application/octet-stream;base64,%%%";
            expect(() => readers[0].onload()).not.toThrow();
            expect(widget._addSample).not.toHaveBeenCalled();
            expect(widget.activity.errorMsg).toHaveBeenCalled();
        });

        test("reports oversized generic uploads before decoding them", () => {
            const widget = makeUploadWidget();
            const decode = jest.spyOn(global, "atob");
            try {
                widget.handleFiles({ name: "large.wav", type: "" });
                readers[0].result = "data:application/octet-stream;base64," + "x".repeat(1333334);
                readers[0].onload();
                expect(decode).not.toHaveBeenCalled();
                expect(widget._addSample).not.toHaveBeenCalled();
                expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                    "Warning: Your sample cannot be loaded because it is >1MB.",
                    undefined
                );
            } finally {
                decode.mockRestore();
            }
        });

        test.each(["not a wave", "RIFFxxxxWAVE", ""])("rejects generic non-WAV data %s", bytes => {
            const widget = makeUploadWidget();
            widget.handleFiles({ name: "renamed.wav", type: "" });
            readers[0].result = `data:application/octet-stream;base64,${Buffer.from(bytes).toString("base64")}`;
            readers[0].onload();
            expect(widget._addSample).not.toHaveBeenCalled();
            expect(widget.activity.errorMsg).toHaveBeenCalled();
        });

        test("ignores a slower earlier upload that finishes after a newer one", () => {
            const widget = makeUploadWidget();

            widget.handleFiles({ name: "old.wav", type: "audio/wav" });
            widget.handleFiles({ name: "new.wav", type: "audio/wav" });
            expect(readers).toHaveLength(2);

            // The newer selection finishes first.
            readers[1].result = "data:audio/wav;base64,TkVX";
            readers[1].onload();

            // The older read finishes last and must not overwrite it.
            readers[0].result = "data:audio/wav;base64,T0xE";
            readers[0].onload();

            expect(widget.sampleName).toBe("new.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,TkVX");
            expect(widget._addSample).toHaveBeenCalledTimes(1);
        });

        test("keeps the existing sample when a superseded upload finishes first", () => {
            const widget = makeUploadWidget();
            widget.sampleName = "keep.wav";
            widget.sampleData = "data:audio/wav;base64,S0VFUA==";

            widget.handleFiles({ name: "old.wav", type: "audio/wav" });
            widget.handleFiles({ name: "new.wav", type: "audio/wav" });

            // The older read finishes while the newer selection is still pending.
            readers[0].result = "data:audio/wav;base64,T0xE";
            readers[0].onload();

            expect(widget.sampleName).toBe("keep.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,S0VFUA==");
            expect(widget._addSample).not.toHaveBeenCalled();

            // Failing the pending upload must not touch the existing sample either.
            readers[1].onerror();

            expect(widget.sampleName).toBe("keep.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,S0VFUA==");
            expect(widget._addSample).not.toHaveBeenCalled();
            expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                "Upload failed: Could not read the sample file.",
                undefined
            );
        });

        test("ignores an empty drop without invalidating a pending read", () => {
            const widget = makeUploadWidget();

            widget.handleFiles({ name: "valid.wav", type: "audio/wav" });
            expect(() =>
                widget._dropHandler({
                    preventDefault: jest.fn(),
                    dataTransfer: { files: [] }
                })
            ).not.toThrow();
            expect(readers).toHaveLength(1);

            readers[0].result = "data:audio/wav;base64,VkFMSUQ=";
            readers[0].onload();

            expect(widget.sampleName).toBe("valid.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,VkFMSUQ=");
            expect(widget._addSample).toHaveBeenCalledTimes(1);
        });

        test("reports a failed read without changing the current sample", () => {
            const widget = makeUploadWidget();
            widget.sampleName = "keep.wav";
            widget.sampleData = "data:audio/wav;base64,S0VFUA==";

            widget.handleFiles({ name: "broken.wav", type: "audio/wav" });
            readers[0].onerror();

            expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                "Upload failed: Could not read the sample file.",
                undefined
            );
            expect(widget.sampleName).toBe("keep.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,S0VFUA==");
            expect(widget._addSample).not.toHaveBeenCalled();
        });

        test("reports an aborted read", () => {
            const widget = makeUploadWidget();
            widget.sampleName = "keep.wav";
            widget.sampleData = "data:audio/wav;base64,S0VFUA==";

            widget.handleFiles({ name: "cancelled.wav", type: "audio/wav" });
            readers[0].onabort();

            expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                "Upload failed: Reading the sample file was aborted.",
                undefined
            );
            expect(widget.sampleName).toBe("keep.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,S0VFUA==");
            expect(widget._addSample).not.toHaveBeenCalled();
        });

        test("ignores errors from an upload superseded by a newer selection", () => {
            const widget = makeUploadWidget();

            widget.handleFiles({ name: "old.wav", type: "audio/wav" });
            widget.handleFiles({ name: "new.wav", type: "audio/wav" });

            readers[0].onerror();
            readers[0].onabort();

            expect(widget.activity.errorMsg).not.toHaveBeenCalled();
        });

        test("ignores a pending upload after a recording selection invalidates it", () => {
            const widget = makeUploadWidget();
            widget.sampleName = "recorded.wav";
            widget.sampleData = "data:audio/wav;base64,UkVDT1JERUQ=";

            widget.handleFiles({ name: "pending.wav", type: "audio/wav" });
            // SamplerUI bumps this counter when a recording is selected or stopped.
            widget._latestSampleUpload = (widget._latestSampleUpload || 0) + 1;

            readers[0].result = "data:audio/wav;base64,UEVORElORw==";
            readers[0].onload();

            expect(widget.sampleName).toBe("recorded.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,UkVDT1JERUQ=");
            expect(widget._addSample).not.toHaveBeenCalled();
            expect(widget.activity.errorMsg).not.toHaveBeenCalled();
        });
    });

    test.each([false, true])("recording uses widget activity (global: %s)", hasGlobalTarget => {
        const originalGlobalActivity = global.activity;
        const globalTextMsg = jest.fn();
        if (hasGlobalTarget) {
            global.activity = { textMsg: globalTextMsg };
        } else {
            delete global.activity;
        }

        try {
            const widget = makeWidget();
            widget.activity = { textMsg: jest.fn() };

            widget.displayRecordingStartMessage();
            widget.displayRecordingStopMessage();

            expect(widget.activity.textMsg).toHaveBeenNthCalledWith(1, "Recording started", 3000);
            expect(widget.activity.textMsg).toHaveBeenNthCalledWith(2, "Recording complete", 3000);
            expect(globalTextMsg).not.toHaveBeenCalled();
        } finally {
            global.activity = originalGlobalActivity;
        }
    });

    test("displayRecordingStartMessage and displayRecordingStopMessage fall back to global.activity and handle no target", () => {
        const originalGlobalActivity = global.activity;

        try {
            const widget = makeWidget();
            widget.activity = {};
            const globalTextMsg = jest.fn();
            global.activity = { textMsg: globalTextMsg };

            widget.displayRecordingStartMessage();
            widget.displayRecordingStopMessage();

            expect(globalTextMsg).toHaveBeenNthCalledWith(1, "Recording started", 3000);
            expect(globalTextMsg).toHaveBeenNthCalledWith(2, "Recording complete", 3000);
            expect(globalTextMsg).toHaveBeenCalledTimes(2);

            global.activity = {};
            expect(() => {
                widget.displayRecordingStartMessage();
                widget.displayRecordingStopMessage();
            }).not.toThrow();
            expect(globalTextMsg).toHaveBeenCalledTimes(2);

            delete global.activity;
            expect(() => {
                widget.displayRecordingStartMessage();
                widget.displayRecordingStopMessage();
            }).not.toThrow();
            expect(globalTextMsg).toHaveBeenCalledTimes(2);
        } finally {
            global.activity = originalGlobalActivity;
        }
    });
});
