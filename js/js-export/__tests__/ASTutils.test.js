/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

const ASTUtils = require("../ASTutils");
const MathUtility = require("../../utils/mathutils");
const astring = require("../../../lib/astring.min");
const { deepClone } = require("../../utils/utils-logic");

global.deepClone = deepClone;
global.last = jest.fn(array => array[array.length - 1]);
global.JSInterface = {
    isSetter: jest.fn(),
    getSetterName: jest.fn(),
    isMethod: jest.fn(),
    isClampBlock: jest.fn(),
    getMethodName: jest.fn(methodName => methodName),
    isGetter: jest.fn(),
    getGetterName: jest.fn(getterName => getterName),
    methodReturns: jest.fn(),
    rearrangeMethodArgs: jest.fn((methodName, args) => args)
};
ASTUtils.JSInterface = JSInterface;

describe("ASTUtils", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("BAREBONE_AST", () => {
        it("should return the barebone AST", () => {
            const result = ASTUtils.BAREBONE_AST;
            expect(result).toEqual(ASTUtils._bareboneAST);
        });

        it("should return a new deep clone instance on each call", () => {
            const ast1 = ASTUtils.BAREBONE_AST;
            const ast2 = ASTUtils.BAREBONE_AST;
            expect(ast1).not.toBe(ast2);
            expect(ast1).not.toBe(ASTUtils._bareboneAST);
            ast1.body.push({ type: "EmptyStatement" });
            expect(ast2.body).not.toContainEqual({ type: "EmptyStatement" });
        });
    });

    describe("_getBlockAST with skipUnsupportedBlocks option", () => {
        beforeEach(() => {
            ASTUtils.skippedBlocks.clear();
        });

        it("keeps surrounding blocks when skipUnsupportedBlocks is true", () => {
            JSInterface.isSetter.mockImplementation(name => name === "setKey");
            JSInterface.getSetterName.mockImplementation(name => name);
            JSInterface.isMethod.mockReturnValue(false);

            const result = ASTUtils._getBlockAST(
                [
                    ["setKey", ["C"]],
                    ["blockWithNoMapping", []],
                    ["setKey", ["G"]]
                ],
                1,
                { skipUnsupportedBlocks: true }
            );

            expect(result).toHaveLength(2);
            expect(result[0]).toEqual(ASTUtils._getSetAST("setKey", ["C"]));
            expect(result[1]).toEqual(ASTUtils._getSetAST("setKey", ["G"]));
            expect([...ASTUtils.skippedBlocks]).toEqual(["blockWithNoMapping"]);
        });

        it("keeps inner blocks of an unsupported clamp and unmapped underscore block", () => {
            JSInterface.isSetter.mockImplementation(name => name === "setKey");
            JSInterface.getSetterName.mockImplementation(name => name);
            JSInterface.isMethod.mockReturnValue(false);

            const result = ASTUtils._getBlockAST(
                [
                    [
                        "unsupportedClamp",
                        [],
                        [["setKey", ["A"]]],
                        [["unknown_subblock", [], [["setKey", ["B"]]]]]
                    ]
                ],
                1,
                { skipUnsupportedBlocks: true }
            );

            expect(result).toHaveLength(2);
            expect(result[0]).toEqual(ASTUtils._getSetAST("setKey", ["A"]));
            expect(result[1]).toEqual(ASTUtils._getSetAST("setKey", ["B"]));
            expect([...ASTUtils.skippedBlocks].sort()).toEqual([
                "unknown_subblock",
                "unsupportedClamp"
            ]);
        });

        it("throws by default for unsupported blocks so stack-level skipping works", () => {
            JSInterface.isSetter.mockReturnValue(false);
            JSInterface.isMethod.mockReturnValue(false);

            expect(() => ASTUtils._getBlockAST([["blockWithNoMapping", []]], 1)).toThrow(
                'CANNOT PROCESS "blockWithNoMapping" BLOCK'
            );
            expect(ASTUtils.skippedBlocks.size).toBe(0);
        });

        it("forwards skipUnsupportedBlocks through repeat, if/ifthenelse, while, forever, until, and mapped clamps", () => {
            JSInterface.isSetter.mockImplementation(name => name === "setKey");
            JSInterface.getSetterName.mockImplementation(name => name);
            JSInterface.isMethod.mockImplementation(name => name === "mappedClamp");
            JSInterface.isClampBlock.mockImplementation(name => name === "mappedClamp");
            JSInterface.getMethodName.mockImplementation(name => name);

            const nestedWithUnsupported = tag => [
                ["turtleshell_" + tag, []],
                ["setKey", ["C"]]
            ];

            const containers = [
                ["repeat", [2], nestedWithUnsupported("repeat")],
                ["if", [true], nestedWithUnsupported("if")],
                [
                    "ifthenelse",
                    [true],
                    nestedWithUnsupported("ifthen"),
                    nestedWithUnsupported("ifelse")
                ],
                ["while", [true], nestedWithUnsupported("while")],
                ["forever", [], nestedWithUnsupported("forever")],
                ["until", [false], nestedWithUnsupported("until")],
                ["mappedClamp", [], nestedWithUnsupported("clamp")]
            ];

            const result = ASTUtils._getBlockAST(containers, 0, {
                skipUnsupportedBlocks: true
            });

            expect(result).toHaveLength(7);
            expect([...ASTUtils.skippedBlocks].sort()).toEqual([
                "turtleshell_clamp",
                "turtleshell_forever",
                "turtleshell_if",
                "turtleshell_ifelse",
                "turtleshell_ifthen",
                "turtleshell_repeat",
                "turtleshell_until",
                "turtleshell_while"
            ]);
        });

        it("still throws inside nested containers when skipUnsupportedBlocks is omitted", () => {
            JSInterface.isSetter.mockImplementation(name => name === "setKey");
            JSInterface.getSetterName.mockImplementation(name => name);
            JSInterface.isMethod.mockImplementation(name => name === "mappedClamp");
            JSInterface.isClampBlock.mockImplementation(name => name === "mappedClamp");
            JSInterface.getMethodName.mockImplementation(name => name);

            const containers = [
                ["repeat", [2], [["turtleshell", []]]],
                ["if", [true], [["turtleshell", []]]],
                ["ifthenelse", [true], [["setKey", ["C"]]], [["turtleshell", []]]],
                ["while", [true], [["turtleshell", []]]],
                ["forever", [], [["turtleshell", []]]],
                ["until", [false], [["turtleshell", []]]],
                ["mappedClamp", [], [["turtleshell", []]]]
            ];

            for (const container of containers) {
                expect(() => ASTUtils._getBlockAST([container], 0)).toThrow(
                    'CANNOT PROCESS "turtleshell" BLOCK'
                );
            }
        });
    });

    describe("_getSetAST", () => {
        it("should return the AST for a setter statement", () => {
            const identifier = "testIdentifier";
            const args = ["testArg"];
            const result = ASTUtils._getSetAST(identifier, args);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AssignmentExpression",
                    left: {
                        type: "MemberExpression",
                        object: {
                            type: "Identifier",
                            name: "mouse"
                        },
                        computed: false,
                        property: {
                            type: "Identifier",
                            name: `${identifier}`
                        }
                    },
                    operator: "=",
                    right: ASTUtils._getArgsAST(args)[0]
                }
            });
        });
    });

    describe("_getGetAST", () => {
        it("should return the AST for a getter statement", () => {
            const identifier = "testIdentifier";
            const result = ASTUtils._getGetAST(identifier);
            expect(result).toEqual({
                type: "MemberExpression",
                object: {
                    type: "Identifier",
                    name: "mouse"
                },
                computed: false,
                property: {
                    type: "Identifier",
                    name: `${identifier}`
                }
            });
        });
    });

    describe("_getGetAST", () => {
        it("should return the AST for a getter statement", () => {
            const identifier = "testIdentifier";
            const result = ASTUtils._getGetAST(identifier);
            expect(result).toEqual({
                type: "MemberExpression",
                object: {
                    type: "Identifier",
                    name: "mouse"
                },
                computed: false,
                property: {
                    type: "Identifier",
                    name: `${identifier}`
                }
            });
        });
    });

    describe("_getIfAST", () => {
        it("should return the AST for an if statement", () => {
            const args = ["testArg"];
            const ifFlow = [["action1", ["arg1"]]];
            const iteratorNum = 0;

            JSInterface.isMethod.mockReturnValue(true);
            JSInterface.isClampBlock.mockReturnValue(false);

            const result = ASTUtils._getIfAST(args, ifFlow, undefined, iteratorNum);
            expect(result).toEqual({
                type: "IfStatement",
                test: ASTUtils._getArgsAST(args)[0],
                consequent: {
                    type: "BlockStatement",
                    body: ASTUtils._getBlockAST(ifFlow, iteratorNum)
                },
                alternate: null
            });
        });

        it("should return the AST for an if-else statement", () => {
            const args = ["testArg"];
            const ifFlow = [["action1", ["arg1"]]];
            const elseFlow = [["action2", ["arg2"]]];
            const iteratorNum = 0;

            JSInterface.isMethod.mockReturnValue(true);
            JSInterface.isClampBlock.mockReturnValue(false);

            const result = ASTUtils._getIfAST(args, ifFlow, elseFlow, iteratorNum);
            expect(result).toEqual({
                type: "IfStatement",
                test: ASTUtils._getArgsAST(args)[0],
                consequent: {
                    type: "BlockStatement",
                    body: ASTUtils._getBlockAST(ifFlow, iteratorNum)
                },
                alternate: {
                    type: "BlockStatement",
                    body: ASTUtils._getBlockAST(elseFlow, iteratorNum)
                }
            });
        });
    });

    describe("_getForLoopAST", () => {
        it("should return the AST for a for-loop statement", () => {
            const args = ["testArg"];
            const flow = ["flow"];
            const iteratorNum = 0;
            const result = ASTUtils._getForLoopAST(args, flow, iteratorNum);
            expect(result).toEqual({
                type: "ForStatement",
                init: {
                    type: "VariableDeclaration",
                    kind: "let",
                    declarations: [
                        {
                            type: "VariableDeclarator",
                            id: {
                                type: "Identifier",
                                name: "i" + iteratorNum
                            },
                            init: {
                                type: "Literal",
                                value: 0
                            }
                        },
                        {
                            type: "VariableDeclarator",
                            id: {
                                type: "Identifier",
                                name: "limit" + iteratorNum
                            },
                            init: {
                                type: "CallExpression",
                                callee: {
                                    type: "Identifier",
                                    name: "MathUtility.doRepeatCount"
                                },
                                arguments: ASTUtils._getArgsAST(args)
                            }
                        }
                    ]
                },
                test: {
                    type: "BinaryExpression",
                    left: {
                        type: "Identifier",
                        name: "i" + iteratorNum
                    },
                    right: {
                        type: "Identifier",
                        name: "limit" + iteratorNum
                    },
                    operator: "<"
                },
                update: {
                    type: "UpdateExpression",
                    argument: {
                        type: "Identifier",
                        name: "i" + iteratorNum
                    },
                    operator: "++",
                    prefix: false
                },
                body: {
                    type: "BlockStatement",
                    body: ASTUtils._getBlockAST(flow, iteratorNum + 1)
                }
            });
        });

        it("should keep a non-negative integer literal count as a plain loop bound", () => {
            const result = ASTUtils._getForLoopAST([4], [], 0);
            expect(result.init.declarations).toHaveLength(1);
            expect(result.test.right).toEqual({ type: "Literal", value: 4 });
        });

        // Repeat works out its count once before running the body, so a body
        // that changes the value the count came from mustn't change it.
        it("should work out a non-literal count once, before the loop runs", () => {
            const code = astring.generate(ASTUtils._getForLoopAST([["box", "n"]], [], 0));
            let runs = 0;
            new Function(
                "MathUtility",
                "tick",
                `let n = 3; ${code.replace("{}", "{ n++; tick(); }")}`
            )(MathUtility, () => runs++);
            expect(runs).toBe(3);
        });

        // `i < n` runs Math.ceil(n) times, but Repeat runs Math.floor(n)
        // times and skips counts below 1 (#8910).
        it.each([
            [4, 4],
            [3.5, 3],
            [2.2, 2],
            [0.5, 0],
            [0, 0],
            [-2, 0],
            [["divide", [7, 2]], 3]
        ])("should export Repeat %j as a loop that runs %i times", (count, expected) => {
            const code = astring.generate(ASTUtils._getForLoopAST([count], [], 0));
            let runs = 0;
            new Function("MathUtility", "tick", code.replace("{}", "{ tick(); }"))(
                MathUtility,
                () => runs++
            );
            expect(runs).toBe(expected);
        });
    });

    describe("_getWhileLoopAST", () => {
        it("should return the AST for a while-loop statement", () => {
            const args = ["testArg"];
            const flow = ["flow"];
            const iteratorNum = 0;
            const result = ASTUtils._getWhileLoopAST(args, flow, iteratorNum);
            expect(result).toEqual({
                type: "WhileStatement",
                test: ASTUtils._getArgsAST(args)[0],
                body: {
                    type: "BlockStatement",
                    body: ASTUtils._getBlockAST(flow, iteratorNum)
                }
            });
        });
    });

    describe("_getDoWhileLoopAST", () => {
        it("should return the AST for a do-while-loop statement", () => {
            const args = ["testArg"];
            const flow = ["flow"];
            const iteratorNum = 0;
            const result = ASTUtils._getDoWhileLoopAST(args, flow, iteratorNum);
            // `until` repeats while the condition is false, so the exported
            // do-while must test the negated condition.
            expect(result).toEqual({
                type: "DoWhileStatement",
                body: {
                    type: "BlockStatement",
                    body: ASTUtils._getBlockAST(flow, iteratorNum)
                },
                test: {
                    type: "UnaryExpression",
                    operator: "!",
                    prefix: true,
                    argument: ASTUtils._getArgsAST(args)[0]
                }
            });
        });

        it("should collapse an already-negated condition instead of double-negating", () => {
            // An `until (not done)` block yields a negated condition; the export
            // must drop the outer negation rather than emit `!!done`.
            const negated = {
                type: "UnaryExpression",
                operator: "!",
                prefix: true,
                argument: { type: "Identifier", name: "done" }
            };
            const original = ASTUtils._getArgsAST;
            ASTUtils._getArgsAST = () => [negated];
            try {
                const result = ASTUtils._getDoWhileLoopAST(["ignored"], ["flow"], 0);
                expect(result.test).toEqual({ type: "Identifier", name: "done" });
            } finally {
                ASTUtils._getArgsAST = original;
            }
        });
    });

    describe("_getIncrementStmntAST", () => {
        it("should return the AST for an increment statement", () => {
            const args = [["box", "testIdentifier"], "testArg"];
            const isIncrement = true;
            const result = ASTUtils._getIncrementStmntAST(args, isIncrement);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AssignmentExpression",
                    left: {
                        type: "Identifier",
                        name: "testIdentifier"
                    },
                    operator: "=",
                    right: {
                        type: "BinaryExpression",
                        left: {
                            type: "Identifier",
                            name: "testIdentifier"
                        },
                        right: ASTUtils._getArgsAST(["testArg"])[0],
                        operator: "+"
                    }
                }
            });
        });

        it("should return the AST for a decrement statement", () => {
            const args = [["box", "testIdentifier"], "testArg"];
            const isIncrement = false;
            const result = ASTUtils._getIncrementStmntAST(args, isIncrement);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AssignmentExpression",
                    left: {
                        type: "Identifier",
                        name: "testIdentifier"
                    },
                    operator: "=",
                    right: {
                        type: "BinaryExpression",
                        left: {
                            type: "Identifier",
                            name: "testIdentifier"
                        },
                        right: ASTUtils._getArgsAST(["testArg"])[0],
                        operator: "-"
                    }
                }
            });
        });

        it("should keep a named box called box_x as identifier box_x", () => {
            const result = ASTUtils._getIncrementStmntAST([["box", "box_x"], 1], true);
            expect(result.expression.left).toEqual({ type: "Identifier", name: "box_x" });
        });

        it("should pass a non-identifier named box name to incrementBox", () => {
            const result = ASTUtils._getIncrementStmntAST([["box", "my score"], 2], false);
            expect(result.expression.argument.callee.property.name).toBe("incrementBox");
            expect(result.expression.argument.arguments[0]).toEqual({
                type: "Literal",
                value: "my score"
            });
        });

        it("should assign directly when incrementing a valid identifier inside a box block", () => {
            const result = ASTUtils._getIncrementStmntAST([["box", ["score"]], 1], true);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AssignmentExpression",
                    left: { type: "Identifier", name: "score" },
                    operator: "=",
                    right: {
                        type: "BinaryExpression",
                        left: { type: "Identifier", name: "score" },
                        right: { type: "Literal", value: 1 },
                        operator: "+"
                    }
                }
            });
        });

        it("should pass resolved name literal and negated delta to incrementBox for non-identifier box block names", () => {
            const result = ASTUtils._getIncrementStmntAST([["box", ["my score"]], 2], false);
            expect(result.expression.argument.callee.property.name).toBe("incrementBox");
            expect(result.expression.argument.arguments).toEqual([
                { type: "Literal", value: "my score" },
                {
                    type: "UnaryExpression",
                    operator: "-",
                    argument: { type: "Literal", value: 2 },
                    prefix: true
                }
            ]);
        });

        it("should pass resolved dynamic expression to incrementBox for indirect box blocks", () => {
            const result = ASTUtils._getIncrementStmntAST([["box", [["box", "target"]]], 1], true);
            expect(result.expression.argument.callee.property.name).toBe("incrementBox");
            expect(result.expression.argument.arguments[0]).toEqual({
                type: "Identifier",
                name: "target"
            });
        });

        it("should treat literal text box_x values as identifier box_x instead of variable x", () => {
            const result = ASTUtils._getIncrementStmntAST([["box", ["box_x"]], 1], true);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AssignmentExpression",
                    left: { type: "Identifier", name: "box_x" },
                    operator: "=",
                    right: {
                        type: "BinaryExpression",
                        left: { type: "Identifier", name: "box_x" },
                        right: { type: "Literal", value: 1 },
                        operator: "+"
                    }
                }
            });
        });

        it.each(["class", "await"])(
            "should fall back to incrementBox when box name is reserved word %p",
            reserved => {
                const result = ASTUtils._getIncrementStmntAST([["box", [reserved]], 1], true);
                expect(result.expression.argument.callee.property.name).toBe("incrementBox");
                expect(result.expression.argument.arguments).toEqual([
                    { type: "Literal", value: reserved },
                    { type: "Literal", value: 1 }
                ]);
            }
        );

        it.each([
            ["empty string", ["box", [""]]],
            ["null child", ["box", [null]]],
            ["absent child", ["box", []]]
        ])("should fall back to incrementBox with empty string for %s", (_label, target) => {
            const result = ASTUtils._getIncrementStmntAST([target, 1], true);
            expect(result.expression.argument.callee.property.name).toBe("incrementBox");
            expect(result.expression.argument.arguments).toEqual([
                { type: "Literal", value: "" },
                { type: "Literal", value: 1 }
            ]);
        });
    });

    describe("_getMethodDefAST", () => {
        it("should return the AST for a method definition", () => {
            const methodName = "testMethod";
            const result = ASTUtils._getMethodDefAST(methodName);
            expect(result).toEqual({
                type: "VariableDeclaration",
                kind: "let",
                declarations: [
                    {
                        type: "VariableDeclarator",
                        id: {
                            type: "Identifier",
                            name: `${methodName}`
                        },
                        init: {
                            type: "ArrowFunctionExpression",
                            params: [
                                {
                                    type: "Identifier",
                                    name: "mouse"
                                },
                                {
                                    type: "AssignmentPattern",
                                    left: {
                                        type: "Identifier",
                                        name: "actionArgs"
                                    },
                                    right: {
                                        type: "ArrayExpression",
                                        elements: [
                                            {
                                                type: "Literal",
                                                value: null
                                            }
                                        ]
                                    }
                                }
                            ],
                            body: {
                                type: "BlockStatement",
                                body: [
                                    {
                                        type: "ReturnStatement",
                                        argument: {
                                            type: "MemberExpression",
                                            object: {
                                                type: "Identifier",
                                                name: "mouse"
                                            },
                                            computed: false,
                                            property: {
                                                type: "Identifier",
                                                name: "ENDFLOW"
                                            }
                                        }
                                    }
                                ]
                            },
                            async: true,
                            expression: false
                        }
                    }
                ]
            });
        });
    });

    describe("_getMethodCallAST", () => {
        it("should return the AST for a method call without function argument", () => {
            const methodName = "testMethod";
            const args = ["testArg"];
            const props = { action: false, statement: true };
            JSInterface.getMethodName.mockReturnValue(methodName);
            const result = ASTUtils._getMethodCallAST(methodName, args, props);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AwaitExpression",
                    argument: {
                        type: "CallExpression",
                        callee: {
                            type: "MemberExpression",
                            object: {
                                type: "Identifier",
                                name: "mouse"
                            },
                            computed: false,
                            property: {
                                type: "Identifier",
                                name: methodName
                            }
                        },
                        arguments: ASTUtils._getArgsAST(args)
                    }
                }
            });
        });

        it("should return the AST for a method call with action property", () => {
            const methodName = "testMethod";
            const args = ["testArg"];
            const props = { action: true, statement: true };
            const result = ASTUtils._getMethodCallAST(methodName, args, props);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AwaitExpression",
                    argument: {
                        type: "CallExpression",
                        callee: {
                            type: "Identifier",
                            name: `${methodName}`
                        },
                        arguments: [
                            {
                                type: "Identifier",
                                name: "mouse"
                            },
                            {
                                type: "ArrayExpression",
                                elements: [
                                    {
                                        type: "Literal",
                                        value: null
                                    },
                                    ...ASTUtils._getArgsAST(args)
                                ]
                            }
                        ]
                    }
                }
            });
        });

        it("should return the AST for a method call with statement property false", () => {
            const methodName = "testMethod";
            const args = ["testArg"];
            const props = { action: false, statement: false };
            const result = ASTUtils._getMethodCallAST(methodName, args, props);
            expect(result).toEqual({
                type: "AwaitExpression",
                argument: {
                    type: "CallExpression",
                    callee: {
                        type: "MemberExpression",
                        object: {
                            type: "Identifier",
                            name: "mouse"
                        },
                        computed: false,
                        property: {
                            type: "Identifier",
                            name: `${JSInterface.getMethodName(methodName)}`
                        }
                    },
                    arguments: ASTUtils._getArgsAST(
                        JSInterface.rearrangeMethodArgs(methodName, args)
                    )
                }
            });
        });
    });

    describe("_getArgExpAST", () => {
        it("should return the AST for a binary expression", () => {
            const methodName = "plus";
            const args = ["arg1", "arg2"];
            const result = ASTUtils._getArgExpAST(methodName, args);
            expect(result).toEqual({
                type: "BinaryExpression",
                left: ASTUtils._getArgsAST([args[0]])[0],
                right: ASTUtils._getArgsAST([args[1]])[0],
                operator: "+"
            });
        });

        it("should preserve strict equality semantics in exported code", () => {
            const result = ASTUtils._getArgExpAST("equal", [1, "1"]);

            expect(result).toEqual({
                type: "BinaryExpression",
                left: { type: "Literal", value: 1 },
                right: { type: "Literal", value: "1" },
                operator: "==="
            });
        });

        it("should preserve XOR results when compared with Equal", () => {
            const compare = (left, right, expected) => {
                const ast = ASTUtils._getArgExpAST("equal", [["xor", [left, right]], expected]);
                return new Function("MathUtility", `return ${astring.generate(ast)}`)(MathUtility);
            };

            expect(compare(["bool", true], ["bool", false], ["bool", true])).toBe(true);
            expect(compare(1, 2, ["bool", false])).toBe(true);
            expect(compare(0, 2, 2)).toBe(true);
        });

        it("should return the AST for a unary expression", () => {
            const methodName = "not";
            const args = ["arg1"];
            const result = ASTUtils._getArgExpAST(methodName, args);
            expect(result).toEqual({
                type: "UnaryExpression",
                operator: "!",
                argument: ASTUtils._getArgsAST([args[0]])[0],
                prefix: true
            });
        });

        it("should return the AST for a method call expression", () => {
            const methodName = "abs";
            const args = ["arg1"];
            const result = ASTUtils._getArgExpAST(methodName, args);
            expect(result).toEqual({
                type: "CallExpression",
                callee: {
                    type: "Identifier",
                    name: "Math.abs"
                },
                arguments: ASTUtils._getArgsAST(args)
            });
        });
        // Every operator the JS importer turns into a block has to come back out as an operator
        // that imports to the same block. A block missing from the export table falls through to
        // JSInterface.getMethodName, which returns null in the app, so it exports as `null(a, b)`.
        describe("round-trips every operator block through ast2blocks.json", () => {
            const { argument_blocks: argumentBlocks } = require("../ast2blocks.json");
            const operatorMap = type =>
                argumentBlocks.find(entry =>
                    entry.ast.identifiers.some(id => id.property === "type" && id.value === type)
                ).name_map;
            const binary = operatorMap("BinaryExpression");
            const logical = operatorMap("LogicalExpression");
            const mathUtility = argumentBlocks.find(entry =>
                entry.ast.identifiers.some(
                    id => id.property === "callee.object.name" && id.value === "MathUtility"
                )
            ).name_map;

            it.each(Object.entries(binary))("%s imports as %s and exports back", (op, block) => {
                const result = ASTUtils._getArgExpAST(block, ["arg1", "arg2"]);
                if (result.type === "CallExpression") {
                    // xor exports as MathUtility.doXor, which imports through that table instead.
                    const [object, method] = result.callee.name.split(".");
                    expect(object).toBe("MathUtility");
                    expect(mathUtility[method]).toBe(block);
                    return;
                }
                expect(["BinaryExpression", "LogicalExpression"]).toContain(result.type);
                const imported = result.type === "LogicalExpression" ? logical : binary;
                expect(imported[result.operator]).toBe(block);
            });
        });
    });

    describe("_getArgsAST", () => {
        it("should return an empty array for undefined or null args", () => {
            expect(ASTUtils._getArgsAST(undefined)).toEqual([]);
            expect(ASTUtils._getArgsAST(null)).toEqual([]);
        });

        it("should return the AST for a literal argument", () => {
            const args = ["testArg"];
            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([
                {
                    type: "Literal",
                    value: "testArg"
                }
            ]);
        });

        it("should return the AST for a boolean argument", () => {
            const args = [["bool", true]];
            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([
                {
                    type: "Literal",
                    value: true
                }
            ]);
        });

        it("should return the AST for a box argument", () => {
            const args = [["box", "testBox"]];
            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([
                {
                    type: "Identifier",
                    name: "testBox"
                }
            ]);
        });

        // Text that merely looks like the old box_/bool_ encoding is text:
        // only the tagged ["box", name] / ["bool", value] forms are special.
        it.each(["box_foo", "box_my box", "box_1", "bool_true", "bool_false"])(
            "should export the literal text %p as a string",
            text => {
                expect(ASTUtils._getArgsAST([text])).toEqual([
                    {
                        type: "Literal",
                        value: text
                    }
                ]);
            }
        );

        it("should return the AST for a getter argument", () => {
            const args = [{ 0: "getter_testGetter" }];
            JSInterface.isGetter.mockReturnValue(true);
            JSInterface.getGetterName.mockReturnValue("testGetter");

            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([ASTUtils._getGetAST("testGetter")]);
        });

        it("should return the AST for a method call argument", () => {
            const args = [{ 0: "testMethod", 1: ["testArg"] }];
            JSInterface.isGetter.mockReturnValue(false);
            JSInterface.methodReturns.mockReturnValue(true);

            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([
                ASTUtils._getMethodCallAST("testMethod", ["testArg"], { statement: false })
            ]);
        });

        it("should return the AST for a method call argument with methodReturns true", () => {
            const args = [{ 0: "testMethod", 1: ["testArg"] }];
            JSInterface.methodReturns = jest.fn().mockReturnValue(true);
            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([
                ASTUtils._getMethodCallAST("testMethod", ["testArg"], { statement: false })
            ]);
        });

        it("should return the AST for a method call argument with methodReturns false", () => {
            const args = [{ 0: "testMethod", 1: ["testArg"] }];
            JSInterface.methodReturns = jest.fn().mockReturnValue(false);
            const result = ASTUtils._getArgsAST(args);
            expect(result).toEqual([ASTUtils._getArgExpAST("testMethod", ["testArg"])]);
        });
    });

    describe("_getMethodCallClampAST", () => {
        it("should return the AST for a method call with function argument", () => {
            const methodName = "testMethod";
            const args = ["testArg"];
            const flows = ["flow"];
            const iteratorNum = 0;
            const result = ASTUtils._getMethodCallClampAST(methodName, args, flows, iteratorNum);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "AwaitExpression",
                    argument: {
                        type: "CallExpression",
                        callee: {
                            type: "MemberExpression",
                            object: {
                                type: "Identifier",
                                name: "mouse"
                            },
                            computed: false,
                            property: {
                                type: "Identifier",
                                name: `${JSInterface.getMethodName(methodName)}`
                            }
                        },
                        arguments: [
                            ...ASTUtils._getArgsAST(
                                JSInterface.rearrangeMethodArgs(methodName, args)
                            ),
                            {
                                type: "ArrowFunctionExpression",
                                params: [],
                                body: {
                                    type: "BlockStatement",
                                    body: [
                                        ...ASTUtils._getBlockAST(flows, iteratorNum),
                                        {
                                            type: "ReturnStatement",
                                            argument: {
                                                type: "MemberExpression",
                                                object: {
                                                    type: "Identifier",
                                                    name: "mouse"
                                                },
                                                computed: false,
                                                property: {
                                                    type: "Identifier",
                                                    name: "ENDFLOW"
                                                }
                                            }
                                        }
                                    ]
                                },
                                async: true,
                                expression: false
                            }
                        ]
                    }
                }
            });
        });
    });

    describe("_getBlockAST", () => {
        it("should return an empty array for undefined or null flows", () => {
            expect(ASTUtils._getBlockAST(undefined)).toEqual([]);
            expect(ASTUtils._getBlockAST(null)).toEqual([]);
        });

        it("should refuse a comment block, which JavaScript can't keep", () => {
            JSInterface.isSetter.mockReturnValue(false);
            JSInterface.isMethod.mockReturnValue(false);

            expect(() => ASTUtils._getBlockAST([["comment", ["note to self"]]])).toThrow(
                'CANNOT PROCESS "comment" BLOCK'
            );
        });

        it("should return the AST for an if block", () => {
            const flows = [["if", ["testArg"], [["action1", ["arg1"]]]]];
            JSInterface.isMethod.mockReturnValue(true);
            JSInterface.isClampBlock.mockReturnValue(false);

            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([
                ASTUtils._getIfAST(["testArg"], [["action1", ["arg1"]]], undefined, 0)
            ]);
        });

        it("should return the AST for an if block with iteratorNum", () => {
            const flows = [["if", ["testArg"], [["action1", ["arg1"]]]]];
            const iteratorNum = 2;
            JSInterface.isMethod.mockReturnValue(true);
            JSInterface.isClampBlock.mockReturnValue(false);

            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([
                ASTUtils._getIfAST(["testArg"], [["action1", ["arg1"]]], undefined, iteratorNum)
            ]);
        });

        it("should return the AST for an if-else block", () => {
            const flows = [["ifthenelse", ["testArg"], ["ifFlow"], ["elseFlow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([
                ASTUtils._getIfAST(["testArg"], ["ifFlow"], ["elseFlow"], iteratorNum)
            ]);
        });

        it("should return the AST for a repeat block", () => {
            const flows = [["repeat", ["testArg"], ["flow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([ASTUtils._getForLoopAST(["testArg"], ["flow"], iteratorNum)]);
        });

        it("should return the AST for a while block", () => {
            const flows = [["while", ["testArg"], ["flow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([ASTUtils._getWhileLoopAST(["testArg"], ["flow"], iteratorNum)]);
        });

        it("should return the AST for an until block", () => {
            const flows = [["until", ["testArg"], ["flow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([
                ASTUtils._getDoWhileLoopAST(["testArg"], ["flow"], iteratorNum)
            ]);
        });

        it("should return a Stop block marker for a break block", () => {
            const flows = [["break"]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([
                {
                    type: "BreakStatement",
                    label: null,
                    stopBlock: true
                }
            ]);
        });

        it("should leave a loop without a Stop block as it is", () => {
            const loop = { type: "WhileStatement", body: { type: "BlockStatement", body: [] } };
            expect(ASTUtils._getStoppableLoopAST(loop)).toBe(loop);
        });

        it("should return the AST for a switch block", () => {
            const flows = [["switch", ["testArg"], ["flow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([
                {
                    type: "SwitchStatement",
                    discriminant: ASTUtils._getArgsAST(["testArg"])[0],
                    cases: ASTUtils._getBlockAST(["flow"], iteratorNum)
                }
            ]);
        });

        it("should keep only the last Default block in a switch", () => {
            // Music Blocks runs the last Default when no Case matches,
            // and JavaScript allows only one default clause, so an
            // earlier Default must not be exported.
            const body = name => [["incrementOne", [name]]];
            const flows = [
                [
                    "switch",
                    [1],
                    [
                        ["case", [1], body("one")],
                        ["defaultcase", null, body("first")],
                        ["defaultcase", null, body("second")]
                    ]
                ]
            ];
            const result = ASTUtils._getBlockAST(flows, 0);
            expect(result[0].cases).toHaveLength(2);
            expect(result[0].cases[0].test).toEqual({ type: "Literal", value: 1 });
            expect(result[0].cases[1].test).toBeNull();
            expect(result[0].cases[1].consequent).toEqual([
                ...ASTUtils._getBlockAST(body("second"), 0),
                { type: "BreakStatement", label: null }
            ]);
        });

        it("should keep only the last of three Default blocks with no Case", () => {
            const body = name => [["incrementOne", [name]]];
            const flows = [
                [
                    "switch",
                    [1],
                    [
                        ["defaultcase", null, body("first")],
                        ["defaultcase", null, body("second")],
                        ["defaultcase", null, body("third")]
                    ]
                ]
            ];
            const result = ASTUtils._getBlockAST(flows, 0);
            expect(result[0].cases).toHaveLength(1);
            expect(result[0].cases[0].test).toBeNull();
            expect(result[0].cases[0].consequent).toEqual([
                ...ASTUtils._getBlockAST(body("third"), 0),
                { type: "BreakStatement", label: null }
            ]);
        });

        it("should return the AST for a case block", () => {
            const flows = [["case", ["testArg"], ["flow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([
                {
                    type: "SwitchCase",
                    test: ASTUtils._getArgsAST(["testArg"])[0],
                    consequent: [
                        ...ASTUtils._getBlockAST(["flow"], iteratorNum),
                        {
                            type: "BreakStatement",
                            label: null
                        }
                    ]
                }
            ]);
        });

        it("should stop after a default case instead of falling through", () => {
            const flows = [["defaultcase", null, ["flow"]]];
            const iteratorNum = 0;
            const result = ASTUtils._getBlockAST(flows, iteratorNum);
            expect(result).toEqual([
                {
                    type: "SwitchCase",
                    test: null,
                    consequent: [
                        ...ASTUtils._getBlockAST(["flow"], iteratorNum),
                        {
                            type: "BreakStatement",
                            label: null
                        }
                    ]
                }
            ]);
        });

        it("should return the AST for an increment block", () => {
            const flows = [["increment", ["testIdentifier", "testArg"]]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([
                ASTUtils._getIncrementStmntAST(["testIdentifier", "testArg"], true)
            ]);
        });

        it("should return the AST for an incrementOne block", () => {
            const flows = [["incrementOne", ["testIdentifier"]]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([ASTUtils._getIncrementStmntAST(["testIdentifier", 1], true)]);
        });

        it("should return the AST for a decrementOne block", () => {
            const flows = [["decrementOne", ["testIdentifier"]]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([ASTUtils._getIncrementStmntAST(["testIdentifier", 1], false)]);
        });

        it("should return the AST for a storein block", () => {
            const flows = [["storein", ["testIdentifier", "testArg"]]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([
                {
                    type: "VariableDeclaration",
                    kind: "var",
                    declarations: [
                        {
                            type: "VariableDeclarator",
                            id: {
                                type: "Identifier",
                                name: "testIdentifier"
                            },
                            init: ASTUtils._getArgsAST(["testArg"])[0]
                        }
                    ]
                }
            ]);
        });

        it("should return the AST for a storein2 block", () => {
            const flows = [["storein2_testIdentifier", ["testArg"]]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([
                {
                    type: "VariableDeclaration",
                    kind: "var",
                    declarations: [
                        {
                            type: "VariableDeclarator",
                            id: {
                                type: "Identifier",
                                name: "testIdentifier"
                            },
                            init: ASTUtils._getArgsAST(["testArg"])[0]
                        }
                    ]
                }
            ]);
        });

        it("should return the AST for a nameddo block", () => {
            const flows = [["nameddo_testMethod", ["testArg"]]];
            const result = ASTUtils._getBlockAST(flows);
            expect(result).toEqual([
                ASTUtils._getMethodCallAST("testMethod", ["testArg"], { action: true })
            ]);
        });

        it("serializes a do block named by text as an awaited action call", () => {
            // The tree JSGenerate builds for a do block whose name is a text block.
            const flows = [["nameddo_chorus", null, null]];
            const code = astring.generate({ type: "Program", body: ASTUtils._getBlockAST(flows) });
            expect(code).toContain("await chorus(mouse);");
        });
    });

    describe("getMethodAST", () => {
        it("should return the AST for a method", () => {
            const methodName = "testMethod";
            const tree = ["flow"];
            const result = ASTUtils.getMethodAST(methodName, tree);
            expect(result).toEqual({
                type: "VariableDeclaration",
                kind: "let",
                declarations: [
                    {
                        type: "VariableDeclarator",
                        id: {
                            type: "Identifier",
                            name: `${methodName}`
                        },
                        init: {
                            type: "ArrowFunctionExpression",
                            params: [
                                {
                                    type: "Identifier",
                                    name: "mouse"
                                },
                                {
                                    type: "AssignmentPattern",
                                    left: {
                                        type: "Identifier",
                                        name: "actionArgs"
                                    },
                                    right: {
                                        type: "ArrayExpression",
                                        elements: [
                                            {
                                                type: "Literal",
                                                value: null
                                            }
                                        ]
                                    }
                                }
                            ],
                            body: {
                                type: "BlockStatement",
                                body: [
                                    ...ASTUtils._getBlockAST(tree),
                                    {
                                        type: "ReturnStatement",
                                        argument: {
                                            type: "MemberExpression",
                                            object: {
                                                type: "Identifier",
                                                name: "mouse"
                                            },
                                            computed: false,
                                            property: {
                                                type: "Identifier",
                                                name: "ENDFLOW"
                                            }
                                        }
                                    }
                                ]
                            },
                            async: true,
                            expression: false
                        }
                    }
                ]
            });
        });
    });

    describe("action names", () => {
        const acorn = require("../../../lib/acorn.min");

        // Exports an action with this name plus a call to it, and parses the result back.
        const exportAction = name => {
            const program = {
                type: "Program",
                sourceType: "script",
                body: [
                    ASTUtils.getMethodAST(name, []),
                    ASTUtils._getBlockAST([["nameddo_" + name, null, null]])[0]
                ]
            };
            const code = astring.generate(program);
            const parsed = acorn.parse(`(async () => { ${code} })`, { ecmaVersion: 2020 });
            const body = parsed.body[0].expression.body.body;
            return {
                code,
                defined: body[0].declarations[0].id.name,
                called: body[1].expression.argument.callee.name
            };
        };

        it("keeps names that are already identifiers", () => {
            for (const name of ["action", "chorus2", "verse_1", "ドレミ"]) {
                expect(exportAction(name).defined).toBe(name);
            }
        });

        it.each([
            ["La Marseilles1", "La_Marseilles1"],
            ["1st verse", "_1st_verse"],
            ["chorus-2", "chorus_2"],
            ["do", "_do"],
            ["delete", "_delete"],
            ["mouse", "_mouse"],
            ["Math", "_Math"],
            ["", "_"]
        ])("exports %p as %p, defined and called the same way", (name, identifier) => {
            const { defined, called } = exportAction(name);
            expect(defined).toBe(identifier);
            expect(called).toBe(identifier);
        });

        it("keeps join controls, which are valid after the first character", () => {
            expect(exportAction("a\u200Cb").defined).toBe("a\u200Cb");
            expect(exportAction("\u200Cb").defined).toBe("_\u200Cb");
        });

        describe("when two names convert to the same identifier", () => {
            afterEach(() => ASTUtils.setActionNames([]));

            it("keeps the name that is already an identifier and suffixes the other", () => {
                ASTUtils.setActionNames(["chorus-2", "chorus_2", "chorus 2"]);
                expect(exportAction("chorus_2").defined).toBe("chorus_2");
                expect(exportAction("chorus-2").defined).toBe("chorus_2_2");
                const { defined, called } = exportAction("chorus 2");
                expect(defined).toBe("chorus_2_3");
                expect(called).toBe("chorus_2_3");
            });

            it("does not convert a name onto a box variable", () => {
                ASTUtils.setActionNames(["chorus-2"], ["chorus_2", "not a name"]);
                expect(exportAction("chorus-2").defined).toBe("chorus_2_2");
            });
        });

        describe("getBoxNames", () => {
            it("finds storein and storein2 boxes at any depth", () => {
                const trees = [
                    [
                        ["storein", ["pitch", 5]],
                        ["repeat", [2], [["storein2_count", [1]]]]
                    ],
                    [["print", ["storein"]]]
                ];
                expect(ASTUtils.getBoxNames(trees)).toEqual(["pitch", "count"]);
            });
        });
    });

    describe("box names", () => {
        const acorn = require("../../../lib/acorn.min");

        // Stores, increments and reads a box with this name inside a mouse, then parses the code.
        const exportBox = name => {
            const body = ASTUtils._getBlockAST([
                ["storein", [name, 5]],
                ["storein2_" + name, [5]],
                ["increment", [["box", name], 2]],
                ["decrementOne", [["box", name]]]
            ]);
            body.push({
                type: "ExpressionStatement",
                expression: ASTUtils._getArgsAST([["box", name]])[0]
            });
            const code = astring.generate({ type: "Program", body });
            acorn.parse(`(async mouse => { ${code} })`, { ecmaVersion: 2020 });
            return code;
        };

        it("exports a box whose name is an identifier as a variable", () => {
            const code = exportBox("count");
            expect(code).toContain("var count = 5;");
            expect(code).toContain("count = count + 2;");
            expect(code).not.toContain("Box(");
        });

        it.each(["class", "for", "new", "mouse", "Math", "actionArgs", "undefined"])(
            "exports a box named %p through setBox and getBox",
            name => {
                const code = exportBox(name);
                expect(code).not.toMatch(/\bvar\b/);
                expect(code).toContain(`await mouse.setBox("${name}", 5);`);
                expect(code).toContain(`await mouse.incrementBox("${name}", 2);`);
                expect(code).toContain(`mouse.getBox("${name}")`);
            }
        );
    });

    describe("boxes shared between stacks", () => {
        afterEach(() => ASTUtils.setSharedBoxes([]));

        // Exports each stack, printing its reads after its flows, and runs the stacks in order
        // against one set of boxes.
        const run = async stacks => {
            ASTUtils.setSharedBoxes(stacks.map(({ flows, reads = [] }) => [...flows, reads]));
            const codes = stacks.map(({ flows, reads = [] }) => {
                const body = ASTUtils._getBlockAST(flows);
                for (const read of ASTUtils._getArgsAST(reads)) {
                    body.push({
                        type: "ExpressionStatement",
                        expression: ASTUtils._getMouseCallExpression("print", [read])
                    });
                }
                return astring.generate({ type: "Program", body });
            });
            const { normalizeBoxName } = require("../../blocks/BoxesBlocks");
            const boxes = {};
            const printed = [];
            const mouse = {
                setBox: (name, value) => (boxes[normalizeBoxName(name)] = value),
                getBox: name => boxes[normalizeBoxName(name)],
                incrementBox: (name, delta) => {
                    const key = normalizeBoxName(name);
                    boxes[key] = (boxes[key] ?? 0) + delta;
                },
                print: value => printed.push(value)
            };
            const AsyncFunction = (async () => {}).constructor;
            for (const code of codes) {
                await new AsyncFunction("mouse", code)(mouse);
            }
            return { codes, printed, boxes };
        };

        it("keeps a box used in only one stack as a variable", async () => {
            const { codes, printed } = await run([
                {
                    flows: [
                        ["storein2_count", [5]],
                        ["increment", [["box", "count"], 2]]
                    ],
                    reads: [["box", "count"]]
                }
            ]);
            expect(codes[0]).toContain("var count = 5;");
            expect(codes[0]).not.toContain("Box(");
            expect(printed).toEqual([7]);
        });

        it("lets a stack read and change a box another stack stored", async () => {
            const { codes, printed } = await run([
                { flows: [["storein", ["count", 5]]] },
                {
                    flows: [["increment", [["box", "count"], 2]]],
                    reads: [
                        ["box", "count"],
                        ["box", ["count"]]
                    ]
                }
            ]);
            expect(codes[0]).toContain('mouse.setBox("count", 5)');
            expect(codes[1]).toContain('mouse.incrementBox("count", 2)');
            expect(codes.join("\n")).not.toContain("var ");
            expect(printed).toEqual([7, 7]);
        });

        it.each([
            [["increment", ["count", 2]], 7],
            [["incrementOne", ["count"]], 6],
            [["decrementOne", ["count"]], 4]
        ])(
            "shares a box that another stack changes with %j naming it by text",
            async (flow, expected) => {
                const { codes, boxes } = await run([
                    { flows: [["storein2_count", [5]]] },
                    { flows: [flow] }
                ]);
                expect(codes.join("\n")).not.toContain("var ");
                expect(boxes.count).toBe(expected);
            }
        );

        it("reads a box that no stack stores through getBox", async () => {
            const { codes } = await run([{ flows: [], reads: [["box", "count"]] }]);
            expect(codes[0]).toContain('mouse.getBox("count")');
        });

        it("doesn't share boxes from an earlier program", async () => {
            await run([
                { flows: [["storein2_count", [5]]] },
                { flows: [], reads: [["box", "count"]] }
            ]);
            const { codes } = await run([{ flows: [["storein2_count", [5]]] }]);
            expect(codes[0]).toContain("var count = 5;");
        });

        it("reads a box indirectly when another box supplies its name", async () => {
            const { codes, printed } = await run([
                {
                    flows: [
                        ["storein2_score", [42]],
                        ["storein2_key", ["score"]]
                    ],
                    reads: [["box", [["box", "key"]]]]
                }
            ]);
            expect(codes[0]).not.toContain("var ");
            expect(codes[0]).toContain('mouse.getBox(mouse.getBox("key"))');
            expect(printed).toEqual([42]);
        });

        it("uses runtime storage when a box is written indirectly and read directly", async () => {
            const { codes, printed } = await run([
                {
                    flows: [
                        ["storein2_score", [1]],
                        ["storein2_key", ["score"]],
                        ["storein", [["box", "key"], 42]]
                    ],
                    reads: [["box", "score"]]
                }
            ]);
            expect(codes[0]).not.toContain("var ");
            expect(codes[0]).toContain('mouse.setBox(mouse.getBox("key"), 42)');
            expect(printed).toEqual([42]);
        });

        it("supports nested indirect box reads", async () => {
            const { printed } = await run([
                {
                    flows: [
                        ["storein2_score", [42]],
                        ["storein2_ptr", ["score"]],
                        ["storein2_key", ["ptr"]]
                    ],
                    reads: [["box", [["box", [["box", "key"]]]]]]
                }
            ]);
            expect(printed).toEqual([42]);
        });

        it("resets dynamic box tracking between programs", async () => {
            await run([
                {
                    flows: [
                        ["storein2_score", [42]],
                        ["storein2_key", ["score"]]
                    ],
                    reads: [["box", [["box", "key"]]]]
                }
            ]);
            const { codes, printed } = await run([
                {
                    flows: [["storein2_score", [42]]],
                    reads: [
                        ["box", "score"],
                        ["box", ["score"]]
                    ]
                }
            ]);
            expect(codes[0]).toContain("var score = 42;");
            expect(codes[0]).not.toContain("Box(");
            expect(printed).toEqual([42, 42]);
        });

        it("keeps static box aliases with surrounding whitespace on runtime storage", async () => {
            const { codes, printed } = await run([
                {
                    flows: [
                        ["storein2_score", [42]],
                        ["storein", [" score ", 10]]
                    ],
                    reads: [["box", "score"]]
                }
            ]);
            expect(codes[0]).not.toContain("var ");
            expect(codes[0]).toContain('mouse.setBox("score", 42)');
            expect(codes[0]).toContain('mouse.setBox(" score ", 10)');
            expect(printed).toEqual([10]);
        });
    });

    describe("getMouseAST", () => {
        it("should return the AST for a mouse", () => {
            const tree = ["flow"];
            const result = ASTUtils.getMouseAST(tree);
            expect(result).toEqual({
                type: "ExpressionStatement",
                expression: {
                    type: "NewExpression",
                    callee: {
                        type: "Identifier",
                        name: "Mouse"
                    },
                    arguments: [
                        {
                            type: "ArrowFunctionExpression",
                            params: [
                                {
                                    type: "Identifier",
                                    name: "mouse"
                                }
                            ],
                            body: {
                                type: "BlockStatement",
                                body: [
                                    ...ASTUtils._getBlockAST(tree),
                                    {
                                        type: "ReturnStatement",
                                        argument: {
                                            type: "MemberExpression",
                                            object: {
                                                type: "Identifier",
                                                name: "mouse"
                                            },
                                            computed: false,
                                            property: {
                                                type: "Identifier",
                                                name: "ENDMOUSE"
                                            }
                                        }
                                    }
                                ]
                            },
                            async: true,
                            expression: false
                        }
                    ]
                }
            });
        });

        it("should return a new deep clone instance independent of _mouseAST", () => {
            const mouseAst1 = ASTUtils.getMouseAST([]);
            const mouseAst2 = ASTUtils.getMouseAST([]);
            expect(mouseAst1).not.toBe(mouseAst2);
            expect(mouseAst1).not.toBe(ASTUtils._mouseAST);
        });

        it("should export a repeat containing an if with a nested repeat", async () => {
            const tree = [
                [
                    "repeat",
                    [2],
                    [
                        ["if", [["less", [1, 2]]], [["repeat", [3], [["print", ["hello"]]]]]],
                        ["if", [["less", [2, 1]]], [["print", ["never"]]]]
                    ]
                ]
            ];

            JSInterface.isSetter.mockReturnValue(false);
            JSInterface.isMethod.mockReturnValue(true);
            JSInterface.isClampBlock.mockReturnValue(false);
            JSInterface.isGetter.mockReturnValue(false);
            JSInterface.methodReturns.mockReturnValue(false);
            JSInterface.getMethodName.mockImplementation(methodName => methodName);
            JSInterface.rearrangeMethodArgs.mockImplementation((methodName, args) => args);

            const code = astring.generate(ASTUtils.getMouseAST(tree));
            expect(code).toContain("let i0 = 0");
            expect(code).toContain("let i1 = 0");

            const printed = [];
            let flow;
            new Function("Mouse", code)(function Mouse(mouseFlow) {
                flow = mouseFlow;
            });
            await flow({ print: value => printed.push(value) });
            expect(printed).toEqual(["hello", "hello", "hello", "hello", "hello", "hello"]);
        });
    });
});
