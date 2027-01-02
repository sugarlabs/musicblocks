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

const RhythmRulerSave = global.RhythmRulerSave;
const METHODS = [
    "_save",
    "_saveTuplets",
    "_saveTupletsMerged",
    "_saveMachine",
    "_saveDrumMachine",
    "_saveVoiceMachine",
    "_mergeRulers"
];

describe("RhythmRulerSave", () => {
    test("holds exactly the methods moved out of RhythmRuler", () => {
        const names = Object.getOwnPropertyNames(RhythmRulerSave.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on RhythmRuler.prototype", () => {
        expect(RhythmRuler.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(RhythmRuler.prototype[name]).toBe(RhythmRulerSave.prototype[name]);
            // Like a method declared in the class: not enumerable.
            expect(Object.getOwnPropertyDescriptor(RhythmRuler.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    describe("_mergeRulers", () => {
        test.each([
            ["a leading rest", [[-4, 4, 4, 4]]],
            ["a middle rest", [[4, -4, 4, 4]]],
            ["a trailing rest", [[4, 4, 4, -4]]],
            ["only rests", [[-4, -4, -4, -4]]],
            [
                "overlapping notes and rests",
                [
                    [-2, 2],
                    [4, -4, 4, 4]
                ]
            ],
            ["notes without rests", [[4, 4, 4, 4]]]
        ])("preserves beat boundaries with %s", (_description, rulers) => {
            const widget = { Rulers: rulers.map(values => [values, []]) };

            const merged = RhythmRulerSave.prototype._mergeRulers.call(widget);

            expect(merged).toEqual([4, 4, 4, 4]);
            expect(merged.reduce((duration, value) => duration + 1 / value, 0)).toBe(1);
        });

        // As floats, these cells add up to 0.9999999999999999 and similar.
        test.each([
            ["thirds", [[3, 3, 3]], [3, 3, 3]],
            ["sixths against a whole note", [Array(6).fill(6), [1]], Array(6).fill(6)],
            ["fifths against tenths", [Array(5).fill(5), Array(10).fill(10)], Array(10).fill(10)],
            [
                "three against two",
                [
                    [2, 2],
                    [3, 3, 3]
                ],
                [3, 6, 6, 3]
            ],
            [
                "a tied cell",
                [
                    [4 / 3, 4],
                    [4, 4, 4, 4]
                ],
                [4, 4, 4, 4]
            ]
        ])("adds up %s exactly", (_description, rulers, expected) => {
            const widget = { Rulers: rulers.map(values => [values, []]) };

            expect(RhythmRulerSave.prototype._mergeRulers.call(widget)).toEqual(expected);
        });
    });

    describe("_saveTupletsMerged", () => {
        beforeEach(() => {
            global._ = text => text;
            global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
        });

        test("records the load token returned by loadNewBlocks for undo", () => {
            const loadNewBlocks = jest.fn(() => 17);
            const recordLoadUndo = jest.fn();
            const widget = {
                activity: {
                    palettes: { dict: {} },
                    refreshCanvas: jest.fn(),
                    blocks: { loadNewBlocks, recordLoadUndo },
                    textMsg: jest.fn()
                }
            };

            RhythmRulerSave.prototype._saveTupletsMerged.call(widget, [4, 4]);

            expect(recordLoadUndo).toHaveBeenCalledWith(17);
        });

        test("merges repeated note values into one rhythm block without global activity", () => {
            const loadNewBlocks = jest.fn();
            const textMsg = jest.fn();
            const widget = {
                activity: {
                    palettes: { dict: { rhythm: { hideMenu: jest.fn() } } },
                    refreshCanvas: jest.fn(),
                    blocks: { loadNewBlocks },
                    textMsg
                }
            };

            RhythmRulerSave.prototype._saveTupletsMerged.call(widget, [4, 4, 8]);

            const stack = loadNewBlocks.mock.calls[0][0];
            const rhythms = stack.filter(block => block[1] === "rhythm2");
            expect(rhythms).toHaveLength(2);
            // Two quarter notes in the first rhythm block, one eighth note in the second.
            expect(stack[rhythms[0][0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stack[rhythms[0][0] + 4][1]).toEqual(["number", { value: 4 }]);
            expect(stack[rhythms[1][0] + 1][1]).toEqual(["number", { value: 1 }]);
            expect(stack[rhythms[1][0] + 4][1]).toEqual(["number", { value: 8 }]);
            expect(widget.activity.textMsg).toHaveBeenCalledWith(
                "New action block generated.",
                3000
            );
            expect(global.activity).toBeUndefined();
        });

        test("exports the full duration of a ruler containing a rest", () => {
            const loadNewBlocks = jest.fn();
            const widget = {
                activity: {
                    palettes: { dict: {} },
                    refreshCanvas: jest.fn(),
                    blocks: { loadNewBlocks },
                    textMsg: jest.fn()
                },
                Rulers: [[[4, -4, 4, 4], []]]
            };

            const merged = RhythmRulerSave.prototype._mergeRulers.call(widget);
            RhythmRulerSave.prototype._saveTupletsMerged.call(widget, merged);

            const stack = loadNewBlocks.mock.calls[0][0];
            const rhythms = stack.filter(block => block[1] === "rhythm2");
            const duration = rhythms.reduce((total, block) => {
                const count = stack[block[4][1]][1][1].value;
                const fraction = stack[block[4][2]][4];
                const numerator = stack[fraction[1]][1][1].value;
                const denominator = stack[fraction[2]][1][1].value;
                return total + (count * numerator) / denominator;
            }, 0);
            expect(duration).toBe(1);
            expect(rhythms).toHaveLength(1);
        });

        test("saves a ruler split into six, next to a whole note, as one rhythm block", () => {
            const loadNewBlocks = jest.fn();
            const widget = {
                activity: {
                    palettes: { dict: {} },
                    refreshCanvas: jest.fn(),
                    blocks: { loadNewBlocks },
                    textMsg: jest.fn()
                },
                Rulers: [
                    [Array(6).fill(6), []],
                    [[1], []]
                ]
            };

            const merged = RhythmRulerSave.prototype._mergeRulers.call(widget);
            RhythmRulerSave.prototype._saveTupletsMerged.call(widget, merged);

            const stack = loadNewBlocks.mock.calls[0][0];
            const rhythms = stack.filter(block => block[1] === "rhythm2");
            expect(rhythms).toHaveLength(1);
            expect(stack[rhythms[0][0] + 1][1]).toEqual(["number", { value: 6 }]);
            expect(stack[rhythms[0][0] + 4][1]).toEqual(["number", { value: 6 }]);
        });

        describe("with a tied cell", () => {
            // The note value __tie() stores for two tied cells.
            const tied = (a, b) => 1 / (1 / a + 1 / b);

            // Each rhythm block Save rhythms makes, as "count x numerator/denominator".
            const saveRhythms = rulers => {
                const loadNewBlocks = jest.fn();
                const widget = {
                    activity: {
                        palettes: { dict: {} },
                        refreshCanvas: jest.fn(),
                        blocks: { loadNewBlocks },
                        textMsg: jest.fn()
                    },
                    Rulers: rulers.map(values => [values, []])
                };
                const merged = RhythmRulerSave.prototype._mergeRulers.call(widget);
                RhythmRulerSave.prototype._saveTupletsMerged.call(widget, merged);
                const stack = loadNewBlocks.mock.calls[0][0];
                return stack
                    .filter(block => block[1] === "rhythm2")
                    .map(block => {
                        const value = offset => stack[block[0] + offset][1][1].value;
                        return `${value(1)} x ${value(3)}/${value(4)}`;
                    });
            };

            // A whole note split in half, the halves into 40 and 41 (or 49) cells, and
            // the two cells at the middle tied.
            test.each([
                [82, 40, "81/3280"],
                [98, 48, "89/3920"]
            ])("saves 1/80 tied to 1/%i exactly", (other, count, tie) => {
                const ruler = [...Array(39).fill(80), tied(80, other), ...Array(count).fill(other)];

                expect(saveRhythms([ruler, [1]])).toEqual([
                    "39 x 1/80",
                    `1 x ${tie}`,
                    `${count} x 1/${other}`
                ]);
            });

            test("adds no 1/20000 note next to a ruler of 49 cells", () => {
                const ruler = [...Array(39).fill(80), tied(80, 98), ...Array(48).fill(98)];

                expect(
                    saveRhythms([ruler, Array(49).fill(49)]).some(r => r.endsWith("/20000"))
                ).toBe(false);
            });
        });
    });

    describe("_saveMachine", () => {
        beforeEach(() => {
            global.DRUMNAMES = [
                ["kick", "kick drum"],
                ["clang", "clang"]
            ];
            global.EFFECTSNAMES = ["clang"];
            global.VOICENAMES = [["guitar", "guitar"]];
        });

        const dispatch = name => {
            const widget = {
                _getDrumName: () => name,
                _saveDrumMachine: jest.fn(),
                _saveVoiceMachine: jest.fn()
            };
            RhythmRulerSave.prototype._saveMachine.call(widget, 2);
            return widget;
        };

        test("saves a drum machine for a drum", () => {
            expect(dispatch("kick drum")._saveDrumMachine).toHaveBeenCalledWith(
                2,
                "kick drum",
                false
            );
        });

        test("saves an effects drum machine for an effect", () => {
            expect(dispatch("clang")._saveDrumMachine).toHaveBeenCalledWith(2, "clang", true);
        });

        test("saves a voice machine for a voice", () => {
            const widget = dispatch("guitar");
            expect(widget._saveVoiceMachine).toHaveBeenCalledWith(2, "guitar");
            expect(widget._saveDrumMachine).not.toHaveBeenCalled();
        });

        test("does nothing for an unknown name", () => {
            const widget = dispatch("theremin");
            expect(widget._saveDrumMachine).not.toHaveBeenCalled();
            expect(widget._saveVoiceMachine).not.toHaveBeenCalled();
        });
    });

    describe("drum and voice machines", () => {
        let loadNewBlocks;

        beforeEach(() => {
            jest.useFakeTimers();
            global._ = text => text;
            global.rationalToFraction = require("../../utils/utils-logic.js").rationalToFraction;
            loadNewBlocks = jest.fn();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        // One ruler per entry in noteValues; a negative value is a rest.
        const makeWidget = (noteValues, drumName = "kick drum") => {
            const textMsg = jest.fn();
            return {
                activity: {
                    palettes: { dict: { rhythm: { hideMenu: jest.fn() } } },
                    refreshCanvas: jest.fn(),
                    blocks: { loadNewBlocks },
                    textMsg
                },
                _rulers: noteValues.map(values => ({ cells: values.map(() => ({})) })),
                Rulers: noteValues.map(values => [values, []]),
                Drums: noteValues.map((_values, i) => 10 + i),
                _getDrumName: () => drumName,
                _saveMachine: jest.fn()
            };
        };

        const names = stack =>
            stack.map(block => (Array.isArray(block[1]) ? block[1][0] : block[1]));
        const valueOf = (stack, name) => stack.find(block => block[1][0] === name)[1][1].value;

        test("a drum machine plays notes, rests and repeated notes without global activity", () => {
            const widget = makeWidget([[4, 4, -8, 2]]);

            RhythmRulerSave.prototype._saveDrumMachine.call(widget, 0, "kick drum", false);
            expect(loadNewBlocks).not.toHaveBeenCalled();
            jest.advanceTimersByTime(500);

            const stack = loadNewBlocks.mock.calls[0][0];
            expect(stack[1][1]).toEqual(["text", { value: "kick action" }]);
            // The two quarter notes become one note inside a repeat 2.
            const repeat = stack.find(block => block[1] === "repeat");
            expect(stack[repeat[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(names(stack).filter(name => name === "rest2")).toHaveLength(1);
            expect(names(stack).filter(name => name === "playdrum")).toHaveLength(2);
            expect(valueOf(stack, "drumname")).toBe("kick drum");
            expect(names(stack)).not.toContain("effectsname");
            expect(widget.activity.textMsg).toHaveBeenCalledWith(
                "New action block generated.",
                3000
            );
            expect(global.activity).toBeUndefined();
            // Only one ruler, so it doesn't go on to save another.
            expect(widget._saveMachine).not.toHaveBeenCalled();
        });

        test("a drum machine decomposes fractional repeated note values using rationalToFraction", () => {
            const widget = makeWidget([[6, 6]]);

            RhythmRulerSave.prototype._saveDrumMachine.call(widget, 0, "kick drum", false);
            jest.advanceTimersByTime(500);

            const stack = loadNewBlocks.mock.calls[0][0];
            const repeat = stack.find(block => block[1] === "repeat");
            expect(repeat).toBeDefined();
            expect(stack[repeat[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stack[repeat[0] + 4][1]).toEqual(["number", { value: 1 }]);
            expect(stack[repeat[0] + 5][1]).toEqual(["number", { value: 6 }]);
        });

        test("a drum machine decomposes non-integer repeated notes and rests using rationalToFraction", () => {
            const widgetNotes = makeWidget([[8 / 3, 8 / 3]]);
            RhythmRulerSave.prototype._saveDrumMachine.call(widgetNotes, 0, "kick drum", false);
            jest.advanceTimersByTime(500);

            const stackNotes = loadNewBlocks.mock.calls[0][0];
            const repeatNotes = stackNotes.find(block => block[1] === "repeat");
            expect(repeatNotes).toBeDefined();
            expect(stackNotes[repeatNotes[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stackNotes[repeatNotes[0] + 4][1]).toEqual(["number", { value: 3 }]);
            expect(stackNotes[repeatNotes[0] + 5][1]).toEqual(["number", { value: 8 }]);
            expect(names(stackNotes)).toContain("playdrum");

            loadNewBlocks.mockClear();

            const widgetRests = makeWidget([[-8 / 3, -8 / 3]]);
            RhythmRulerSave.prototype._saveDrumMachine.call(widgetRests, 0, "kick drum", false);
            jest.advanceTimersByTime(500);

            const stackRests = loadNewBlocks.mock.calls[0][0];
            const repeatRests = stackRests.find(block => block[1] === "repeat");
            expect(repeatRests).toBeDefined();
            expect(stackRests[repeatRests[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stackRests[repeatRests[0] + 4][1]).toEqual(["number", { value: 3 }]);
            expect(stackRests[repeatRests[0] + 5][1]).toEqual(["number", { value: 8 }]);
            expect(names(stackRests)).toContain("rest2");
        });

        test("an effects machine uses the effect name and saves the next ruler", () => {
            const widget = makeWidget([[4], [8]], "clang");

            RhythmRulerSave.prototype._saveDrumMachine.call(widget, 0, "clang", true);
            jest.advanceTimersByTime(500);

            const stack = loadNewBlocks.mock.calls[0][0];
            expect(valueOf(stack, "effectsname")).toBe("clang");
            expect(names(stack)).not.toContain("drumname");
            expect(widget.activity.textMsg).toHaveBeenCalledWith(
                "New action block generated.",
                3000
            );
            expect(widget._saveMachine).toHaveBeenCalledWith(1);
        });

        test("a voice machine sets the timbre and handles repeated notes and rests", () => {
            const widget = makeWidget([[2, -4, 4, 4]], "guitar");

            RhythmRulerSave.prototype._saveVoiceMachine.call(widget, 0, "guitar");
            jest.advanceTimersByTime(500);

            const stack = loadNewBlocks.mock.calls[0][0];
            expect(stack[2][1]).toBe("settimbre");
            expect(stack[3][1]).toEqual(["voicename", { value: "guitar" }]);
            expect(names(stack).filter(name => name === "rest2")).toHaveLength(1);
            const repeat = stack.find(block => block[1] === "repeat");
            expect(stack[repeat[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stack[repeat[0] + 4][1]).toEqual(["number", { value: 1 }]);
            expect(stack[repeat[0] + 5][1]).toEqual(["number", { value: 4 }]);
            expect(widget.activity.textMsg).toHaveBeenCalledWith(
                "New action block generated.",
                3000
            );
            expect(global.activity).toBeUndefined();
            expect(widget._saveMachine).not.toHaveBeenCalled();
        });

        test("a voice machine decomposes non-integer repeated notes and rests using rationalToFraction", () => {
            const widgetNotes = makeWidget([[8 / 3, 8 / 3]], "guitar");
            RhythmRulerSave.prototype._saveVoiceMachine.call(widgetNotes, 0, "guitar");
            jest.advanceTimersByTime(500);

            const stackNotes = loadNewBlocks.mock.calls[0][0];
            const repeatNotes = stackNotes.find(block => block[1] === "repeat");
            expect(repeatNotes).toBeDefined();
            expect(stackNotes[repeatNotes[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stackNotes[repeatNotes[0] + 4][1]).toEqual(["number", { value: 3 }]);
            expect(stackNotes[repeatNotes[0] + 5][1]).toEqual(["number", { value: 8 }]);
            expect(names(stackNotes)).toContain("pitch");

            loadNewBlocks.mockClear();

            const widgetRests = makeWidget([[-8 / 3, -8 / 3]], "guitar");
            RhythmRulerSave.prototype._saveVoiceMachine.call(widgetRests, 0, "guitar");
            jest.advanceTimersByTime(500);

            const stackRests = loadNewBlocks.mock.calls[0][0];
            const repeatRests = stackRests.find(block => block[1] === "repeat");
            expect(repeatRests).toBeDefined();
            expect(stackRests[repeatRests[0] + 1][1]).toEqual(["number", { value: 2 }]);
            expect(stackRests[repeatRests[0] + 4][1]).toEqual(["number", { value: 3 }]);
            expect(stackRests[repeatRests[0] + 5][1]).toEqual(["number", { value: 8 }]);
            expect(names(stackRests)).toContain("rest2");
        });

        test.each([
            {
                label: "repeated rests followed by a note",
                noteValues: [-4, -4, 4],
                continuations: ["newnote"]
            },
            {
                label: "repeated rests followed by repeated notes",
                noteValues: [-4, -4, 8, 8],
                continuations: ["repeat", null]
            },
            {
                label: "repeated rests between notes",
                noteValues: [8, -4, -4, 4],
                continuations: ["newnote"]
            },
            {
                label: "two groups of repeated rests followed by a note",
                noteValues: [-4, -4, -8, -8, 4],
                continuations: ["repeat", "newnote"]
            },
            {
                label: "terminal repeated rests after a note",
                noteValues: [4, -8, -8],
                continuations: [null]
            },
            {
                label: "a ruler containing only repeated rests",
                noteValues: [-4, -4],
                continuations: [null]
            },
            {
                label: "repeated notes followed by a rest",
                noteValues: [4, 4, -8],
                continuations: ["newnote"]
            }
        ])("a voice machine connects $label", ({ noteValues, continuations }) => {
            const widget = makeWidget([noteValues], "guitar");

            RhythmRulerSave.prototype._saveVoiceMachine.call(widget, 0, "guitar");
            jest.advanceTimersByTime(500);

            const stack = loadNewBlocks.mock.calls[0][0];
            const repeats = stack.filter(block => block[1] === "repeat");
            expect(repeats).toHaveLength(continuations.length);
            repeats.forEach((repeat, i) => {
                const next = repeat[4][3];
                if (continuations[i] === null) {
                    expect(next).toBeNull();
                } else {
                    expect(stack[next][1]).toBe(continuations[i]);
                    expect(stack[next][4][0]).toBe(repeat[0]);
                }
            });

            for (const block of stack) {
                const parent = block[4][0];
                if (parent !== null) {
                    expect(stack[parent][4].slice(1)).toContain(block[0]);
                }
                for (const child of block[4].slice(1)) {
                    if (child !== null) {
                        expect(stack[child][4][0]).toBe(block[0]);
                    }
                }
            }
        });
    });
});
