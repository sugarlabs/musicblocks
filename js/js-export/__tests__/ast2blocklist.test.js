/**
 * MusicBlocks v3.6.2
 *
 * @author Elwin Li
 *
 * @copyright 2025 Elwin Li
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

const acorn = require("../../../lib/acorn.min");
const { AST2BlockList } = require("../ast2blocklist");
const MathUtility = require("../../utils/mathutils");
const fs = require("fs");
const path = require("path");

describe("AST2BlockList Class", () => {
    let config;

    beforeAll(() => {
        // Load the config file from parent directory
        const configPath = path.join(__dirname, "..", "ast2blocks.json");
        const configContent = fs.readFileSync(configPath, "utf8");
        config = JSON.parse(configContent);
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("should convert code with no stacks to no blocks", () => {
        const AST = acorn.parse("MusicBlocks.run();", { ecmaVersion: 2020 });

        expect(AST2BlockList.toBlockList(AST, config)).toEqual([]);
    });

    // Test calling unsupported function should throw an error.
    test("should throw error for unsupported call", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setMusicInstrument("guitar", async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("G♭", 2);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            // Verify error message provides context about unsupported statement
            expect(e.prefix).toEqual("Unsupported statement: ");
            // Error should include position information for scope isolation
            expect(e.start).toBeDefined();
            expect(e.end).toBeDefined();
        }
    });

    // Test unsupported assignment expression should throw an error.
    test("should throw error for unsupported assignment expression", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("guitar", async () => {
                box1 = box2 - 1;
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("G♭", box1);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            expect(e.prefix + code.substring(e.start, e.end)).toEqual(
                "Unsupported AssignmentExpression: box1 = box2 - 1"
            );
        }
    });

    // Test unsupported binary operator should throw an error.
    test("should throw error for unsupported binary operator", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("guitar", async () => {
                await mouse.playNote(1 << 2, async () => {
                    await mouse.playPitch("G♭", 3);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            expect(e.prefix + code.substring(e.start, e.end)).toEqual(
                "Unsupported operator <<: 1 << 2"
            );
        }
    });

    // Test unsupported unary operator should throw an error.
    test("should throw error for unsupported unary operator", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("guitar", async () => {
                await mouse.playNote(~2, async () => {
                    await mouse.playPitch("G♭", 3);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            expect(e.prefix + code.substring(e.start, e.end)).toEqual("Unsupported operator ~: ~2");
        }
    });

    // Test calling unsupported function should throw an error.
    test("should throw error for unsupported function call", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("guitar", async () => {
                await mouse.playNote(Math.unsupported(1), async () => {
                    await mouse.playPitch("G♭", 3);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            expect(e.prefix + code.substring(e.start, e.end)).toEqual(
                "Unsupported operator unsupported: Math.unsupported(1)"
            );
        }
    });

    test.each([
        [
            "xor",
            [
                ["bool", true],
                ["bool", false]
            ],
            ["start", "print", "xor", "boolean", "boolean", "vspace"]
        ],
        ["equal", [1, "1"], ["start", "print", "equal", "number", "text", "vspace"]]
    ])("should convert exported %s back to blocks", (methodName, args, expected) => {
        const ASTUtils = require("../ASTutils");
        const astring = require("../../../lib/astring.min");
        global.JSInterface = require("../interface");
        let expression;
        try {
            expression = astring.generate(ASTUtils._getArgExpAST(methodName, args));
        } finally {
            delete global.JSInterface;
        }

        const code = `new Mouse(async mouse => {
            await mouse.print(${expression});
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;
        const blocks = AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
        expect(blocks.map(([, block]) => (Array.isArray(block) ? block[0] : block))).toEqual(
            expected
        );
    });

    // A for loop only becomes a Repeat block when the block would run it the
    // same number of times (#8910).
    describe("Repeat and for loops", () => {
        const wrap = loop => `
        new Mouse(async mouse => {
            ${loop}
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        test("should convert an exported Repeat back to the same block", () => {
            const ASTUtils = require("../ASTutils");
            const astring = require("../../../lib/astring.min");
            global.JSInterface = require("../interface");
            let loop;
            try {
                loop = astring.generate(ASTUtils._getForLoopAST([["divide", [7, 2]]], [], 0));
            } finally {
                delete global.JSInterface;
            }
            expect(loop).toBe(
                "for (let i0 = 0, limit0 = MathUtility.doRepeatCount(7 / 2); i0 < limit0; i0++) {}"
            );

            const AST = acorn.parse(wrap(loop), { ecmaVersion: 2020 });
            expect(AST2BlockList.toBlockList(AST, config)).toEqual([
                [0, "start", 200, 200, [null, 1, null]],
                [1, "repeat", 0, 0, [0, 2, null, null]],
                [2, "divide", 0, 0, [1, 3, 4]],
                [3, ["number", { value: 7 }], 0, 0, [2]],
                [4, ["number", { value: 2 }], 0, 0, [2]]
            ]);
        });

        test.each([4, 0, -2, 3.5, ["box", "n"]])(
            "should convert the exported loop for Repeat %p back to a Repeat block",
            count => {
                const ASTUtils = require("../ASTutils");
                const astring = require("../../../lib/astring.min");
                global.JSInterface = require("../interface");
                let loop;
                try {
                    loop = astring.generate(ASTUtils._getForLoopAST([count], [], 0));
                } finally {
                    delete global.JSInterface;
                }
                const AST = acorn.parse(wrap(loop), { ecmaVersion: 2020 });
                expect(AST2BlockList.toBlockList(AST, config)[1][1]).toBe("repeat");
            }
        );

        // A box can have any valid name, including the one the exporter would
        // give the loop limit, so the limit must not shadow it.
        test("should not let the loop limit shadow a box with the same name", async () => {
            const ASTUtils = require("../ASTutils");
            const astring = require("../../../lib/astring.min");
            global.JSInterface = require("../interface");
            let loop;
            try {
                loop = astring.generate(
                    ASTUtils._getForLoopAST(
                        [["box", "limit0"]],
                        [["print", [["box", "limit0"]]]],
                        0
                    )
                );
            } finally {
                delete global.JSInterface;
            }

            const printed = [];
            const mouse = { print: async value => printed.push(value) };
            await new Function(
                "MathUtility",
                "mouse",
                `return (async () => {
                let limit0 = 3;
                ${loop}
            })();`
            )(MathUtility, mouse);
            expect(printed).toEqual([3, 3, 3]);

            const AST = acorn.parse(wrap(loop), { ecmaVersion: 2020 });
            expect(AST2BlockList.toBlockList(AST, config)[1][1]).toBe("repeat");
        });

        // A box can also be named like the loop iterator itself; exporting
        // `for (let i0 = 0; ...) { var i0 = 5; }` does not even parse.
        test("should not let the loop iterator collide with a box of the same name", async () => {
            const ASTUtils = require("../ASTutils");
            const astring = require("../../../lib/astring.min");
            global.JSInterface = require("../interface");
            let loop;
            try {
                loop = astring.generate(
                    ASTUtils._getForLoopAST(
                        [2],
                        [
                            ["storein2_i0", [5]],
                            ["print", [["box", "i0"]]]
                        ],
                        0
                    )
                );
            } finally {
                delete global.JSInterface;
            }

            const printed = [];
            const mouse = { print: async value => printed.push(value) };
            await new Function(
                "MathUtility",
                "mouse",
                `return (async () => {
                ${loop}
            })();`
            )(MathUtility, mouse);
            expect(printed).toEqual([5, 5]);

            const AST = acorn.parse(wrap(loop), { ecmaVersion: 2020 });
            expect(AST2BlockList.toBlockList(AST, config)[1][1]).toBe("repeat");
        });

        test("should not shadow the box the repeat count comes from", async () => {
            const ASTUtils = require("../ASTutils");
            const astring = require("../../../lib/astring.min");
            global.JSInterface = require("../interface");
            let loop;
            try {
                loop = astring.generate(
                    ASTUtils._getForLoopAST([["box", "i0"]], [["print", [["box", "i0"]]]], 0)
                );
            } finally {
                delete global.JSInterface;
            }

            const printed = [];
            const mouse = { print: async value => printed.push(value) };
            await new Function(
                "MathUtility",
                "mouse",
                `return (async () => {
                let i0 = 3;
                ${loop}
            })();`
            )(MathUtility, mouse);
            expect(printed).toEqual([3, 3, 3]);

            const AST = acorn.parse(wrap(loop), { ecmaVersion: 2020 });
            expect(AST2BlockList.toBlockList(AST, config)[1][1]).toBe("repeat");
        });

        test("should keep avoiding names when i0 and _i0 are both taken", async () => {
            const ASTUtils = require("../ASTutils");
            const astring = require("../../../lib/astring.min");
            global.JSInterface = require("../interface");
            let loop;
            try {
                loop = astring.generate(
                    ASTUtils._getForLoopAST(
                        [2],
                        [
                            ["storein2_i0", [5]],
                            ["storein2__i0", [6]],
                            [
                                "print",
                                [
                                    [
                                        "plus",
                                        [
                                            ["box", "i0"],
                                            ["box", "_i0"]
                                        ]
                                    ]
                                ]
                            ]
                        ],
                        0
                    )
                );
            } finally {
                delete global.JSInterface;
            }

            const printed = [];
            const mouse = { print: async value => printed.push(value) };
            await new Function(
                "MathUtility",
                "mouse",
                `return (async () => {
                ${loop}
            })();`
            )(MathUtility, mouse);
            expect(printed).toEqual([11, 11]);
        });

        test("should convert a plain counting loop to a Repeat block", () => {
            const AST = acorn.parse(wrap("for (let i = 0; i < 4; i++) {}"), {
                ecmaVersion: 2020
            });
            expect(AST2BlockList.toBlockList(AST, config)).toEqual([
                [0, "start", 200, 200, [null, 1, null]],
                [1, "repeat", 0, 0, [0, 2, null, null]],
                [2, ["number", { value: 4 }], 0, 0, [1]]
            ]);
        });

        test.each([
            "for (let i = 0; i <= 5; i++) {}",
            "for (let i = 0; i < 10; i += 2) {}",
            "for (let i = 5; i < 10; i++) {}",
            "for (let i = 10; i > 0; i--) {}",
            "for (i = 0; i < 4; i++) {}",
            "for (;;) {}",
            "for (let i = 0; i < 2.5; i++) {}",
            "for (let i = 0; i < n; i++) {}",
            "for (let i = 0; i < MathUtility.doRandom(1, 5); i++) {}",
            "for (let i = 0; j < 5; i++) {}",
            "for (let i = 0; i < 5; j++) {}",
            "for (let i = 0, n = 5; i < n; i++) {}",
            "for (let i = 0, n = MathUtility.doRepeatCount(5); j < n; i++) {}",
            "for (let i = 0, n = MathUtility.doRepeatCount(5); i < i; i++) {}"
        ])("should reject %s instead of converting it to a Repeat block", loop => {
            const code = wrap(loop);
            const AST = acorn.parse(code, { ecmaVersion: 2020 });
            let error;
            try {
                AST2BlockList.toBlockList(AST, config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix + code.substring(error.start, error.end)).toBe(
                "Unsupported statement: " + loop
            );
        });
    });

    // A Case block runs only its own body, so a case that falls through into the next one
    // can't become blocks without losing the code it falls into.
    describe("switch fall-through", () => {
        const wrap = body => `
        new Mouse(async mouse => {
            ${body}
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        test.each([
            [
                "an empty case",
                'switch (1) { case 1: case 2: await mouse.print("x"); break; }',
                "case 1:"
            ],
            [
                "a case without a break",
                'switch (1) { case 1: await mouse.print("a"); case 2: await mouse.print("b"); break; }',
                'case 1: await mouse.print("a");'
            ],
            [
                "a default without a break",
                'switch (5) { default: await mouse.print("d"); case 1: await mouse.print("a"); break; }',
                'default: await mouse.print("d");'
            ],
            [
                "an if without an else",
                'switch (1) { case 1: if (true) { break; } case 2: await mouse.print("b"); break; }',
                "case 1: if (true) { break; }"
            ],
            [
                "an if/else without blocks",
                "switch (1) { case 1: if (true) break; else break; case 2: break; }",
                "case 1: if (true) break; else break;"
            ],
            [
                "an else-if chain",
                "switch (1) { case 1: if (true) { break; } else if (false) { break; } else { break; } case 2: break; }",
                "case 1: if (true) { break; } else if (false) { break; } else { break; }"
            ]
        ])("rejects %s that falls into the next case", (_, body, unsupported) => {
            const code = wrap(body);
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix + code.substring(error.start, error.end)).toBe(
                "Unsupported statement: " + unsupported
            );
        });

        test("still converts cases that end in a break, and a last case without one", () => {
            const code = wrap(
                'switch (1) { case 1: await mouse.print("a"); break; default: await mouse.print("d"); }'
            );
            const names = AST2BlockList.toBlockList(
                acorn.parse(code, { ecmaVersion: 2020 }),
                config
            )
                .map(block => (Array.isArray(block[1]) ? block[1][0] : block[1]))
                .filter(name => name !== "vspace" && name !== "hidden");
            expect(names).toEqual([
                "start",
                "switch",
                "number",
                "case",
                "number",
                "print",
                "text",
                "defaultcase",
                "print",
                "text"
            ]);
        });

        // In JavaScript a `break` nested in a case only leaves the switch, so this prints
        // "a" twice. As a Stop block it would end the Repeat after the first "a".
        test.each([
            [
                "an if/else whose branches both break",
                'case 1: if (true) { await mouse.print("a"); break; } else { break; }'
            ],
            [
                "an if that breaks before the end of the case",
                'case 1: if (true) { await mouse.print("a"); break; } await mouse.print("b"); break;'
            ]
        ])("rejects a case with %s, which only leaves the switch", (_, switchCase) => {
            const code = wrap(
                `for (let i0 = 0; i0 < 2; i0++) { switch (1) { ${switchCase} case 2: await mouse.print("c"); break; } }`
            );
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix + code.substring(error.start, error.end)).toBe(
                "Unsupported statement: " + switchCase
            );
        });

        // A last case or default can't fall through, so these are rejected only because
        // of the nested break, not as fall-through.
        test.each([
            [
                "the last case",
                'case 1: if (true) { await mouse.print("a"); break; } else { break; }'
            ],
            ["a last default", "default: if (true) { break; }"]
        ])("rejects a nested break in %s, which can't fall through", (_, switchCase) => {
            const code = wrap(
                `for (let i0 = 0; i0 < 2; i0++) { switch (1) { case 2: await mouse.print("c"); break; ${switchCase} } }`
            );
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix + code.substring(error.start, error.end)).toBe(
                "Unsupported statement: " + switchCase
            );
        });

        test("still converts a break that ends a loop inside a case", () => {
            const code = wrap(
                "switch (1) { case 1: for (let i0 = 0; i0 < 2; i0++) { if (true) { break; } } break; }"
            );
            const names = AST2BlockList.toBlockList(
                acorn.parse(code, { ecmaVersion: 2020 }),
                config
            )
                .map(block => (Array.isArray(block[1]) ? block[1][0] : block[1]))
                .filter(name => name !== "vspace" && name !== "hidden");
            expect(names).toEqual([
                "start",
                "switch",
                "number",
                "case",
                "number",
                "repeat",
                "number",
                "if",
                "boolean",
                "break"
            ]);
        });

        test("does not carry Stop flags from a rejected import into the next one", () => {
            const rejected = wrap(
                'let stop0 = false; switch (1) { case 1: case 2: await mouse.print("x"); break; }'
            );
            expect(() =>
                AST2BlockList.toBlockList(acorn.parse(rejected, { ecmaVersion: 2020 }), config)
            ).toThrow();

            // Without a declaration of its own, this assignment is hand-written code.
            const code = wrap('if ((await action(mouse)) === "STOPFLOW") { stop0 = true; }');
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix).toMatch(/^Unsupported/);
        });
    });

    // The Stop block ends the loop around it once the current iteration has
    // finished (Logo.doBreak), and ends the stack when there is no loop.
    // A bare `break` did neither, and was a syntax error outside a loop (#8929).
    describe("Stop block", () => {
        const ASTUtils = require("../ASTutils");
        const astring = require("../../../lib/astring.min");

        beforeAll(() => {
            global.JSInterface = require("../interface");
            global.last = array => array[array.length - 1];
        });

        afterAll(() => {
            delete global.JSInterface;
            delete global.last;
        });

        const exportAction = tree => astring.generate(ASTUtils.getMethodAST("demo", tree));
        const exportStart = tree => astring.generate(ASTUtils.getMouseAST(tree));

        // Runs an exported action with a mouse that records what it prints.
        const runAction = async (tree, setup = "") => {
            const printed = [];
            const mouse = {
                ENDFLOW: "ENDFLOW",
                print: async value => {
                    if (printed.length > 20) throw new Error("the loop did not stop");
                    printed.push(value);
                },
                playNote: async (value, flow) => flow()
            };
            const result = await new Function(
                "mouse",
                `${setup}\n${exportAction(tree)}\nreturn demo(mouse);`
            )(mouse);
            return { printed, result };
        };

        const blockNames = code =>
            AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config)
                .map(block => (Array.isArray(block[1]) ? block[1][0] : block[1]))
                .filter(name => name !== "vspace");

        test("finishes the iteration, then ends the loop", async () => {
            const { printed } = await runAction([
                [
                    "repeat",
                    [3],
                    [
                        ["print", ["a"]],
                        ["newnote", [["divide", [1, 4]]], [["print", ["n"]], ["break"]]],
                        ["print", ["b"]]
                    ]
                ]
            ]);
            expect(printed).toEqual(["a", "n", "b"]);
        });

        test("ends the loop, not just the switch, from inside a case", async () => {
            const { printed } = await runAction([
                [
                    "forever",
                    null,
                    [
                        ["switch", [1], [["case", [1], [["print", ["c"]], ["break"]]]]],
                        ["print", ["d"]]
                    ]
                ]
            ]);
            expect(printed).toEqual(["c", "d"]);
        });

        test("only ends the innermost loop", async () => {
            const { printed } = await runAction([
                [
                    "repeat",
                    [2],
                    [
                        ["repeat", [3], [["print", ["i"]], ["break"]]],
                        ["print", ["o"]]
                    ]
                ]
            ]);
            expect(printed).toEqual(["i", "o", "i", "o"]);
        });

        const note = flow => ["newnote", [["divide", [1, 4]]], flow];

        // With no loop, Logo.doBreak drops the next pending continuation: the
        // rest of the stack one level above the Stop's clamp is skipped, and
        // the program carries on after that.
        test.each([
            ["inside a note", [note([["print", ["n"]], ["break"]]), ["print", ["x"]]], ["n"]],
            [
                "inside an if inside an if",
                [
                    [
                        "if",
                        [["bool", true]],
                        [
                            ["if", [["bool", true]], [["break"]]],
                            ["print", ["w"]]
                        ]
                    ],
                    ["print", ["x"]]
                ],
                ["x"]
            ],
            [
                "inside a note inside an if",
                [
                    ["if", [["bool", true]], [note([["break"]]), ["print", ["w"]]]],
                    ["print", ["x"]]
                ],
                ["x"]
            ],
            [
                "inside an if inside a note",
                [
                    note([
                        ["if", [["bool", true]], [["break"]]],
                        ["print", ["w"]]
                    ]),
                    ["print", ["x"]]
                ],
                ["x"]
            ]
        ])("skips the rest of the stack above a Stop %s", async (_, tree, expected) => {
            const { printed } = await runAction(tree);
            expect(printed).toEqual(expected);
        });

        test("ends the stack when there is no loop", async () => {
            const { printed, result } = await runAction([
                ["if", [["bool", true]], [["break"]]],
                ["print", ["x"]]
            ]);
            expect(printed).toEqual([]);
            expect(result).toBe("ENDFLOW");
        });

        // A project shaped like the ones JSGenerate.generateCode exports: a Stop after a
        // note at the end of an action, called from a Repeat. On master the action got a
        // bare `break`, a syntax error for the whole file.
        test("exports valid code for a Stop at the end of an action called from a loop", async () => {
            const pitchNote = name => ["newnote", [["divide", [1, 4]]], [["pitch", [name, 4]]]];
            const action = [["print", ["RE"]], pitchNote("re"), ["break", null]];
            const start = [
                [
                    "repeat",
                    [4],
                    [
                        ["print", ["DO"]],
                        pitchNote("do"),
                        ["nameddo_action", null],
                        ["print", ["MI"]],
                        pitchNote("mi")
                    ]
                ]
            ];
            ASTUtils.setStoppingActions(["action"], [action]);
            const actionCode = astring.generate(ASTUtils.getMethodAST("action", action));
            const code = actionCode + "\n" + exportStart(start);

            expect(() => acorn.parse(code, { ecmaVersion: 2020 })).not.toThrow();
            // The bare break, a syntax error outside a loop, isn't in the action.
            expect(actionCode).not.toMatch(/\bbreak;/);

            const printed = [];
            const mouse = {
                ENDFLOW: "ENDFLOW",
                STOPFLOW: Promise.resolve("STOPFLOW"),
                ENDMOUSE: "ENDMOUSE",
                print: async value => printed.push(value),
                playNote: async (value, flow) => flow(),
                playPitch: async () => {}
            };
            let run;
            await new Function("mouse", "Mouse", code)(mouse, function (flow) {
                run = flow(mouse);
            });
            await run;
            // As in Music Blocks, the Stop ends the Repeat the action was called from, after
            // the rest of this round: the Repeat doesn't start a second round.
            expect(printed).toEqual(["DO", "RE", "MI"]);
        });

        test("an action with a Stop runs to its end, then ends the loop that called it", async () => {
            const action = [["print", ["k"]], ["break"], ["print", ["j"]]];
            ASTUtils.setStoppingActions(["action"], [action]);
            const start = [
                [
                    "repeat",
                    [3],
                    [
                        ["nameddo_action", null],
                        ["print", ["after"]]
                    ]
                ]
            ];
            const code =
                astring.generate(ASTUtils.getMethodAST("action", action)) +
                "\n" +
                exportStart(start);

            const printed = [];
            const mouse = {
                ENDFLOW: Promise.resolve(),
                STOPFLOW: Promise.resolve("STOPFLOW"),
                ENDMOUSE: "ENDMOUSE",
                print: async value => printed.push(value)
            };
            let run;
            await new Function("mouse", "Mouse", code)(mouse, function (flow) {
                run = flow(mouse);
            });
            await run;
            expect(printed).toEqual(["k", "j", "after"]);
        });

        // What Music Blocks prints for an action with a Stop, run in a real browser:
        // Logo.doBreak removes the loop when there is one, and otherwise drops the next
        // pending blocks, which are the action's own when the Stop is not its last block.
        describe("an action with a Stop, as Music Blocks runs it", () => {
            const run = async (action, start) => {
                ASTUtils.setStoppingActions(["action"], [action]);
                const code =
                    astring.generate(ASTUtils.getMethodAST("action", action)) +
                    "\n" +
                    exportStart(start);
                expect(() => acorn.parse(code, { ecmaVersion: 2020 })).not.toThrow();
                const printed = [];
                const mouse = {
                    ENDFLOW: Promise.resolve(),
                    STOPFLOW: Promise.resolve("STOPFLOW"),
                    ENDMOUSE: "ENDMOUSE",
                    print: async value => printed.push(value)
                };
                let finish;
                await new Function("mouse", "Mouse", code)(mouse, function (flow) {
                    finish = flow(mouse);
                });
                await finish;
                return printed;
            };
            const middle = [["print", ["k"]], ["break"], ["print", ["j"]]];
            const last = [["print", ["k"]], ["break"]];
            const call = ["nameddo_action", null];
            const z = ["print", ["z"]];

            test("Stop in the middle, no loop: the action ends, the caller carries on", async () => {
                expect(await run(middle, [call, z])).toEqual(["k", "z"]);
            });

            test("Stop in the middle, call inside an if: the action ends, the caller carries on", async () => {
                const start = [["if", [["bool", true]], [call]], z];
                expect(await run(middle, start)).toEqual(["k", "z"]);
            });

            test("Stop last, no loop: the rest of the caller is skipped", async () => {
                expect(await run(last, [call, z])).toEqual(["k"]);
            });

            test("Stop in the middle, called from a loop: the rest runs and the loop ends", async () => {
                expect(await run(middle, [["repeat", [3], [call, z]]])).toEqual(["k", "j", "z"]);
            });

            test("Stop last, called from a loop: the loop ends after the round", async () => {
                expect(await run(last, [["repeat", [3], [call, z]]])).toEqual(["k", "z"]);
            });
        });

        test.each([
            ["called from a loop", [["repeat", [3], [["nameddo_action", null]]]]],
            [
                "called with no loop",
                [
                    ["nameddo_action", null],
                    ["print", ["z"]]
                ]
            ],
            ["called inside an if", [["if", [["bool", true]], [["nameddo_action", null]]]]]
        ])(
            "an action with a Stop imports back as the same action call and Stop, %s",
            (_, start) => {
                const action = [["print", ["k"]], ["break"], ["print", ["j"]]];
                ASTUtils.setStoppingActions(["action"], [action]);
                const withStop =
                    astring.generate(ASTUtils.getMethodAST("action", action)) +
                    "\n" +
                    exportStart(start);
                ASTUtils.setStoppingActions([], []);
                const plain =
                    astring.generate(
                        ASTUtils.getMethodAST("action", [
                            ["print", ["k"]],
                            ["print", ["j"]]
                        ])
                    ) +
                    "\n" +
                    exportStart(start);
                const toBlocks = code =>
                    AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);

                expect(() => toBlocks(withStop)).not.toThrow();
                // Same blocks as the code without the check at the call, plus the Stop block.
                const stopBlocks = toBlocks(withStop).length;
                expect(stopBlocks).toBe(toBlocks(plain).length + 1);
            }
        );

        // The importer only undoes the flags and labels the exporter writes;
        // the same shapes in hand-written code must not turn into Stop blocks.
        test.each([
            [
                "a hand-written flag set in a clamp",
                `let done = false;
                await mouse.playNote(1 / 4, async () => {
                    done = true;
                    return mouse.ENDFLOW;
                });
                if (done) return mouse.ENDMOUSE;`,
                "done = true;"
            ],
            [
                "a hand-written loop flag",
                `{
                    var stopLoop = false;
                    while (1000) {
                        stopLoop = true;
                        if (stopLoop) break;
                    }
                }`,
                "{"
            ],
            [
                "a hand-written label",
                `if (true) outer: {
                    await mouse.print("w");
                }`,
                "outer:"
            ]
        ])("leaves %s alone", (_, body, unsupported) => {
            const code = `
            new Mouse(async mouse => {
                ${body}
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix).toBe("Unsupported statement: ");
            expect(code.substring(error.start, error.end).startsWith(unsupported)).toBe(true);
        });

        // The same patterns in hand-written code are not the exporter's Stop, so the
        // importer must not rewrite them and silently lose what the code does.
        test("leaves a hand-written read of the Stop flag alone", () => {
            const action = [["print", ["k"]], ["break"], ["print", ["j"]]];
            ASTUtils.setStoppingActions(["action"], [action]);
            const generated = astring.generate(ASTUtils.getMethodAST("action", action));
            const flag = generated.match(/let (\w+) = false/)[1];
            const edited = generated.replace(
                /(\n\s*)(return [^\n]*STOPFLOW)/,
                `$1await mouse.print(${flag});$1$2`
            );
            expect(edited).not.toBe(generated);

            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(edited, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix).toMatch(/^Unsupported/);
        });

        test("leaves a hand-written branch on STOPFLOW alone", () => {
            const code = `
            new Mouse(async mouse => {
                if ((await action(mouse)) === "STOPFLOW") {
                    await mouse.print("x");
                }
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix).toMatch(/^Unsupported/);
        });

        test("leaves a branch on STOPFLOW that sets another variable alone", () => {
            const code = `
            new Mouse(async mouse => {
                if ((await action(mouse)) === "STOPFLOW") {
                    stop0 = true;
                }
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;
            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix).toMatch(/^Unsupported/);
        });

        test("leaves a return of another object's STOPFLOW alone", () => {
            const action = [["print", ["k"]], ["break"], ["print", ["j"]]];
            ASTUtils.setStoppingActions(["action"], [action]);
            const generated = astring.generate(ASTUtils.getMethodAST("action", action));
            const edited = generated.replace("mouse.STOPFLOW", "other.STOPFLOW");
            expect(edited).not.toBe(generated);

            let error;
            try {
                AST2BlockList.toBlockList(acorn.parse(edited, { ecmaVersion: 2020 }), config);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix).toMatch(/^Unsupported/);
        });

        test("leaves the AST alone, so converting it twice gives the same blocks", () => {
            const AST = acorn.parse(
                exportStart([["forever", null, [["switch", [1], [["case", [1], [["break"]]]]]]]]),
                { ecmaVersion: 2020 }
            );
            const before = JSON.stringify(AST);
            const first = AST2BlockList.toBlockList(AST, config);
            const second = AST2BlockList.toBlockList(AST, config);
            expect(second).toEqual(first);
            expect(first.some(block => block[1] === "break")).toBe(true);
            expect(JSON.stringify(AST)).toBe(before);
        });

        test("exports valid code for a Stop in Start and in an action", () => {
            const start = exportStart([["print", ["x"]], ["break"]]);
            const action = exportAction([["print", ["x"]], ["break"]]);
            expect(() => acorn.parse(start, { ecmaVersion: 2020 })).not.toThrow();
            expect(() => acorn.parse(`${action};`, { ecmaVersion: 2020 })).not.toThrow();
            expect(start).toContain("return mouse.ENDMOUSE;");
        });

        test("doesn't let the loop flag shadow a box with the same name", async () => {
            const { printed } = await runAction(
                [["repeat", [2], [["print", [["box", "stopLoop"]]], ["break"]]]],
                'let stopLoop = "box value";'
            );
            expect(printed).toEqual(["box value"]);
        });

        test.each([
            [
                "a Stop inside a note inside a loop",
                [
                    [
                        "repeat",
                        [3],
                        [["newnote", [["divide", [1, 4]]], [["print", ["n"]], ["break"]]]]
                    ]
                ],
                [
                    "start",
                    "repeat",
                    "number",
                    "newnote",
                    "divide",
                    "number",
                    "number",
                    "print",
                    "text",
                    "break"
                ]
            ],
            [
                "a Stop inside a case inside a loop",
                [["forever", null, [["switch", [1], [["case", [1], [["break"]]]]]]]],
                ["start", "forever", "switch", "number", "case", "number", "break"]
            ],
            [
                "a Stop with no loop",
                [["print", ["x"]], ["break"]],
                ["start", "print", "text", "break"]
            ],
            [
                "a Stop inside a note with no loop",
                [note([["print", ["n"]], ["break"]]), ["print", ["x"]]],
                [
                    "start",
                    "newnote",
                    "divide",
                    "number",
                    "number",
                    "print",
                    "text",
                    "break",
                    "print",
                    "text"
                ]
            ],
            [
                "a Stop inside an if inside an if",
                [
                    [
                        "if",
                        [["bool", true]],
                        [
                            ["if", [["bool", true]], [["break"]]],
                            ["print", ["w"]]
                        ]
                    ],
                    ["print", ["x"]]
                ],
                [
                    "start",
                    "if",
                    "boolean",
                    "if",
                    "boolean",
                    "break",
                    "print",
                    "text",
                    "print",
                    "text"
                ]
            ],
            [
                "a Stop inside a note inside an if",
                [
                    ["if", [["bool", true]], [note([["break"]]), ["print", ["w"]]]],
                    ["print", ["x"]]
                ],
                [
                    "start",
                    "if",
                    "boolean",
                    "newnote",
                    "divide",
                    "number",
                    "number",
                    "break",
                    "print",
                    "text",
                    "print",
                    "text"
                ]
            ],
            [
                "a switch with no Stop in it",
                [["switch", [1], [["case", [1], [["print", ["x"]]]]]]],
                ["start", "switch", "number", "case", "number", "print", "text"]
            ]
        ])("converts %s back to the same blocks", (_, tree, names) => {
            expect(blockNames(exportStart(tree))).toEqual(names);
        });
    });

    // The Int block computes MathUtility.doInt, so the exported code has to
    // call that same function and convert back to an Int block (#8894).
    describe("Int block export and import", () => {
        const ASTUtils = require("../ASTutils");
        const JSInterface = require("../interface");
        const MathUtility = require("../../utils/mathutils");
        const astring = require("../../../lib/astring.min");

        beforeAll(() => {
            global.JSInterface = JSInterface;
        });

        afterAll(() => {
            delete global.JSInterface;
        });

        const exportArg = arg => astring.generate(ASTUtils._getArgsAST([arg])[0]);

        test.each([2.7, 3.5, -1.5, -2.5, -0.4, 0.49999999999999994, 4503599627370497])(
            "exported int(%p) computes the same value as the Int block",
            x => {
                const code = exportArg(["int", [x]]);
                const exported = new Function("MathUtility", `return ${code};`)(MathUtility);
                expect(exported).toBe(MathUtility.doInt(x));
            }
        );

        test("should convert exported int back to an int block", () => {
            expect(exportArg(["int", [["divide", [7, 2]]]])).toBe("MathUtility.doInt(7 / 2)");

            // Repeat [Int(7 / 2)], exactly as the exporter writes it.
            const loop = astring.generate(
                ASTUtils._getForLoopAST([["int", [["divide", [7, 2]]]]], [], 0)
            );
            const code = `
            new Mouse(async mouse => {
                ${loop}
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;

            const expectedBlockList = [
                [0, "start", 200, 200, [null, 1, null]],
                [1, "repeat", 0, 0, [0, 2, null, null]],
                [2, "int", 0, 0, [1, 3]],
                [3, "divide", 0, 0, [2, 4, 5]],
                [4, ["number", { value: 7 }], 0, 0, [3]],
                [5, ["number", { value: 2 }], 0, 0, [3]]
            ];

            const AST = acorn.parse(code, { ecmaVersion: 2020 });
            expect(AST2BlockList.toBlockList(AST, config)).toEqual(expectedBlockList);
        });

        // Neither call computes exactly what the Int block does, so converting
        // either one to an Int block would change the program's values.
        test.each(["floor", "round"])(
            "should reject Math.%s instead of making an int block",
            fn => {
                const code = `
            new Mouse(async mouse => {
                await mouse.print(Math.${fn}(7 / 2));
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;

                const AST = acorn.parse(code, { ecmaVersion: 2020 });
                let error;
                try {
                    AST2BlockList.toBlockList(AST, config);
                } catch (e) {
                    error = e;
                }
                expect(error).toBeDefined();
                expect(error.prefix + code.substring(error.start, error.end)).toEqual(
                    `Unsupported operator ${fn}: Math.${fn}(7 / 2)`
                );
            }
        );
    });

    // Test unsupported argument type should throw an error.
    test("should throw error for unsupported argument type", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("guitar", async () => {
                await mouse.playNote([1], async () => {
                    await mouse.playPitch("G♭", 3);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            expect(e.prefix + code.substring(e.start, e.end)).toEqual(
                "Unsupported argument type ArrayExpression: [1]"
            );
        }
    });

    // Test unsupported statement should throw an error.
    test("should throw error for unsupported statement", () => {
        const code = "console.log('test');";

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        try {
            AST2BlockList.toBlockList(AST, config);
        } catch (e) {
            expect(e.prefix + code.substring(e.start, e.end)).toEqual(
                "Unsupported statement: console.log('test');"
            );
        }
    });

    // Test a single note inside of settimbre.
    // Support number expressions, including built-in math functions, for note and pitch.
    test("should generate correct blockList for a single note", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("guitar", async () => {
                await mouse.playNote(Math.abs(-2) * 1, async () => {
                    await mouse.playPitch("G♭", Math.abs(-2));
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "settimbre", 0, 0, [0, 2, 3, null]],
            [2, ["voicename", { value: "guitar" }], 0, 0, [1]],
            [3, "newnote", 0, 0, [1, 4, 9, null]],
            [4, "multiply", 0, 0, [3, 5, 8]],
            [5, "abs", 0, 0, [4, 6]],
            [6, "neg", 0, 0, [5, 7]],
            [7, ["number", { value: 2 }], 0, 0, [6]],
            [8, ["number", { value: 1 }], 0, 0, [4]],
            [9, "vspace", 0, 0, [3, 10]],
            [10, "pitch", 0, 0, [9, 11, 12, null]],
            [11, ["notename", { value: "G♭" }], 0, 0, [10]],
            [12, "abs", 0, 0, [10, 13]],
            [13, "neg", 0, 0, [12, 14]],
            [14, ["number", { value: 2 }], 0, 0, [13]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test repeat statement.
    // Support number expressions, including built-in math functions, for number of repeats.
    test("should generate correct blockList for repeat", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("clarinet", async () => {
                for (let i0 = 0, limit0 = MathUtility.doRepeatCount(MathUtility.doRandom(1, 5)); i0 < limit0; i0++) {
                    await mouse.playNote(1 / 4, async () => {
                        await mouse.playPitch("fa", 2 * 2);
                        return mouse.ENDFLOW;
                    });
                }
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "settimbre", 0, 0, [0, 2, 3, null]],
            [2, ["voicename", { value: "clarinet" }], 0, 0, [1]],
            [3, "repeat", 0, 0, [1, 4, 7, null]],
            [4, "random", 0, 0, [3, 5, 6]],
            [5, ["number", { value: 1 }], 0, 0, [4]],
            [6, ["number", { value: 5 }], 0, 0, [4]],
            [7, "vspace", 0, 0, [3, 8]],
            [8, "newnote", 0, 0, [7, 9, 12, null]],
            [9, "divide", 0, 0, [8, 10, 11]],
            [10, ["number", { value: 1 }], 0, 0, [9]],
            [11, ["number", { value: 4 }], 0, 0, [9]],
            [12, "vspace", 0, 0, [8, 13]],
            [13, "pitch", 0, 0, [12, 14, 15, 18]],
            [14, ["solfege", { value: "fa" }], 0, 0, [13]],
            [15, "multiply", 0, 0, [13, 16, 17]],
            [16, ["number", { value: 2 }], 0, 0, [15]],
            [17, ["number", { value: 2 }], 0, 0, [15]],
            [18, "vspace", 0, 0, [13, null]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test if statement.
    // Support boolean expressions, including built-in math functions, for if condition.
    test("should generate correct blockList for if", () => {
        const code = `
        new Mouse(async mouse => {
            if (!(1 == MathUtility.doRandom(0, 1))) {
                await mouse.setInstrument("electronic synth", async () => {
                    await mouse.playNote(1 / 4, async () => {
                        await mouse.playPitch("sol", 4);
                        return mouse.ENDFLOW;
                    });
                    return mouse.ENDFLOW;
                });
            }
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "if", 0, 0, [0, 2, 8, null]],
            [2, "not", 0, 0, [1, 3]],
            [3, "equal", 0, 0, [2, 4, 5]],
            [4, ["number", { value: 1 }], 0, 0, [3]],
            [5, "random", 0, 0, [3, 6, 7]],
            [6, ["number", { value: 0 }], 0, 0, [5]],
            [7, ["number", { value: 1 }], 0, 0, [5]],
            [8, "vspace", 0, 0, [1, 9]],
            [9, "settimbre", 0, 0, [8, 10, 11, null]],
            [10, ["voicename", { value: "electronic synth" }], 0, 0, [9]],
            [11, "newnote", 0, 0, [9, 12, 15, null]],
            [12, "divide", 0, 0, [11, 13, 14]],
            [13, ["number", { value: 1 }], 0, 0, [12]],
            [14, ["number", { value: 4 }], 0, 0, [12]],
            [15, "vspace", 0, 0, [11, 16]],
            [16, "pitch", 0, 0, [15, 17, 18, null]],
            [17, ["solfege", { value: "sol" }], 0, 0, [16]],
            [18, ["number", { value: 4 }], 0, 0, [16]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test action with recursion.
    // Support using box value to control termination of recursion.
    test("should generate correct blockList for action with recursion", () => {
        const code = `
        let playSol = async mouse => {
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 2);
                return mouse.ENDFLOW;
            });
            box1 = box1 - 1;
            box1 = box1 + 1;
            if (box1 > 0) {
                await playSol(mouse);
            }
            return mouse.ENDFLOW;
        };
        new Mouse(async mouse => {
            var box1 = Math.abs(-2) * 3;
            await mouse.setInstrument("electronic synth", async () => {
                await playSol(mouse);
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "action", 200, 200, [null, 1, 2, null]],
            [1, ["text", { value: "playSol" }], 0, 0, [0]],
            [2, "newnote", 0, 0, [0, 3, 6, 10]],
            [3, "divide", 0, 0, [2, 4, 5]],
            [4, ["number", { value: 1 }], 0, 0, [3]],
            [5, ["number", { value: 4 }], 0, 0, [3]],
            [6, "vspace", 0, 0, [2, 7]],
            [7, "pitch", 0, 0, [6, 8, 9, null]],
            [8, ["solfege", { value: "sol" }], 0, 0, [7]],
            [9, ["number", { value: 2 }], 0, 0, [7]],
            [10, "decrementOne", 0, 0, [2, 11, 12]],
            [11, ["namedbox", { value: "box1" }], 0, 0, [10]],
            [12, "increment", 0, 0, [10, 13, 14, 15]],
            [13, ["namedbox", { value: "box1" }], 0, 0, [12]],
            [14, ["number", { value: 1 }], 0, 0, [12]],
            [15, "if", 0, 0, [12, 16, 19, null]],
            [16, "greater", 0, 0, [15, 17, 18]],
            [17, ["namedbox", { value: "box1" }], 0, 0, [16]],
            [18, ["number", { value: 0 }], 0, 0, [16]],
            [19, ["nameddo", { value: "playSol" }], 0, 0, [15, null]],
            [20, "start", 500, 200, [null, 21, null]],
            [21, ["storein2", { value: "box1" }], 0, 0, [20, 22, 27]],
            [22, "multiply", 0, 0, [21, 23, 26]],
            [23, "abs", 0, 0, [22, 24]],
            [24, "neg", 0, 0, [23, 25]],
            [25, ["number", { value: 2 }], 0, 0, [24]],
            [26, ["number", { value: 3 }], 0, 0, [22]],
            [27, "vspace", 0, 0, [21, 28]],
            [28, "settimbre", 0, 0, [27, 29, 30, null]],
            [29, ["voicename", { value: "electronic synth" }], 0, 0, [28]],
            [30, ["nameddo", { value: "playSol" }], 0, 0, [28, null]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test action, note, pitch, and repeat with Frere Jacques, an example here:
    // https://musicblocks.sugarlabs.org/index.html?id=1725791527821787&run=True
    test("should generate correct blockList for action with recursion", () => {
        const code = `
        let chunk0 = async mouse => {
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("la", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("ti", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            return mouse.ENDFLOW;
        };
        let chunk1 = async mouse => {
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("ti", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("do", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 2, async () => {
                await mouse.playPitch("re", 5);
                return mouse.ENDFLOW;
            });
            return mouse.ENDFLOW;
        };
        let chunk2 = async mouse => {
            await mouse.playNote(1 / 8, async () => {
                await mouse.playPitch("re", 5);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 8, async () => {
                await mouse.playPitch("mi", 5);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 8, async () => {
                await mouse.playPitch("re", 5);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 8, async () => {
                await mouse.playPitch("do", 5);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("ti", 5);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            return mouse.ENDFLOW;
        };
        let chunk3 = async mouse => {
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("re", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            return mouse.ENDFLOW;
        };
        new Mouse(async mouse => {
            for (let i0 = 0; i0 < 2; i0++) {
                await chunk0(mouse);
            }
            for (let i0 = 0; i0 < 2; i0++) {
                await chunk1(mouse);
            }
            for (let i0 = 0; i0 < 2; i0++) {
                await chunk2(mouse);
            }
            for (let i0 = 0; i0 < 2; i0++) {
                await chunk3(mouse);
            }
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "action", 200, 200, [null, 1, 2, null]],
            [1, ["text", { value: "chunk0" }], 0, 0, [0]],
            [2, "newnote", 0, 0, [0, 3, 6, 10]],
            [3, "divide", 0, 0, [2, 4, 5]],
            [4, ["number", { value: 1 }], 0, 0, [3]],
            [5, ["number", { value: 4 }], 0, 0, [3]],
            [6, "vspace", 0, 0, [2, 7]],
            [7, "pitch", 0, 0, [6, 8, 9, null]],
            [8, ["solfege", { value: "sol" }], 0, 0, [7]],
            [9, ["number", { value: 4 }], 0, 0, [7]],
            [10, "newnote", 0, 0, [2, 11, 14, 18]],
            [11, "divide", 0, 0, [10, 12, 13]],
            [12, ["number", { value: 1 }], 0, 0, [11]],
            [13, ["number", { value: 4 }], 0, 0, [11]],
            [14, "vspace", 0, 0, [10, 15]],
            [15, "pitch", 0, 0, [14, 16, 17, null]],
            [16, ["solfege", { value: "la" }], 0, 0, [15]],
            [17, ["number", { value: 4 }], 0, 0, [15]],
            [18, "newnote", 0, 0, [10, 19, 22, 26]],
            [19, "divide", 0, 0, [18, 20, 21]],
            [20, ["number", { value: 1 }], 0, 0, [19]],
            [21, ["number", { value: 4 }], 0, 0, [19]],
            [22, "vspace", 0, 0, [18, 23]],
            [23, "pitch", 0, 0, [22, 24, 25, null]],
            [24, ["solfege", { value: "ti" }], 0, 0, [23]],
            [25, ["number", { value: 4 }], 0, 0, [23]],
            [26, "newnote", 0, 0, [18, 27, 30, null]],
            [27, "divide", 0, 0, [26, 28, 29]],
            [28, ["number", { value: 1 }], 0, 0, [27]],
            [29, ["number", { value: 4 }], 0, 0, [27]],
            [30, "vspace", 0, 0, [26, 31]],
            [31, "pitch", 0, 0, [30, 32, 33, null]],
            [32, ["solfege", { value: "sol" }], 0, 0, [31]],
            [33, ["number", { value: 4 }], 0, 0, [31]],
            [34, "action", 500, 200, [null, 35, 36, null]],
            [35, ["text", { value: "chunk1" }], 0, 0, [34]],
            [36, "newnote", 0, 0, [34, 37, 40, 44]],
            [37, "divide", 0, 0, [36, 38, 39]],
            [38, ["number", { value: 1 }], 0, 0, [37]],
            [39, ["number", { value: 4 }], 0, 0, [37]],
            [40, "vspace", 0, 0, [36, 41]],
            [41, "pitch", 0, 0, [40, 42, 43, null]],
            [42, ["solfege", { value: "ti" }], 0, 0, [41]],
            [43, ["number", { value: 4 }], 0, 0, [41]],
            [44, "newnote", 0, 0, [36, 45, 48, 52]],
            [45, "divide", 0, 0, [44, 46, 47]],
            [46, ["number", { value: 1 }], 0, 0, [45]],
            [47, ["number", { value: 4 }], 0, 0, [45]],
            [48, "vspace", 0, 0, [44, 49]],
            [49, "pitch", 0, 0, [48, 50, 51, null]],
            [50, ["solfege", { value: "do" }], 0, 0, [49]],
            [51, ["number", { value: 4 }], 0, 0, [49]],
            [52, "newnote", 0, 0, [44, 53, 56, null]],
            [53, "divide", 0, 0, [52, 54, 55]],
            [54, ["number", { value: 1 }], 0, 0, [53]],
            [55, ["number", { value: 2 }], 0, 0, [53]],
            [56, "vspace", 0, 0, [52, 57]],
            [57, "pitch", 0, 0, [56, 58, 59, null]],
            [58, ["solfege", { value: "re" }], 0, 0, [57]],
            [59, ["number", { value: 5 }], 0, 0, [57]],
            [60, "action", 800, 200, [null, 61, 62, null]],
            [61, ["text", { value: "chunk2" }], 0, 0, [60]],
            [62, "newnote", 0, 0, [60, 63, 66, 70]],
            [63, "divide", 0, 0, [62, 64, 65]],
            [64, ["number", { value: 1 }], 0, 0, [63]],
            [65, ["number", { value: 8 }], 0, 0, [63]],
            [66, "vspace", 0, 0, [62, 67]],
            [67, "pitch", 0, 0, [66, 68, 69, null]],
            [68, ["solfege", { value: "re" }], 0, 0, [67]],
            [69, ["number", { value: 5 }], 0, 0, [67]],
            [70, "newnote", 0, 0, [62, 71, 74, 78]],
            [71, "divide", 0, 0, [70, 72, 73]],
            [72, ["number", { value: 1 }], 0, 0, [71]],
            [73, ["number", { value: 8 }], 0, 0, [71]],
            [74, "vspace", 0, 0, [70, 75]],
            [75, "pitch", 0, 0, [74, 76, 77, null]],
            [76, ["solfege", { value: "mi" }], 0, 0, [75]],
            [77, ["number", { value: 5 }], 0, 0, [75]],
            [78, "newnote", 0, 0, [70, 79, 82, 86]],
            [79, "divide", 0, 0, [78, 80, 81]],
            [80, ["number", { value: 1 }], 0, 0, [79]],
            [81, ["number", { value: 8 }], 0, 0, [79]],
            [82, "vspace", 0, 0, [78, 83]],
            [83, "pitch", 0, 0, [82, 84, 85, null]],
            [84, ["solfege", { value: "re" }], 0, 0, [83]],
            [85, ["number", { value: 5 }], 0, 0, [83]],
            [86, "newnote", 0, 0, [78, 87, 90, 94]],
            [87, "divide", 0, 0, [86, 88, 89]],
            [88, ["number", { value: 1 }], 0, 0, [87]],
            [89, ["number", { value: 8 }], 0, 0, [87]],
            [90, "vspace", 0, 0, [86, 91]],
            [91, "pitch", 0, 0, [90, 92, 93, null]],
            [92, ["solfege", { value: "do" }], 0, 0, [91]],
            [93, ["number", { value: 5 }], 0, 0, [91]],
            [94, "newnote", 0, 0, [86, 95, 98, 102]],
            [95, "divide", 0, 0, [94, 96, 97]],
            [96, ["number", { value: 1 }], 0, 0, [95]],
            [97, ["number", { value: 4 }], 0, 0, [95]],
            [98, "vspace", 0, 0, [94, 99]],
            [99, "pitch", 0, 0, [98, 100, 101, null]],
            [100, ["solfege", { value: "ti" }], 0, 0, [99]],
            [101, ["number", { value: 5 }], 0, 0, [99]],
            [102, "newnote", 0, 0, [94, 103, 106, null]],
            [103, "divide", 0, 0, [102, 104, 105]],
            [104, ["number", { value: 1 }], 0, 0, [103]],
            [105, ["number", { value: 4 }], 0, 0, [103]],
            [106, "vspace", 0, 0, [102, 107]],
            [107, "pitch", 0, 0, [106, 108, 109, null]],
            [108, ["solfege", { value: "sol" }], 0, 0, [107]],
            [109, ["number", { value: 4 }], 0, 0, [107]],
            [110, "action", 1100, 200, [null, 111, 112, null]],
            [111, ["text", { value: "chunk3" }], 0, 0, [110]],
            [112, "newnote", 0, 0, [110, 113, 116, 120]],
            [113, "divide", 0, 0, [112, 114, 115]],
            [114, ["number", { value: 1 }], 0, 0, [113]],
            [115, ["number", { value: 4 }], 0, 0, [113]],
            [116, "vspace", 0, 0, [112, 117]],
            [117, "pitch", 0, 0, [116, 118, 119, null]],
            [118, ["solfege", { value: "sol" }], 0, 0, [117]],
            [119, ["number", { value: 4 }], 0, 0, [117]],
            [120, "newnote", 0, 0, [112, 121, 124, 128]],
            [121, "divide", 0, 0, [120, 122, 123]],
            [122, ["number", { value: 1 }], 0, 0, [121]],
            [123, ["number", { value: 4 }], 0, 0, [121]],
            [124, "vspace", 0, 0, [120, 125]],
            [125, "pitch", 0, 0, [124, 126, 127, null]],
            [126, ["solfege", { value: "re" }], 0, 0, [125]],
            [127, ["number", { value: 4 }], 0, 0, [125]],
            [128, "newnote", 0, 0, [120, 129, 132, null]],
            [129, "divide", 0, 0, [128, 130, 131]],
            [130, ["number", { value: 1 }], 0, 0, [129]],
            [131, ["number", { value: 4 }], 0, 0, [129]],
            [132, "vspace", 0, 0, [128, 133]],
            [133, "pitch", 0, 0, [132, 134, 135, null]],
            [134, ["solfege", { value: "sol" }], 0, 0, [133]],
            [135, ["number", { value: 4 }], 0, 0, [133]],
            [136, "start", 1400, 200, [null, 137, null]],
            [137, "repeat", 0, 0, [136, 138, 139, 140]],
            [138, ["number", { value: 2 }], 0, 0, [137]],
            [139, ["nameddo", { value: "chunk0" }], 0, 0, [137, null]],
            [140, "repeat", 0, 0, [137, 141, 142, 143]],
            [141, ["number", { value: 2 }], 0, 0, [140]],
            [142, ["nameddo", { value: "chunk1" }], 0, 0, [140, null]],
            [143, "repeat", 0, 0, [140, 144, 145, 146]],
            [144, ["number", { value: 2 }], 0, 0, [143]],
            [145, ["nameddo", { value: "chunk2" }], 0, 0, [143, null]],
            [146, "repeat", 0, 0, [143, 147, 148, null]],
            [147, ["number", { value: 2 }], 0, 0, [146]],
            [148, ["nameddo", { value: "chunk3" }], 0, 0, [146, null]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test Dictionary.
    // Support setValue and getValue.
    // Also support function overloading - setValue and getValue can take different number of arguments.
    test("should generate correct blockList for dictionary operations", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setValue("key", 2);
            await mouse.setValue("do", await mouse.getValue("key"), "solfege");
            await mouse.setValue("re", 3, "solfege");
            await mouse.setValue("mi", 2, "solfege");
            await mouse.setValue("fa", 1, "solfege");
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("do", await mouse.getValue("do", "solfege"));
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("re", await mouse.getValue("re", "solfege"));
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("mi", await mouse.getValue("mi", "solfege"));
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("fa", await mouse.getValue("fa", "solfege"));
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "setDict2", 0, 0, [0, 2, 3, 4]],
            [2, ["text", { value: "key" }], 0, 0, [1]],
            [3, ["number", { value: 2 }], 0, 0, [1]],
            [4, "setDict", 0, 0, [1, 5, 6, 7, 9]],
            [5, ["text", { value: "solfege" }], 0, 0, [4]],
            [6, ["text", { value: "do" }], 0, 0, [4]],
            [7, "getDict2", 0, 0, [4, 8]],
            [8, ["text", { value: "key" }], 0, 0, [7]],
            [9, "setDict", 0, 0, [4, 10, 11, 12, 13]],
            [10, ["text", { value: "solfege" }], 0, 0, [9]],
            [11, ["text", { value: "re" }], 0, 0, [9]],
            [12, ["number", { value: 3 }], 0, 0, [9]],
            [13, "setDict", 0, 0, [9, 14, 15, 16, 17]],
            [14, ["text", { value: "solfege" }], 0, 0, [13]],
            [15, ["text", { value: "mi" }], 0, 0, [13]],
            [16, ["number", { value: 2 }], 0, 0, [13]],
            [17, "setDict", 0, 0, [13, 18, 19, 20, 21]],
            [18, ["text", { value: "solfege" }], 0, 0, [17]],
            [19, ["text", { value: "fa" }], 0, 0, [17]],
            [20, ["number", { value: 1 }], 0, 0, [17]],
            [21, "newnote", 0, 0, [17, 22, 25, 32]],
            [22, "divide", 0, 0, [21, 23, 24]],
            [23, ["number", { value: 1 }], 0, 0, [22]],
            [24, ["number", { value: 4 }], 0, 0, [22]],
            [25, "vspace", 0, 0, [21, 26]],
            [26, "pitch", 0, 0, [25, 27, 28, 31]],
            [27, ["solfege", { value: "do" }], 0, 0, [26]],
            [28, "getDict", 0, 0, [26, 29, 30]],
            [29, ["text", { value: "solfege" }], 0, 0, [28]],
            [30, ["text", { value: "do" }], 0, 0, [28]],
            [31, "vspace", 0, 0, [26, null]],
            [32, "newnote", 0, 0, [21, 33, 36, 43]],
            [33, "divide", 0, 0, [32, 34, 35]],
            [34, ["number", { value: 1 }], 0, 0, [33]],
            [35, ["number", { value: 4 }], 0, 0, [33]],
            [36, "vspace", 0, 0, [32, 37]],
            [37, "pitch", 0, 0, [36, 38, 39, 42]],
            [38, ["solfege", { value: "re" }], 0, 0, [37]],
            [39, "getDict", 0, 0, [37, 40, 41]],
            [40, ["text", { value: "solfege" }], 0, 0, [39]],
            [41, ["text", { value: "re" }], 0, 0, [39]],
            [42, "vspace", 0, 0, [37, null]],
            [43, "newnote", 0, 0, [32, 44, 47, 54]],
            [44, "divide", 0, 0, [43, 45, 46]],
            [45, ["number", { value: 1 }], 0, 0, [44]],
            [46, ["number", { value: 4 }], 0, 0, [44]],
            [47, "vspace", 0, 0, [43, 48]],
            [48, "pitch", 0, 0, [47, 49, 50, 53]],
            [49, ["solfege", { value: "mi" }], 0, 0, [48]],
            [50, "getDict", 0, 0, [48, 51, 52]],
            [51, ["text", { value: "solfege" }], 0, 0, [50]],
            [52, ["text", { value: "mi" }], 0, 0, [50]],
            [53, "vspace", 0, 0, [48, null]],
            [54, "newnote", 0, 0, [43, 55, 58, null]],
            [55, "divide", 0, 0, [54, 56, 57]],
            [56, ["number", { value: 1 }], 0, 0, [55]],
            [57, ["number", { value: 4 }], 0, 0, [55]],
            [58, "vspace", 0, 0, [54, 59]],
            [59, "pitch", 0, 0, [58, 60, 61, 64]],
            [60, ["solfege", { value: "fa" }], 0, 0, [59]],
            [61, "getDict", 0, 0, [59, 62, 63]],
            [62, ["text", { value: "solfege" }], 0, 0, [61]],
            [63, ["text", { value: "fa" }], 0, 0, [61]],
            [64, "vspace", 0, 0, [59, null]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test all Rhythm Blocks.
    test("should generate correct blockList for all rhythm blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("G", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("5", 4);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playHertz(392);
                return mouse.ENDFLOW;
            });
            await mouse.playNote(1 / 4, async () => {
                await mouse.playRest();
                return mouse.ENDFLOW;
            });
            await mouse.dot(1, async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            await mouse.tie(async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            await mouse.multiplyNoteValue(1 / 2, async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            await mouse.swing(1 / 24, 1 / 8, async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            await mouse.playNoteMillis(1000 / (3 / 2), async () => {
                await mouse.playHertz(392);
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "newnote", 0, 0, [0, 2, 5, 9]],
            [2, "divide", 0, 0, [1, 3, 4]],
            [3, ["number", { value: 1 }], 0, 0, [2]],
            [4, ["number", { value: 4 }], 0, 0, [2]],
            [5, "vspace", 0, 0, [1, 6]],
            [6, "pitch", 0, 0, [5, 7, 8, null]],
            [7, ["solfege", { value: "sol" }], 0, 0, [6]],
            [8, ["number", { value: 4 }], 0, 0, [6]],
            [9, "newnote", 0, 0, [1, 10, 13, 17]],
            [10, "divide", 0, 0, [9, 11, 12]],
            [11, ["number", { value: 1 }], 0, 0, [10]],
            [12, ["number", { value: 4 }], 0, 0, [10]],
            [13, "vspace", 0, 0, [9, 14]],
            [14, "pitch", 0, 0, [13, 15, 16, null]],
            [15, ["notename", { value: "G" }], 0, 0, [14]],
            [16, ["number", { value: 4 }], 0, 0, [14]],
            [17, "newnote", 0, 0, [9, 18, 21, 25]],
            [18, "divide", 0, 0, [17, 19, 20]],
            [19, ["number", { value: 1 }], 0, 0, [18]],
            [20, ["number", { value: 4 }], 0, 0, [18]],
            [21, "vspace", 0, 0, [17, 22]],
            [22, "pitch", 0, 0, [21, 23, 24, null]],
            [23, ["solfege", { value: "5" }], 0, 0, [22]],
            [24, ["number", { value: 4 }], 0, 0, [22]],
            [25, "newnote", 0, 0, [17, 26, 29, 32]],
            [26, "divide", 0, 0, [25, 27, 28]],
            [27, ["number", { value: 1 }], 0, 0, [26]],
            [28, ["number", { value: 4 }], 0, 0, [26]],
            [29, "vspace", 0, 0, [25, 30]],
            [30, "hertz", 0, 0, [29, 31, null]],
            [31, ["number", { value: 392 }], 0, 0, [30]],
            [32, "newnote", 0, 0, [25, 33, 36, 38]],
            [33, "divide", 0, 0, [32, 34, 35]],
            [34, ["number", { value: 1 }], 0, 0, [33]],
            [35, ["number", { value: 4 }], 0, 0, [33]],
            [36, "vspace", 0, 0, [32, 37]],
            [37, "rest2", 0, 0, [36, null]],
            [38, "rhythmicdot2", 0, 0, [32, 39, 40, 48]],
            [39, ["number", { value: 1 }], 0, 0, [38]],
            [40, "newnote", 0, 0, [38, 41, 44, null]],
            [41, "divide", 0, 0, [40, 42, 43]],
            [42, ["number", { value: 1 }], 0, 0, [41]],
            [43, ["number", { value: 4 }], 0, 0, [41]],
            [44, "vspace", 0, 0, [40, 45]],
            [45, "pitch", 0, 0, [44, 46, 47, null]],
            [46, ["solfege", { value: "sol" }], 0, 0, [45]],
            [47, ["number", { value: 4 }], 0, 0, [45]],
            [48, "tie", 0, 0, [38, 49, 65]],
            [49, "newnote", 0, 0, [48, 50, 53, 57]],
            [50, "divide", 0, 0, [49, 51, 52]],
            [51, ["number", { value: 1 }], 0, 0, [50]],
            [52, ["number", { value: 4 }], 0, 0, [50]],
            [53, "vspace", 0, 0, [49, 54]],
            [54, "pitch", 0, 0, [53, 55, 56, null]],
            [55, ["solfege", { value: "sol" }], 0, 0, [54]],
            [56, ["number", { value: 4 }], 0, 0, [54]],
            [57, "newnote", 0, 0, [49, 58, 61, null]],
            [58, "divide", 0, 0, [57, 59, 60]],
            [59, ["number", { value: 1 }], 0, 0, [58]],
            [60, ["number", { value: 4 }], 0, 0, [58]],
            [61, "vspace", 0, 0, [57, 62]],
            [62, "pitch", 0, 0, [61, 63, 64, null]],
            [63, ["solfege", { value: "sol" }], 0, 0, [62]],
            [64, ["number", { value: 4 }], 0, 0, [62]],
            [65, "multiplybeatfactor", 0, 0, [48, 66, 69, 78]],
            [66, "divide", 0, 0, [65, 67, 68]],
            [67, ["number", { value: 1 }], 0, 0, [66]],
            [68, ["number", { value: 2 }], 0, 0, [66]],
            [69, "vspace", 0, 0, [65, 70]],
            [70, "newnote", 0, 0, [69, 71, 74, null]],
            [71, "divide", 0, 0, [70, 72, 73]],
            [72, ["number", { value: 1 }], 0, 0, [71]],
            [73, ["number", { value: 4 }], 0, 0, [71]],
            [74, "vspace", 0, 0, [70, 75]],
            [75, "pitch", 0, 0, [74, 76, 77, null]],
            [76, ["solfege", { value: "sol" }], 0, 0, [75]],
            [77, ["number", { value: 4 }], 0, 0, [75]],
            [78, "newswing2", 0, 0, [65, 79, 82, 85, 103]],
            [79, "divide", 0, 0, [78, 80, 81]],
            [80, ["number", { value: 1 }], 0, 0, [79]],
            [81, ["number", { value: 24 }], 0, 0, [79]],
            [82, "divide", 0, 0, [78, 83, 84]],
            [83, ["number", { value: 1 }], 0, 0, [82]],
            [84, ["number", { value: 8 }], 0, 0, [82]],
            [85, "vspace", 0, 0, [78, 86]],
            [86, "vspace", 0, 0, [85, 87]],
            [87, "newnote", 0, 0, [86, 88, 91, 95]],
            [88, "divide", 0, 0, [87, 89, 90]],
            [89, ["number", { value: 1 }], 0, 0, [88]],
            [90, ["number", { value: 4 }], 0, 0, [88]],
            [91, "vspace", 0, 0, [87, 92]],
            [92, "pitch", 0, 0, [91, 93, 94, null]],
            [93, ["solfege", { value: "sol" }], 0, 0, [92]],
            [94, ["number", { value: 4 }], 0, 0, [92]],
            [95, "newnote", 0, 0, [87, 96, 99, null]],
            [96, "divide", 0, 0, [95, 97, 98]],
            [97, ["number", { value: 1 }], 0, 0, [96]],
            [98, ["number", { value: 4 }], 0, 0, [96]],
            [99, "vspace", 0, 0, [95, 100]],
            [100, "pitch", 0, 0, [99, 101, 102, null]],
            [101, ["solfege", { value: "sol" }], 0, 0, [100]],
            [102, ["number", { value: 4 }], 0, 0, [100]],
            [103, "osctime", 0, 0, [78, 104, 109, null]],
            [104, "divide", 0, 0, [103, 105, 106]],
            [105, ["number", { value: 1000 }], 0, 0, [104]],
            [106, "divide", 0, 0, [104, 107, 108]],
            [107, ["number", { value: 3 }], 0, 0, [106]],
            [108, ["number", { value: 2 }], 0, 0, [106]],
            [109, "vspace", 0, 0, [103, 110]],
            [110, "vspace", 0, 0, [109, 111]],
            [111, "hertz", 0, 0, [110, 112, null]],
            [112, ["number", { value: 392 }], 0, 0, [111]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test all Flow Blocks.
    test("should generate correct blockList for all flow blocks", () => {
        const code = `
        new Mouse(async mouse => {
            if (true) {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
            } else {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                await mouse.playNote(1 / 6, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
            }
            while (1000) {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                break;
            }
            while (1000) {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
            }
            do {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
            } while (true);
            switch (1) {
                case 1:
                    await mouse.playNote(1 / 4, async () => {
                        await mouse.playPitch("sol", 4);
                        return mouse.ENDFLOW;
                    });
                    break;
                    break;
                    break;
                default:
                    await mouse.playNote(1 / 4, async () => {
                        await mouse.playPitch("5", 4);
                        return mouse.ENDFLOW;
                    });
            }
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "ifthenelse", 0, 0, [0, 2, 3, 27, 43]],
            [2, ["boolean", { value: true }], 0, 0, [1]],
            [3, "newnote", 0, 0, [1, 4, 7, 11]],
            [4, "divide", 0, 0, [3, 5, 6]],
            [5, ["number", { value: 1 }], 0, 0, [4]],
            [6, ["number", { value: 4 }], 0, 0, [4]],
            [7, "vspace", 0, 0, [3, 8]],
            [8, "pitch", 0, 0, [7, 9, 10, null]],
            [9, ["solfege", { value: "sol" }], 0, 0, [8]],
            [10, ["number", { value: 4 }], 0, 0, [8]],
            [11, "newnote", 0, 0, [3, 12, 15, 19]],
            [12, "divide", 0, 0, [11, 13, 14]],
            [13, ["number", { value: 1 }], 0, 0, [12]],
            [14, ["number", { value: 4 }], 0, 0, [12]],
            [15, "vspace", 0, 0, [11, 16]],
            [16, "pitch", 0, 0, [15, 17, 18, null]],
            [17, ["solfege", { value: "sol" }], 0, 0, [16]],
            [18, ["number", { value: 4 }], 0, 0, [16]],
            [19, "newnote", 0, 0, [11, 20, 23, null]],
            [20, "divide", 0, 0, [19, 21, 22]],
            [21, ["number", { value: 1 }], 0, 0, [20]],
            [22, ["number", { value: 4 }], 0, 0, [20]],
            [23, "vspace", 0, 0, [19, 24]],
            [24, "pitch", 0, 0, [23, 25, 26, null]],
            [25, ["solfege", { value: "sol" }], 0, 0, [24]],
            [26, ["number", { value: 4 }], 0, 0, [24]],
            [27, "newnote", 0, 0, [1, 28, 31, 35]],
            [28, "divide", 0, 0, [27, 29, 30]],
            [29, ["number", { value: 1 }], 0, 0, [28]],
            [30, ["number", { value: 4 }], 0, 0, [28]],
            [31, "vspace", 0, 0, [27, 32]],
            [32, "pitch", 0, 0, [31, 33, 34, null]],
            [33, ["solfege", { value: "sol" }], 0, 0, [32]],
            [34, ["number", { value: 4 }], 0, 0, [32]],
            [35, "newnote", 0, 0, [27, 36, 39, null]],
            [36, "divide", 0, 0, [35, 37, 38]],
            [37, ["number", { value: 1 }], 0, 0, [36]],
            [38, ["number", { value: 6 }], 0, 0, [36]],
            [39, "vspace", 0, 0, [35, 40]],
            [40, "pitch", 0, 0, [39, 41, 42, null]],
            [41, ["solfege", { value: "sol" }], 0, 0, [40]],
            [42, ["number", { value: 4 }], 0, 0, [40]],
            [43, "forever", 0, 0, [1, 44, 53]],
            [44, "newnote", 0, 0, [43, 45, 48, 52]],
            [45, "divide", 0, 0, [44, 46, 47]],
            [46, ["number", { value: 1 }], 0, 0, [45]],
            [47, ["number", { value: 4 }], 0, 0, [45]],
            [48, "vspace", 0, 0, [44, 49]],
            [49, "pitch", 0, 0, [48, 50, 51, null]],
            [50, ["solfege", { value: "sol" }], 0, 0, [49]],
            [51, ["number", { value: 4 }], 0, 0, [49]],
            [52, "break", 0, 0, [44, null]],
            [53, "forever", 0, 0, [43, 54, 62]],
            [54, "newnote", 0, 0, [53, 55, 58, null]],
            [55, "divide", 0, 0, [54, 56, 57]],
            [56, ["number", { value: 1 }], 0, 0, [55]],
            [57, ["number", { value: 4 }], 0, 0, [55]],
            [58, "vspace", 0, 0, [54, 59]],
            [59, "pitch", 0, 0, [58, 60, 61, null]],
            [60, ["solfege", { value: "sol" }], 0, 0, [59]],
            [61, ["number", { value: 4 }], 0, 0, [59]],
            [62, "until", 0, 0, [53, 63, 65, 73]],
            [63, "not", 0, 0, [62, 64]],
            [64, ["boolean", { value: true }], 0, 0, [63]],
            [65, "newnote", 0, 0, [62, 66, 69, null]],
            [66, "divide", 0, 0, [65, 67, 68]],
            [67, ["number", { value: 1 }], 0, 0, [66]],
            [68, ["number", { value: 4 }], 0, 0, [66]],
            [69, "vspace", 0, 0, [65, 70]],
            [70, "pitch", 0, 0, [69, 71, 72, null]],
            [71, ["solfege", { value: "sol" }], 0, 0, [70]],
            [72, ["number", { value: 4 }], 0, 0, [70]],
            [73, "switch", 0, 0, [62, 74, 75, null]],
            [74, ["number", { value: 1 }], 0, 0, [73]],
            [75, "case", 0, 0, [73, 76, 77, 87]],
            [76, ["number", { value: 1 }], 0, 0, [75]],
            [77, "newnote", 0, 0, [75, 78, 81, 85]],
            [78, "divide", 0, 0, [77, 79, 80]],
            [79, ["number", { value: 1 }], 0, 0, [78]],
            [80, ["number", { value: 4 }], 0, 0, [78]],
            [81, "vspace", 0, 0, [77, 82]],
            [82, "pitch", 0, 0, [81, 83, 84, null]],
            [83, ["solfege", { value: "sol" }], 0, 0, [82]],
            [84, ["number", { value: 4 }], 0, 0, [82]],
            [85, "break", 0, 0, [77, 86]],
            [86, "break", 0, 0, [85, null]],
            [87, "defaultcase", 0, 0, [75, 88, null]],
            [88, "newnote", 0, 0, [87, 89, 92, null]],
            [89, "divide", 0, 0, [88, 90, 91]],
            [90, ["number", { value: 1 }], 0, 0, [89]],
            [91, ["number", { value: 4 }], 0, 0, [89]],
            [92, "vspace", 0, 0, [88, 93]],
            [93, "pitch", 0, 0, [92, 94, 95, null]],
            [94, ["solfege", { value: "5" }], 0, 0, [93]],
            [95, ["number", { value: 4 }], 0, 0, [93]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // The `until` block repeats while its condition is false, so a JS
    // `do { ... } while (test)` imports as `until (!test)`. A test that is
    // already negated collapses so a blocks -> JS -> blocks round-trip is stable.
    test("should import do-while as until with a collapsed negated condition", () => {
        const code = `
        new Mouse(async mouse => {
            do {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
            } while (!(2 < 1));
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "until", 0, 0, [0, 2, 5, null]],
            [2, "less", 0, 0, [1, 3, 4]],
            [3, ["number", { value: 2 }], 0, 0, [2]],
            [4, ["number", { value: 1 }], 0, 0, [2]],
            [5, "newnote", 0, 0, [1, 6, 9, null]],
            [6, "divide", 0, 0, [5, 7, 8]],
            [7, ["number", { value: 1 }], 0, 0, [6]],
            [8, ["number", { value: 4 }], 0, 0, [6]],
            [9, "vspace", 0, 0, [5, 10]],
            [10, "pitch", 0, 0, [9, 11, 12, null]],
            [11, ["solfege", { value: "sol" }], 0, 0, [10]],
            [12, ["number", { value: 4 }], 0, 0, [10]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test all Meter Blocks.
    test("should generate correct blockList for all meter blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setMeter(4, 1 / 4);
            mouse.PICKUP = 0 / 4;
            await mouse.setBPM(90, 1 / 4);
            await mouse.setMasterBPM(90, 1 / 4);
            await mouse.onEveryNoteDo("action");
            await mouse.setNoClock(async () => {
                await mouse.onStrongBeatDo(mouse.BEATCOUNT, "action");
                await mouse.onStrongBeatDo(mouse.MEASURECOUNT, "action");
                await mouse.onStrongBeatDo(mouse.BPM, "action");
                await mouse.onStrongBeatDo(mouse.BEATFACTOR, "action");
                await mouse.onEveryBeatDo("action");
                await mouse.onWeakBeatDo("action");
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "meter", 0, 0, [0, 2, 3, 6]],
            [2, ["number", { value: 4 }], 0, 0, [1]],
            [3, "divide", 0, 0, [1, 4, 5]],
            [4, ["number", { value: 1 }], 0, 0, [3]],
            [5, ["number", { value: 4 }], 0, 0, [3]],
            [6, "vspace", 0, 0, [1, 7]],
            [7, "pickup", 0, 0, [6, 8, 11]],
            [8, "divide", 0, 0, [7, 9, 10]],
            [9, ["number", { value: 0 }], 0, 0, [8]],
            [10, ["number", { value: 4 }], 0, 0, [8]],
            [11, "vspace", 0, 0, [7, 12]],
            [12, "setbpm3", 0, 0, [11, 13, 14, 17]],
            [13, ["number", { value: 90 }], 0, 0, [12]],
            [14, "divide", 0, 0, [12, 15, 16]],
            [15, ["number", { value: 1 }], 0, 0, [14]],
            [16, ["number", { value: 4 }], 0, 0, [14]],
            [17, "vspace", 0, 0, [12, 18]],
            [18, "setmasterbpm2", 0, 0, [17, 19, 20, 23]],
            [19, ["number", { value: 90 }], 0, 0, [18]],
            [20, "divide", 0, 0, [18, 21, 22]],
            [21, ["number", { value: 1 }], 0, 0, [20]],
            [22, ["number", { value: 4 }], 0, 0, [20]],
            [23, "vspace", 0, 0, [18, 24]],
            [24, "everybeatdo", 0, 0, [23, 25, 26]],
            [25, ["text", { value: "action" }], 0, 0, [24]],
            [26, "drift", 0, 0, [24, 27, null]],
            [27, "onbeatdo", 0, 0, [26, 28, 29, 30]],
            [28, "beatvalue", 0, 0, [27]],
            [29, ["text", { value: "action" }], 0, 0, [27]],
            [30, "onbeatdo", 0, 0, [27, 31, 32, 33]],
            [31, "nopValueBlock", 0, 0, [30]],
            [32, ["text", { value: "action" }], 0, 0, [30]],
            [33, "onbeatdo", 0, 0, [30, 34, 35, 36]],
            [34, "bpmfactor", 0, 0, [33]],
            [35, ["text", { value: "action" }], 0, 0, [33]],
            [36, "onbeatdo", 0, 0, [33, 37, 38, 39]],
            [37, "beatfactor", 0, 0, [36]],
            [38, ["text", { value: "action" }], 0, 0, [36]],
            [39, "everybeatdonew", 0, 0, [36, 40, 41]],
            [40, ["text", { value: "action" }], 0, 0, [39]],
            [41, "offbeatdo", 0, 0, [39, 42, null]],
            [42, ["text", { value: "action" }], 0, 0, [41]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    test("should keep microtonal note names as note names", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.playPitch("^C", 4);
            await mouse.playPitch("vvD♭", 4);
            await mouse.playPitch("^sol", 4);
            await mouse.playPitch("E♯", 4);
            await mouse.playPitch("C𝄪", 4);
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);

        expect(blockList).toEqual([
            [0, "start", 200, 200, [null, 1, null]],
            [1, "pitch", 0, 0, [0, 2, 3, 4]],
            [2, ["notename", { value: "^C" }], 0, 0, [1]],
            [3, ["number", { value: 4 }], 0, 0, [1]],
            [4, "pitch", 0, 0, [1, 5, 6, 7]],
            [5, ["notename", { value: "vvD♭" }], 0, 0, [4]],
            [6, ["number", { value: 4 }], 0, 0, [4]],
            [7, "pitch", 0, 0, [4, 8, 9, 10]],
            [8, ["solfege", { value: "^sol" }], 0, 0, [7]],
            [9, ["number", { value: 4 }], 0, 0, [7]],
            [10, "pitch", 0, 0, [7, 11, 12, 13]],
            [11, ["notename", { value: "E♯" }], 0, 0, [10]],
            [12, ["number", { value: 4 }], 0, 0, [10]],
            [13, "pitch", 0, 0, [10, 14, 15, null]],
            [14, ["notename", { value: "C𝄪" }], 0, 0, [13]],
            [15, ["number", { value: 4 }], 0, 0, [13]]
        ]);
    });

    test("should convert a pitch that isn't a note name literal", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.playPitch(pitch, 4);
            await mouse.playPitch(box1 + 1, 4);
            await mouse.playPitch(5, 4);
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);

        expect(blockList).toEqual([
            [0, "start", 200, 200, [null, 1, null]],
            [1, "pitch", 0, 0, [0, 2, 3, 4]],
            [2, ["namedbox", { value: "pitch" }], 0, 0, [1]],
            [3, ["number", { value: 4 }], 0, 0, [1]],
            [4, "pitch", 0, 0, [1, 5, 8, 9]],
            [5, "plus", 0, 0, [4, 6, 7]],
            [6, ["namedbox", { value: "box1" }], 0, 0, [5]],
            [7, ["number", { value: 1 }], 0, 0, [5]],
            [8, ["number", { value: 4 }], 0, 0, [4]],
            [9, "vspace", 0, 0, [4, 10]],
            [10, "pitch", 0, 0, [9, 11, 12, null]],
            [11, ["number", { value: 5 }], 0, 0, [10]],
            [12, ["number", { value: 4 }], 0, 0, [10]]
        ]);
    });

    test("should convert the current meter getter", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.onStrongBeatDo(mouse.CURRENTMETER, "action");
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);

        expect(blockList).toEqual([
            [0, "start", 200, 200, [null, 1, null]],
            [1, "onbeatdo", 0, 0, [0, 2, 3, null]],
            [2, "currentmeter", 0, 0, [1]],
            [3, ["text", { value: "action" }], 0, 0, [1]]
        ]);
    });

    test("should convert heading, key, and note volume getters", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.onStrongBeatDo(mouse.HEADING, "action");
            await mouse.onStrongBeatDo(mouse.CURRENTKEY, "action");
            await mouse.onStrongBeatDo(mouse.MASTERVOLUME, "action");
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);

        expect(blockList).toEqual([
            [0, "start", 200, 200, [null, 1, null]],
            [1, "onbeatdo", 0, 0, [0, 2, 3, 4]],
            [2, "heading", 0, 0, [1]],
            [3, ["text", { value: "action" }], 0, 0, [1]],
            [4, "onbeatdo", 0, 0, [1, 5, 6, 7]],
            [5, "key", 0, 0, [4]],
            [6, ["text", { value: "action" }], 0, 0, [4]],
            [7, "onbeatdo", 0, 0, [4, 8, 9, null]],
            [8, "notevolumefactor", 0, 0, [7]],
            [9, ["text", { value: "action" }], 0, 0, [7]]
        ]);
    });

    // Test all Pitch Blocks.
    test("should generate correct blockList for all pitch blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.playPitch("sol", 4);
            await mouse.playPitch("G", 4);
            await mouse.stepPitch(1);
            await mouse.playNthModalPitch(4, 4);
            await mouse.playPitchNumber(7);
            await mouse.setAccidental("sharp ♯", async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            await mouse.playHertz(392);
            await mouse.setScalarTranspose(0 + 0 * mouse.MODELENGTH, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setSemitoneTranspose(1 + 0 * 12, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setSemitoneTranspose(50 / 100, async () => {
                await mouse.playNote(1 / 4, async () => {
                    await mouse.playPitch("sol", 4);
                    return mouse.ENDFLOW;
                });
                return mouse.ENDFLOW;
            });
            await mouse.setRegister(0);
            await mouse.invert("sol", 4, "even", async () => {
                await mouse.setPitchNumberOffset("C", 4);
                await mouse.setPitchNumberOffset("C", -1);
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "pitch", 0, 0, [0, 2, 3, 4]],
            [2, ["solfege", { value: "sol" }], 0, 0, [1]],
            [3, ["number", { value: 4 }], 0, 0, [1]],
            [4, "pitch", 0, 0, [1, 5, 6, 7]],
            [5, ["notename", { value: "G" }], 0, 0, [4]],
            [6, ["number", { value: 4 }], 0, 0, [4]],
            [7, "steppitch", 0, 0, [4, 8, 9]],
            [8, ["number", { value: 1 }], 0, 0, [7]],
            [9, "nthmodalpitch", 0, 0, [7, 10, 11, 12]],
            [10, ["number", { value: 4 }], 0, 0, [9]],
            [11, ["number", { value: 4 }], 0, 0, [9]],
            [12, "pitchnumber", 0, 0, [9, 13, 14]],
            [13, ["number", { value: 7 }], 0, 0, [12]],
            [14, "accidental", 0, 0, [12, 15, 16, 24]],
            [15, ["accidentalname", { value: "sharp ♯" }], 0, 0, [14]],
            [16, "newnote", 0, 0, [14, 17, 20, null]],
            [17, "divide", 0, 0, [16, 18, 19]],
            [18, ["number", { value: 1 }], 0, 0, [17]],
            [19, ["number", { value: 4 }], 0, 0, [17]],
            [20, "vspace", 0, 0, [16, 21]],
            [21, "pitch", 0, 0, [20, 22, 23, null]],
            [22, ["solfege", { value: "sol" }], 0, 0, [21]],
            [23, ["number", { value: 4 }], 0, 0, [21]],
            [24, "hertz", 0, 0, [14, 25, 26]],
            [25, ["number", { value: 392 }], 0, 0, [24]],
            [26, "setscalartransposition", 0, 0, [24, 27, null, 32]],
            [27, "plus", 0, 0, [26, 28, 29]],
            [28, ["number", { value: 0 }], 0, 0, [27]],
            [29, "multiply", 0, 0, [27, 30, 31]],
            [30, ["number", { value: 0 }], 0, 0, [29]],
            [31, "modelength", 0, 0, [29]],
            [32, "settransposition", 0, 0, [26, 33, null, 38]],
            [33, "plus", 0, 0, [32, 34, 35]],
            [34, ["number", { value: 1 }], 0, 0, [33]],
            [35, "multiply", 0, 0, [33, 36, 37]],
            [36, ["number", { value: 0 }], 0, 0, [35]],
            [37, ["number", { value: 12 }], 0, 0, [35]],
            [38, "settransposition", 0, 0, [32, 39, 42, 51]],
            [39, "divide", 0, 0, [38, 40, 41]],
            [40, ["number", { value: 50 }], 0, 0, [39]],
            [41, ["number", { value: 100 }], 0, 0, [39]],
            [42, "vspace", 0, 0, [38, 43]],
            [43, "newnote", 0, 0, [42, 44, 47, null]],
            [44, "divide", 0, 0, [43, 45, 46]],
            [45, ["number", { value: 1 }], 0, 0, [44]],
            [46, ["number", { value: 4 }], 0, 0, [44]],
            [47, "vspace", 0, 0, [43, 48]],
            [48, "pitch", 0, 0, [47, 49, 50, null]],
            [49, ["solfege", { value: "sol" }], 0, 0, [48]],
            [50, ["number", { value: 4 }], 0, 0, [48]],
            [51, "register", 0, 0, [38, 52, 53]],
            [52, ["number", { value: 0 }], 0, 0, [51]],
            [53, "invert1", 0, 0, [51, 54, 55, 56, 57, null]],
            [54, ["solfege", { value: "sol" }], 0, 0, [53]],
            [55, ["number", { value: 4 }], 0, 0, [53]],
            [56, ["invertmode", { value: "even" }], 0, 0, [53]],
            [57, "setpitchnumberoffset", 0, 0, [53, 58, 59, 60]],
            [58, ["notename", { value: "C" }], 0, 0, [57]],
            [59, ["number", { value: 4 }], 0, 0, [57]],
            [60, "setpitchnumberoffset", 0, 0, [57, 61, 62, null]],
            [61, ["notename", { value: "C" }], 0, 0, [60]],
            [62, "neg", 0, 0, [60, 63]],
            [63, ["number", { value: 1 }], 0, 0, [62]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test that accidental and invert get their picker blocks back, with any value they can pick.
    test("should use picker blocks for accidental and invert values", () => {
        const argumentOf = (call, parentName, nth) => {
            const code = `
            new Mouse(async mouse => {
                await mouse.${call}, async () => {
                    return mouse.ENDFLOW;
                });
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;
            const AST = acorn.parse(code, { ecmaVersion: 2020 });
            const blockList = AST2BlockList.toBlockList(AST, config);
            const parent = blockList.find(block => block[1] === parentName);
            return blockList[parent[4][nth]][1];
        };
        const accidental = arg => argumentOf(`setAccidental(${arg}`, "accidental", 1);
        const invert = arg => argumentOf(`invert("sol", 4, ${arg}`, "invert1", 3);

        for (const value of ["double sharp 𝄪", "sharp ♯", "natural ♮", "flat ♭", "double flat 𝄫"]) {
            expect(accidental(`"${value}"`)).toEqual(["accidentalname", { value }]);
        }
        for (const value of ["even", "odd", "scalar"]) {
            expect(invert(`"${value}"`)).toEqual(["invertmode", { value }]);
        }

        // The pickers can't show other values, so those stay in a text block.
        expect(accidental('"sharp"')).toEqual(["text", { value: "sharp" }]);
        expect(invert('"sideways"')).toEqual(["text", { value: "sideways" }]);
    });

    // Test all Interval Blocks.
    test("should generate correct blockList for all interval blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setKey("C", "major");
            await mouse.setScalarInterval(5, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setSemitoneInterval(4 + 0 * 12, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setSemitoneInterval("major 3" + 0 * 12, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setTemperament("equal", "C", 4);
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "setkey2", 0, 0, [0, 2, 3, 4]],
            [2, ["notename", { value: "C" }], 0, 0, [1]],
            [3, ["modename", { value: "major" }], 0, 0, [1]],
            [4, "interval", 0, 0, [1, 5, null, 6]],
            [5, ["number", { value: 5 }], 0, 0, [4]],
            [6, "semitoneinterval", 0, 0, [4, 7, null, 12]],
            [7, "plus", 0, 0, [6, 8, 9]],
            [8, ["number", { value: 4 }], 0, 0, [7]],
            [9, "multiply", 0, 0, [7, 10, 11]],
            [10, ["number", { value: 0 }], 0, 0, [9]],
            [11, ["number", { value: 12 }], 0, 0, [9]],
            [12, "semitoneinterval", 0, 0, [6, 13, null, 18]],
            [13, "plus", 0, 0, [12, 14, 15]],
            [14, ["intervalname", { value: "major 3" }], 0, 0, [13]],
            [15, "multiply", 0, 0, [13, 16, 17]],
            [16, ["number", { value: 0 }], 0, 0, [15]],
            [17, ["number", { value: 12 }], 0, 0, [15]],
            [18, "settemperament", 0, 0, [12, 19, 20, 21, null]],
            [19, ["temperamentname", { value: "equal" }], 0, 0, [18]],
            [20, ["notename", { value: "C" }], 0, 0, [18]],
            [21, ["number", { value: 4 }], 0, 0, [18]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test all Tone Blocks.
    test("should generate correct blockList for all tone blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setInstrument("electronic synth", async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doVibrato(5, 1 / 16, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doChorus(1.5, 3.5, 70, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doPhaser(0.5, 3, 392, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doTremolo(10, 50, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doDistortion(40, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doHarmonic(1, async () => {
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "settimbre", 0, 0, [0, 2, null, 3]],
            [2, ["voicename", { value: "electronic synth" }], 0, 0, [1]],
            [3, "vibrato", 0, 0, [1, 4, 5, null, 8]],
            [4, ["number", { value: 5 }], 0, 0, [3]],
            [5, "divide", 0, 0, [3, 6, 7]],
            [6, ["number", { value: 1 }], 0, 0, [5]],
            [7, ["number", { value: 16 }], 0, 0, [5]],
            [8, "chorus", 0, 0, [3, 9, 10, 11, null, 12]],
            [9, ["number", { value: 1.5 }], 0, 0, [8]],
            [10, ["number", { value: 3.5 }], 0, 0, [8]],
            [11, ["number", { value: 70 }], 0, 0, [8]],
            [12, "phaser", 0, 0, [8, 13, 14, 15, null, 16]],
            [13, ["number", { value: 0.5 }], 0, 0, [12]],
            [14, ["number", { value: 3 }], 0, 0, [12]],
            [15, ["number", { value: 392 }], 0, 0, [12]],
            [16, "tremolo", 0, 0, [12, 17, 18, null, 19]],
            [17, ["number", { value: 10 }], 0, 0, [16]],
            [18, ["number", { value: 50 }], 0, 0, [16]],
            [19, "dis", 0, 0, [16, 20, null, 21]],
            [20, ["number", { value: 40 }], 0, 0, [19]],
            [21, "harmonic2", 0, 0, [19, 22, null, null]],
            [22, ["number", { value: 1 }], 0, 0, [21]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    // Test all Ornament, Volume, and Drums Blocks.
    test("should generate correct blockList for all Ornament, Volume, and Drums blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setStaccato(1 / 32, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setSlur(1 / 16, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doNeighbor(1, 1 / 16, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doCrescendo(5, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.doDecrescendo(5, async () => {
                return mouse.ENDFLOW;
            });
            await mouse.setRelativeVolume(25, async () => {
                return mouse.ENDFLOW;
            });
            mouse.MASTERVOLUME = 50;
            mouse.PANNING = 0;
            await mouse.setSynthVolume("electronic synth", 50);
            await mouse.setSynthVolume("kick drum", 50);
            await mouse.playDrum("kick drum");
            await mouse.playDrum("duck");
            await mouse.mapPitchToDrum("kick drum", async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "newstaccato", 0, 0, [0, 2, null, 5]],
            [2, "divide", 0, 0, [1, 3, 4]],
            [3, ["number", { value: 1 }], 0, 0, [2]],
            [4, ["number", { value: 32 }], 0, 0, [2]],
            [5, "newslur", 0, 0, [1, 6, null, 9]],
            [6, "divide", 0, 0, [5, 7, 8]],
            [7, ["number", { value: 1 }], 0, 0, [6]],
            [8, ["number", { value: 16 }], 0, 0, [6]],
            [9, "neighbor2", 0, 0, [5, 10, 11, null, 14]],
            [10, ["number", { value: 1 }], 0, 0, [9]],
            [11, "divide", 0, 0, [9, 12, 13]],
            [12, ["number", { value: 1 }], 0, 0, [11]],
            [13, ["number", { value: 16 }], 0, 0, [11]],
            [14, "crescendo", 0, 0, [9, 15, null, 16]],
            [15, ["number", { value: 5 }], 0, 0, [14]],
            [16, "decrescendo", 0, 0, [14, 17, null, 18]],
            [17, ["number", { value: 5 }], 0, 0, [16]],
            [18, "articulation", 0, 0, [16, 19, null, 20]],
            [19, ["number", { value: 25 }], 0, 0, [18]],
            [20, "setnotevolume", 0, 0, [18, 21, 22]],
            [21, ["number", { value: 50 }], 0, 0, [20]],
            [22, "setpanning", 0, 0, [20, 23, 24]],
            [23, ["number", { value: 0 }], 0, 0, [22]],
            [24, "setsynthvolume", 0, 0, [22, 25, 26, 27]],
            [25, ["voicename", { value: "electronic synth" }], 0, 0, [24]],
            [26, ["number", { value: 50 }], 0, 0, [24]],
            [27, "setsynthvolume", 0, 0, [24, 28, 29, 30]],
            [28, ["voicename", { value: "kick drum" }], 0, 0, [27]],
            [29, ["number", { value: 50 }], 0, 0, [27]],
            [30, "playdrum", 0, 0, [27, 31, 32]],
            [31, ["drumname", { value: "kick drum" }], 0, 0, [30]],
            [32, "playdrum", 0, 0, [30, 33, 34]],
            [33, ["drumname", { value: "duck" }], 0, 0, [32]],
            [34, "mapdrum", 0, 0, [32, 35, 36, null]],
            [35, ["drumname", { value: "kick drum" }], 0, 0, [34]],
            [36, "pitch", 0, 0, [34, 37, 38, null]],
            [37, ["solfege", { value: "sol" }], 0, 0, [36]],
            [38, ["number", { value: 4 }], 0, 0, [36]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    test("should import set drum with a drum name block, not an effects name block", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.setDrum("kick drum", async () => {
                await mouse.playPitch("sol", 4);
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);
        const setDrum = blockList.find(b => b[1] === "setdrum");
        const nameBlock = blockList[setDrum[4][1]];

        expect(nameBlock[1]).toEqual(["drumname", { value: "kick drum" }]);
    });

    // Test all Graphics and Pen Blocks.
    test("should generate correct blockList for all Graphics and Pen blocks", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.goForward(100);
            await mouse.goBackward(100);
            await mouse.turnLeft(90);
            await mouse.turnRight(90);
            await mouse.setXY(0, 0);
            await mouse.setHeading(0);
            await mouse.drawArc(90, 100);
            await mouse.setBezierControlPoint1(100, 75);
            await mouse.setBezierControlPoint2(100, 25);
            await mouse.drawBezier(0, 100);
            await mouse.clear();
            await mouse.scrollXY(100, 0);
            await mouse.setColor(0);
            await mouse.setGrey(100);
            await mouse.setShade(50);
            await mouse.setHue(80);
            await mouse.setTranslucency(50);
            await mouse.setPensize(5);
            await mouse.penUp();
            await mouse.penDown();
            await mouse.fillBackground();
            await mouse.setFont("sans-serif");
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "forward", 0, 0, [0, 2, 3]],
            [2, ["number", { value: 100 }], 0, 0, [1]],
            [3, "back", 0, 0, [1, 4, 5]],
            [4, ["number", { value: 100 }], 0, 0, [3]],
            [5, "left", 0, 0, [3, 6, 7]],
            [6, ["number", { value: 90 }], 0, 0, [5]],
            [7, "right", 0, 0, [5, 8, 9]],
            [8, ["number", { value: 90 }], 0, 0, [7]],
            [9, "setxy", 0, 0, [7, 10, 11, 12]],
            [10, ["number", { value: 0 }], 0, 0, [9]],
            [11, ["number", { value: 0 }], 0, 0, [9]],
            [12, "setheading", 0, 0, [9, 13, 14]],
            [13, ["number", { value: 0 }], 0, 0, [12]],
            [14, "arc", 0, 0, [12, 15, 16, 17]],
            [15, ["number", { value: 90 }], 0, 0, [14]],
            [16, ["number", { value: 100 }], 0, 0, [14]],
            [17, "controlpoint1", 0, 0, [14, 18, 19, 20]],
            [18, ["number", { value: 100 }], 0, 0, [17]],
            [19, ["number", { value: 75 }], 0, 0, [17]],
            [20, "controlpoint2", 0, 0, [17, 21, 22, 23]],
            [21, ["number", { value: 100 }], 0, 0, [20]],
            [22, ["number", { value: 25 }], 0, 0, [20]],
            [23, "bezier", 0, 0, [20, 24, 25, 26]],
            [24, ["number", { value: 0 }], 0, 0, [23]],
            [25, ["number", { value: 100 }], 0, 0, [23]],
            [26, "clear", 0, 0, [23, 27]],
            [27, "scrollxy", 0, 0, [26, 28, 29, 30]],
            [28, ["number", { value: 100 }], 0, 0, [27]],
            [29, ["number", { value: 0 }], 0, 0, [27]],
            [30, "setcolor", 0, 0, [27, 31, 32]],
            [31, ["number", { value: 0 }], 0, 0, [30]],
            [32, "setgrey", 0, 0, [30, 33, 34]],
            [33, ["number", { value: 100 }], 0, 0, [32]],
            [34, "setshade", 0, 0, [32, 35, 36]],
            [35, ["number", { value: 50 }], 0, 0, [34]],
            [36, "sethue", 0, 0, [34, 37, 38]],
            [37, ["number", { value: 80 }], 0, 0, [36]],
            [38, "settranslucency", 0, 0, [36, 39, 40]],
            [39, ["number", { value: 50 }], 0, 0, [38]],
            [40, "setpensize", 0, 0, [38, 41, 42]],
            [41, ["number", { value: 5 }], 0, 0, [40]],
            [42, "penup", 0, 0, [40, 43]],
            [43, "pendown", 0, 0, [42, 44]],
            [44, "background", 0, 0, [43, 45]],
            [45, "setfont", 0, 0, [44, 46, null]],
            [46, ["text", { value: "sans-serif" }], 0, 0, [45]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList).toEqual(expectedBlockList);
    });

    test("should generate heap blocks from JS", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.print(mouse.HEAP);
            await mouse.print(mouse.HEAPLENGTH);
            await mouse.print(mouse.HEAPEMPTY);
            await mouse.emptyHeap();
            await mouse.reverseHeap();
            await mouse.push(9);
            await mouse.setHeapEntry(2, 5);
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        let blockList = AST2BlockList.toBlockList(AST, config);
        const blockNames = blockList.map(block =>
            Array.isArray(block[1]) ? block[1][0] : block[1]
        );

        expect(blockNames).toEqual(
            expect.arrayContaining([
                "heap",
                "heapLength",
                "heapEmpty",
                "emptyHeap",
                "reverseHeap",
                "push",
                "setHeapEntry"
            ])
        );
    });

    // Test duplicate name_map entries preserving initial argument configuration.
    test("should preserve initial argument configuration when duplicate name_map entries exist", () => {
        const customConfig = JSON.parse(JSON.stringify(config));

        // Create an initial entry in body_blocks whose name_map points to "newnote" with NumberExpression
        const initialEntry = {
            comment: "Initial newnote mapping with number expression argument",
            name_map: {
                initialPlayNote: "newnote"
            },
            arguments: [
                {
                    type: "NumberExpression"
                }
            ]
        };

        // Find existing newnote entry and mutate its arguments to a different type ("text")
        const existingEntry = customConfig.body_blocks.find(
            entry => entry.name_map && entry.name_map.playNote === "newnote"
        );
        existingEntry.arguments = [{ type: "text" }];

        // Insert initialEntry before existingEntry so it is encountered first
        const existingIndex = customConfig.body_blocks.indexOf(existingEntry);
        customConfig.body_blocks.splice(existingIndex, 0, initialEntry);

        const code = `
        new Mouse(async mouse => {
            await mouse.playNote(1, async () => {
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, customConfig);

        // Verify the argument block (child of newnote) was created using the initial entry ("number")
        // rather than the subsequent overridden entry ("text")
        const argBlock = blockList.find(b => b[0] === 2);
        expect(argBlock).toBeDefined();
        expect(argBlock[1]).toEqual(["number", { value: 1 }]);
    });

    test("should import playNoise and the value blocks that call a mouse method", () => {
        const code = `
        new Mouse(async mouse => {
            await mouse.playNoise("noise1");
            var box1 = await mouse.getNotesPlayed(4);
            var box2 = await mouse.numToPitch(5);
            var box3 = await mouse.numToOctave(5);
            var box4 = await mouse.getSynthVolume("piano");
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;
        const expectedBlockList = [
            [0, "start", 200, 200, [null, 1, null]],
            [1, "playnoise", 0, 0, [0, 2, 3]],
            [2, ["noisename", { value: "noise1" }], 0, 0, [1]],
            [3, ["storein2", { value: "box1" }], 0, 0, [1, 4, 6]],
            [4, "elapsednotes2", 0, 0, [3, 5]],
            [5, ["number", { value: 4 }], 0, 0, [4]],
            [6, ["storein2", { value: "box2" }], 0, 0, [3, 7, 9]],
            [7, "number2pitch", 0, 0, [6, 8]],
            [8, ["number", { value: 5 }], 0, 0, [7]],
            [9, ["storein2", { value: "box3" }], 0, 0, [6, 10, 12]],
            [10, "number2octave", 0, 0, [9, 11]],
            [11, ["number", { value: 5 }], 0, 0, [10]],
            [12, ["storein2", { value: "box4" }], 0, 0, [9, 13, null]],
            [13, "synthvolumefactor", 0, 0, [12, 14]],
            [14, ["text", { value: "piano" }], 0, 0, [13]]
        ];

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        expect(AST2BlockList.toBlockList(AST, config)).toEqual(expectedBlockList);
    });

    test("should still import the bare numToPitch and getSynthVolume calls older exports wrote", () => {
        const code = `
        new Mouse(async mouse => {
            var box1 = numToPitch(5);
            var box2 = getSynthVolume("piano");
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        const AST = acorn.parse(code, { ecmaVersion: 2020 });
        const blockList = AST2BlockList.toBlockList(AST, config);
        expect(blockList.map(block => block[1])).toEqual([
            "start",
            ["storein2", { value: "box1" }],
            "number2pitch",
            ["number", { value: 5 }],
            ["storein2", { value: "box2" }],
            "synthvolumefactor",
            ["text", { value: "piano" }]
        ]);
    });

    test("does not mutate the shared name_map config entry on repeated conversions", () => {
        const catchAllEntry = config.body_blocks.find(entry => entry.name_map?.playNote);
        expect(catchAllEntry).toBeDefined();
        expect(catchAllEntry.name).toBeUndefined();

        const mappedCode = `
        new Mouse(async mouse => {
            await mouse.playNote(1 / 4, async () => {
                await mouse.playPitch("C", 4);
                return mouse.ENDFLOW;
            });
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;
        const mappedAST = acorn.parse(mappedCode, { ecmaVersion: 2020 });
        const blocks = AST2BlockList.toBlockList(mappedAST, config);
        expect(blocks.some(block => block[1] === "newnote")).toBe(true);
        expect(catchAllEntry.name).toBeUndefined();

        const unknownCode = `
        new Mouse(async mouse => {
            await mouse.unknownFlow(1);
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;
        const unknownAST = acorn.parse(unknownCode, { ecmaVersion: 2020 });
        expect(() => AST2BlockList.toBlockList(unknownAST, config)).toThrow(
            expect.objectContaining({ prefix: "Unsupported statement: " })
        );
        expect(catchAllEntry.name).toBeUndefined();
    });

    test("rejects prototype property names on the name_map catch-all entry", () => {
        const protoCode = `
        new Mouse(async mouse => {
            await mouse.toString(1);
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;
        const protoAST = acorn.parse(protoCode, { ecmaVersion: 2020 });
        expect(() => AST2BlockList.toBlockList(protoAST, config)).toThrow(
            expect.objectContaining({ prefix: "Unsupported statement: " })
        );
    });

    describe("for loop whose body uses the counter", () => {
        const wrap = body => `
            new Mouse(async mouse => {
                ${body}
                return mouse.ENDMOUSE;
            });
            MusicBlocks.run();`;
        const convert = code =>
            AST2BlockList.toBlockList(acorn.parse(code, { ecmaVersion: 2020 }), config);
        const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);
        const valueOf = block => block[1][1].value;

        // Follows the connections of the blocks the way Music Blocks does, and returns the
        // distances the mouse goes forward.
        const run = code => {
            const blockList = convert(code);
            const boxes = {};
            const distances = [];
            const evaluate = index => {
                const block = blockList[index];
                const [, left, right] = block[4];
                switch (nameOf(block)) {
                    case "number":
                        return valueOf(block);
                    case "namedbox":
                        if (!(valueOf(block) in boxes)) throw new Error("Cannot find box");
                        return boxes[valueOf(block)];
                    case "plus":
                        return evaluate(left) + evaluate(right);
                    case "multiply":
                        return evaluate(left) * evaluate(right);
                    default:
                        throw new Error(`Unexpected argument ${nameOf(block)}`);
                }
            };
            const flow = index => {
                while (index !== null && index !== undefined) {
                    const block = blockList[index];
                    const [, first, second] = block[4];
                    switch (nameOf(block)) {
                        case "storein2":
                            boxes[valueOf(block)] = evaluate(first);
                            break;
                        case "increment":
                            boxes[valueOf(blockList[first])] += evaluate(second);
                            break;
                        case "forward":
                            distances.push(evaluate(first));
                            break;
                        case "repeat":
                            for (let n = evaluate(first); n > 0; n--) flow(second);
                            break;
                        case "nameddo": {
                            const action = blockList.find(
                                other =>
                                    nameOf(other) === "action" &&
                                    valueOf(blockList[other[4][1]]) === valueOf(block)
                            );
                            flow(action[4][2]);
                            break;
                        }
                        case "hidden":
                        case "vspace":
                            break;
                        default:
                            throw new Error(`Unexpected block ${nameOf(block)}`);
                    }
                    index = block[4][block[4].length - 1];
                }
            };
            blockList.filter(block => nameOf(block) === "start").forEach(b => flow(b[4][1]));
            return distances;
        };

        test.each([
            [
                "counts from 0",
                "for (let i = 0; i < 4; i++) { await mouse.goForward(i * 10); }",
                [0, 10, 20, 30]
            ],
            [
                "nested loops",
                `for (let i = 0; i < 2; i++) {
                    for (let j = 0; j < 3; j++) { await mouse.goForward(i + j); }
                }`,
                [0, 1, 2, 1, 2, 3]
            ],
            [
                "nested loops with the same counter name",
                `for (let i = 0; i < 2; i++) {
                    for (let i = 0; i < 2; i++) { await mouse.goForward(i); }
                    await mouse.goForward(i * 10);
                }`,
                [0, 1, 0, 0, 1, 10]
            ],
            [
                "loops one after the other with the same counter name",
                `for (var i = 0; i < 2; i++) { await mouse.goForward(i); }
                for (var i = 0; i < 3; i++) { await mouse.goForward(i); }`,
                [0, 1, 0, 1, 2]
            ],
            [
                "a variable with the same name",
                `var i = 42;
                for (let i = 0; i < 2; i++) { await mouse.goForward(i); }
                await mouse.goForward(i);`,
                [0, 1, 42]
            ],
            [
                "a variable with the same name and a loop that never runs",
                `var i = 42;
                for (let i = 0; i < 0; i++) { await mouse.goForward(i); }
                await mouse.goForward(i);`,
                [42]
            ],
            [
                "a variable that has the name the counter would get",
                `var i = 42; var i2 = 43;
                for (let i = 0; i < 2; i++) { await mouse.goForward(i); }
                await mouse.goForward(i); await mouse.goForward(i2);`,
                [0, 1, 42, 43]
            ],
            [
                "a loop inside that has the name the counter would get",
                `var i = 42;
                for (let i = 0; i < 2; i++) {
                    for (let i2 = 0; i2 < 2; i2++) { await mouse.goForward(i); }
                }`,
                [0, 0, 1, 1]
            ],
            [
                "a counter that is used to set how often the loop runs",
                `var i = 42;
                for (let i = 0, limit = MathUtility.doRepeatCount(i + 2); i < limit; i++) {
                    await mouse.goForward(i);
                }`,
                [0, 1]
            ],
            [
                "a counter that is only used to set how often the loop runs",
                `for (let i = 0, limit = MathUtility.doRepeatCount(i + 2); i < limit; i++) {
                    await mouse.goForward(5);
                }`,
                [5, 5]
            ]
        ])("runs like the code: %s", (_, body, distances) => {
            expect(run(wrap(body))).toEqual(distances);
        });

        test("runs like the code: an action whose loop has the same counter name", () => {
            const action = `
            let act = async mouse => {
                for (let i = 0; i < 2; i++) { await mouse.goForward(i); }
                return mouse.ENDFLOW;
            };`;
            const loop = `for (let i = 0; i < 3; i++) {
                await act(mouse);
                await mouse.goForward(i * 10);
            }`;
            expect(run(action + wrap(loop))).toEqual([0, 1, 0, 0, 1, 10, 0, 1, 20]);
        });

        test.each([
            "async () => { var i = 7; await mouse.goForward(i); return mouse.ENDFLOW; }",
            "async () => { let i = 7; await mouse.goForward(i); return mouse.ENDFLOW; }"
        ])("keeps a `var` counter apart from a variable of a function: %s", body => {
            const blockList = convert(
                wrap(`for (var i = 0; i < 2; i++) { await mouse.goForward(i); }
                await mouse.playNote(1 / 4, ${body});`)
            );
            const boxes = blockList.filter(block => nameOf(block) === "storein2").map(valueOf);
            expect(boxes).toEqual(["i2", "i"]);
        });

        test.each([
            ["var", "", ["i"]],
            ["let", "", ["i"]],
            ["var", "await mouse.goForward(i);", ["i2", "i"]],
            ["let", "await mouse.goForward(i);", ["i2", "i"]]
        ])(
            "keeps the counter apart from a `%s` with its name in a function in the loop: %s",
            (kind, use, boxes) => {
                const blockList = convert(
                    wrap(`for (let i = 0; i < 2; i++) {
                        ${use}
                        await mouse.playNote(1 / 4, async () => {
                            ${kind} i = 7;
                            await mouse.goForward(i);
                            return mouse.ENDFLOW;
                        });
                    }`)
                );
                const stored = blockList.filter(block => nameOf(block) === "storein2");
                expect(stored.map(valueOf)).toEqual(boxes);
            }
        );

        test("gives the counters of two mice their own boxes", () => {
            const mouse = wrap("for (let i = 0; i < 2; i++) { await mouse.goForward(i); }");
            const boxes = convert(mouse + mouse)
                .filter(block => nameOf(block) === "storein2")
                .map(valueOf);
            expect(boxes).toEqual(["i", "i2"]);
        });

        test.each([
            "for (let i = 0; i < 4; i++) { await mouse.goForward(10); }",
            "for (let i = 0; i < 4; i++) { for (let i = 0; i < 2; i++) { await mouse.goForward(10); } }"
        ])("adds no box when the counter is not used: %s", loop => {
            expect(convert(wrap(loop)).map(nameOf)).not.toContain("storein2");
        });

        test.each([
            "for (let i = 0; i < 4; i++) { i = i + 1; }",
            "for (let i = 0; i < 4; i++) { let i = 5; await mouse.goForward(i); }",
            "for (let i = 0; i < 4; i++) { await mouse.playNote(1 / 4, async () => { i = 7; await mouse.goForward(i); return mouse.ENDFLOW; }); }",
            "for (var i = 0; i < 4; i++) { await mouse.goForward(i); } await mouse.goForward(i);",
            "for (var i = 0; i < 4; i++) { await mouse.goForward(i); } await mouse.playNote(1 / 4, async () => { await mouse.goForward(i); return mouse.ENDFLOW; });",
            "for (var i = 0; i < 3; i++) { for (var i = 0; i < 2; i++) { await mouse.goForward(i); } }",
            "for (var i = 0; i < 3; i++) { for (var i = 0; i < 2; i++) { await mouse.goForward(5); } }"
        ])("rejects a loop whose counter can't be a box: %s", loop => {
            expect(() => convert(wrap(loop))).toThrow(
                expect.objectContaining({ prefix: "Unsupported statement: " })
            );
        });
    });

    describe("several variables in one declaration", () => {
        const convert = code => {
            const AST = acorn.parse(code, { ecmaVersion: 2020 });
            return AST2BlockList.toBlockList(AST, config);
        };
        const inMouse = body => `
        new Mouse(async mouse => {
            ${body}
            return mouse.ENDMOUSE;
        });
        MusicBlocks.run();`;

        test("stores every variable, in order", () => {
            expect(convert(inMouse("let box1 = 1, box2 = box1 + 2, box3 = 3;"))).toEqual(
                convert(inMouse("let box1 = 1; let box2 = box1 + 2; let box3 = 3;"))
            );
            expect(convert(inMouse("let box1 = 1, box2 = 2;"))).toEqual([
                [0, "start", 200, 200, [null, 1, null]],
                [1, ["storein2", { value: "box1" }], 0, 0, [0, 2, 3]],
                [2, ["number", { value: 1 }], 0, 0, [1]],
                [3, ["storein2", { value: "box2" }], 0, 0, [1, 4, null]],
                [4, ["number", { value: 2 }], 0, 0, [3]]
            ]);
        });

        test("keeps every action", () => {
            const action = pitch => `async () => {
                await mouse.playPitch("${pitch}", 4);
                return mouse.ENDFLOW;
            }`;
            const mouse = inMouse("await low(); await high();");
            expect(convert(`let low = ${action("C")}, high = ${action("G")};${mouse}`)).toEqual(
                convert(`let low = ${action("C")}; let high = ${action("G")};${mouse}`)
            );
        });

        test("points at the variable it cannot convert", () => {
            const code = inMouse("let box1 = 1, box2;");
            let error;
            try {
                convert(code);
            } catch (e) {
                error = e;
            }
            expect(error).toBeDefined();
            expect(error.prefix + code.substring(error.start, error.end)).toBe(
                "Unsupported statement: box2"
            );
        });
    });
});
