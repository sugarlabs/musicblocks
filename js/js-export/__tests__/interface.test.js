/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Justin Charles
 *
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

const JSInterface = require("../interface");
JSInterface._methodArgConstraints = {};

describe("JSInterface", () => {
    describe("isClampBlock", () => {
        it("should return true for a known clamp block", () => {
            expect(JSInterface.isClampBlock("newnote")).toBe(true);
        });

        it("should return false for an unknown block", () => {
            expect(JSInterface.isClampBlock("nonexistent")).toBe(false);
        });
    });

    describe("isSetter", () => {
        it("should return true for a valid setter block", () => {
            expect(JSInterface.isSetter("pickup")).toBe(true);
        });

        it("should return false for a block that is not a setter", () => {
            expect(JSInterface.isSetter("newnote")).toBe(false);
        });
    });

    describe("isGetter", () => {
        it("should return true for a valid getter block", () => {
            expect(JSInterface.isGetter("mynotevalue")).toBe(true);
        });

        it("should return true for heap getters", () => {
            expect(JSInterface.isGetter("heapLength")).toBe(true);
        });

        it("should return false for a block that is not a getter", () => {
            expect(JSInterface.isGetter("pickup")).toBe(false);
        });
    });

    describe("isMethod", () => {
        it("should return true for a valid method block", () => {
            expect(JSInterface.isMethod("newnote")).toBe(true);
        });

        it("should return true for heap methods", () => {
            expect(JSInterface.isMethod("emptyHeap")).toBe(true);
        });

        it("should return true for heap push method", () => {
            expect(JSInterface.isMethod("push")).toBe(true);
        });

        it("should return false for a block that is not a method", () => {
            expect(JSInterface.isMethod("pickup")).toBe(false);
        });
    });

    describe("methodReturns", () => {
        it("should return true for a method that has a return value", () => {
            expect(JSInterface.methodReturns("getDict")).toBe(true);
        });

        it("should return false for a method that does not have a return value", () => {
            expect(JSInterface.methodReturns("newnote")).toBe(false);
        });

        it("should return true for value blocks that call a mouse method", () => {
            for (const block of [
                "elapsednotes2",
                "number2pitch",
                "number2octave",
                "synthvolumefactor"
            ]) {
                expect(JSInterface.methodReturns(block)).toBe(true);
            }
        });

        it("should export those blocks as awaited mouse calls, not bare function calls", () => {
            global.JSInterface = JSInterface;
            const ASTUtils = require("../ASTutils");
            const astring = require("../../../lib/astring.min");
            const expected = {
                elapsednotes2: "await mouse.getNotesPlayed(4)",
                number2pitch: "await mouse.numToPitch(4)",
                number2octave: "await mouse.numToOctave(4)",
                synthvolumefactor: "await mouse.getSynthVolume(4)"
            };
            for (const [block, code] of Object.entries(expected)) {
                const [ast] = ASTUtils._getArgsAST([[block, [4]]]);
                expect(astring.generate(ast)).toBe(code);
            }
        });
    });

    describe("getSetterName", () => {
        it("should return the correct setter name when available", () => {
            expect(JSInterface.getSetterName("pickup")).toBe("PICKUP");
        });

        it("should return null when no setter exists for the given block", () => {
            expect(JSInterface.getSetterName("newnote")).toBeNull();
        });
    });

    describe("getGetterName", () => {
        it("should return the correct getter name when available", () => {
            expect(JSInterface.getGetterName("mynotevalue")).toBe("NOTEVALUE");
        });

        it("should return the correct heap getter name when available", () => {
            expect(JSInterface.getGetterName("heapLength")).toBe("HEAPLENGTH");
        });

        it("should return null when no getter exists for the given block", () => {
            expect(JSInterface.getGetterName("pickup")).toBeNull();
        });
    });

    describe("getMethodName", () => {
        it("should return the correct method name when available", () => {
            expect(JSInterface.getMethodName("newnote")).toBe("playNote");
        });

        it("should return the correct heap method name when available", () => {
            expect(JSInterface.getMethodName("emptyHeap")).toBe("emptyHeap");
        });

        it("should return the correct heap push method name when available", () => {
            expect(JSInterface.getMethodName("push")).toBe("push");
        });

        it("should return null when no method exists for the given block", () => {
            expect(JSInterface.getMethodName("pickup")).toBeNull();
        });
    });

    describe("rearrangeMethodArgs", () => {
        it("should rearrange the arguments for methods present in the lookup", () => {
            const args = [1, 2, 3];
            expect(JSInterface.rearrangeMethodArgs("setDict", args)).toEqual([2, 3, 1]);
        });

        it("should return the original args if no rearrangement is required", () => {
            const args = [1, 2, 3];
            expect(JSInterface.rearrangeMethodArgs("nonExistingMethod", args)).toEqual(args);
        });
    });

    describe("validateArgs", () => {
        beforeEach(() => {
            global.JSEditor = { logConsole: jest.fn() };
            global.SHARP = "♯";
            global.FLAT = "♭";
            global.NATURAL = "♮";
            global.DOUBLESHARP = "𝄪";
            global.DOUBLEFLAT = "𝄫";
            global.DEFAULTVOICE = "sine";
        });

        afterEach(() => {
            jest.clearAllMocks();
        });

        it("returns original args when no constraints defined", () => {
            JSInterface._methodArgConstraints = {};
            expect(JSInterface.validateArgs("nonExistingMethod", [1, 2, 3])).toEqual([1, 2, 3]);
        });

        describe("string to number coercion", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "number", constraints: { min: 0, max: 100 } }]
                };
            });

            it("converts numeric string to number", () => {
                expect(JSInterface.validateArgs("testMethod", ["42"])[0]).toBe(42);
            });

            it("converts valid trimmed, negative, decimal, and scientific numeric strings", () => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "number", constraints: { min: -100, max: 2000 } }]
                };
                expect(JSInterface.validateArgs("testMethod", [" 42 "])[0]).toBe(42);
                expect(JSInterface.validateArgs("testMethod", ["0"])[0]).toBe(0);
                expect(JSInterface.validateArgs("testMethod", ["-3.5"])[0]).toBe(-3.5);
                expect(JSInterface.validateArgs("testMethod", ["0.25"])[0]).toBe(0.25);
                expect(JSInterface.validateArgs("testMethod", ["1e3"])[0]).toBe(1000);
            });

            it("throws on non-numeric string when number expected", () => {
                expect(() => JSInterface.validateArgs("testMethod", ["abc"])).toThrow(
                    'TypeMismatch error: expected "number" but found "string"'
                );
            });

            it.each(["", "   ", "\t\n"])(
                "throws on empty or whitespace-only string %j when number expected",
                input => {
                    expect(() => JSInterface.validateArgs("testMethod", [input])).toThrow(
                        'TypeMismatch error: expected "number" but found "string"'
                    );
                    expect(JSEditor.logConsole).toHaveBeenCalledWith(
                        'TypeMismatch error: expected "number" but found "string"',
                        "maroon"
                    );
                }
            );

            it("throws on NaN numeric string when number expected", () => {
                expect(() => JSInterface.validateArgs("testMethod", ["NaN"])).toThrow(
                    'TypeMismatch error: expected "number" but found "string"'
                );
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    'TypeMismatch error: expected "number" but found "string"',
                    "maroon"
                );
            });

            it.each(["Infinity", "+Infinity", "  Infinity  "])(
                "clamps positive infinity string %j to maximum",
                input => {
                    expect(JSInterface.validateArgs("testMethod", [input])[0]).toBe(100);
                    expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                    expect(JSEditor.logConsole).toHaveBeenCalledWith(
                        'Infinity in "testMethod" reset to 100'
                    );
                }
            );

            it("clamps negative infinity string to minimum", () => {
                expect(JSInterface.validateArgs("testMethod", ["-Infinity"])[0]).toBe(0);
                expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    '-Infinity in "testMethod" reset to 0'
                );
            });
        });

        describe("string to boolean coercion", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "boolean", constraints: {} }]
                };
            });

            it("converts 'true' string to true", () => {
                expect(JSInterface.validateArgs("testMethod", ["true"])[0]).toBe(true);
            });

            it("converts 'false' string to false", () => {
                expect(JSInterface.validateArgs("testMethod", ["false"])[0]).toBe(false);
            });

            it("resets invalid boolean string to true and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["maybe"]);
                expect(result[0]).toBe(true);
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });
        });

        describe("type mismatch", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "number", constraints: { min: 0, max: 100 } }]
                };
            });

            it("throws TypeMismatch when boolean passed for number", () => {
                expect(() => JSInterface.validateArgs("testMethod", [true])).toThrow(
                    'TypeMismatch error: expected "number" but found "boolean"'
                );
            });
        });

        describe("multiple type constraints", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [
                        [
                            { type: "number", constraints: { min: 0, max: 100 } },
                            { type: "string", constraints: { type: "any" } }
                        ]
                    ]
                };
            });

            it("accepts number when multiple types allowed", () => {
                expect(JSInterface.validateArgs("testMethod", [50])[0]).toBe(50);
            });

            it("accepts string when multiple types allowed", () => {
                expect(JSInterface.validateArgs("testMethod", ["hello"])[0]).toBe("hello");
            });

            it("throws when no type matches in multiple types", () => {
                expect(() => JSInterface.validateArgs("testMethod", [true])).toThrow(
                    /TypeMismatch error: expected one of/
                );
            });

            it("throws on NaN when multiple types include number", () => {
                const expectedError = 'TypeMismatch error: expected "number" but found "NaN"';

                expect(() => JSInterface.validateArgs("testMethod", [NaN])).toThrow(expectedError);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(expectedError, "maroon");
            });

            it.each([
                [Infinity, 100],
                [-Infinity, 0]
            ])("clamps %p when multiple types include number", (input, expected) => {
                expect(JSInterface.validateArgs("testMethod", [input])[0]).toBe(expected);
                expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    `${input} in "testMethod" reset to ${expected}`
                );
            });
        });

        describe("number constraints", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [
                        { type: "number", constraints: { min: 0, max: 100, integer: false } }
                    ]
                };
            });

            it("clamps below min and logs", () => {
                const result = JSInterface.validateArgs("testMethod", [-5]);
                expect(result[0]).toBe(0);
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it("clamps above max and logs", () => {
                const result = JSInterface.validateArgs("testMethod", [150]);
                expect(result[0]).toBe(100);
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it("passes value within range unchanged", () => {
                expect(JSInterface.validateArgs("testMethod", [50])[0]).toBe(50);
            });

            it("throws on NaN before range clamping", () => {
                const expectedError = 'TypeMismatch error: expected "number" but found "NaN"';

                expect(() => JSInterface.validateArgs("testMethod", [NaN])).toThrow(expectedError);
                expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(expectedError, "maroon");
            });

            it.each([
                [Infinity, 100],
                [-Infinity, 0]
            ])("clamps %p to %p", (input, expected) => {
                expect(JSInterface.validateArgs("testMethod", [input])[0]).toBe(expected);
                expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    `${input} in "testMethod" reset to ${expected}`
                );
            });
        });

        describe("integer constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [
                        { type: "number", constraints: { min: 0, max: 100, integer: true } }
                    ]
                };
            });

            it("floors non-integer and logs", () => {
                const result = JSInterface.validateArgs("testMethod", [3.7]);
                expect(result[0]).toBe(3);
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it("passes integer unchanged", () => {
                expect(JSInterface.validateArgs("testMethod", [4])[0]).toBe(4);
            });

            it("throws on NaN before integer flooring", () => {
                const expectedError = 'TypeMismatch error: expected "number" but found "NaN"';

                expect(() => JSInterface.validateArgs("testMethod", [NaN])).toThrow(expectedError);
                expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(expectedError, "maroon");
            });

            it.each([
                [Infinity, 100],
                [-Infinity, 0]
            ])("clamps %p to %p before integer flooring", (input, expected) => {
                expect(JSInterface.validateArgs("testMethod", [input])[0]).toBe(expected);
                expect(JSEditor.logConsole).toHaveBeenCalledTimes(1);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    `${input} in "testMethod" reset to ${expected}`
                );
            });
        });

        describe("function async constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "function", constraints: { async: true } }]
                };
            });

            it("throws when non-async function passed", () => {
                expect(() => JSInterface.validateArgs("testMethod", [function () {}])).toThrow(
                    /expected "async" function/
                );
            });

            it("accepts async function", () => {
                const result = JSInterface.validateArgs("testMethod", [async function () {}]);
                expect(typeof result[0]).toBe("function");
            });
        });

        // Names with a part that is not a note or an accidental, or with more than one accidental.
        const malformed = [
            "F♯4",
            "F ♯4",
            "F♯♯",
            "F ♯♯",
            "F ♯ ♯",
            "G♮♮",
            "♯F",
            "F sharp ♯",
            "F ♯ sharp",
            "F sharp sharp",
            "F sharp 4",
            "F foo"
        ];

        describe("solfegeorletter constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "string", constraints: { type: "solfegeorletter" } }]
                };
            });

            it("accepts solfege note", () => {
                expect(JSInterface.validateArgs("testMethod", ["sol"])[0]).toBe("sol");
            });

            it("accepts letter note and uppercases it", () => {
                expect(JSInterface.validateArgs("testMethod", ["c"])[0]).toBe("C");
            });

            it("resets invalid note to sol and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["xyz"]);
                expect(result[0]).toBe("sol");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it.each(["sol♯", "ti♭", "B♭", "F♯", "G𝄪", "A𝄫"])(
                "keeps %s as exported blocks write it",
                note => {
                    expect(JSInterface.validateArgs("testMethod", [note])[0]).toBe(note);
                    expect(JSEditor.logConsole).not.toHaveBeenCalled();
                }
            );

            // Blocks leave a natural sign out, and the pitch functions don't know it.
            it.each([
                ["G♮", "G"],
                ["G ♮", "G"],
                ["sol♮", "sol"]
            ])("reads %s as %s", (note, natural) => {
                expect(JSInterface.validateArgs("testMethod", [note])[0]).toBe(natural);
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
            });

            it.each([
                ["F sharp", "F♯"],
                ["b FLAT", "B♭"],
                ["Sol doublesharp", "sol𝄪"],
                ["la natural", "la"]
            ])("reads %s as %s", (note, read) => {
                expect(JSInterface.validateArgs("testMethod", [note])[0]).toBe(read);
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
            });

            it.each(["", "   "])("resets an empty note (%j) to sol and logs", note => {
                expect(JSInterface.validateArgs("testMethod", [note])[0]).toBe("sol");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it.each(malformed)("resets the malformed note %s to sol and logs", note => {
                expect(JSInterface.validateArgs("testMethod", [note])[0]).toBe("sol");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it("handles solfege with sharp accidental", () => {
                const result = JSInterface.validateArgs("testMethod", ["sol ♯"]);
                expect(result[0]).toBe("sol♯");
            });

            it("handles letter with flat accidental", () => {
                const result = JSInterface.validateArgs("testMethod", ["c ♭"]);
                expect(result[0]).toBe("C♭");
            });
        });

        describe("accidental constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "string", constraints: { type: "accidental" } }]
                };
            });

            it("accepts SHARP symbol and returns sharp output", () => {
                const result = JSInterface.validateArgs("testMethod", ["♯"]);
                expect(result[0]).toContain("sharp");
            });

            it("accepts 'flat' string and returns flat output", () => {
                const result = JSInterface.validateArgs("testMethod", ["flat"]);
                expect(result[0]).toContain("flat");
            });

            it("passes unknown accidental unchanged", () => {
                const result = JSInterface.validateArgs("testMethod", ["unknown"]);
                expect(result[0]).toBe("unknown");
            });
        });

        describe("oneof constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [
                        {
                            type: "string",
                            constraints: {
                                type: "oneof",
                                values: ["slow", "medium", "fast"],
                                defaultIndex: 1
                            }
                        }
                    ]
                };
            });

            it("accepts valid value case-insensitively", () => {
                expect(JSInterface.validateArgs("testMethod", ["FAST"])[0]).toBe("fast");
            });

            it("resets invalid value to default and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["invalid"]);
                expect(result[0]).toBe("medium");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });
        });

        describe("synth constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "string", constraints: { type: "synth" } }]
                };
            });

            it("accepts valid instrument", () => {
                expect(JSInterface.validateArgs("testMethod", ["piano"])[0]).toBe("piano");
            });

            it("accepts 'harmonium'", () => {
                expect(JSInterface.validateArgs("testMethod", ["harmonium"])[0]).toBe("harmonium");
            });

            it("resets invalid instrument to DEFAULTVOICE and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["kazoo"]);
                expect(result[0]).toBe("sine");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });
        });

        describe("drum constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "string", constraints: { type: "drum" } }]
                };
            });

            it("accepts valid drum", () => {
                expect(JSInterface.validateArgs("testMethod", ["snare drum"])[0]).toBe(
                    "snare drum"
                );
            });

            it("accepts 'floor tom' and 'bass drum'", () => {
                expect(JSInterface.validateArgs("testMethod", ["floor tom"])[0]).toBe("floor tom");
                expect(JSInterface.validateArgs("testMethod", ["bass drum"])[0]).toBe("bass drum");
            });

            it("resets invalid drum to kick drum and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["bongo"]);
                expect(result[0]).toBe("kick drum");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });
        });

        describe("noise constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "string", constraints: { type: "noise" } }]
                };
            });

            it("converts white noise to noise1", () => {
                expect(JSInterface.validateArgs("testMethod", ["white noise"])[0]).toBe("noise1");
            });

            it("converts brown noise to noise2", () => {
                expect(JSInterface.validateArgs("testMethod", ["brown noise"])[0]).toBe("noise2");
            });

            it("converts pink noise to noise3", () => {
                expect(JSInterface.validateArgs("testMethod", ["pink noise"])[0]).toBe("noise3");
            });

            it("resets invalid noise to noise1 and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["loud noise"]);
                expect(result[0]).toBe("noise1");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });
        });

        describe("letterkey constraint", () => {
            beforeEach(() => {
                JSInterface._methodArgConstraints = {
                    testMethod: [{ type: "string", constraints: { type: "letterkey" } }]
                };
            });

            it.each(["B♭", "F♯", "G𝄪", "A𝄫"])("keeps %s as exported blocks write it", key => {
                expect(JSInterface.validateArgs("testMethod", [key])[0]).toBe(key);
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
            });

            it.each(["G♮", "G ♮"])("reads the key %s as G", key => {
                expect(JSInterface.validateArgs("testMethod", [key])[0]).toBe("G");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
            });

            it.each(["", "   "])("resets an empty key (%j) to C and logs", key => {
                expect(JSInterface.validateArgs("testMethod", [key])[0]).toBe("C");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it.each(malformed)("resets the malformed key %s to C and logs", key => {
                expect(JSInterface.validateArgs("testMethod", [key])[0]).toBe("C");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it("accepts valid letter key and uppercases it", () => {
                expect(JSInterface.validateArgs("testMethod", ["c"])[0]).toBe("C");
            });

            it("resets invalid letter key to C and logs", () => {
                const result = JSInterface.validateArgs("testMethod", ["x"]);
                expect(result[0]).toBe("C");
                expect(JSEditor.logConsole).toHaveBeenCalled();
            });

            it("handles letter key with sharp accidental", () => {
                const result = JSInterface.validateArgs("testMethod", ["g ♯"]);
                expect(result[0]).toBe("G♯");
            });
        });
    });
});
