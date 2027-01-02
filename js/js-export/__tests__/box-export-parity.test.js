/**
 * MusicBlocks v3.8.0
 *
 * @author Music Blocks Contributors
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

// Runs programs that use boxes in three ways and checks that all print the same: with the box
// blocks themselves, as exported JavaScript, and with the blocks that code converts back to, which
// is what Play in the JavaScript editor runs.

const {
    exportBlocksToJS,
    importJSToBlocks,
    loadBlockListIntoActivity
} = require("./conformance-harness");
const { setupBoxesBlocks, normalizeBoxName } = require("../../blocks/BoxesBlocks");
const { MusicBlocks } = require("../export");
const { isUnsafeObjectKey } = jest.requireActual("../../utils/utils-logic");

const protoblocks = {};
const testGlobals = {
    isUnsafeObjectKey,
    normalizeBoxName,
    JSEditor: { logConsole: jest.fn() },
    NOBOXERRORMSG: "Cannot find box",
    NOINPUTERRORMSG: "Missing input.",
    SOLFEGENAMES: ["do", "re", "mi", "fa", "sol", "la", "ti"]
};
const savedGlobals = {};

beforeAll(() => {
    class StubBlock {
        constructor(name) {
            this.name = name;
        }
        setup() {
            protoblocks[this.name] = this;
        }
    }
    for (const method of [
        "setPalette",
        "setHelpString",
        "beginnerBlock",
        "formBlock",
        "makeMacro"
    ]) {
        StubBlock.prototype[method] = () => {};
    }
    Object.assign(testGlobals, {
        FlowBlock: StubBlock,
        ValueBlock: StubBlock,
        LeftBlock: StubBlock
    });
    for (const name of Object.keys(testGlobals)) {
        savedGlobals[name] = global[name];
        global[name] = testGlobals[name];
    }
});

afterAll(() => {
    Object.assign(global, savedGlobals);
});

// Blocks are written as { name, value, args }; plain values stand for number, text and boolean
// blocks.
const named = name => ({ name: "namedbox", value: name });
const box = name => ({ name: "box", args: [name] });
const plus = (a, b) => ({ name: "plus", args: [a, b] });
const store = (name, value) => ({ name: "storein2", value: name, args: [value] });
const storeIn = (name, value) => ({ name: "storein", args: [name, value] });
const add = (target, value) => ({ name: "increment", args: [target, value] });
const addOne = target => ({ name: "incrementOne", args: [target] });
const subtractOne = target => ({ name: "decrementOne", args: [target] });
const print = value => ({ name: "print", args: [value] });
const call = name => ({ name: "nameddo", value: name, args: [] });

/** Builds the block list of a program from its Start stacks and its actions by name. */
const toBlockList = ({ starts, actions = {} }) => {
    const blockList = [];
    const addBlock = (name, value, parent) => {
        const info = value === undefined ? name : [name, { value }];
        blockList.push([blockList.length, info, 0, 0, [parent]]);
        return blockList[blockList.length - 1];
    };
    const addArg = (arg, parent) => {
        if (typeof arg !== "object") {
            const name = { number: "number", string: "text", boolean: "boolean" }[typeof arg];
            return addBlock(name, arg, parent)[0];
        }
        const [id, , , , connections] = addBlock(arg.name, arg.value, parent);
        for (const child of arg.args ?? []) connections.push(addArg(child, id));
        return id;
    };
    const addStack = (flows, [topId, , , , topConnections]) => {
        let connections = topConnections;
        let parent = topId;
        for (const { name, value, args } of flows) {
            const [id, , , , own] = addBlock(name, value, parent);
            connections.push(id);
            for (const arg of args) own.push(addArg(arg, id));
            connections = own;
            parent = id;
        }
        connections.push(null);
        if (flows.length > 0) topConnections.push(null);
    };
    for (const [name, flows] of Object.entries(actions)) {
        const top = addBlock("action", undefined, null);
        top[4].push(addArg(name, top[0]));
        addStack(flows, top);
    }
    for (const flows of starts) addStack(flows, addBlock("start", undefined, null));
    return blockList;
};

/** Runs the program with the flow, arg and setter methods of the box blocks. */
const runNative = blocks => {
    const activity = loadBlockListIntoActivity(blocks);
    const { blockList, stackList } = activity.blocks;
    activity.errorMsg = jest.fn();
    activity.blocks.blockSetter = (logo, blk, value, turtle) =>
        protoblocks[blockList[blk].name].setter(logo, value, turtle, blk);
    setupBoxesBlocks(activity);

    const printed = [];
    const logo = {
        boxes: {},
        parseArg: (_logo, turtle, blk) => {
            const { name, value, connections } = blockList[blk];
            if (name === "plus") {
                const [a, b] = connections.slice(1).map(c => logo.parseArg(logo, turtle, c));
                return a + b;
            }
            if (name === "neg") return -logo.parseArg(logo, turtle, connections[1]);
            return protoblocks[name] ? protoblocks[name].arg(logo, turtle, blk) : value;
        }
    };
    const runStack = first => {
        for (let blk = first; blk !== null; blk = blockList[blk].connections.at(-1)) {
            const { name, value, connections } = blockList[blk];
            if (name === "nameddo") {
                const action = stackList.find(
                    top =>
                        blockList[top].name === "action" &&
                        blockList[blockList[top].connections[1]].value === value
                );
                runStack(blockList[action].connections[2]);
                continue;
            }
            if (name === "vspace") continue;
            const args = connections.slice(1, -1).map(c => logo.parseArg(logo, 0, c));
            if (name === "print") printed.push(args[0]);
            else protoblocks[name].flow(args, logo, 0, blk);
        }
    };
    for (const top of stackList) {
        if (blockList[top].name === "start") runStack(blockList[top].connections[1]);
    }
    return { printed, errorMsg: activity.errorMsg };
};

/** Runs the exported program with the box methods the JavaScript editor runs it with. */
const runExported = async blocks => {
    const code = exportBlocksToJS(blocks);
    const boxes = {};
    globalActivity.logo = { boxes };

    const flows = [];
    const Mouse = function (flow) {
        flows.push(flow);
    };
    new Function("Mouse", "MusicBlocks", code)(Mouse, { run: () => {} });

    const printed = [];
    const { getBox, setBox, incrementBox } = MusicBlocks.prototype;
    for (const flow of flows) {
        await flow({ getBox, setBox, incrementBox, print: value => printed.push(value) });
    }
    return { code, printed, boxes };
};

const expectParity = async (program, expected) => {
    const blocks = toBlockList(program);
    expect(runNative(blocks).printed).toEqual(expected);
    const { code, printed } = await runExported(blocks);
    expect(printed).toEqual(expected);
    const converted = runNative(importJSToBlocks(code));
    expect(converted.printed).toEqual(expected);
    return code;
};

describe("box export matches native execution", () => {
    describe("a box name computed at run time", () => {
        test.each([
            [
                "reads through a box holding the name",
                [store("score", 42), store("key", "score"), print(box(named("key")))],
                [42]
            ],
            [
                "writes through a box holding the name",
                [
                    store("score", 1),
                    store("key", "score"),
                    storeIn(named("key"), 42),
                    print(named("score")),
                    print(box("score")),
                    print(box(named("key")))
                ],
                [42, 42, 42]
            ],
            [
                "follows the box holding the name when it changes",
                [
                    store("a", 1),
                    store("b", 2),
                    store("key", "a"),
                    print(box(named("key"))),
                    store("key", "b"),
                    print(box(named("key"))),
                    storeIn(named("key"), 3),
                    print(named("a")),
                    print(named("b"))
                ],
                [1, 2, 1, 3]
            ],
            [
                "changes the box holding the name through another box",
                [
                    store("a", 1),
                    store("b", 2),
                    store("key", "a"),
                    store("keyName", "key"),
                    storeIn(named("keyName"), "b"),
                    print(named("key")),
                    print(box(named("key")))
                ],
                ["b", 2]
            ],
            [
                "reaches one box through two boxes holding its name",
                [
                    store("score", 1),
                    store("key1", "score"),
                    store("key2", "score"),
                    storeIn(named("key1"), 5),
                    print(box(named("key2")))
                ],
                [5]
            ],
            [
                "follows a chain of names",
                [
                    store("score", 42),
                    store("key", "score"),
                    store("keyName", "key"),
                    print(box(named("keyName"))),
                    print(box(box(named("keyName"))))
                ],
                ["score", 42]
            ],
            [
                "finds names that can't be variables",
                [
                    store("my score", 7),
                    store("class", 8),
                    store("key", "my score"),
                    print(box(named("key"))),
                    store("key", "class"),
                    print(box(named("key")))
                ],
                [7, 8]
            ],
            [
                "joins a name from text",
                [
                    store("n", 2),
                    store("note2", "sol"),
                    print(box(plus("note", named("n")))),
                    storeIn(plus("note", named("n")), "la"),
                    print(named("note2"))
                ],
                ["sol", "la"]
            ],
            [
                "reads inside a larger expression",
                [
                    store("score", 40),
                    store("key", "score"),
                    store("total", plus(box(named("key")), 2)),
                    print(named("total"))
                ],
                [42]
            ],
            [
                "adds to and subtracts from the box it names",
                [
                    store("score", 5),
                    store("key", "score"),
                    add(box(named("key")), 10),
                    print(named("score")),
                    addOne(named("score")),
                    subtractOne(box(named("key"))),
                    addOne("score"),
                    print(box(named("key"))),
                    print(named("key"))
                ],
                [15, 16, "score"]
            ]
        ])("%s", async (_name, flows, expected) => {
            await expectParity({ starts: [flows] }, expected);
        });

        test.each([0, "", -1.5, false])("keeps the value %p", async value => {
            const flows = [
                store("score", value),
                store("other", 1),
                store("key", "score"),
                print(box(named("key"))),
                store("key", "other"),
                storeIn(named("key"), value),
                print(named("other"))
            ];
            await expectParity({ starts: [flows] }, [value, value]);
        });

        test.each([
            ["a leading space", " score", "score"],
            ["a trailing space", "score ", "score"],
            ["spaces on both sides", "  score  ", "score"],
            ["a tab and a line break", "\tscore\n", "score"],
            ["spaces inside and outside", " my  score ", "my  score"],
            ["spaces around a Unicode name", " clé 音 ", "clé 音"],
            ["spaces around a number", " 5 ", 5],
            ["no text", "", ""],
            ["only spaces", "   ", "   "],
            ["a number", 5, 5]
        ])("finds the box when its name has %s", async (_name, computed, name) => {
            const flows = [
                storeIn(name, 42),
                store("key", computed),
                print(box(named("key"))),
                storeIn(named("key"), 1),
                print(box(name)),
                add(box(named("key")), 5),
                print(box(name)),
                subtractOne(box(named("key"))),
                print(box(name)),
                print(named("key"))
            ];
            await expectParity({ starts: [flows] }, [42, 1, 6, 5, computed]);
        });

        test("keeps a name of only spaces apart from an empty name", async () => {
            const flows = [
                storeIn("", 1),
                storeIn("  ", 2),
                store("key", "  "),
                print(box(named("key"))),
                store("key", ""),
                print(box(named("key")))
            ];
            await expectParity({ starts: [flows] }, [2, 1]);
        });

        test.each(["__proto__", " __proto__ ", " constructor", "prototype "])(
            "refuses the reserved name %p",
            async name => {
                const program = {
                    starts: [[store("key", name), storeIn(named("key"), 1), print(named("key"))]]
                };
                await expectParity(program, [name]);
                JSEditor.logConsole.mockClear();
                const { boxes } = await runExported(toBlockList(program));
                expect(Object.keys(boxes)).toEqual(["key"]);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    "The box name is reserved.",
                    expect.any(String)
                );
                expect(runNative(toBlockList(program)).errorMsg).toHaveBeenCalledWith(
                    "The box name is reserved."
                );
            }
        );

        test("reads 0 and reports it when no box has the name", async () => {
            const program = { starts: [[store("key", "nothing"), print(box(named("key")))]] };
            JSEditor.logConsole.mockClear();
            await expectParity(program, [0]);
            expect(runNative(toBlockList(program)).errorMsg).toHaveBeenCalledWith(
                "Cannot find box",
                expect.any(Number),
                "nothing"
            );
            expect(JSEditor.logConsole).toHaveBeenCalledWith(
                'No box named "nothing"',
                expect.any(String)
            );
        });

        test("reaches a box that only another stack uses by name", async () => {
            const program = {
                actions: {
                    show: [print(box(named("key")))],
                    change: [storeIn(named("key"), 42)]
                },
                starts: [
                    [
                        store("score", 1),
                        store("key", "score"),
                        call("show"),
                        call("change"),
                        print(named("score"))
                    ],
                    [store("own", 3), store("ownKey", "own"), print(box(named("ownKey")))]
                ]
            };
            await expectParity(program, [1, 42, 3]);
        });
    });

    describe("a program that names every box directly", () => {
        test("keeps boxes used in one stack as variables", async () => {
            const flows = [
                store("score", 1),
                storeIn("box", "hello"),
                add(named("score"), 2),
                addOne(box("score")),
                subtractOne("score"),
                print(named("score")),
                print(box("score")),
                print(named("box"))
            ];
            const code = await expectParity({ starts: [flows] }, [3, 3, "hello"]);
            expect(code).toContain("var score = 1;");
            expect(code).not.toContain("Box(");
        });

        test("shares only the boxes used in more than one stack", async () => {
            const code = await expectParity(
                {
                    actions: { show: [print(named("shared"))] },
                    starts: [
                        [store("shared", 5), store("own", 6), call("show"), print(named("own"))]
                    ]
                },
                [5, 6]
            );
            expect(code).toContain('mouse.setBox("shared", 5)');
            expect(code).toContain("var own = 6;");
        });

        test("doesn't share boxes because an earlier program computed a name", async () => {
            const score = [store("score", 42), print(named("score"))];
            await runExported(toBlockList({ starts: [[...score, print(box(named("score")))]] }));
            const code = await expectParity({ starts: [score] }, [42]);
            expect(code).toContain("var score = 42;");
        });
    });
});
