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

const RhythmRulerLayout = global.RhythmRulerLayout;
const METHODS = [
    "_createWidgetWindow",
    "_buildRulerTable",
    "_createSharedCycleLabel",
    "_updateSharedCycleLabel",
    "_noteWidth",
    "__setNoteValueDisplay",
    "_scale",
    "_showDissectNumberPieMenu",
    "_calculateZebraStripes",
    "_positionWheel"
];

describe("RhythmRulerLayout", () => {
    test("holds the Rhythm Maker layout methods", () => {
        const names = Object.getOwnPropertyNames(RhythmRulerLayout.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on RhythmRuler.prototype", () => {
        expect(RhythmRuler.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(RhythmRuler.prototype[name]).toBe(RhythmRulerLayout.prototype[name]);
            // Like a method declared in the class: not enumerable.
            expect(Object.getOwnPropertyDescriptor(RhythmRuler.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    describe("sharedCycle", () => {
        beforeEach(() => {
            global.MathUtility = require("../../utils/mathutils.js");
            global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
        });

        const rulers = values => values.map(row => [row, []]);

        test.each([
            [
                "three against four",
                [
                    [4, 4, 4],
                    [4, 4, 4, 4]
                ],
                3,
                1
            ],
            [
                "two against three",
                [
                    [4, 4],
                    [4, 4, 4]
                ],
                3,
                2
            ],
            [
                "eighths against quarters",
                [
                    [8, 8, 8],
                    [4, 4]
                ],
                3,
                2
            ],
            [
                "a quarter rest",
                [
                    [4, -4, 4],
                    [4, 4, 4, 4]
                ],
                3,
                1
            ],
            [
                "three rulers",
                [
                    [4, 4],
                    [4, 4, 4],
                    [4, 4, 4, 4]
                ],
                3,
                1
            ],
            [
                "mixed values in one ruler",
                [
                    [8, 8, 4],
                    [4, 4, 4]
                ],
                3,
                2
            ],
            [
                "eight subdivisions of one quarter",
                [
                    [32, 32, 32, 32, 32, 32, 32, 32, 4],
                    [4, 4, 4]
                ],
                3,
                2
            ],
            ["a tie of an eighth and a quarter", [[1 / (1 / 8 + 1 / 4)], [4, 4]], 3, 2],
            ["a short tie", [[1 / (1 / 80 + 1 / 82)], [4]], 81, 4],
            [
                "a tap leaving three sixteenths",
                [
                    [16, 16 / 3, 4],
                    [4, 4, 4]
                ],
                3,
                2
            ]
        ])("finds the first alignment for %s", (_name, values, numerator, denominator) => {
            expect(RhythmRulerLayout.sharedCycle(rulers(values))).toEqual({
                numerator,
                denominator,
                different: true
            });
        });

        test("preserves the shared cycle when tying cells with a close convergent", () => {
            const untied = [[2, 51, 61], [4]];
            const tiedValue = 1 / (1 / 2 + 1 / 61 + 1 / 51);
            const cycle = { numerator: 3335, denominator: 2, different: true };

            expect(RhythmRulerLayout.sharedCycle(rulers(untied))).toEqual(cycle);
            expect(RhythmRulerLayout.sharedCycle(rulers([[tiedValue], [4]]))).toEqual(cycle);
            expect(RhythmRulerLayout.sharedCycle(rulers([[tiedValue + 1e-10], [4]]))).toBeNull();
        });

        test("identifies equal durations even when their subdivisions differ", () => {
            expect(RhythmRulerLayout.sharedCycle(rulers([[2], [4, 4], [8, 8, 8, 8]]))).toEqual({
                numerator: 1,
                denominator: 2,
                different: false
            });
        });

        test.each([
            ["no rulers", []],
            ["a single ruler", [[4]]],
            ["an empty ruler", [[4], [4, 4], []]],
            ["an incomplete ruler", [[4], undefined]],
            ["a zero note value", [[4], [0]]],
            ["an infinite note value", [[4], [Infinity]]],
            ["a nonnumeric note value", [[4], ["4"]]],
            ["a merely nearby fraction", [[4], [4.00000001]]],
            ["an unsafe note value", [[4], [Number.MAX_SAFE_INTEGER + 1]]],
            ["an unsafe sum denominator", [[4], [100000007, 100000009]]],
            [
                "an unsafe shared numerator",
                [
                    [1, 999999999],
                    [1, 1000000006]
                ]
            ]
        ])("omits %s", (_name, values) => {
            expect(RhythmRulerLayout.sharedCycle(rulers(values))).toBeNull();
        });

        test("uses explicit units and hides a stale label when cycles become equal", () => {
            global._ = text => text;
            const widget = Object.assign(new RhythmRuler(), {
                _circularView: true,
                _circularCanvas: document.createElement("canvas"),
                _drawCircularView: jest.fn(),
                _sharedCycleLabel: document.createElement("p"),
                Rulers: rulers([[3], [6]])
            });

            widget._refreshCircularView();
            expect(widget._sharedCycleLabel.textContent).toBe(
                "Rhythms realign every 1/3 of a whole note"
            );
            expect(widget._sharedCycleLabel.hidden).toBe(false);

            widget.Rulers = rulers([[4], [8]]);
            widget._refreshCircularView();
            expect(widget._sharedCycleLabel.textContent).toBe("Rhythms realign every quarter note");

            widget.Rulers = rulers([
                [4, 4, 4],
                [4, 4, 4, 4]
            ]);
            widget._refreshCircularView();
            expect(widget._sharedCycleLabel.textContent).toBe(
                "Rhythms realign every 12 quarter notes"
            );

            widget.Rulers = rulers([
                [1 / 1000],
                [1 / 1001],
                [1 / 1003],
                [1 / 1007],
                [1 / 1009],
                [1 / 3]
            ]);
            widget._refreshCircularView();
            expect(widget._sharedCycleLabel.textContent).toBe(
                "Rhythms realign every 3060390900567000 whole notes"
            );

            widget.Rulers = rulers([[4], [8, 8]]);
            widget._refreshCircularView();
            expect(widget._sharedCycleLabel.textContent).toBe("");
            expect(widget._sharedCycleLabel.hidden).toBe(true);
            expect(widget._drawCircularView).toHaveBeenCalledTimes(5);
        });

        test("creates and updates the shared cycle label during init", () => {
            global._ = text => text;
            expect(RhythmRuler.installModules()).toBe(true);
            const body = document.createElement("div");
            const existing = document.createElement("table");
            body.appendChild(existing);
            const widgetWindow = { getWidgetBody: () => body };
            const activity = { textMsg: jest.fn() };
            const widget = Object.assign(Object.create(RhythmRuler.prototype), {
                widgetWindow,
                Rulers: rulers([
                    [4, 4, 4],
                    [4, 4, 4, 4]
                ]),
                _resetPlaybackState: jest.fn(),
                _createWidgetWindow: jest.fn(() => widgetWindow),
                _buildRulerTable: jest.fn(),
                _restoreDissectHistory: jest.fn()
            });

            widget.init(activity);

            expect(widget._sharedCycleLabel).toBe(body.firstChild);
            expect(widget._sharedCycleLabel.tagName).toBe("P");
            expect(widget._sharedCycleLabel.className).toBe("rhythm-ruler-shared-cycle");
            expect(widget._sharedCycleLabel.style.margin).toBe("4px 8px");
            expect(widget._sharedCycleLabel.style.overflowWrap).toBe("anywhere");
            expect(widget._sharedCycleLabel.hidden).toBe(false);
            expect(widget._sharedCycleLabel.textContent).toBe(
                "Rhythms realign every 12 quarter notes"
            );
            expect(activity.textMsg).toHaveBeenCalledWith("Click on the ruler to divide it.", 3000);
        });
    });

    describe("_noteWidth", () => {
        beforeEach(() => {
            global.EIGHTHNOTEWIDTH = 24;
        });

        test("uses a scale of 3 in a normal window", () => {
            const widget = { widgetWindow: { isMaximized: () => false } };
            expect(RhythmRulerLayout.prototype._noteWidth.call(widget, 4)).toBe(144);
            expect(RhythmRulerLayout.prototype._noteWidth.call(widget, -8)).toBe(72);
        });

        test("uses the fullscreen scale factor when maximized", () => {
            const widget = {
                widgetWindow: { isMaximized: () => true },
                _fullscreenScaleFactor: 5
            };
            expect(RhythmRulerLayout.prototype._noteWidth.call(widget, 4)).toBe(240);
        });
    });

    describe("_calculateZebraStripes", () => {
        beforeEach(() => {
            global.platformColor = { selectorBackground: "#aaa", selectorSelected: "#bbb" };
        });

        const stripe = rulerSelected => {
            const cells = [0, 1, 2].map(() => ({ style: {} }));
            const widget = { _rulers: [{ cells }], _rulerSelected: rulerSelected };
            RhythmRulerLayout.prototype._calculateZebraStripes.call(widget, 0);
            return cells.map(cell => cell.style.backgroundColor);
        };

        test("alternates the cell colours", () => {
            expect(stripe(0)).toEqual(["#aaa", "#bbb", "#aaa"]);
        });

        test("swaps the colours for an odd selected ruler", () => {
            expect(stripe(1)).toEqual(["#bbb", "#aaa", "#bbb"]);
        });
    });
});
