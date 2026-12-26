/**
 * MusicBlocks v3.6.2
 *
 * @author Ashutosh Singh
 *
 * @copyright 2026 Ashutosh Singh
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
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library; if not, write to the Free Software
 * Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA
 */

const ManagedTimer = require("../../utils/ManagedTimer");

global.ManagedTimer = ManagedTimer;
global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
global.MeterWidgetWindow = require("../MeterWidgetWindow.js");
global.MeterWidgetMeter = require("../MeterWidgetMeter.js");
global.MeterWidgetPlayback = require("../MeterWidgetPlayback.js");
global.MeterWidgetWheel = require("../MeterWidgetWheel.js");
global.MeterWidgetSave = require("../MeterWidgetSave.js");
const MeterWidget = require("../meterwidget.js");
global.MeterWidget = MeterWidget;

// --- 1. Global Mocks (Fake the Browser Environment) ---
global._ = msg => msg; // Mock translation function
global.announceToScreenReader = jest.fn();
global.platformColor = {
    selectorBackground: "#FFFFFF",
    selectorBackgroundHOVER: "#EEEEEE",
    modeWheelcolors: ["#FF0000", "#00FF00"],
    orange: "#FFA500"
};
global.PREVIEWVOLUME = 0.5;
global.TONEBPM = 60;
global.last = arr => arr[arr.length - 1];
global.clampNumber = require("../../utils/utils-logic.js").clampNumber;

// Mock docById
global.docById = jest.fn().mockImplementation(id => {
    return {
        style: {},
        innerHTML: "",
        appendChild: jest.fn()
    };
});

// Mock Singer
global.Singer = {
    setSynthVolume: jest.fn(),
    defaultBPMFactor: 60,
    masterBPM: 60,
    masterVolume: [1]
};

// Mock slicePath (Wheelnav dependency)
global.slicePath = jest.fn().mockReturnValue({
    DonutSlice: jest.fn(),
    DonutSliceCustomization: jest.fn().mockReturnValue({})
});

// Mock wheelnav
global.wheelnav = jest.fn().mockImplementation(() => ({
    raphael: {},
    colors: [],
    slicePathFunction: null,
    slicePathCustom: {},
    sliceSelectedPathCustom: {},
    sliceInitPathCustom: {},
    navItems: [],
    createWheel: jest.fn().mockImplementation(function (labels) {
        this.navItems = labels.map(() => ({
            navItem: {
                hide: jest.fn(),
                show: jest.fn()
            },
            navigateFunction: null
        }));
    })
}));
global.wheelnav.cssMeter = false;

// Mock the Window Manager
if (typeof window === "undefined") {
    global.window = {};
}
window.innerWidth = 1024;
let mockAddButton = jest.fn().mockImplementation((img, size, tip) => ({
    onclick: () => {},
    appendChild: jest.fn(),
    setAttribute: jest.fn(),
    textContent: "",
    innerHTML: "",
    tip,
    img
}));

window.widgetWindows = {
    windowFor: jest.fn().mockReturnValue({
        clear: jest.fn(),
        show: jest.fn(),
        destroy: jest.fn(),
        addButton: mockAddButton,
        addInputButton: jest.fn().mockReturnValue({ value: 0, addEventListener: jest.fn() }), // Add this as it might be used
        getWidgetBody: jest.fn().mockReturnValue({
            append: jest.fn(),
            appendChild: jest.fn(), // Tempo uses appendChild
            getElementsByTagName: jest.fn().mockReturnValue([
                {
                    style: {},
                    setAttribute: jest.fn()
                }
            ]),
            insertRow: jest.fn().mockReturnValue({
                insertCell: jest.fn().mockReturnValue({
                    appendChild: jest.fn(),
                    setAttribute: jest.fn()
                })
            })
        }),
        getWidgetFrame: jest.fn().mockReturnValue({
            offsetHeight: 500
        }),
        getDragElement: jest.fn().mockReturnValue({
            offsetHeight: 20
        }),
        isMaximized: jest.fn().mockReturnValue(false),
        sendToCenter: jest.fn(),
        _toolbar: {
            appendChild: jest.fn()
        }
    })
};

// Mock Document
if (typeof document === "undefined") {
    global.document = {};
}

// If document.createElement exists (JSDOM), spy on it. If not, create it.
if (document.createElement) {
    jest.spyOn(document, "createElement").mockImplementation(tag => {
        return {
            style: {},
            innerHTML: "",
            textContent: "",
            children: [],
            className: "",
            append: jest.fn(),
            appendChild: jest.fn(),
            setAttribute: jest.fn(),
            getContext: jest.fn().mockReturnValue({
                // For canvas if needed
                clearRect: jest.fn(),
                beginPath: jest.fn(),
                fillStyle: "",
                ellipse: jest.fn(),
                fill: jest.fn(),
                closePath: jest.fn()
            }),
            insertRow: jest.fn(), // For table
            value: "" // For input
        };
    });
} else {
    document.createElement = jest.fn().mockImplementation(tag => {
        return {
            style: {},
            innerHTML: "",
            textContent: "",
            children: [],
            className: "",
            append: jest.fn(),
            appendChild: jest.fn(),
            setAttribute: jest.fn(),
            getContext: jest.fn().mockReturnValue({
                clearRect: jest.fn(),
                beginPath: jest.fn(),
                fillStyle: "",
                ellipse: jest.fn(),
                fill: jest.fn(),
                closePath: jest.fn()
            }),
            insertRow: jest.fn(),
            value: ""
        };
    });
}

describe("Meter Widget", () => {
    let meterWidget;
    let mockActivity;
    let mockBlockList;

    beforeEach(() => {
        // Mock Blocks
        mockBlockList = {
            1: {
                connections: [null, 2, 3], // meter block connections
                value: "meter"
            },
            2: {
                value: 4, // 4 beats
                text: { text: "4" },
                container: { children: [], setChildIndex: jest.fn() }
            },
            3: {
                connections: [null, null, 4],
                value: "beatValue"
            },
            4: {
                value: 0.25, // quarter note
                text: { text: "0.25" },
                container: { children: [], setChildIndex: jest.fn() }
            }
        };

        // Mock Activity
        mockActivity = {
            logo: {
                _meterBlock: 1,
                resetSynth: jest.fn(),
                synth: {
                    setMasterVolume: jest.fn(),
                    loadSynth: jest.fn(),
                    trigger: jest.fn(),
                    resetSynth: jest.fn()
                },
                turtleDelay: 0,
                runLogoCommands: jest.fn()
            },
            turtles: {
                ithTurtle: jest.fn().mockReturnValue({
                    singer: { bpm: [60] }
                })
            },
            blocks: {
                blockList: mockBlockList,
                loadNewBlocks: jest.fn()
            },
            textMsg: jest.fn(),
            hideMsgs: jest.fn()
        };

        // Initialize Widget
        meterWidget = new MeterWidget(mockActivity, 1);
    });

    test("should initialize correctly", () => {
        expect(mockActivity.logo.synth.setMasterVolume).toHaveBeenCalledWith(global.PREVIEWVOLUME);
        expect(mockActivity.logo.synth.loadSynth).toHaveBeenCalledWith(0, "kick drum");
        expect(mockActivity.logo.synth.loadSynth).toHaveBeenCalledWith(0, "snare drum");
        expect(global.wheelnav).toHaveBeenCalledTimes(3); // meterWheel, beatWheel, playWheel
        expect(announceToScreenReader).toHaveBeenCalledWith("Meter opened");
    });

    test("announces Meter closed on onclose", () => {
        announceToScreenReader.mockClear();

        meterWidget.widgetWindow.onclose();

        expect(announceToScreenReader).toHaveBeenCalledWith("Meter closed");
    });

    test("should handle play button toggle", () => {
        jest.useFakeTimers();

        // Find the play button (first button added)
        // Access mock calls for addButton
        const widgetWindow = window.widgetWindows.windowFor();
        const addButtonCalls = widgetWindow.addButton.mock.calls;

        // Assuming first call is play button based on code reading
        const playButtonLabel = addButtonCalls[0][2];
        expect(playButtonLabel).toBe("Play"); // Basic validation

        const playBtnMock = widgetWindow.addButton.mock.results[0].value;

        // Initial state
        expect(meterWidget._playing).toBe(false);

        // Click Play
        playBtnMock.onclick();
        expect(meterWidget._playing).toBe(true);
        expect(mockActivity.logo.resetSynth).toHaveBeenCalled();
        expect(playBtnMock.setAttribute).toHaveBeenLastCalledWith("aria-label", "Stop");

        // Fast-forward time to unlock click
        jest.advanceTimersByTime(1100);

        for (const item of meterWidget._playWheel.navItems) {
            item.navItem.hide.mockClear();
        }

        // Click Stop
        playBtnMock.onclick();
        expect(meterWidget._playing).toBe(false);
        expect(playBtnMock.setAttribute).toHaveBeenLastCalledWith("aria-label", "Play");
        for (const item of meterWidget._playWheel.navItems) {
            expect(item.navItem.hide).toHaveBeenCalledTimes(1);
        }

        jest.useRealTimers();
    });

    test("should play beat correctly (synthesizer trigger)", () => {
        // Setup strong beats
        meterWidget._strongBeats = [true, false, true, false]; // 4/4 time

        // Trigger play one beat directly or via _playBeat
        meterWidget._playing = true;
        meterWidget.__playOneBeat(0, 500);

        // Expect snare for strong beat
        expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
            0,
            "C4",
            expect.anything(),
            "snare drum",
            null,
            null
        );

        // Clear mock and test weak beat (index 1)
        mockActivity.logo.synth.trigger.mockClear();
        meterWidget.__playOneBeat(1, 500);

        // Expect kick for weak beat
        expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
            0,
            "C4",
            expect.anything(),
            "kick drum",
            null,
            null
        );
    });

    test("should save configuration to blocks", () => {
        // Setup strong beats
        meterWidget._strongBeats = [true, false];

        meterWidget._save();

        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();
        const savedBlocks = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];

        // Verify structure of saved blocks
        // Should produce onbeatdo blocks
        expect(savedBlocks.some(b => b[1] === "onbeatdo")).toBe(true);
        // Should have numbers for the beats (1-based index)
        expect(
            savedBlocks.some(
                b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1].value === 1
            )
        ).toBe(true);
    });

    test("should setup default strong beats for 2/4", () => {
        meterWidget._setupDefaultStrongWeakBeats(2, 0.25);

        expect(meterWidget._strongBeats[0]).toBe(true);
        expect(meterWidget._strongBeats[1]).not.toBe(true);
    });

    test("should setup default strong beats for 6/8", () => {
        meterWidget._setupDefaultStrongWeakBeats(6, 0.125);

        expect(meterWidget._strongBeats[0]).toBe(true);
        expect(meterWidget._strongBeats[3]).toBe(true);

        [1, 2, 4, 5].forEach(i => {
            expect(meterWidget._strongBeats[i]).not.toBe(true);
        });
    });

    test("should not set strong beats for unknown time signature", () => {
        meterWidget._setupDefaultStrongWeakBeats(5, 0.25);

        meterWidget._strongBeats.forEach(b => {
            expect(b).not.toBe(true);
        });
    });

    test("should setup default strong beats for 4/4", () => {
        meterWidget._setupDefaultStrongWeakBeats(4, 0.25);
        expect(meterWidget._strongBeats[0]).toBe(true);
        expect(meterWidget._strongBeats[1]).toBe(false);
        expect(meterWidget._strongBeats[2]).toBe(true);
        expect(meterWidget._strongBeats[3]).toBe(false);
    });

    test("should setup default strong beats for 3/4", () => {
        meterWidget._setupDefaultStrongWeakBeats(3, 0.25);
        expect(meterWidget._strongBeats[0]).toBe(true);
        expect(meterWidget._strongBeats[1]).toBe(false);
        expect(meterWidget._strongBeats[2]).toBe(false);
    });

    test("handles null c2 connection gracefully during initialization without throwing", () => {
        mockActivity.logo._meterBlock = 1;
        mockActivity.blocks.blockList = {
            1: { connections: [null, null, null], value: 4 }
        };

        expect(() => new MeterWidget(mockActivity, 1)).not.toThrow();
    });

    test("falls back to defaults instead of throwing when the meter block has been disposed", () => {
        // Simulates blocks.js's disposeBlock(): blockList[idx] = null, e.g. after
        // the block was evicted from the trash undo history while this widget
        // was still open (see issue #8281).
        mockActivity.logo._meterBlock = 1;
        mockActivity.blocks.blockList = {
            1: null
        };

        const widget = new MeterWidget(mockActivity, 1);
        expect(widget._strongBeats).toHaveLength(4);
        expect(widget._beatCountInput.value).toBe("4");
    });

    test("falls back to defaults when the meter block index is no longer in blockList at all", () => {
        mockActivity.logo._meterBlock = 1;
        mockActivity.blocks.blockList = {};

        const widget = new MeterWidget(mockActivity, 1);
        expect(widget._strongBeats).toHaveLength(4);
        expect(widget._beatCountInput.value).toBe("4");
    });

    test("handles Reset button click when blocks are present and when blocks are missing", () => {
        mockActivity.logo._meterBlock = 1;
        mockActivity.blocks.blockList = {
            1: { connections: [null, 2, 3], value: 4 },
            2: { connections: [null, null, 4], value: 1 / 4 },
            3: {
                value: 4,
                text: { text: "" },
                container: { children: [], setChildIndex: jest.fn() }
            },
            4: {
                value: 4,
                text: { text: "" },
                container: { children: [], setChildIndex: jest.fn() }
            }
        };

        const widget = new MeterWidget(mockActivity, 1);
        const resetCall = mockAddButton.mock.results.find(
            res => res.value && res.value.tip === "Reset"
        );
        if (resetCall && resetCall.value && resetCall.value.onclick) {
            expect(() => resetCall.value.onclick()).not.toThrow();
        }
    });

    test("Reset keeps the entered beat count and beat note value instead of collapsing them to 1", () => {
        mockActivity.logo._meterBlock = 1;
        mockActivity.blocks.blockList = {
            1: { connections: [null, 2, 3], value: 4 },
            2: { connections: [null, null, 4], value: 4 },
            3: { connections: [1, 5, 6], value: 1 / 4 },
            4: {
                value: 4,
                text: { text: "" },
                container: { children: [], setChildIndex: jest.fn() }
            },
            5: {
                value: 1,
                text: { text: "" },
                container: { children: [], setChildIndex: jest.fn() }
            },
            6: {
                value: 4,
                text: { text: "" },
                container: { children: [], setChildIndex: jest.fn() }
            }
        };

        new MeterWidget(mockActivity, 1);

        const toolbar = window.widgetWindows.windowFor()._toolbar;
        const [beatInput, noteInput] = toolbar.appendChild.mock.calls
            .slice(-2)
            .map(call => call[0].children[0]);

        const resetButton = mockAddButton.mock.results
            .filter(res => res.value && res.value.tip === "Reset")
            .pop().value;

        beatInput.value = "7";
        noteInput.value = "8";
        resetButton.onclick();

        expect(beatInput.value).toBe("7");
        expect(noteInput.value).toBe("8");
    });

    test("handles window onclose callback", () => {
        const widget = new MeterWidget(mockActivity, 1);
        if (widget.widgetWindow && widget.widgetWindow.onclose) {
            expect(() => widget.widgetWindow.onclose()).not.toThrow();
            expect(widget._playing).toBe(false);
        }
    });

    test("should restore master volume and stop playing when closed", () => {
        const widgetWindow = window.widgetWindows.windowFor();
        meterWidget._playing = true;

        widgetWindow.onclose();

        expect(meterWidget._playing).toBe(false);
        expect(mockActivity.logo.synth.setMasterVolume).toHaveBeenCalledWith(1);
        expect(widgetWindow.destroy).toHaveBeenCalled();
    });

    test("should stop scheduled beat playback safely when _playing is set to false", () => {
        meterWidget._playing = false;

        expect(() => {
            meterWidget.__playOneBeat(0, 500);
        }).not.toThrow();

        expect(mockActivity.logo.synth.trigger).not.toHaveBeenCalled();
    });

    test("should not attempt to restore master volume when Singer.masterVolume is empty", () => {
        const widgetWindow = window.widgetWindows.windowFor();
        mockActivity.logo.synth.setMasterVolume.mockClear();
        const originalMasterVolume = global.Singer.masterVolume;
        global.Singer.masterVolume = [];

        expect(() => {
            widgetWindow.onclose();
        }).not.toThrow();

        expect(mockActivity.logo.synth.setMasterVolume).not.toHaveBeenCalled();
        global.Singer.masterVolume = originalMasterVolume;
    });

    test("should track beat scheduling with ManagedTimer and cancel on stop and close", () => {
        jest.useFakeTimers();
        expect(meterWidget._timerManager).toBeInstanceOf(ManagedTimer);

        meterWidget._playing = true;
        meterWidget._strongBeats = [true, false, false];
        meterWidget.__playOneBeat(0, 500);

        expect(meterWidget._playBeatTimeout).not.toBeNull();
        expect(meterWidget._timerManager.activeTimeoutCount).toBe(1);

        const widgetWindow = window.widgetWindows.windowFor();
        widgetWindow.onclose();

        expect(meterWidget._playing).toBe(false);
        expect(meterWidget._playBeatTimeout).toBeNull();
        expect(meterWidget._timerManager.activeTimeoutCount).toBe(0);

        jest.useRealTimers();
    });

    describe("Drum Playback and Beat Distinction", () => {
        test("plays snare drum for strong beat and kick drum for weak beat", () => {
            meterWidget._playing = true;
            meterWidget._strongBeats = [true, false];

            meterWidget.__playOneBeat(0, 500);
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                expect.any(Number),
                "snare drum",
                null,
                null
            );

            mockActivity.logo.synth.trigger.mockClear();

            meterWidget.__playOneBeat(1, 500);
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                expect.any(Number),
                "kick drum",
                null,
                null
            );

            const widgetWindow = window.widgetWindows.windowFor();
            widgetWindow.onclose();
            expect(meterWidget._playing).toBe(false);
            expect(meterWidget._playBeatTimeout).toBeNull();
        });
    });

    describe("Block Export with _save()", () => {
        test("generates onbeatdo block stack and calls loadNewBlocks", () => {
            meterWidget._strongBeats = [true, false, true, false];
            meterWidget._save();

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(expect.any(Array));
            const generatedStack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(generatedStack.length).toBe(6);
            expect(generatedStack).toEqual([
                [0, "onbeatdo", 100, 100, [null, 1, 2, 3]],
                [1, ["number", { value: 1 }], 0, 0, [0]],
                [2, ["text", { value: "action" }], 0, 0, [0]],
                [3, "onbeatdo", 0, 0, [0, 4, 5, null]],
                [4, ["number", { value: 3 }], 0, 0, [3]],
                [5, ["text", { value: "action" }], 0, 0, [3]]
            ]);
        });

        test("exports single onbeatdo block stack when only one beat is strong", () => {
            meterWidget._strongBeats = [true, false];
            meterWidget._save();

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith([
                [0, "onbeatdo", 100, 100, [null, 1, 2, null]],
                [1, ["number", { value: 1 }], 0, 0, [0]],
                [2, ["text", { value: "action" }], 0, 0, [0]]
            ]);
        });

        test("exports empty stack when no beats are strong", () => {
            meterWidget._strongBeats = [false, false];
            meterWidget._save();

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith([]);
        });
    });

    describe("Scaling and Timeout Helpers", () => {
        test("scales SVG element when window is maximized", () => {
            const mockSvg = {
                style: {},
                setAttribute: jest.fn()
            };
            const mockFrame = { offsetHeight: 600 };
            const mockDrag = { offsetHeight: 100 };

            meterWidget.getWidgetFrame = jest.fn().mockReturnValue(mockFrame);
            meterWidget.getDragElement = jest.fn().mockReturnValue(mockDrag);
            meterWidget.getWidgetBody = jest.fn().mockReturnValue({
                getElementsByTagName: jest.fn().mockReturnValue([mockSvg])
            });
            meterWidget.isMaximized = jest.fn().mockReturnValue(true);

            meterWidget._scale();
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("height", "500px");
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("width", "500px");
        });

        test("clears and sets widget timeout correctly", () => {
            jest.useFakeTimers();
            try {
                const callback1 = jest.fn();
                const timerId1 = meterWidget._setWidgetTimeout(callback1, 100);

                expect(timerId1).toBeDefined();
                expect(callback1).not.toHaveBeenCalled();

                jest.advanceTimersByTime(99);
                expect(callback1).not.toHaveBeenCalled();

                jest.advanceTimersByTime(1);
                expect(callback1).toHaveBeenCalledTimes(1);

                const callback2 = jest.fn();
                const timerId2 = meterWidget._setWidgetTimeout(callback2, 100);

                expect(meterWidget._clearWidgetTimeout(timerId2)).toBe(true);
                jest.advanceTimersByTime(100);
                expect(callback2).not.toHaveBeenCalled();

                expect(meterWidget._clearWidgetTimeout(null)).toBe(false);
            } finally {
                jest.useRealTimers();
            }
        });
    });

    test("creates inputs with distinct IDs and accessible labels", () => {
        const widgetWindow = window.widgetWindows.windowFor();
        const toolbarCalls = widgetWindow._toolbar.appendChild.mock.calls;
        const inputs = toolbarCalls
            .map(call => call[0] && call[0].querySelector && call[0].querySelector("input"))
            .filter(Boolean);

        const beatCountInput = inputs.find(input => input.id === "beatCount");
        const beatValueInput = inputs.find(input => input.id === "beatValue");

        expect(beatCountInput).toBeDefined();
        expect(beatValueInput).toBeDefined();
        expect(beatCountInput.getAttribute("aria-label")).toBe("Number of beats");
        expect(beatValueInput.getAttribute("aria-label")).toBe("Beat note value");
    });

    describe("the tempo the beats are played at (#9321)", () => {
        let turtles;

        // Turtle 0 is a trashed turtle of a project loaded before; turtle 1 ran the block
        // after setting 120 BPM. Like Turtles.getTurtle, which throws for a missing turtle.
        beforeEach(() => {
            turtles = [{ singer: { bpm: [] } }, { singer: { bpm: [120] } }];
            // A meter of 1/4 beats (the shared mock gives a placeholder string).
            mockBlockList[3].value = 1 / 4;
            mockActivity.turtles.ithTurtle = jest.fn(i => {
                if (!turtles[i]) throw new Error(`Turtle ${i} not found`);
                return turtles[i];
            });
        });

        const beatInterval = widget => {
            const playOneBeat = jest.spyOn(widget, "__playOneBeat").mockImplementation(() => {});
            widget._playBeat();
            return playOneBeat.mock.calls[0][1];
        };

        test("uses the validated meter binding after the shared reference changes", () => {
            mockActivity.logo._meterBlock = null;
            const widget = new MeterWidget(mockActivity, 1, 1, 1);
            expect(widget._meterBlock).toBe(1);
        });

        test("plays at the tempo of the turtle that ran the block, not turtle 0", () => {
            const widget = new MeterWidget(mockActivity, 1, 1);

            // TONEBPM / 120 BPM * 1000 ms * 1/4
            expect(beatInterval(widget)).toBe((global.TONEBPM / 120) * 1000 * 0.25);
        });

        test("keeps that turtle when an earlier turtle is removed", () => {
            const widget = new MeterWidget(mockActivity, 1, 1);
            // Turtles.removeTurtle splices the list, so turtle 1 is now at index 0.
            turtles.splice(0, 1);

            expect(beatInterval(widget)).toBe((global.TONEBPM / 120) * 1000 * 0.25);
        });

        test("uses the latest tempo the turtle set", () => {
            turtles[1].singer.bpm = [120, 90];
            const widget = new MeterWidget(mockActivity, 1, 1);

            expect(beatInterval(widget)).toBe((global.TONEBPM / 90) * 1000 * 0.25);
        });

        test("uses the master tempo when the turtle hasn't set one", () => {
            const widget = new MeterWidget(mockActivity, 1, 0);

            expect(beatInterval(widget)).toBe(
                (global.TONEBPM / global.Singer.masterBPM) * 1000 * 0.25
            );
        });

        test("uses the master tempo when it isn't told which turtle ran it", () => {
            const widget = new MeterWidget(mockActivity, 1);

            expect(mockActivity.turtles.ithTurtle).not.toHaveBeenCalled();
            expect(beatInterval(widget)).toBe(
                (global.TONEBPM / global.Singer.masterBPM) * 1000 * 0.25
            );
        });

        test("scales the interval with the meter's beat value", () => {
            const widget = new MeterWidget(mockActivity, 1, 1);
            widget._beatValue = 1 / 8;

            expect(beatInterval(widget)).toBe((global.TONEBPM / 120) * 1000 * 0.125);
        });
    });

    describe("Playback Indicator Visibility (#9556)", () => {
        beforeEach(() => {
            if (meterWidget._playWheel && meterWidget._playWheel.navItems) {
                meterWidget._playWheel.navItems.forEach(item => {
                    item.navItem.hide.mockClear();
                    item.navItem.show.mockClear();
                });
            }
        });

        test("hides all play wheel beat indicators when stopping playback via Play button", () => {
            jest.useFakeTimers();

            const widgetWindow = window.widgetWindows.windowFor();
            const playBtn = widgetWindow.addButton.mock.results[0].value;

            meterWidget._strongBeats = [true, false, true, false];
            const expectedStrongBeats = [...meterWidget._strongBeats];

            playBtn.onclick();
            expect(meterWidget._playing).toBe(true);

            meterWidget.__playOneBeat(0, 500);
            expect(meterWidget._playWheel.navItems[0].navItem.show).toHaveBeenCalled();

            jest.advanceTimersByTime(1100);

            meterWidget._playWheel.navItems.forEach(item => item.navItem.hide.mockClear());

            playBtn.onclick();
            expect(meterWidget._playing).toBe(false);

            meterWidget._playWheel.navItems.forEach(item => {
                expect(item.navItem.hide).toHaveBeenCalled();
            });

            // Stopping playback preserves the selected strong beats (#9556)
            expect(meterWidget._strongBeats).toEqual(expectedStrongBeats);

            jest.useRealTimers();
        });

        test("hides beat indicators when widget window is closed", () => {
            const widgetWindow = window.widgetWindows.windowFor();
            meterWidget._strongBeats = [true, false, true, false];
            const expectedStrongBeats = [...meterWidget._strongBeats];

            meterWidget._playing = true;
            meterWidget.__playOneBeat(0, 500);

            meterWidget._playWheel.navItems.forEach(item => item.navItem.hide.mockClear());

            widgetWindow.onclose();

            expect(meterWidget._playing).toBe(false);
            meterWidget._playWheel.navItems.forEach(item => {
                expect(item.navItem.hide).toHaveBeenCalled();
            });
            expect(meterWidget._strongBeats).toEqual(expectedStrongBeats);
        });

        test("hides beat indicators when Reset button is clicked", () => {
            const widgetWindow = window.widgetWindows.windowFor();
            const resetBtn = widgetWindow.addButton.mock.results.find(
                res => res.value && res.value.tip === "Reset"
            ).value;

            meterWidget._playing = true;
            meterWidget.__playOneBeat(0, 500);

            meterWidget._playWheel.navItems.forEach(item => item.navItem.hide.mockClear());

            resetBtn.onclick();

            expect(meterWidget._playing).toBe(false);
            meterWidget._playWheel.navItems.forEach(item => {
                expect(item.navItem.hide).toHaveBeenCalled();
            });
        });

        test("safely handles _hidePlaybackIndicator when _playWheel or navItems is undefined or malformed", () => {
            meterWidget._playWheel = null;
            expect(() => meterWidget._hidePlaybackIndicator()).not.toThrow();

            meterWidget._playWheel = {};
            expect(() => meterWidget._hidePlaybackIndicator()).not.toThrow();

            const hide = jest.fn();
            meterWidget._strongBeats = [true, false, false, false, false];
            meterWidget._playWheel = {
                navItems: [null, {}, { navItem: null }, { navItem: {} }, { navItem: { hide } }]
            };
            expect(() => meterWidget._hidePlaybackIndicator()).not.toThrow();
            expect(hide).toHaveBeenCalledTimes(1);
        });
    });
    describe("modules", () => {
        test("loads the five modules before the widget", () => {
            expect(MeterWidget.dependencies).toEqual([
                "widgets/MeterWidgetWindow",
                "widgets/MeterWidgetMeter",
                "widgets/MeterWidgetPlayback",
                "widgets/MeterWidgetWheel",
                "widgets/MeterWidgetSave",
                "widgets/meterwidget"
            ]);
        });

        test("installModules is done once every module is defined", () => {
            expect(MeterWidget._modulesInstalled).toBe(true);
            expect(MeterWidget.installModules()).toBe(true);
            expect(typeof MeterWidget.prototype._stopPlayback).toBe("function");
        });
    });

    describe("running the block again while the widget is open", () => {
        test("stops the beats of the widget it replaces", () => {
            jest.useFakeTimers();
            try {
                meterWidget._playing = true;
                meterWidget._playBeat();
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);

                mockActivity.logo.meterWidget = meterWidget;
                const replacement = new MeterWidget(mockActivity, 1);
                jest.advanceTimersByTime(5000);

                expect(replacement).not.toBe(meterWidget);
                expect(meterWidget._playing).toBe(false);
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);
            } finally {
                jest.useRealTimers();
            }
        });
    });

    describe("fallback beats when meter block is missing", () => {
        test("populates beat count input with 4 when _meterBlock is null and keeps 4 on Reset", () => {
            mockActivity.logo._meterBlock = null;
            const widget = new MeterWidget(mockActivity, 1);

            expect(widget._strongBeats).toHaveLength(4);
            expect(widget._beatCountInput.value).toBe("4");

            const resetBtn = mockAddButton.mock.results
                .map(r => r.value)
                .reverse()
                .find(btn => btn && btn.tip === "Reset");
            expect(resetBtn).toBeDefined();
            resetBtn.onclick();

            expect(widget._beatCountInput.value).toBe("4");
        });
    });
});
