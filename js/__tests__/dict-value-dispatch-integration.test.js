/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Music Blocks Contributors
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

/**
 * Integration test for the Logo interpreter's argument-evaluation/dispatch path
 * (`runFromBlockNow`/`parseArg`, js/logo.js) driving the real `Turtle.DictActions.setValue` and
 * `Turtle.DictActions.getValue` (js/turtleactions/DictActions.js) - extending the pattern
 * `meter-signature-dispatch-integration.test.js` (synchronous, non-clamp write dispatch) uses.
 *
 * Scope: this covers the Logo-dispatch <-> DictActions seam, not SetDictBlock's/GetDictBlock's own
 * palette registration or their null-arg validation (already covered, with setValue/getValue
 * mocked, by js/blocks/__tests__/DictBlocks.test.js). `Logo.runFromBlockNow`, `Logo.parseArg`,
 * `setValue`, and `getValue` run for real and unmocked - the "setdict"/"getdict" blocks below are
 * minimal stand-ins shaped like the real blocks (js/blocks/DictBlocks.js, SetDictBlock.flow and
 * GetDictBlock.arg), not obtained from live registered protoblocks, for the same reason given in
 * interval-scalar-dispatch-integration.test.js: the concrete FlowBlock/LeftBlock classes they
 * extend (js/protoblocks.js) only exist as bare globals in the production script-concatenation
 * build, so reaching them from Jest would mean either evaluating protoblocks.js's source at
 * runtime or driving the full canvas/DOM-heavy Blocks.makeBlock/Block path (js/blocks.js,
 * js/block.js), both disproportionate to this one behavior. Consequently, a regression in
 * SetDictBlock.flow/GetDictBlock.arg themselves would not fail this test; a regression in
 * setValue/getValue or in the Logo dispatch/argument-evaluation machinery around them would
 * (verified by deliberately breaking each and confirming the test fails).
 *
 * Unlike OrnamentActions' doNeighbor, DictActions has no clamp: setValue is a synchronous flow-
 * block write (dispatched the same way MeterActions.setMeter is), and getValue is dispatched
 * through a *different* Logo seam entirely - `parseArg` calling an arg-block's own `.arg()` method
 * (js/logo.js) rather than a flow block's `.flow()`. This test drives both seams in one real
 * two-block program: a "setdict" flow block writes a value via the real Logo dispatch, then a
 * "probe" flow block chained after it resolves a "getdict" arg block via the real `logo.parseArg`
 * - proving the write and the read reach the same real `activity.logo.turtleDicts` state through
 * two independently real Logo pathways, not just that each method works in isolation (already
 * shown by js/turtleactions/__tests__/DictActions.test.js).
 */

// Setup global mocks BEFORE requiring the module (mirror of
// meter-signature-dispatch-integration.test.js).
global._ = str => str;
global.Notation = jest.fn().mockImplementation(() => ({}));
global.Synth = jest.fn().mockImplementation(() => ({}));
global.Singer = {};
global.Turtle = {};
global.last = arr => arr[arr.length - 1];

jest.mock("tone", () => ({
    UserMedia: jest.fn().mockImplementation(() => ({
        open: jest.fn()
    }))
}));

global.EmbeddedGraphicsScheduler =
    require("../embedded-graphics-scheduler").EmbeddedGraphicsScheduler;

const logoconstants = require("../logoconstants");
Object.assign(global, logoconstants);

const { Logo } = require("../logo");

// Turtle.DictActions is attached to the module-level `Turtle` mock above, exactly as production
// code does via `Turtle.DictActions = class {...}` (js/turtleactions/DictActions.js). No
// production code is mocked: setValue and getValue run for real.
const setupDictActions = require("../turtleactions/DictActions");

// setValue/getValue check whether the dictionary name is a turtle name, so use the real lookup.
global.getTargetTurtle = require("../blocks/EnsembleBlocks").getTargetTurtle;

// Minimal protoblock bases so the real one-argument "get value" block (GetDictBlock2,
// js/blocks/DictBlocks.js) can be instantiated and its own arg() dispatched.
const dictBlocks = {};
class StubProtoBlock {
    constructor(name) {
        dictBlocks[name] = this;
    }
    setCapability() {}
    setPalette() {}
    beginnerBlock() {}
    setHelpString() {}
    formBlock() {}
    setup() {}
}
global.FlowBlock = StubProtoBlock;
global.LeftBlock = StubProtoBlock;
global.ValueBlock = StubProtoBlock;
const { setupDictBlocks } = require("../blocks/DictBlocks");
global.isUnsafeObjectKey = require("../utils/utils-logic").isUnsafeObjectKey;
const { setupProgramBlocks } = require("../blocks/ProgramBlocks");

function createTurtle() {
    return {
        name: "Mr. Mouse",
        inTrash: false,
        singer: {
            inNoteBlock: [],
            backward: [],
            suppressOutput: true,
            justCounting: []
        },
        painter: { closeSVG: jest.fn(), stroke: 5 },
        queue: [],
        parentFlowQueue: [],
        listeners: {},
        endOfClampSignals: {}
    };
}

function createActivity(turtle) {
    return {
        blocks: {
            blockList: [],
            sameGeneration: jest.fn(() => false)
        },
        turtles: {
            turtleList: [turtle],
            ithTurtle: jest.fn(() => turtle),
            getTurtle: jest.fn(() => turtle),
            running: jest.fn(() => false)
        },
        stage: {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(name => {
                if (typeof name === "string" && turtle.listeners[name]) {
                    turtle.listeners[name]();
                }
            })
        },
        onStopTurtle: jest.fn(),
        logo: null
    };
}

function makeFlowBlock(name, connections, flow, dockTypes, args) {
    return {
        name,
        connections,
        protoblock: {
            args: args || 0,
            dockTypes: dockTypes || [null],
            flow: flow || (() => null)
        },
        isValueBlock: () => false,
        isArgBlock: () => false
    };
}

describe("Logo dispatch drives the real Turtle.DictActions.setValue/getValue", () => {
    let logo;
    let turtle;
    let activity;
    let readBackValue;

    beforeEach(() => {
        jest.clearAllMocks();
        global.document.body.style.cursor = "default";
        turtle = createTurtle();
        activity = createActivity(turtle);
        logo = new Logo(activity);
        activity.logo = logo;
        logo.turtleDicts = {};

        setupDictActions(activity);

        // setdict (0): connections [prev, nameArg, keyArg, valueArg, next] - the shape produced
        // when the "set value" block is dragged from the Dictionary palette (see SetDictBlock's
        // own formBlock, js/blocks/DictBlocks.js).
        // name (1):  string "myDict"
        // key (2):   string "color"
        // value (3): string "green"
        // probe (4): reads the dictionary back via a real "getdict" arg block - see below.
        // getdict (5): arg block shaped like GetDictBlock.arg (js/blocks/DictBlocks.js), reusing
        // name (1) and key (2) as its own two connected arguments.
        const setdict = makeFlowBlock(
            "setdict",
            [null, 1, 2, 3, 4],
            (args, l, t) => {
                // Minimal glue, not a copy of SetDictBlock.flow(): hand Logo's evaluated
                // name/key/value args straight to the real setValue.
                Turtle.DictActions.setValue(args[0], args[1], args[2], t);
                return null;
            },
            [null, "anyin", "anyin", "anyin"],
            3
        );
        const name = {
            name: "string",
            value: "myDict",
            connections: [],
            protoblock: { parameter: false, dockTypes: ["anyout"] },
            isValueBlock: () => true,
            isArgBlock: () => false
        };
        const key = {
            name: "string",
            value: "color",
            connections: [],
            protoblock: { parameter: false, dockTypes: ["anyout"] },
            isValueBlock: () => true,
            isArgBlock: () => false
        };
        const value = {
            name: "string",
            value: "green",
            connections: [],
            protoblock: { parameter: false, dockTypes: ["anyout"] },
            isValueBlock: () => true,
            isArgBlock: () => false
        };
        const probe = makeFlowBlock("probe", [0, null], (args, l, t, blk) => {
            // Resolves the "getdict" arg block via the real logo.parseArg, the same seam Logo
            // uses whenever a "get value" block is connected as another block's argument.
            readBackValue = l.parseArg(l, t, 5, blk);
            return null;
        });
        const getdict = {
            name: "getDict",
            connections: [null, 1, 2],
            protoblock: {
                // Minimal glue, not a copy of GetDictBlock.arg(): reads its own two connections
                // and hands the resolved name/key straight to the real getValue.
                arg: (l, t, blk, receivedArg) => {
                    const cblk1 = activity.blocks.blockList[blk].connections[1];
                    const cblk2 = activity.blocks.blockList[blk].connections[2];
                    const a = l.parseArg(l, t, cblk1, blk, receivedArg);
                    const k = l.parseArg(l, t, cblk2, blk, receivedArg);
                    return Turtle.DictActions.getValue(a, k, t, blk);
                }
            },
            isValueBlock: () => false,
            isArgBlock: () => true
        };

        const blocks = [setdict, name, key, value, probe, getdict];
        logo.blockList = blocks;
        activity.blocks.blockList = blocks;
    });

    test("a real set-value dispatch and a real get-value dispatch observe the same turtleDicts state", () => {
        logo.runFromBlockNow(logo, 0, 0, 1, null);

        // The real setValue wrote directly into activity.logo.turtleDicts.
        expect(logo.turtleDicts[0].myDict.color).toBe("green");

        // The real getValue, reached through a completely different Logo seam (parseArg -> the
        // arg block's own .arg(), not .flow()), read back the same value.
        expect(readBackValue).toBe("green");
    });

    test("a key set on a turtle-named dictionary is read back from the same turtle dictionary", () => {
        activity.blocks.blockList[1].value = "Mr. Mouse";
        activity.blocks.blockList[2].value = "score";

        logo.runFromBlockNow(logo, 0, 0, 1, null);

        expect(logo.mouseDicts[0][0].score).toBe("green");
        expect(logo.turtleDicts[0]).toEqual({});
        expect(readBackValue).toBe("green");
    });

    test("the real one-argument get value block reads its own turtle's dictionary", () => {
        setupDictBlocks(activity);
        // Seeded at the turtle index, where Load dictionary stores a turtle's custom keys.
        logo.mouseDicts[0] = { 0: { level: 3 } };
        // Swap the stand-in for the real GetDictBlock2, wired to a "level" key block (6).
        activity.blocks.blockList[5] = {
            name: "getDict2",
            connections: [null, 6],
            protoblock: dictBlocks.getDict2,
            isValueBlock: () => false,
            isArgBlock: () => true
        };
        activity.blocks.blockList[6] = { ...activity.blocks.blockList[2], value: "level" };

        logo.runFromBlockNow(logo, 0, 0, 1, null);

        expect(readBackValue).toBe(3);
    });

    test("a turtle key block reads the turtle's pen size in any language", () => {
        setupDictBlocks(activity);
        // The turtle key block stores the English key; in Spanish only its label changes.
        const english = global._;
        global._ = key => (key === "pen size" ? "tamaño de la pluma" : key);
        activity.blocks.blockList[5] = {
            name: "getDict2",
            connections: [null, 6],
            protoblock: dictBlocks.getDict2,
            isValueBlock: () => false,
            isArgBlock: () => true
        };
        activity.blocks.blockList[6] = {
            name: "turtlekey",
            value: "pen size",
            connections: [5],
            protoblock: dictBlocks.turtlekey,
            isValueBlock: () => true,
            isArgBlock: () => false
        };

        try {
            logo.runFromBlockNow(logo, 0, 0, 1, null);
        } finally {
            global._ = english;
        }

        expect(readBackValue).toBe(5);
    });
});

// A mouse's own entries used to be stored under its index, next to the named dictionaries, so a
// dictionary named "0" and the mouse at index 0 overwrote each other (issue #12318).
describe("a mouse's dictionary and a dictionary named after its index", () => {
    let logo;
    let activity;
    let alice;
    let bob;

    const set = (dict, key, value, turtle = 0) =>
        Turtle.DictActions.setValue(dict, key, value, turtle);
    const get = (dict, key, turtle = 0) => Turtle.DictActions.getValue(dict, key, turtle, 7);
    const contents = (dict, turtle = 0) => JSON.parse(Turtle.DictActions.getDict(dict, turtle));

    const createMouse = name => {
        const mouse = createTurtle();
        const painter = { color: 10, value: 50, chroma: 100, stroke: 5, font: "sans-serif" };
        painter.turtle = { orientation: 0 };
        Object.assign(painter, {
            doSetColor: jest.fn(),
            doSetValue: jest.fn(),
            doSetChroma: jest.fn(),
            doSetPensize: size => (painter.stroke = size),
            doSetFont: jest.fn(),
            doSetHeading: jest.fn(),
            doSetXY: jest.fn()
        });
        return Object.assign(mouse, { name, painter, container: { x: 0, y: 0 } });
    };

    // Runs the real Load dictionary or Set dictionary block with this JSON connected to it.
    const load = (blockName, dict, json) => {
        activity.blocks.blockList = [
            { connections: [null, null, 1, null] },
            blockName === "loadDict"
                ? { name: "loadFile", value: ["dict.json", json] }
                : { name: "text", value: json }
        ];
        dictBlocks[blockName].flow([dict, json], logo, 0, 0);
    };

    // Runs the real Save dictionary block and returns what it wrote to the file.
    const save = dict => {
        dictBlocks.saveDict.flow([dict, "dict.json"], logo, 0, 0);
        const [, url] = activity.save.download.mock.calls.pop();
        return JSON.parse(decodeURIComponent(url.slice(url.indexOf(",") + 1)));
    };

    beforeEach(() => {
        alice = createMouse("start");
        bob = createMouse("Bob");
        activity = createActivity(alice);
        Object.assign(activity.turtles, {
            turtleList: [alice, bob],
            ithTurtle: i => activity.turtles.turtleList[i],
            screenX2turtleX: x => x,
            screenY2turtleY: y => y
        });
        activity.errorMsg = jest.fn();
        activity.save = { download: jest.fn() };
        logo = new Logo(activity);
        activity.logo = logo;
        setupDictActions(activity);
        setupProgramBlocks(activity);
        alice.name = "Alice";
    });

    test.each([
        ["the mouse is set first", ["Alice", "0"]],
        ["the named dictionary is set first", ["0", "Alice"]]
    ])("keep separate values when %s", (_order, names) => {
        const values = { Alice: 42, 0: 99 };
        names.forEach(name => set(name, "score", values[name]));

        expect(get("Alice", "score")).toBe(42);
        expect(get("0", "score")).toBe(99);
        expect(contents("Alice").score).toBe(42);
        expect(contents("0")).toEqual({ score: 99 });
    });

    test("stay separate for every mouse", () => {
        set("Alice", "score", 1);
        set("Bob", "score", 2);
        set("0", "score", 3);
        set("1", "score", 4);

        expect(["Alice", "Bob", "0", "1"].map(name => get(name, "score"))).toEqual([1, 2, 3, 4]);
    });

    test("do not show each other's keys", () => {
        set("Alice", "lives", 3);
        set("0", "level", 8);

        expect(contents("Alice")).not.toHaveProperty("level");
        expect(contents("0")).toEqual({ level: 8 });
        expect(get("Alice", "level")).toBe(0);
        expect(activity.errorMsg).toHaveBeenLastCalledWith(
            "Key with this name does not exist in Alice",
            7
        );
    });

    test("setting only the mouse does not create the named dictionary", () => {
        set("Alice", "score", 42);

        expect(get("0", "score")).toBe(0);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Dictionary with this name does not exist",
            7
        );
        expect(contents("0")).toEqual({});
    });

    test("the number 0 and the text 0 still name the same dictionary", () => {
        set("Alice", "score", 42);
        set(0, "score", 99);

        expect(get("0", "score")).toBe(99);
        expect(get(0, "score")).toBe(99);
        expect(get("Alice", "score")).toBe(42);
    });

    test("a mouse keeps its entries when it is renamed, even to a number", () => {
        set("Alice", "score", 42);
        set("0", "score", 99);

        alice.name = "Carol";
        expect(get("Carol", "score")).toBe(42);

        // Now "1" is the name of the mouse at index 0, not a named dictionary or Bob's index.
        alice.name = 1;
        set("Bob", "score", 5);
        expect(get(1, "score")).toBe(42);
        expect(get("Bob", "score")).toBe(5);
        expect(get("0", "score")).toBe(99);
    });

    test("each running mouse has its own copy of both", () => {
        set("Alice", "score", 1, 0);
        set("0", "score", 2, 0);
        set("Alice", "score", 3, 1);
        set("0", "score", 4, 1);

        expect([0, 1].map(turtle => get("Alice", "score", turtle))).toEqual([1, 3]);
        expect([0, 1].map(turtle => get("0", "score", turtle))).toEqual([2, 4]);
    });

    test("built-in keys act on the mouse but are plain entries of the named dictionary", () => {
        set("Alice", "pen size", 20);
        set("0", "pen size", 1);

        expect(alice.painter.stroke).toBe(20);
        expect(get("Alice", "pen size")).toBe(20);
        expect(contents("Alice")["pen size"]).toBe(20);
        expect(contents("0")).toEqual({ "pen size": 1 });
    });

    describe.each(["loadDict", "setDictionary"])("with the %s block", blockName => {
        test("loading one leaves the other alone", () => {
            load(blockName, "Alice", '{"score": 42, "pen size": 20}');
            load(blockName, "0", '{"score": 99}');
            expect(get("Alice", "score")).toBe(42);
            expect(alice.painter.stroke).toBe(20);

            load(blockName, "Alice", '{"score": 43}');
            expect(get("0", "score")).toBe(99);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        test("a saved file loads back into the same dictionary", () => {
            set("Alice", "score", 42);
            set("0", "score", 99);
            const files = { Alice: save("Alice"), 0: save("0") };
            expect(files.Alice.score).toBe(42);
            expect(files["0"]).toEqual({ score: 99 });

            set("Alice", "score", 0);
            set("0", "score", 0);
            load(blockName, "Alice", JSON.stringify(files.Alice));
            load(blockName, "0", JSON.stringify(files["0"]));
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(get("Alice", "score")).toBe(42);
            expect(get("0", "score")).toBe(99);
        });
    });
});
