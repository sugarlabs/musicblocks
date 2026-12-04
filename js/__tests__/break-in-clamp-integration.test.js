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
});
