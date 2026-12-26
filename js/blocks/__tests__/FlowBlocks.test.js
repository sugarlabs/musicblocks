/**
 * MusicBlocks v3.6.2
 *
 * @author Jetshree
 *
 * @copyright 2025 Jetshree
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

const { setupFlowBlocks } = jest.requireActual("../FlowBlocks");

global._ = s => s;
global.last = arr => (arr && arr.length ? arr[arr.length - 1] : null);
global.ZERODIVIDEERRORMSG = "ZERO_DIVIDE";
global.NOINPUTERRORMSG = "NO_INPUT";
global.POSNUMBER = "POS_NUMBER";

class BaseBlock {
    constructor(name) {
        this.name = name;
        this.capabilities = Object.create(null);
        this.dockTypes = [null];
        this.size = 1;
        this.lang = "en";
        this.hidden = false;
    }

    setPalette(palette) {
        this.palette = palette;
    }

    setHelpString(help) {
        this.help = help;
    }

    setCapability(name, value = true) {
        this.capabilities[name] = !!value;
    }

    getCapability(name) {
        return Object.prototype.hasOwnProperty.call(this.capabilities, name)
            ? this.capabilities[name]
            : undefined;
    }

    formBlock(defn) {
        this.formDefn = defn;
    }

    setup(activity) {
        activity.registeredBlocks = activity.registeredBlocks || {};
        activity.registeredBlocks[this.name] = this;
        return this;
    }
}

class FlowBlock extends BaseBlock {
    constructor(name) {
        super(name);
    }

    setArgLabels() {}
    flow() {}
}

class FlowClampBlock extends FlowBlock {
    constructor(name) {
        super(name);
        this.dockTypes = [null, null, null];
    }

    beginnerBlock(flag) {
        this.isBeginner = flag;
    }

    makeMacro(macro) {
        this.macro = macro;
    }

    updateDockValue(idx, val) {
        this.dockTypes[idx] = val;
    }
}

class ValueBlock extends BaseBlock {
    constructor(name, label) {
        super(name);
        this.label = label;
    }

    arg() {}
}

global.BaseBlock = BaseBlock;
global.FlowBlock = FlowBlock;
global.FlowClampBlock = FlowClampBlock;
global.ValueBlock = ValueBlock;
// Field names match the runtime Queue class (js/logo.js): blk, count,
// parentBlk, args - not child/factor/receivedArg.
global.Queue = class Queue {
    constructor(blk, count, parentBlk, args) {
        this.blk = blk;
        this.count = count;
        this.parentBlk = parentBlk;
        this.args = args;
    }
};

describe("FlowBlocks integration", () => {
    let activity;
    let logo;
    let turtles;

    const makeTurtle = () => ({
        singer: {
            backward: [],
            duplicateFactor: 1,
            inDuplicate: false,
            justCounting: [],
            suppressOutput: false,
            runningFromEvent: false,
            turtleTime: 0,
            previousTurtleTime: 0
        },
        parentFlowQueue: [],
        queue: [],
        endOfClampSignals: {},
        unhighlightQueue: [],
        doWait: jest.fn(),
        running: true
    });

    beforeEach(() => {
        turtles = {};
        activity = {
            beginnerMode: false,
            blocks: {
                blockList: {},
                findBottomBlock: jest.fn(blk => blk)
            },
            turtles: {
                ithTurtle: jest.fn(id => {
                    if (!turtles[id]) turtles[id] = makeTurtle();
                    return turtles[id];
                })
            },
            errorMsg: jest.fn()
        };

        logo = {
            constructListenerName: jest.fn((prefix, blk, turtle) =>
                [prefix, blk, turtle, logo.setDispatchBlock.mock.calls.length].join("_")
            ),
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            doBreak: jest.fn(),
            eventList: {},
            connectionStore: { 0: {} },
            connectionStoreLock: false,
            switchBlocks: { 0: [] },
            switchCases: { 0: {} },
            parseArg: jest.fn((_, __, ___, ____, received) => received ?? "match"),
            runFromBlockNow: jest.fn(),
            stopTurtle: false,
            firstNoteTime: null,
            receivedArg: null
        };

        setupFlowBlocks(activity);
    });

    const getBlock = name => activity.registeredBlocks[name];

    test("macros generate expected starter stacks", () => {
        const backwardMacro = getBlock("backward").macro(10, 20);
        expect(backwardMacro[0][1]).toBe("backward");

        const duplicateMacro = getBlock("duplicatenotes").macro(5, 6);
        expect(duplicateMacro[0][1]).toBe("duplicatenotes");

        const switchMacro = getBlock("switch").macro(1, 2);
        expect(switchMacro[0][1]).toBe("switch");
    });

    test("registers all flow-related blocks on setup", () => {
        const expected = [
            "backward",
            "duplicatenotes",
            "defaultcase",
            "case",
            "switch",
            "clamp",
            "break",
            "waitFor",
            "until",
            "while",
            "ifthenelse",
            "if",
            "forever",
            "repeat",
            "duplicatefactor",
            "hiddennoflow",
            "hidden"
        ];

        expect(Object.keys(activity.registeredBlocks).sort()).toEqual(expected.sort());
    });

    test("BackwardBlock flow handles next block present and absent", () => {
        const blk = 10;
        activity.blocks.blockList[blk] = { connections: [null, 5, null, null] };
        const block = getBlock("backward");

        activity.blocks.blockList[blk].connections[2] = null;
        block.flow([3], logo, 0, blk);
        expect(activity.turtles.ithTurtle(0).singer.backward).toHaveLength(0);

        // Next block exists, listener is registered and stack remains until listener runs
        activity.blocks.blockList[blk].connections[2] = 11;
        activity.turtles.ithTurtle(0).endOfClampSignals[11] = ["prior"];
        block.flow([4], logo, 0, blk);
        const listener = logo.setTurtleListener.mock.calls.pop()[2];
        expect(activity.turtles.ithTurtle(0).endOfClampSignals[11]).toHaveLength(2);
        listener();
        expect(activity.turtles.ithTurtle(0).singer.backward).toHaveLength(0);
    });

    test("DuplicateBlock handles invalid, stopping, and normal flow paths", () => {
        const block = getBlock("duplicatenotes");
        const blk = 0;

        // Early return when clamp missing
        expect(block.flow([1], logo, 0, blk)).toBeUndefined();

        // Invalid input triggers error and default factor
        activity.blocks.blockList[blk] = { connections: [null, 1, null, 2] };
        const restoreFloor = Math.floor;
        Math.floor = jest.fn(() => 0);
        block.flow([0, 1], logo, 0, blk);
        expect(activity.errorMsg).toHaveBeenCalledWith(ZERODIVIDEERRORMSG, blk);
        expect(logo.stopTurtle).toBe(true);
        Math.floor = restoreFloor;

        // Happy path with connection breaking and queuing
        activity.blocks.blockList = {
            0: { name: "duplicatenotes", connections: [null, 1, null, 2] },
            1: { name: "visibleA", connections: [0, 2] },
            2: { name: "hidden", connections: [1, 3] },
            3: { name: "visibleB", connections: [2, 0] }
        };
        logo.connectionStore[0][blk] = [];
        logo.connectionStoreLock = false;
        const result = block.flow([2, 1], logo, 0, blk, ["arg"]);
        expect(result).toBeUndefined();
        const turtle = activity.turtles.ithTurtle(0);
        // Factor is multiplied before listener runs
        expect(turtle.singer.duplicateFactor).toBe(2);
        const listener = logo.setTurtleListener.mock.calls.pop()[2];
        expect(listener()).toBeUndefined();
        expect(turtle.singer.duplicateFactor).toBe(1);

        // Path where another turtle already stored connections
        logo.connectionStore = {
            0: { [blk]: [] },
            1: {
                [blk]: [
                    [4, 1, 5],
                    [5, 0, null]
                ]
            }
        };
        activity.blocks.blockList[4] = { name: "hidden", connections: [6, null] };
        activity.blocks.blockList[5] = { name: "visibleC", connections: [null] };
        activity.blocks.blockList[6] = { name: "visibleD", connections: [null] };
        logo.connectionStoreLock = true;
        block.flow([3, 4], logo, 0, blk, ["arg"]);
        expect(logo.connectionStoreLock).toBe(false);

        // Non-number input triggers NOINPUT branch
        logo.connectionStore = { 0: { [blk]: [] } };
        block.flow([null, 1], logo, 0, blk);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
    });

    test("DuplicateBlock safely handles non-finite duplication factors", () => {
        const block = getBlock("duplicatenotes");
        const blk = 0;
        activity.blocks.blockList = {
            0: { name: "duplicatenotes", connections: [null, 1, null, 2] },
            1: { name: "visibleA", connections: [0, 2] },
            2: { name: "hidden", connections: [1, null] }
        };
        activity.blocks.findBottomBlock = jest.fn(() => 1);

        for (const nonFinite of [Infinity, -Infinity, NaN]) {
            activity.errorMsg.mockClear();
            logo.connectionStore = { 0: { [blk]: [] } };
            logo.connectionStoreLock = false;
            const turtle = activity.turtles.ithTurtle(0);
            turtle.singer.duplicateFactor = 1;
            turtle.queue = [];

            block.flow([nonFinite, 1], logo, 0, blk, ["arg"]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
            expect(turtle.singer.duplicateFactor).toBe(2);
            expect(turtle.queue[0].count).toBe(2);

            const listener = logo.setTurtleListener.mock.calls.pop()[2];
            listener();
            expect(turtle.singer.duplicateFactor).toBe(1);
        }
    });

    test("DuplicateBlock shows a clear message for values below 1", () => {
        const block = getBlock("duplicatenotes");
        const blk = 0;
        activity.blocks.blockList = {
            0: { name: "duplicatenotes", connections: [null, 1, null, 2] },
            1: { name: "visibleA", connections: [0, 2] },
            2: { name: "hidden", connections: [1, null] }
        };
        activity.blocks.findBottomBlock = jest.fn(() => 1);

        for (const tooSmall of [0, -1, 0.5]) {
            activity.errorMsg.mockClear();
            logo.connectionStore = { 0: { [blk]: [] } };
            logo.connectionStoreLock = false;
            const turtle = activity.turtles.ithTurtle(0);
            turtle.singer.duplicateFactor = 1;
            turtle.queue = [];

            block.flow([tooSmall, 1], logo, 0, blk, ["arg"]);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Duplicate value must be at least 1.",
                blk
            );
            expect(activity.errorMsg).not.toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
            expect(turtle.singer.duplicateFactor).toBe(2);

            const listener = logo.setTurtleListener.mock.calls.pop()[2];
            listener();
            expect(turtle.singer.duplicateFactor).toBe(1);
        }
    });

    test.each(["sequential", "first exits first", "second exits first"])(
        "DuplicateBlock queues the shared body for both turtles (%s)",
        order => {
            const duplicate = getBlock("duplicatenotes");
            activity.blocks.blockList = {
                0: { name: "duplicatenotes", connections: [null, null, 1, null] },
                1: { name: "note", connections: [0, 2] },
                2: { name: "note", connections: [1, null] }
            };
            activity.blocks.findBottomBlock.mockReturnValue(2);
            logo.connectionStore[1] = {};

            const enter = turtle => {
                duplicate.flow([2, 1], logo, turtle, 0, []);
                expect(turtles[turtle].queue.map(({ blk, count }) => [blk, count])).toEqual([
                    [2, 2],
                    [1, 2]
                ]);
                return logo.setTurtleListener.mock.lastCall[2];
            };

            const finishFirst = enter(0);
            if (order === "sequential") {
                finishFirst();
                enter(1)();
            } else {
                const finishSecond = enter(1);
                const secondExitsFirst = order === "second exits first";
                (secondExitsFirst ? finishSecond : finishFirst)();
                expect(activity.blocks.blockList[1].connections[1]).toBeNull();
                expect(logo.connectionStore[secondExitsFirst ? 0 : 1][0]).toHaveLength(2);
                (secondExitsFirst ? finishFirst : finishSecond)();
            }

            expect(activity.blocks.blockList[1].connections[1]).toBe(2);
            expect(activity.blocks.blockList[2].connections[0]).toBe(1);
            expect(logo.connectionStore).toEqual({ 0: {}, 1: {} });
        }
    );

    test("DuplicateBlock releases lock even when critical section throws", () => {
        const block = getBlock("duplicatenotes");
        const blk = 0;

        // Set up a minimal blockList that will cause an error during
        // the connection-breaking loop (accessing undefined block)
        activity.blocks.blockList = {
            0: { name: "duplicatenotes", connections: [null, 1, null, 2] },
            1: { name: "visibleA", connections: [0, 99] }
        };
        activity.blocks.findBottomBlock = jest.fn(() => 1);
        // Block 99 doesn't exist, so accessing blockList[99].name will throw
        logo.connectionStore = { 0: {} };
        logo.connectionStoreLock = false;

        // The flow should not propagate the error (try/finally handles it)
        // but the lock MUST be released afterward
        expect(() => {
            block.flow([2, 1], logo, 0, blk, ["arg"]);
        }).toThrow();

        // The critical guarantee: lock is released even after an error
        expect(logo.connectionStoreLock).toBe(false);
    });

    test.each([2, 3])("Duplicate %i keeps E disconnected until the outer exit", factor => {
        const { Logo } = require("../../logo");
        const tur = activity.turtles.ithTurtle(0);
        const blocks = {
            0: { name: "duplicatenotes", connections: [null, null, 1, 4] },
            1: { name: "note", connections: [0, 2] },
            2: { name: "if", connections: [1, null, null, 3] },
            3: { name: "note", connections: [2, null] },
            4: { name: "hidden", connections: [0, null] }
        };
        activity.blocks.blockList = blocks;
        activity.blocks.findBottomBlock.mockReturnValueOnce(3).mockReturnValue(1);
        logo.turtles = activity.turtles;
        logo.blockList = blocks;
        logo.deps = { utils: { last } };
        logo.constructListenerName.mockImplementation(Logo.constructListenerName);
        logo.setDispatchBlock.mockImplementation(Logo.prototype.setDispatchBlock.bind(logo));
        const listeners = {};
        logo.setTurtleListener.mockImplementation((turtle, name, fn) => {
            listeners[name] = fn;
        });
        const stage = { dispatchEvent: name => listeners[name]() };
        const duplicate = getBlock("duplicatenotes");
        duplicate.flow([factor, 1], logo, 0, 0, []);
        duplicate.flow([factor, 1], logo, 0, 0, []);
        const signals = tur.endOfClampSignals[4];

        Logo.dispatchClampSignals(signals, stage);
        expect(signals).toHaveLength(1);
        expect(tur.singer.duplicateFactor).toBe(factor);
        // E is already queued. Reconnecting the if block would play it again.
        expect(blocks[2].connections[3]).toBeNull();
        expect(tur.queue.filter(item => item.blk === 3).map(item => item.count)).toEqual([
            factor,
            factor
        ]);

        Logo.dispatchClampSignals(signals, stage);
        expect(signals).toHaveLength(0);
        expect(blocks[2].connections[3]).toBe(3);
        expect(tur.singer.duplicateFactor).toBe(1);
    });

    test.each([1, 2, 3])(
        "DuplicateBlock handles recursive completion with outer factor %i",
        outerFactor => {
            activity.blocks.blockList = {
                0: { name: "duplicatenotes", connections: [null, null, 1, 2] },
                1: { name: "note", connections: [0, 3] },
                3: { name: "note", connections: [1, null] },
                2: { name: "hidden", connections: [0, null] }
            };
            activity.blocks.findBottomBlock.mockReturnValueOnce(3).mockReturnValue(1);

            getBlock("duplicatenotes").flow([outerFactor, 1], logo, 0, 0, []);
            getBlock("duplicatenotes").flow([2, 1], logo, 0, 0, []);
            expect(turtles[0].singer.duplicateFactor).toBe(outerFactor * 2);

            const [[, outer, finishOuter], [, inner, finishInner]] =
                logo.setTurtleListener.mock.calls;

            expect(outer).not.toBe(inner);
            expect(logo.setDispatchBlock.mock.calls).toEqual([
                [0, 0, outer],
                [0, 0, inner]
            ]);
            expect(turtles[0].queue.map(item => item.blk)).toEqual([3, 1, 3, 1]);

            finishInner();
            expect(turtles[0].singer.duplicateFactor).toBe(outerFactor);
            expect(turtles[0].singer.inDuplicate).toBe(true);
            expect(activity.blocks.blockList[1].connections[1]).toBeNull();

            finishOuter();
            expect(activity.blocks.blockList[1].connections[1]).toBe(3);
            expect(activity.blocks.blockList[3].connections[0]).toBe(1);
            expect(logo.connectionStore[0]).toEqual({});
            expect(turtles[0].singer.duplicateFactor).toBe(1);
            expect(turtles[0].singer.inDuplicate).toBe(false);
            expect(logo.connectionStoreLock).toBe(false);
        }
    );

    test("DuplicateBlock listener releases lock when restoration throws", () => {
        const block = getBlock("duplicatenotes");
        const blk = 0;
        activity.blocks.blockList = {
            0: { name: "duplicatenotes", connections: [null, 1, null, 2] },
            1: { name: "visibleA", connections: [0, 2] },
            2: { name: "hidden", connections: [1, null] }
        };
        activity.blocks.findBottomBlock = jest.fn(() => 1);
        logo.connectionStore = { 0: {} };

        block.flow([2, 1], logo, 0, blk, []);
        logo.connectionStore[0][blk] = [["missing", 0, null]];
        const listener = logo.setTurtleListener.mock.calls.pop()[2];

        expect(() => listener()).toThrow();
        expect(logo.connectionStoreLock).toBe(false);
    });

    describe("DuplicateBlock stateful child queueing (#1309)", () => {
        test("queues stateful children (steppitch, incrementOne) individually with count = factor and disconnects siblings", () => {
            const duplicate = getBlock("duplicatenotes");
            activity.blocks.blockList = {
                0: { name: "duplicatenotes", connections: [null, null, 1, null] },
                1: { name: "steppitch", connections: [0, null, 2] },
                2: { name: "incrementOne", connections: [1, null, null] }
            };
            activity.blocks.findBottomBlock.mockReturnValue(2);

            duplicate.flow([3, 1], logo, 0, 0, []);

            const tur = activity.turtles.ithTurtle(0);
            expect(tur.queue.map(({ blk, count }) => [blk, count])).toEqual([
                [2, 3],
                [1, 3]
            ]);
            expect(tur.singer.inDuplicate).toBe(true);
            expect(tur.singer.duplicateFactor).toBe(3);
            expect(activity.blocks.blockList[1].connections[2]).toBeNull();
            expect(activity.blocks.blockList[2].connections[0]).toBeNull();

            const listener = logo.setTurtleListener.mock.calls.pop()[2];
            listener();

            expect(activity.blocks.blockList[1].connections[2]).toBe(2);
            expect(activity.blocks.blockList[2].connections[0]).toBe(1);
            expect(logo.connectionStore[0]).toEqual({});
            expect(tur.singer.inDuplicate).toBe(false);
            expect(tur.singer.duplicateFactor).toBe(1);
            expect(logo.connectionStoreLock).toBe(false);
        });

        test("DuplicateFactorBlock.arg() reflects active single and nested DuplicateBlock factors", () => {
            const duplicate = getBlock("duplicatenotes");
            const factorBlock = getBlock("duplicatefactor");
            const factorBlkId = 10;

            activity.blocks.blockList = {
                0: { name: "duplicatenotes", connections: [null, null, 2, null] },
                2: { name: "duplicatenotes", connections: [0, null, 3, null] },
                3: { name: "note", connections: [2, null] },
                [factorBlkId]: {
                    protoblock: factorBlock,
                    connections: [null],
                    value: undefined
                }
            };
            activity.blocks.findBottomBlock.mockImplementation(startBlk => startBlk);

            const tur = activity.turtles.ithTurtle(0);
            expect(factorBlock.arg(logo, 0, factorBlkId)).toBe(1);

            duplicate.flow([2, 2], logo, 0, 0, []);
            const finishOuter = logo.setTurtleListener.mock.calls.pop()[2];
            expect(factorBlock.arg(logo, 0, factorBlkId)).toBe(2);
            expect(Object.keys(logo.connectionStore[0])).toEqual(["0"]);

            duplicate.flow([3, 3], logo, 0, 2, []);
            const finishInner = logo.setTurtleListener.mock.calls.pop()[2];
            expect(factorBlock.arg(logo, 0, factorBlkId)).toBe(6);
            expect(Object.keys(logo.connectionStore[0]).sort()).toEqual(["0", "2"]);
            expect(tur.singer.inDuplicate).toBe(true);

            finishInner();
            expect(factorBlock.arg(logo, 0, factorBlkId)).toBe(2);
            expect(Object.keys(logo.connectionStore[0])).toEqual(["0"]);
            expect(tur.singer.inDuplicate).toBe(true);

            finishOuter();
            expect(factorBlock.arg(logo, 0, factorBlkId)).toBe(1);
            expect(logo.connectionStore[0]).toEqual({});
            expect(logo.connectionStoreLock).toBe(false);
            expect(tur.singer.inDuplicate).toBe(false);
        });
    });

    test("DefaultCaseBlock validates switch context", () => {
        const block = getBlock("defaultcase");
        const blk = 2;
        logo.switchBlocks[0] = [];
        block.flow([99], logo, 0, blk);
        expect(logo.stopTurtle).toBe(true);

        logo.stopTurtle = false;
        logo.switchBlocks[0] = [7];
        logo.switchCases[0] = { 7: [[["existing", 3]]] };
        block.flow([42], logo, 0, blk);
        const entry = logo.switchCases[0][7][0][1];
        // The Default marker is a Symbol so no selector value (such as
        // the text "__default__") can be mistaken for it.
        expect(typeof entry[0]).toBe("symbol");
        expect(entry[1]).toBe(42);
    });

    test("CaseBlock validates switch context", () => {
        const block = getBlock("case");
        const blk = 3;
        logo.switchBlocks[0] = [];
        block.flow([1, 2], logo, 0, blk);
        expect(logo.stopTurtle).toBe(true);

        logo.stopTurtle = false;
        logo.switchBlocks[0] = [8];
        logo.switchCases[0] = { 8: [[["existing", 5]]] };
        block.flow(["x", 123], logo, 0, blk);
        expect(logo.switchCases[0][8][0]).toContainEqual(["x", 123]);
    });

    test("SwitchBlock queues matching and default cases", () => {
        const block = getBlock("switch");
        const blk = 4;
        activity.blocks.blockList[blk] = { connections: [null, 20] };
        logo.switchBlocks[0] = [];
        logo.switchCases[0] = {};

        // Setup call registers listener
        block.flow([null, 9], logo, 0, blk);
        const listener = logo.setTurtleListener.mock.calls.pop()[2];

        const addDefault = flow => {
            logo.switchBlocks[0] = [blk];
            getBlock("defaultcase").flow([flow], logo, 0, 99);
        };

        // Provide cases and run listener with matching case
        logo.switchBlocks[0] = [blk];
        logo.switchCases[0][blk] = [[["match", 12]]];
        addDefault(14);
        logo.parseArg.mockReturnValue("match");
        listener();
        expect(activity.turtles.ithTurtle(0).queue[0].blk).toBe(12);

        // Default path when no case matches
        logo.switchBlocks[0] = [blk];
        logo.switchCases[0][blk] = [[["other", 99]]];
        addDefault(77);
        logo.parseArg.mockReturnValue("unknown");
        listener();
        expect(activity.turtles.ithTurtle(0).queue.pop().blk).toBe(77);
    });

    test("SwitchBlock does not treat the text __default__ as a Default", () => {
        const block = getBlock("switch");
        const blk = 6;
        activity.blocks.blockList[blk] = { connections: [null, 20] };
        logo.switchBlocks[0] = [];
        logo.switchCases[0] = {};

        block.flow([null, 9], logo, 0, blk);
        const listener = logo.setTurtleListener.mock.calls.pop()[2];
        const queue = activity.turtles.ithTurtle(0).queue;

        const runWith = (selector, entries) => {
            logo.switchBlocks[0] = [blk];
            logo.switchCases[0][blk] = [[]];
            for (const entry of entries) {
                if (entry[0] === null) {
                    getBlock("defaultcase").flow([entry[1]], logo, 0, 99);
                } else {
                    logo.switchCases[0][blk][0].push(entry);
                }
            }
            logo.parseArg.mockReturnValue(selector);
            listener();
            return queue.pop().blk;
        };

        // No Case holds that text, so the last Default runs, matching
        // the JavaScript export, which keeps only the last Default.
        expect(
            runWith("__default__", [
                [null, 14],
                [null, 77]
            ])
        ).toBe(77);

        // A Case that really holds that text still matches it.
        expect(
            runWith("__default__", [
                [null, 14],
                ["__default__", 55],
                [null, 77]
            ])
        ).toBe(55);

        // An unconnected selector also runs the last Default.
        activity.blocks.blockList[blk] = { connections: [null, null] };
        expect(
            runWith("unused", [
                [null, 14],
                [null, 77]
            ])
        ).toBe(77);
    });

    test("SwitchBlock resolves an arg-block selector using the receivedArg it was called with (#8690)", () => {
        const block = getBlock("switch");
        const blk = 5;
        const argBlk = 21;
        activity.blocks.blockList[blk] = { connections: [null, argBlk] };
        logo.switchBlocks[0] = [];
        logo.switchCases[0] = {};

        // Simulate this switch running inside an action call: receivedArg is
        // the actionArgs array threaded down from the enclosing "do with arg".
        const receivedArg = ["fromAction"];
        block.flow([null, 9], logo, 0, blk, receivedArg);
        const listener = logo.setTurtleListener.mock.calls.pop()[2];

        logo.switchBlocks[0] = [blk];
        logo.switchCases[0][blk] = [[["fromAction", 30]]];
        getBlock("defaultcase").flow([31], logo, 0, 99);
        // The mock parseArg only resolves to the 5th (receivedArg) argument,
        // so this only matches if flow()'s receivedArg reached the listener
        // and was passed to parseArg in the correct position.
        logo.parseArg.mockImplementation((...args) => args[4]?.[0] ?? "match");
        listener();

        expect(logo.parseArg).toHaveBeenCalledWith(logo, 0, argBlk, blk, receivedArg);
        const queued = activity.turtles.ithTurtle(0).queue.pop();
        expect(queued.blk).toBe(30);
        // The matched case's own body must also receive receivedArg, so any
        // arg block nested inside it can resolve the action's argument too.
        expect(queued.args).toBe(receivedArg);
    });

    test("ClampBlock simply forwards flow", () => {
        const block = getBlock("clamp");
        expect(block.flow([15])).toEqual([15, 1]);
        expect(block.flow([15, 16])).toBeUndefined();
    });

    test("BreakBlock calls logo.doBreak and unhighlights parent", () => {
        const block = getBlock("break");
        const blk = 5;
        activity.blocks.blockList[blk] = { connections: [50] };
        activity.blocks.blockList[50] = { name: "parent" };
        block.flow([], logo, 0, blk);
        expect(logo.doBreak).toHaveBeenCalled();
        expect(activity.turtles.ithTurtle(0).unhighlightQueue).toContain(50);
    });

    test("WaitForBlock requeues until condition then updates time", () => {
        const block = getBlock("waitFor");
        const blk = 6;
        activity.blocks.blockList[blk] = { connections: [60] };

        block.flow([false], logo, 0, blk);
        const turtle = activity.turtles.ithTurtle(0);
        expect(turtle.queue[0].parentBlk).toBe(60);
        expect(turtle.doWait).toHaveBeenCalled();

        turtle.queue.push(new Queue(blk, 1, blk));
        turtle.queue.push(new Queue(blk, 1, blk));
        logo.firstNoteTime = null;
        block.flow([true], logo, 0, blk);
        expect(logo.firstNoteTime).not.toBeNull();
        expect(Number.isFinite(turtle.singer.turtleTime)).toBe(true);
        expect(turtle.singer.turtleTime).toBeGreaterThanOrEqual(0);
        expect(turtle.singer.previousTurtleTime).toBe(turtle.singer.turtleTime);
        // One requeued entry should remain for this block
        const remaining = turtle.queue.filter(q => q.parentBlk === blk);
        expect(remaining).toHaveLength(1);
    });

    test("WaitForBlock flushes older duplicate requeues while preserving unrelated trailing queue items", () => {
        const block = getBlock("waitFor");
        const blk = 6;
        activity.blocks.blockList[blk] = { connections: [60] };
        const turtle = activity.turtles.ithTurtle(0);
        turtle.queue = [];

        turtle.queue.push(new Queue(blk, 1, blk));
        turtle.queue.push(new Queue(blk, 1, blk));
        turtle.queue.push(new Queue(blk, 1, blk));
        turtle.queue.push(new Queue(99, 1, 999));

        block.flow([true], logo, 0, blk);

        expect(turtle.queue).toHaveLength(2);
        expect(turtle.queue[0].blk).toBe(blk);
        expect(turtle.queue[0].parentBlk).toBe(blk);
        expect(turtle.queue[1].blk).toBe(99);
        expect(turtle.queue[1].parentBlk).toBe(999);
    });

    test("WaitForBlock cleanup respects actionBoundaries and does not remove entries below nested action boundary", () => {
        const block = getBlock("waitFor");
        const blk = 6;
        activity.blocks.blockList[blk] = { connections: [60] };
        const turtle = activity.turtles.ithTurtle(0);

        turtle.queue = [];
        turtle.queue.push(new Queue(50, 1, 500));
        turtle.queue.push(new Queue(51, 1, 501));
        turtle.queue.push(new Queue(blk, 1, blk));
        turtle.queue.push(new Queue(blk, 1, blk));
        turtle.queue.push(new Queue(99, 1, 999));

        turtle.actionBoundaries = [2];

        block.flow([true], logo, 0, blk);

        expect(turtle.queue).toHaveLength(4);
        expect(turtle.queue[0].blk).toBe(50);
        expect(turtle.queue[1].blk).toBe(51);
        expect(turtle.queue[2].parentBlk).toBe(blk);
        expect(turtle.queue[3].blk).toBe(99);
    });

    test("UntilBlock requeues when false and cleans when true", () => {
        const block = getBlock("until");
        const blk = 7;
        activity.blocks.blockList[blk] = { connections: [70] };
        const res = block.flow([false, 71], logo, 0, blk);
        expect(res).toEqual([71, 1]);
        expect(activity.turtles.ithTurtle(0).queue.pop().parentBlk).toBe(70);

        const turtle = activity.turtles.ithTurtle(0);
        turtle.queue.push(new Queue(99, 1, blk));
        turtle.queue.push(new Queue(98, 1, blk));
        const resClean = block.flow([true, 72], logo, 0, blk);
        expect(resClean).toBeUndefined();
        expect(turtle.queue).toHaveLength(1);
        expect(turtle.queue[0].blk).toBe(98);
    });

    test("WhileBlock requeues when true and flushes when false", () => {
        const block = getBlock("while");
        const blk = 8;
        activity.blocks.blockList[blk] = { connections: [80] };

        const res = block.flow([true, 81], logo, 0, blk);
        expect(res).toEqual([81, 1]);
        const turtle = activity.turtles.ithTurtle(0);
        expect(turtle.queue.pop().parentBlk).toBe(80);

        turtle.queue.push(new Queue(99, 1, blk));
        turtle.queue.push(new Queue(98, 1, blk));
        const resFlush = block.flow([false, 82], logo, 0, blk);
        expect(resFlush).toBeUndefined();
        expect(turtle.queue).toHaveLength(1);
        expect(turtle.queue[0].blk).toBe(98);
    });

    test("WaitForBlock's requeue carries receivedArg forward so a later re-check can still resolve an arg block (#8696)", () => {
        const block = getBlock("waitFor");
        const blk = 6;
        activity.blocks.blockList[blk] = { connections: [60] };

        const receivedArg = ["fromAction"];
        block.flow([false], logo, 0, blk, receivedArg);

        const turtle = activity.turtles.ithTurtle(0);
        expect(turtle.queue[0].args).toBe(receivedArg);

        // Simulate the queue runner: the args it just queued are the
        // receivedArg passed into the next flow() call for the re-check.
        block.flow([false], logo, 0, blk, turtle.queue[0].args);
        expect(turtle.queue[1].args).toBe(receivedArg);
    });

    test("UntilBlock's requeue carries receivedArg forward so a later re-check can still resolve an arg block (#8696)", () => {
        const block = getBlock("until");
        const blk = 7;
        activity.blocks.blockList[blk] = { connections: [70] };

        const receivedArg = ["fromAction"];
        block.flow([false, 71], logo, 0, blk, receivedArg);

        const turtle = activity.turtles.ithTurtle(0);
        expect(turtle.queue[0].args).toBe(receivedArg);

        block.flow([false, 71], logo, 0, blk, turtle.queue[0].args);
        expect(turtle.queue[1].args).toBe(receivedArg);
    });

    test("WhileBlock's requeue carries receivedArg forward so a later re-check can still resolve an arg block (#8696)", () => {
        const block = getBlock("while");
        const blk = 8;
        activity.blocks.blockList[blk] = { connections: [80] };

        const receivedArg = ["fromAction"];
        block.flow([true, 81], logo, 0, blk, receivedArg);

        const turtle = activity.turtles.ithTurtle(0);
        expect(turtle.queue[0].args).toBe(receivedArg);

        block.flow([true, 81], logo, 0, blk, turtle.queue[0].args);
        expect(turtle.queue[1].args).toBe(receivedArg);
    });

    test("IfThenElseBlock chooses correct branch", () => {
        const block = getBlock("ifthenelse");
        expect(block.flow([true, 1, 2])).toEqual([1, 1]);
        expect(block.flow([false, 1, 2])).toEqual([2, 1]);
    });

    test("IfBlock only flows when condition true", () => {
        const block = getBlock("if");
        expect(block.flow([true, 10])).toEqual([10, 1]);
        expect(block.flow([false, 10])).toBeUndefined();
    });

    test("WhileBlock does not flow when condition is false", () => {
        const block = getBlock("while");
        const blk = 8;
        activity.blocks.blockList[blk] = { connections: [80] };
        expect(block.flow([false, 10], logo, 0, blk)).toBeUndefined();
    });

    test("WhileBlock preserves outflow block connected below when condition is false", () => {
        const block = getBlock("while");
        const blk = 8;
        activity.blocks.blockList[blk] = { connections: [80] };
        const turtle = activity.turtles.ithTurtle(0);
        turtle.queue = [];

        turtle.queue.push(new Queue(50, 1, 999));
        turtle.queue.push(new Queue(85, 1, blk));

        const res = block.flow([false, 10], logo, 0, blk);
        expect(res).toBeUndefined();
        expect(turtle.queue).toHaveLength(2);
        expect(turtle.queue[0].blk).toBe(50);
        expect(turtle.queue[1].blk).toBe(85);
    });

    test("UntilBlock does not flow when condition is true", () => {
        const block = getBlock("until");
        const blk = 7;
        activity.blocks.blockList[blk] = { connections: [70] };
        expect(block.flow([true, 10], logo, 0, blk)).toBeUndefined();
    });

    test("UntilBlock preserves outflow block connected below when condition is true", () => {
        const block = getBlock("until");
        const blk = 7;
        activity.blocks.blockList[blk] = { connections: [70] };
        const turtle = activity.turtles.ithTurtle(0);
        turtle.queue = [];

        turtle.queue.push(new Queue(50, 1, 999));
        turtle.queue.push(new Queue(75, 1, blk));

        const res = block.flow([true, 10], logo, 0, blk);
        expect(res).toBeUndefined();
        expect(turtle.queue).toHaveLength(2);
        expect(turtle.queue[0].blk).toBe(50);
        expect(turtle.queue[1].blk).toBe(75);
    });

    test("ForeverBlock returns continuous or limited flow", () => {
        const block = getBlock("forever");
        const turtle = activity.turtles.ithTurtle(0);
        turtle.singer.suppressOutput = false;
        expect(block.flow([33], logo, 0)).toEqual([33, -1]);
        turtle.singer.suppressOutput = true;
        expect(block.flow([34], logo, 0)).toEqual([34, 20]);
    });

    test.each(["runningLilypond", "runningAbc", "runningMxml"])(
        "ForeverBlock notates a single pass as a repeat when %s",
        flag => {
            const block = getBlock("forever");
            const turtle = activity.turtles.ithTurtle(0);
            turtle.singer.suppressOutput = true;
            turtle.queue = [new Queue(50, 1, 40, null)];
            logo[flag] = true;
            logo.notation = { notationBeginRepeat: jest.fn() };

            // Nothing after a forever ever runs, so its pending flow is dropped.
            expect(block.flow([35], logo, 0)).toEqual([35, 1]);
            expect(logo.notation.notationBeginRepeat).toHaveBeenCalledWith(0);
            expect(turtle.queue).toEqual([]);
        }
    );

    test("ForeverBlock stays unrolled when exporting MIDI", () => {
        const block = getBlock("forever");
        const turtle = activity.turtles.ithTurtle(0);
        turtle.singer.suppressOutput = true;
        logo.runningMIDI = true;
        logo.notation = { notationBeginRepeat: jest.fn() };

        expect(block.flow([37], logo, 0)).toEqual([37, 20]);
        expect(logo.notation.notationBeginRepeat).not.toHaveBeenCalled();
    });

    test("ForeverBlock does not notate a repeat while counting notes", () => {
        const block = getBlock("forever");
        const turtle = activity.turtles.ithTurtle(0);
        turtle.singer.suppressOutput = true;
        turtle.singer.justCounting = [true];
        logo.runningLilypond = true;
        logo.notation = { notationBeginRepeat: jest.fn() };

        expect(block.flow([36], logo, 0)).toEqual([36, 20]);
        expect(logo.notation.notationBeginRepeat).not.toHaveBeenCalled();
    });

    describe("ForeverBlock with a Stop block during a Lilypond export", () => {
        let block;
        let turtle;
        const queued = new Queue(50, 1, 40, null);

        beforeEach(() => {
            block = getBlock("forever");
            turtle = activity.turtles.ithTurtle(0);
            turtle.singer.suppressOutput = true;
            turtle.queue = [queued];
            logo.runningLilypond = true;
            logo.notation = { notationBeginRepeat: jest.fn() };
            logo.actions = {};
        });

        const expectUnrolled = () => {
            expect(block.flow([60], logo, 0)).toEqual([60, 20]);
            expect(logo.notation.notationBeginRepeat).not.toHaveBeenCalled();
            expect(turtle.queue).toEqual([queued]);
        };

        test("unrolls a loop with a Stop nested in its body", () => {
            activity.blocks.blockList = {
                60: { name: "newnote", connections: [10, null, null, 61] },
                61: { name: "if", connections: [60, 62, 63, null] },
                62: { name: "boolean", connections: [61] },
                63: { name: "break", connections: [61, null] }
            };
            expectUnrolled();
        });

        test("unrolls a loop that calls an action containing a Stop", () => {
            activity.blocks.blockList = {
                60: { name: "nameddo", privateData: "chorus", connections: [10, null] },
                70: { name: "newnote", connections: [null, null, null, 71] },
                71: { name: "break", connections: [70, null] }
            };
            logo.actions = { chorus: 70 };
            expectUnrolled();
        });

        test("unrolls a loop that calls an action by a computed name", () => {
            activity.blocks.blockList = {
                60: { name: "do", connections: [10, 61, null] },
                61: { name: "plus", connections: [60, null, null] },
                70: { name: "break", connections: [null, null] }
            };
            logo.actions = { chorus: 70 };
            expectUnrolled();
        });

        test("repeats a loop whose called action has no Stop", () => {
            activity.blocks.blockList = {
                60: { name: "do", connections: [10, 61, null] },
                61: { name: "text", value: "chorus", connections: [60] },
                70: { name: "newnote", connections: [null, null, null, null] },
                80: { name: "break", connections: [null, null] }
            };
            logo.actions = { chorus: 70, ending: 80 };
            expect(block.flow([60], logo, 0)).toEqual([60, 1]);
            expect(logo.notation.notationBeginRepeat).toHaveBeenCalledWith(0);
        });

        test("repeats a loop whose Stop only exits a nested loop", () => {
            activity.blocks.blockList = {
                60: { name: "repeat", connections: [10, 61, 62, null] },
                61: { name: "number", value: 4, connections: [60] },
                62: { name: "do", connections: [60, 63, 64] },
                63: { name: "text", value: "chorus", connections: [62] },
                64: { name: "break", connections: [62, null] },
                70: { name: "break", connections: [null, null] }
            };
            logo.actions = { chorus: 70 };
            expect(block.flow([60], logo, 0)).toEqual([60, 1]);
            expect(logo.notation.notationBeginRepeat).toHaveBeenCalledWith(0);
        });

        test("unrolls a loop whose nested loop count calls an action with a Stop", () => {
            activity.blocks.blockList = {
                60: { name: "repeat", connections: [10, 61, 62, null] },
                61: { name: "namedcalc", privateData: "count", connections: [60] },
                62: { name: "newnote", connections: [60, null, null, null] },
                70: { name: "break", connections: [null, null] }
            };
            logo.actions = { count: 70 };
            expectUnrolled();
        });

        test("unrolls a loop with a Stop after a nested loop", () => {
            activity.blocks.blockList = {
                60: { name: "while", connections: [10, 61, 62, 63] },
                61: { name: "boolean", connections: [60] },
                62: { name: "newnote", connections: [60, null, null, null] },
                63: { name: "break", connections: [60, null] }
            };
            expectUnrolled();
        });

        test("unrolls a loop with a Stop mouse in its body", () => {
            activity.blocks.blockList = {
                60: { name: "newnote", connections: [10, null, null, 61] },
                61: { name: "stopTurtle", connections: [60, 62, null] },
                62: { name: "text", value: "start", connections: [61] }
            };
            expectUnrolled();
        });

        test("unrolls a loop with a Stop mouse inside a nested loop", () => {
            activity.blocks.blockList = {
                60: { name: "repeat", connections: [10, 61, 62, null] },
                61: { name: "number", value: 4, connections: [60] },
                62: { name: "stopTurtle", connections: [60, null, null] }
            };
            expectUnrolled();
        });

        test("unrolls a loop whose nested loop calls an action with a Stop mouse", () => {
            activity.blocks.blockList = {
                60: { name: "repeat", connections: [10, 61, 62, null] },
                61: { name: "number", value: 4, connections: [60] },
                62: { name: "nameddo", privateData: "chorus", connections: [60, null] },
                70: { name: "stopTurtle", connections: [null, null, null] }
            };
            logo.actions = { chorus: 70 };
            expectUnrolled();
        });
    });

    test("RepeatBlock validates number and repeats child", () => {
        const block = getBlock("repeat");
        expect(block.flow([0, 90], logo, 0, 9)).toEqual([null, 0]);
        expect(block.flow([Infinity, 90], logo, 0, 9)).toEqual([null, 0]);
        expect(block.flow([NaN, 90], logo, 0, 9)).toEqual([null, 0]);
        expect(block.flow([3, 91], logo, 0, 9)).toEqual([91, 3]);
        block.flow([-1, 92], logo, 0, 9);
        expect(activity.errorMsg).toHaveBeenCalledWith(POSNUMBER, 9);
    });

    // Exported JavaScript uses MathUtility.doRepeatCount as the loop bound, so
    // it has to agree with the block about how many times the body runs.
    test("RepeatBlock count matches MathUtility.doRepeatCount", () => {
        const MathUtility = require("../../utils/mathutils");
        const block = getBlock("repeat");
        for (const count of [4, 1, 3.5, 2.2, 0.5, 0, -1, null, "4", Infinity, -Infinity, NaN]) {
            expect(block.flow([count, 90], logo, 0, 9)[1]).toBe(MathUtility.doRepeatCount(count));
        }
    });

    describe("DuplicateFactorBlock", () => {
        const { Logo } = require("../../logo");

        beforeEach(() => {
            logo.turtles = activity.turtles;
            logo.blockList = activity.blocks.blockList;
            logo.statusFields = [];
        });

        test("DuplicateFactorBlock exposes singer value or status field", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = { connections: [12] };
            activity.blocks.blockList[12] = { name: "print" };

            logo.inStatusMatrix = true;
            logo.statusFields = [];
            expect(block.arg(logo, 0, blk)).toBeUndefined();
            expect(logo.statusFields).toContainEqual([blk, "duplicate"]);

            logo.inStatusMatrix = false;
            const expectedFactor = activity.turtles.ithTurtle(0).singer.duplicateFactor;
            expect(block.arg(logo, 0, blk)).toBe(expectedFactor);
            expect(activity.blocks.blockList[blk].value).toBe(expectedFactor);
        });

        test("arg() returns duplicateFactor and assigns blockList[blk].value directly", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = { connections: [12] };
            activity.blocks.blockList[12] = { name: "print" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 4;

            logo.inStatusMatrix = false;
            const res = block.arg(logo, 0, blk);

            expect(res).toBe(4);
            expect(activity.blocks.blockList[blk].value).toBe(4);
        });

        test("logo.parseArg() evaluates duplicateFactor (factor = 4) without overwriting value with undefined", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [12],
                value: 999
            };
            activity.blocks.blockList[12] = { name: "print" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 4;

            logo.inStatusMatrix = false;
            const res = Logo.prototype.parseArg.call(logo, logo, 0, blk);

            expect(res).toBe(4);
            expect(activity.blocks.blockList[blk].value).toBe(4);
            expect(activity.blocks.blockList[blk].value).not.toBeUndefined();
        });

        test("logo.parseArg() evaluates fractional duplicateFactor (factor = 2.5)", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [12],
                value: 999
            };
            activity.blocks.blockList[12] = { name: "print" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 2.5;

            logo.inStatusMatrix = false;
            const res = Logo.prototype.parseArg.call(logo, logo, 0, blk);

            expect(res).toBe(2.5);
            expect(activity.blocks.blockList[blk].value).toBe(2.5);
        });

        test("reflects varying duplicateFactor values dynamically across direct arg and parseArg calls", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [0],
                value: null
            };

            for (const factor of [1, 2.5, 6]) {
                activity.turtles.ithTurtle(0).singer.duplicateFactor = factor;
                const parseRes = Logo.prototype.parseArg.call(logo, logo, 0, blk);
                expect(parseRes).toBe(factor);
                expect(activity.blocks.blockList[blk].value).toBe(factor);

                const directRes = block.arg(logo, 0, blk);
                expect(directRes).toBe(factor);
                expect(activity.blocks.blockList[blk].value).toBe(factor);
            }
        });

        test("evaluates duplicateFactor for different turtle indices independently", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [12],
                value: null
            };
            activity.blocks.blockList[12] = { name: "print" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 3;
            activity.turtles.ithTurtle(1).singer.duplicateFactor = 5;

            logo.inStatusMatrix = false;
            expect(Logo.prototype.parseArg.call(logo, logo, 0, blk)).toBe(3);
            expect(activity.blocks.blockList[blk].value).toBe(3);

            expect(Logo.prototype.parseArg.call(logo, logo, 1, blk)).toBe(5);
            expect(activity.blocks.blockList[blk].value).toBe(5);
        });

        test("status-matrix with print parent registers field and does not assign value", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [12],
                value: undefined
            };
            activity.blocks.blockList[12] = { name: "print" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 5;

            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const res = block.arg(logo, 0, blk);

            expect(logo.statusFields).toEqual([[blk, "duplicate"]]);
            expect(res).toBeUndefined();
        });

        test("logo.parseArg() in status-matrix with print parent returns undefined and registers field", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [12],
                value: "initial"
            };
            activity.blocks.blockList[12] = { name: "print" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 4;

            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const res = Logo.prototype.parseArg.call(logo, logo, 0, blk);

            expect(res).toBeUndefined();
            expect(activity.blocks.blockList[blk].value).toBeUndefined();
            expect(logo.statusFields).toEqual([[blk, "duplicate"]]);
        });

        test("status-matrix with non-print parent returns duplicateFactor", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [13],
                value: undefined
            };
            activity.blocks.blockList[13] = { name: "plus" };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 7;

            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const res = block.arg(logo, 0, blk);

            expect(logo.statusFields).toHaveLength(0);
            expect(res).toBe(7);
            expect(activity.blocks.blockList[blk].value).toBe(7);
        });

        test("status-matrix with detached block does not throw TypeError", () => {
            const block = getBlock("duplicatefactor");
            const blk = 11;
            activity.blocks.blockList[blk] = {
                protoblock: block,
                connections: [null],
                value: undefined
            };
            activity.turtles.ithTurtle(0).singer.duplicateFactor = 7;

            logo.inStatusMatrix = true;
            logo.statusFields = [];
            let res;
            expect(() => {
                res = block.arg(logo, 0, blk);
            }).not.toThrow();

            expect(logo.statusFields).toHaveLength(0);
            expect(res).toBe(7);
            expect(activity.blocks.blockList[blk].value).toBe(7);
        });
    });

    test("Hidden block variants simply no-op", () => {
        expect(() => getBlock("hiddennoflow").flow()).not.toThrow();
        expect(() => getBlock("hidden").flow()).not.toThrow();
    });

    test("Hidden block variants declare the noHit capability", () => {
        expect(getBlock("hiddennoflow").getCapability("noHit")).toBe(true);
        expect(getBlock("hidden").getCapability("noHit")).toBe(true);
    });

    test("WaitForBlock ignores malformed args and While/Until guard arg length", () => {
        const wait = getBlock("waitFor");
        expect(wait.flow([], logo, 0, 6)).toBeUndefined();

        const until = getBlock("until");
        expect(until.flow([true], logo, 0, 7)).toBeUndefined();

        const whileBlk = getBlock("while");
        expect(whileBlk.flow([true], logo, 0, 8)).toBeUndefined();
    });
});
