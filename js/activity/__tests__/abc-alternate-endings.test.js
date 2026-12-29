// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Middle Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

/**
 * ABC's first and second endings. `|: C D |1 E F :|2 G A |]` plays the shared
 * notes, then the first ending, then the shared notes again with the second
 * ending. Before this, the importer put every note before the repeat bar in
 * one action and wrapped it in repeat 2, so the first ending played twice.
 */

const ABCJS = require("../../../lib/abc.min.js");
const { setupActivityAbcParser } = require("../abc-parser.js");
const { GCD, toFraction } = require("../../utils/utils-logic.js");

global.GCD = GCD;
global.toFraction = toFraction;
global._ = text => text;

/** Runs the importer and returns the blocks it hands to loadNewBlocks. */
const importTune = async abc => {
    const activity = { blocks: { loadNewBlocks: jest.fn() } };
    setupActivityAbcParser(activity);
    await activity.parseABC(ABCJS.parseOnly(abc)[0]);
    expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
    return activity.blocks.loadNewBlocks.mock.calls[0][0];
};

const typeOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);
const valueOf = block => (Array.isArray(block[1]) && block[1][1] ? block[1][1].value : undefined);

// Where each block type keeps the block that plays after it.
const NEXT = {
    start: 1,
    print: 2,
    settimbre: 2,
    hidden: 1,
    vspace: 1,
    nameddo: 1,
    pitch: 3,
    newnote: 3,
    meter: 3,
    setkey2: 3,
    action: 3
};

/** Follows the connections from Start and returns what plays, in order. */
const playOrder = blocks => {
    const order = [];
    let index = 0;
    let guard = 0;
    while (index !== null && index !== undefined && guard++ < 500) {
        const block = blocks[index];
        if (!block) break;
        const type = typeOf(block);
        const connections = block[4] || [];
        if (type === "nameddo") {
            order.push(valueOf(block));
            index = connections[1];
        } else if (type === "repeat") {
            order.push("repeat");
            index = connections[2];
        } else {
            index = connections[NEXT[type] ?? connections.length - 1];
        }
    }
    return order;
};

/** Every block id matches its position and every connection is two-way. */
const expectLoadable = blocks => {
    blocks.forEach((block, position) => {
        expect(block[0]).toBe(position);
        block[4].forEach(connection => {
            if (connection !== null) expect(blocks[connection][4]).toContain(position);
        });
    });
};

describe("ABC alternate endings", () => {
    test("plays the first ending on the first pass and the second on the second", async () => {
        const blocks = await importTune(
            "X:1\nT:Alternate Endings Test\nM:2/4\nL:1/4\nK:C\n|: C D |1 E F :|2 G A |]\n"
        );

        // Three segments: the shared notes, the first ending, the second ending.
        // The shared notes play before each ending, and the second pass needs its
        // own nameddo block, since one block can only point at one following block.
        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(0);
        expectLoadable(blocks);
    });

    test("a repeat without endings still plays its body twice", async () => {
        const blocks = await importTune("X:1\nT:t\nM:4/4\nL:1/4\nK:C\n|: C D E F :|\n");

        expect(playOrder(blocks)).toEqual(["repeat", "V: 1 Line 1"]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(1);
        expectLoadable(blocks);
    });

    test("music after the second ending still plays once", async () => {
        const blocks = await importTune(
            "X:1\nT:t\nM:2/4\nL:1/4\nK:C\n|: C D |1 E F :|2 G A | B c |]\n"
        );

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(0);
        expectLoadable(blocks);
    });
});
