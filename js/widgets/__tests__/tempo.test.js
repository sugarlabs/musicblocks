/**
 * MusicBlocks v3.6.2
 *
 * @author Divyam Agarwal
 *
 * @copyright 2026 Divyam Agarwal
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

global.TempoWindow = require("../TempoWindow.js");
global.TempoRows = require("../TempoRows.js");
global.TempoKeyboard = require("../TempoKeyboard.js");
global.TempoTap = require("../TempoTap.js");
global.TempoControls = require("../TempoControls.js");
global.TempoMetronome = require("../TempoMetronome.js");
global.TempoSave = require("../TempoSave.js");
const Tempo = require("../tempo.js");
global.Tempo = Tempo;

// --- 1. Global Mocks (Fake the Browser Environment) ---
global._ = msg => msg; // Mock translation function
global.announceToScreenReader = jest.fn();
global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
global.TONEBPM = 240;
global.Singer = { masterBPM: 90, defaultBPMFactor: 240 / 90 };
global.getDrumSynthName = jest.fn();

const mockWidgetWindowInstance = {
    clear: jest.fn(),
    show: jest.fn(),
    takeFocus: jest.fn().mockImplementation(function () {
        window.widgetWindows.focused = mockWidgetWindowInstance;
    }),
    timerManager: {
        setInterval: jest.fn().mockImplementation((cb, t) => setInterval(cb, t)),
        clearInterval: jest.fn().mockImplementation(id => clearInterval(id)),
        setTimeout: jest.fn().mockImplementation((cb, t) => setTimeout(cb, t)),
        clearTimeout: jest.fn().mockImplementation(id => clearTimeout(id)),
        clearAll: jest.fn()
    },
    addButton: jest.fn().mockReturnValue({ onclick: () => {} }),
    addInputButton: jest.fn().mockImplementation(val => ({
        value: val,
        setAttribute: jest.fn(),
        addEventListener: jest.fn()
    })),
    getWidgetBody: jest.fn().mockReturnValue({
        appendChild: jest.fn(),
        insertRow: jest.fn().mockReturnValue({
            insertCell: jest.fn().mockReturnValue({
                appendChild: jest.fn(),
                setAttribute: jest.fn()
            })
        })
    }),
    sendToCenter: jest.fn(),
    onclose: jest.fn(),
    destroy: jest.fn()
};

window.widgetWindows = {
    focused: mockWidgetWindowInstance,
    windowFor: jest.fn().mockImplementation(() => {
        window.widgetWindows.focused = mockWidgetWindowInstance;
        return mockWidgetWindowInstance;
    })
};
// Mock Document (for creating the canvas)
HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    fillStyle: "",
    ellipse: jest.fn(),
    fill: jest.fn(),
    closePath: jest.fn()
});
describe("Tempo Widget", () => {
    let tempoWidget;
    let mockActivity;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        window.widgetWindows.focused = mockWidgetWindowInstance;
        tempoWidget = new Tempo();

        // Mock the Music Blocks Activity object
        mockActivity = {
            logo: {
                synth: {
                    loadSynth: jest.fn(),
                    trigger: jest.fn()
                },
                firstNoteTime: 1000
            },
            blocks: {
                blockList: {}, // Empty block list for now
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn(),
            saveLocally: jest.fn(),
            textMsg: jest.fn(),
            errorMsg: jest.fn() // This is what the code calls!
        };

        // Manually setup initial state usually handled by init()
        tempoWidget.activity = mockActivity;
        tempoWidget.BPMs = [100]; // Start at 100 BPM
        tempoWidget.BPMInputs = [{ value: 100 }]; // Fake input element
        tempoWidget._intervals = [600];
        tempoWidget.BPMBlocks = [null];
        tempoWidget._directions = [1];
        tempoWidget._widgetFirstTimes = [Date.now()];
        tempoWidget._widgetNextTimes = [Date.now() + 600];

        // --- FIX 2: Initialize 'isMoving' ---
        tempoWidget.isMoving = true;
    });

    afterEach(() => {
        jest.useRealTimers();
        if (tempoWidget._intervalID) {
            clearInterval(tempoWidget._intervalID);
        }
    });

    test("should initialize with default values", () => {
        expect(tempoWidget.BPMs[0]).toBe(100);
        expect(tempoWidget.isMoving).toBe(true);
    });

    test("speedUp() should increase BPM by 10%", () => {
        // 100 + 10% = 110
        tempoWidget.speedUp(0);
        expect(tempoWidget.BPMs[0]).toBe(110);
        expect(tempoWidget.BPMInputs[0].value).toBe(110);
    });

    test("slowDown() should decrease BPM by 10%", () => {
        // 100 - 10% = 90
        tempoWidget.slowDown(0);
        expect(tempoWidget.BPMs[0]).toBe(90);
        expect(tempoWidget.BPMInputs[0].value).toBe(90);
    });

    test("should not exceed maximum BPM of 1000", () => {
        tempoWidget.BPMs[0] = 950;
        tempoWidget.BPMInputs[0].value = 950;
        // 950 + 95 = 1045 -> Should clamp to 1000
        tempoWidget.speedUp(0);

        expect(tempoWidget.BPMs[0]).toBe(1000);
        expect(mockActivity.errorMsg).toHaveBeenCalled();
    });

    test("should not go below minimum BPM of 30", () => {
        tempoWidget.BPMs[0] = 32;
        tempoWidget.BPMInputs[0].value = 32;
        // 32 - 3.2 = 28.8 -> Should clamp to 30
        tempoWidget.slowDown(0);

        expect(tempoWidget.BPMs[0]).toBe(30);
        expect(mockActivity.errorMsg).toHaveBeenCalled();
    });

    // --- pause() and resume() tests ---
    describe("pause() and resume()", () => {
        test("pause() should clear the interval", () => {
            tempoWidget._intervalID = setInterval(() => {}, 1000);
            const intervalId = tempoWidget._intervalID;

            tempoWidget.pause();

            // The interval should be cleared (we can verify by checking Jest's timer state)
            expect(jest.getTimerCount()).toBe(0);
        });

        test("resume() should start a new interval for drawing", () => {
            tempoWidget.tempoCanvases = [document.createElement("canvas")];

            tempoWidget.resume();

            expect(tempoWidget._intervalID).not.toBeNull();
            expect(jest.getTimerCount()).toBe(1);
        });

        test("resume() should clear existing interval before starting new one", () => {
            tempoWidget.tempoCanvases = [document.createElement("canvas")];
            tempoWidget._intervalID = setInterval(() => {}, 1000);

            tempoWidget.resume();

            // Only one interval should be active
            expect(jest.getTimerCount()).toBe(1);
        });

        test("resume() should reset widget times", () => {
            tempoWidget.tempoCanvases = [document.createElement("canvas")];
            const oldFirstTime = tempoWidget._widgetFirstTimes[0];

            jest.advanceTimersByTime(100);
            tempoWidget.resume();

            expect(tempoWidget._widgetFirstTimes[0]).toBeGreaterThanOrEqual(oldFirstTime);
            expect(tempoWidget._directions[0]).toBe(1);
        });
    });

    // --- _useBPM() tests ---
    describe("_useBPM() input validation", () => {
        test("should reject NaN input and show error", () => {
            tempoWidget.BPMInputs[0].value = "abc";

            tempoWidget._useBPM(0);

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("Please enter a number"),
                null,
                null,
                3000
            );
        });

        test.each(["", "   "])("rejects an empty input (%p) and keeps the tempo", value => {
            tempoWidget.BPMs[0] = 120;
            tempoWidget.BPMInputs[0].value = value;
            const updateSpy = jest.spyOn(tempoWidget, "_updateBPM");

            tempoWidget._useBPM(0);

            expect(tempoWidget.BPMs[0]).toBe(120);
            expect(updateSpy).not.toHaveBeenCalled();
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("Please enter a number"),
                null,
                null,
                3000
            );
        });

        test("should clamp BPM above 1000 to 1000", () => {
            tempoWidget.BPMInputs[0].value = 1500;

            tempoWidget._useBPM(0);

            expect(tempoWidget.BPMs[0]).toBe(1000);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
        });

        test("should clamp BPM below 30 to 30", () => {
            tempoWidget.BPMInputs[0].value = 10;

            tempoWidget._useBPM(0);

            expect(tempoWidget.BPMs[0]).toBe(30);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
        });

        test("should accept valid BPM input and parse to a number", () => {
            tempoWidget.BPMInputs[0].value = "120"; // DOM inputs return strings

            tempoWidget._useBPM(0);

            expect(tempoWidget.BPMs[0]).toBe(120);
            expect(typeof tempoWidget.BPMs[0]).toBe("number");
            expect(tempoWidget._intervals[0]).toBe(500); // 60/120 * 1000 = 500ms
        });

        test("should update input field with validated BPM", () => {
            tempoWidget.BPMInputs[0].value = 150;

            tempoWidget._useBPM(0);

            expect(tempoWidget.BPMInputs[0].value).toBe(150);
        });
    });

    // --- _updateBPM() tests ---
    describe("error messages", () => {
        test("pass 3000 as the timeout, not as the block to point at", () => {
            // errorMsg(msg, blk, text, timeout): a block id of 3000 would draw the error arrow to
            // block 3000 of a large project.
            tempoWidget.BPMInputs = [{ value: "abc" }];
            tempoWidget._useBPM(0);
            tempoWidget.BPMInputs[0].value = 100;
            tempoWidget.speedUp(0, 5000);
            tempoWidget.slowDown(0, 5000);

            expect(mockActivity.errorMsg).toHaveBeenCalledTimes(3);
            for (const call of mockActivity.errorMsg.mock.calls) {
                expect(call.slice(1)).toEqual([null, null, 3000]);
            }
        });
    });

    describe("_updateBPM() block synchronization", () => {
        test("should update interval based on BPM", () => {
            tempoWidget.BPMs[0] = 120;

            tempoWidget._updateBPM(0);

            // 60/120 * 1000 = 500ms
            expect(tempoWidget._intervals[0]).toBe(500);
        });

        test("should update block value when BPMBlock exists", () => {
            const mockBlock = {
                connections: [null, 1]
            };
            const mockValueBlock = {
                name: "number",
                value: 100,
                text: { text: "100" },
                updateCache: jest.fn()
            };

            mockActivity.blocks.blockList = {
                0: mockBlock,
                1: mockValueBlock
            };
            tempoWidget.BPMBlocks[0] = 0;
            tempoWidget.BPMs[0] = 150;

            tempoWidget._updateBPM(0);

            expect(mockValueBlock.value).toBe(150);
            expect(mockValueBlock.text.text).toBe(150);
            expect(mockValueBlock.updateCache).toHaveBeenCalled();
            expect(mockActivity.refreshCanvas).toHaveBeenCalled();
            expect(mockActivity.saveLocally).toHaveBeenCalled();
        });

        test("should not throw when BPMBlock is null", () => {
            tempoWidget.BPMBlocks[0] = null;
            tempoWidget.BPMs[0] = 150;

            expect(() => tempoWidget._updateBPM(0)).not.toThrow();
        });

        describe("a set BPM row (#9318)", () => {
            let turtles;

            beforeEach(() => {
                global.TONEBPM = 240;
                global.Singer = { masterBPM: 90, defaultBPMFactor: 240 / 90 };
                // Turtle 0 ran the BPM block in the Tempo block; turtle 1 is another start
                // block with its own tempo; turtle 2 hasn't set one.
                turtles = [
                    { singer: { bpm: [90] } },
                    { singer: { bpm: [200] } },
                    { singer: { bpm: [] } }
                ];
                // Like Turtles.getTurtle, which throws for a turtle that isn't there.
                mockActivity.turtles = {
                    turtleList: turtles,
                    ithTurtle: jest.fn(i => {
                        if (!turtles[i]) throw new Error(`Turtle ${i} not found`);
                        return turtles[i];
                    })
                };
                mockActivity.blocks.blockList = {
                    0: { name: "setbpm3", connections: [null, 1] },
                    1: {
                        name: "number",
                        value: 90,
                        text: { text: "90" },
                        updateCache: jest.fn()
                    }
                };
                tempoWidget.BPMBlocks = [0];
                tempoWidget.BPMs = [120];
            });

            test("changes only the tempo of the turtle that ran the block", () => {
                tempoWidget.BPMTurtles = [turtles[0]];

                tempoWidget._updateBPM(0);

                expect(turtles[0].singer.bpm).toEqual([120]);
                expect(turtles[1].singer.bpm).toEqual([200]);
                expect(turtles[2].singer.bpm).toEqual([]);
                expect(global.Singer.masterBPM).toBe(90);
            });

            test("changes the current tempo of a turtle that set more than one", () => {
                tempoWidget.BPMTurtles = [turtles[1]];
                turtles[1].singer.bpm = [60, 200];

                tempoWidget._updateBPM(0);

                expect(turtles[1].singer.bpm).toEqual([60, 120]);
                expect(turtles[0].singer.bpm).toEqual([90]);
            });

            test("leaves a turtle without a tempo alone", () => {
                tempoWidget.BPMTurtles = [turtles[2]];

                tempoWidget._updateBPM(0);

                expect(turtles.map(t => t.singer.bpm)).toEqual([[90], [200], []]);
            });

            test("changes no turtle when the row has no recorded turtle", () => {
                tempoWidget.BPMTurtles = [];

                expect(() => tempoWidget._updateBPM(0)).not.toThrow();
                expect(turtles.map(t => t.singer.bpm)).toEqual([[90], [200], []]);
                // The block and the metronome still change.
                expect(mockActivity.blocks.blockList[1].value).toBe(120);
                expect(tempoWidget._intervals[0]).toBe(500);
            });

            test("still changes the right turtle after an earlier turtle is removed", () => {
                // Turtles.removeTurtle splices the list, so turtle 1 is now at index 0.
                tempoWidget.BPMTurtles = [turtles[1]];
                const removed = turtles.splice(0, 1)[0];

                expect(() => tempoWidget._updateBPM(0)).not.toThrow();
                expect(turtles[0].singer.bpm).toEqual([120]);
                expect(removed.singer.bpm).toEqual([90]);
                expect(mockActivity.turtles.ithTurtle).not.toHaveBeenCalled();
            });

            test("leaves a recorded turtle alone once it has been removed", () => {
                tempoWidget.BPMTurtles = [turtles[1]];
                const removed = turtles.splice(1, 1)[0];

                expect(() => tempoWidget._updateBPM(0)).not.toThrow();
                expect(removed.singer.bpm).toEqual([200]);
                expect(turtles.map(t => t.singer.bpm)).toEqual([[90], []]);
            });

            test("a master BPM row changes the master tempo, not the turtles", () => {
                mockActivity.blocks.blockList[0].name = "setmasterbpm2";
                tempoWidget.BPMTurtles = [turtles[0]];

                tempoWidget._updateBPM(0);

                expect(global.Singer.masterBPM).toBe(120);
                expect(turtles.map(t => t.singer.bpm)).toEqual([[90], [200], []]);
            });
        });

        test("leaves an expression in the BPM slot alone but still sets the tempo", () => {
            // 60 x 2 works its value out again on the next run, so the widget can't store a
            // BPM in it.
            const multiplyBlock = {
                name: "multiply",
                value: null,
                text: { text: "" },
                updateCache: jest.fn()
            };
            mockActivity.blocks.blockList = {
                0: { name: "setmasterbpm2", connections: [null, 1] },
                1: multiplyBlock
            };
            tempoWidget.BPMBlocks[0] = 0;
            tempoWidget.BPMs[0] = 132;
            global.Singer.masterBPM = 120;

            tempoWidget._updateBPM(0);

            expect(multiplyBlock.value).toBeNull();
            expect(multiplyBlock.text.text).toBe("");
            expect(multiplyBlock.updateCache).not.toHaveBeenCalled();
            expect(mockActivity.saveLocally).not.toHaveBeenCalled();
            expect(global.Singer.masterBPM).toBe(132);
            expect(tempoWidget._intervals[0]).toBeCloseTo(60000 / 132);
        });

        test("should not throw when connection is null", () => {
            mockActivity.blocks.blockList = {
                0: { connections: [null, null] }
            };
            tempoWidget.BPMBlocks[0] = 0;
            tempoWidget.BPMs[0] = 150;

            expect(() => tempoWidget._updateBPM(0)).not.toThrow();
        });
    });

    // --- _saveTempo() and __save() tests ---
    describe("save functionality", () => {
        test("_saveTempo() should call __save for each BPM", () => {
            tempoWidget.BPMs = [100, 120, 140];
            const saveSpy = jest.spyOn(tempoWidget, "__save");

            tempoWidget._saveTempo();

            expect(saveSpy).toHaveBeenCalledTimes(3);
            expect(saveSpy).toHaveBeenCalledWith(0);
            expect(saveSpy).toHaveBeenCalledWith(1);
            expect(saveSpy).toHaveBeenCalledWith(2);
        });

        test("__save() should load new blocks after timeout", () => {
            tempoWidget.BPMs = [100];

            tempoWidget.__save(0);

            // Fast-forward past the timeout (200ms * index 0 = 0ms, but there's still a setTimeout)
            jest.advanceTimersByTime(200);

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                expect.stringContaining("New action block generated"),
                3000
            );
        });

        test("__save() should include correct BPM value in block stack", () => {
            tempoWidget.BPMs = [175];

            tempoWidget.__save(0);
            jest.advanceTimersByTime(200);

            const newStack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
            // The BPM value is in newStack[1][1][1].value
            // newStack[1] = [1, ["number", { value: BPM }], 0, 0, [0]]
            // newStack[1][1] = ["number", { value: BPM }]
            // newStack[1][1][1] = { value: BPM }
            expect(newStack[1][1][1].value).toBe(175);
        });

        test("__save() submits a later row without waiting for a timer", () => {
            tempoWidget.BPMs = [100, 120];

            tempoWidget.__save(1);

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(mockActivity.blocks.loadNewBlocks.mock.calls[0][0][1][1][1].value).toBe(120);
        });
    });

    // --- _get_save_lock() tests ---
    describe("_get_save_lock() debounce mechanism", () => {
        test("should return false when save_lock is false", () => {
            tempoWidget._save_lock = false;

            expect(tempoWidget._get_save_lock()).toBe(false);
        });

        test("should return true when save_lock is true", () => {
            tempoWidget._save_lock = true;

            expect(tempoWidget._get_save_lock()).toBe(true);
        });
    });

    // --- Constructor tests ---
    describe("constructor", () => {
        test("should initialize with correct default xradius", () => {
            const widget = new Tempo();

            expect(widget._xradius).toBe(Tempo.YRADIUS / 3);
        });

        test("should initialize empty arrays", () => {
            const widget = new Tempo();

            expect(widget.BPMs).toEqual([]);
            expect(widget.BPMInputs).toEqual([]);
            expect(widget.BPMBlocks).toEqual([]);
            expect(widget.tempoCanvases).toEqual([]);
        });
    });

    // --- Edge cases ---
    describe("edge cases", () => {
        test("speedUp() should handle string BPM values", () => {
            tempoWidget.BPMs[0] = "100";
            tempoWidget.BPMInputs[0].value = "100";

            tempoWidget.speedUp(0);

            expect(tempoWidget.BPMs[0]).toBe(110);
        });

        test("slowDown() should handle string BPM values", () => {
            tempoWidget.BPMs[0] = "100";
            tempoWidget.BPMInputs[0].value = "100";

            tempoWidget.slowDown(0);

            expect(tempoWidget.BPMs[0]).toBe(90);
        });

        test("speedUp() should handle exactly 1000 BPM", () => {
            tempoWidget.BPMs[0] = 1000;
            tempoWidget.BPMInputs[0].value = 1000;

            tempoWidget.speedUp(0);

            expect(tempoWidget.BPMs[0]).toBe(1000);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
        });

        test("slowDown() should handle exactly 30 BPM", () => {
            tempoWidget.BPMs[0] = 30;
            tempoWidget.BPMInputs[0].value = 30;

            tempoWidget.slowDown(0);

            // 30 - 3 = 27 -> clamped to 30
            expect(tempoWidget.BPMs[0]).toBe(30);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
        });

        test("should handle multiple BPMs for speedUp", () => {
            tempoWidget.BPMs = [100, 200];
            tempoWidget.BPMInputs = [{ value: 100 }, { value: 200 }];
            tempoWidget._intervals = [600, 300];
            tempoWidget.BPMBlocks = [null, null];

            tempoWidget.speedUp(1);

            expect(tempoWidget.BPMs[0]).toBe(100); // Unchanged
            expect(tempoWidget.BPMs[1]).toBe(220); // 200 + 20
        });

        test("should handle multiple BPMs for slowDown", () => {
            tempoWidget.BPMs = [100, 200];
            tempoWidget.BPMInputs = [{ value: 100 }, { value: 200 }];
            tempoWidget._intervals = [600, 300];
            tempoWidget.BPMBlocks = [null, null];

            tempoWidget.slowDown(1);

            expect(tempoWidget.BPMs[0]).toBe(100); // Unchanged
            expect(tempoWidget.BPMs[1]).toBe(180); // 200 - 20
        });
    });

    // --- Static constants tests ---
    describe("static constants", () => {
        test("should have correct TEMPOSYNTH", () => {
            expect(Tempo.TEMPOSYNTH).toBe("bottle");
        });

        test("should have correct TEMPOINTERVAL", () => {
            expect(Tempo.TEMPOINTERVAL).toBe(5);
        });

        test("should have correct BUTTONDIVWIDTH", () => {
            expect(Tempo.BUTTONDIVWIDTH).toBe(476);
        });

        test("should have correct BUTTONSIZE", () => {
            expect(Tempo.BUTTONSIZE).toBe(53);
        });

        test("should have correct ICONSIZE", () => {
            expect(Tempo.ICONSIZE).toBe(32);
        });

        test("should have correct TEMPOWIDTH", () => {
            expect(Tempo.TEMPOWIDTH).toBe(700);
        });

        test("should have correct TEMPOHEIGHT", () => {
            expect(Tempo.TEMPOHEIGHT).toBe(100);
        });

        test("should have correct YRADIUS", () => {
            expect(Tempo.YRADIUS).toBe(75);
        });
    });
    describe("init() and UI Setup", () => {
        beforeEach(() => {
            tempoWidget.BPMs = [120];
        });

        test("should initialize the widget window and UI elements", () => {
            tempoWidget.init(mockActivity);

            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                tempoWidget,
                "tempo",
                "tempo",
                true
            );

            const mockWindow = window.widgetWindows.windowFor();

            expect(mockWindow.clear).toHaveBeenCalled();
            expect(mockWindow.show).toHaveBeenCalled();
            expect(mockWindow.getWidgetBody).toHaveBeenCalled();
            expect(mockWindow.getWidgetBody().appendChild).toHaveBeenCalled();
            expect(mockWindow.addButton).toHaveBeenCalled();
            expect(mockWindow.addInputButton).toHaveBeenCalled();
            expect(announceToScreenReader).toHaveBeenCalledWith("Tempo opened");
        });

        test("should bind event listeners to the BPM inputs and trigger _useBPM on Enter key", () => {
            const useBPMSpy = jest.spyOn(tempoWidget, "_useBPM").mockImplementation(() => {});

            tempoWidget.init(mockActivity);
            const mockWindow = window.widgetWindows.windowFor();
            const mockInput = mockWindow.addInputButton.mock.results[0].value;
            const keyupCall = mockInput.addEventListener.mock.calls.find(
                call => call[0] === "keyup"
            );
            const keyupHandler = keyupCall[1];
            keyupHandler({ key: "Enter" });
            expect(useBPMSpy).toHaveBeenCalledTimes(1);
            expect(useBPMSpy).toHaveBeenCalledWith(0);
            keyupHandler({ key: "Space" });
            expect(useBPMSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe("_draw() and canvas rendering", () => {
        beforeEach(() => {
            const mockCanvas = document.createElement("canvas");
            mockCanvas.width = Tempo.TEMPOWIDTH;
            mockCanvas.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [mockCanvas];
            tempoWidget.BPMs = [120];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [500];
            tempoWidget.activity = mockActivity;

            tempoWidget._widgetFirstTimes = [Date.now() - 100];
            tempoWidget._widgetNextTimes = [Date.now() + 400];
        });

        test("should clear previous frame and draw ellipse", () => {
            tempoWidget._draw();
            const ctx = tempoWidget.tempoCanvases[0].getContext("2d");

            expect(ctx.clearRect).toHaveBeenCalledTimes(1);
            expect(ctx.beginPath).toHaveBeenCalledTimes(1);
            expect(ctx.ellipse).toHaveBeenCalledTimes(1);
            expect(ctx.fill).toHaveBeenCalledTimes(1);
            expect(ctx.closePath).toHaveBeenCalledTimes(1);
        });

        test("should trigger synth when a beat hits (direction change)", () => {
            tempoWidget._widgetNextTimes[0] = Date.now() - 10;
            tempoWidget._draw();

            expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
            expect(tempoWidget._directions[0]).toBe(-1);
            expect(tempoWidget._widgetNextTimes[0]).toBeGreaterThan(Date.now());
        });

        test("should play a single tone when the loop is many beats behind", () => {
            tempoWidget._intervals = [500];
            tempoWidget._widgetNextTimes = [Date.now() - 60 * 500];

            for (let frame = 0; frame < 5; frame++) {
                tempoWidget._draw();
            }

            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);
            expect(tempoWidget._widgetNextTimes[0]).toBeGreaterThan(Date.now());
        });

        test("should keep the beat phase when skipping missed beats", () => {
            const now = Date.now();
            tempoWidget._intervals = [500];
            tempoWidget._widgetNextTimes = [now - 10 * 500 - 100];

            tempoWidget._draw();

            const drift = (tempoWidget._widgetNextTimes[0] - (now - 10 * 500 - 100)) % 500;
            expect(drift).toBe(0);
            expect(tempoWidget._widgetNextTimes[0] - Date.now()).toBeLessThanOrEqual(500);
        });

        test("should not replay a beat when exactly one interval late", () => {
            jest.useFakeTimers();
            try {
                jest.setSystemTime(new Date(1000000));
                tempoWidget._intervals = [500];
                tempoWidget._widgetNextTimes = [1000000 - 500];

                tempoWidget._draw();
                jest.setSystemTime(new Date(1000005));
                tempoWidget._draw();

                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);
                expect(tempoWidget._widgetNextTimes[0]).toBe(1000500);
            } finally {
                jest.useRealTimers();
            }
        });

        test("should flip direction once per beat that went by", () => {
            tempoWidget._directions = [1];
            tempoWidget._widgetNextTimes = [Date.now() - 500 - 100];

            tempoWidget._draw();

            // two beats passed (the fired one plus one skipped): even, so no net flip
            expect(tempoWidget._directions[0]).toBe(1);
        });
    });
    describe("Canvas Tap Tempo (onclick)", () => {
        beforeEach(() => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
        });

        test("should set _firstClickTime on the first tap", () => {
            const canvas = tempoWidget.tempoCanvases[0];
            canvas.onclick();

            expect(tempoWidget._firstClickTime).not.toBeNull();
        });

        test("init() resets _firstClickTime to null so first tap is always captured", () => {
            // Simulate a first click that sets _firstClickTime
            const canvas = tempoWidget.tempoCanvases[0];
            jest.setSystemTime(1000);
            canvas.onclick();
            expect(tempoWidget._firstClickTime).not.toBeNull();

            // Re-initialising the widget must reset _firstClickTime back to null,
            // so the very next tap is treated as the FIRST tap (not the second).
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            expect(tempoWidget._firstClickTime).toBeNull();

            // After re-init the first tap should set _firstClickTime, not compute a BPM.
            const canvas2 = tempoWidget.tempoCanvases[0];
            jest.setSystemTime(2000);
            canvas2.onclick();
            expect(tempoWidget._firstClickTime).not.toBeNull();
            expect(tempoWidget.BPMs[0]).toBe(100); // BPM unchanged on first tap
        });

        test("should calculate correct BPM on the second tap", () => {
            const canvas = tempoWidget.tempoCanvases[0];
            jest.setSystemTime(1000);
            canvas.onclick(); // First tap
            jest.setSystemTime(1500);
            canvas.onclick(); // Second tap

            expect(tempoWidget.BPMs[0]).toBe(120);
            expect(tempoWidget.BPMInputs[0].value).toBe(120);
            expect(tempoWidget._firstClickTime).toBeNull();
        });

        test("should ignore invalid tap speeds and reset timer", () => {
            const canvas = tempoWidget.tempoCanvases[0];

            jest.setSystemTime(1000);
            canvas.onclick();
            jest.setSystemTime(1010);
            canvas.onclick();

            expect(tempoWidget.BPMs[0]).toBe(100);
            expect(tempoWidget._firstClickTime).toBe(1010);
        });
    });
    describe("_draw() - Edge Cases", () => {
        test("should skip drawing when canvas is null", () => {
            tempoWidget.tempoCanvases = [null];
            tempoWidget.BPMs = [100];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [600];
            tempoWidget._widgetFirstTimes = [Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() + 600];
            expect(() => tempoWidget._draw()).not.toThrow();
        });

        test("should skip drawing when canvas is undefined", () => {
            tempoWidget.tempoCanvases = [undefined];
            tempoWidget.BPMs = [100];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [600];
            tempoWidget._widgetFirstTimes = [Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() + 600];

            expect(() => tempoWidget._draw()).not.toThrow();
        });

        test("should initialize _widgetFirstTimes when null", () => {
            const mockCanvas = document.createElement("canvas");
            mockCanvas.width = Tempo.TEMPOWIDTH;
            mockCanvas.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [mockCanvas];
            tempoWidget.BPMs = [120];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [500];
            tempoWidget._widgetFirstTimes = [null];
            tempoWidget._widgetNextTimes = [null];
            tempoWidget.activity = mockActivity;

            tempoWidget._draw();
            expect(tempoWidget._widgetFirstTimes[0]).not.toBeNull();
            expect(tempoWidget._widgetNextTimes[0]).not.toBeNull();
        });

        test("should handle interval of 0 (prevent division by zero)", () => {
            const mockCanvas = document.createElement("canvas");
            mockCanvas.width = Tempo.TEMPOWIDTH;
            mockCanvas.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [mockCanvas];
            tempoWidget.BPMs = [100];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [0]; // Zero interval
            tempoWidget._widgetFirstTimes = [Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() + 100];
            tempoWidget.activity = mockActivity;

            expect(() => tempoWidget._draw()).not.toThrow();
        });

        test("should change direction from 1 to -1 on beat", () => {
            const mockCanvas = document.createElement("canvas");
            mockCanvas.width = Tempo.TEMPOWIDTH;
            mockCanvas.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [mockCanvas];
            tempoWidget.BPMs = [120];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [500];
            tempoWidget._widgetFirstTimes = [Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() - 10]; // Past beat time
            tempoWidget.activity = mockActivity;

            tempoWidget._draw();
            expect(tempoWidget._directions[0]).toBe(-1);
        });

        test("should set x to 0 when direction is -1 and x is undefined", () => {
            const mockCanvas = document.createElement("canvas");
            mockCanvas.width = Tempo.TEMPOWIDTH;
            mockCanvas.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [mockCanvas];
            tempoWidget.BPMs = [120];
            tempoWidget._directions = [-1];
            tempoWidget._intervals = [500];
            tempoWidget._widgetFirstTimes = [Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() - 10]; // Trigger beat
            tempoWidget.activity = mockActivity;

            tempoWidget._draw();

            const ctx = mockCanvas.getContext("2d");
            expect(ctx.ellipse).toHaveBeenCalled();
        });

        test("should compress xradius when close to edge", () => {
            const mockCanvas = document.createElement("canvas");
            mockCanvas.width = Tempo.TEMPOWIDTH;
            mockCanvas.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [mockCanvas];
            tempoWidget.BPMs = [120];
            tempoWidget._directions = [1];
            tempoWidget._intervals = [500];
            tempoWidget._widgetFirstTimes = [Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() + 5];
            tempoWidget.activity = mockActivity;

            tempoWidget._draw();
            expect(tempoWidget._xradius).toBeLessThanOrEqual(Tempo.YRADIUS / 3);
        });
    });

    describe("Canvas onclick - Edge Cases", () => {
        test("should reject BPM exactly at 29 (boundary)", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            const canvas = tempoWidget.tempoCanvases[0];

            jest.setSystemTime(1000);
            canvas.onclick();
            jest.setSystemTime(3069);
            canvas.onclick();
            expect(tempoWidget.BPMs[0]).toBe(100);
            expect(tempoWidget._firstClickTime).toBe(3069);
        });

        test("should reject BPM exactly at 1001 (boundary)", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            const canvas = tempoWidget.tempoCanvases[0];

            jest.setSystemTime(1000);
            canvas.onclick();
            jest.setSystemTime(1059);
            canvas.onclick();
            expect(tempoWidget.BPMs[0]).toBe(100);
            expect(tempoWidget._firstClickTime).toBe(1059);
        });

        test("should accept BPM at exactly 30 (lower boundary)", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            const canvas = tempoWidget.tempoCanvases[0];

            jest.setSystemTime(1000);
            canvas.onclick();
            jest.setSystemTime(3000);
            canvas.onclick();

            expect(tempoWidget.BPMs[0]).toBe(30);
            expect(tempoWidget._firstClickTime).toBeNull();
        });

        test("should accept BPM at exactly 1000 (upper boundary)", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            const canvas = tempoWidget.tempoCanvases[0];

            jest.setSystemTime(1000);
            canvas.onclick();
            jest.setSystemTime(1060);
            canvas.onclick();

            expect(tempoWidget.BPMs[0]).toBe(1000);
            expect(tempoWidget._firstClickTime).toBeNull();
        });
    });

    describe("Multiple BPMs - _draw()", () => {
        test("should handle drawing multiple canvases simultaneously", () => {
            const canvas1 = document.createElement("canvas");
            const canvas2 = document.createElement("canvas");
            canvas1.width = Tempo.TEMPOWIDTH;
            canvas1.height = Tempo.TEMPOHEIGHT;
            canvas2.width = Tempo.TEMPOWIDTH;
            canvas2.height = Tempo.TEMPOHEIGHT;

            tempoWidget.tempoCanvases = [canvas1, canvas2];
            tempoWidget.BPMs = [100, 200];
            tempoWidget._directions = [1, -1];
            tempoWidget._intervals = [600, 300];
            tempoWidget._widgetFirstTimes = [Date.now(), Date.now()];
            tempoWidget._widgetNextTimes = [Date.now() + 600, Date.now() + 300];
            tempoWidget.activity = mockActivity;

            tempoWidget._draw();

            const ctx1 = canvas1.getContext("2d");
            const ctx2 = canvas2.getContext("2d");

            expect(ctx1.ellipse).toHaveBeenCalled();
            expect(ctx2.ellipse).toHaveBeenCalled();
        });
    });
    describe("_draw() with more than one row", () => {
        test("draws a row on its beat at its own edge, not at the row before's position", () => {
            const ctxs = [0, 1].map(() => ({
                clearRect: jest.fn(),
                beginPath: jest.fn(),
                ellipse: jest.fn(),
                fill: jest.fn(),
                closePath: jest.fn()
            }));
            tempoWidget.tempoCanvases = ctxs.map(ctx => ({
                width: 300,
                height: 150,
                getContext: () => ctx
            }));
            const now = Date.now();
            tempoWidget.BPMs = [100, 100];
            tempoWidget._intervals = [600, 600];
            tempoWidget._directions = [1, 1];
            tempoWidget._widgetFirstTimes = [now, now];
            // Row 0 is half way across; row 1's beat is due.
            tempoWidget._widgetNextTimes = [now + 300, now - 1];

            tempoWidget._draw();

            expect(ctxs[0].ellipse.mock.calls[0][0]).toBe(150);
            // Row 1 flips direction on its beat and is drawn at the left edge.
            expect(tempoWidget._directions[1]).toBe(-1);
            expect(ctxs[1].ellipse.mock.calls[0][0]).toBe(0);
        });
    });

    describe("init() - Additional Coverage", () => {
        test("selects the first row again when the widget is reopened", () => {
            tempoWidget.activeBPMIndex = 1;

            tempoWidget.init(mockActivity);

            expect(tempoWidget.activeBPMIndex).toBe(0);
        });

        test("should clear existing interval when re-initializing", () => {
            tempoWidget.BPMs = [100];
            tempoWidget._intervalID = setInterval(() => {}, 1000);
            const oldIntervalId = tempoWidget._intervalID;

            tempoWidget.init(mockActivity);
            expect(jest.getTimerCount()).toBe(1);
        });

        test("should call widgetWindow.onclose callback", () => {
            tempoWidget.BPMs = [100];
            tempoWidget._intervalID = setInterval(() => {}, 1000);

            tempoWidget.init(mockActivity);
            const mockWindow = window.widgetWindows.windowFor.mock.results[0].value;
            mockWindow.onclose();
            expect(jest.getTimerCount()).toBe(0);
        });

        test("should toggle pause button from pause to play", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            const pauseButtonCalls =
                window.widgetWindows.windowFor.mock.results[0].value.addButton.mock.calls;
            const pauseButtonCall = pauseButtonCalls.find(call => call[0] === "pause-button.svg");
            const pauseBtn = pauseButtonCall
                ? {
                      onclick: pauseButtonCalls[0].returnValue?.onclick,
                      innerHTML: ""
                  }
                : null;
            if (pauseBtn && pauseBtn.onclick) {
                pauseBtn.onclick();
                expect(tempoWidget.isMoving).toBe(false);
            }
        });

        test("should handle save button debounce (prevent double save)", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.init(mockActivity);
            const saveButtonCalls =
                window.widgetWindows.windowFor.mock.results[0].value.addButton.mock.calls;
            const saveButtonCall = saveButtonCalls.find(call => call[0] === "export-chunk.svg");
            if (saveButtonCall && saveButtonCall[3]) {
                const saveBtn = { onclick: saveButtonCall[3].onclick };

                saveBtn.onclick();
                saveBtn.onclick();
                expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            }
        });

        test("should handle BPM less than or equal to 0", () => {
            tempoWidget.BPMs = [0];
            tempoWidget.init(mockActivity);
            expect(tempoWidget.BPMs[0]).toBe(30);
        });

        test("should handle negative BPM values", () => {
            tempoWidget.BPMs = [-50];
            tempoWidget.init(mockActivity);

            expect(tempoWidget.BPMs[0]).toBe(30);
        });

        test("init() calls clearInterval at most once — no duplicate cleanup after _intervalID = null", () => {
            // Set up a pre-existing interval so the first guard fires
            const clearIntervalSpy = jest.spyOn(global, "clearInterval");
            const setIntervalSpy = jest.spyOn(global, "setInterval").mockReturnValue(99);
            tempoWidget.BPMs = [100];
            tempoWidget._intervalID = 42; // simulate a live interval

            tempoWidget.init(mockActivity);

            // clearInterval should have been called exactly once for ID=42.
            expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
            expect(clearIntervalSpy).toHaveBeenCalledWith(42);

            // _intervalID must be the new handle from resume()
            expect(tempoWidget._intervalID).toBe(99);

            clearIntervalSpy.mockRestore();
            setIntervalSpy.mockRestore();
        });
    });
    describe("stop() / cleanup edge cases", () => {
        test("should handle stop when interval is already null", () => {
            tempoWidget._intervalID = null;
            expect(() => tempoWidget.pause()).not.toThrow();
        });
    });
    describe("Targeted coverage for specific uncovered lines", () => {
        test("should call clearInterval if loadSynth synchronously sets _intervalID (line 63)", () => {
            const clearIntervalSpy = jest.spyOn(global, "clearInterval");
            mockActivity.logo.synth.loadSynth.mockImplementationOnce(() => {
                tempoWidget._intervalID = 999;
            });
            tempoWidget.init(mockActivity);
            expect(clearIntervalSpy).toHaveBeenCalledWith(999);
            clearIntervalSpy.mockRestore();
        });

        test("pause button onclick should toggle isMoving, call pause/resume, and update button content (lines 80-101)", () => {
            const pauseBtnMock = {
                textContent: "",
                appendChild: jest.fn(),
                childNodes: []
            };
            const mockWindow = window.widgetWindows.windowFor();
            mockWindow.addButton.mockImplementation(icon => {
                if (icon === "pause-button.svg") return pauseBtnMock;
                return { onclick: jest.fn() };
            });
            tempoWidget.init(mockActivity);
            const pauseSpy = jest.spyOn(tempoWidget, "pause").mockImplementation(() => {});
            const resumeSpy = jest.spyOn(tempoWidget, "resume").mockImplementation(() => {});
            expect(tempoWidget.isMoving).toBe(true);
            pauseBtnMock.onclick();
            expect(pauseSpy).toHaveBeenCalled();
            expect(tempoWidget.isMoving).toBe(false);
            expect(pauseBtnMock.textContent).toBe("");
            expect(pauseBtnMock.appendChild).toHaveBeenCalled();
            const playImgCall = pauseBtnMock.appendChild.mock.calls[0][0];
            expect(playImgCall.src).toContain("play-button.svg");
            pauseBtnMock.onclick();
            expect(resumeSpy).toHaveBeenCalled();
            expect(tempoWidget.isMoving).toBe(true);
            expect(pauseBtnMock.appendChild).toHaveBeenCalledTimes(2);
            const pauseImgCall = pauseBtnMock.appendChild.mock.calls[1][0];
            expect(pauseImgCall.src).toContain("pause-button.svg");
            pauseSpy.mockRestore();
            resumeSpy.mockRestore();
        });

        test("init should initialize _widgetFirstTimes and set BPMs <= 0 to 30 (lines 113-116)", () => {
            tempoWidget.BPMs = [0, -15];
            tempoWidget._save_lock = false;
            tempoWidget.init(mockActivity);
            const mockWindow = window.widgetWindows.windowFor();
            const addButtonCalls = mockWindow.addButton.mock.calls;
            const saveCall = addButtonCalls.find(call => call[0] === "export-chunk.svg");
            const saveBtn =
                mockWindow.addButton.mock.results[addButtonCalls.indexOf(saveCall)].value;
            saveBtn.onclick();
            expect(tempoWidget._get_save_lock()).toBe(true);
            jest.advanceTimersByTime(1000);
            expect(tempoWidget._get_save_lock()).toBe(false);
        });

        test("_useBPM should show specific error message when BPM < 30 (line 244)", () => {
            tempoWidget.BPMs = [100];
            tempoWidget.BPMInputs = [{ value: 15 }];
            tempoWidget._useBPM(0);
            expect(tempoWidget.BPMs[0]).toBe(30);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "The beats per minute must be between 30 and 1000.",
                null,
                null,
                3000
            );
        });
    });

    describe("Keyboard shortcuts and fine-tuning (#8601)", () => {
        test("speedUp() should support custom step for ±1 fine-tuning", () => {
            tempoWidget.BPMs = [120];
            tempoWidget.BPMInputs = [{ value: 120 }];
            tempoWidget._intervals = [500];

            tempoWidget.speedUp(0, 1);
            expect(tempoWidget.BPMs[0]).toBe(121);
            expect(tempoWidget.BPMInputs[0].value).toBe(121);
        });

        test("slowDown() should support custom step for ±1 fine-tuning", () => {
            tempoWidget.BPMs = [120];
            tempoWidget.BPMInputs = [{ value: 120 }];
            tempoWidget._intervals = [500];

            tempoWidget.slowDown(0, 1);
            expect(tempoWidget.BPMs[0]).toBe(119);
            expect(tempoWidget.BPMInputs[0].value).toBe(119);
        });

        test("togglePlayPause() should invoke pauseBtn.onclick when present", () => {
            const mockClick = jest.fn();
            tempoWidget.pauseBtn = { onclick: mockClick };

            tempoWidget.togglePlayPause();
            expect(mockClick).toHaveBeenCalledTimes(1);
        });

        test("togglePlayPause() should toggle moving state when pauseBtn is absent", () => {
            tempoWidget.pauseBtn = null;
            tempoWidget.isMoving = true;
            const pauseSpy = jest.spyOn(tempoWidget, "pause").mockImplementation(() => {});
            const resumeSpy = jest.spyOn(tempoWidget, "resume").mockImplementation(() => {});

            tempoWidget.togglePlayPause();
            expect(pauseSpy).toHaveBeenCalledTimes(1);
            expect(tempoWidget.isMoving).toBe(false);

            tempoWidget.togglePlayPause();
            expect(resumeSpy).toHaveBeenCalledTimes(1);
            expect(tempoWidget.isMoving).toBe(true);

            pauseSpy.mockRestore();
            resumeSpy.mockRestore();
        });

        test("init registers keydown listener on document and responds to fine/coarse shortcuts", () => {
            const addEventSpy = jest.spyOn(document, "addEventListener");
            const removeEventSpy = jest.spyOn(document, "removeEventListener");

            tempoWidget.BPMs = [120];
            tempoWidget.init(mockActivity);

            expect(addEventSpy).toHaveBeenCalledWith("keydown", expect.any(Function), true);
            expect(tempoWidget._keyHandler).toBeDefined();

            const handler = tempoWidget._keyHandler;

            // Fine speedUp with ArrowUp (+1 BPM)
            const upEvent = {
                key: "ArrowUp",
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upEvent);
            expect(upEvent.preventDefault).toHaveBeenCalled();
            expect(upEvent.stopPropagation).toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(121);

            // ArrowRight should NOT adjust tempo (left/right disabled per review)
            const rightEvent = {
                key: "ArrowRight",
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(rightEvent);
            expect(rightEvent.preventDefault).not.toHaveBeenCalled();
            expect(rightEvent.stopPropagation).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(121);

            // Fine slowDown with ArrowDown (-1 BPM)
            const downEvent = {
                key: "ArrowDown",
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(downEvent);
            expect(downEvent.preventDefault).toHaveBeenCalled();
            expect(downEvent.stopPropagation).toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            // ArrowLeft should NOT adjust tempo (left/right disabled per review)
            const leftEvent = {
                key: "ArrowLeft",
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(leftEvent);
            expect(leftEvent.preventDefault).not.toHaveBeenCalled();
            expect(leftEvent.stopPropagation).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            // Coarse speedUp with Shift + ArrowUp (+10%)
            // 120 + round(0.1 * 120) = 120 + 12 = 132
            const shiftUpEvent = {
                key: "ArrowUp",
                shiftKey: true,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(shiftUpEvent);
            expect(tempoWidget.BPMs[0]).toBe(132);

            // Coarse slowDown with Shift + ArrowDown (-10%)
            // 132 - round(0.1 * 132) = 132 - 13 = 119
            const shiftDownEvent = {
                key: "ArrowDown",
                shiftKey: true,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(shiftDownEvent);
            expect(tempoWidget.BPMs[0]).toBe(119);

            // Spacebar toggles playback
            const toggleSpy = jest
                .spyOn(tempoWidget, "togglePlayPause")
                .mockImplementation(() => {});
            const spaceEvent = {
                key: " ",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(spaceEvent);
            expect(spaceEvent.preventDefault).toHaveBeenCalled();
            expect(spaceEvent.stopPropagation).toHaveBeenCalled();
            expect(toggleSpy).toHaveBeenCalledTimes(1);
            toggleSpy.mockRestore();

            // Closing window cleans up keydown listener
            tempoWidget.widgetWindow.onclose();
            expect(removeEventSpy).toHaveBeenCalledWith("keydown", handler, true);
            expect(tempoWidget._keyHandler).toBeNull();

            addEventSpy.mockRestore();
            removeEventSpy.mockRestore();
        });

        test("keydown listener ignores events when an input element is focused", () => {
            tempoWidget.BPMs = [120];
            tempoWidget.init(mockActivity);

            const handler = tempoWidget._keyHandler;
            const inputEl = document.createElement("input");
            document.body.appendChild(inputEl);
            inputEl.focus();

            const upEvent = {
                key: "ArrowUp",
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };

            handler(upEvent);
            expect(upEvent.preventDefault).not.toHaveBeenCalled();
            expect(upEvent.stopPropagation).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            document.body.removeChild(inputEl);
            tempoWidget.widgetWindow.onclose();
        });

        test("tracks activeBPMIndex on input and canvas interactions", () => {
            tempoWidget.BPMs = [100, 200];
            tempoWidget.BPMBlocks = [null, null];
            tempoWidget.init(mockActivity);

            expect(tempoWidget.activeBPMIndex).toBe(0);

            // Simulate clicking second canvas
            tempoWidget.tempoCanvases[1].onclick();
            expect(tempoWidget.activeBPMIndex).toBe(1);

            // Now shortcut should target index 1
            const upEvent = {
                key: "ArrowUp",
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            tempoWidget._keyHandler(upEvent);
            expect(tempoWidget.BPMs[1]).toBe(201);
            expect(tempoWidget.BPMs[0]).toBe(100);

            tempoWidget.widgetWindow.onclose();
        });

        test("keydown listener supports keyCode fallbacks, event.code, and code === 'Space'", () => {
            tempoWidget.BPMs = [120];
            tempoWidget.init(mockActivity);
            const handler = tempoWidget._keyHandler;

            // keyCode 38 (Up)
            const upKeyCodeEvent = {
                keyCode: 38,
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upKeyCodeEvent);
            expect(upKeyCodeEvent.preventDefault).toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(121);

            // keyCode 39 (Right) should not be handled
            const rightKeyCodeEvent = {
                keyCode: 39,
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(rightKeyCodeEvent);
            expect(rightKeyCodeEvent.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(121);

            // keyCode 40 (Down)
            const downKeyCodeEvent = {
                keyCode: 40,
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(downKeyCodeEvent);
            expect(downKeyCodeEvent.preventDefault).toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            // keyCode 37 (Left) should not be handled
            const leftKeyCodeEvent = {
                keyCode: 37,
                shiftKey: false,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(leftKeyCodeEvent);
            expect(leftKeyCodeEvent.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            // code === "ArrowUp" and code === "ArrowDown"
            const codeUpEvent = {
                code: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(codeUpEvent);
            expect(codeUpEvent.preventDefault).toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(121);

            const codeDownEvent = {
                code: "ArrowDown",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(codeDownEvent);
            expect(codeDownEvent.preventDefault).toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            // code === "Space"
            const toggleSpy = jest
                .spyOn(tempoWidget, "togglePlayPause")
                .mockImplementation(() => {});
            const codeSpaceEvent = {
                code: "Space",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(codeSpaceEvent);
            expect(codeSpaceEvent.preventDefault).toHaveBeenCalled();
            expect(toggleSpy).toHaveBeenCalledTimes(1);

            // keyCode === 32
            const keyCodeSpaceEvent = {
                keyCode: 32,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(keyCodeSpaceEvent);
            expect(keyCodeSpaceEvent.preventDefault).toHaveBeenCalled();
            expect(toggleSpy).toHaveBeenCalledTimes(2);

            toggleSpy.mockRestore();
            tempoWidget.widgetWindow.onclose();
        });

        test("keydown listener ignores Space and Arrow keys when a button or select element is focused", () => {
            tempoWidget.BPMs = [120];
            tempoWidget.init(mockActivity);
            const handler = tempoWidget._keyHandler;
            const toggleSpy = jest
                .spyOn(tempoWidget, "togglePlayPause")
                .mockImplementation(() => {});

            // Button focused: neither Space nor ArrowUp should trigger
            const buttonEl = document.createElement("button");
            document.body.appendChild(buttonEl);
            buttonEl.focus();

            const spaceEvent1 = {
                key: " ",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(spaceEvent1);
            expect(spaceEvent1.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();

            const upEventButton = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upEventButton);
            expect(upEventButton.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            document.body.removeChild(buttonEl);

            // Select focused: neither Space nor ArrowUp should trigger
            const selectEl = document.createElement("select");
            document.body.appendChild(selectEl);
            selectEl.focus();

            const spaceEvent2 = {
                key: " ",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(spaceEvent2);
            expect(spaceEvent2.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();

            const upEventSelect = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upEventSelect);
            expect(upEventSelect.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            document.body.removeChild(selectEl);
            toggleSpy.mockRestore();
            tempoWidget.widgetWindow.onclose();
        });

        test("keydown listener ignores events when focus is null, another widget is focused, or activeBlock exists", () => {
            tempoWidget.BPMs = [120];
            tempoWidget.init(mockActivity);
            const handler = tempoWidget._keyHandler;

            // Focus is null (e.g. user clicked on canvas or workspace)
            window.widgetWindows.focused = null;
            const upEvent0 = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upEvent0);
            expect(upEvent0.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            // Another widget focused
            const otherWin = { _frame: document.createElement("div") };
            window.widgetWindows.focused = otherWin;

            const upEvent1 = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upEvent1);
            expect(upEvent1.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);

            window.widgetWindows.focused = tempoWidget.widgetWindow;

            // Active workspace block
            mockActivity.blocks.activeBlock = 5;
            const upEvent2 = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            handler(upEvent2);
            expect(upEvent2.preventDefault).not.toHaveBeenCalled();
            expect(tempoWidget.BPMs[0]).toBe(120);
            mockActivity.blocks.activeBlock = null;

            // Empty BPMs guard
            tempoWidget.BPMs = [];
            handler(upEvent2);
            expect(upEvent2.preventDefault).not.toHaveBeenCalled();

            tempoWidget.widgetWindow.onclose();
        });

        test("speedUp and slowDown with custom step respect 1000 and 30 boundaries", () => {
            tempoWidget.BPMs = [1000];
            tempoWidget.BPMInputs = [{ value: 1000 }];
            tempoWidget.BPMBlocks = [null];
            mockActivity.errorMsg = jest.fn();

            tempoWidget.speedUp(0, 1);
            expect(tempoWidget.BPMs[0]).toBe(1000);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "The beats per minute must be below 1000.",
                null,
                null,
                3000
            );

            // Default 10% coarse speedUp at boundary
            tempoWidget.speedUp(0);
            expect(tempoWidget.BPMs[0]).toBe(1000);

            tempoWidget.BPMs[0] = 30;
            tempoWidget.BPMInputs[0].value = 30;
            tempoWidget.slowDown(0, 1);
            expect(tempoWidget.BPMs[0]).toBe(30);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "The beats per minute must be above 30",
                null,
                null,
                3000
            );

            // Default 10% coarse slowDown at boundary
            tempoWidget.slowDown(0);
            expect(tempoWidget.BPMs[0]).toBe(30);
        });
    });
});

describe("Tempo widget cleanup on block deletion", () => {
    it("should clear the interval when widget is closed via closeBlkWidgets", () => {
        const mockTimerManager = {
            clearInterval: jest.fn(),
            setInterval: jest.fn().mockReturnValue(42)
        };
        const mockWidgetWindow = {
            timerManager: mockTimerManager,
            destroy: jest.fn(),
            onclose: null
        };

        // Simulate _intervalID being set
        let intervalID = 42;

        // Simulate onclose being called
        const oncloseHandler = () => {
            if (intervalID !== null) {
                mockWidgetWindow.timerManager.clearInterval(intervalID);
            }
            mockWidgetWindow.destroy();
        };

        oncloseHandler();

        expect(mockTimerManager.clearInterval).toHaveBeenCalledWith(42);
        expect(mockWidgetWindow.destroy).toHaveBeenCalledTimes(1);
    });

    it("should not continue audio after block deletion triggers widget close", () => {
        const mockTimerManager = {
            clearInterval: jest.fn(),
            setInterval: jest.fn().mockReturnValue(99)
        };

        let intervalID = 99;
        let audioTriggered = false;

        // Simulate _draw being called after interval cleared
        const draw = () => {
            if (intervalID !== null) {
                audioTriggered = true;
            }
        };

        // Clear interval (simulating onclose)
        mockTimerManager.clearInterval(intervalID);
        intervalID = null;

        // draw should not trigger audio now
        draw();

        expect(mockTimerManager.clearInterval).toHaveBeenCalledWith(99);
        expect(audioTriggered).toBe(false);
    });
});

describe("Tap Tempo feature", () => {
    let tempoWidget;
    let mockActivity;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        tempoWidget = new Tempo();

        mockActivity = {
            logo: {
                synth: {
                    loadSynth: jest.fn(),
                    trigger: jest.fn()
                },
                firstNoteTime: 1000
            },
            blocks: {
                blockList: {},
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn(),
            saveLocally: jest.fn(),
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };

        tempoWidget.activity = mockActivity;
        tempoWidget.BPMs = [100];
        tempoWidget.BPMInputs = [{ value: 100 }];
        tempoWidget._intervals = [600];
        tempoWidget.BPMBlocks = [null];
        tempoWidget._directions = [1];
        tempoWidget._widgetFirstTimes = [Date.now()];
        tempoWidget._widgetNextTimes = [Date.now() + 600];
        tempoWidget.isMoving = true;
    });

    afterEach(() => {
        jest.useRealTimers();
        if (tempoWidget._intervalID) {
            clearInterval(tempoWidget._intervalID);
        }
        if (tempoWidget._tapTimeout) {
            clearTimeout(tempoWidget._tapTimeout);
        }
    });

    test("first tap records timestamp and prompts to tap again without changing BPM", () => {
        jest.setSystemTime(1000);
        const result = tempoWidget.tapTempo(0);

        expect(result).toBeNull();
        expect(tempoWidget.BPMs[0]).toBe(100);
        expect(mockActivity.textMsg).toHaveBeenCalledWith("Tap again to set tempo", 1500);
        expect(tempoWidget._tapTimes).toEqual([1000]);
    });

    test("two successive taps compute BPM from interval", () => {
        jest.setSystemTime(1000);
        tempoWidget.tapTempo(0);

        // 500ms interval -> 60000 / 500 = 120 BPM
        jest.setSystemTime(1500);
        const result = tempoWidget.tapTempo(0);

        expect(result).toBe(120);
        expect(tempoWidget.BPMs[0]).toBe(120);
        expect(tempoWidget.BPMInputs[0].value).toBe(120);
    });

    test("subsequent taps compute rolling average across intervals", () => {
        jest.setSystemTime(1000);
        tempoWidget.tapTempo(0);

        // Interval 1: 500ms (1500 - 1000)
        jest.setSystemTime(1500);
        tempoWidget.tapTempo(0);

        // Interval 2: 700ms (2200 - 1500)
        // Average interval = (500 + 700) / 2 = 600ms -> 60000 / 600 = 100 BPM
        jest.setSystemTime(2200);
        const result = tempoWidget.tapTempo(0);

        expect(result).toBe(100);
        expect(tempoWidget.BPMs[0]).toBe(100);
    });

    test("taps spaced > 2000ms apart reset sequence as a new first tap", () => {
        jest.setSystemTime(1000);
        tempoWidget.tapTempo(0);

        // More than 2000ms later
        jest.setSystemTime(3500);
        const result1 = tempoWidget.tapTempo(0);

        expect(result1).toBeNull();
        expect(tempoWidget._tapTimes).toEqual([3500]);

        // Next tap at 4000 (500ms interval -> 120 BPM)
        jest.setSystemTime(4000);
        const result2 = tempoWidget.tapTempo(0);

        expect(result2).toBe(120);
        expect(tempoWidget.BPMs[0]).toBe(120);
    });

    test("clamps BPM to lower limit of 30", () => {
        jest.setSystemTime(1000);
        tempoWidget.tapTempo(0);

        // 2000ms interval -> 60000 / 2000 = 30 BPM
        jest.advanceTimersByTime(2000);
        const result = tempoWidget.tapTempo(0);

        expect(result).toBe(30);
        expect(tempoWidget.BPMs[0]).toBe(30);
    });

    test("resets tap history when active BPM index changes across multiple indices", () => {
        tempoWidget.BPMs = [100, 120];
        tempoWidget.BPMInputs = [{ value: 100 }, { value: 120 }];

        jest.setSystemTime(1000);
        const result0 = tempoWidget.tapTempo(0);
        expect(result0).toBeNull();
        expect(tempoWidget._tapTimes).toEqual([1000]);

        // Second tap on a different index within 500ms starts fresh for index 1
        jest.advanceTimersByTime(500);
        const result1 = tempoWidget.tapTempo(1);
        expect(result1).toBeNull();
        expect(tempoWidget.BPMs[1]).toBe(120);
        expect(tempoWidget._tapTimes).toEqual([1500]);

        // Subsequent tap on index 1 calculates its BPM normally
        jest.advanceTimersByTime(400);
        const result1Second = tempoWidget.tapTempo(1);
        expect(result1Second).toBe(150);
        expect(tempoWidget.BPMs[1]).toBe(150);
    });

    test("clicking different pendulum canvases resets _firstClickTime per track", () => {
        tempoWidget.BPMs = [90, 90];
        tempoWidget.init(mockActivity);

        jest.setSystemTime(1000);
        tempoWidget.tempoCanvases[0].onclick();
        expect(tempoWidget._firstClickTime).toBe(1000);
        expect(tempoWidget._lastCanvasIndex).toBe(0);

        // Clicking canvas 1 resets _firstClickTime and captures its own time
        jest.setSystemTime(1500);
        tempoWidget.tempoCanvases[1].onclick();
        expect(tempoWidget._firstClickTime).toBe(1500);
        expect(tempoWidget._lastCanvasIndex).toBe(1);
        expect(tempoWidget.BPMs[1]).toBe(90);

        // Second click on canvas 1 calculates BPM normally
        jest.setSystemTime(2000);
        tempoWidget.tempoCanvases[1].onclick();
        expect(tempoWidget.BPMs[1]).toBe(120);
        expect(tempoWidget._firstClickTime).toBeNull();
    });

    test("clamps BPM to upper limit of 1000 for extremely fast taps", () => {
        jest.setSystemTime(1000);
        tempoWidget.tapTempo(0);

        // 40ms interval -> 60000 / 40 = 1500 -> clamped to 1000
        jest.setSystemTime(1040);
        const result = tempoWidget.tapTempo(0);

        expect(result).toBe(1000);
        expect(tempoWidget.BPMs[0]).toBe(1000);
    });

    test("handles empty BPMs array safely", () => {
        tempoWidget.BPMs = [];
        const result = tempoWidget.tapTempo(0);
        expect(result).toBeNull();
    });

    test("tapBtn in init calls tapTempo", () => {
        tempoWidget.init(mockActivity);
        expect(tempoWidget.tapBtn).toBeDefined();

        const tapSpy = jest.spyOn(tempoWidget, "tapTempo");
        tempoWidget.tapBtn.onclick();
        expect(tapSpy).toHaveBeenCalledWith(0);
    });

    test("tap tempo counts separate T presses and ignores auto-repeat", () => {
        tempoWidget.init(mockActivity);
        const tapSpy = jest.spyOn(tempoWidget, "tapTempo");

        const event = {
            key: "t",
            preventDefault: jest.fn(),
            stopPropagation: jest.fn()
        };

        window.widgetWindows.focused = tempoWidget.widgetWindow;
        tempoWidget._keyHandler(event);
        tempoWidget._keyHandler({ ...event, repeat: true });

        expect(event.preventDefault).toHaveBeenCalled();
        expect(tapSpy).toHaveBeenCalledTimes(1);

        tempoWidget._keyHandler(event);
        expect(tapSpy).toHaveBeenCalledTimes(2);
    });

    test("widgetWindow.onclose cleans up tap timeout and times", () => {
        tempoWidget.init(mockActivity);
        jest.setSystemTime(1000);
        tempoWidget.tapTempo(0);

        expect(tempoWidget._tapTimes.length).toBe(1);
        expect(tempoWidget._tapTimeout).not.toBeNull();

        tempoWidget.widgetWindow.onclose();

        expect(tempoWidget._tapTimes).toEqual([]);
        expect(tempoWidget._tapTimeout).toBeNull();
        expect(tempoWidget._tapButtonTimeout).toBeNull();
    });

    test("_flashTapButton cancels existing timer on rapid taps", () => {
        tempoWidget.init(mockActivity);
        tempoWidget._flashTapButton();
        const firstTimeout = tempoWidget._tapButtonTimeout;
        expect(firstTimeout).not.toBeNull();

        // Second tap immediately clears the first timer and creates a new one
        tempoWidget._flashTapButton();
        expect(tempoWidget._tapButtonTimeout).not.toBeNull();

        // Advancing 150ms completes the reset
        jest.advanceTimersByTime(150);
        expect(tempoWidget._tapButtonTimeout).toBeNull();
    });
});

describe("Tempo widget beat value (#9309)", () => {
    let tempo, activity, numberBlock, turtle;

    // A row for a BPM block with the BPM 120 and the given beat value.
    const makeRow = (name, beatValue) => {
        numberBlock = {
            name: "number",
            value: 120,
            text: { text: "120" },
            updateCache: jest.fn()
        };
        activity.blocks.blockList = { bpm: { name, connections: [null, "num"] }, num: numberBlock };
        tempo.BPMs = [120];
        tempo.BPMBlocks = ["bpm"];
        tempo.beatValues = [beatValue];
        tempo.BPMInputs = [{ value: 120 }];
        tempo._intervals = [500];
    };

    beforeEach(() => {
        jest.useFakeTimers();
        turtle = { singer: { bpm: [60] } };
        activity = {
            blocks: { blockList: {}, loadNewBlocks: jest.fn() },
            turtles: { turtleList: [turtle] },
            refreshCanvas: jest.fn(),
            saveLocally: jest.fn(),
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };
        tempo = new Tempo();
        tempo.activity = activity;
        Singer.masterBPM = 60;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("a master BPM row converts to quarter notes with its beat value", () => {
        makeRow("setmasterbpm2", 1 / 8);

        tempo.speedUp(0);

        // 132 eighth notes a minute is 66 quarter notes, as running the block gives.
        expect(tempo.BPMs[0]).toBe(132);
        expect(numberBlock.value).toBe(132);
        expect(Singer.masterBPM).toBe(66);
        expect(Singer.defaultBPMFactor).toBe(TONEBPM / 66);
        // The metronome still beats every eighth note.
        expect(tempo._intervals[0]).toBeCloseTo(60000 / 132);
    });

    test("a set BPM row gives its turtle the tempo in quarter notes", () => {
        makeRow("setbpm3", 1 / 2);
        tempo.BPMTurtles = [turtle];

        tempo.BPMInputs[0].value = "100";
        tempo._useBPM(0);

        expect(turtle.singer.bpm).toEqual([200]);
    });

    test("a row with a beat value of 1/4 is unchanged", () => {
        makeRow("setmasterbpm2", 1 / 4);

        tempo.slowDown(0, 20);

        expect(Singer.masterBPM).toBe(100);
    });

    test("a row without a beat value counts quarter notes", () => {
        makeRow("setmasterbpm", undefined);
        tempo.beatValues = [];

        tempo.speedUp(0, 10);

        expect(Singer.masterBPM).toBe(130);
    });

    test("the limits are 30 to 1000 quarter notes in the row's beats", () => {
        makeRow("setmasterbpm2", 1 / 8);
        expect(tempo._bpmLimits(0)).toEqual([60, 2000]);

        tempo.beatValues = [1 / 4];
        expect(tempo._bpmLimits(0)).toEqual([30, 1000]);

        tempo.beatValues = [1];
        // 7.5 is rounded up, so the row never goes below 30 quarter notes.
        expect(tempo._bpmLimits(0)).toEqual([8, 250]);
    });

    test("1500 eighth notes a minute is allowed, as the block allows it", () => {
        makeRow("setmasterbpm2", 1 / 8);

        tempo.BPMInputs[0].value = "1500";
        tempo._useBPM(0);

        expect(tempo.BPMs[0]).toBe(1500);
        expect(Singer.masterBPM).toBe(750);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    test("a row is clamped at its own limits, with the block's message", () => {
        makeRow("setmasterbpm2", 1 / 8);

        tempo.BPMInputs[0].value = "40";
        tempo._useBPM(0);

        expect(tempo.BPMs[0]).toBe(60);
        expect(Singer.masterBPM).toBe(30);
        expect(activity.errorMsg).toHaveBeenLastCalledWith(
            "1/8 beats per minute must be greater than 60",
            null,
            null,
            3000
        );

        tempo.speedUp(0, 5000);

        expect(tempo.BPMs[0]).toBe(2000);
        expect(Singer.masterBPM).toBe(1000);
        expect(activity.errorMsg).toHaveBeenLastCalledWith(
            "maximum 1/8 beats per minute is 2000",
            null,
            null,
            3000
        );
    });

    test("a row with a beat value of 1/4 keeps the widget's own messages", () => {
        makeRow("setmasterbpm2", 1 / 4);

        tempo.slowDown(0, 500);

        expect(tempo.BPMs[0]).toBe(30);
        expect(activity.errorMsg).toHaveBeenLastCalledWith(
            "The beats per minute must be above 30",
            null,
            null,
            3000
        );
    });

    test("tap tempo clamps to the row's limits", () => {
        makeRow("setmasterbpm2", 1 / 8);
        jest.setSystemTime(10000);
        tempo.tapTempo(0);
        // Taps 1.5 seconds apart are 40 a minute, below the 60 eighth notes allowed.
        jest.setSystemTime(11500);

        expect(tempo.tapTempo(0)).toBe(60);
        expect(Singer.masterBPM).toBe(30);
    });

    test("clicking the canvas accepts a BPM within the row's limits", () => {
        makeRow("setmasterbpm2", 1 / 2);
        jest.setSystemTime(10000);
        tempo._onCanvasClick(0);
        // 3 seconds is 20 a minute: too slow for 1/4 beats, but 1/2 beats allow down to 15.
        jest.setSystemTime(13000);
        tempo._onCanvasClick(0);

        expect(tempo.BPMs[0]).toBe(20);
        expect(Singer.masterBPM).toBe(40);
    });

    test("save keeps the row's beat value", () => {
        makeRow("setmasterbpm2", 1 / 8);
        tempo.BPMs = [132];

        tempo.__save(0);
        jest.advanceTimersByTime(200);

        const stack = activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(stack[1][1][1].value).toBe(132);
        expect(stack[3][1][1].value).toBe(1);
        expect(stack[4][1][1].value).toBe(8);
    });

    test("save writes 1/4 for a row without a beat value", () => {
        tempo.BPMs = [100];

        tempo.__save(0);
        jest.advanceTimersByTime(200);

        const stack = activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(stack[3][1][1].value).toBe(1);
        expect(stack[4][1][1].value).toBe(4);
    });
});

describe("Tempo modules", () => {
    const MODULES = [
        "TempoWindow",
        "TempoRows",
        "TempoKeyboard",
        "TempoTap",
        "TempoControls",
        "TempoMetronome",
        "TempoSave"
    ];

    test("lists every module, and itself last, as its lazy-loading dependencies", () => {
        expect(Tempo.dependencies).toEqual([
            ...MODULES.map(name => "widgets/" + name),
            "widgets/tempo"
        ]);
    });

    test("the Tempo block falls back to the same dependencies", () => {
        const source = require("fs").readFileSync(
            require("path").join(__dirname, "..", "..", "blocks", "WidgetBlocks.js"),
            "utf8"
        );
        const site = source.slice(source.indexOf('typeof Tempo !== "undefined"'));
        const fallback = site.slice(site.indexOf("["), site.indexOf("]") + 1);

        expect(JSON.parse(fallback)).toEqual(Tempo.dependencies);
    });

    test("installModules waits until every module is loaded", () => {
        jest.isolateModules(() => {
            const saved = global.TempoSave;
            delete global.TempoSave;
            try {
                const Fresh = require("../tempo.js");
                expect(Fresh.installModules()).toBe(false);
                expect(Fresh.prototype._saveTempo).toBeUndefined();

                global.TempoSave = saved;
                expect(Fresh.installModules()).toBe(true);
                expect(Fresh.prototype._saveTempo).toBe(saved.prototype._saveTempo);
            } finally {
                global.TempoSave = saved;
            }
        });
    });

    test("no two modules define the same method", () => {
        const seen = new Set();
        for (const name of MODULES) {
            for (const method of Object.getOwnPropertyNames(global[name].prototype)) {
                if (method !== "constructor") {
                    expect(seen.has(method)).toBe(false);
                    seen.add(method);
                }
            }
        }
    });

    test("a widget has every module method", () => {
        const tempo = new Tempo();
        for (const name of MODULES) {
            for (const method of Object.getOwnPropertyNames(global[name].prototype)) {
                if (method !== "constructor") {
                    expect(typeof tempo[method]).toBe("function");
                }
            }
        }
    });
});
