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

global.RhythmRulerLayout = require("../RhythmRulerLayout.js");
global.RhythmRulerHistory = require("../RhythmRulerHistory.js");
global.RhythmRulerEditing = require("../RhythmRulerEditing.js");
global.RhythmRulerPlayback = require("../RhythmRulerPlayback.js");
global.RhythmRulerSave = require("../RhythmRulerSave.js");
global.RhythmRulerCircular = require("../RhythmRulerCircular.js");
global.RhythmRuler = require("../rhythmruler.js");

const RhythmRulerHistory = global.RhythmRulerHistory;
const METHODS = ["_restoreDissectHistory", "_get_save_lock", "saveDissectHistory"];

describe("RhythmRulerHistory", () => {
    test("holds exactly the methods moved out of RhythmRuler", () => {
        const names = Object.getOwnPropertyNames(RhythmRulerHistory.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on RhythmRuler.prototype", () => {
        expect(RhythmRuler.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(RhythmRuler.prototype[name]).toBe(RhythmRulerHistory.prototype[name]);
            // Like a method declared in the class: not enumerable.
            expect(Object.getOwnPropertyDescriptor(RhythmRuler.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    test("_get_save_lock reports the save lock", () => {
        expect(RhythmRulerHistory.prototype._get_save_lock.call({ _save_lock: true })).toBe(true);
        expect(RhythmRulerHistory.prototype._get_save_lock.call({ _save_lock: false })).toBe(false);
    });

    describe("saveDissectHistory", () => {
        beforeEach(() => {
            global.deepClone = value => JSON.parse(JSON.stringify(value));
        });

        const makeWidget = (rulers, drums, history = []) => ({
            Rulers: rulers,
            Drums: drums,
            _dissectHistory: history,
            _dissectNumber: { classList: { add: jest.fn() } }
        });

        test("records each ruler's edits against its drum block", () => {
            const widget = makeWidget(
                [
                    [[1], [[0, 2]]],
                    [[1], [3]]
                ],
                [11, 12]
            );

            RhythmRulerHistory.prototype.saveDissectHistory.call(widget);

            expect(widget._dissectHistory).toEqual([
                [[[0, 2]], 11],
                [[3], 12]
            ]);
        });

        test("skips rulers without a drum and keeps history for drums not shown", () => {
            const widget = makeWidget(
                [
                    [[1], [[0, 2]]],
                    [[1], [5]]
                ],
                [11, null],
                [[[[1, 4]], 99]]
            );

            RhythmRulerHistory.prototype.saveDissectHistory.call(widget);

            expect(widget._dissectHistory).toEqual([
                [[[0, 2]], 11],
                [[[1, 4]], 99]
            ]);
        });

        test("stores a copy, not the live ruler arrays", () => {
            const edits = [[0, 2]];
            const widget = makeWidget([[[1], edits]], [11]);

            RhythmRulerHistory.prototype.saveDissectHistory.call(widget);
            edits[0][1] = 3;

            expect(widget._dissectHistory[0][0][0]).toEqual([0, 2]);
        });

        test("keeps this ruler's entries on its block, so the project saves them", () => {
            const block = {};
            const widget = makeWidget([[[1], [[0, 2]]]], [11], [[[[1, 4]], 99]]);
            widget.rulerBlock = 5;
            widget.activity = { blocks: { blockList: { 5: block } } };

            RhythmRulerHistory.prototype.saveDissectHistory.call(widget);

            // The drum that isn't in this ruler stays out of its block.
            expect(block.rulerHistory).toEqual([[[[0, 2]], 11]]);
        });

        test("keeps the saved edits of drums this run didn't reach", () => {
            // Drum 12 is in the block's saved edits but wasn't run this time (an if block).
            const block = { rulerHistory: [[[[0, 3]], 12]] };
            const widget = makeWidget([[[1], [[0, 2]]]], [11]);
            widget.rulerBlock = 5;
            widget.activity = { blocks: { blockList: { 5: block } } };

            RhythmRulerHistory.prototype.saveDissectHistory.call(widget);

            expect(block.rulerHistory).toEqual([
                [[[0, 2]], 11],
                [[[0, 3]], 12]
            ]);
        });
    });

    describe("_restoreDissectHistory", () => {
        beforeEach(() => {
            global.deepClone = value => JSON.parse(JSON.stringify(value));
            global.last = list => list[list.length - 1];
        });

        // One ruler with three cells, for drum block 11. Each replayed dissect is recorded in the
        // ruler's history, as __dissectByNumber does.
        const makeWidget = (rulerHistory, sessionHistory = []) => {
            const widget = {
                Drums: [11],
                Rulers: [[[4, 4, 4], []]],
                _rulers: [{ cells: [{}, {}, {}] }],
                _dissectHistory: sessionHistory,
                _undoList: [],
                rulerBlock: 5,
                activity: { blocks: { blockList: { 5: { rulerHistory } } } }
            };
            // Like the real one, it refuses to divide a positive cell past 1/256.
            widget.__dissectByNumber = jest.fn((cell, inputNum, addToUndoList = true) => {
                const noteValue = widget.Rulers[0][0][0];
                const effectiveNoteValue = addToUndoList ? Math.abs(noteValue) : noteValue;
                if (inputNum * effectiveNoteValue <= 256) {
                    widget.Rulers[0][1].push([0, inputNum]);
                }
            });
            return widget;
        };

        const restore = widget => RhythmRulerHistory.prototype._restoreDissectHistory.call(widget);

        test("replays the edits saved with the project, and makes them undoable", () => {
            const widget = makeWidget([[[[0, 2]], 11]]);

            restore(widget);

            expect(widget.__dissectByNumber).toHaveBeenCalledWith(
                widget._rulers[0].cells[0],
                2,
                false
            );
            expect(widget._dissectHistory).toEqual([[[[0, 2]], 11]]);
            expect(widget._undoList).toEqual([["dissect", 0]]);
        });

        test("prefers this session's edits for a drum over the saved ones", () => {
            const widget = makeWidget([[[[0, 2]], 11]], [[[[1, 3]], 11]]);

            restore(widget);

            expect(widget.__dissectByNumber).toHaveBeenCalledTimes(1);
            expect(widget.__dissectByNumber).toHaveBeenCalledWith(
                widget._rulers[0].cells[1],
                3,
                false
            );
            // Undo entries are rebuilt for the rows the edits were replayed onto.
            expect(widget._undoList).toEqual([["dissect", 0]]);
        });

        test("adds no undo entry for a saved edit that could not be applied", () => {
            const widget = makeWidget([[[[0, 100]], 11]]);

            restore(widget);

            expect(widget.__dissectByNumber).toHaveBeenCalled();
            expect(widget._undoList).toEqual([]);
        });

        test("skips a saved rest on a cell the rhythm blocks no longer make", () => {
            const widget = makeWidget([[[7], 11]]);
            widget.__toggleRestState = jest.fn();

            restore(widget);

            expect(widget.__toggleRestState).not.toHaveBeenCalled();
            expect(widget._undoList).toEqual([]);
        });

        test("does nothing extra when the block has no saved edits", () => {
            const widget = makeWidget(undefined);

            restore(widget);

            expect(widget._dissectHistory).toEqual([]);
            expect(widget.__dissectByNumber).not.toHaveBeenCalled();
        });
    });

    describe("_restoreDissectHistory", () => {
        test("replays each row of a repeated drum with only its own edits", () => {
            // A drum inside a repeat block gives two rows for the same drum block (11).
            const rows = [{ cells: [{}, {}] }, { cells: [{}, {}] }];
            const widget = {
                Drums: [11, 11],
                Rulers: [
                    [[4, 4], []],
                    [[4, 4], []]
                ],
                _rulers: rows,
                _dissectHistory: [
                    [[[0, 2]], 11],
                    [[], 11]
                ],
                __dissectByNumber: jest.fn()
            };

            RhythmRulerHistory.prototype._restoreDissectHistory.call(widget);

            expect(widget.__dissectByNumber).toHaveBeenCalledTimes(1);
            expect(widget.__dissectByNumber).toHaveBeenCalledWith(rows[0].cells[0], 2, false);
        });
    });
});

// A rerun rebuilds every ruler and replays its edits by drum block, so a drum added above an
// edited ruler moves that ruler's edits to another row.
describe("undo after a rerun moves an edited ruler", () => {
    const editing = global.RhythmRulerEditing.prototype;
    const history = global.RhythmRulerHistory.prototype;

    beforeEach(() => {
        global._ = text => text;
        global.deepClone = value => JSON.parse(JSON.stringify(value));
        global.last = list => list[list.length - 1];
        global.platformColor = { selectorBackground: "#aaa" };
        global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
    });

    const buildRows = widget => {
        document.body.replaceChildren();
        const table = document.createElement("table");
        widget._rulers = widget.Rulers.map((ruler, r) => {
            const row = table.insertRow();
            row.setAttribute("data-row", r);
            for (const value of ruler[0]) {
                row.insertCell().style.width = 200 / Math.abs(value) + "px";
            }
            return row;
        });
        document.body.append(table);
    };

    const makeWidget = () => ({
        activity: {
            logo: { synth: { stop: jest.fn() }, resetSynth: jest.fn() },
            hideMsgs: jest.fn(),
            errorMsg: jest.fn(),
            blocks: { blockList: { 5: {} } }
        },
        rulerBlock: 5,
        _dissectHistory: [],
        _undoList: [],
        _dissectNumber: { classList: { add: jest.fn() } },
        _playAllCell: document.createElement("button"),
        _noteWidth: value => 200 / Math.abs(value),
        __setNoteValueDisplay: jest.fn(),
        __addCellEventHandlers: jest.fn(),
        _calculateZebraStripes: jest.fn(),
        _refreshCircularView: jest.fn(),
        _setButtonIcon: jest.fn(),
        _setPlayAllAccessibleName: jest.fn(),
        __dissectByNumber: editing.__dissectByNumber,
        __toggleRestState: editing.__toggleRestState,
        __divideFromList: editing.__divideFromList,
        __tie: editing.__tie,
        _undo: editing._undo,
        saveDissectHistory: history.saveDissectHistory,
        _restoreDissectHistory: history._restoreDissectHistory
    });

    const editThenRerunWithDrumAbove = () => {
        const widget = makeWidget();

        // One Set Drum (block 11); the user halves its ruler.
        widget.Drums = [11];
        widget.Rulers = [[[1], []]];
        buildRows(widget);
        widget._rulerSelected = "0";
        widget.__dissectByNumber(widget._rulers[0].cells[0], 2, true);
        widget.saveDissectHistory();

        // A second Set Drum (block 12) above it, and the program runs again.
        widget.Drums = [12, 11];
        widget.Rulers = [
            [[1], []],
            [[1], []]
        ];
        buildRows(widget);
        widget._restoreDissectHistory();
        expect(widget.Rulers[1][0]).toEqual([2, 2]);
        return widget;
    };

    test.each([
        ["the same drums", [11, 12], 0, 1],
        ["a drum moved above the others", [12, 11], 1, 0]
    ])(
        "undo keeps the order of edits across rulers after a rerun with %s",
        (name, drumsAfter, laterRow, earlierRow) => {
            const widget = makeWidget();
            widget.Drums = [11, 12];
            widget.Rulers = [
                [[1], []],
                [[1], []]
            ];
            buildRows(widget);
            widget._restoreDissectHistory();

            // Row 1 is edited first, then row 0.
            widget._rulerSelected = 1;
            widget.__dissectByNumber(widget._rulers[1].cells[0], 2, true);
            widget._rulerSelected = 0;
            widget.__dissectByNumber(widget._rulers[0].cells[0], 3, true);
            widget.saveDissectHistory();

            widget.Drums = drumsAfter;
            widget.Rulers = [
                [[1], []],
                [[1], []]
            ];
            buildRows(widget);
            widget._restoreDissectHistory();
            widget._undo();

            // The later edit, on drum 11, is undone first.
            expect(widget.Rulers[laterRow][0]).toEqual([1]);
            expect(widget.Rulers[earlierRow][0]).toEqual([2, 2]);
        }
    );

    test("undo still works when a ruler replays fewer edits after a rerun", () => {
        const widget = makeWidget();
        widget.Drums = [11];
        widget.Rulers = [[[1, 1], []]];
        buildRows(widget);
        widget._restoreDissectHistory();

        // Halve the first cell, then tie the second and third cells.
        widget._rulerSelected = 0;
        widget.__dissectByNumber(widget._rulers[0].cells[0], 2, true);
        widget._mouseDownCell = widget._rulers[0].cells[1];
        widget._mouseUpCell = widget._rulers[0].cells[2];
        widget.__tie(true);

        // The rhythm now has one cell, so the tie has nothing to replay on.
        widget.Rulers = [[[1], []]];
        buildRows(widget);
        widget._restoreDissectHistory();

        expect(widget._undoList).toEqual([["dissect", 0]]);
        widget._undo();
        expect(widget.Rulers[0][0]).toEqual([1]);
    });

    test("undo undoes the edit on the ruler's new row", () => {
        const widget = editThenRerunWithDrumAbove();

        widget._undo();

        expect(widget.Rulers[1][0]).toEqual([1]);
        expect(widget.Rulers[1][1]).toEqual([]);
    });

    test("clear clears the edit on the ruler's new row", () => {
        const widget = editThenRerunWithDrumAbove();
        const undo = widget._undo;
        let calls = 0;
        widget._undo = function () {
            if (++calls > 50) throw new Error("clear does not stop");
            return undo.call(this);
        };

        editing._clear.call(widget);

        expect(widget.Rulers[1][1]).toEqual([]);
    });

    test("clear stops when no undo entry is left for a ruler with edits", () => {
        const widget = editThenRerunWithDrumAbove();
        widget._undoList = [];
        let calls = 0;
        widget._undo = () => {
            if (++calls > 50) throw new Error("clear does not stop");
        };

        expect(() => editing._clear.call(widget)).not.toThrow();
        expect(calls).toBe(0);
    });
});
