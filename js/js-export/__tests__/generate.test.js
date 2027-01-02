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

const { JSGenerate } = require("../generate");
global.last = jest.fn(array => array[array.length - 1]);
const globalActivity = {
    blocks: {
        stackList: [],
        blockList: {},
        findStacks: jest.fn()
    }
};
global.globalActivity = globalActivity;
global.console = {
    log: jest.fn(),
    error: jest.fn(),
    warn: jest.fn()
};
const ASTUtils = {
    get BAREBONE_AST() {
        return { type: "Program", body: [] };
    },
    getMethodAST: jest.fn(),
    getMouseAST: jest.fn(),
    setActionNames: jest.fn(),
    setStoppingActions: jest.fn(),
    setSharedBoxes: jest.fn(),
    getBoxNames: jest.fn(() => []),
    _getActionIdentifier: jest.fn(name => name.replace(/ /g, "_")),
    skippedBlocks: new Set()
};
const astring = {
    generate: jest.fn()
};

global.ASTUtils = ASTUtils;
global.astring = astring;
global.JSInterface = { isGetter: jest.fn(() => false) };

global.JSInterface = {
    isGetter: jest.fn(name => name === "myGetter")
};

describe("JSGenerate Class", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        JSGenerate.startBlocks = [];
        JSGenerate.actionBlocks = [];
        JSGenerate.startTrees = [];
        JSGenerate.actionTrees = [];
        JSGenerate.actionNames = [];
        JSGenerate.AST = { type: "Program", body: [] };
        JSGenerate.code = "";
        JSGenerate.generateFailed = false;
        JSGenerate.convertedStacks = [];
        JSGenerate.skippedStacks = [];
    });

    test("should generate correct AST structure", () => {
        JSGenerate.actionTrees = [[["action", null, null]]];
        JSGenerate.actionNames = ["action1"];
        JSGenerate.startTrees = [[["start", null, null]]];

        const expectedAST = {
            type: "Program",
            body: [{ type: "Method" }, { type: "Mouse" }]
        };

        ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockReturnValue("generated code");

        JSGenerate.generateCode();

        expect(JSGenerate.AST).toEqual(expectedAST);
        expect(JSGenerate.code).toBe("generated code");
        expect(JSGenerate.generateFailed).toBe(false);
    });

    test("should leave out a stack whose AST can't be generated and keep the rest", () => {
        JSGenerate.actionBlocks = [5];
        JSGenerate.actionTrees = [[["action", null, null]]];
        JSGenerate.actionNames = ["action1"];
        JSGenerate.startBlocks = [1];
        JSGenerate.startTrees = [[["start", null, null]]];

        ASTUtils.getMethodAST.mockImplementationOnce(() => {
            throw new Error("Failed to generate AST");
        });
        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockReturnValue("mouse code");

        JSGenerate.generateCode();

        expect(JSGenerate.generateFailed).toBe(false);
        expect(console.error).toHaveBeenCalledWith(
            "CANNOT GENERATE ABSTRACT SYNTAX TREE\nError:",
            expect.any(Error)
        );
        expect(JSGenerate.AST.body).toEqual([{ type: "Mouse" }]);
        expect(JSGenerate.code).toBe("mouse code");
        expect(JSGenerate.convertedStacks).toEqual([1]);
        expect(JSGenerate.skippedStacks).toEqual([
            { blk: 5, name: "action1", error: "Failed to generate AST" }
        ]);
    });

    test("should not stand in an empty mouse for a stack it can't convert", () => {
        JSGenerate.startBlocks = [1];
        JSGenerate.startTrees = [[["duplicatenotes", [2], []]]];

        ASTUtils.getMouseAST.mockImplementationOnce(() => {
            throw 'CANNOT PROCESS "duplicatenotes" BLOCK';
        });
        astring.generate.mockReturnValue("MusicBlocks.run();");

        JSGenerate.generateCode();

        expect(JSGenerate.generateFailed).toBe(false);
        expect(ASTUtils.getMouseAST).not.toHaveBeenCalledWith([]);
        expect(JSGenerate.AST.body).toEqual([]);
        expect(JSGenerate.convertedStacks).toEqual([]);
        expect(JSGenerate.skippedStacks).toEqual([
            { blk: 1, name: null, error: 'CANNOT PROCESS "duplicatenotes" BLOCK' }
        ]);
    });

    test("should keep actions in code order ahead of mice", () => {
        JSGenerate.actionBlocks = [7, 9];
        JSGenerate.actionTrees = [[["a", null, null]], [["b", null, null]]];
        JSGenerate.actionNames = ["first", "second"];
        JSGenerate.startBlocks = [1];
        JSGenerate.startTrees = [[["start", null, null]]];

        ASTUtils.getMethodAST.mockImplementation(name => ({ type: "Method", name }));
        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockReturnValue("code");

        JSGenerate.generateCode();

        expect(JSGenerate.AST.body).toEqual([
            { type: "Method", name: "first" },
            { type: "Method", name: "second" },
            { type: "Mouse" }
        ]);
        expect(JSGenerate.convertedStacks).toEqual([7, 9, 1]);
        expect(JSGenerate.skippedStacks).toEqual([]);
        ASTUtils.getMethodAST.mockReset();
    });

    test("should convert no stacks when the code can't be written out", () => {
        JSGenerate.startBlocks = [1];
        JSGenerate.startTrees = [[["start", null, null]]];

        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate
            .mockImplementationOnce(() => {
                throw new Error("Invalid AST");
            })
            .mockReturnValueOnce("fallback code");

        JSGenerate.generateCode();

        expect(JSGenerate.generateFailed).toBe(true);
        expect(JSGenerate.convertedStacks).toEqual([]);
    });

    test("should map each action's identifier back to its name", () => {
        const RealASTUtils = jest.requireActual("../ASTutils");
        ASTUtils.setActionNames.mockImplementationOnce(RealASTUtils.setActionNames);
        ASTUtils._getActionIdentifier.mockImplementation(RealASTUtils._getActionIdentifier);
        JSGenerate.actionBlocks = [0, 5];
        JSGenerate.actionTrees = [[], []];
        JSGenerate.actionNames = ["chorus 2", "chorus_2"];

        ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
        astring.generate.mockReturnValue("code");

        JSGenerate.generateCode();

        expect(JSGenerate.actionIdentifiers).toEqual(
            new Map([
                ["chorus_2_2", "chorus 2"],
                ["chorus_2", "chorus_2"]
            ])
        );
        ASTUtils.getMethodAST.mockReset();
        ASTUtils._getActionIdentifier.mockImplementation(name => name.replace(/ /g, "_"));
    });

    test("should keep a stack that calls a left out action as blocks with it", () => {
        const call = name => ({
            type: "CallExpression",
            callee: { type: "Identifier", name },
            arguments: []
        });
        JSGenerate.actionBlocks = [0, 5, 9];
        JSGenerate.actionTrees = [[], [], []];
        JSGenerate.actionNames = ["chorus", "verse", "bridge"];
        JSGenerate.startBlocks = [12, 20];
        JSGenerate.startTrees = [[], []];

        ASTUtils.getMethodAST.mockImplementation(name => {
            if (name === "chorus") throw new Error('CANNOT PROCESS "show" BLOCK');
            return { type: "Method", body: [call(name === "verse" ? "chorus" : "mouse")] };
        });
        ASTUtils.getMouseAST
            .mockReturnValueOnce({ type: "Mouse", body: [{ argument: call("verse") }] })
            .mockReturnValueOnce({ type: "Mouse", body: [call("bridge")] });
        astring.generate.mockReturnValue("code");

        JSGenerate.generateCode();

        expect(JSGenerate.convertedStacks).toEqual([9, 20]);
        expect(JSGenerate.skippedStacks).toEqual([
            { blk: 0, name: "chorus", error: 'CANNOT PROCESS "show" BLOCK' },
            { blk: 5, name: "verse", error: 'CALLS "chorus" WHICH IS KEPT AS BLOCKS' },
            { blk: 12, name: null, error: 'CALLS "verse" WHICH IS KEPT AS BLOCKS' }
        ]);
        expect(JSGenerate.AST.body).toHaveLength(2);
        expect([...JSGenerate.stackASTs.keys()]).toEqual([9, 20]);
        expect(JSGenerate.stackASTs.get(20)).toBe(
            JSON.stringify({ type: "Mouse", body: [call("bridge")] })
        );
        ASTUtils.getMethodAST.mockReset();
        ASTUtils.getMouseAST.mockReset();
    });

    test("should snapshot a stack the same when another action shifts its identifiers", () => {
        const RealASTUtils = jest.requireActual("../ASTutils");
        ASTUtils.setActionNames.mockImplementation(RealASTUtils.setActionNames);
        ASTUtils._getActionIdentifier.mockImplementation(RealASTUtils._getActionIdentifier);
        ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
        ASTUtils.getMouseAST.mockImplementation(() => ({
            type: "CallExpression",
            callee: { type: "Identifier", name: RealASTUtils._getActionIdentifier("chorus 2") },
            arguments: []
        }));
        astring.generate.mockReturnValue("code");
        JSGenerate.startBlocks = [12];
        JSGenerate.startTrees = [[]];
        const snapshot = actionNames => {
            JSGenerate.actionBlocks = actionNames.map((name, i) => i);
            JSGenerate.actionTrees = actionNames.map(() => []);
            JSGenerate.actionNames = actionNames;
            JSGenerate.generateCode();
            return JSGenerate.stackASTs.get(12);
        };

        const before = snapshot(["chorus 2"]);
        const after = snapshot(["chorus 2", "chorus_2"]);

        expect(RealASTUtils._getActionIdentifier("chorus 2")).toBe("chorus_2_2");
        expect(after).toBe(before);
        ASTUtils.setActionNames.mockReset();
        ASTUtils._getActionIdentifier.mockImplementation(name => name.replace(/ /g, "_"));
        ASTUtils.getMethodAST.mockReset();
        ASTUtils.getMouseAST.mockReset();
    });

    test("should snapshot an action differently once it is renamed to the same identifier", () => {
        const RealASTUtils = jest.requireActual("../ASTutils");
        ASTUtils.setActionNames.mockImplementation(RealASTUtils.setActionNames);
        ASTUtils._getActionIdentifier.mockImplementation(RealASTUtils._getActionIdentifier);
        ASTUtils.getMethodAST.mockImplementation(name => ({
            type: "VariableDeclaration",
            declarations: [
                {
                    id: { type: "Identifier", name: RealASTUtils._getActionIdentifier(name) },
                    init: { type: "ArrowFunctionExpression" }
                }
            ]
        }));
        astring.generate.mockReturnValue("code");
        const snapshot = name => {
            JSGenerate.actionBlocks = [0];
            JSGenerate.actionTrees = [[]];
            JSGenerate.actionNames = [name];
            JSGenerate.generateCode();
            return JSGenerate.stackASTs.get(0);
        };

        const before = snapshot("chorus 2");
        const after = snapshot("chorus_2");

        expect(RealASTUtils._getActionIdentifier("chorus_2")).toBe("chorus_2");
        expect(after).not.toBe(before);
        ASTUtils.setActionNames.mockReset();
        ASTUtils._getActionIdentifier.mockImplementation(name => name.replace(/ /g, "_"));
        ASTUtils.getMethodAST.mockReset();
    });

    describe("box reads named like an action", () => {
        const RealASTUtils = jest.requireActual("../ASTutils");
        const snapshot = (actionNames, box) => {
            ASTUtils.getMouseAST.mockReturnValueOnce({
                type: "CallExpression",
                callee: {
                    type: "MemberExpression",
                    property: { type: "Identifier", name: "print" }
                },
                arguments: [{ type: "Identifier", name: box }]
            });
            JSGenerate.actionBlocks = actionNames.map((name, i) => i);
            JSGenerate.actionTrees = actionNames.map(() => []);
            JSGenerate.actionNames = actionNames;
            JSGenerate.generateCode();
            return JSGenerate.stackASTs.get(12);
        };

        beforeEach(() => {
            ASTUtils.setActionNames.mockImplementation(RealASTUtils.setActionNames);
            ASTUtils._getActionIdentifier.mockImplementation(RealASTUtils._getActionIdentifier);
            ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
            astring.generate.mockReturnValue("code");
            JSGenerate.startBlocks = [12];
            JSGenerate.startTrees = [[]];
        });

        afterEach(() => {
            ASTUtils.setActionNames.mockReset();
            ASTUtils._getActionIdentifier.mockImplementation(name => name.replace(/ /g, "_"));
            ASTUtils.getBoxNames.mockImplementation(() => []);
            ASTUtils.getMethodAST.mockReset();
            ASTUtils.getMouseAST.mockReset();
        });

        test("should snapshot a box read apart from the action that shares its name", () => {
            ASTUtils.getBoxNames.mockImplementation(() => ["foo"]);

            const shared = snapshot(["foo"], "foo_2");
            const own = snapshot(["foo"], "foo");

            expect(RealASTUtils._getActionIdentifier("foo")).toBe("foo_2");
            expect(own).not.toBe(shared);
        });

        test("should snapshot a box read the same when an action takes its name", () => {
            const before = snapshot([], "chorus_2");
            const after = snapshot(["chorus 2"], "chorus_2");

            expect(RealASTUtils._getActionIdentifier("chorus 2")).toBe("chorus_2");
            expect(after).toBe(before);
        });
    });

    test("should keep a stack that runs a left out action on each note as blocks", () => {
        const onEveryNote = name => ({
            type: "CallExpression",
            callee: {
                type: "MemberExpression",
                object: { type: "Identifier", name: "mouse" },
                property: { type: "Identifier", name: "onEveryNoteDo" }
            },
            arguments: [{ type: "Literal", value: name }]
        });
        JSGenerate.actionBlocks = [0];
        JSGenerate.actionTrees = [[]];
        JSGenerate.actionNames = ["chorus"];
        JSGenerate.startBlocks = [12, 20];
        JSGenerate.startTrees = [[], []];

        ASTUtils.getMethodAST.mockImplementation(() => {
            throw new Error('CANNOT PROCESS "duplicatenotes" BLOCK');
        });
        ASTUtils.getMouseAST
            .mockReturnValueOnce({ type: "Mouse", body: [onEveryNote("chorus")] })
            .mockReturnValueOnce({ type: "Mouse", body: [onEveryNote("verse")] });
        astring.generate.mockReturnValue("code");

        JSGenerate.generateCode();

        expect(JSGenerate.convertedStacks).toEqual([20]);
        expect(JSGenerate.skippedStacks[1]).toEqual({
            blk: 12,
            name: null,
            error: 'CALLS "chorus" WHICH IS KEPT AS BLOCKS'
        });
        ASTUtils.getMethodAST.mockReset();
        ASTUtils.getMouseAST.mockReset();
    });

    test("should print stacks tree", () => {
        JSGenerate.startTrees = [[["start", null, null]]];
        JSGenerate.actionTrees = [[["action", null, null]]];
        JSGenerate.actionNames = ["action1"];

        JSGenerate.printStacksTree();

        expect(console.log).toHaveBeenCalledWith(
            "\n   %c START ",
            "background: navy; color: white; font-weight: bold"
        );
        expect(console.log).toHaveBeenCalledWith(
            "\n   %c ACTION ",
            "background: green; color: white; font-weight: bold"
        );
    });

    test("should print tagged bool and box args when run with printing on", () => {
        window.BooleanBlock = class BooleanBlock {};
        const booleanProtoblock = new window.BooleanBlock();
        booleanProtoblock.style = "value";

        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "print",
                connections: [1, 3, 4, null],
                protoblock: { style: "command", args: 2 }
            },
            3: {
                name: "boolean",
                value: "true",
                connections: [2],
                protoblock: booleanProtoblock
            },
            4: {
                name: "namedbox",
                privateData: "score",
                connections: [2],
                protoblock: { style: "value" }
            }
        };
        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockReturnValue("code");

        expect(() => JSGenerate.run(true, false)).not.toThrow();
        expect(console.log).toHaveBeenCalledWith(
            expect.stringContaining("print : %c(bool(true), box(score))"),
            "background: mediumslateblue",
            "background; none",
            "color: dodgerblue"
        );

        // A box name saved as a number is still a name, so it is tagged as text.
        globalActivity.blocks.blockList[4].privateData = 1;
        JSGenerate.generateStacksTree();
        expect(JSGenerate.startTrees[0][0][1]).toEqual([
            ["bool", true],
            ["box", "1"]
        ]);
    });

    test("should print a nested box block arg as a nested arg list", () => {
        // A real box block arrives as ["box", [args]], unlike the tagged
        // named-box scalar ["box", name]; the printer must not flatten it.
        JSGenerate.startTrees = [[["print", [["box", [["plus", [1, 2]]]]], null]]];
        JSGenerate.actionTrees = [];

        JSGenerate.printStacksTree();

        expect(console.log).toHaveBeenCalledWith(
            expect.stringContaining("print : %c(box(plus(1, 2)))"),
            "background: mediumslateblue",
            "background; none",
            "color: dodgerblue"
        );
    });

    test("should handle empty start and action trees", () => {
        JSGenerate.startTrees = [];
        JSGenerate.actionTrees = [];

        JSGenerate.printStacksTree();

        expect(console.log).toHaveBeenCalledWith("%cno start trees generated", "color: tomato");
        expect(console.log).toHaveBeenCalledWith("%cno action trees generated", "color: tomato");
    });

    test("should handle invalid action name", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3] },
            2: { name: "namedbox", value: null, connections: [null] },
            3: { name: "value", value: "arg1", connections: [null] }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionNames).toEqual([]);
        expect(JSGenerate.actionBlocks).toEqual([]);
    });

    test("should keep action blocks in step with their names past an unnamed action", () => {
        globalActivity.blocks.stackList = [1, 4];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3] },
            2: { name: "text", value: null, connections: [1] },
            3: { name: "hidden", connections: [1, null] },
            4: { name: "action", trash: false, connections: [null, 5, 6] },
            5: { name: "text", value: "chorus", connections: [4] },
            6: { name: "hidden", connections: [4, null] }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionBlocks).toEqual([4]);
        expect(JSGenerate.actionNames).toEqual(["chorus"]);
        expect(JSGenerate.actionTrees).toHaveLength(1);
    });

    test("should handle invalid block connections", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "start", trash: false, connections: [] }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.startTrees).toEqual([[]]);
    });

    test("should handle hspace followed by a missing block", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "forward",
                connections: [1, 3],
                protoblock: { style: "arg", args: 1 }
            },
            3: {
                name: "hspace",
                connections: [2, 4],
                protoblock: { style: "value" }
            }
        };

        expect(() => JSGenerate.generateStacksTree()).not.toThrow();

        const forwardBlock = JSGenerate.startTrees[0][0];

        expect(forwardBlock[0]).toBe("forward");
        expect(forwardBlock[1]).toEqual([null]);
    });

    test("should handle a block without a protoblock", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "forward",
                connections: [1, null]
            }
        };

        expect(() => JSGenerate.generateStacksTree()).not.toThrow();
        expect(JSGenerate.startTrees).toEqual([[["forward", null, null]]]);
    });

    test("should handle a connected argument block without a protoblock", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "forward",
                connections: [1, 3, null],
                protoblock: { style: "basic", args: 1 }
            },
            3: {
                name: "number",
                connections: [2]
            }
        };

        expect(() => JSGenerate.generateStacksTree()).not.toThrow();
        expect(JSGenerate.startTrees).toEqual([[["forward", [null], null]]]);
    });

    test("should handle a connected argument block without a protoblock after hspace", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "forward",
                connections: [1, 3, null],
                protoblock: { style: "basic", args: 1 }
            },
            3: {
                name: "hspace",
                connections: [2, 4],
                protoblock: { style: "basic", args: 1 }
            },
            4: {
                name: "number",
                connections: [3]
            }
        };

        expect(() => JSGenerate.generateStacksTree()).not.toThrow();
        expect(JSGenerate.startTrees).toEqual([[["forward", [null], null]]]);
    });

    test("should handle an hspace with missing target block", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "forward",
                connections: [1, 3, null],
                protoblock: { style: "basic", args: 1 }
            },
            3: {
                name: "hspace",
                connections: [2, null],
                protoblock: { style: "basic", args: 1 }
            }
        };

        expect(() => JSGenerate.generateStacksTree()).not.toThrow();
        expect(JSGenerate.startTrees).toEqual([[["forward", [null], null]]]);
    });

    test("should run code generator with print options", () => {
        JSGenerate.actionTrees = [[["action", null, null]]];
        JSGenerate.actionNames = ["action1"];
        JSGenerate.startTrees = [[["start", null, null]]];

        ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockReturnValue("generated code");

        JSGenerate.run(true, true);

        expect(console.log).toHaveBeenCalledWith(
            "\n   %c STACK TREES ",
            "background: greenyellow; color: midnightblue; font-weight: bold"
        );
        expect(console.log).toHaveBeenCalledWith(
            "\n   %c CODE ",
            "background: greenyellow; color: midnightblue; font-weight: bold"
        );
        expect(console.log).toHaveBeenCalledWith("generated code");
    });

    describe("generateCode edge cases", () => {
        beforeEach(() => {
            jest.clearAllMocks();
            JSGenerate.generateFailed = false;
        });

        test("should handle astring.generate failure", () => {
            JSGenerate.actionTrees = [];
            JSGenerate.actionNames = [];
            JSGenerate.startTrees = [[["start", null, null]]];

            ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
            astring.generate
                .mockImplementationOnce(() => {
                    throw new Error("Invalid AST");
                })
                .mockReturnValueOnce("fallback code");

            JSGenerate.generateCode();

            expect(JSGenerate.generateFailed).toBe(true);
            expect(console.error).toHaveBeenCalledWith(
                "CANNOT GENERATE CODE\nError: INVALID ABSTRACT SYNTAX TREE"
            );
        });

        test("should handle multiple action trees", () => {
            JSGenerate.actionTrees = [[["action1", null, null]], [["action2", null, null]]];
            JSGenerate.actionNames = ["first", "second"];
            JSGenerate.startTrees = [];

            ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
            astring.generate.mockReturnValue("multi-action code");

            JSGenerate.generateCode();

            expect(ASTUtils.setActionNames).toHaveBeenCalledWith(["first", "second"], []);
            expect(ASTUtils.setSharedBoxes).toHaveBeenCalledWith(JSGenerate.actionTrees);
            expect(ASTUtils.getMethodAST).toHaveBeenCalledTimes(2);
            expect(JSGenerate.generateFailed).toBe(false);
        });

        test("should handle multiple start trees", () => {
            JSGenerate.actionTrees = [];
            JSGenerate.actionNames = [];
            JSGenerate.startTrees = [[["start1", null, null]], [["start2", null, null]]];

            ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
            astring.generate.mockReturnValue("multi-start code");

            JSGenerate.generateCode();

            expect(ASTUtils.getMouseAST).toHaveBeenCalledTimes(2);
            expect(JSGenerate.generateFailed).toBe(false);
        });
    });

    describe("run options", () => {
        beforeEach(() => {
            jest.clearAllMocks();
            ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
            astring.generate.mockReturnValue("code");
        });

        test("should run without printing when both options false", () => {
            JSGenerate.run(false, false);

            expect(console.log).not.toHaveBeenCalledWith(
                expect.stringContaining("STACK TREES"),
                expect.any(String)
            );
            expect(console.log).not.toHaveBeenCalledWith(
                expect.stringContaining("CODE"),
                expect.any(String)
            );
        });

        test("should print only stacks when printStacksTree is true", () => {
            JSGenerate.run(true, false);

            expect(console.log).toHaveBeenCalledWith(
                "\n   %c STACK TREES ",
                "background: greenyellow; color: midnightblue; font-weight: bold"
            );
        });

        test("should print only code when printCode is true", () => {
            JSGenerate.run(false, true);

            expect(console.log).toHaveBeenCalledWith(
                "\n   %c CODE ",
                "background: greenyellow; color: midnightblue; font-weight: bold"
            );
        });
    });
    test("should set generateFailed when astring.generate throws", () => {
        JSGenerate.actionTrees = [];
        JSGenerate.startTrees = [[["start", null, null]]];

        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockImplementationOnce(() => {
            throw new Error("Invalid AST");
        });
        astring.generate.mockReturnValueOnce("fallback code");

        JSGenerate.generateCode();

        expect(JSGenerate.generateFailed).toBe(true);
        expect(console.error).toHaveBeenCalledWith(
            "CANNOT GENERATE CODE\nError: INVALID ABSTRACT SYNTAX TREE"
        );
        expect(JSGenerate.code).toBe("fallback code");
    });

    test("should generate action tree for valid action block with connections", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3, null] },
            2: { name: "text", value: "myAction", connections: [1] },
            3: {
                name: "forward",
                connections: [1, 4, null],
                protoblock: { args: 1, style: "arg" }
            },
            4: {
                name: "number",
                value: 100,
                connections: [3],
                protoblock: {
                    args: 0,
                    style: "value",
                    __proto__: { __proto__: { constructor: { name: "ValueBlock" } } }
                }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionNames).toEqual(["myAction"]);
        expect(JSGenerate.actionTrees.length).toBe(1);
    });

    test("should export namedarg as actionArgs index, not null", () => {
        // The live "arg N" block is a value style block: its index lives
        // in privateData and its value is null.
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3, null] },
            2: { name: "text", value: "myAction", connections: [1] },
            3: {
                name: "turnright",
                connections: [1, 4, null],
                protoblock: { args: 1, style: "flow" }
            },
            4: {
                name: "namedarg",
                value: null,
                privateData: 1,
                connections: [3],
                protoblock: { args: 0, style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionNames).toEqual(["myAction"]);
        expect(JSGenerate.actionTrees).toEqual([[["turnright", [["arg", [1]]], null]]]);
    });

    test("should coerce string namedarg privateData to actionArgs index", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3, null] },
            2: { name: "text", value: "myAction", connections: [1] },
            3: {
                name: "turnright",
                connections: [1, 4, null],
                protoblock: { args: 1, style: "flow" }
            },
            4: {
                name: "namedarg",
                value: null,
                privateData: "2",
                connections: [3],
                protoblock: { args: 0, style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionTrees).toEqual([[["turnright", [["arg", [2]]], null]]]);
    });

    test("should carry namedarg through the real tree to AST path", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3, null] },
            2: { name: "text", value: "myAction", connections: [1] },
            3: {
                name: "forward",
                connections: [1, 4, null],
                protoblock: { args: 1, style: "arg" }
            },
            4: {
                name: "namedarg",
                value: null,
                privateData: 1,
                connections: [3],
                protoblock: { args: 0, style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionTrees).toEqual([[["forward", [["arg", [1]]], null]]]);

        const RealASTUtils = require("../ASTutils");
        const RealJSInterface = require("../interface");
        const savedInterface = global.JSInterface;
        global.JSInterface = RealJSInterface;
        let methodAST;
        try {
            methodAST = RealASTUtils.getMethodAST(
                JSGenerate.actionNames[0],
                JSGenerate.actionTrees[0]
            );
        } finally {
            global.JSInterface = savedInterface;
        }

        expect(JSON.stringify(methodAST)).toContain(
            '{"type":"MemberExpression","object":{"type":"Identifier","name":"actionArgs"},"property":{"type":"Literal","value":1},"computed":true}'
        );
    });

    test("should export polygons style divide with value style namedarg", () => {
        // Mirrors the polygons example: forward(divide(360, arg 1))
        // where the arg block is loaded from file as a value style
        // namedarg with a null value and the index in privateData.
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3, null] },
            2: { name: "text", value: "polygon", connections: [1] },
            3: {
                name: "forward",
                connections: [1, 4, null],
                protoblock: { args: 1, style: "flow" }
            },
            4: {
                name: "divide",
                connections: [3, 5, 6],
                protoblock: { args: 2, style: "arg" }
            },
            5: {
                name: "number",
                value: 360,
                connections: [4],
                protoblock: { args: 0, style: "value" }
            },
            6: {
                name: "namedarg",
                value: null,
                privateData: "1",
                connections: [4],
                protoblock: { args: 0, style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionTrees).toEqual([
            [["forward", [["divide", [360, ["arg", [1]]]]], null]]
        ]);

        const RealASTUtils = require("../ASTutils");
        const RealJSInterface = require("../interface");
        const savedInterface = global.JSInterface;
        global.JSInterface = RealJSInterface;
        let methodAST;
        try {
            methodAST = RealASTUtils.getMethodAST(
                JSGenerate.actionNames[0],
                JSGenerate.actionTrees[0]
            );
        } finally {
            global.JSInterface = savedInterface;
        }

        expect(JSON.stringify(methodAST)).toContain(
            '{"type":"MemberExpression","object":{"type":"Identifier","name":"actionArgs"},"property":{"type":"Literal","value":1},"computed":true}'
        );
        // 360 / actionArgs[1], not 360 / null
        expect(JSON.stringify(methodAST)).toContain(
            '"left":{"type":"Literal","value":360},"right":{"type":"MemberExpression"'
        );
    });

    test("should export polygons style repeat count with value style namedarg", () => {
        // Mirrors the polygons example: repeat(arg 1) where the count block
        // is loaded from file as ["namedarg", {"value": "1"}], so at
        // runtime its index sits in privateData and its value is null.
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: { name: "action", trash: false, connections: [null, 2, 3, null] },
            2: { name: "text", value: "polygon", connections: [1] },
            3: {
                name: "repeat",
                connections: [1, 4, 5, null],
                protoblock: { args: 2, style: "clamp" }
            },
            4: {
                name: "namedarg",
                value: null,
                privateData: "1",
                connections: [3],
                protoblock: { args: 0, style: "value" }
            },
            5: {
                name: "forward",
                connections: [3, 6, null],
                protoblock: { args: 1, style: "flow" }
            },
            6: {
                name: "number",
                value: 100,
                connections: [5],
                protoblock: { args: 0, style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionTrees).toEqual([
            [["repeat", [["arg", [1]]], [["forward", [100], null]]]]
        ]);

        const RealASTUtils = require("../ASTutils");
        const RealJSInterface = require("../interface");
        const savedInterface = global.JSInterface;
        global.JSInterface = RealJSInterface;
        let methodAST;
        try {
            methodAST = RealASTUtils.getMethodAST(
                JSGenerate.actionNames[0],
                JSGenerate.actionTrees[0]
            );
        } finally {
            global.JSInterface = savedInterface;
        }

        // doRepeatCount(actionArgs[1]), not doRepeatCount(null)
        expect(JSON.stringify(methodAST)).toContain("doRepeatCount");
        expect(JSON.stringify(methodAST)).toContain(
            '{"type":"MemberExpression","object":{"type":"Identifier","name":"actionArgs"},"property":{"type":"Literal","value":1},"computed":true}'
        );
    });

    test("should print tree with nested args including null and object", () => {
        JSGenerate.startTrees = [[["forward", [100, null, ["add", [3, 4]]], null]]];
        JSGenerate.actionTrees = [];

        JSGenerate.printStacksTree();

        expect(console.log).toHaveBeenCalledWith(
            "\n   %c START ",
            "background: navy; color: white; font-weight: bold"
        );
    });

    test("should print tree with clamp sub-tree", () => {
        JSGenerate.startTrees = [[["repeat", [3], [["forward", [100], null]]]]];
        JSGenerate.actionTrees = [];

        JSGenerate.printStacksTree();

        expect(console.log).toHaveBeenCalledTimes(4);
    });

    test("should run without printing separator when printCode is false", () => {
        globalActivity.blocks.stackList = [];
        globalActivity.blocks.blockList = {};
        ASTUtils.getMethodAST.mockReturnValue({ type: "Method" });
        ASTUtils.getMouseAST.mockReturnValue({ type: "Mouse" });
        astring.generate.mockReturnValue("code");

        JSGenerate.run(true, false);

        expect(console.log).not.toHaveBeenCalledWith(
            "%c _______________________________________",
            "color: darkorange"
        );
        expect(console.log).not.toHaveBeenCalledWith(
            "\n   %c CODE ",
            "background: greenyellow; color: midnightblue; font-weight: bold"
        );
    });

    // Tests that stub the BooleanBlock global put the previous binding back here, so later
    // tests don't see the stand-in.
    let restoreBooleanBlock = null;
    afterEach(() => {
        if (restoreBooleanBlock) {
            restoreBooleanBlock();
            restoreBooleanBlock = null;
        }
    });

    test("should generate stack trees with various block types and arguments", () => {
        globalActivity.blocks.stackList = [1, 20];
        // In the browser BooleanBlock is a global binding from protoblocks.js, not a window property.
        const hadBooleanBlock = Object.prototype.hasOwnProperty.call(global, "BooleanBlock");
        const previousBooleanBlock = global.BooleanBlock;
        restoreBooleanBlock = () => {
            if (hadBooleanBlock) global.BooleanBlock = previousBooleanBlock;
            else delete global.BooleanBlock;
        };
        global.BooleanBlock = class BooleanBlock {};
        const booleanProtoblock = new global.BooleanBlock();
        booleanProtoblock.style = "value";
        const standardGrandParent = { constructor: { name: "StandardBlock" } };
        const standardParent = Object.create(standardGrandParent);
        const standardProtoblock = Object.create(standardParent);
        standardProtoblock.style = "value";

        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "storein2",
                privateData: "myVar",
                connections: [1, 4, 3],
                protoblock: { style: "command", args: 1 }
            },
            4: {
                name: "hspace",
                connections: [2, 5],
                protoblock: { style: "spacer" }
            },
            5: {
                name: "value",
                value: 42,
                connections: [4],
                protoblock: standardProtoblock
            },
            3: {
                name: "if",
                connections: [2, 6, 7, 10, 13],
                protoblock: { style: "doubleclamp", args: 3 }
            },
            6: {
                name: "boolean",
                value: "true",
                connections: [3],
                protoblock: booleanProtoblock
            },
            7: {
                name: "nameddo",
                privateData: "myProc",
                connections: [3, 8],
                protoblock: { style: "command" }
            },
            8: { name: "hidden", connections: [7, 9], protoblock: { style: "command" } },
            9: { name: "command", connections: [8, null], protoblock: { style: "command" } },

            10: {
                name: "repeat",
                connections: [3, 11, 12, null],
                protoblock: { style: "clamp", args: 2 }
            },
            11: {
                name: "namedbox",
                privateData: "box1",
                connections: [10],
                protoblock: standardProtoblock
            },
            12: { name: "command", connections: [10, null], protoblock: { style: "command" } },
            13: { name: "command", connections: [3, null], protoblock: { style: "command" } },
            20: {
                name: "action",
                trash: false,
                connections: [null, 21, 22, null],
                protoblock: { style: "hat" }
            },
            21: {
                name: "value",
                value: "myAction",
                connections: [20],
                protoblock: standardProtoblock
            },
            22: {
                name: "myGetter",
                connections: [20, null],
                protoblock: { style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.startTrees.length).toBe(1);
        expect(JSGenerate.actionTrees.length).toBe(1);
        expect(JSGenerate.actionNames).toContain("myAction");

        const tree = JSGenerate.startTrees[0];
        expect(tree[0][0]).toBe("storein2_myVar");
        expect(tree[0][1][0]).toBe(42);
        expect(tree[1][0]).toBe("if");
        expect(tree[1][1][0]).toEqual(["bool", true]);
        expect(tree[1][2][0][0]).toBe("nameddo_myProc");
        expect(tree[1][3][0][1][0]).toEqual(["box", "box1"]);
    });

    test("should export a do block with a text name as a call to that action", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "do",
                connections: [1, 3, 4],
                protoblock: { style: "command", args: 1 }
            },
            3: { name: "text", value: "chorus", connections: [2], protoblock: { style: "value" } },
            4: {
                name: "do",
                connections: [2, 5, null],
                protoblock: { style: "command", args: 1 }
            },
            5: {
                name: "namedbox",
                privateData: "box1",
                connections: [4],
                protoblock: { style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        const tree = JSGenerate.startTrees[0];
        expect(tree[0]).toEqual(["nameddo_chorus", null, null]);
        // A name read from a box is only known at run time, so it stays a "do" block.
        expect(tree[1][0]).toBe("do");
    });

    test("should warn when clamp block flows left", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "command",
                connections: [1, 3, null],
                protoblock: { style: "command", args: 1 }
            },
            3: {
                name: "badClamp",
                connections: [2],
                protoblock: {
                    style: "clamp",
                    _style: { flows: { left: true } }
                }
            }
        };

        const warnSpy = jest.spyOn(console, "warn").mockImplementation();
        JSGenerate.generateStacksTree();
        expect(warnSpy).toHaveBeenCalledWith('CANNOT PROCESS "badClamp" BLOCK');
        warnSpy.mockRestore();
    });
    test("should print complex stack trees with nested args and flows", () => {
        JSGenerate.startTrees = [
            [
                ["block1", ["arg1", "subArg"], null],
                ["block2", null, [["flow1Block", null, null]], [["flow2Block", null, null]]]
            ]
        ];
        JSGenerate.actionTrees = [[["actionBlock", null, null]]];

        JSGenerate.printStacksTree();
        expect(console.log).toHaveBeenCalledWith(
            expect.stringContaining("(arg1, subArg)"),
            "background: mediumslateblue",
            "background; none",
            "color: dodgerblue"
        );
        expect(console.log).toHaveBeenCalledWith(
            expect.stringContaining("** NEXTFLOW **"),
            "color: green"
        );
        expect(console.log).toHaveBeenCalledWith(
            expect.stringContaining("ACTION"),
            "background: green; color: white; font-weight: bold"
        );
    });
    test("should handle astring generation errors", () => {
        JSGenerate.AST = { type: "Program", body: [] };
        astring.generate
            .mockImplementationOnce(() => {
                throw new Error("Code Gen Error");
            })
            .mockImplementationOnce(() => "fallback code");

        JSGenerate.generateCode();

        expect(JSGenerate.generateFailed).toBe(true);
        expect(console.error).toHaveBeenCalledWith(
            "CANNOT GENERATE CODE\nError: INVALID ABSTRACT SYNTAX TREE"
        );
        expect(JSGenerate.code).toBe("fallback code");
    });

    test("should preserve literal text blocks starting with box_ or bool_ distinctly from namedbox", () => {
        globalActivity.blocks.stackList = [1];
        globalActivity.blocks.blockList = {
            1: {
                name: "start",
                trash: false,
                connections: [null, 2, null],
                protoblock: { style: "hat" }
            },
            2: {
                name: "incrementOne",
                connections: [1, 3, 5],
                protoblock: { style: "command", args: 1 }
            },
            3: {
                name: "box",
                connections: [2, 4],
                protoblock: { style: "arg", args: 1 }
            },
            4: { name: "text", value: "box_x", connections: [3], protoblock: { style: "value" } },
            5: {
                name: "incrementOne",
                connections: [2, 6, null],
                protoblock: { style: "command", args: 1 }
            },
            6: {
                name: "box",
                connections: [5, 7],
                protoblock: { style: "arg", args: 1 }
            },
            7: {
                name: "namedbox",
                privateData: "target",
                connections: [6],
                protoblock: { style: "value" }
            }
        };

        JSGenerate.generateStacksTree();

        const tree = JSGenerate.startTrees[0];
        expect(tree[0]).toEqual(["incrementOne", [["box", ["box_x"]]], null]);
        expect(tree[1]).toEqual(["incrementOne", [["box", [["box", "target"]]]], null]);
    });

    describe("generateCode reporting of skippedBlocks", () => {
        test("warns with sorted skipped block names when skipUnsupportedBlocks is enabled", () => {
            JSGenerate.actionTrees = [];
            JSGenerate.actionNames = [];
            JSGenerate.startBlocks = [1];
            JSGenerate.startTrees = [[["start", null, null]]];
            astring.generate.mockReturnValue("code");
            ASTUtils.getMouseAST.mockImplementation(() => {
                ASTUtils.skippedBlocks.add("zebra");
                ASTUtils.skippedBlocks.add("apple");
                return { type: "EmptyStatement" };
            });

            JSGenerate.generateCode({ skipUnsupportedBlocks: true });

            expect(JSGenerate.generateFailed).toBe(false);
            expect(console.warn).toHaveBeenCalledWith(
                "JAVASCRIPT EXPORT IS INCOMPLETE\nNo mapping for: apple, zebra"
            );
        });

        test("clears skippedBlocks before each run and does not warn when empty", () => {
            JSGenerate.actionTrees = [];
            JSGenerate.actionNames = [];
            JSGenerate.startBlocks = [1];
            JSGenerate.startTrees = [[["start", null, null]]];
            ASTUtils.getMouseAST.mockReturnValue({ type: "EmptyStatement" });
            astring.generate.mockReturnValue("code");
            ASTUtils.skippedBlocks.add("staleBlock");

            JSGenerate.generateCode();

            expect(ASTUtils.skippedBlocks.size).toBe(0);
            expect(console.warn).not.toHaveBeenCalled();
        });
    });

    test("exports namedarg block as ['arg', [index]] inside action stacks and falls back for missing/non-numeric privateData", () => {
        globalActivity.blocks.stackList = [0, 10];
        globalActivity.blocks.blockList = {
            0: {
                name: "action",
                trash: false,
                connections: [null, 1, 2, null],
                protoblock: { style: "clamp" }
            },
            1: { name: "text", value: "poly", connections: [0], protoblock: { style: "value" } },
            2: {
                name: "repeat",
                connections: [0, 3, 4, 8],
                protoblock: { style: "clamp", args: 2 }
            },
            3: {
                name: "namedarg",
                value: null,
                privateData: "1",
                connections: [2],
                protoblock: { style: "value", args: 0 }
            },
            4: {
                name: "right",
                connections: [2, 5, null],
                protoblock: { style: "command", args: 1 }
            },
            5: {
                name: "divide",
                connections: [4, 6, 7],
                protoblock: { style: "arg", args: 2 }
            },
            6: { name: "number", value: 360, connections: [5], protoblock: { style: "value" } },
            7: {
                name: "namedarg",
                value: null,
                privateData: 2,
                connections: [5],
                protoblock: { style: "value", args: 0 }
            },
            8: {
                name: "repeat",
                connections: [2, 9, null, 13],
                protoblock: { style: "clamp", args: 2 }
            },
            9: {
                name: "namedarg",
                value: null,
                privateData: null,
                connections: [8],
                protoblock: { style: "value", args: 0 }
            },
            13: {
                name: "repeat",
                connections: [8, 14, null, 15],
                protoblock: { style: "clamp", args: 2 }
            },
            14: {
                name: "namedarg",
                value: null,
                privateData: false,
                connections: [13],
                protoblock: { style: "value", args: 0 }
            },
            15: {
                name: "repeat",
                connections: [13, 16, null, null],
                protoblock: { style: "clamp", args: 2 }
            },
            16: {
                name: "namedarg",
                value: null,
                privateData: "abc",
                connections: [15],
                protoblock: { style: "value", args: 0 }
            },
            10: {
                name: "start",
                trash: false,
                connections: [null, 11, null],
                protoblock: { style: "hat" }
            },
            11: {
                name: "right",
                connections: [10, 12, null],
                protoblock: { style: "command", args: 1 }
            },
            12: {
                name: "namedarg",
                value: null,
                privateData: "1",
                connections: [11],
                protoblock: { style: "value", args: 0 }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionTrees[0]).toEqual([
            ["repeat", [["arg", [1]]], [["right", [["divide", [360, ["arg", [2]]]]], null]]],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []]
        ]);
        expect(JSGenerate.startTrees[0]).toEqual([["right", [null], null]]);
    });

    test("falls back to ['arg', []] for empty, whitespace, undefined, NaN, Infinity and propagates inAction into doubleclamp branches", () => {
        globalActivity.blocks.stackList = [0];
        globalActivity.blocks.blockList = {
            0: {
                name: "action",
                trash: false,
                connections: [null, 1, 2, null],
                protoblock: { style: "clamp" }
            },
            1: { name: "text", value: "act", connections: [0], protoblock: { style: "value" } },
            2: {
                name: "ifthenelse",
                connections: [0, 3, 4, 6, 8],
                protoblock: { style: "doubleclamp", args: 3 }
            },
            3: { name: "boolean", value: true, connections: [2], protoblock: { style: "value" } },
            4: {
                name: "right",
                connections: [2, 5, null],
                protoblock: { style: "command", args: 1 }
            },
            5: {
                name: "namedarg",
                value: null,
                privateData: "1",
                connections: [4],
                protoblock: { style: "value", args: 0 }
            },
            6: {
                name: "left",
                connections: [2, 7, null],
                protoblock: { style: "command", args: 1 }
            },
            7: {
                name: "namedarg",
                value: null,
                privateData: "2",
                connections: [6],
                protoblock: { style: "value", args: 0 }
            },
            8: {
                name: "repeat",
                connections: [2, 9, null, 10],
                protoblock: { style: "clamp", args: 2 }
            },
            9: {
                name: "namedarg",
                value: null,
                privateData: "",
                connections: [8],
                protoblock: { style: "value", args: 0 }
            },
            10: {
                name: "repeat",
                connections: [8, 11, null, 12],
                protoblock: { style: "clamp", args: 2 }
            },
            11: {
                name: "namedarg",
                value: null,
                privateData: "   ",
                connections: [10],
                protoblock: { style: "value", args: 0 }
            },
            12: {
                name: "repeat",
                connections: [10, 13, null, 14],
                protoblock: { style: "clamp", args: 2 }
            },
            13: {
                name: "namedarg",
                value: null,
                privateData: undefined,
                connections: [12],
                protoblock: { style: "value", args: 0 }
            },
            14: {
                name: "repeat",
                connections: [12, 15, null, 16],
                protoblock: { style: "clamp", args: 2 }
            },
            15: {
                name: "namedarg",
                value: null,
                privateData: NaN,
                connections: [14],
                protoblock: { style: "value", args: 0 }
            },
            16: {
                name: "repeat",
                connections: [14, 17, null, 18],
                protoblock: { style: "clamp", args: 2 }
            },
            17: {
                name: "namedarg",
                value: null,
                privateData: Infinity,
                connections: [16],
                protoblock: { style: "value", args: 0 }
            },
            18: {
                name: "repeat",
                connections: [16, 19, null, 20],
                protoblock: { style: "clamp", args: 2 }
            },
            19: {
                name: "namedarg",
                value: null,
                privateData: -1,
                connections: [18],
                protoblock: { style: "value", args: 0 }
            },
            20: {
                name: "repeat",
                connections: [18, 21, null, 22],
                protoblock: { style: "clamp", args: 2 }
            },
            21: {
                name: "namedarg",
                value: null,
                privateData: "-1",
                connections: [20],
                protoblock: { style: "value", args: 0 }
            },
            22: {
                name: "repeat",
                connections: [20, 23, null, 24],
                protoblock: { style: "clamp", args: 2 }
            },
            23: {
                name: "namedarg",
                value: null,
                privateData: 1.5,
                connections: [22],
                protoblock: { style: "value", args: 0 }
            },
            24: {
                name: "repeat",
                connections: [22, 25, null, 26],
                protoblock: { style: "clamp", args: 2 }
            },
            25: {
                name: "namedarg",
                value: null,
                privateData: "1.5",
                connections: [24],
                protoblock: { style: "value", args: 0 }
            },
            26: {
                name: "repeat",
                connections: [24, 27, null, 28],
                protoblock: { style: "clamp", args: 2 }
            },
            27: {
                name: "namedarg",
                value: null,
                privateData: 0,
                connections: [26],
                protoblock: { style: "value", args: 0 }
            },
            28: {
                name: "repeat",
                connections: [26, 29, null, null],
                protoblock: { style: "clamp", args: 2 }
            },
            29: {
                name: "namedarg",
                value: null,
                privateData: "0",
                connections: [28],
                protoblock: { style: "value", args: 0 }
            }
        };

        JSGenerate.generateStacksTree();

        expect(JSGenerate.actionTrees[0]).toEqual([
            [
                "ifthenelse",
                [true],
                [["right", [["arg", [1]]], null]],
                [["left", [["arg", [2]]], null]]
            ],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", []]], []],
            ["repeat", [["arg", [0]]], []],
            ["repeat", [["arg", [0]]], []]
        ]);
    });
});
