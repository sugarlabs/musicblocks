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
 * A Stop (break) block inside another clamp, such as "if", must end the loop's whole body:
 * the blocks queued below that clamp must not run after the break.
 */

global._ = str => str;
global.Notation = jest.fn().mockImplementation(() => ({}));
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

const { Logo } = require("../logo");

function createTurtle() {
    return {
        singer: {
            backward: [],
            inNoteBlock: [],
            suppressOutput: true,
            justCounting: []
        },
        painter: { closeSVG: jest.fn() },
        queue: [],
        parentFlowQueue: [],
        listeners: {},
        endOfClampSignals: {}
    };
}

function flowBlock(name, connections, flow) {
    return {
        name,
        connections,
        protoblock: { args: 0, dockTypes: [null], flow: flow || (() => null) },
        isValueBlock: () => false,
        isArgBlock: () => false
    };
}

describe("break inside a clamp within a loop", () => {
    let logo;
    let turtle;
    let log;

    const probe = (label, parent) =>
        flowBlock("probe", [parent, null], () => {
            log.push(label);
            return null;
        });
    const stop = parent => flowBlock("break", [parent, null], () => logo.doBreak(turtle));
    const run = blocks => {
        logo.blockList = blocks;
        logo.activity.blocks.blockList = blocks;
        logo.runFromBlockNow(logo, 0, 0, 1, null);
    };

    beforeEach(() => {
        turtle = createTurtle();
        log = [];
        const activity = {
            blocks: { blockList: [], sameGeneration: jest.fn(() => false) },
            turtles: {
                turtleList: [turtle],
                ithTurtle: jest.fn(() => turtle),
                getTurtle: jest.fn(() => turtle),
                running: jest.fn(() => false)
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
    });

    // repeat 3 { if { <child> } ; probe "after-if" }
    const repeatWithIf = child => [
        flowBlock("repeat", [null, 2, null], () => [2, 3]),
        flowBlock("hidden", [0, null]),
        flowBlock("if", [0, 4, 5], () => [4, 1]),
        flowBlock("hidden", [2, null]),
        child,
        probe("after-if", 2)
    ];

    test("without a break, the block after the if runs on every iteration", () => {
        run(repeatWithIf(probe("in-if", 2)));

        expect(log).toEqual(["in-if", "after-if", "in-if", "after-if", "in-if", "after-if"]);
    });

    test("a break inside the if skips the block after the if", () => {
        run(repeatWithIf(stop(2)));

        expect(log).toEqual([]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a break in a nested loop leaves the outer loop running", () => {
        // repeat 2 { repeat 3 { if { break } ; probe "inner" } ; probe "outer" }
        run([
            flowBlock("repeat", [null, 1, null], () => [1, 2]),
            flowBlock("repeat", [0, 2, 6], () => [2, 3]),
            flowBlock("if", [1, 3, 4], () => [3, 1]),
            stop(2),
            probe("inner", 2),
            flowBlock("hidden", [1, null]),
            probe("outer", 1)
        ]);

        expect(log).toEqual(["outer", "outer"]);
    });

    test("end-of-clamp signals waiting on a skipped block still fire", () => {
        const restore = jest.fn();
        turtle.listeners.restore = restore;
        // The block after the if is where a clamp inside the loop would be waiting to restore.
        turtle.endOfClampSignals[5] = ["restore"];

        run(repeatWithIf(stop(2)));

        expect(log).toEqual([]);
        expect(restore).toHaveBeenCalledTimes(1);
        expect(turtle.endOfClampSignals[5]).toEqual([]);
    });

    test("every pending end-of-clamp signal on a skipped block fires, past null slots", () => {
        const fired = [];
        turtle.listeners.volume = () => fired.push("volume");
        turtle.listeners.transposition = () => fired.push("transposition");
        // Two clamps wait on the same block; the null is a slot already dispatched.
        turtle.endOfClampSignals[5] = ["volume", null, "transposition"];

        run(repeatWithIf(stop(2)));

        // Each fires once, last registered first, the order "return" also undoes clamps in.
        expect(fired).toEqual(["transposition", "volume"]);
        expect(turtle.endOfClampSignals[5]).toEqual([]);
    });
    test("a break on the final iteration of a count-one repeat skips the block after the if", () => {
        // repeat 1 { if { break } ; probe "after-if" }
        run([
            flowBlock("repeat", [null, 1, null], () => [1, 1]),
            flowBlock("if", [0, 2, 3], () => [2, 1]),
            stop(1),
            probe("after-if", 1)
        ]);

        expect(log).toEqual([]);
        expect(turtle.queue).toHaveLength(0);
    });

    describe("action boundaries", () => {
        const entry = (blk, parentBlk) => ({ blk, count: 1, parentBlk, args: null });

        beforeEach(() => {
            // 0 is the loop, 1 is any other block.
            logo.blockList = [flowBlock("repeat", [null, 1, null]), flowBlock("probe", [0, null])];
            turtle.parentFlowQueue = [];
        });

        test("drops boundaries of actions called inside the loop body and keeps the outer one", () => {
            // Action A (boundary 0) holds the loop (entry 1). Actions B and C were called from
            // inside the loop body (boundaries 2 and 3), so the break flushes their entries.
            turtle.queue = [entry(1, 1), entry(1, 0), entry(1, 1), entry(1, 1)];
            turtle.actionBoundaries = [0, 2, 3];

            logo.doBreak(turtle);

            expect(turtle.queue).toHaveLength(1);
            expect(turtle.actionBoundaries).toEqual([0]);
        });

        test("leaves boundaries alone when nothing above the loop was called as an action", () => {
            turtle.queue = [entry(1, 1), entry(1, 0), entry(1, 1)];
            turtle.actionBoundaries = [0];

            logo.doBreak(turtle);

            expect(turtle.queue).toHaveLength(1);
            expect(turtle.actionBoundaries).toEqual([0]);
        });

        test("keeps the boundary of an action whose first block is the broken while loop", () => {
            // Action A (boundary 0) called action B (boundary 1). B starts with
            // "while { if { break } } ; probe", so the while's retry entry sits at B's boundary.
            logo.blockList[2] = flowBlock("while", [null, 3, null, 1]);
            turtle.queue = [entry(1, 1), entry(2, 0)];
            turtle.actionBoundaries = [0, 1];

            logo.doBreak(turtle);

            // The block after the while is queued again, still inside B.
            expect(turtle.queue).toHaveLength(2);
            expect(turtle.queue[1].blk).toBe(1);
            expect(turtle.actionBoundaries).toEqual([0, 1]);
        });

        test("does not fail when the turtle has no boundaries", () => {
            turtle.queue = [entry(1, 0), entry(1, 1)];
            delete turtle.actionBoundaries;

            expect(() => logo.doBreak(turtle)).not.toThrow();
            expect(turtle.queue).toHaveLength(0);
        });
    });
});

describe("break in a loop whose body entry is already gone", () => {
    let logo;
    let turtle;
    let log;

    const probe = (label, parent) =>
        flowBlock("probe", [parent, null], () => {
            log.push(label);
            return null;
        });
    const stop = parent => flowBlock("break", [parent, null], () => logo.doBreak(turtle));
    const run = blocks => {
        logo.blockList = blocks;
        logo.activity.blocks.blockList = blocks;
        logo.runFromBlockNow(logo, 0, 0, 1, null);
    };

    beforeEach(() => {
        turtle = createTurtle();
        log = [];
        const activity = {
            blocks: { blockList: [], sameGeneration: jest.fn(() => false) },
            turtles: {
                turtleList: [turtle],
                ithTurtle: jest.fn(() => turtle),
                getTurtle: jest.fn(() => turtle),
                running: jest.fn(() => false)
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
    });

    // "repeat 1" pops its body entry before the body runs, so a break inside that body has
    // no loop entry to find in the queue and must not fall through to an outer loop.
    test("a break in a count-one inner loop leaves the block outside it running", () => {
        // repeat 2 { if { repeat 1 { break } } ; probe "after-if" }
        run([
            flowBlock("repeat", [null, 1, null], () => [1, 2]),
            flowBlock("if", [0, 2, 3], () => [2, 1]),
            flowBlock("repeat", [1, 4, null], () => [4, 1]),
            probe("after-if", 1),
            stop(2)
        ]);

        expect(log).toEqual(["after-if", "after-if"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a break in a count-one inner loop does not end the outer loop", () => {
        // repeat 2 { repeat 1 { break } ; probe "after-inner" }
        run([
            flowBlock("repeat", [null, 1, null], () => [1, 2]),
            flowBlock("repeat", [0, 2, 3], () => [2, 1]),
            stop(1),
            probe("after-inner", 0)
        ]);

        expect(log).toEqual(["after-inner", "after-inner"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a break in a count-one inner loop skips its own blocks and runs the hidden outflow", () => {
        // repeat 2 { repeat 1 { if { break } ; probe "inner-after" } ; hidden ; probe "outer" }
        run([
            flowBlock("repeat", [null, 1, null], () => [1, 2]),
            flowBlock("repeat", [0, 2, 4], () => [2, 1]),
            flowBlock("if", [1, 3, 5], () => [3, 1]),
            stop(2),
            flowBlock("hidden", [1, 6]),
            probe("inner-after", 2),
            probe("outer", 4)
        ]);

        expect(log).toEqual(["outer", "outer"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("an action keeps its pending block when a count-one loop inside it breaks", () => {
        // action A { repeat 1 { action B { return } ; if { break } } ; probe "A-after" }
        // The break must stop the repeat, not the action, and B's return must not eat it.
        run([
            flowBlock("do", [null, null], () => [1, 1]),
            flowBlock("repeat", [0, 2, 5], () => [2, 1]),
            flowBlock("do", [1, 3, 4], () => [3, 1]),
            flowBlock("return", [2, null], () => [null, 0, true]),
            flowBlock("if", [2, 6, null], () => [6, 1]),
            probe("A-after", 1),
            stop(4)
        ]);

        expect(log).toEqual(["A-after"]);
        expect(turtle.queue).toHaveLength(0);
    });
});

describe("loop frames after a broken while or a calculation", () => {
    let logo;
    let turtle;
    let log;
    let activity;

    const probe = (label, parent) =>
        flowBlock("probe", [parent, null], () => {
            log.push(label);
            return null;
        });
    const stop = parent => flowBlock("break", [parent, null], () => logo.doBreak(turtle));
    // "while true": like WhileBlock.flow, swap the queued outflow for the while itself.
    const whileTrue = (self, parent, body, next) =>
        flowBlock("while", [parent, null, body, next], () => {
            const queue = turtle.queue;
            if (queue.length > 0 && queue[queue.length - 1].parentBlk === self) {
                queue.pop();
            }
            turtle.parentFlowQueue.push(parent);
            queue.push(new window.Queue(self, 1, parent));
            return [body, 1];
        });
    // "until false" requeues itself the same way.
    const untilFalse = (self, parent, body, next) =>
        Object.assign(whileTrue(self, parent, body, next), { name: "until" });
    const run = blocks => {
        logo.blockList = blocks;
        logo.activity.blocks.blockList = blocks;
        logo.runFromBlockNow(logo, 0, 0, 1, null);
    };

    beforeEach(() => {
        turtle = createTurtle();
        turtle.calculating = 0;
        log = [];
        activity = {
            blocks: { blockList: [], sameGeneration: jest.fn(() => false) },
            turtles: {
                turtleList: [turtle],
                ithTurtle: jest.fn(() => turtle),
                getTurtle: jest.fn(() => turtle),
                running: jest.fn(() => false)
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
        // A stale frame makes the program loop; stop it quickly instead of after a million steps.
        logo._iterationBudget = 1000;
    });

    test("a broken while runs the block below it once per outer pass", () => {
        // repeat 2 { while true { Stop } ; probe "after-while" }
        run([
            flowBlock("repeat", [null, 1, null], () => [1, 2]),
            whileTrue(1, 0, 2, 3),
            stop(1),
            probe("after-while", 1)
        ]);

        expect(log).toEqual(["after-while", "after-while"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a second Stop below a broken while ends the outer repeat", () => {
        // repeat 2 { while true { Stop } ; Stop } ; probe "done"
        run([
            flowBlock("repeat", [null, 1, 4], () => [1, 2]),
            whileTrue(1, 0, 2, 3),
            stop(1),
            stop(1),
            probe("done", 0)
        ]);

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(log).toEqual(["done"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a Stop in a while that starts an action lets the caller's next block run", () => {
        // action A { action B ; probe "A-print" }
        // action B { while true { Stop } ; return ; probe "B-after-return" }
        // The while's retry entry sits at B's boundary, so B's return must pop only B.
        run([
            flowBlock("do", [null, null], () => [1, 1]),
            flowBlock("do", [0, null, 2], () => [3, 1]),
            probe("A-print", 1),
            whileTrue(3, null, 4, 5),
            stop(3),
            flowBlock("return", [3, 6], () => [null, 0, true]),
            probe("B-after-return", 5)
        ]);

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(log).toEqual(["A-print"]);
        expect(turtle.queue).toHaveLength(0);
    });

    // until false { if { Stop } ; probe "in-body" } ; probe "after"
    const breakInLoop = loop => [
        loop,
        flowBlock("if", [0, 2, 3], () => [2, 1]),
        stop(1),
        probe("in-body", 1),
        probe("after", 0)
    ];

    test("a Stop inside an if ends an until loop and runs the block below it", () => {
        run(breakInLoop(untilFalse(0, null, 1, 4)));

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(log).toEqual(["after"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a Stop inside an if ends a forever loop and runs the block below it", () => {
        run(breakInLoop(flowBlock("forever", [null, 1, 4], () => [1, -1])));

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(log).toEqual(["after"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a Calculate in a count-one repeat keeps that repeat's frame", () => {
        // repeat 2 { repeat 1 { print Calculate(C) ; Stop } ; probe "outside" }, C returns 7
        const print = flowBlock("print", [1, 3, 4], args => {
            log.push("print " + args[0]);
            return null;
        });
        print.protoblock.args = 1;
        const calculate = {
            name: "calculate",
            connections: [2],
            protoblock: { args: 0, dockTypes: [], arg: () => logo.runCalculation(0, 5, []) },
            isValueBlock: () => false,
            isArgBlock: () => true
        };
        const giveSeven = flowBlock("return", [null, null], () => {
            logo.returns[0] = logo.returns[0] || [];
            logo.returns[0].push(7);
            return null;
        });

        run([
            flowBlock("repeat", [null, 1, null], () => [1, 2]),
            flowBlock("repeat", [0, 2, 6], () => [2, 1]),
            print,
            calculate,
            stop(2),
            giveSeven,
            probe("outside", 1)
        ]);

        expect(log).toEqual(["print 7", "outside", "print 7", "outside"]);
        expect(turtle.queue).toHaveLength(0);
    });

    test("a counted run finishes before it returns, even at the yield threshold", () => {
        jest.useFakeTimers();
        // Like Singer.noteCounter: run the counted stack silently on the caller's queue,
        // with the caller's loop frames set aside, and read the result when it returns.
        const counter = flowBlock("counter", [null, null], () => {
            const callerFrames = turtle.loopFrames;
            turtle.loopFrames = [];
            turtle.singer.justCounting.push(true);
            logo.runFromBlockNow(logo, 0, 1, true, [], turtle.queue.length);
            turtle.singer.justCounting.pop();
            turtle.loopFrames = callerFrames;
            log.push("counted");
            return null;
        });
        // The next block step reaches the threshold inside the counted stack.
        logo._syncCounter = logo._YIELD_AFTER_SYNC_RUNS - 1;

        try {
            run([
                counter,
                flowBlock("probe", [null, 2], () => log.push("note 1") && null),
                flowBlock("probe", [1, null], () => log.push("note 2") && null)
            ]);
            jest.runOnlyPendingTimers();
        } finally {
            jest.useRealTimers();
        }

        expect(log).toEqual(["note 1", "note 2", "counted"]);
    });
});
