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

const RhythmRulerEditing = global.RhythmRulerEditing;
const METHODS = [
    "_dissectRuler",
    "__startTapping",
    "__endTapping",
    "__addCellEventHandlers",
    "__getLongPressStatus",
    "__toggleRestState",
    "__divideFromList",
    "__dissectByNumber",
    "_tieRuler",
    "__tie",
    "_undo",
    "_tap",
    "_clear"
];

describe("RhythmRulerEditing", () => {
    test("holds exactly the methods moved out of RhythmRuler", () => {
        const names = Object.getOwnPropertyNames(RhythmRulerEditing.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on RhythmRuler.prototype", () => {
        expect(RhythmRuler.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(RhythmRuler.prototype[name]).toBe(RhythmRulerEditing.prototype[name]);
            // Like a method declared in the class: not enumerable.
            expect(Object.getOwnPropertyDescriptor(RhythmRuler.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    test("__getLongPressStatus reports whether a long press is in progress", () => {
        const status = RhythmRulerEditing.prototype.__getLongPressStatus;
        expect(status.call({ _inLongPress: true })).toBe(true);
        expect(status.call({ _inLongPress: false })).toBe(false);
    });

    test("_clear stops playback and undoes every ruler's edits", () => {
        global._ = text => text;
        const widget = {
            activity: { logo: { synth: { stop: jest.fn() }, resetSynth: jest.fn() } },
            Rulers: [
                [
                    [1],
                    [
                        [0, 2],
                        [1, 2]
                    ]
                ],
                [[1], [[0, 3]]]
            ],
            _undoList: [
                ["dissect", 0],
                ["dissect", 0],
                ["dissect", 1]
            ],
            _playing: true,
            _playingAll: true,
            _playingOne: true,
            _setButtonIcon: jest.fn(),
            _setPlayAllAccessibleName: jest.fn(),
            _refreshCircularView: jest.fn()
        };
        widget._undo = jest.fn(() => widget.Rulers[widget._undoList.pop()[1]][1].pop());

        RhythmRulerEditing.prototype._clear.call(widget);

        expect(widget.activity.logo.synth.stop).toHaveBeenCalled();
        expect(widget._undo).toHaveBeenCalledTimes(3);
        expect(widget.Rulers.map(ruler => ruler[1])).toEqual([[], []]);
        expect(widget._playing).toBe(false);
        expect(widget._playingAll).toBe(false);
        expect(widget._rulerPlaying).toBe(-1);
        expect(widget._refreshCircularView).toHaveBeenCalled();
    });

    describe("cell event handlers", () => {
        let widget;
        let row;
        const elementFromPoint = document.elementFromPoint;

        beforeEach(() => {
            jest.useFakeTimers();
            global.platformColor = { selectorBackground: "#aaa" };
            global.last = list => list[list.length - 1];
            global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
            const table = document.createElement("table");
            row = table.insertRow();
            row.setAttribute("data-row", "0");
            document.body.append(table);
            widget = Object.assign(Object.create(RhythmRuler.prototype), {
                activity: {
                    logo: { synth: { stop: jest.fn() } },
                    hideMsgs: jest.fn(),
                    errorMsg: jest.fn()
                },
                _rulers: [row],
                Rulers: [[[2, 2], []]],
                _undoList: [],
                _rulerSelected: 0,
                _dissectNumber: { value: "2" },
                _noteWidth: value => 200 / Math.abs(value),
                __setNoteValueDisplay: jest.fn(),
                _calculateZebraStripes: jest.fn(),
                _refreshCircularView: jest.fn(),
                saveDissectHistory: jest.fn(),
                _setWidgetTimeout: (callback, delay) => setTimeout(callback, delay),
                _clearWidgetTimeout: id => clearTimeout(id)
            });
            jest.spyOn(widget, "_dissectRuler");
            for (const value of widget.Rulers[0][0]) {
                widget.__addCellEventHandlers(row.insertCell(), widget._noteWidth(value), value);
            }
        });

        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
            document.elementFromPoint = elementFromPoint;
            document.body.replaceChildren();
        });

        const tie = () => {
            widget._mouseDownCell = row.cells[0];
            widget._mouseUpCell = row.cells[1];
            widget.__tie(true);
            widget._mouseDownCell = null;
            widget._mouseUpCell = null;
        };

        test.each([false, true])("long press toggles a rest after tying (undo: %s)", undo => {
            tie();
            if (undo) widget._undo();
            const cell = row.cells[0];
            const originalValues = widget.Rulers[0][0].slice();
            document.elementFromPoint = jest.fn(() => cell);

            cell.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
            jest.advanceTimersByTime(1750);
            cell.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
            cell.click();

            originalValues[0] *= -1;
            expect(widget.Rulers[0][0]).toEqual(originalValues);
            expect(widget._dissectRuler).not.toHaveBeenCalled();
            expect(widget._undoList.filter(entry => entry[0] === "rest")).toHaveLength(1);
            expect(jest.getTimerCount()).toBe(0);
        });

        test("a normal click still subdivides once after tying", () => {
            tie();
            row.cells[0].click();
            expect(widget.Rulers[0][0]).toEqual([2, 2]);
            expect(widget._dissectRuler).toHaveBeenCalledTimes(1);
        });

        test("cancelling a pointer press clears the pending long press", () => {
            const cell = row.cells[0];
            cell.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
            expect(jest.getTimerCount()).toBe(1);

            cell.dispatchEvent(new MouseEvent("pointercancel", { bubbles: true }));
            expect(jest.getTimerCount()).toBe(0);
            jest.advanceTimersByTime(1750);

            expect(widget._mouseDownCell).toBeNull();
            expect(widget._longPressStartTime).toBeNull();
            expect(cell.style.backgroundColor).toBe("");
        });

        const pointer = (type, pointerId) =>
            Object.assign(
                new MouseEvent(type, { bubbles: true, detail: type === "click" ? 1 : 0 }),
                {
                    pointerId
                }
            );

        test("releasing on the tap progress bar records exactly one tap", () => {
            widget._tapMode = true;
            widget._tapCell = row.cells[0];
            widget._setWidgetInterval = setInterval;
            widget.__startTapping(2000, { target: widget._tapCell });
            const start = widget._tapTimes[0];
            const bar = widget._progressBar;
            document.elementFromPoint = jest.fn(() => bar);
            jest.advanceTimersByTime(300);
            bar.dispatchEvent(pointer("pointerdown", 1));
            bar.dispatchEvent(pointer("pointerup", 1));
            bar.dispatchEvent(pointer("click", 1));

            expect(widget._tapTimes).toEqual([start, start + 300]);
            expect(widget.Rulers[0][0]).toEqual([2, 2]);
        });

        test("only the newer pointer can click after two presses on the same cell", () => {
            const cell = row.cells[0];
            document.elementFromPoint = jest.fn(() => cell);
            cell.dispatchEvent(pointer("pointerdown", 1));
            cell.dispatchEvent(pointer("pointerdown", 2));
            cell.dispatchEvent(pointer("pointerup", 1));
            cell.dispatchEvent(pointer("click", 1));
            expect(widget._dissectRuler).not.toHaveBeenCalled();
            expect(widget.saveDissectHistory).not.toHaveBeenCalled();
            expect(widget._cellPress.pointerId).toBe(2);

            cell.dispatchEvent(pointer("pointerup", 2));
            cell.dispatchEvent(pointer("click", 1));
            expect(widget._dissectRuler).not.toHaveBeenCalled();
            cell.dispatchEvent(pointer("click", 2));
            expect(widget._dissectRuler).toHaveBeenCalledTimes(1);
            expect(widget.Rulers[0][0]).toEqual([4, 4, 2]);
        });

        test("a new press works after tie replay clears the shared cells", () => {
            const [first, second] = row.cells;
            second.style.backgroundColor = "blue";
            second.dispatchEvent(pointer("pointerdown", 1));
            jest.advanceTimersByTime(1600);
            tie();
            expect(widget._mouseDownCell).toBeNull();

            first.dispatchEvent(pointer("pointerdown", 2));
            expect(second.style.backgroundColor).toBe("blue");
            expect(widget._mouseDownCell).toBe(first);
            document.elementFromPoint = jest.fn(() => first);
            jest.advanceTimersByTime(1600);
            first.dispatchEvent(pointer("pointerup", 2));
            expect(widget.Rulers[0][0]).toEqual([-1]);
        });

        test("releasing over the toolbar ends only the matching press", () => {
            const cell = row.cells[0];
            const button = document.createElement("button");
            document.body.append(button);
            cell.dispatchEvent(pointer("pointerdown", 1));
            button.dispatchEvent(pointer("pointerup", 2));
            expect(jest.getTimerCount()).toBe(1);

            button.dispatchEvent(pointer("pointerup", 1));
            expect(jest.getTimerCount()).toBe(0);
            expect(widget._cellPress).toBeNull();
            jest.advanceTimersByTime(1600);
            expect(cell.style.backgroundColor).toBe("");
            expect(widget.Rulers[0][0]).toEqual([2, 2]);
        });

        test.each(["pointerup", "pointercancel"])(
            "%s on another cell removes the pressed cell's document listeners",
            type => {
                const [first, second] = row.cells;
                const add = jest.spyOn(document, "addEventListener");
                const remove = jest.spyOn(document, "removeEventListener");
                document.elementFromPoint = jest.fn(() => second);
                first.dispatchEvent(pointer("pointerdown", 1));
                second.dispatchEvent(pointer(type, 1));

                for (const name of ["pointerup", "pointercancel"]) {
                    const [, handler] = add.mock.calls.find(([event]) => event === name);
                    expect(remove).toHaveBeenCalledWith(name, handler);
                }
                expect(widget._cellPress).toBeNull();
            }
        );

        test("ignores the click after a captured outside release but allows keyboard activation", () => {
            const cell = row.cells[0];
            document.elementFromPoint = jest.fn(() => null);
            cell.dispatchEvent(pointer("pointerdown", 1));
            cell.dispatchEvent(pointer("pointerup", 1));
            cell.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
            expect(widget._dissectRuler).not.toHaveBeenCalled();
            cell.click();
            expect(widget._dissectRuler).toHaveBeenCalledTimes(1);
        });

        test.each(["pointercancel", "pointerup"])(
            "a stale %s cannot interrupt a newer press on another cell",
            type => {
                const [first, second] = row.cells;
                document.elementFromPoint = jest.fn(() => first);
                first.dispatchEvent(pointer("pointerdown", 1));
                jest.advanceTimersByTime(1000);
                second.dispatchEvent(pointer("pointerdown", 2));
                first.dispatchEvent(pointer(type, 1));

                expect(widget._mouseDownCell).toBe(second);
                expect(jest.getTimerCount()).toBe(1);
                jest.advanceTimersByTime(600);
                expect(second.style.backgroundColor).toBe("");
                jest.advanceTimersByTime(1000);
                expect(second.style.backgroundColor).not.toBe("");
                second.dispatchEvent(pointer("pointercancel", 2));
                expect(second.style.backgroundColor).toBe("");
                expect(widget._mouseDownCell).toBeNull();
                expect(widget.Rulers[0][0]).toEqual([2, 2]);
            }
        );

        test("a captured release outside the viewport restores the cell without toggling a rest", () => {
            const cell = row.cells[0];
            cell.style.backgroundColor = "blue";
            document.elementFromPoint = jest.fn(() => null);
            cell.dispatchEvent(pointer("pointerdown", 1));
            jest.advanceTimersByTime(1600);
            expect(cell.style.backgroundColor).not.toBe("blue");
            cell.dispatchEvent(pointer("pointerup", 1));

            expect(widget.Rulers[0][0]).toEqual([2, 2]);
            expect(widget._undoList).toEqual([]);
            expect(cell.style.backgroundColor).toBe("blue");
            expect(widget._mouseDownCell).toBeNull();
        });

        test("falls back to the event target when hit testing is unavailable", () => {
            const cell = row.cells[0];
            document.elementFromPoint = undefined;
            cell.dispatchEvent(pointer("pointerdown", 1));
            jest.advanceTimersByTime(1600);
            cell.dispatchEvent(pointer("pointerup", 1));
            expect(widget.Rulers[0][0]).toEqual([-2, 2]);
        });

        test("releasing outside a ruler cell does not try to tie another element", () => {
            const cell = row.cells[0];
            const outside = document.createElement("div");
            document.body.append(outside);
            document.elementFromPoint = jest.fn(() => outside);
            const tieRuler = jest.spyOn(widget, "_tieRuler");

            cell.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
            cell.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));

            expect(tieRuler).not.toHaveBeenCalled();
            expect(widget._mouseDownCell).toBeNull();
            expect(jest.getTimerCount()).toBe(0);
        });
    });

    describe("dragging between rulers", () => {
        const QUARTERS = [4, 4, 4, 4];
        const elementFromPoint = document.elementFromPoint;
        let widget;
        let rows;

        beforeEach(() => {
            jest.useFakeTimers();
            global.platformColor = { selectorBackground: "#8cc6ff", selectorSelected: "#1a8cff" };
            global.last = list => list[list.length - 1];
            global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
            global.calcNoteValueToDisplay =
                require("../../utils/musicutils-rhythm.js").calcNoteValueToDisplay;
        });

        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
            document.elementFromPoint = elementFromPoint;
            document.body.replaceChildren();
        });

        // One real table row per ruler, with its labels and stripes drawn by the widget.
        const build = (...rulers) => {
            rows = rulers.map((_, i) => {
                const table = document.createElement("table");
                document.body.append(table);
                const row = table.insertRow();
                row.setAttribute("data-row", String(i));
                return row;
            });
            widget = Object.assign(Object.create(RhythmRuler.prototype), {
                activity: { logo: { synth: { stop: jest.fn() } } },
                _rulers: rows,
                Rulers: rulers.map(noteValues => [noteValues.slice(), []]),
                _undoList: [],
                _playAllCell: document.createElement("button"),
                _noteWidth: value => 200 / Math.abs(value),
                _refreshCircularView: jest.fn(),
                saveDissectHistory: jest.fn(),
                _setWidgetTimeout: (callback, delay) => setTimeout(callback, delay),
                _clearWidgetTimeout: id => clearTimeout(id)
            });
            rulers.forEach((noteValues, i) => {
                for (const value of noteValues) {
                    const cell = rows[i].insertCell();
                    cell.style.width = widget._noteWidth(value) + "px";
                    widget.__addCellEventHandlers(cell, widget._noteWidth(value), value);
                }
                widget._rulerSelected = i;
                widget._calculateZebraStripes(i);
            });
        };

        // A mouse releases on the cell under it. A touch stays captured by the pressed cell.
        const drag = (from, to, { touch = false, heldFor = 100 } = {}) => {
            document.elementFromPoint = jest.fn(() => to);
            from.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
            jest.advanceTimersByTime(heldFor);
            (touch ? from : to).dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
        };

        const snapshot = () => ({
            stored: widget.Rulers.map(ruler => ruler[0].slice()),
            history: widget.Rulers.map(ruler => ruler[1].slice()),
            undo: widget._undoList.slice(),
            drawn: rows.map(row =>
                [...row.cells].map(cell => [
                    cell.textContent,
                    cell.style.width,
                    cell.style.backgroundColor
                ])
            )
        });

        const labels = row => [...row.cells].map(cell => cell.textContent.match(/\d+\u2014\d+/)[0]);
        const widths = row => [...row.cells].map(cell => cell.style.width);

        describe.each([
            ["mouse", false],
            ["touch", true]
        ])("%s", (_, touch) => {
            test.each([
                ["down to another cell", [QUARTERS, QUARTERS], [0, 0], [1, 2]],
                ["up to another cell", [QUARTERS, QUARTERS], [1, 0], [0, 2]],
                ["back to an earlier cell", [QUARTERS, QUARTERS], [0, 2], [1, 0]],
                ["straight down to the same cell index", [QUARTERS, QUARTERS], [0, 1], [1, 1]],
                ["to a ruler with fewer cells", [QUARTERS, [1]], [0, 3], [1, 0]],
                ["to a ruler with more cells", [[1], QUARTERS], [0, 0], [1, 3]],
                ["from the first ruler to the last", [QUARTERS, QUARTERS, [2, 2]], [0, 0], [2, 1]]
            ])("does not tie when dragged %s", (_name, rulers, from, to) => {
                const errors = [];
                const onError = event => errors.push(event.message);
                window.addEventListener("error", onError);
                build(...rulers);
                const before = snapshot();

                drag(rows[from[0]].cells[from[1]], rows[to[0]].cells[to[1]], { touch });
                window.removeEventListener("error", onError);

                expect(errors).toEqual([]);
                expect(snapshot()).toEqual(before);
                expect(widget.saveDissectHistory).not.toHaveBeenCalled();
                // The long press timer must not fire after the release.
                expect(jest.getTimerCount()).toBe(0);
            });

            test("clears the long press highlight when the drag does not tie", () => {
                build(QUARTERS, QUARTERS);
                const before = snapshot();

                drag(rows[0].cells[1], rows[1].cells[2], { touch, heldFor: 1600 });

                expect(snapshot()).toEqual(before);
            });

            test.each([
                ["forward", 0, 2],
                ["backward", 2, 0]
            ])("still ties cells of one ruler when dragged %s", (_name, from, to) => {
                build(QUARTERS, QUARTERS);

                drag(rows[1].cells[from], rows[1].cells[to], { touch });

                expect(widget.Rulers.map(ruler => ruler[0])).toEqual([QUARTERS, [4 / 3, 4]]);
                expect(labels(rows[0])).toEqual(["1\u20144", "1\u20144", "1\u20144", "1\u20144"]);
                expect(labels(rows[1])).toEqual(["3\u20144", "1\u20144"]);
                expect(widths(rows[1])).toEqual(["150px", "50px"]);
            });

            test("undoes an earlier tie after a drag from another ruler", () => {
                build(QUARTERS, QUARTERS);
                const before = snapshot();

                drag(rows[1].cells[0], rows[1].cells[1], { touch });
                drag(rows[0].cells[0], rows[1].cells[2], { touch });
                widget._undo();

                expect(snapshot()).toEqual(before);
            });

            test("ties and undoes normally right after a drag to another ruler", () => {
                build(QUARTERS, QUARTERS);
                const before = snapshot();

                drag(rows[0].cells[0], rows[1].cells[2], { touch });
                drag(rows[0].cells[0], rows[0].cells[1], { touch });

                expect(widget.Rulers.map(ruler => ruler[0])).toEqual([[2, 4, 4], QUARTERS]);
                expect(widths(rows[0])).toEqual(["100px", "50px", "50px"]);
                expect(widget._undoList).toEqual([["tie", "0"]]);

                widget._undo();

                expect(snapshot()).toEqual(before);
            });
        });
    });

    describe("_undo", () => {
        beforeEach(() => {
            global.platformColor = { selectorBackground: "#aaa" };
            global.last = list => list[list.length - 1];
            global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
        });

        afterEach(() => {
            document.body.replaceChildren();
        });

        // A ruler drawn as a real table row, one cell per note value.
        const makeWidget = (noteValues, history, undoList) => {
            const table = document.createElement("table");
            const row = table.insertRow();
            for (const value of noteValues) {
                const cell = row.insertCell();
                cell.style.width = 200 / Math.abs(value) + "px";
            }
            document.body.append(table);

            // A real button, so _setButtonIcon/_setPlayAllAccessibleName can be
            // exercised for real instead of stubbed, and the resulting aria-label
            // can be asserted on (#10399).
            const playAllCell = document.createElement("button");

            return {
                activity: { logo: { synth: { stop: jest.fn() } } },
                _rulers: [row],
                Rulers: [[noteValues, history]],
                _undoList: undoList,
                _playAllCell: playAllCell,
                _noteWidth: value => 200 / Math.abs(value),
                __setNoteValueDisplay: jest.fn(),
                __addCellEventHandlers: jest.fn(),
                __toggleRestState: jest.fn(),
                _calculateZebraStripes: jest.fn(),
                _refreshCircularView: jest.fn(),
                _setButtonIcon: global.RhythmRuler.prototype._setButtonIcon,
                _setPlayAllAccessibleName: global.RhythmRuler.prototype._setPlayAllAccessibleName,
                // Records the ruler history as it is when saved.
                saveDissectHistory: jest.fn(function () {
                    this.savedHistory = JSON.parse(JSON.stringify(this.Rulers[0][1]));
                })
            };
        };

        const undo = widget => RhythmRulerEditing.prototype._undo.call(widget);

        test("does nothing but stop playback when there is nothing to undo", () => {
            const widget = makeWidget([4], [], []);
            widget._playing = true;

            undo(widget);

            expect(widget.activity.logo.synth.stop).toHaveBeenCalled();
            expect(widget._playing).toBe(false);
            expect(widget._rulerPlaying).toBe(-1);
            expect(widget._rulers[0].cells).toHaveLength(1);
            // Undo during playback must restore the Play all button too (#10399).
            expect(widget._playAllCell.querySelector("img").getAttribute("src")).toBe(
                "header-icons/play-button.svg"
            );
            expect(widget._playAllCell.getAttribute("aria-label")).toBe("Play all");
        });

        test("puts a dissected cell back together", () => {
            const widget = makeWidget([8, 8], [[0, 2]], [["dissect", 0]]);

            undo(widget);

            expect(widget.Rulers[0][0]).toEqual([4]);
            expect(widget.Rulers[0][1]).toEqual([]);
            expect(widget._rulers[0].cells).toHaveLength(1);
            expect(widget._rulers[0].cells[0].style.width).toBe("50px");
            expect(widget._calculateZebraStripes).toHaveBeenCalledWith(0);
            expect(widget._refreshCircularView).toHaveBeenCalled();
            // So the project saves the ruler without the undone edit.
            expect(widget.savedHistory).toEqual([]);
        });

        test("merges tapped cells back into one", () => {
            const widget = makeWidget([8, 8, 2], [[0, [8, 8]]], [["tap", 0]]);

            undo(widget);

            expect(widget.Rulers[0][0]).toEqual([4, 2]);
            expect(widget._rulers[0].cells).toHaveLength(2);
            // A quarter note: shown as 1/4.
            expect(widget.__setNoteValueDisplay).toHaveBeenCalledWith(
                widget._rulers[0].cells[0],
                1,
                4
            );
        });

        test("splits a tied cell back into the cells it came from", () => {
            const widget = makeWidget(
                [2],
                [
                    [
                        [0, 4],
                        [1, 4]
                    ]
                ],
                [["tie", 0]]
            );

            undo(widget);

            expect(widget.Rulers[0][0]).toEqual([4, 4]);
            expect(widget._rulers[0].cells).toHaveLength(2);
            expect(widget.Rulers[0][1]).toEqual([]);
        });

        test("toggles a rest back without adding it to the undo list", () => {
            const widget = makeWidget([4, 4], [1], [["rest", 0]]);
            widget.__toggleRestState.mockImplementation(() => widget.Rulers[0][1].push(1));

            undo(widget);

            expect(widget.__toggleRestState).toHaveBeenCalledWith(
                widget._rulers[0].cells[1],
                false
            );
            expect(widget.Rulers[0][1]).toEqual([]);
        });
    });

    describe("_dissectRuler tapping count-off", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            global.Singer = { defaultBPMFactor: 1000 };
            global._ = text => text;
        });

        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
            document.body.replaceChildren();
        });

        const makeTapWidget = (rulerIndex, drumId, blockList, singer) => {
            const table = document.createElement("table");
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.cellIndex = 0;
            document.body.append(table);

            const widget = Object.assign(Object.create(RhythmRuler.prototype), {
                activity: {
                    blocks: { blockList: blockList || {} },
                    logo: { synth: { trigger: jest.fn() } },
                    turtles: {
                        ithTurtle: () => ({
                            singer: singer !== undefined ? singer : { beatsPerMeasure: 4 }
                        })
                    }
                },
                Drums: [drumId],
                Rulers: [[[2], []]],
                _rulers: [row],
                _rulerSelected: rulerIndex,
                _playing: false,
                _tapMode: true,
                _tapCell: null,
                _tapTimes: [],
                _bpmFactor: 1000,
                _setWidgetTimeout: (fn, delay) => setTimeout(fn, delay),
                saveDissectHistory: jest.fn(),
                __startTapping: jest.fn()
            });

            return { widget, cell };
        };

        test("plays count-off and falls back to snare drum when drum socket is empty", () => {
            // setdrum block at index 10 with connections[1] === null (empty drum socket)
            const blockList = {
                10: { name: "setdrum", connections: [null, null] }
            };
            const { widget, cell } = makeTapWidget(0, 10, blockList);

            expect(() => {
                RhythmRulerEditing.prototype._dissectRuler.call(widget, { target: cell }, 0);
            }).not.toThrow();

            jest.advanceTimersByTime(500);
            expect(widget.activity.logo.synth.trigger).toHaveBeenCalledTimes(4);
            expect(widget.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                expect.any(Number),
                "snare drum",
                null,
                null
            );
        });

        test("plays count-off using configured drum when drum block has valid argument", () => {
            const blockList = {
                10: { name: "setdrum", connections: [null, 11] },
                11: { name: "drumname", value: "bass drum" }
            };
            const { widget, cell } = makeTapWidget(0, 10, blockList);

            RhythmRulerEditing.prototype._dissectRuler.call(widget, { target: cell }, 0);
            jest.advanceTimersByTime(500);

            expect(widget.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                expect.any(Number),
                "bass drum",
                null,
                null
            );
        });

        test("safely defaults beatsPerMeasure to 4 if turtle has no singer", () => {
            const { widget, cell } = makeTapWidget(0, null, {}, null);

            expect(() => {
                RhythmRulerEditing.prototype._dissectRuler.call(widget, { target: cell }, 0);
            }).not.toThrow();

            jest.advanceTimersByTime(500);
            expect(widget.activity.logo.synth.trigger).toHaveBeenCalledTimes(4);
        });
    });

    describe("__dissectByNumber subdivision validation", () => {
        const makeDissectWidget = () => {
            const table = document.createElement("table");
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.cellIndex = 0;
            document.body.append(table);

            const widget = Object.assign(Object.create(RhythmRuler.prototype), {
                activity: {
                    errorMsg: jest.fn(),
                    hideMsgs: jest.fn()
                },
                Rulers: [[[4], []]],
                _rulers: [row],
                _rulerSelected: 0,
                _undoList: [],
                _noteWidth: jest.fn(() => 100),
                _calculateZebraStripes: jest.fn(),
                _refreshCircularView: jest.fn(),
                __addCellEventHandlers: jest.fn()
            });

            return { widget, cell, row };
        };

        afterEach(() => {
            document.body.replaceChildren();
        });

        test.each([0, 1, 2.5, -1, -5, NaN, Infinity, -Infinity])(
            "rejects invalid subdivision %s without mutating the ruler",
            subdivision => {
                const { widget, cell, row } = makeDissectWidget();
                const initialCellCount = row.cells.length;
                const initialNotes = [...widget.Rulers[0][0]];

                RhythmRulerEditing.prototype.__dissectByNumber.call(
                    widget,
                    cell,
                    subdivision,
                    true
                );

                expect(row.cells).toHaveLength(initialCellCount);
                expect(widget.Rulers[0][0]).toEqual(initialNotes);
                expect(widget._undoList).toHaveLength(0);
                expect(widget.Rulers[0][1]).toHaveLength(0);
            }
        );

        test("splits cell and updates noteValues when subdivision is valid (>= 2)", () => {
            const { widget, cell, row } = makeDissectWidget();

            RhythmRulerEditing.prototype.__dissectByNumber.call(widget, cell, 2, true);

            expect(row.cells).toHaveLength(2);
            expect(widget.Rulers[0][0]).toEqual([8, 8]);
            expect(widget._undoList).toEqual([["dissect", 0]]);
            expect(widget.Rulers[0][1]).toEqual([[0, 2]]);
        });

        test("rejects dissecting a rest cell past the 256 subdivision limit", () => {
            const { widget, cell, row } = makeDissectWidget();
            widget.Rulers[0][0] = [-4];

            RhythmRulerEditing.prototype.__dissectByNumber.call(widget, cell, 128, true);

            expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                "Maximum value of 256 has been exceeded."
            );
            expect(row.cells).toHaveLength(1);
            expect(widget.Rulers[0][0]).toEqual([-4]);
            expect(widget._undoList).toHaveLength(0);
            expect(widget.Rulers[0][1]).toHaveLength(0);
        });

        test.each([
            [2, -8],
            [64, -256]
        ])("splits a rest cell by %i into rests of value %i", (subdivision, noteValue) => {
            const { widget, cell, row } = makeDissectWidget();
            widget.Rulers[0][0] = [-4];

            RhythmRulerEditing.prototype.__dissectByNumber.call(widget, cell, subdivision, true);

            expect(widget.activity.errorMsg).not.toHaveBeenCalled();
            expect(row.cells).toHaveLength(subdivision);
            expect(widget.Rulers[0][0]).toEqual(Array(subdivision).fill(noteValue));
            expect(widget._undoList).toEqual([["dissect", 0]]);
            expect(widget.Rulers[0][1]).toEqual([[0, subdivision]]);
        });

        test("preserves legacy rest splits over 256 during history replay", () => {
            const { widget, cell, row } = makeDissectWidget();
            widget.Rulers[0][0] = [-4];

            RhythmRulerEditing.prototype.__dissectByNumber.call(widget, cell, 128, false);

            expect(widget.activity.errorMsg).not.toHaveBeenCalled();
            expect(row.cells).toHaveLength(128);
            expect(widget.Rulers[0][0]).toHaveLength(128);
            expect(widget.Rulers[0][0][0]).toBe(-512);
            expect(widget.Rulers[0][1]).toEqual([[0, 128]]);
        });

        test("still rejects positive cell splits over 256 during history replay", () => {
            const { widget, cell, row } = makeDissectWidget();
            widget.Rulers[0][0] = [4];

            RhythmRulerEditing.prototype.__dissectByNumber.call(widget, cell, 100, false);

            expect(widget.activity.errorMsg).toHaveBeenCalledWith(
                "Maximum value of 256 has been exceeded."
            );
            expect(row.cells).toHaveLength(1);
            expect(widget.Rulers[0][0]).toEqual([4]);
            expect(widget.Rulers[0][1]).toHaveLength(0);
        });
    });

    describe("__endTapping", () => {
        const utilsLogic = require("../../utils/utils-logic.js");

        function makeTapWidget(
            noteValue,
            tapTimes,
            endTime = 1000,
            bpmFactor = 4000,
            dissectNumber = 2
        ) {
            const table = document.createElement("table");
            const row = table.insertRow();
            row.setAttribute("data-row", "0");
            const cell = row.insertCell();
            const widget = {
                Rulers: [[[noteValue], []]],
                _tapTimes: tapTimes.slice(0, -1),
                _tapCell: cell,
                _tapEndTime: endTime,
                _bpmFactor: bpmFactor,
                _tapButton: {},
                _tapMode: true,
                _progressBar: null,
                _getDissectNumber: () => dissectNumber,
                __divideFromList: jest.fn(),
                _setButtonIcon: jest.fn()
            };
            const lastTime = tapTimes[tapTimes.length - 1];
            return { widget, cell, lastTime };
        }

        beforeEach(() => {
            global._ = text => text;
            global.last = utilsLogic.last;
            global.nearestBeat = utilsLogic.nearestBeat;
            global.rationalToFraction = utilsLogic.rationalToFraction;
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        test.each([
            [
                "two eighth-note taps fill a quarter-note cell without Infinity",
                4,
                [0, 400, 800, 1000],
                2,
                [8, 8],
                0.25
            ],
            [
                "six rapid taps on a quarter-note cell never emit negative rests",
                4,
                [0, 160, 320, 480, 640, 800, 1000],
                2,
                [16, 16, 16, 16],
                0.25
            ],
            [
                "very fast taps rounding to 0 stay at 1/minimumBeat without inflating duration",
                4,
                [0, 80, 160, 240, 1000],
                2,
                [16, 16, 16, 16],
                0.25
            ],
            [
                "whole-note cell tapping keeps total duration equal to 1",
                1,
                [0, 1000, 2000, 3000, 4000],
                2,
                [4, 4, 4, 4],
                1
            ],
            [
                "non-power-of-two 27-beat subdivision ignores floating-point residue",
                1,
                Array.from({ length: 29 }, (_, i) => i * 50),
                3,
                Array(27).fill(27),
                1
            ],
            [
                "non-power-of-two 14-beat subdivision ignores floating-point residue",
                1,
                Array.from({ length: 16 }, (_, i) => i * 50),
                7,
                Array(14).fill(14),
                1
            ],
            [
                "tied two-whole-note cell with 7-dissection ignores floating-point residue",
                0.5,
                Array.from({ length: 9 }, (_, i) => i * 1140),
                7,
                Array(7).fill(3.5),
                2
            ]
        ])("%s", (_, noteValue, tapTimes, dissectNumber, expectedValues, expectedDuration) => {
            const endTime = tapTimes[tapTimes.length - 1];
            const { widget, cell, lastTime } = makeTapWidget(
                noteValue,
                tapTimes,
                endTime,
                4000,
                dissectNumber
            );
            jest.spyOn(Date.prototype, "getTime").mockReturnValue(lastTime);

            RhythmRulerEditing.prototype.__endTapping.call(widget, { currentTarget: cell });

            expect(widget.__divideFromList).toHaveBeenCalledTimes(1);
            const [, values] = widget.__divideFromList.mock.calls[0];
            expect(values).toEqual(expectedValues);
            expect(values.every(v => Number.isFinite(v) && v > 0)).toBe(true);
            const total = values.reduce((acc, v) => acc + 1 / v, 0);
            expect(total).toBeCloseTo(expectedDuration, 10);
        });

        test("clamps the final tap timestamp to _tapEndTime when Date.getTime() exceeds it", () => {
            const { widget, cell } = makeTapWidget(4, [0, 400, 1500], 1000, 4000, 2);
            widget._rulerSelected = 0;
            let capturedTapTimes;
            widget.__divideFromList.mockImplementation(() => {
                capturedTapTimes = widget._tapTimes.slice();
            });
            jest.spyOn(Date.prototype, "getTime").mockReturnValue(1500);

            RhythmRulerEditing.prototype.__endTapping.call(widget, { currentTarget: cell });

            expect(capturedTapTimes).toEqual([0, 400, 1000]);
            expect(widget.__divideFromList).toHaveBeenCalledWith(cell, [8, 8], true);
        });

        test("replaces the tapped cell and records undo history via real __divideFromList", () => {
            global.platformColor = { selectorBackground: "#aaa" };
            global.calcNoteValueToDisplay =
                require("../../utils/musicutils-rhythm.js").calcNoteValueToDisplay;

            const table = document.createElement("table");
            const row = table.insertRow();
            row.setAttribute("data-row", "0");
            const cell = row.insertCell();

            const widget = {
                activity: { errorMsg: jest.fn() },
                _rulers: [row],
                _rulerSelected: 0,
                Rulers: [[[4], []]],
                _undoList: [],
                _tapTimes: [0, 400, 800],
                _tapCell: cell,
                _tapEndTime: 1000,
                _bpmFactor: 4000,
                _tapButton: {},
                _tapMode: true,
                _progressBar: null,
                _getDissectNumber: () => 2,
                _noteWidth: value => 200 / Math.abs(value),
                __addCellEventHandlers: jest.fn(),
                _calculateZebraStripes: jest.fn(),
                _refreshCircularView: jest.fn(),
                saveDissectHistory: jest.fn(),
                _setButtonIcon: jest.fn(),
                __divideFromList: RhythmRulerEditing.prototype.__divideFromList
            };
            jest.spyOn(Date.prototype, "getTime").mockReturnValue(1000);

            RhythmRulerEditing.prototype.__endTapping.call(widget, { currentTarget: cell });

            expect(row.cells).toHaveLength(2);
            expect(widget.Rulers[0][0]).toEqual([8, 8]);
            expect(row.cells[0].style.width).toBe("25px");
            expect(row.cells[1].style.width).toBe("25px");
            expect(widget._undoList).toEqual([["tap", "0"]]);
            expect(widget.Rulers[0][1]).toEqual([[0, [8, 8]]]);
        });
    });
});
