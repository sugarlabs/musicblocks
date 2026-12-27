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
 * A Calculate block runs its action in the middle of the caller's flow, so the
 * action's Return and end must not cut that flow short or close its clamps.
 */

global._ = str => str;
global.Notation = jest.fn().mockImplementation(() => ({ notationLineBreak: jest.fn() }));
global.Synth = jest.fn().mockImplementation(() => ({}));
global.Singer = {};
global.last = arr => arr[arr.length - 1];

jest.mock("tone", () => ({
    UserMedia: jest.fn().mockImplementation(() => ({
        open: jest.fn()
    }))
}));

global.EmbeddedGraphicsScheduler =
    require("../embedded-graphics-scheduler").EmbeddedGraphicsScheduler;

Object.assign(global, require("../logoconstants"));

class StubBlock {
    constructor(name) {
        StubBlock.created[name] = this;
    }
    setPalette() {}
    setHelpString() {}
    formBlock() {}
    beginnerBlock() {}
    makeMacro() {}
    changeName() {}
    setCapability() {}
    setup() {}
}
StubBlock.created = {};
global.FlowBlock = StubBlock;
global.FlowClampBlock = StubBlock;
global.StackClampBlock = StubBlock;
global.LeftBlock = StubBlock;
global.ValueBlock = StubBlock;

const { Logo } = require("../logo");
const { setupActionBlocks } = require("../blocks/ActionBlocks");

function createTurtle() {
    return {
        running: true,
        singer: {
            inNoteBlock: [],
            inDuplicate: false,
            backward: [],
            suppressOutput: true,
            justCounting: [],
            runningFromEvent: false
        },
        painter: { closeSVG: jest.fn() },
        queue: [],
        parentFlowQueue: [],
        unhighlightQueue: [],
        parameterQueue: [],
        actionBoundaries: [],
        listeners: {},
        endOfClampSignals: {},
        butNotThese: {},
        calculating: 0,
        companionTurtle: null
    };
}

const flowBlock = (name, connections, flow, args = 0) => ({
    name,
    connections,
    protoblock: { args, dockTypes: [null, "anyin"], flow: flow || (() => null) },
    isValueBlock: () => false,
    isArgBlock: () => false
});

const valueBlock = (value, parent) => ({
    name: typeof value === "number" ? "number" : "text",
    value,
    connections: [parent],
    protoblock: { parameter: false, dockTypes: ["anyout"] },
    isValueBlock: () => true,
    isArgBlock: () => false
});

const actionBlock = (name, connections) =>
    flowBlock(name, connections, (...a) => StubBlock.created[name].flow(...a), 1);

const calcBlock = (parent, arg) => ({
    name: "calc",
    connections: [parent, arg],
    protoblock: StubBlock.created.calc,
    isValueBlock: () => false,
    isArgBlock: () => true
});

describe("Calculate block inside a running flow", () => {
    let logo;
    let activity;
    let turtle;
    let played;
    let instrument;

    const note = (parent, arg, next) =>
        flowBlock(
            "note",
            [parent, arg, next],
            args => {
                played.push([args[0], instrument, turtle.running]);
                return null;
            },
            1
        );

    // Plays its child with "piano" and goes back to "default" when the clamp ends.
    const timbre = (parent, child, next) =>
        flowBlock("settimbre", [parent, child, next], (args, l, t, blk) => {
            instrument = "piano";
            logo.setDispatchBlock(blk, t, "_settimbre_" + blk);
            logo.setTurtleListener(t, "_settimbre_" + blk, () => (instrument = "default"));
            return [child, 1];
        });

    const run = (blocks, actions) => {
        logo.blockList = blocks;
        activity.blocks.blockList = blocks;
        logo.actions = actions;
        logo.runFromBlockNow(logo, 0, 0, 1, null, 0);
    };

    const notes = () => played.map(([value]) => value);

    beforeEach(() => {
        turtle = createTurtle();
        played = [];
        instrument = "default";
        activity = {
            blocks: { blockList: [], sameGeneration: jest.fn(() => false) },
            turtles: {
                turtleList: [turtle],
                ithTurtle: jest.fn(() => turtle),
                getTurtle: jest.fn(() => turtle),
                running: jest.fn(() => turtle.running)
            },
            stage: {
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                dispatchEvent: jest.fn(name => turtle.listeners[name]?.())
            },
            errorMsg: jest.fn(),
            onStopTurtle: jest.fn()
        };
        logo = new Logo(activity);
        activity.logo = logo;
        logo.returns = { 0: [] };
        setupActionBlocks(activity);
    });

    test("a Return in the calculated action does not cut the caller's repeat short", () => {
        // start: do melody, note la
        // melody: repeat 3 [note (calc len)]
        // len: return 1/4
        run(
            [
                actionBlock("do", [null, 1, 2]),
                valueBlock("melody", 0),
                note(0, 3, null),
                valueBlock("la", 2),
                flowBlock("repeat", [null, 5, null], () => [5, 3]),
                note(4, 6, null),
                calcBlock(5, 7),
                valueBlock("len", 6),
                actionBlock("return", [null, 9, null]),
                valueBlock(0.25, 8)
            ],
            { melody: 4, len: 8 }
        );

        expect(notes()).toEqual([0.25, 0.25, 0.25, "la"]);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    test("a calculation inside a calculated action returns to its own caller", () => {
        // start: do melody, note la
        // melody: repeat 2 [note (calc len)]
        // len: return (calc half)
        // half: return 1/2
        run(
            [
                actionBlock("do", [null, 1, 2]),
                valueBlock("melody", 0),
                note(0, 3, null),
                valueBlock("la", 2),
                flowBlock("repeat", [null, 5, null], () => [5, 2]),
                note(4, 6, null),
                calcBlock(5, 7),
                valueBlock("len", 6),
                actionBlock("return", [null, 9, null]),
                calcBlock(8, 10),
                valueBlock("half", 9),
                actionBlock("return", [null, 12, null]),
                valueBlock(0.5, 11)
            ],
            { melody: 4, len: 8, half: 11 }
        );

        expect(notes()).toEqual([0.5, 0.5, "la"]);
    });

    test("the caller's clamp stays open while the calculated action runs", () => {
        // start: set timbre piano [note (calc len)], note after
        // len: return 1/4
        run(
            [
                timbre(null, 1, 2),
                note(0, 3, null),
                flowBlock("hidden", [0, 4]),
                calcBlock(1, 5),
                note(2, 6, null),
                valueBlock("len", 3),
                valueBlock("after", 4),
                actionBlock("return", [null, 8, null]),
                valueBlock(0.25, 7)
            ],
            { len: 7 }
        );

        expect(played.map(([value, timbre]) => [value, timbre])).toEqual([
            [0.25, "piano"],
            ["after", "default"]
        ]);
    });

    test("a clamp opened inside the calculated action still closes on its Return", () => {
        // start: note (calc len), note after
        // len: set timbre piano [return 1/4], note never
        run(
            [
                note(null, 1, 2),
                calcBlock(0, 3),
                note(0, 4, null),
                valueBlock("len", 1),
                valueBlock("after", 2),
                timbre(null, 6, 8),
                actionBlock("return", [5, 7, null]),
                valueBlock(0.25, 6),
                note(5, 9, null),
                valueBlock("never", 8)
            ],
            { len: 5 }
        );

        expect(played.map(([value, timbre]) => [value, timbre])).toEqual([
            [0.25, "default"],
            ["after", "default"]
        ]);
    });

    test("the turtle keeps running until its own flow ends", () => {
        // start: note (calc len), note after
        // len: return 1/4
        run(
            [
                note(null, 1, 2),
                calcBlock(0, 3),
                note(0, 4, null),
                valueBlock("len", 1),
                valueBlock("after", 2),
                actionBlock("return", [null, 6, null]),
                valueBlock(0.25, 5)
            ],
            { len: 5 }
        );

        expect(played).toEqual([
            [0.25, "default", true],
            ["after", "default", true]
        ]);
        expect(turtle.running).toBe(false);
        expect(turtle.calculating).toBe(0);
        expect(activity.onStopTurtle).toHaveBeenCalledTimes(1);
    });
});
