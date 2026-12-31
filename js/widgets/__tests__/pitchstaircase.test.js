/**
 * MusicBlocks v3.6.2
 *
 * @author Lakshay
 *
 * @copyright 2026 Lakshay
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

global.PitchStaircaseTimers = require("../PitchStaircaseTimers.js");
global.PitchStaircaseLayout = require("../PitchStaircaseLayout.js");
global.PitchStaircaseSteps = require("../PitchStaircaseSteps.js");
global.PitchStaircasePlayback = require("../PitchStaircasePlayback.js");
global.PitchStaircaseSave = require("../PitchStaircaseSave.js");
global.PitchStaircaseWindow = require("../PitchStaircaseWindow.js");
const PitchStaircase = require("../pitchstaircase.js");
global.PitchStaircase = PitchStaircase;
const ManagedTimer = require("../../utils/ManagedTimer");

global.ManagedTimer = ManagedTimer;

// --- Global Mocks ---
global._ = msg => msg;
global.announceToScreenReader = jest.fn();
global.platformColor = {
    labelColor: "#90c100",
    selectorBackground: "#f0f0f0",
    selectorBackgroundHOVER: "#e0e0e0"
};
global.SYNTHSVG = "<svg>SVGWIDTH XSCALE STOKEWIDTH</svg>";
global.DEFAULTVOICE = "electronic synth";
global.frequencyToPitch = jest.fn(f => ["A", "", 4]);
global.base64Encode = jest.fn(s => s);
global.PREVIEWVOLUME = 0.5;
global.Singer = { masterVolume: [50] };
global.last = arr => arr[arr.length - 1];
global.clampNumber = require("../../utils/utils-logic.js").clampNumber;

window.innerWidth = 1200;
window.btoa = jest.fn(s => s);
window.widgetWindows = {
    windowFor: jest.fn().mockReturnValue({
        clear: jest.fn(),
        show: jest.fn(),
        addButton: jest.fn().mockImplementation(() => {
            return {
                onclick: null,
                replaceChildren: jest.fn(),
                classList: {
                    contains: jest.fn().mockReturnValue(false)
                }
            };
        }),
        addInputButton: jest.fn().mockReturnValue({
            value: "3",
            addEventListener: jest.fn()
        }),
        addDivider: jest.fn(),
        getWidgetBody: jest.fn().mockReturnValue({
            appendChild: jest.fn(),
            append: jest.fn(),
            style: {}
        }),
        sendToCenter: jest.fn(),
        onclose: null,
        onmaximize: null,
        destroy: jest.fn()
    })
};

describe("PitchStaircase Widget", () => {
    let psc;

    beforeEach(() => {
        psc = new PitchStaircase();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    // --- Constructor Tests ---
    describe("constructor", () => {
        test("should initialize with empty Stairs", () => {
            expect(psc.Stairs).toEqual([]);
        });

        test("should initialize with empty stairPitchBlocks", () => {
            expect(psc.stairPitchBlocks).toEqual([]);
        });

        test("should initialize with empty _stepTables", () => {
            expect(psc._stepTables).toEqual([]);
        });

        test("should initialize _musicRatio1 as null", () => {
            expect(psc._musicRatio1).toBeNull();
        });

        test("should initialize _musicRatio2 as null", () => {
            expect(psc._musicRatio2).toBeNull();
        });
    });

    // --- Static Constants Tests ---
    describe("static constants", () => {
        test("should have correct BUTTONDIVWIDTH", () => {
            expect(PitchStaircase.BUTTONDIVWIDTH).toBe(476);
        });

        test("should have correct OUTERWINDOWWIDTH", () => {
            expect(PitchStaircase.OUTERWINDOWWIDTH).toBe(685);
        });

        test("should have correct INNERWINDOWWIDTH", () => {
            expect(PitchStaircase.INNERWINDOWWIDTH).toBe(600);
        });

        test("should have correct BUTTONSIZE", () => {
            expect(PitchStaircase.BUTTONSIZE).toBe(53);
        });

        test("should have correct ICONSIZE", () => {
            expect(PitchStaircase.ICONSIZE).toBe(32);
        });

        test("should have correct DEFAULTFREQUENCY", () => {
            expect(PitchStaircase.DEFAULTFREQUENCY).toBe(220.0);
        });

        test("should have correct MIN_FREQUENCY and MAX_FREQUENCY", () => {
            expect(PitchStaircase.MIN_FREQUENCY).toBe(27.5);
            expect(PitchStaircase.MAX_FREQUENCY).toBe(16744.04);
        });
    });

    // --- Stairs Data Tests ---
    describe("stairs data management", () => {
        test("should allow adding stairs", () => {
            psc.Stairs.push(["A", "", 220.0]);
            psc.Stairs.push(["B", "", 246.94]);
            psc.Stairs.push(["C", "", 261.63]);
            expect(psc.Stairs).toHaveLength(3);
        });

        test("should allow accessing stair properties", () => {
            psc.Stairs.push(["A", "", 220.0]);
            expect(psc.Stairs[0][0]).toBe("A");
            expect(psc.Stairs[0][1]).toBe("");
            expect(psc.Stairs[0][2]).toBe(220.0);
        });

        test("should allow removing stairs", () => {
            psc.Stairs.push(["A", "", 220.0]);
            psc.Stairs.push(["B", "", 246.94]);
            psc.Stairs.splice(0, 1);
            expect(psc.Stairs).toHaveLength(1);
            expect(psc.Stairs[0][0]).toBe("B");
        });

        test("should track stairPitchBlocks", () => {
            psc.stairPitchBlocks.push(10);
            psc.stairPitchBlocks.push(20);
            expect(psc.stairPitchBlocks).toEqual([10, 20]);
        });

        test("should allow clearing stairs", () => {
            psc.Stairs.push(["A", "", 220.0]);
            psc.Stairs = [];
            expect(psc.Stairs).toHaveLength(0);
        });
    });

    // --- Frequency Tests ---
    describe("frequency handling", () => {
        test("should store frequencies in stairs", () => {
            psc.Stairs.push(["A", "", 220.0]);
            psc.Stairs.push(["A", "", 440.0]);
            expect(psc.Stairs[0][2]).toBe(220.0);
            expect(psc.Stairs[1][2]).toBe(440.0);
        });

        test("should maintain frequency order when sorted", () => {
            psc.Stairs.push(["C", "", 261.63]);
            psc.Stairs.push(["A", "", 220.0]);
            psc.Stairs.sort((a, b) => a[2] - b[2]);
            expect(psc.Stairs[0][2]).toBe(220.0);
            expect(psc.Stairs[1][2]).toBe(261.63);
        });
    });

    // --- _get_save_lock Tests ---
    describe("_get_save_lock", () => {
        test("returns current save lock state", () => {
            psc._save_lock = false;
            expect(psc._get_save_lock()).toBe(false);
            psc._save_lock = true;
            expect(psc._get_save_lock()).toBe(true);
        });

        test("returns undefined when _save_lock is not set", () => {
            expect(psc._get_save_lock()).toBeUndefined();
        });
    });

    // --- _undo Tests ---
    describe("_undo", () => {
        test("returns false when history is empty", () => {
            psc._history = [];
            psc._makeStairs = jest.fn();
            expect(psc._undo()).toBe(false);
        });

        test("removes the last added stair and returns true", () => {
            psc.Stairs = [
                ["A", "", 220.0],
                ["B", "", 246.94],
                ["C", "", 261.63]
            ];
            psc._history = [2]; // index 2 was last added
            psc._makeStairs = jest.fn();
            psc._refresh = function () {
                this._makeStairs(true);
            };

            const result = psc._undo();
            expect(result).toBe(true);
            expect(psc.Stairs).toHaveLength(2);
            expect(psc.Stairs[0][0]).toBe("A");
            expect(psc.Stairs[1][0]).toBe("B");
        });

        test("handles multiple undos sequentially", () => {
            psc.Stairs = [
                ["A", "", 220.0],
                ["B", "", 246.94],
                ["C", "", 261.63]
            ];
            psc._history = [1, 2];
            psc._makeStairs = jest.fn();
            psc._refresh = function () {
                this._makeStairs(true);
            };

            psc._undo();
            expect(psc.Stairs).toHaveLength(2);
            psc._undo();
            expect(psc.Stairs).toHaveLength(1);
            expect(psc.Stairs[0][0]).toBe("A");
        });

        test("returns false after all undos are exhausted", () => {
            psc.Stairs = [["A", "", 220.0]];
            psc._history = [0];
            psc._makeStairs = jest.fn();
            psc._refresh = function () {
                this._makeStairs(true);
            };

            expect(psc._undo()).toBe(true);
            expect(psc._undo()).toBe(false);
        });
    });

    // --- _refresh Tests ---
    describe("_refresh", () => {
        test("calls _makeStairs with true", () => {
            psc._makeStairs = jest.fn();
            psc._refresh();
            expect(psc._makeStairs).toHaveBeenCalledWith(true);
        });
    });

    // --- init and close behavior Tests ---
    describe("init and close behavior", () => {
        let mockActivity;

        beforeEach(() => {
            mockActivity = {
                logo: {
                    synth: {
                        setMasterVolume: jest.fn(),
                        stop: jest.fn()
                    }
                },
                textMsg: jest.fn(),
                palettes: {
                    dict: {}
                }
            };

            if (typeof document !== "undefined") {
                jest.spyOn(document, "getElementsByClassName").mockImplementation(() => [
                    { style: {} }
                ]);
            }
        });

        test("should set master volume to PREVIEWVOLUME and clear/show widget window on init", () => {
            psc.init(mockActivity);

            expect(mockActivity.logo.synth.setMasterVolume).toHaveBeenCalledWith(
                global.PREVIEWVOLUME
            );
            expect(psc.closed).toBe(false);
            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                psc,
                "pitch staircase",
                "pitch staircase",
                true
            );
        });

        test("should stop synth, set closed to true, and restore project master volume on close", () => {
            psc.init(mockActivity);

            const widgetWindow = window.widgetWindows.windowFor();
            expect(widgetWindow.onclose).toBeDefined();

            // Clear calls from init
            mockActivity.logo.synth.setMasterVolume.mockClear();

            widgetWindow.onclose();

            expect(mockActivity.logo.synth.stop).toHaveBeenCalled();
            expect(mockActivity.logo.synth.setMasterVolume).toHaveBeenCalledWith(
                global.Singer.masterVolume[global.Singer.masterVolume.length - 1]
            );
            expect(psc.closed).toBe(true);
            expect(widgetWindow.destroy).toHaveBeenCalled();
        });
    });

    // --- _playOne Tests ---
    describe("_playOne", () => {
        test("triggers the synth with the cell frequency and toggles the active class", () => {
            jest.useFakeTimers();

            psc.activity = { logo: { synth: { trigger: jest.fn() } } };
            const stepCell = {
                classList: { add: jest.fn(), remove: jest.fn() },
                getAttribute: jest.fn(() => "220"),
                style: {}
            };
            const playCell = {
                getAttribute: jest.fn(() => "0"),
                replaceChildren: jest.fn(),
                classList: { contains: jest.fn(() => false) }
            };

            psc._playOne(stepCell, playCell);

            expect(stepCell.classList.add).toHaveBeenCalledWith("active");
            expect(psc.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                220,
                1,
                global.DEFAULTVOICE,
                null,
                null
            );

            expect(stepCell.classList.remove).not.toHaveBeenCalled();
            jest.advanceTimersByTime(1000);
            expect(stepCell.classList.remove).toHaveBeenCalledWith("active");

            jest.useRealTimers();
        });
    });

    // --- _playAll Tests ---
    describe("_playAll", () => {
        const makeStepCell = () => ({ classList: { add: jest.fn(), remove: jest.fn() } });

        test("triggers the stairs once as a chord and clears the active class after the timeout", () => {
            jest.useFakeTimers();

            psc.Stairs = [
                ["A", "", 220.0],
                ["B", "", 246.94]
            ];
            const cells = [makeStepCell(), makeStepCell()];
            psc._stepTables = cells.map(cell => ({ rows: [{ cells: [null, cell] }] }));
            psc.activity = { logo: { synth: { trigger: jest.fn() } } };

            psc._playAll();

            expect(psc.activity.logo.synth.trigger).toHaveBeenCalledTimes(1);
            expect(psc.activity.logo.synth.trigger.mock.calls[0][1]).toEqual([220.0, 246.94]);
            cells.forEach(cell => expect(cell.classList.add).toHaveBeenCalledWith("active"));

            jest.advanceTimersByTime(1000);
            cells.forEach(cell => expect(cell.classList.remove).toHaveBeenCalledWith("active"));

            jest.useRealTimers();
        });
    });

    // --- playUpAndDown Tests ---
    describe("playUpAndDown", () => {
        test("plays the last stair then walks downward via _playNext", () => {
            psc.Stairs = [
                ["A", "", 220.0],
                ["B", "", 246.94],
                ["C", "", 261.63]
            ];
            const lastCell = { classList: { add: jest.fn(), remove: jest.fn() } };
            psc._stepTables = [
                { rows: [{ cells: [null, {}] }] },
                { rows: [{ cells: [null, {}] }] },
                { rows: [{ cells: [null, lastCell] }] }
            ];
            psc.activity = { logo: { synth: { trigger: jest.fn() } } };
            psc._playNext = jest.fn();

            psc.playUpAndDown();

            expect(lastCell.classList.add).toHaveBeenCalledWith("active");
            expect(psc.activity.logo.synth.trigger).toHaveBeenCalled();
            expect(psc._playNext).toHaveBeenCalledWith(1, -1);
        });
    });

    // --- _dissectStair Tests ---
    describe("_dissectStair", () => {
        const makeEvent = id => ({ target: { getAttribute: jest.fn(() => String(id)) } });

        beforeEach(() => {
            psc._musicRatio1 = { value: "3" };
            psc._musicRatio2 = { value: "2" };
            psc._history = [];
            psc._makeStairs = jest.fn();
        });

        test("returns early without rebuilding when the frequency is not a known stair", () => {
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];

            psc._dissectStair(makeEvent(999));

            expect(psc.Stairs).toHaveLength(1);
            expect(psc._makeStairs).not.toHaveBeenCalled();
        });

        test("inserts a new lower-frequency step and rebuilds the staircase", () => {
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];

            psc._dissectStair(makeEvent(220));

            expect(psc.Stairs).toHaveLength(2);
            expect(psc.Stairs[0][2]).toBeCloseTo(330);
            expect(psc._history).toContain(0);
            expect(psc._makeStairs).toHaveBeenCalled();
        });

        test("sanitises invalid ratio inputs to their defaults", () => {
            psc._musicRatio1 = { value: "not-a-number" };
            psc._musicRatio2 = { value: "-5" };
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];

            psc._dissectStair(makeEvent(220));

            expect(psc._musicRatio1.value).toBe(3);
            expect(psc._musicRatio2.value).toBe(2);
        });

        test("replaces an existing step when the computed frequency already exists", () => {
            psc.Stairs = [
                ["A", "", 330.0, 1, 1, 330.0, 4],
                ["A", "", 220.0, 1, 1, 220.0, 4]
            ];

            psc._dissectStair(makeEvent(220));

            expect(psc.Stairs).toHaveLength(2);
            expect(psc._makeStairs).toHaveBeenCalled();
        });

        test("accepts boundary frequency at exactly MAX_FREQUENCY (16744.04 Hz)", () => {
            const mockTextMsg = jest.fn();
            psc.activity = { textMsg: mockTextMsg };
            psc.Stairs = [["A", "", 8372.02, 1, 1, 8372.02, 4]];
            // inputNum = 1 / 2 = 0.5 => newFrequency = 8372.02 / 0.5 = 16744.04 === MAX_FREQUENCY
            psc._musicRatio1 = { value: "2" };
            psc._musicRatio2 = { value: "1" };

            psc._dissectStair(makeEvent(8372.02));

            expect(psc.Stairs).toHaveLength(2);
            expect(psc.Stairs[0][2]).toBe(PitchStaircase.MAX_FREQUENCY);
            expect(psc._makeStairs).toHaveBeenCalled();
            expect(mockTextMsg).not.toHaveBeenCalled();
        });

        test("accepts boundary frequency at exactly MIN_FREQUENCY (27.5 Hz)", () => {
            const mockTextMsg = jest.fn();
            psc.activity = { textMsg: mockTextMsg };
            psc.Stairs = [["A", "", 55.0, 1, 1, 55.0, 4]];
            // inputNum = 2 / 1 = 2 => newFrequency = 55.0 / 2 = 27.5 === MIN_FREQUENCY
            psc._musicRatio1 = { value: "1" };
            psc._musicRatio2 = { value: "2" };

            psc._dissectStair(makeEvent(55));

            expect(psc.Stairs).toHaveLength(2);
            expect(psc.Stairs[1][2]).toBe(PitchStaircase.MIN_FREQUENCY);
            expect(psc._makeStairs).toHaveBeenCalled();
            expect(mockTextMsg).not.toHaveBeenCalled();
        });

        test("rejects frequency above MAX_FREQUENCY (16744.04 Hz) and notifies user", () => {
            const mockTextMsg = jest.fn();
            psc.activity = { textMsg: mockTextMsg };
            const initialStairs = [["A", "", 10000.0, 1, 1, 10000.0, 4]];
            psc.Stairs = [["A", "", 10000.0, 1, 1, 10000.0, 4]];
            // inputNum = inputNum2 / inputNum1 = 1 / 2 => newFrequency = 10000 / 0.5 = 20000 > 16744.04
            psc._musicRatio1 = { value: "2" };
            psc._musicRatio2 = { value: "1" };

            psc._dissectStair(makeEvent(10000));

            expect(psc.Stairs).toEqual(initialStairs);
            expect(psc._makeStairs).not.toHaveBeenCalled();
            expect(mockTextMsg).toHaveBeenCalledWith(
                "Frequency is outside supported range (27.5 Hz - 16744.04 Hz).",
                3000
            );
        });

        test("rejects frequency below MIN_FREQUENCY (27.5 Hz) and notifies user", () => {
            const mockTextMsg = jest.fn();
            psc.activity = { textMsg: mockTextMsg };
            const initialStairs = [["A", "", 40.0, 1, 1, 40.0, 4]];
            psc.Stairs = [["A", "", 40.0, 1, 1, 40.0, 4]];
            // inputNum = inputNum2 / inputNum1 = 2 / 1 = 2 => newFrequency = 40 / 2 = 20 < 27.5
            psc._musicRatio1 = { value: "1" };
            psc._musicRatio2 = { value: "2" };

            psc._dissectStair(makeEvent(40));

            expect(psc.Stairs).toEqual(initialStairs);
            expect(psc._makeStairs).not.toHaveBeenCalled();
            expect(mockTextMsg).toHaveBeenCalledWith(
                "Frequency is outside supported range (27.5 Hz - 16744.04 Hz).",
                3000
            );
        });

        test("rejects non-finite or NaN frequency and notifies user", () => {
            const mockTextMsg = jest.fn();
            psc.activity = { textMsg: mockTextMsg };
            const initialStairs = [["A", "", Infinity, 1, 1, Infinity, 4]];
            psc.Stairs = [["A", "", Infinity, 1, 1, Infinity, 4]];

            psc._dissectStair(makeEvent(Infinity));

            expect(psc.Stairs).toEqual(initialStairs);
            expect(psc._makeStairs).not.toHaveBeenCalled();
            expect(mockTextMsg).toHaveBeenCalledWith(
                "Frequency is outside supported range (27.5 Hz - 16744.04 Hz).",
                3000
            );
        });
    });

    // --- _makeStairs Tests ---
    describe("_makeStairs", () => {
        test("renders a row and step table for each stair using the real DOM", () => {
            psc._pscTable = document.createElement("table");
            psc._cellScale = 1;
            psc._stepTables = [];
            psc.Stairs = [
                ["A", "", 220.0, 1, 1, 220.0, 4],
                ["B", "", 246.94, 1, 1, 246.94, 4]
            ];

            psc._makeStairs();

            expect(psc._stepTables).toHaveLength(2);
            expect(psc._pscTable.rows).toHaveLength(2);
            expect(psc._stepTables[0].rows[0].cells.length).toBe(2);
        });

        test("wires a click handler on the step cell that dissects the stair", () => {
            psc._pscTable = document.createElement("table");
            psc._cellScale = 1;
            psc._stepTables = [];
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];
            psc._dissectStair = jest.fn();

            psc._makeStairs();

            const stepCell = psc._stepTables[0].rows[0].cells[1];
            stepCell.dispatchEvent(new window.Event("click"));
            expect(psc._dissectStair).toHaveBeenCalled();
        });
    });

    // --- _save Tests ---
    describe("_save", () => {
        let mockActivity;

        beforeEach(() => {
            mockActivity = {
                palettes: { dict: { foo: { hideMenu: jest.fn() } } },
                refreshCanvas: jest.fn(),
                blocks: { loadNewBlocks: jest.fn() },
                textMsg: jest.fn()
            };
            psc.activity = mockActivity;
            global.activity = { textMsg: jest.fn() };
        });

        afterEach(() => {
            delete global.activity;
        });

        test("hides palettes, refreshes the canvas, and loads a generated block stack", () => {
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];

            psc._save();

            expect(mockActivity.palettes.dict.foo.hideMenu).toHaveBeenCalledWith(true);
            expect(mockActivity.refreshCanvas).toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(expect.any(Array));
            expect(mockActivity.textMsg).toHaveBeenCalled();
        });

        test("emits a pitch block when the pitch has zero cents", () => {
            global.frequencyToPitch.mockReturnValueOnce(["A", "", 0]);
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];

            psc._save();

            const stack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(stack.some(block => block[1] === "pitch")).toBe(true);
        });

        test("emits a hertz block when the pitch has non-zero cents", () => {
            psc.Stairs = [["A", "", 220.0, 1, 1, 220.0, 4]];

            psc._save();

            const stack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(stack.some(block => block[1] === "hertz")).toBe(true);
        });
    });

    // --- init button handlers Tests ---
    describe("init button handlers", () => {
        let mockActivity;
        let buttons;
        let widgetWindow;
        let wfbElement;
        let widgetBodyElement;
        const originalWindowFor = window.widgetWindows.windowFor;

        afterEach(() => {
            window.widgetWindows.windowFor = originalWindowFor;
        });

        beforeEach(() => {
            buttons = {};
            widgetBodyElement = { append: jest.fn(), style: {} };
            widgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn((icon, size, label) => {
                    const button = {
                        onclick: null,
                        replaceChildren: jest.fn(),
                        classList: { contains: jest.fn(() => false) }
                    };
                    buttons[label] = button;
                    return button;
                }),
                addInputButton: jest.fn(value => ({ value, addEventListener: jest.fn() })),
                addDivider: jest.fn(),
                getWidgetBody: jest.fn(() => widgetBodyElement),
                destroy: jest.fn(),
                onclose: null,
                onmaximize: null,
                _maximized: false,
                isMaximized: jest.fn(() => widgetWindow._maximized)
            };
            window.widgetWindows.windowFor = jest.fn(() => widgetWindow);

            wfbElement = { style: {} };
            jest.spyOn(document, "getElementsByClassName").mockReturnValue([wfbElement]);

            mockActivity = {
                logo: { synth: { setMasterVolume: jest.fn(), stop: jest.fn() } },
                textMsg: jest.fn(),
                palettes: { dict: {} }
            };

            psc.init(mockActivity);
        });

        test("Play chord button plays all stairs", () => {
            psc._playAll = jest.fn();
            buttons["Play chord"].onclick();
            expect(psc._playAll).toHaveBeenCalled();
        });

        test("Play scale button plays up and down", () => {
            psc.playUpAndDown = jest.fn();
            buttons["Play scale"].onclick();
            expect(psc.playUpAndDown).toHaveBeenCalled();
        });

        test("Undo button removes the last stair", () => {
            psc._undo = jest.fn();
            buttons["Undo"].onclick();
            expect(psc._undo).toHaveBeenCalled();
        });

        test("Clear button calls _undo until false", () => {
            let count = 0;
            psc._undo = jest.fn(() => {
                count++;
                return count < 3;
            });
            buttons["Clear"].onclick();
            expect(psc._undo).toHaveBeenCalledTimes(3);
        });

        test("clears _scaleStepTimeout and _scaleHighlightTimeout set by _playNext when closing widget or stopping scale", () => {
            jest.useFakeTimers();
            psc._isPlayingScale = true;
            // Populate _scaleStepTimeout and _scaleHighlightTimeout dynamically via _playNext
            psc._playNext(-1, 1);

            expect(psc._scaleStepTimeout).not.toBeNull();
            expect(psc._scaleHighlightTimeout).not.toBeNull();
            expect(psc._timerManager.activeTimeoutCount).toBeGreaterThan(0);

            const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

            widgetWindow.onclose();

            expect(clearTimeoutSpy).toHaveBeenCalledWith(expect.anything());
            expect(psc._scaleStepTimeout).toBeNull();
            expect(psc._scaleHighlightTimeout).toBeNull();
            expect(psc._timerManager.activeTimeoutCount).toBe(0);
            expect(psc.closed).toBe(true);

            clearTimeoutSpy.mockRestore();
            jest.useRealTimers();
        });

        test("Save button saves once and holds a debounce lock", () => {
            jest.useFakeTimers();
            psc._save = jest.fn();

            buttons["Save"].onclick();
            expect(psc._save).toHaveBeenCalledTimes(1);
            expect(psc._save_lock).toBe(true);

            buttons["Save"].onclick();
            expect(psc._save).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(1000);
            expect(psc._save_lock).toBe(false);

            jest.useRealTimers();
        });

        test("onmaximize grows the widget body when maximized", () => {
            widgetWindow._maximized = true;
            widgetWindow.onmaximize();
            expect(widgetBodyElement.style.maxHeight).toBe(16 * PitchStaircase.BUTTONSIZE + "px");

            widgetWindow._maximized = false;
            widgetWindow.onmaximize();
            expect(widgetBodyElement.style.maxHeight).toBe(10 * PitchStaircase.BUTTONSIZE + "px");
        });

        test("onmaximize scopes to getWidgetBody and does not mutate foreign document elements", () => {
            const foreignWfb = { style: { maxHeight: "50px" } };
            jest.spyOn(document, "getElementsByClassName").mockReturnValue([foreignWfb]);

            widgetWindow._maximized = true;
            widgetWindow.onmaximize();

            // Foreign element was untouched
            expect(foreignWfb.style.maxHeight).toBe("50px");
            // Own widget body was updated
            expect(widgetBodyElement.style.maxHeight).toBe(16 * PitchStaircase.BUTTONSIZE + "px");
        });

        test("onmaximize safely exits if widgetBody or style is missing", () => {
            widgetWindow.getWidgetBody = jest.fn(() => null);
            expect(() => widgetWindow.onmaximize()).not.toThrow();

            widgetWindow.getWidgetBody = jest.fn(() => ({}));
            expect(() => widgetWindow.onmaximize()).not.toThrow();
        });
    });

    // --- _playNext closed guard Tests ---
    describe("_playNext closed guard", () => {
        test("should not trigger synth when closed is true inside _playNext setTimeout", () => {
            jest.useFakeTimers();

            // Set up stairs and stepTables so we don't throw TypeError when accessing them
            psc.Stairs = [["A", "", 220.0]];
            const mockCell = { classList: { add: jest.fn(), remove: jest.fn() } };
            const mockRow = { cells: [null, mockCell] };
            psc._stepTables = [{ rows: [mockRow] }];

            psc.activity = {
                logo: {
                    synth: {
                        trigger: jest.fn()
                    }
                }
            };

            // Call _playNext with index 0 and next 1
            psc.closed = false;
            psc._playNext(0, 1);

            // Now close the widget before the timeout fires
            psc.closed = true;

            // Fast-forward time so the setTimeout callback runs
            jest.advanceTimersByTime(1000);

            // Assert trigger was not called
            expect(psc.activity.logo.synth.trigger).not.toHaveBeenCalled();

            jest.useRealTimers();
        });

        test("should trigger synth when closed is false inside _playNext setTimeout", () => {
            jest.useFakeTimers();

            psc.Stairs = [["A", "", 220.0]];
            const mockCell = { classList: { add: jest.fn(), remove: jest.fn() } };
            const mockRow = { cells: [null, mockCell] };
            psc._stepTables = [{ rows: [mockRow] }];

            psc.activity = {
                logo: {
                    synth: {
                        trigger: jest.fn()
                    }
                }
            };

            psc.closed = false;
            psc._playNext(0, 1);

            jest.advanceTimersByTime(1000);

            expect(psc.activity.logo.synth.trigger).toHaveBeenCalled();

            jest.useRealTimers();
        });
    });

    describe("play buttons visual feedback and toggling stop", () => {
        let mockPlayCell;
        let mockStepCell;
        let mockSynth;

        beforeEach(() => {
            jest.useFakeTimers();
            jest.clearAllTimers();

            mockPlayCell = {
                getAttribute: jest.fn().mockReturnValue("0"),
                replaceChildren: jest.fn(),
                classList: {
                    contains: jest.fn().mockImplementation(cls => cls === "pitch-staircase-btn")
                }
            };

            mockStepCell = {
                classList: {
                    add: jest.fn(),
                    remove: jest.fn()
                },
                getAttribute: jest.fn().mockReturnValue("220.0"),
                style: {}
            };

            mockSynth = {
                trigger: jest.fn(),
                stop: jest.fn(),
                stopSound: jest.fn(),
                setMasterVolume: jest.fn()
            };

            psc.activity = {
                logo: {
                    synth: mockSynth
                }
            };

            jest.spyOn(document, "getElementsByClassName").mockImplementation(className =>
                className === "wfbWidget" ? [{ style: {} }] : []
            );
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test("_playOne should change row icon to stop and then back to play", () => {
            psc._playOne(mockStepCell, mockPlayCell);

            // Verify icon changed to stop-button.svg
            expect(mockPlayCell.replaceChildren).toHaveBeenCalled();
            let img1 = mockPlayCell.replaceChildren.mock.calls[0][1];
            expect(img1.getAttribute("src")).toBe("header-icons/stop-button.svg");
            expect(psc._playingRowIndex).toBe(0);

            // Advance timers by 1000ms
            jest.advanceTimersByTime(1000);

            // Verify icon changed back to play-button.svg
            let img2 = mockPlayCell.replaceChildren.mock.calls[1][1];
            expect(img2.getAttribute("src")).toBe("header-icons/play-button.svg");
            expect(psc._playingRowIndex).toBeNull();
        });

        test("row click mid-play should stop row and synth", () => {
            psc.Stairs = [["A", "", 220.0]];
            psc.init({
                logo: { synth: mockSynth },
                textMsg: jest.fn(),
                palettes: { dict: {} }
            });

            const playCell = psc._stepTables[0].rows[0].cells[0];
            playCell.setAttribute("id", "0");
            playCell.replaceChildren = jest.fn();

            // Play the row
            playCell.onclick();
            expect(mockSynth.trigger).toHaveBeenCalled();
            expect(psc._playingRowIndex).toBe(0);

            // Click again to stop
            playCell.replaceChildren.mockClear();
            mockSynth.stopSound.mockClear();
            playCell.onclick();

            expect(mockSynth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE, 220);
            expect(mockSynth.stop).not.toHaveBeenCalled();
            expect(psc._playingRowIndex).toBeNull();
            let img = playCell.replaceChildren.mock.calls[0][0];
            expect(img.getAttribute("src")).toBe("header-icons/play-button.svg");
        });

        test("_playAll and header button click mid-play should play and stop", () => {
            psc.Stairs = [["A", "", 220.0]];
            psc.init({
                logo: { synth: mockSynth },
                textMsg: jest.fn(),
                palettes: { dict: {} }
            });

            // Start playing chord
            psc._playAllButton.onclick();
            expect(mockSynth.trigger).toHaveBeenCalled();
            expect(psc._isPlayingAll).toBe(true);
            let img1 = psc._playAllButton.replaceChildren.mock.calls[0][0];
            expect(img1.getAttribute("src")).toBe("header-icons/stop-button.svg");

            // Stop playing chord
            psc._playAllButton.replaceChildren.mockClear();
            mockSynth.stopSound.mockClear();
            psc._playAllButton.onclick();
            expect(mockSynth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE, [220]);
            expect(mockSynth.stop).not.toHaveBeenCalled();
            expect(psc._isPlayingAll).toBe(false);
            let img2 = psc._playAllButton.replaceChildren.mock.calls[0][0];
            expect(img2.getAttribute("src")).toBe("header-icons/play-chord.svg");
        });

        test("playUpAndDown and header button click mid-play should play and stop scale", () => {
            psc.Stairs = [
                ["A", "", 220.0],
                ["B", "", 240.0]
            ];
            psc.init({
                logo: { synth: mockSynth },
                textMsg: jest.fn(),
                palettes: { dict: {} }
            });

            // Start playing scale
            psc._playScaleButton.onclick();
            expect(mockSynth.trigger).toHaveBeenCalled();
            expect(psc._isPlayingScale).toBe(true);
            let img1 = psc._playScaleButton.replaceChildren.mock.calls[0][0];
            expect(img1.getAttribute("src")).toBe("header-icons/stop-button.svg");

            // Stop playing scale
            psc._playScaleButton.replaceChildren.mockClear();
            mockSynth.stopSound.mockClear();
            psc._playScaleButton.onclick();
            expect(mockSynth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE, [220, 240]);
            expect(mockSynth.stop).not.toHaveBeenCalled();
            expect(psc._isPlayingScale).toBe(false);
            expect(psc._scaleStopped).toBe(true);
            let img2 = psc._playScaleButton.replaceChildren.mock.calls[0][0];
            expect(img2.getAttribute("src")).toBe("header-icons/play-scale.svg");
        });

        test("init should register and allow toggling play/stop on playAll and playScale buttons", () => {
            psc.Stairs = [["A", "", 220.0]];

            psc.init({
                logo: {
                    synth: mockSynth
                },
                textMsg: jest.fn(),
                palettes: {
                    dict: {}
                }
            });

            // 1. Play All Button
            expect(psc._playAllButton.onclick).toBeDefined();
            // Start playing all
            psc._playAllButton.onclick();
            expect(mockSynth.trigger).toHaveBeenCalled();
            expect(psc._isPlayingAll).toBe(true);
            expect(psc._playAllButton.replaceChildren).toHaveBeenCalled();

            // Stop playing all
            mockSynth.stopSound.mockClear();
            psc._playAllButton.onclick();
            expect(mockSynth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE, [220]);
            expect(psc._isPlayingAll).toBe(false);

            // 2. Play Scale Button
            expect(psc._playScaleButton.onclick).toBeDefined();
            // Start playing scale
            psc._playScaleButton.onclick();
            expect(psc._isPlayingScale).toBe(true);

            // Stop playing scale
            mockSynth.stopSound.mockClear();
            psc._playScaleButton.onclick();
            expect(mockSynth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE, [220]);
            expect(psc._isPlayingScale).toBe(false);
            expect(psc._scaleStopped).toBe(true);
        });

        test("init should register and allow toggling play/stop on row play button", () => {
            psc.Stairs = [["A", "", 220.0]];

            psc.init({
                logo: {
                    synth: mockSynth
                },
                textMsg: jest.fn(),
                palettes: {
                    dict: {}
                }
            });

            const playCell = psc._stepTables[0].rows[0].cells[0];
            const stepCell = psc._stepTables[0].rows[0].cells[1];
            expect(playCell.onclick).toBeDefined();

            // Mock getAttribute to prevent returning null in tests
            playCell.setAttribute("id", "0");
            stepCell.setAttribute("id", "220.0");

            // Mock replaceChildren on cell
            playCell.replaceChildren = jest.fn();

            // Start playing row
            playCell.onclick();
            expect(mockSynth.trigger).toHaveBeenCalled();
            expect(psc._playingRowIndex).toBe(0);

            // Stop playing row
            mockSynth.stopSound.mockClear();
            playCell.onclick();
            expect(mockSynth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE, 220);
            expect(psc._playingRowIndex).toBeNull();
        });

        test("_playAll should terminate naturally after 1000ms", () => {
            psc.Stairs = [["A", "", 220.0]];
            psc._stepTables = [{ rows: [{ cells: [null, mockStepCell] }] }];
            psc._playAllButton = {
                replaceChildren: jest.fn(),
                classList: {
                    contains: jest.fn().mockReturnValue(false)
                }
            };

            psc._playAll();
            expect(psc._isPlayingAll).toBe(true);

            jest.advanceTimersByTime(1000);
            expect(psc._isPlayingAll).toBe(false);
        });

        test("playUpAndDown should play full scale down then up and terminate naturally", () => {
            psc.Stairs = [
                ["A", "", 220.0],
                ["B", "", 240.0]
            ];
            const mockRowA = { cells: [null, mockStepCell] };
            const mockRowB = { cells: [null, mockStepCell] };
            psc._stepTables = [{ rows: [mockRowA] }, { rows: [mockRowB] }];

            psc._playScaleButton = {
                replaceChildren: jest.fn(),
                classList: {
                    contains: jest.fn().mockReturnValue(false)
                }
            };

            // Start playing scale
            psc.playUpAndDown();
            expect(mockSynth.trigger).toHaveBeenCalledTimes(1);
            expect(psc._isPlayingScale).toBe(true);

            // 1. First step timeout (t3) to play index 0 (going down)
            jest.advanceTimersByTime(1000);
            expect(mockSynth.trigger).toHaveBeenCalledTimes(2);

            // 2. Next timeout (t3) will trigger index -1
            jest.advanceTimersByTime(1000);

            // t1 schedules highlights cleanup in 1000ms, t2 schedules _playNext(0, 1) in 200ms
            jest.advanceTimersByTime(200); // Trigger t2: _playNext(0, 1) going up
            expect(mockSynth.trigger).toHaveBeenCalledTimes(3);

            // _playNext(0, 1) schedules t3 in 1000ms
            jest.advanceTimersByTime(1000); // Trigger t3: plays index 1 going up
            expect(mockSynth.trigger).toHaveBeenCalledTimes(4);

            // _playNext(1, 1) schedules t3 in 1000ms (to index === 2 boundary)
            jest.advanceTimersByTime(1000);

            // Terminate in 1000ms
            jest.advanceTimersByTime(1000); // Trigger termination timeout

            expect(psc._isPlayingScale).toBe(false);
            let img = psc._playScaleButton.replaceChildren.mock.calls[1][0];
            expect(img.getAttribute("src")).toBe("header-icons/play-scale.svg");
        });

        test("_setButtonIcon should handle invalid or mock cells gracefully", () => {
            psc._setButtonIcon(null, "play-button.svg", "Play");
            psc._setButtonIcon({}, "play-button.svg", "Play");
        });

        test("_makeStairs should clamp step cell width for extreme frequencies", () => {
            psc._pscTable = document.createElement("table");
            psc.Stairs = [
                ["C", "1", 10.0],
                ["C", "8", 5000.0]
            ];
            expect(() => psc._makeStairs()).not.toThrow();
        });
    });
});

describe("PitchStaircase modules", () => {
    const MODULES = [
        "PitchStaircaseTimers",
        "PitchStaircaseLayout",
        "PitchStaircaseSteps",
        "PitchStaircasePlayback",
        "PitchStaircaseSave",
        "PitchStaircaseWindow"
    ];

    test("lists every module, and itself last, as its lazy-loading dependencies", () => {
        expect(PitchStaircase.dependencies).toEqual([
            ...MODULES.map(name => "widgets/" + name),
            "widgets/pitchstaircase"
        ]);
    });

    test("the Pitch Staircase block falls back to the same dependencies", () => {
        const source = require("fs").readFileSync(
            require("path").join(__dirname, "..", "..", "blocks", "WidgetBlocks.js"),
            "utf8"
        );
        const site = source.slice(source.indexOf('typeof PitchStaircase !== "undefined"'));
        const fallback = site.slice(site.indexOf("["), site.indexOf("]") + 1);

        expect(JSON.parse(fallback)).toEqual(PitchStaircase.dependencies);
    });

    test("installModules waits until every module is loaded", () => {
        jest.isolateModules(() => {
            const saved = global.PitchStaircaseSave;
            delete global.PitchStaircaseSave;
            try {
                const Fresh = require("../pitchstaircase.js");
                expect(Fresh.installModules()).toBe(false);
                expect(Fresh.prototype._save).toBeUndefined();

                global.PitchStaircaseSave = saved;
                expect(Fresh.installModules()).toBe(true);
                expect(Fresh.prototype._save).toBe(saved.prototype._save);
            } finally {
                global.PitchStaircaseSave = saved;
            }
        });
    });

    test("a widget has every module method", () => {
        const psc = new PitchStaircase();
        for (const name of MODULES) {
            for (const method of Object.getOwnPropertyNames(global[name].prototype)) {
                if (method !== "constructor") {
                    expect(typeof psc[method]).toBe("function");
                }
            }
        }
    });
});

describe("PitchStaircase interval comparison", () => {
    test("compareIntervals computes syntonic comma (81/80, 21.51 cents) for 81/64 vs 5/4", () => {
        const justThird = ["C#", 4, 220 * (5 / 4), 4, 5, 220, 220];
        const pythThird = ["C#", 4, 220 * (81 / 64), 64, 81, 220, 220];

        const result = PitchStaircase.compareIntervals(justThird, pythThird);
        expect(result.valid).toBe(true);
        expect(result.ratioNum).toBe(81);
        expect(result.ratioDen).toBe(80);
        expect(result.centsFormatted).toBe(21.51);
        expect(result.cents).toBeCloseTo(1200 * Math.log2(81 / 80), 6);
    });

    test("compareIntervals rejects stairs with different starting pitches", () => {
        const from220 = ["E", 4, 330, 2, 3, 220, 220];
        const from440 = ["A", 4, 440, 1, 1, 440, 440];

        const result = PitchStaircase.compareIntervals(from220, from440);
        expect(result.valid).toBe(false);
        expect(result.error).toContain("same starting pitch");
    });

    test.each([
        ["empty tuples", [], ["E", 4, 330, 2, 3, 220, 220], false],
        ["missing fields", ["A", 3, 220], ["E", 4, 330, 2, 3, 220, 220], false],
        ["zero numerator", ["A", 3, 220, 1, 0, 220, 220], ["E", 4, 330, 2, 3, 220, 220], false],
        ["zero denominator", ["A", 3, 220, 0, 1, 220, 220], ["E", 4, 330, 2, 3, 220, 220], false],
        ["NaN ratio", ["A", 3, 220, NaN, 1, 220, 220], ["E", 4, 330, 2, 3, 220, 220], false],
        [
            "Infinity frequency",
            ["A", 3, Infinity, 1, 1, 220, 220],
            ["E", 4, 330, 2, 3, 220, 220],
            false
        ],
        [
            "negative frequency",
            ["A", 3, -220, 1, 1, 220, 220],
            ["E", 4, 330, 2, 3, 220, 220],
            false
        ],
        [
            "starting pitch inside tolerance",
            ["A", 3, 220, 1, 1, 220, 220],
            ["E", 4, 330, 2, 3, 220, 220 + 1e-7],
            true
        ],
        [
            "starting pitch outside tolerance",
            ["A", 3, 220, 1, 1, 220, 220],
            ["E", 4, 330, 2, 3, 220, 220 + 1e-3],
            false
        ]
    ])("compareIntervals validates edge case: %s", (_label, s1, s2, expectedValid) => {
        expect(PitchStaircase.compareIntervals(s1, s2).valid).toBe(expectedValid);
    });

    test("compareIntervals avoids quotient/1 for non-integer ratios and preserves selection on Stairs insert", () => {
        const nonInt = PitchStaircase.compareIntervals(
            ["A", 3, 220, 1, 1, 220, 220],
            ["C#", 4, 275, 1, 1.25, 220, 220]
        );
        expect(nonInt.valid).toBe(true);
        expect(nonInt.ratioExact).toBe(false);
        expect(nonInt.ratioNum).toBeNull();

        const psc = new PitchStaircase();
        const synthTrigger = jest.fn();
        psc.Stairs = [
            ["C#", 4, 275, 4, 5, 220, 220],
            ["C#", 4, 278.4375, 64, 81, 220, 220]
        ];
        psc.init({
            textMsg: jest.fn(),
            logo: {
                synth: {
                    setMasterVolume: jest.fn(),
                    trigger: synthTrigger,
                    stop: jest.fn(),
                    stopSound: jest.fn()
                }
            }
        });

        psc._pscTable.rows[0].querySelector(".pitch-staircase-compare-btn").click();
        psc._pscTable.rows[1].querySelector(".pitch-staircase-compare-btn").click();
        expect(
            psc._pscTable.rows[0]
                .querySelector(".pitch-staircase-compare-btn")
                .getAttribute("aria-pressed")
        ).toBe("true");

        // Insert a higher stair at index 0; selection must remap to [1, 2]
        psc.Stairs.unshift(["E", 4, 330, 2, 3, 220, 220]);
        psc._makeStairs(true);
        expect(psc._compareSelection).toEqual([1, 2]);
        expect(psc._comparePanel.textContent).toContain("Interval difference: 81/80 (21.51 cents)");
        expect(
            psc._pscTable.rows[0]
                .querySelector(".pitch-staircase-compare-btn")
                .getAttribute("aria-pressed")
        ).toBe("false");
    });

    test("selecting two rows updates comparison panel and auditions both pitches", () => {
        const psc = new PitchStaircase();
        const synthTrigger = jest.fn();
        const mockActivity = {
            textMsg: jest.fn(),
            logo: {
                synth: {
                    setMasterVolume: jest.fn(),
                    trigger: synthTrigger,
                    stop: jest.fn(),
                    stopSound: jest.fn()
                }
            }
        };
        psc.Stairs = [
            ["C#", 4, 220 * (5 / 4), 4, 5, 220, 220],
            ["C#", 4, 220 * (81 / 64), 64, 81, 220, 220],
            ["A", 3, 220, 1, 1, 220, 220]
        ];
        psc.init(mockActivity);

        const btn0 = psc._pscTable.rows[0].querySelector(".pitch-staircase-compare-btn");
        const btn1 = psc._pscTable.rows[1].querySelector(".pitch-staircase-compare-btn");
        const btn2 = psc._pscTable.rows[2].querySelector(".pitch-staircase-compare-btn");

        btn0.click();
        expect(psc._comparePanel.textContent).toContain(
            "Select 2 stairs to compare intervals (1/2)"
        );

        btn1.click();
        expect(psc._comparePanel.textContent).toContain("Interval difference: 81/80 (21.51 cents)");

        const auditionBtn = psc._comparePanel.querySelector(".pitch-staircase-audition-btn");
        expect(auditionBtn).not.toBeNull();
        auditionBtn.click();
        expect(synthTrigger).toHaveBeenCalledWith(
            0,
            [275, 278.4375],
            1,
            "electronic synth",
            null,
            null
        );

        // Selecting a 3rd row slides the window to [1, 2]
        btn2.click();
        expect(psc._compareSelection).toEqual([1, 2]);

        // Deselecting removes row 2
        btn2.click();
        expect(psc._compareSelection).toEqual([1]);
    });
});
