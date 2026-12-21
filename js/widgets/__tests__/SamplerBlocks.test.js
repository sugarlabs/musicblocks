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

const SamplerBlocks = require("../SamplerBlocks.js");

const METHODS = ["_updateBlocks", "__save", "_saveSample", "_get_save_lock"];
const DEPS = undefined;

const makeWidget = (deps = DEPS) => {
    const widget = {};
    SamplerBlocks.install.call(widget, deps);
    return widget;
};

describe("SamplerBlocks", () => {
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

    test("_get_save_lock reports the save lock", () => {
        const widget = makeWidget();
        widget._save_lock = true;
        expect(widget._get_save_lock()).toBe(true);
        widget._save_lock = false;
        expect(widget._get_save_lock()).toBe(false);
    });

    test("_saveSample saves through __save", () => {
        const widget = makeWidget();
        widget.__save = jest.fn();
        widget._saveSample();
        expect(widget.__save).toHaveBeenCalledTimes(1);
    });

    test("__save synchronizes recordingURL and sampleData from synth.audioURL", () => {
        global._ = s => s;
        const widget = makeWidget();
        widget._setWidgetTimeout = (fn, delay) => fn();
        widget._addSample = jest.fn();
        widget.activity = {
            logo: {
                synth: {
                    audioURL: "blob:http://localhost/new-recording"
                }
            },
            blocks: {
                loadNewBlocks: jest.fn()
            }
        };
        global.activity = { textMsg: jest.fn() };
        widget.recordingURL = "blob:http://localhost/old-recording";
        widget.sampleData = "blob:http://localhost/old-recording";
        widget.samplePitch = "la";
        widget.sampleOctave = "4";

        widget.__save();

        expect(widget.recordingURL).toBe("blob:http://localhost/new-recording");
        expect(widget.sampleData).toBe("blob:http://localhost/new-recording");
        expect(widget.sampleName).toBe("Recorded Audio blob:http://localhost/new-recording");
        expect(widget.activity.blocks.loadNewBlocks).toHaveBeenCalled();
        const generatedStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(generatedStack[1][1][1].value[1]).toBe("blob:http://localhost/new-recording");
    });

    test("__save adopts synth.audioURL when sampleData is empty", () => {
        global._ = s => s;
        const widget = makeWidget();
        widget._setWidgetTimeout = (fn, delay) => fn();
        widget._addSample = jest.fn();
        widget.activity = {
            logo: {
                synth: {
                    audioURL: "blob:http://localhost/new-recording"
                }
            },
            blocks: {
                loadNewBlocks: jest.fn()
            }
        };
        widget.recordingURL = "";
        widget.sampleData = "";
        widget.samplePitch = "la";
        widget.sampleOctave = "4";

        widget.__save();

        expect(widget.recordingURL).toBe("blob:http://localhost/new-recording");
        expect(widget.sampleData).toBe("blob:http://localhost/new-recording");
        expect(widget.sampleName).toBe("Recorded Audio blob:http://localhost/new-recording");
        const generatedStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(generatedStack[1][1][1].value[1]).toBe("blob:http://localhost/new-recording");
    });

    test("__save preserves existing sample when synth.audioURL is null", () => {
        global._ = s => s;
        const widget = makeWidget();
        widget._setWidgetTimeout = (fn, delay) => fn();
        widget._addSample = jest.fn();
        widget.activity = {
            logo: {
                synth: {
                    audioURL: null
                }
            },
            blocks: {
                loadNewBlocks: jest.fn()
            }
        };
        widget.recordingURL = "blob:http://localhost/existing";
        widget.sampleData = "blob:http://localhost/existing";
        widget.sampleName = "Recorded Audio blob:http://localhost/existing";
        widget.samplePitch = "la";
        widget.sampleOctave = "4";

        widget.__save();

        expect(widget.recordingURL).toBe("blob:http://localhost/existing");
        expect(widget.sampleData).toBe("blob:http://localhost/existing");
        expect(widget.sampleName).toBe("Recorded Audio blob:http://localhost/existing");
        const generatedStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(generatedStack[1][1][1].value[1]).toBe("blob:http://localhost/existing");
    });

    test("__save preserves imported sample data when synth.audioURL differs", () => {
        global._ = s => s;
        const widget = makeWidget();
        widget._setWidgetTimeout = (fn, delay) => fn();
        widget._addSample = jest.fn();
        widget.activity = {
            logo: {
                synth: {
                    audioURL: "blob:http://localhost/unrelated-recording"
                }
            },
            blocks: {
                loadNewBlocks: jest.fn()
            }
        };
        widget.recordingURL = "blob:http://localhost/old-recording";
        widget.sampleData = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10";
        widget.sampleName = "imported_instrument.wav";
        widget.samplePitch = "do";
        widget.sampleOctave = "4";

        widget.__save();

        expect(widget.sampleData).toBe("data:audio/wav;base64,UklGRiQAAABXQVZFZm10");
        expect(widget.sampleName).toBe("imported_instrument.wav");
        const generatedStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(generatedStack[1][1][1].value[1]).toBe("data:audio/wav;base64,UklGRiQAAABXQVZFZm10");
    });

    test("__save synchronizes take B when take A was previously played without clicking playback first", () => {
        global._ = s => s;
        const widget = makeWidget();
        widget._setWidgetTimeout = (fn, delay) => fn();
        widget._addSample = jest.fn();
        widget.activity = {
            logo: {
                synth: {
                    audioURL: "blob:http://localhost/take-b"
                }
            },
            blocks: {
                loadNewBlocks: jest.fn()
            }
        };
        widget.recordingURL = "blob:http://localhost/take-b";
        widget.sampleData = "blob:http://localhost/take-a";
        widget.sampleName = "Recorded Audio blob:http://localhost/take-a";
        widget._isRecordedSample = true;
        widget.samplePitch = "sol";
        widget.sampleOctave = "4";

        widget.__save();

        expect(widget.recordingURL).toBe("blob:http://localhost/take-b");
        expect(widget.sampleData).toBe("blob:http://localhost/take-b");
        expect(widget.sampleName).toBe("Recorded Audio blob:http://localhost/take-b");
        const generatedStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(generatedStack[1][1][1].value[1]).toBe("blob:http://localhost/take-b");
    });

    test("__save preserves imported WAV file named 'Recorded Audio piano.wav' after a prior recording", async () => {
        const SamplerFiles = require("../SamplerFiles.js");
        const originalFileReader = global.FileReader;
        const originalCustomSamples = global.CUSTOMSAMPLES;
        global._ = s => s;
        global.activity = { textMsg: jest.fn() };
        global.CUSTOMSAMPLES = [];
        global.FileReader = class {
            readAsDataURL(file) {
                this.result = `data:${file.type};base64,UklGRiQAAABXQVZFZm10`;
                queueMicrotask(() => this.onload());
            }
        };

        try {
            const widget = makeWidget();
            SamplerFiles.install.call(widget);
            widget._setWidgetTimeout = fn => fn();
            widget.activity = {
                logo: {
                    synth: {
                        audioURL: "blob:http://localhost/previous-recording"
                    }
                },
                blocks: {
                    loadNewBlocks: jest.fn()
                }
            };

            // Simulate an earlier recording take
            widget.recordingURL = "blob:http://localhost/previous-recording";
            widget.sampleData = "blob:http://localhost/previous-recording";
            widget.sampleName = "Recorded Audio blob:http://localhost/previous-recording";
            widget._isRecordedSample = true;
            widget.samplePitch = "do";
            widget.sampleOctave = "4";

            // Import a WAV whose filename happens to start with "Recorded Audio"
            widget.handleFiles({ name: "Recorded Audio piano.wav", type: "audio/wav" });
            await Promise.resolve();

            expect(widget._isRecordedSample).toBe(false);
            expect(widget.sampleName).toBe("Recorded Audio piano.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,UklGRiQAAABXQVZFZm10");

            widget.__save();

            expect(widget.sampleName).toBe("Recorded Audio piano.wav");
            expect(widget.sampleData).toBe("data:audio/wav;base64,UklGRiQAAABXQVZFZm10");
            expect(widget._isRecordedSample).toBe(false);
            const generatedStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(generatedStack[1][1][1].value[0]).toBe("Recorded Audio piano.wav");
            expect(generatedStack[1][1][1].value[1]).toBe(
                "data:audio/wav;base64,UklGRiQAAABXQVZFZm10"
            );
            expect(generatedStack[2][1][1].value).toEqual([
                "Recorded Audio piano.wav",
                "data:audio/wav;base64,UklGRiQAAABXQVZFZm10"
            ]);
        } finally {
            global.FileReader = originalFileReader;
            global.CUSTOMSAMPLES = originalCustomSamples;
        }
    });

    test("__save persists synth.audioDataURL (data: URL) instead of revocable blob URL across teardown and subsequent takes", () => {
        const originalCustomSamples = global.CUSTOMSAMPLES;
        global.CUSTOMSAMPLES = [];
        const widget = makeWidget();
        widget._setWidgetTimeout = fn => fn();
        widget._addSample = () => {
            global.CUSTOMSAMPLES.push([
                widget.sampleName,
                widget.sampleData,
                widget.samplePitch,
                widget.sampleOctave,
                widget.centAdjustmentValue || 0
            ]);
        };

        try {
            const synth = {
                audioURL: "blob:http://localhost/take-1",
                audioDataURL: "data:audio/wav;base64,dGFrZTE="
            };
            widget.activity = {
                textMsg: jest.fn(),
                logo: { synth },
                blocks: {
                    loadNewBlocks: jest.fn()
                }
            };
            widget.recordingURL = "blob:http://localhost/take-1";
            widget.sampleData = "blob:http://localhost/take-1";
            widget._isRecordedSample = true;
            widget.samplePitch = "do";
            widget.sampleOctave = "4";

            widget.__save();

            expect(widget.sampleData).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(widget.sampleData.startsWith("data:")).toBe(true);
            expect(widget.sampleName).toMatch(/^Recorded Audio [0-9a-f]{8}$/);
            expect(widget.sampleName).not.toContain("data:");
            const firstStack = widget.activity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(firstStack[1][1][1].value[0]).toBe(widget.sampleName);
            expect(firstStack[1][1][1].value[1]).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(firstStack[2][1][1].value[0]).toBe(widget.sampleName);
            expect(firstStack[2][1][1].value[1]).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(global.CUSTOMSAMPLES[0][0]).toBe(widget.sampleName);
            expect(global.CUSTOMSAMPLES[0][1]).toBe("data:audio/wav;base64,dGFrZTE=");

            // Simulate disposeAllInstruments() revoking blob URL and recording a second take
            synth.audioURL = null;
            synth.audioURL = "blob:http://localhost/take-2";
            synth.audioDataURL = "data:audio/wav;base64,dGFrZTI=";

            // Take 1 saved in CUSTOMSAMPLES and block stack remains an intact data: URL
            expect(global.CUSTOMSAMPLES[0][1]).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(firstStack[1][1][1].value[1]).toBe("data:audio/wav;base64,dGFrZTE=");
        } finally {
            global.CUSTOMSAMPLES = originalCustomSamples;
        }
    });

    test("_updateBlocks updates and clears cent adjustment label before caching", () => {
        const widget = makeWidget();
        const cachedLabels = [];
        const mainBlk = {
            value: null,
            text: { text: "custom sample" },
            connections: [0, 2, 3, 4],
            updateCache: jest.fn(() => {
                cachedLabels.push(mainBlk.text.text);
            })
        };
        const audioBlk = { value: null, text: { text: "" }, updateCache: jest.fn() };
        const solBlk = { value: null, text: { text: "" }, updateCache: jest.fn() };
        const octBlk = { value: null, text: { text: "" }, updateCache: jest.fn() };
        const timbreBlk = { connections: [null, 1] };

        widget.timbreBlock = 0;
        widget.sampleName = "piano.wav";
        widget.sampleData = "data:audio/wav;base64,UklGRg==";
        widget.samplePitch = "la";
        widget.sampleOctave = "4";
        widget.activity = {
            blocks: {
                blockList: [timbreBlk, mainBlk, audioBlk, solBlk, octBlk]
            },
            refreshCanvas: jest.fn(),
            saveLocally: jest.fn()
        };

        widget.centAdjustmentValue = 15;
        widget._updateBlocks();
        expect(mainBlk.text.text).toBe("custom sample +15¢");
        expect(cachedLabels[0]).toBe("custom sample +15¢");

        widget.centAdjustmentValue = -10;
        widget._updateBlocks();
        expect(mainBlk.text.text).toBe("custom sample -10¢");
        expect(cachedLabels[1]).toBe("custom sample -10¢");

        widget.centAdjustmentValue = 0;
        widget._updateBlocks();
        expect(mainBlk.text.text).toBe("custom sample");
        expect(cachedLabels[2]).toBe("custom sample");
    });

    test.each([false, true])("__save uses widget activity (global: %s)", hasGlobalTarget => {
        global._ = s => s;
        const originalGlobalActivity = global.activity;
        const globalTextMsg = jest.fn();
        if (hasGlobalTarget) {
            global.activity = { textMsg: globalTextMsg };
        } else {
            delete global.activity;
        }

        try {
            const widget = makeWidget();
            widget._setWidgetTimeout = fn => fn();
            widget._addSample = jest.fn();
            widget.activity = {
                textMsg: jest.fn(),
                logo: { synth: {} },
                blocks: { loadNewBlocks: jest.fn() }
            };
            widget.sampleData = "data:audio/wav;base64,UklGRg==";
            widget.sampleName = "piano.wav";
            widget.samplePitch = "do";
            widget.sampleOctave = "4";

            widget.__save();

            expect(widget.activity.textMsg).toHaveBeenCalledWith(
                "A new sample block was generated.",
                3000
            );
            expect(globalTextMsg).not.toHaveBeenCalled();
        } finally {
            global.activity = originalGlobalActivity;
        }
    });

    test("__save falls back to global.activity.textMsg and completes safely with no target", () => {
        global._ = s => s;
        const originalGlobalActivity = global.activity;

        try {
            const widget = makeWidget();
            widget._setWidgetTimeout = fn => fn();
            widget._addSample = jest.fn();
            widget.activity = {
                logo: { synth: {} },
                blocks: { loadNewBlocks: jest.fn() }
            };
            widget.sampleData = "data:audio/wav;base64,UklGRg==";
            widget.sampleName = "piano.wav";
            widget.samplePitch = "do";
            widget.sampleOctave = "4";

            const globalTextMsg = jest.fn();
            global.activity = { textMsg: globalTextMsg };
            widget.__save();
            expect(globalTextMsg).toHaveBeenCalledWith("A new sample block was generated.", 3000);

            global.activity = {};
            expect(() => widget.__save()).not.toThrow();
            expect(globalTextMsg).toHaveBeenCalledTimes(1);

            delete global.activity;
            expect(() => widget.__save()).not.toThrow();
            expect(globalTextMsg).toHaveBeenCalledTimes(1);
            expect(widget.activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(3);
        } finally {
            global.activity = originalGlobalActivity;
        }
    });
});
