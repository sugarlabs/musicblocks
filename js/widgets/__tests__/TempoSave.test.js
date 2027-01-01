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

const ManagedTimer = require("../../utils/ManagedTimer");

global._ = msg => msg;
global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
global.TempoWindow = require("../TempoWindow.js");
global.TempoRows = require("../TempoRows.js");
global.TempoKeyboard = require("../TempoKeyboard.js");
global.TempoTap = require("../TempoTap.js");
global.TempoControls = require("../TempoControls.js");
global.TempoMetronome = require("../TempoMetronome.js");
global.TempoSave = require("../TempoSave.js");
global.Tempo = require("../tempo.js");

const TempoSave = global.TempoSave;
const METHODS = ["__save", "_saveTempo", "_get_save_lock"];

describe("TempoSave", () => {
    let tempo, loadNewBlocks;

    beforeEach(() => {
        jest.useFakeTimers();
        loadNewBlocks = jest.fn();
        tempo = new Tempo();
        tempo.activity = { blocks: { loadNewBlocks }, textMsg: jest.fn(), errorMsg: jest.fn() };
        tempo.widgetWindow = { timerManager: new ManagedTimer() };
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("holds exactly the methods moved out of Tempo", () => {
        const names = Object.getOwnPropertyNames(TempoSave.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on Tempo.prototype", () => {
        expect(Tempo.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(Tempo.prototype[name]).toBe(TempoSave.prototype[name]);
            expect(Object.getOwnPropertyDescriptor(Tempo.prototype, name).enumerable).toBe(false);
        }
    });

    test("__save records the load token returned by loadNewBlocks for undo", () => {
        const recordLoadUndo = jest.fn();
        loadNewBlocks.mockReturnValue(37);
        tempo.activity.blocks.recordLoadUndo = recordLoadUndo;
        tempo.BPMs = [132];

        tempo.__save(0);
        jest.advanceTimersByTime(0);

        expect(recordLoadUndo).toHaveBeenCalledWith(37);
    });

    test("__save makes a set BPM block with the row's tempo", () => {
        tempo.BPMs = [132];

        tempo.__save(0);
        jest.advanceTimersByTime(0);

        expect(loadNewBlocks).toHaveBeenCalledWith([
            [0, ["setbpm3", {}], 100, 100, [null, 1, 2, 5]],
            [1, ["number", { value: 132 }], 0, 0, [0]],
            [2, ["divide", {}], 0, 0, [0, 3, 4]],
            [3, ["number", { value: 1 }], 0, 0, [2]],
            [4, ["number", { value: 4 }], 0, 0, [2]],
            [5, ["vspace", {}], 0, 0, [0, null]]
        ]);
        expect(tempo.activity.textMsg).toHaveBeenCalledWith("New action block generated.", 3000);
    });

    test.each([
        [1 / 8, 1, 8],
        [3 / 8, 3, 8],
        [1 / 2, 1, 2],
        [1, 1, 1],
        [300, 300, 1]
    ])("__save writes a beat value of %s as %s / %s", (beatValue, numerator, denominator) => {
        tempo.BPMs = [100];
        tempo.beatValues = [beatValue];

        tempo.__save(0);
        jest.advanceTimersByTime(0);

        const stack = loadNewBlocks.mock.calls[0][0];
        expect(stack[3][1][1].value).toBe(numerator);
        expect(stack[4][1][1].value).toBe(denominator);
    });

    test("_saveTempo submits every row immediately, each block lower than the last", () => {
        tempo.BPMs = [90, 120, 150];

        tempo._saveTempo();

        expect(loadNewBlocks).toHaveBeenCalledTimes(3);

        const stacks = loadNewBlocks.mock.calls.map(call => call[0]);
        expect(stacks.map(stack => stack[1][1][1].value)).toEqual([90, 120, 150]);
        expect(stacks.map(stack => stack[0].slice(2, 4))).toEqual([
            [100, 100],
            [142, 142],
            [184, 184]
        ]);
    });

    test("_saveTempo exports the typed BPM even without pressing Enter", () => {
        tempo.BPMs = [90];
        tempo._intervals = [60000 / 90];
        const input = document.createElement("input");
        input.value = "120";
        tempo.BPMInputs = [input];

        tempo._saveTempo();

        expect(loadNewBlocks.mock.calls[0][0][1][1][1].value).toBe(120);
        expect(tempo._intervals[0]).toBe(500);
    });

    test("_saveTempo reports an invalid edit before exporting any rows", () => {
        tempo.BPMs = [90, 120];
        tempo.BPMInputs = [{ value: "90" }, { value: "" }];

        tempo._saveTempo();

        expect(tempo.activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(loadNewBlocks).not.toHaveBeenCalled();
    });

    test("_saveTempo rejects all pending edits without mutating state when a later row is invalid", () => {
        const prevToneBPM = global.TONEBPM;
        const prevSinger = global.Singer;
        global.TONEBPM = 240;
        global.Singer = { masterBPM: 90, defaultBPMFactor: 240 / 90 };

        try {
            const firstNumberBlock = {
                name: "number",
                value: 90,
                text: { text: "90" },
                updateCache: jest.fn()
            };
            const secondNumberBlock = {
                name: "number",
                value: 120,
                text: { text: "120" },
                updateCache: jest.fn()
            };
            const secondTurtle = { singer: { bpm: [120] } };
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();

            tempo.activity.blocks.blockList = {
                bpm0: { name: "setmasterbpm2", connections: [null, "num0"] },
                num0: firstNumberBlock,
                bpm1: { name: "setbpm3", connections: [null, "num1"] },
                num1: secondNumberBlock
            };
            tempo.activity.turtles = { turtleList: [secondTurtle] };
            tempo.activity.refreshCanvas = refreshCanvas;
            tempo.activity.saveLocally = saveLocally;
            tempo.BPMBlocks = ["bpm0", "bpm1"];
            tempo.BPMTurtles = [null, secondTurtle];
            tempo.BPMs = [90, 120];
            tempo._intervals = [60000 / 90, 60000 / 120];
            const firstInput = document.createElement("input");
            firstInput.value = "135";
            const secondInput = document.createElement("input");
            secondInput.value = "invalid";
            tempo.BPMInputs = [firstInput, secondInput];

            tempo._saveTempo();

            expect(tempo.activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a number between 30 and 1000",
                null,
                null,
                3000
            );
            expect(tempo.BPMs).toEqual([90, 120]);
            expect(tempo._intervals).toEqual([60000 / 90, 60000 / 120]);
            expect(tempo.BPMInputs.map(input => input.value)).toEqual(["135", "invalid"]);
            expect(firstNumberBlock.value).toBe(90);
            expect(firstNumberBlock.text.text).toBe("90");
            expect(secondNumberBlock.value).toBe(120);
            expect(secondNumberBlock.text.text).toBe("120");
            expect(firstNumberBlock.updateCache).not.toHaveBeenCalled();
            expect(secondNumberBlock.updateCache).not.toHaveBeenCalled();
            expect(refreshCanvas).not.toHaveBeenCalled();
            expect(saveLocally).not.toHaveBeenCalled();
            expect(global.Singer.masterBPM).toBe(90);
            expect(global.Singer.defaultBPMFactor).toBe(240 / 90);
            expect(secondTurtle.singer.bpm).toEqual([120]);
            expect(loadNewBlocks).toHaveBeenCalledTimes(0);

            // Correcting the invalid field and saving again applies and exports both rows.
            tempo.BPMInputs[1].value = "150";
            tempo.activity.errorMsg.mockClear();

            tempo._saveTempo();

            expect(tempo.activity.errorMsg).not.toHaveBeenCalled();
            expect(tempo.BPMs).toEqual([135, 150]);
            expect(tempo._intervals).toEqual([(60 / 135) * 1000, (60 / 150) * 1000]);
            expect(tempo.BPMInputs.map(input => input.value)).toEqual(["135", "150"]);
            expect(firstNumberBlock.value).toBe(135);
            expect(firstNumberBlock.text.text).toBe(135);
            expect(secondNumberBlock.value).toBe(150);
            expect(secondNumberBlock.text.text).toBe(150);
            expect(firstNumberBlock.updateCache).toHaveBeenCalledTimes(1);
            expect(secondNumberBlock.updateCache).toHaveBeenCalledTimes(1);
            expect(global.Singer.masterBPM).toBe(135);
            expect(global.Singer.defaultBPMFactor).toBe(240 / 135);
            expect(secondTurtle.singer.bpm).toEqual([150]);
            expect(refreshCanvas).toHaveBeenCalledTimes(2);
            expect(saveLocally).toHaveBeenCalledTimes(2);
            expect(loadNewBlocks).toHaveBeenCalledTimes(2);
            expect(loadNewBlocks.mock.calls.map(call => call[0][1][1][1].value)).toEqual([
                135, 150
            ]);
        } finally {
            global.TONEBPM = prevToneBPM;
            global.Singer = prevSinger;
        }
    });

    test("_saveTempo uses the row's own beat-value range for invalid edits on non-quarter beats", () => {
        tempo.BPMs = [120, 120];
        tempo.beatValues = [0.25, 0.125];
        tempo._intervals = [500, 500];
        tempo.BPMInputs = [{ value: "135" }, { value: "fast" }];

        tempo._saveTempo();

        expect(tempo.activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(tempo.activity.errorMsg).toHaveBeenCalledWith(
            "1/8 beats per minute must be greater than 60; maximum 1/8 beats per minute is 2000",
            null,
            null,
            3000
        );
        expect(tempo.BPMs).toEqual([120, 120]);
        expect(tempo._intervals).toEqual([500, 500]);
        expect(tempo.BPMInputs.map(input => input.value)).toEqual(["135", "fast"]);
        expect(loadNewBlocks).not.toHaveBeenCalled();
    });

    test.each([
        ["5", 30],
        ["2000", 1000]
    ])("_saveTempo clamps %s BPM to %s and notifies the user", (typed, expectedBpm) => {
        tempo.BPMs = [90];
        tempo._intervals = [60000 / 90];
        const input = document.createElement("input");
        input.value = typed;
        tempo.BPMInputs = [input];

        tempo._saveTempo();

        expect(tempo.BPMs).toEqual([expectedBpm]);
        expect(tempo._intervals).toEqual([(60 / expectedBpm) * 1000]);
        expect(tempo.BPMInputs[0].value).toBe(String(expectedBpm));
        expect(tempo.activity.errorMsg).toHaveBeenCalledWith(
            "The beats per minute must be between 30 and 1000.",
            null,
            null,
            3000
        );
        expect(loadNewBlocks).toHaveBeenCalledTimes(1);
        expect(loadNewBlocks.mock.calls[0][0][1][1][1].value).toBe(expectedBpm);
    });

    test("closing the widget after Save does not discard any BPM blocks", () => {
        tempo.BPMs = [90, 120];

        tempo._saveTempo();
        tempo.widgetWindow.timerManager.clearAll();

        expect(loadNewBlocks).toHaveBeenCalledTimes(2);
    });

    test("saves without a timer manager", () => {
        tempo.widgetWindow = null;
        tempo.BPMs = [90, 120];

        tempo._saveTempo();
        expect(loadNewBlocks).toHaveBeenCalledTimes(2);
    });

    test("_saveTempo saves nothing without a row", () => {
        tempo.BPMs = [];

        tempo._saveTempo();
        jest.advanceTimersByTime(1000);

        expect(loadNewBlocks).not.toHaveBeenCalled();
    });

    test("_get_save_lock gives the save lock", () => {
        tempo._save_lock = true;
        expect(tempo._get_save_lock()).toBe(true);

        tempo._save_lock = false;
        expect(tempo._get_save_lock()).toBe(false);
    });
});
