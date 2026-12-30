// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or modify
// it under the terms of the The GNU Affero General Public License as
// published by the Free Software Foundation; either version 3 of the
// License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public License
// along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

/**
 * ABC's first and second endings. `|: C D |1 E F :|2 G A |]` plays the shared
 * notes, then the first ending, then the shared notes again with the second
 * ending. Before this, the importer put every note before the repeat bar in one
 * action and wrapped it in repeat 2, so the first ending played twice.
 *
 * The tests below read what plays: the order the nameddo blocks are called in,
 * and the notes inside each action. A note filed under the wrong action fails
 * here even when the call order looks right.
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

/** Every note reachable from the given blocks, in the order they play. */
const notesUnder = (blocks, starts) => {
    const notes = [];
    const seen = new Set();
    const stack = [...starts].reverse();
    while (stack.length) {
        const index = stack.pop();
        if (index === null || index === undefined || seen.has(index)) continue;
        const block = blocks[index];
        if (!block) continue;
        seen.add(index);
        const type = typeOf(block);
        if (type === "notename" || type === "customNote") {
            notes.push(valueOf(block));
            continue;
        }
        const connections = (block[4] || []).filter(connection => connection !== null);
        for (let i = connections.length - 1; i >= 0; i--) stack.push(connections[i]);
    }
    return notes;
};

/**
 * The notes of each action, keyed by the name the importer gives it. It builds
 * one action per segment, names them "Line 1", "Line 2" in that order, and the
 * nameddo block that calls one carries that name.
 */
const actionNotes = blocks => {
    const byLine = new Map();
    let line = 0;
    blocks.forEach((block, index) => {
        if (typeOf(block) !== "action") return;
        line += 1;
        byLine.set(
            `V: 1 Line ${line}`,
            notesUnder(
                blocks,
                (block[4] || []).filter(c => c !== null)
            )
        );
    });
    return byLine;
};

/** The order the nameddo blocks are called in, with a repeat marked. */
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
            // A repeat block holds its body at connection 2 and what follows it
            // at connection 3, so the body is named in the order and the walk
            // carries on past the repeat.
            const body = blocks[connections[2]];
            order.push(body && typeOf(body) === "nameddo" ? `repeat(${valueOf(body)})` : "repeat");
            index = connections[3];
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

const tune = music => `X:1\nT:t\nM:2/4\nL:1/4\nK:C\n${music}\n`;

describe("ABC alternate endings", () => {
    test("plays the first ending on the first pass and the second on the second", async () => {
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(0);
        expectLoadable(blocks);
    });

    test("an ending that starts a staff line is still a boundary", async () => {
        // abcjs starts the next line with no open segment, so the ending boundary
        // has to be recorded without one.
        const blocks = await importTune(tune("|: C D\n[1 E F :|2 G A |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expectLoadable(blocks);
    });

    test("an ending that opens the repeat does not lose its boundary", async () => {
        const blocks = await importTune(tune("|: |1 E F :|2 G A |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual(["V: 1 Line 1", "V: 1 Line 2"]);
        expect(notes.get("V: 1 Line 1")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["G", "A"]);
        expectLoadable(blocks);
    });

    test("a slur across the ending boundary is split there, not carried over", async () => {
        // The slur runs from C to F. Notes after its end must not be pulled into
        // the first ending's action by it.
        const blocks = await importTune(tune("|: (C D |1 E F) G A :|2 B c |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F", "G", "A"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["B", "C"]);
        expectLoadable(blocks);
    });

    test("an empty second ending still ends the repeat", async () => {
        const blocks = await importTune(tune("|: C D |1 E F :|2 |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual(["V: 1 Line 1", "V: 1 Line 2", "V: 1 Line 1"]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expectLoadable(blocks);
    });

    test("an ending from an earlier repeat does not attach to a later one", async () => {
        // `|1 E F` closes a repeat that has no repeat bar of its own, and the
        // `|:` that follows opens a new one. That repeat plays plainly.
        const blocks = await importTune(tune("C D |1 E F |: G A :| B c |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "repeat(V: 1 Line 3)",
            "V: 1 Line 4"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        // The music after the repeat still plays once.
        expect(notes.get("V: 1 Line 4")).toEqual(["B", "C"]);
        expectLoadable(blocks);
    });

    test("a repeat without endings still plays its body twice", async () => {
        const blocks = await importTune("X:1\nT:t\nM:4/4\nL:1/4\nK:C\n|: C D E F :|\n");

        expect(playOrder(blocks)).toEqual(["repeat(V: 1 Line 1)"]);
        expect(actionNotes(blocks).get("V: 1 Line 1")).toEqual(["C", "D", "E", "F"]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(1);
        expectLoadable(blocks);
    });

    test("a slur that closes before the ending boundary is not reopened", async () => {
        // The slur ends inside the shared part, so the boundary must not close it
        // a second time and leave a slur nothing ends.
        const blocks = await importTune(tune("|: (C D) |1 E F :|2 G A |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expectLoadable(blocks);
    });

    test("a second ending marked on a plain bar is still the second ending", async () => {
        // `|1 ... |2 ... :|` is as valid as `|1 ... :|2 ...`, and the first ending
        // ends at the `|2`, not at the repeat bar.
        const blocks = await importTune(tune("|: C D |1 E F |2 G A :|"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expectLoadable(blocks);
    });

    test("a repeat bar closing the second ending does not repeat it", async () => {
        // `|: C D |1 E F :|2 G A :|` ends the volta group with a repeat bar. It
        // closes the second ending rather than repeating it, so G A plays once.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A :|"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(0);
        expectLoadable(blocks);
    });

    test("a double repeat bar closing the second ending does not repeat it", async () => {
        // `::` ends one repeat and starts the next, and here nothing follows it, so
        // it closes the second ending the same way a plain `:|` does.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A ::"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(0);
        expectLoadable(blocks);
    });

    test("a bar that ends the second ending stops a later repeat folding into it", async () => {
        // `||` ends the ending, so the closing `:|` starts a repeat of its own and
        // `B c d` plays twice, as it did before the second ending was folded.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A || B c d :|"));

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "repeat(V: 1 Line 3)"
        ]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(1);
        expectLoadable(blocks);
    });

    test("a third ending after a double repeat bar marks only the new group", async () => {
        // `::` opens the next repeat, so the `|3` belongs to the new group: the
        // repeat it closed still alternates its two endings.
        const blocks = await importTune(
            tune("|: C D |1 E F :|2 G A :: d e |1 f g |2 a b |3 c d :|")
        );

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3",
            "repeat(V: 1 Line 4)"
        ]);
        expectLoadable(blocks);
    });

    test("a repeat with endings of its own is not folded into the second ending", async () => {
        // Folding this record away would leave its endings hanging off a linked
        // block and make the playback walk cycle.
        const blocks = await importTune(
            tune("|: C D |1 E F :|2 G A || B c |1 d e :|2 f g :|")
        );

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3",
            "V: 1 Line 4",
            "V: 1 Line 3",
            "V: 1 Line 5"
        ]);
        expectLoadable(blocks);
    });

    test("an empty second ending before another repeat still ends its own repeat", async () => {
        const blocks = await importTune(tune("|: C D |1 E F :|2 |] |: G A :|"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "repeat(V: 1 Line 3)"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expectLoadable(blocks);
    });

    test("a third ending keeps the plain repeat", async () => {
        // Only two endings can be played by alternating segments; a third one
        // falls back to the plain repeat so the workspace keeps its shape.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A |3 B c :|"));
        const notes = actionNotes(blocks);

        // The first repeat plays its body twice rather than alternating segments.
        expect(playOrder(blocks)[0]).toBe("repeat(V: 1 Line 1)");
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        expect(blocks.filter(block => typeOf(block) === "repeat").length).toBe(2);
        expectLoadable(blocks);
    });

    test("a third ending does not fall back the repeat that follows it", async () => {
        // The `|3` belongs to the repeat that closes before it. The repeat after
        // it has two endings of its own, and those still alternate.
        const blocks = await importTune(
            tune("|: C D |1 E F :|2 G A |3 B c |] |: d e |1 f g :|2 a b |]")
        );
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "repeat(V: 1 Line 1)",
            "V: 1 Line 3",
            "V: 1 Line 4",
            "V: 1 Line 5",
            "V: 1 Line 6",
            "V: 1 Line 5",
            "V: 1 Line 7"
        ]);
        expect(notes.get("V: 1 Line 5")).toEqual(["D", "E"]);
        expect(notes.get("V: 1 Line 6")).toEqual(["F", "G"]);
        expect(notes.get("V: 1 Line 7")).toEqual(["A", "B"]);
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(1);
        expectLoadable(blocks);
    });

    test("a later repeat's third ending does not fall back an earlier repeat", async () => {
        // The `|3` belongs to the second volta group. The first one keeps its two
        // endings and still alternates them.
        const blocks = await importTune(
            tune("|: C D |1 E F :|2 G A |] |: d e |1 f g |2 a b |3 c d :|")
        );

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3",
            "repeat(V: 1 Line 4)"
        ]);
        expectLoadable(blocks);
    });

    test("a third ending on the next staff line still falls back its repeat", async () => {
        // `[3` arrives after the `:|` that closed the group, so the marker has to
        // reach the repeats of that group, not just the last one recorded.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A :|\n[3 B c |]"));

        expect(playOrder(blocks)[0]).toBe("repeat(V: 1 Line 1)");
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(2);
        expectLoadable(blocks);
    });

    test("a third ending before the repeat bar keeps the plain repeat", async () => {
        // `|3` sits inside the repeat, so it is seen before the `:|` that closes
        // it. It still has to mark that repeat, not the one before.
        const blocks = await importTune(tune("|: C D |1 E F |2 G A |3 B c :|"));

        expect(playOrder(blocks)[0]).toBe("repeat(V: 1 Line 1)");
        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(1);
        expectLoadable(blocks);
    });

    test("a third ending on the repeat bar keeps the plain repeats", async () => {
        // `:|3` closes the second repeat and opens the third ending, so the
        // repeat that closed with `:|2` falls back as well.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A :|3 B c |]"));

        expect(blocks.filter(block => typeOf(block) === "repeat")).toHaveLength(2);
        expectLoadable(blocks);
    });

    test("a second ending on its own line does not leak into the next repeat", async () => {
        // The `[2` starts a new line, so no segment is open when it is read. It
        // still belongs to the repeat before it, not to the one after.
        const blocks = await importTune(
            tune("|: C D |1 E F :|\n[2 G A |] |: B c |1 d e :|2 f g |]")
        );
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3",
            "V: 1 Line 4",
            "V: 1 Line 5",
            "V: 1 Line 4",
            "V: 1 Line 6"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A"]);
        expect(notes.get("V: 1 Line 4")).toEqual(["B", "C"]);
        expect(notes.get("V: 1 Line 6")).toEqual(["F", "G"]);
        expectLoadable(blocks);
    });

    test("the second pass keeps its own action label", async () => {
        // The loader renames actions by rewriting the label array a nameddo
        // points at, so a shared array would let the copy rename the original.
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A |]"));
        const labels = blocks.filter(block => typeOf(block) === "nameddo").map(block => block[1]);

        expect(new Set(labels).size).toBe(labels.length);
    });

    test("music after the second ending still plays once", async () => {
        const blocks = await importTune(tune("|: C D |1 E F :|2 G A | B c |]"));
        const notes = actionNotes(blocks);

        expect(playOrder(blocks)).toEqual([
            "V: 1 Line 1",
            "V: 1 Line 2",
            "V: 1 Line 1",
            "V: 1 Line 3"
        ]);
        expect(notes.get("V: 1 Line 1")).toEqual(["C", "D"]);
        expect(notes.get("V: 1 Line 2")).toEqual(["E", "F"]);
        // The second ending and what follows it are one segment, and they play
        // once each, in this order.
        expect(notes.get("V: 1 Line 3")).toEqual(["G", "A", "B", "C"]);
        expectLoadable(blocks);
    });
});
