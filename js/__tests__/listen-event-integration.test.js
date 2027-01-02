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
 * One mouse waits with "On event do action" and another mouse broadcasts the
 * event. The action must play to its end before the run is finished, and a
 * second broadcast must wait for the action instead of playing over it.
 */

global._ = str => str;
global._THIS_IS_MUSIC_BLOCKS_ = true;
global.NOINPUTERRORMSG = "No input";
global.NOACTIONERRORMSG = "No action";
global.Notation = jest.fn().mockImplementation(() => ({}));
global.Synth = jest.fn().mockImplementation(() => ({}));
global.Singer = {};
global.last = arr => arr[arr.length - 1];
global.instruments = { 0: {}, 1: {} };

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
    setCapability() {}
    changeName() {}
    getURL() {}
    setup() {}
}
StubBlock.created = {};
global.FlowBlock = StubBlock;
global.ValueBlock = StubBlock;
global.LeftBlock = StubBlock;
global.FlowClampBlock = StubBlock;
global.StackClampBlock = StubBlock;

const { Logo, Queue } = require("../logo");
global.Queue = Queue;
const { setupActionBlocks } = require("../blocks/ActionBlocks");

function createTransport() {
    const events = new Map();
    let nextId = 1;
    return {
        isAvailable: true,
        isClockRunning: true,
        get seconds() {
            return Date.now() / 1000;
        },
        set seconds(value) {},
        getSecondsAtTime: time => time,
        schedule(callback, time) {
            const id = nextId++;
            const handle = setTimeout(
                () => {
                    events.delete(id);
                    callback(time);
                },
                Math.max(0, time * 1000 - Date.now())
            );
            events.set(id, handle);
            return id;
        },
        clear(id) {
            clearTimeout(events.get(id));
            events.delete(id);
        },
        cancel() {
            for (const handle of events.values()) clearTimeout(handle);
            events.clear();
        }
    };
}

function createTurtle(name) {
    return {
        name,
        inTrash: false,
        running: false,
        waitTime: 0,
        doWait(secs) {
            this.waitTime = secs * 1000;
        },
        singer: {
            inNoteBlock: [],
            backward: [],
            suppressOutput: false,
            justCounting: [],
            volumeClamps: [],
            killAllVoices: jest.fn(),
            dropPendingNotes: jest.fn()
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
        delayTimeout: null,
        delayParameters: null,
        _transportTime: null,
        _transportEventId: null,
        runGeneration: 0,
        companionTurtle: null
    };
}

describe("On event do action between two mice", () => {
    let logo;
    let activity;
    let turtles;
    let log;

    const flowBlock = (name, connections, flow, args = 0) => ({
        name,
        connections,
        protoblock: { args, dockTypes: [null, "anyin", "anyin"], flow: flow || (() => null) },
        isValueBlock: () => false,
        isArgBlock: () => false
    });

    const textBlock = (value, parent) => ({
        name: "text",
        value,
        connections: [parent],
        protoblock: { parameter: false, dockTypes: ["textout"] },
        isValueBlock: () => true,
        isArgBlock: () => false
    });

    const note = (label, secs) =>
        flowBlock(label, [null, null], (args, l, turtle) => {
            log.push(label);
            turtles[turtle].doWait(secs);
            return null;
        });

    const actionBlock = (name, texts) =>
        flowBlock(
            name,
            [null, ...texts.map(() => null), null],
            (...a) => StubBlock.created[name].flow(...a),
            texts.length
        );

    // A stack lists its blocks: "label:seconds" is a note, ["listen", event, action]
    // and ["dispatch", event] are the real action blocks with text arguments.
    const load = stacks => {
        const blocks = [];
        const add = block => {
            blocks.push(block);
            return blocks.length - 1;
        };
        const firsts = stacks.map(stack => {
            let previous = null;
            let first = null;
            for (const item of stack) {
                let id;
                if (Array.isArray(item)) {
                    const [name, ...texts] = item;
                    id = add(actionBlock(name, texts));
                    texts.forEach((text, i) => {
                        blocks[id].connections[i + 1] = add(textBlock(text, id));
                    });
                } else {
                    const [label, secs] = item.split(":");
                    id = add(note(label, Number(secs)));
                }
                blocks[id].connections[0] = previous;
                if (previous !== null) {
                    const p = blocks[previous];
                    p.connections[p.connections.length - 1] = id;
                }
                if (first === null) first = id;
                previous = id;
            }
            return first;
        });
        logo.blockList = blocks;
        activity.blocks.blockList = blocks;
        return firsts;
    };

    const play = (mice, melody) => {
        const [melodyStart, ...starts] = load([melody, ...mice]);
        logo.actions.melody = melodyStart;
        starts.forEach((blk, i) => {
            turtles[i].startBlock = logo.blockList[blk];
            turtles[i].running = true;
            logo.runFromBlock(logo, i, blk, 0, null);
        });
        jest.runAllTimers();
    };

    beforeEach(() => {
        jest.useFakeTimers();
        log = [];
        StubBlock.created = {};
        turtles = [createTurtle("listener"), createTurtle("caller")];
        const stageListeners = {};
        activity = {
            blocks: { blockList: [], visible: false, sameGeneration: jest.fn(() => false) },
            turtles: {
                turtleList: turtles,
                ithTurtle: i => turtles[i],
                getTurtle: i => turtles[i],
                getTurtleCount: () => turtles.length,
                running: () => turtles.some(t => t.running)
            },
            stage: {
                addEventListener: jest.fn((name, fn) => (stageListeners[name] = fn)),
                removeEventListener: jest.fn(),
                dispatchEvent: jest.fn(name => stageListeners[name] && stageListeners[name]())
            },
            errorMsg: jest.fn(),
            onStopTurtle: jest.fn(() => log.push("stop"))
        };
        logo = new Logo(activity);
        activity.logo = logo;
        logo.synth = {
            transport: createTransport(),
            stop: jest.fn(),
            stopSound: jest.fn(),
            disposeAllInstruments: jest.fn(() => log.push("cleanup"))
        };
        logo.turtleDelay = 0;
        logo._synthsInitialized = true;
        setupActionBlocks(activity);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("the run does not finish while the action is still playing", () => {
        play(
            [[["listen", "go", "melody"]], ["b1:0.5", ["dispatch", "go"], "b2:0.5"]],
            ["m1:2", "m2:2"]
        );

        expect(log).toEqual(["b1", "m1", "b2", "m2", "stop", "cleanup"]);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    test("a second broadcast waits for the action to end", () => {
        play(
            [
                [["listen", "go", "melody"]],
                ["b1:0.5", ["dispatch", "go"], "b2:0.6", ["dispatch", "go"], "b3:0.5"]
            ],
            ["m1:1", "m2:1", "m3:1"]
        );

        // The second broadcast comes while m2 is playing, so the melody
        // plays again after m3 instead of on top of it.
        expect(log.filter(entry => entry[0] === "m")).toEqual(["m1", "m2", "m3", "m1", "m2", "m3"]);
        expect(log.slice(-2)).toEqual(["stop", "cleanup"]);
        expect(log.filter(entry => entry === "stop")).toHaveLength(1);
    });

    test("a Return in the action keeps the queued broadcast", () => {
        logo.returns = { 0: [], 1: [] };
        logo.returned = { 0: false, 1: false };
        play(
            [
                [["listen", "go", "melody"]],
                ["b1:0.5", ["dispatch", "go"], "b2:0.5", ["dispatch", "go"], "b3:0.5"]
            ],
            ["m1:2", ["return", "x"]]
        );

        // The second broadcast arrives during m1 and is queued. The Return
        // ends the first run of the action but the second one still plays.
        expect(log).toEqual(["b1", "m1", "b2", "b3", "m1", "stop", "cleanup"]);
    });

    test("a Return in the queued action keeps the rest of the caller", () => {
        logo._notation = { notationLineBreak: jest.fn() };
        logo.returns = { 0: [], 1: [] };
        logo.returned = { 0: false, 1: false };
        const [melody, inner, ...starts] = load([
            ["m1:0.5", ["return", "y"]],
            ["i1:2", ["return", "x"]],
            [["listen", "go", "melody"], ["do", "inner"], "tail:0.5"],
            ["b1:0.5", ["dispatch", "go"], "b2:0.5"]
        ]);
        logo.actions.melody = melody;
        logo.actions.inner = inner;
        starts.forEach((blk, i) => {
            turtles[i].startBlock = logo.blockList[blk];
            turtles[i].running = true;
            logo.runFromBlock(logo, i, blk, 0, null);
        });
        jest.runAllTimers();

        // The broadcast is queued while "inner" plays. The melody runs after
        // inner returns, and its own Return must not drop "tail".
        expect(log).toEqual(["b1", "i1", "b2", "m1", "tail", "stop", "cleanup"]);
    });

    test("a Listen in a calculated action does not change its result", () => {
        logo.returns = { 0: [], 1: [] };
        logo.returned = { 0: false, 1: false };
        turtles[0].calculating = 0;
        const [melody, calc] = load([
            ["m1:1"],
            [
                ["listen", "go", "melody"],
                ["return", "7"]
            ]
        ]);
        logo.actions.melody = melody;

        // No broadcast happens, so the block after Listen is not an event run.
        expect(logo.runCalculation(0, calc, null)).toBe("7");
    });
});
