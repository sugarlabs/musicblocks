// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

const fs = require("fs");
const path = require("path");
const { setupActivityAbcParser } = require("../abc-parser.js");
const ABCJS = require("../../../lib/abc.min.js");
const { GCD, toFraction } = require("../../utils/utils-logic.js");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create a minimal activity instance with a spy on loadNewBlocks. */
function makeActivity() {
    const activity = {
        blocks: {
            loadNewBlocks: jest.fn()
        }
    };
    setupActivityAbcParser(activity);
    return activity;
}

/**
 * Returns the flat block array passed to loadNewBlocks after calling parseABC.
 * Asserts that loadNewBlocks was called exactly once.
 */
async function parseAndCapture(tune) {
    const activity = makeActivity();
    await activity.parseABC(tune);
    expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
    return activity.blocks.loadNewBlocks.mock.calls[0][0];
}

/** Build a bare-minimum note element matching ABCJS output shape. */
function makeNote(name, pitch, duration = 0.25, opts = {}) {
    const pitchObj = { name, pitch };
    if (opts.accidental) {
        pitchObj.accidental = opts.accidental;
    }
    return {
        el_type: "note",
        pitches: [pitchObj],
        duration,
        startTriplet: opts.startTriplet ?? null,
        tripletMultiplier: opts.tripletMultiplier,
        endTriplet: opts.endTriplet ?? null
    };
}

/** Build a bar element. */
function makeBar(type = "bar_thin") {
    return { el_type: "bar", type };
}

/**
 * Build a minimal tune matching the shape that ABCJS.parseOnly returns.
 * `staves` is an array — one entry per staff/voice.
 */
function makeTune({
    title = "Test",
    instruction = "guitar",
    staves = [
        {
            meter: { value: [{ num: 4, den: 4 }] },
            key: { root: "C", mode: "major", accidentals: [] },
            voices: [[makeNote("C", 0)]]
        }
    ]
} = {}) {
    // Each staff appears as one entry in line.staff
    return {
        metaText: { title, instruction },
        lines: [{ staff: staves }]
    };
}

/** Return all blocks with a given block-type string (or type tuple first element). */
function blocksOfType(blocks, type) {
    return blocks.filter(b => {
        const t = Array.isArray(b[1]) ? b[1][0] : b[1];
        return t === type;
    });
}

// ---------------------------------------------------------------------------
// Use the same fraction conversion as the importer at runtime.
// ---------------------------------------------------------------------------
beforeAll(() => {
    global.GCD = GCD;
    global.toFraction = toFraction;
});

describe("ABC dynamics", () => {
    const parse = text => parseAndCapture(ABCJS.parseOnly(`X:1\nM:2/4\nL:1/4\nK:C\n${text}\n`)[0]);
    const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

    test("preserves all common dynamics before notes and rests", async () => {
        const blocks = await parse("!pp!C !p!C | !mp!z !mf![CE] | !f!C !ff!C |");
        const volumes = blocksOfType(blocks, "setsynthvolume");
        expect(volumes.map(block => blocks[block[4][2]][1][1].value)).toEqual([
            20, 35, 50, 65, 80, 100
        ]);
        expect(volumes.map(block => nameOf(blocks[blocks[block[4][3]][4][1]]))).toEqual([
            "newnote",
            "newnote",
            "newnote",
            "newnote",
            "newnote",
            "newnote"
        ]);
        blocks.forEach(block =>
            block[4].forEach(id => {
                if (id !== null) expect(blocks[id][4]).toContain(block[0]);
            })
        );
    });

    test("captures the starting volume and restores it on each repeat pass", async () => {
        const blocks = await parse("!p!C D |: C !f!D :|");
        const repeat = blocksOfType(blocks, "repeat")[0];
        const reset = blocks[repeat[4][2]];
        expect(nameOf(reset)).toBe("setsynthvolume");
        expect(nameOf(blocks[reset[4][2]])).toBe("namedbox");
        const capture = blocksOfType(blocks, "storein2").find(
            block => block[1][1].value === blocks[reset[4][2]][1][1].value
        );
        expect(nameOf(blocks[capture[4][1]])).toBe("synthvolumefactor");
        blocks.forEach(block =>
            block[4].forEach(id => {
                if (id !== null) expect(blocks[id][4]).toContain(block[0]);
            })
        );
    });

    test("links volume and tempo resets when both change inside a repeat", async () => {
        const blocks = await parse("|: C !f!D [Q:1/4=120] E F :|");
        const repeat = blocksOfType(blocks, "repeat")[0];
        const volume = blocks[repeat[4][2]];
        const tempo = blocks[blocks[volume[4][3]][4][1]];
        expect(nameOf(volume)).toBe("setsynthvolume");
        expect(nameOf(tempo)).toBe("setbpm3");
        expect(nameOf(blocks[blocks[tempo[4][3]][4][1]])).toBe("nameddo");
        blocks.forEach(block =>
            block[4].forEach(id => {
                if (id !== null) expect(blocks[id][4]).toContain(block[0]);
            })
        );
    });

    test("keeps staccato and applies a marking before its note", async () => {
        const blocks = await parse("!p!.C D |");
        const volume = blocksOfType(blocks, "setsynthvolume")[0];
        expect(nameOf(blocks[blocks[volume[4][3]][4][1]])).toBe("newstaccato");
    });

    test("does not add volume blocks for unsupported decorations", async () => {
        const blocks = await parse("!trill!C D |");
        expect(blocksOfType(blocks, "setsynthvolume")).toHaveLength(0);
    });

    test("applies a dynamic attached to a spacer without adding a timed note or rest", async () => {
        const blocks = await parse("!p!y C |");
        const [volume] = blocksOfType(blocks, "setsynthvolume");
        const [note] = blocksOfType(blocks, "newnote");
        expect(blocks[volume[4][2]][1][1].value).toBe(35);
        expect(blocks[volume[4][3]][4][1]).toBe(note[0]);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(1);
        expect(blocksOfType(blocks, "rest2")).toHaveLength(0);
    });
});

afterEach(() => {
    jest.clearAllMocks();
});

describe("Pickup", () => {
    // Every connection points back, as loadNewBlocks needs.
    const expectLinked = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        blocks.forEach(block => {
            block[4].forEach(connection => {
                if (connection !== null) expect(byId.get(connection)[4]).toContain(block[0]);
            });
        });
    };

    // The pickup block's value, as [numerator, denominator], one per pickup block. Checks
    // the links first, so every test that reads a pickup also checks them.
    const pickupsOf = blocks => {
        expectLinked(blocks);
        const byId = new Map(blocks.map(block => [block[0], block]));
        return blocksOfType(blocks, "pickup").map(pickup => {
            const divide = byId.get(pickup[4][1]);
            return [byId.get(divide[4][1])[1][1].value, byId.get(divide[4][2])[1][1].value];
        });
    };

    // The flow under the start block, by block name, up to the timbre.
    const preambleOf = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        const names = [];
        let block = byId.get(blocksOfType(blocks, "meter")[0][0]);
        while (block && names[names.length - 1] !== "settimbre") {
            const name = Array.isArray(block[1]) ? block[1][0] : block[1];
            if (name !== "vspace" && name !== "hidden") names.push(name);
            block = byId.get(block[4][block[4].length - 1]);
        }
        return names;
    };

    test("imports the short first bar that Save as ABC writes for a pickup", async () => {
        // Meter 3/4 with a quarter-note pickup, as the ABC export writes it.
        const tune = ABCJS.parseOnly("X:1\nM:C\nL:1/16\nK:C\nM:3/4\nG4 | c4 c4 d4 | e8 c4 |")[0];
        const blocks = await parseAndCapture(tune);

        expect(pickupsOf(blocks)).toEqual([[1, 4]]);
        expect(preambleOf(blocks)).toEqual(["meter", "setkey2", "pickup", "settimbre"]);
    });

    test("puts the pickup between the key and the header tempo", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:3/4\nL:1/4\nQ:1/4=90\nK:G\nD | G A B | c2 |")[0];
        const blocks = await parseAndCapture(tune);

        expect(pickupsOf(blocks)).toEqual([[1, 4]]);
        expect(preambleOf(blocks)).toEqual(["meter", "setkey2", "pickup", "setbpm3", "settimbre"]);
    });

    test.each([
        ["an opening repeat", "M:2/4\nL:1/8\nK:D\n|: A | d2 f2 | a4 :|", [1, 8]],
        ["a triplet", "M:2/4\nL:1/8\nK:C\n(3ABc | d2 e2 | f4 |", [1, 4]],
        ["a dotted note in 6/8", "M:6/8\nL:1/8\nK:C\nE3 | F3 G3 | A6 |", [3, 8]]
    ])("measures a pickup that starts with %s", async (_name, body, pickup) => {
        const blocks = await parseAndCapture(ABCJS.parseOnly(`X:1\n${body}`)[0]);
        expect(pickupsOf(blocks)).toEqual([pickup]);
    });

    test("finds the pickup when the tune goes on on the next line", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:C\nG |\nc d e f | g4 |")[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([[1, 4]]);
    });

    test("finds the pickup when its bar line is on the next line", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:C\nC\nD | E F G A | B4 |")[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([[1, 2]]);
    });

    test("counts a spacer as no time", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:3/4\nL:1/4\nK:C\ny G | C C D |")[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([[1, 4]]);
    });

    test("ends a triplet that runs on to the next line after its three notes", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:C\n(3C\nDE F | G4 |")[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([[3, 4]]);
    });

    test("counts a tuplet that comes without a ratio at its written length", async () => {
        const tune = makeTune();
        tune.lines[0].staff[0].voices = [
            [
                makeNote("C", 0, 0.25, { startTriplet: 3 }),
                makeNote("D", 1),
                makeNote("E", 2, 0.25, { endTriplet: true }),
                makeBar(),
                makeNote("F", 3, 1),
                makeBar()
            ]
        ];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([[3, 4]]);
    });

    test("does not count an inline tempo as time", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:C\nC [Q:1/4=60] D | E F G A |")[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([[1, 2]]);
    });

    test.each([
        ["a full first bar", "|: [M:2/4] C D | E F :|", []],
        ["a pickup", "[M:3/4] G | c c d | e3 |", [[1, 4]]],
        ["a full first bar on the next line", "|:\nM:2/4\nC D | E F :|", []]
    ])("measures %s against a meter set before the first note", async (_name, body, pickups) => {
        const tune = ABCJS.parseOnly(`X:1\nM:4/4\nL:1/4\nK:C\n${body}`)[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual(pickups);
    });

    test("gives every voice the pickup it starts with", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:3/4\nL:1/4\nK:C\nV:1\nG | c d e | f3 |\nV:2\nE | C D E | F3 |"
        )[0];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([
            [1, 4],
            [1, 4]
        ]);
    });

    test("measures a voice that joins on a later line", async () => {
        const staff = voices => ({
            meter: { value: [{ num: 4, den: 4 }] },
            key: { root: "C", mode: "major", accidentals: [] },
            voices
        });
        const bar = [makeNote("C", 0), makeBar(), makeNote("D", 1, 1), makeBar()];
        const tune = makeTune();
        tune.lines = [{ staff: [staff([bar])] }, { staff: [staff([bar, bar])] }];
        expect(pickupsOf(await parseAndCapture(tune))).toEqual([
            [1, 4],
            [1, 4]
        ]);
    });

    test.each([
        ["a full first bar", "M:3/4\nL:1/4\nK:C\nC D E | F G A |"],
        ["no bar line", "M:4/4\nL:1/4\nK:C\nC D E F G"],
        ["a single note", "M:4/4\nL:1/4\nK:C\nC"],
        ["one short bar and nothing after it", "M:6/8\nL:1/8\nK:C\nCDE|"],
        ["a spacer before a full first bar", "M:2/4\nL:1/4\nK:C\ny C D | E F |"]
    ])("adds no pickup for %s", async (_name, body) => {
        const blocks = await parseAndCapture(ABCJS.parseOnly(`X:1\n${body}`)[0]);
        expect(blocksOfType(blocks, "pickup")).toHaveLength(0);
        expectLinked(blocks);
    });
});

// ---------------------------------------------------------------------------
// Test 1 — Simple melody (single voice, G major, 4/4)
// ---------------------------------------------------------------------------
describe("Header tempo", () => {
    test("does not change the parsed ABC data when sharing tempos across voices", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D E F|\n" +
                "[V:2] G A B c|"
        )[0];
        const original = JSON.stringify(tune);
        const first = await parseAndCapture(tune);
        const second = await parseAndCapture(tune);
        expect(JSON.stringify(tune)).toBe(original);
        expect(second).toEqual(first);
    });

    test("applies an inline tempo in one voice to the other voice", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C D [Q:1/4=60] E F|\n" +
                "[V:2] G A B c|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos.map(block => byId.get(block[4][1])[1][1].value)).toEqual([120, 60, 120, 60]);
        const notes = blocksOfType(blocks, "newnote");
        [tempos[1], tempos[3]].forEach((tempo, voice) => {
            expect(byId.get(notes[voice * 4 + 1][4][3])[4][1]).toBe(tempo[0]);
            expect(byId.get(tempo[4][3])[4][1]).toBe(notes[voice * 4 + 2][0]);
        });
    });

    test("keeps conflicting explicit tempo markings in their own voices", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D |\n" +
                "[V:2] G [Q:1/8=90] A |"
        )[0];
        const blocks = await parseAndCapture(tune);
        const tempos = blocksOfType(blocks, "setbpm3").map(block => {
            const beat = blocks[block[4][2]];
            return [blocks[block[4][1]][1][1].value, blocks[beat[4][2]][1][1].value];
        });
        expect(tempos).toEqual([
            [120, 4],
            [60, 4],
            [120, 4],
            [90, 8]
        ]);
    });

    test("keeps a valid tempo marking after the final note", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\nC [Q:1/4=60]|")[0];
        const blocks = await parseAndCapture(tune);
        expect(blocksOfType(blocks, "setbpm3")).toHaveLength(1);
    });

    test("aligns a shared tempo change when voices have different note lengths", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C D [Q:1/4=60] E F|\n" +
                "[V:2] G2 A2|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos.map(block => byId.get(block[4][1])[1][1].value)).toEqual([120, 60, 120, 60]);
        const notes = blocksOfType(blocks, "newnote");
        expect(byId.get(notes[4][4][3])[4][1]).toBe(tempos[3][0]);
        expect(byId.get(tempos[3][4][3])[4][1]).toBe(notes[5][0]);
    });

    test("propagates a shared tempo change within repeats in both voices", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] |: C [Q:1/4=60] D :|\n" +
                "[V:2] |: G A :|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos.filter(block => byId.get(block[4][1])[1][1].value === 60)).toHaveLength(2);
        const repeats = blocksOfType(blocks, "repeat");
        expect(repeats).toHaveLength(2);
        repeats.forEach(repeat => {
            const reset = byId.get(repeat[4][2]);
            expect(reset[1]).toBe("setbpm3");
            expect(byId.get(reset[4][1])[1][1].value).toBe(120);
        });
    });

    test("preserves a sustained note across a tempo change in another voice", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D E F|\n" +
                "[V:2] G2 A2|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const ties = blocksOfType(blocks, "tie");
        expect(ties).toHaveLength(1);
        const first = byId.get(ties[0][4][1]);
        expect(first[1][0]).toBe("newnote");
        const tempo = byId.get(byId.get(first[4][3])[4][1]);
        expect(tempo[1]).toBe("setbpm3");
        expect(byId.get(tempo[4][1])[1][1].value).toBe(60);
        const second = byId.get(byId.get(tempo[4][3])[4][1]);
        expect(second[1][0]).toBe("newnote");
        for (const note of [first, second]) {
            const value = byId.get(note[4][1]);
            expect(byId.get(value[4][1])[1][1].value).toBe(1);
            expect(byId.get(value[4][2])[1][1].value).toBe(4);
        }
        for (const block of blocks) {
            for (const connection of block[4]) {
                if (connection !== null) expect(byId.get(connection)[4]).toContain(block[0]);
            }
        }
    });

    test("applies a tempo change during a rest in another voice", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D E F|\n" +
                "[V:2] z2 A2|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const rests = blocksOfType(blocks, "rest2");
        expect(rests).toHaveLength(2);
        const firstNote = byId.get(byId.get(rests[0][4][0])[4][0]);
        const tempo = byId.get(byId.get(firstNote[4][3])[4][1]);
        expect(tempo[1]).toBe("setbpm3");
        expect(byId.get(tempo[4][1])[1][1].value).toBe(60);
        const secondNote = byId.get(byId.get(tempo[4][3])[4][1]);
        expect(byId.get(byId.get(secondNote[4][2])[4][1])[1]).toBe("rest2");
    });

    test("places a shared tempo change inside a tuplet note at its sounding time", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C/2 [Q:1/4=60] D E F|\n" +
                "[V:2] (3GAB|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tie = blocksOfType(blocks, "tie")[0];
        expect(tie).toBeDefined();
        const first = byId.get(tie[4][1]);
        const tempo = byId.get(byId.get(first[4][3])[4][1]);
        expect(tempo[1]).toBe("setbpm3");
        expect(byId.get(tempo[4][1])[1][1].value).toBe(60);
        const second = byId.get(byId.get(tempo[4][3])[4][1]);
        const duration = note => {
            const divide = byId.get(note[4][1]);
            return byId.get(divide[4][1])[1][1].value / byId.get(divide[4][2])[1][1].value;
        };
        expect(duration(first)).toBeCloseTo(1 / 8);
        expect(duration(second)).toBeCloseTo(1 / 24);
    });

    test("keeps multiple tempo changes inside one sustained note", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D [Q:1/4=90] E F|\n" +
                "[V:2] G4|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tie = blocksOfType(blocks, "tie")[0];
        expect(tie).toBeDefined();
        const seen = new Set();
        const tempos = [];
        const notes = [];
        let id = tie[4][1];
        while (id !== null && !seen.has(id)) {
            seen.add(id);
            const block = byId.get(id);
            if (block[1] === "setbpm3") tempos.push(byId.get(block[4][1])[1][1].value);
            if (Array.isArray(block[1]) && block[1][0] === "newnote") notes.push(block);
            id = block[4][block[4].length - 1];
        }
        expect(tempos).toEqual([60, 90]);
        expect(notes).toHaveLength(3);
        expect(notes.map(note => note[1][1].abcTempoContinuation === true)).toEqual([
            false,
            true,
            false
        ]);
    });

    test("keeps staccato around a sustained note split by another voice's tempo change", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D E F|\n" +
                "[V:2] .G4|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const staccato = blocksOfType(blocks, "newstaccato")[0];
        expect(staccato).toBeDefined();
        const body = byId.get(staccato[4][2]);
        expect(byId.get(body[4][1])[1]).toBe("tie");
    });

    test("places multiple tempo changes within a rest at their written positions", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D [Q:1/4=90] E F|\n" +
                "[V:2] z4 A|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const rests = blocksOfType(blocks, "rest2");
        expect(rests).toHaveLength(3);
        const notes = rests.map(rest => byId.get(byId.get(rest[4][0])[4][0]));
        const tempoAfter = note => byId.get(byId.get(note[4][3])[4][1]);
        expect(
            [tempoAfter(notes[0]), tempoAfter(notes[1])].map(
                tempo => byId.get(tempo[4][1])[1][1].value
            )
        ).toEqual([60, 90]);
        const durations = notes.map(note => {
            const divide = byId.get(note[4][1]);
            return byId.get(divide[4][1])[1][1].value / byId.get(divide[4][2])[1][1].value;
        });
        expect(durations).toEqual([1 / 4, 1 / 4, 1 / 2]);
    });

    test("imports a body tempo field at the start of a new line", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nQ:1/4=120\nK:C\nC D |\nQ:1/4=60\nE F |\n")[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos.map(block => byId.get(block[4][1])[1][1].value)).toEqual([120, 60]);
        const notes = blocksOfType(blocks, "newnote");
        expect(byId.get(tempos[1][4][3])[4][1]).toBe(notes[2][0]);
    });

    test("imports inline tempo changes repeated in both voices", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C D [Q:1/4=60] E F|\n" +
                "[V:2] G A [Q:1/4=60] B c|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos.map(block => byId.get(block[4][1])[1][1].value)).toEqual([120, 60, 120, 60]);
        const notes = blocksOfType(blocks, "newnote");
        [tempos[1], tempos[3]].forEach((tempo, voice) => {
            const previous = byId.get(notes[voice * 4 + 1][4][3]);
            const next = byId.get(tempo[4][3]);
            expect(previous[4][1]).toBe(tempo[0]);
            expect(next[4][1]).toBe(notes[voice * 4 + 2][0]);
        });
    });

    test("imports an inline tempo change between its surrounding notes", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC D [Q:1/4=60] E F|")[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos.map(block => byId.get(block[4][1])[1][1].value)).toEqual([120, 60]);
        const notes = blocksOfType(blocks, "newnote");
        const precedingHidden = byId.get(notes[1][4][3]);
        const followingHidden = byId.get(tempos[1][4][3]);
        expect(precedingHidden[4][1]).toBe(tempos[1][0]);
        expect(followingHidden[4][1]).toBe(notes[2][0]);
    });

    test("preserves a changed tempo's beat unit inside a repeat", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:C\n|: C [Q:3/8=80] D :|")[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempo = blocksOfType(blocks, "setbpm3")[0];
        const beat = byId.get(tempo[4][2]);
        expect(byId.get(tempo[4][1])[1][1].value).toBe(80);
        expect(byId.get(beat[4][1])[1][1].value).toBe(3);
        expect(byId.get(beat[4][2])[1][1].value).toBe(8);
        expect(blocksOfType(blocks, "repeat")).toHaveLength(1);
    });

    test("restores the repeat's starting tempo before each iteration", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n|: C [Q:1/4=60] D :|")[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const repeat = blocksOfType(blocks, "repeat")[0];
        const reset = byId.get(repeat[4][2]);
        expect(reset[1]).toBe("setbpm3");
        expect(byId.get(reset[4][1])[1][1].value).toBe(120);
        const hidden = byId.get(reset[4][3]);
        expect(byId.get(hidden[4][1])[1][0]).toBe("nameddo");
        expect(byId.get(hidden[4][1])[4][0]).toBe(hidden[0]);
    });

    test("captures the runtime tempo for a repeat without a header tempo", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n|: C [Q:1/4=60] D :|")[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const repeat = blocksOfType(blocks, "repeat")[0];
        const capture = byId.get(repeat[4][0]);
        const reset = byId.get(repeat[4][2]);
        const savedBpm = byId.get(reset[4][1]);

        expect(capture[1][0]).toBe("storein2");
        expect(byId.get(capture[4][1])[1]).toBe("bpmfactor");
        expect(reset[1]).toBe("setbpm3");
        expect(savedBpm[1]).toEqual(["namedbox", { value: capture[1][1].value }]);
        expect(byId.get(reset[4][2])[1]).toBe("divide");
    });

    test("uses different tempo boxes for separate imports", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n|: C [Q:1/4=60] D :|")[0];
        const first = await parseAndCapture(tune);
        const second = await parseAndCapture(tune);
        const name = blocks => blocksOfType(blocks, "storein2")[0][1][1].value;
        expect(name(first)).not.toBe(name(second));
    });

    test("uses the tempo in effect at the start of each successive repeat", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nQ:1/4=120\nK:C\n" + "|: C [Q:1/4=80] D :| |: E [Q:1/4=60] F :|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const repeats = blocksOfType(blocks, "repeat");
        expect(repeats).toHaveLength(2);
        const resetValues = repeats.map(repeat => {
            const reset = byId.get(repeat[4][2]);
            expect(reset[1]).toBe("setbpm3");
            return byId.get(reset[4][1])[1][1].value;
        });
        expect(resetValues).toEqual([120, 80]);
    });

    test("does not add a tempo reset to a repeat without a tempo change", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nQ:1/4=120\nK:C\n|: C D :|")[0];
        const blocks = await parseAndCapture(tune);
        const repeat = blocksOfType(blocks, "repeat")[0];
        const first = blocks.find(block => block[0] === repeat[4][2]);
        expect(first[1][0]).toBe("nameddo");
        expect(blocksOfType(blocks, "setbpm3")).toHaveLength(1);
    });

    test.each([
        ["1/4=120", 120, 1 / 4],
        ["3/8=60", 60, 3 / 8],
        ["1/4 1/8=60", 60, 3 / 8],
        ["120", 120, 1 / 8],
        ['"Allegro" 1/4=120', 120, 1 / 4]
    ])("imports Q:%s with its own beat unit", async (header, bpm, beatValue) => {
        const tune = ABCJS.parseOnly(`X:1\nM:6/8\nL:1/8\nQ:${header}\nK:C\nCDE|`)[0];
        const blocks = await parseAndCapture(tune);
        const tempos = blocksOfType(blocks, "setbpm3");
        expect(tempos).toHaveLength(1);

        const byId = new Map(blocks.map(block => [block[0], block]));
        const tempo = tempos[0];
        const beat = byId.get(tempo[4][2]);
        expect(byId.get(tempo[4][1])[1][1].value).toBe(bpm);
        expect(byId.get(beat[4][1])[1][1].value / byId.get(beat[4][2])[1][1].value).toBe(beatValue);

        const key = blocksOfType(blocks, "setkey2")[0];
        const spacer = byId.get(tempo[4][3]);
        const timbre = blocksOfType(blocks, "settimbre")[0];
        expect(key[4][3]).toBe(tempo[0]);
        expect(tempo[4][0]).toBe(key[0]);
        expect(spacer[4]).toEqual([tempo[0], timbre[0]]);
        expect(timbre[4][0]).toBe(spacer[0]);
        expect(byId.get(timbre[4][2])[1][0]).toBe("nameddo");
        expect(new Set(blocks.map(block => block[0])).size).toBe(blocks.length);
    });

    test.each(["", 'Q:"Allegro"\n'])("does not invent a numeric tempo from %j", async header => {
        const tune = ABCJS.parseOnly(`X:1\nM:4/4\nL:1/4\n${header}K:C\nCDE|`)[0];
        expect(blocksOfType(await parseAndCapture(tune), "setbpm3")).toHaveLength(0);
    });

    test("sets the header tempo for every staff", async () => {
        const staff = {
            meter: { value: [{ num: 4, den: 4 }] },
            key: { root: "C", mode: "major", accidentals: [] },
            voices: [[makeNote("C", 0)]]
        };
        const tune = makeTune({ staves: [staff, staff] });
        tune.metaText.tempo = { bpm: 120, duration: [0.25] };
        const blocks = await parseAndCapture(tune);
        expect(blocksOfType(blocks, "setbpm3")).toHaveLength(2);
        expect(new Set(blocks.map(block => block[0])).size).toBe(blocks.length);
    });

    test.each([
        { bpm: 0, duration: [0.25] },
        { bpm: Infinity, duration: [0.25] },
        { bpm: 120, duration: [] },
        { bpm: 120, duration: [NaN] }
    ])("ignores an invalid tempo %j", async tempo => {
        const tune = makeTune();
        tune.metaText.tempo = tempo;
        expect(blocksOfType(await parseAndCapture(tune), "setbpm3")).toHaveLength(0);
    });
});

describe("Test 1: Simple melody", () => {
    const tune = makeTune({
        title: "Twinkle",
        staves: [
            {
                meter: { value: [{ num: 4, den: 4 }] },
                key: { root: "G", mode: "major", accidentals: [] },
                voices: [[makeNote("D", 2), makeNote("D", 2), makeNote("G", 4), makeNote("G", 4)]]
            }
        ]
    });

    test("loadNewBlocks is called", async () => {
        const activity = makeActivity();
        await activity.parseABC(tune);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
    });

    test("result contains exactly one start block", async () => {
        const blocks = await parseAndCapture(tune);
        const starts = blocksOfType(blocks, "start");
        expect(starts).toHaveLength(1);
    });

    test("start block has correct meter (4/4) embedded in startBlock", async () => {
        const blocks = await parseAndCapture(tune);
        // The meter numerator block has value 4
        const meterNumBlocks = blocks.filter(
            b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1]?.value === 4
        );
        expect(meterNumBlocks.length).toBeGreaterThanOrEqual(1);
    });

    test("result contains newnote blocks for each note", async () => {
        const blocks = await parseAndCapture(tune);
        const newnotes = blocksOfType(blocks, "newnote");
        expect(newnotes).toHaveLength(4);
    });

    test("result contains pitch blocks for each note", async () => {
        const blocks = await parseAndCapture(tune);
        const pitchBlocks = blocksOfType(blocks, "pitch");
        expect(pitchBlocks).toHaveLength(4);
    });

    test("setkey2 block references G major", async () => {
        const blocks = await parseAndCapture(tune);
        const setKey = blocks.find(b => b[1] === "setkey2");
        expect(setKey).toBeDefined();
        const keyRootBlock = blocks.find(b => b[0] === setKey[4][1]);
        expect(keyRootBlock[1]).toEqual(["notename", { value: "G" }]);
    });

    test("parseABC returns null", async () => {
        const activity = makeActivity();
        const result = await activity.parseABC(tune);
        expect(result).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// Tune title - keep the case the ABC file uses
// ---------------------------------------------------------------------------
describe("Tune title", () => {
    const titleOf = blocks => {
        const titlePrint = blocksOfType(blocks, "print")[0];
        return blocks.find(block => block[0] === titlePrint[4][1])[1][1].value;
    };

    test("keeps the capitalization from the ABC header", async () => {
        const tune = ABCJS.parseOnly("X:1\nT:Moonlight Sonata\nM:4/4\nL:1/4\nK:C\nCDEF|\n")[0];
        expect(titleOf(await parseAndCapture(tune))).toBe("Moonlight Sonata");
    });

    test("preserves an empty T: line rather than the default title", async () => {
        const tune = ABCJS.parseOnly("X:1\nT:\nM:4/4\nL:1/4\nK:C\nCDEF|\n")[0];
        expect(titleOf(await parseAndCapture(tune))).toBe("");
    });

    test("falls back to the default title when the tune has none", async () => {
        const tune = makeTune();
        delete tune.metaText.title;
        expect(titleOf(await parseAndCapture(tune))).toBe("title");
    });
});

// ---------------------------------------------------------------------------
// Test 2 — Multiple voices (two staves → two Start stacks)
// ---------------------------------------------------------------------------
describe("Test 2: Multiple voices", () => {
    const tune = makeTune({
        title: "Two Voices",
        staves: [
            {
                meter: { value: [{ num: 4, den: 4 }] },
                key: { root: "C", mode: "major", accidentals: [] },
                voices: [[makeNote("C", 0), makeNote("E", 2), makeNote("G", 4)]]
            },
            {
                meter: { value: [{ num: 4, den: 4 }] },
                key: { root: "C", mode: "major", accidentals: [] },
                voices: [[makeNote("G", 4, 0.5), makeNote("C", 0, 0.5)]]
            }
        ]
    });

    test("loadNewBlocks is called once with all blocks combined", async () => {
        const activity = makeActivity();
        await activity.parseABC(tune);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
    });

    test("result contains exactly two start blocks", async () => {
        const blocks = await parseAndCapture(tune);
        const starts = blocksOfType(blocks, "start");
        expect(starts).toHaveLength(2);
    });

    test("voice label blocks are present for each voice", async () => {
        const blocks = await parseAndCapture(tune);
        const voice1Label = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "text" && b[1][1]?.value === "Voice 1 "
        );
        const voice2Label = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "text" && b[1][1]?.value === "Voice 2 "
        );
        expect(voice1Label).toBeDefined();
        expect(voice2Label).toBeDefined();
    });

    test("newnote blocks span both voices", async () => {
        const blocks = await parseAndCapture(tune);
        // Voice 1: 3 notes, Voice 2: 2 notes
        const newnotes = blocksOfType(blocks, "newnote");
        expect(newnotes).toHaveLength(5);
    });
});

describe("ABC voices sharing one staff", () => {
    const staff = voices => ({
        meter: { value: [{ num: 4, den: 4 }] },
        key: { root: "C", mode: "major", accidentals: [] },
        voices
    });

    test("imports simultaneous voices as separate Start stacks", async () => {
        const abcjs = require("abcjs");
        const tune = abcjs.parseOnly(
            "X:1\nT:Two voices\nM:4/4\nL:1/4\n%%score (1 2)\nV:1\nV:2\nK:C\n[V:1] C4|\n[V:2] E4|"
        )[0];
        expect(tune.lines[0].staff[0].voices).toHaveLength(2);

        const blocks = await parseAndCapture(tune);
        expect(blocksOfType(blocks, "start")).toHaveLength(2);

        const calls = blocksOfType(blocks, "nameddo");
        expect(calls.map(block => block[1][1].value)).toEqual(["V: 1 Line 1", "V: 2 Line 1"]);
        expect(calls.every(block => block[4][1] === null)).toBe(true);
    });

    test("keeps each voice's segments together across staff lines", async () => {
        const tune = {
            metaText: { title: "Two voices", instruction: "guitar" },
            lines: [
                { staff: [staff([[makeNote("C", 0)], [makeNote("E", 2)]])] },
                { staff: [staff([[makeNote("D", 1)], [makeNote("F", 3)]])] }
            ]
        };

        const blocks = await parseAndCapture(tune);
        expect(blocksOfType(blocks, "start")).toHaveLength(2);

        const byId = new Map(blocks.map(block => [block[0], block]));
        const firstCalls = blocksOfType(blocks, "nameddo").filter(block => {
            const previous = byId.get(block[4][0]);
            return previous && previous[1] === "settimbre";
        });
        expect(firstCalls.map(block => block[1][1].value)).toEqual(["V: 1 Line 1", "V: 2 Line 1"]);
        expect(firstCalls.map(block => byId.get(block[4][1])[1][1].value)).toEqual([
            "V: 1 Line 2",
            "V: 2 Line 2"
        ]);
    });
});

describe("Block positions for loadNewBlocks", () => {
    // loadNewBlocks reads each connection as a position in the array, so every block has to
    // sit at the position of its own id, and every connection has to point back.
    const expectLoadable = blocks => {
        blocks.forEach((block, position) => {
            expect(block[0]).toBe(position);
            block[4].forEach(connection => {
                if (connection !== null) {
                    expect(blocks[connection][4]).toContain(position);
                }
            });
        });
    };

    test("quarter-tone pitches retain valid connections", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n[^/C E _/G] ^/D D | D|")[0];
        expectLoadable(await parseAndCapture(tune));
    });

    test("tempo changes and repeat resets in two voices", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] |: C [Q:1/4=60] D :|\n" +
                "[V:2] |: G [Q:1/4=60] A :|\n"
        )[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const repeats = blocksOfType(blocks, "repeat");
        expect(repeats).toHaveLength(2);
        repeats.forEach(repeat => {
            const reset = byId.get(repeat[4][2]);
            expect(reset[1]).toBe("setbpm3");
            expect(byId.get(reset[4][1])[1][1].value).toBe(120);
        });
    });

    test("a repeat in a voice before the last one", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\nV:1\n|:CDEF:|\nV:2\n|:C,D,E,F,:|\n")[0];
        expectLoadable(await parseAndCapture(tune));
    });

    test("two voices sharing a staff over two lines", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\n%%score (1 2)\nK:C\nV:1\nCDEF|\nV:2\nC,D,E,F,|\nV:1\nGABc|]\nV:2\nG,A,B,C|]\n"
        )[0];
        expectLoadable(await parseAndCapture(tune));
    });
});

// ---------------------------------------------------------------------------
// Test 3 — Repeat bars
// ---------------------------------------------------------------------------
describe("Test 3: Repeat bars", () => {
    const tune = makeTune({
        title: "With Repeat",
        staves: [
            {
                meter: { value: [{ num: 4, den: 4 }] },
                key: { root: "C", mode: "major", accidentals: [] },
                voices: [
                    [
                        makeBar("bar_left_repeat"),
                        makeNote("C", 0),
                        makeNote("D", 1),
                        makeNote("E", 2),
                        makeNote("F", 3),
                        makeBar("bar_right_repeat")
                    ]
                ]
            }
        ]
    });

    test("result contains a repeat block", async () => {
        const blocks = await parseAndCapture(tune);
        const repeats = blocksOfType(blocks, "repeat");
        expect(repeats.length).toBeGreaterThanOrEqual(1);
    });

    test("repeat block has value 2 (repeat twice)", async () => {
        const blocks = await parseAndCapture(tune);
        // The number block adjacent to repeat has value 2
        const repeatCount = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1]?.value === 2
        );
        expect(repeatCount).toBeDefined();
    });

    test("a repeat in one voice does not wrap the other voice", async () => {
        const twoVoiceTune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [
                            makeBar("bar_left_repeat"),
                            makeNote("C", 0),
                            makeBar("bar_right_repeat"),
                            makeNote("D", 1)
                        ],
                        [makeNote("E", 2), makeNote("F", 3)]
                    ]
                }
            ]
        });

        const blocks = await parseAndCapture(twoVoiceTune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const repeats = blocksOfType(blocks, "repeat");
        expect(repeats).toHaveLength(1);
        expect(byId.get(repeats[0][4][2])[1][1].value).toBe("V: 1 Line 1");
        expect(blocksOfType(blocks, "start")).toHaveLength(2);
        expect(
            blocks.find(
                block =>
                    Array.isArray(block[1]) &&
                    block[1][0] === "nameddo" &&
                    block[1][1].value === "V: 2 Line 1"
            )
        ).toBeDefined();
    });
});

// ---------------------------------------------------------------------------
// Test 4 — Triplets
// ---------------------------------------------------------------------------
describe("Test 4: Triplets", () => {
    test("imports the downloadable quarter-note triplet example", async () => {
        const abc = fs.readFileSync(
            path.join(__dirname, "fixtures", "quarter-note-triplets.abc"),
            "utf8"
        );
        const tune = ABCJS.parseOnly(abc)[0];
        expect(tune.warnings).toBeUndefined();
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const durations = blocksOfType(blocks, "newnote").map(note => {
            const divide = byId.get(note[4][1]);
            return byId.get(divide[4][1])[1][1].value / byId.get(divide[4][2])[1][1].value;
        });
        expect(durations).toEqual([
            1 / 6,
            1 / 6,
            1 / 6,
            1 / 4,
            1 / 4,
            1 / 6,
            1 / 6,
            1 / 6,
            1 / 4,
            1 / 4
        ]);
    });

    test.each([
        ["quarter-note triplets", "4/4", "1/4", "(3CDE F|", [1 / 6, 1 / 6, 1 / 6, 1 / 4]],
        ["sixteenth-note triplets", "4/4", "1/16", "(3CDE F|", [1 / 24, 1 / 24, 1 / 24, 1 / 16]],
        ["triplets in cut time", "2/2", "1/8", "(3CDE F|", [1 / 12, 1 / 12, 1 / 12, 1 / 8]],
        ["duplets in compound time", "6/8", "1/8", "(2CD E|", [3 / 16, 3 / 16, 1 / 8]],
        [
            "an explicit tuplet ratio",
            "4/4",
            "1/8",
            "(5:4:5CDEFG A|",
            [0.1, 0.1, 0.1, 0.1, 0.1, 1 / 8]
        ],
        ["a rest in a tuplet", "4/4", "1/4", "(3CzE F|", [1 / 6, 1 / 6, 1 / 6, 1 / 4]],
        ["a spacer within a tuplet", "4/4", "1/4", "(3CyDE F|", [1 / 6, 1 / 6, 1 / 6, 1 / 4]],
        [
            "a spacer across tuplet staff lines",
            "4/4",
            "1/4",
            "(3C\nyDE F|",
            [1 / 6, 1 / 6, 1 / 6, 1 / 4]
        ],
        ["a spacer that starts a tuplet", "4/4", "1/4", "(3yCDE F|", [1 / 6, 1 / 6, 1 / 6, 1 / 4]],
        [
            "unequal note lengths in a tuplet",
            "4/4",
            "1/8",
            "(3C>D E F|",
            [1 / 8, 1 / 24, 1 / 12, 1 / 8]
        ],
        [
            "a tuplet spanning staff lines",
            "4/4",
            "1/8",
            "(3C\nDE F|",
            [1 / 12, 1 / 12, 1 / 12, 1 / 8]
        ]
    ])("preserves %s from parsed ABC", async (_name, meter, unit, music, expected) => {
        const tune = ABCJS.parseOnly(`X:1\nM:${meter}\nL:${unit}\nK:C\n${music}`)[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const durations = blocksOfType(blocks, "newnote").map(note => {
            const divide = byId.get(note[4][1]);
            return byId.get(divide[4][1])[1][1].value / byId.get(divide[4][2])[1][1].value;
        });
        expect(durations).toEqual(expected);
    });

    const tune = makeTune({
        title: "Triplet Test",
        staves: [
            {
                meter: { value: [{ num: 4, den: 4 }] },
                key: { root: "C", mode: "major", accidentals: [] },
                voices: [
                    [
                        makeNote("C", 0, 0.125, { startTriplet: 3, tripletMultiplier: 2 / 3 }),
                        makeNote("D", 1, 0.125),
                        makeNote("E", 2, 0.125, { endTriplet: 3 }),
                        makeNote("F", 3, 0.25)
                    ]
                ]
            }
        ]
    });

    test("result contains newnote blocks", async () => {
        const blocks = await parseAndCapture(tune);
        const newnotes = blocksOfType(blocks, "newnote");
        expect(newnotes).toHaveLength(4);
    });

    test("triplet notes have modified denominator (meterDen * triplet = 4*3=12)", async () => {
        const blocks = await parseAndCapture(tune);
        // Triplet notes: denominator should be meterDen(4) * triplet(3) = 12
        const denomWith12 = blocks.filter(
            b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1]?.value === 12
        );
        // 3 triplet notes each producing a denominator block of 12
        expect(denomWith12).toHaveLength(3);
    });

    test("non-triplet note has standard denominator (4)", async () => {
        const blocks = await parseAndCapture(tune);
        // The last note (F, duration 0.25) should use standard 1/4
        const denomWith4 = blocks.filter(
            b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1]?.value === 4
        );
        expect(denomWith4.length).toBeGreaterThanOrEqual(1);
    });

    test("tripletFinder does not bleed across voice boundaries", async () => {
        // Voice 1: triplet C D E then normal F.
        // Voice 2: plain quarter notes only — must NOT inherit the triplet state
        // from voice 1 and must produce standard denominator (4), not 12.
        const twoVoiceTune = makeTune({
            title: "Triplet Bleed Test",
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [
                            makeNote("C", 0, 0.125, { startTriplet: 3, tripletMultiplier: 2 / 3 }),
                            makeNote("D", 1, 0.125),
                            makeNote("E", 2, 0.125, { endTriplet: 3 })
                        ],
                        [makeNote("G", 4, 0.25), makeNote("A", 5, 0.25)]
                    ]
                }
            ]
        });

        const blocks = await parseAndCapture(twoVoiceTune);

        // Voice 1 produces 3 triplet newnote blocks (denominator 12)
        const denomWith12 = blocks.filter(
            b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1]?.value === 12
        );
        expect(denomWith12).toHaveLength(3);

        // Voice 2 produces 2 plain newnote blocks — denominator must be 4, not 12
        // There should be exactly 2 divide blocks whose denominator child is 4
        // (one per plain note in voice 2). The meter block also contributes a 4,
        // so we check that there are at least 2 occurrences beyond the meter block.
        const denomWith4 = blocks.filter(
            b => Array.isArray(b[1]) && b[1][0] === "number" && b[1][1]?.value === 4
        );
        // meter num (4) + 2 plain note denominators = at least 3
        expect(denomWith4.length).toBeGreaterThanOrEqual(3);
    });

    test("tripletFinder does not bleed across voice boundaries while a triplet is still open", async () => {
        // Voice 1: only C D of a three-note triplet, leaving one note outstanding.
        // Voice 2: plain quarter notes only — must NOT inherit the triplet state
        // and must produce standard denominator (4). Voice 1 resumes on the next line.
        const twoVoiceTune = makeTune({
            title: "Unclosed Triplet Bleed Test",
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [
                            makeNote("C", 0, 0.125, { startTriplet: 3, tripletMultiplier: 2 / 3 }),
                            makeNote("D", 1, 0.125)
                        ],
                        [makeNote("G", 4, 0.25), makeNote("A", 5, 0.25)]
                    ]
                }
            ]
        });
        twoVoiceTune.lines.push({
            staff: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [makeNote("E", 2, 0.125, { endTriplet: 3 }), makeNote("F", 3, 0.25)],
                        [makeNote("B", 6, 0.25)]
                    ]
                }
            ]
        });

        const blocks = await parseAndCapture(twoVoiceTune);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(7);

        // Follow each note's duration and pitch connections, excluding meter and pitch numbers.
        const byId = new Map(blocks.map(block => [block[0], block]));
        const durations = Object.fromEntries(
            blocksOfType(blocks, "newnote").map(note => {
                const divide = byId.get(note[4][1]);
                const pitch = byId.get(byId.get(note[4][2])[4][1]);
                return [
                    byId.get(pitch[4][1])[1][1].value,
                    byId.get(divide[4][1])[1][1].value / byId.get(divide[4][2])[1][1].value
                ];
            })
        );
        // Only voice 1's C D E are triplet notes; voice 2's G A B stay quarter notes.
        expect(durations).toEqual({
            C: 1 / 12,
            D: 1 / 12,
            E: 1 / 12,
            F: 1 / 4,
            G: 1 / 4,
            A: 1 / 4,
            B: 1 / 4
        });
    });
});

// ---------------------------------------------------------------------------
// Test 5 — Inline accidentals on individual notes
// ---------------------------------------------------------------------------
describe("Test 5: Inline accidentals", () => {
    test.each([
        ["^/C,", "C(+50¢)", 3],
        ["^/c", "C(+50¢)", 5],
        ["_/d'", "D(-50¢)", 6]
    ])("preserves the octave of %s", async (note, expected, octave) => {
        const tune = ABCJS.parseOnly(`X:1\nL:1/4\nK:C\n${note}|`)[0];
        const blocks = await parseAndCapture(tune);
        const pitch = blocks.find(block => block[1] === "custompitch");
        const byId = new Map(blocks.map(block => [block[0], block]));
        expect(byId.get(pitch[4][1])[1][1].value).toBe(expected);
        expect(byId.get(pitch[4][2])[1][1].value).toBe(octave);
    });

    test.each([
        ["^/C", "C(+50¢)"],
        ["_/D", "D(-50¢)"]
    ])(
        "imports %s as a custom pitch and carries it only through the bar",
        async (note, expected) => {
            const letter = note.slice(-1);
            const tune = ABCJS.parseOnly(`X:1\nL:1/4\nK:C\n${note} ${letter} | ${letter}|`)[0];
            const blocks = await parseAndCapture(tune);
            const byId = new Map(blocks.map(block => [block[0], block]));
            const notes = blocksOfType(blocks, "newnote");
            expect(notes.map(block => block[1][1].collapsed)).toEqual([false, false, true]);
            const pitches = blocks.filter(block => ["pitch", "custompitch"].includes(block[1]));
            expect(pitches.map(block => block[1])).toEqual(["custompitch", "custompitch", "pitch"]);
            expect(pitches.map(block => byId.get(block[4][1])[1][1].value)).toEqual([
                expected,
                expected,
                letter
            ]);
        }
    );

    test("keeps quarter-tone and ordinary pitches together in a chord", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n[^/C E _/G]|")[0];
        const blocks = await parseAndCapture(tune);
        const byId = new Map(blocks.map(block => [block[0], block]));
        const pitches = blocks.filter(block => ["pitch", "custompitch"].includes(block[1]));
        expect(pitches.map(block => byId.get(block[4][1])[1][1].value)).toEqual([
            "C(+50¢)",
            "E",
            "G(-50¢)"
        ]);
        expect(pitches[0][4][3]).toBe(pitches[1][0]);
        expect(pitches[1][4][3]).toBe(pitches[2][0]);
    });

    test("a quarter-tone accidental overrides a key-signature accidental", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:G\n_/F|")[0];
        const blocks = await parseAndCapture(tune);
        const pitch = blocks.find(block => block[1] === "custompitch");
        expect(blocks.find(block => block[0] === pitch[4][1])[1][1].value).toBe("F(-50¢)");
    });
    test("sharp accidental (^C) produces C♯ notename", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "", accidentals: [] },
                    voices: [[makeNote("^C", 0, 0.25, { accidental: "sharp" })]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const cSharp = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "C♯"
        );
        expect(cSharp).toBeDefined();
    });

    test("flat accidental (_E) produces E♭ notename", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "", accidentals: [] },
                    voices: [[makeNote("_E", 2, 0.25, { accidental: "flat" })]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const eFlat = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "E♭"
        );
        expect(eFlat).toBeDefined();
    });

    test("natural accidental (=F) overrides key-sig flat, produces bare F", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "Bb", mode: "", accidentals: [{ note: "F", acc: "flat" }] },
                    voices: [[makeNote("=F", 3, 0.25, { accidental: "natural" })]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const bareF = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "F"
        );
        expect(bareF).toBeDefined();
    });

    test("double sharp (^^G) produces G with double-sharp symbol", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "", accidentals: [] },
                    voices: [[makeNote("^^G", 4, 0.25, { accidental: "dblsharp" })]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const gDblSharp = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "G𝄪"
        );
        expect(gDblSharp).toBeDefined();
    });

    test("double flat (__A) produces A with double-flat symbol", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "", accidentals: [] },
                    voices: [[makeNote("__A", 5, 0.25, { accidental: "dblflat" })]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const aDblFlat = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "A𝄫"
        );
        expect(aDblFlat).toBeDefined();
    });

    test("inline accidental overrides key-sig accidental on the same note", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "F", mode: "", accidentals: [{ note: "B", acc: "flat" }] },
                    voices: [[makeNote("=B", 6, 0.25, { accidental: "natural" })]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const bareB = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "B"
        );
        expect(bareB).toBeDefined();
        const bFlat = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "B♭"
        );
        expect(bFlat).toBeUndefined();
    });
});

// ---------------------------------------------------------------------------
// Test 6 — Key root with accidental in setkey2 block
// ---------------------------------------------------------------------------
describe("Test 6: Key root accidental in setkey2", () => {
    test("K:Bb produces setkey2 notename B♭", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: {
                        root: "B",
                        acc: "b",
                        mode: "",
                        accidentals: [{ note: "B", acc: "flat" }]
                    },
                    voices: [[makeNote("C", 0)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const bFlatRoot = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "B♭"
        );
        expect(bFlatRoot).toBeDefined();
    });

    test("K:F# produces setkey2 notename F♯", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "F", acc: "#", mode: "", accidentals: [] },
                    voices: [[makeNote("C", 0)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const fSharpRoot = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "F♯"
        );
        expect(fSharpRoot).toBeDefined();
    });

    test("K:C (no accidental) produces plain C notename", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", acc: "", mode: "", accidentals: [] },
                    voices: [[makeNote("C", 0)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const cRoot = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "C"
        );
        expect(cRoot).toBeDefined();
    });
});

// ---------------------------------------------------------------------------
// Test 7 — Mode mapping in setkey2 block
// ---------------------------------------------------------------------------
describe("Test 7: Mode mapping in setkey2", () => {
    test("K:Ddor produces modename dorian", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "D", acc: "", mode: "Dor", accidentals: [] },
                    voices: [[makeNote("D", 1)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const dorianMode = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "modename" && b[1][1]?.value === "dorian"
        );
        expect(dorianMode).toBeDefined();
    });

    test("K:Amix produces modename mixolydian", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "A", acc: "", mode: "Mix", accidentals: [] },
                    voices: [[makeNote("A", 5)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const mixMode = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "modename" && b[1][1]?.value === "mixolydian"
        );
        expect(mixMode).toBeDefined();
    });

    test("K:Dm produces modename minor", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "D", acc: "", mode: "m", accidentals: [] },
                    voices: [[makeNote("D", 1)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const minorMode = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "modename" && b[1][1]?.value === "minor"
        );
        expect(minorMode).toBeDefined();
    });

    test("K:Elyd produces modename lydian", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "E", acc: "", mode: "Lyd", accidentals: [] },
                    voices: [[makeNote("E", 2)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const lydianMode = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "modename" && b[1][1]?.value === "lydian"
        );
        expect(lydianMode).toBeDefined();
    });

    test("unrecognized mode falls back to major", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", acc: "", mode: "Unknown", accidentals: [] },
                    voices: [[makeNote("C", 0)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);
        const majorMode = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "modename" && b[1][1]?.value === "major"
        );
        expect(majorMode).toBeDefined();
    });
});

// ---------------------------------------------------------------------------
// Test 8 — Key signature with accidentals (F major = B♭)
// ---------------------------------------------------------------------------
describe("Test 8: Key signature accidentals (F major)", () => {
    // F major has one flat: B♭
    const fMajorKey = {
        root: "F",
        mode: "major",
        accidentals: [{ note: "B", acc: "flat" }]
    };

    const tune = makeTune({
        title: "F Major Scale",
        staves: [
            {
                meter: { value: [{ num: 4, den: 4 }] },
                key: fMajorKey,
                voices: [
                    [
                        makeNote("F", 3),
                        makeNote("G", 4),
                        makeNote("A", 5),
                        makeNote("B", 6) // B should become B♭
                    ]
                ]
            }
        ]
    });

    test("setkey2 block references F root", async () => {
        const blocks = await parseAndCapture(tune);
        const setKey = blocks.find(b => b[1] === "setkey2");
        expect(setKey).toBeDefined();
        const keyRootBlock = blocks.find(b => b[0] === setKey[4][1]);
        expect(keyRootBlock[1]).toEqual(["notename", { value: "F" }]);
    });

    test("B note gets flat symbol applied by _adjustPitch", async () => {
        const blocks = await parseAndCapture(tune);
        // The notename block for B should be "B♭" (uppercased)
        const bFlatBlock = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "B♭"
        );
        expect(bFlatBlock).toBeDefined();
    });

    test("non-accidental notes are unmodified", async () => {
        const blocks = await parseAndCapture(tune);
        const fBlock = blocks.find(
            b => Array.isArray(b[1]) && b[1][0] === "notename" && b[1][1]?.value === "F"
        );
        expect(fBlock).toBeDefined();
    });
});

// ---------------------------------------------------------------------------
// Test 9 — Empty-voice / degenerate input guard (issue: actionBlock[0] crash)
// ---------------------------------------------------------------------------
describe("Test 9: Empty-voice and degenerate input guard", () => {
    test("ABC rest creates a rest block inside a note", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [[{ el_type: "note", rest: { type: "rest" }, duration: 0.25 }]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);

        expect(blocksOfType(blocks, "newnote")).toHaveLength(1);
        expect(blocksOfType(blocks, "rest2")).toHaveLength(1);
        expect(blocksOfType(blocks, "pitch")).toHaveLength(0);
    });

    test("a y adds no block, since it is only space on the page", async () => {
        const parse = music =>
            parseAndCapture(ABCJS.parseOnly(`X:1\nM:4/4\nL:1/4\nK:C\n${music}`)[0]);

        expect(await parse('CyD y2 E "Am"yF|')).toEqual(await parse("CDEF|"));
        expect(await parse("CzDE|")).not.toEqual(await parse("CDE|"));
    });

    test("a y in one voice doesn't move a tempo change in the other", async () => {
        const parse = first =>
            parseAndCapture(
                ABCJS.parseOnly(
                    "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                        `[V:1] ${first}|\n[V:2] GA [Q:1/4=60] Bc|`
                )[0]
            );
        // The boxes that hold each tempo are numbered per import.
        const shape = blocks =>
            blocks.map(([id, name, , , links]) => [id, [].concat(name)[0], links]);

        expect(shape(await parse("CyDyEF"))).toEqual(shape(await parse("CDEF")));
    });

    test("ABC rest keeps block ids contiguous for following notes", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [
                            { el_type: "note", rest: { type: "rest" }, duration: 0.25 },
                            makeNote("D", 1)
                        ]
                    ]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);

        expect(blocks.map(block => block[0])).toEqual(
            Array.from({ length: blocks.length }, (_, index) => index)
        );
    });

    test("tune with no lines resolves without throwing and passes empty array to loadNewBlocks", async () => {
        const activity = makeActivity();
        const emptyTune = { metaText: { title: "Empty" }, lines: [] };
        await expect(activity.parseABC(emptyTune)).resolves.toBeNull();
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([]);
    });

    test("voice containing only bar elements does not crash", async () => {
        const activity = makeActivity();
        // A voice with only repeat-bar markers and no notes — actionBlock stays empty.
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [[makeBar("bar_left_repeat"), makeBar("bar_right_repeat")]]
                }
            ]
        });
        await expect(activity.parseABC(tune)).resolves.toBeNull();
    });

    test("mixed voice — bar-only voice followed by note voice — does not crash", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [makeBar("bar_left_repeat"), makeBar("bar_right_repeat")],
                        [makeNote("C", 0), makeNote("D", 1)]
                    ]
                }
            ]
        });
        const activity = makeActivity();
        await expect(activity.parseABC(tune)).resolves.toBeNull();
    });

    test("mixed voice — note voice followed by bar-only voice — does not crash or duplicate", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [
                        [makeNote("C", 0), makeNote("D", 1)],
                        [makeBar("bar_left_repeat"), makeBar("bar_right_repeat")]
                    ]
                }
            ]
        });
        const activity = makeActivity();
        await activity.parseABC(tune);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
        const finalBlocks = activity.blocks.loadNewBlocks.mock.calls[0][0];
        // The notes should only be added once, meaning there should be exactly two newnote blocks.
        const newnotes = finalBlocks.filter(
            b => (Array.isArray(b[1]) ? b[1][0] : b[1]) === "newnote"
        );
        expect(newnotes).toHaveLength(2);
    });
});

/** Return [notename, octave] for every pitch block, in stack order. */
function pitchNames(blocks) {
    return blocksOfType(blocks, "pitch").map(pitch => [
        blocks.find(b => b[0] === pitch[4][1])[1][1].value,
        blocks.find(b => b[0] === pitch[4][2])[1][1].value
    ]);
}

/** Build a one-staff, one-voice tune in the given key. */
function makeVoiceTune(key, voice) {
    return makeTune({
        staves: [{ meter: { value: [{ num: 4, den: 4 }] }, key, voices: [voice] }]
    });
}

// ---------------------------------------------------------------------------
// Test 10 — Octave marks (",", "'") in note names
// ---------------------------------------------------------------------------
describe("Test 10: Octave marks in note names", () => {
    // abcjs keeps every octave mark on pitch.name; pitch.pitch is the staff position.
    const gMajorKey = {
        root: "G",
        acc: "",
        mode: "",
        accidentals: [{ acc: "sharp", note: "f", verticalPos: 10 }]
    };

    test("every comma and apostrophe is stripped from the notename", async () => {
        const tune = makeVoiceTune({ root: "C", acc: "", mode: "", accidentals: [] }, [
            makeNote("C,", -7),
            makeNote("C,,", -14),
            makeNote("c'", 14),
            makeNote("c''", 21)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["C", 3],
            ["C", 2],
            ["C", 6],
            ["C", 7]
        ]);
    });

    test("key signature applies to notes with any number of octave marks", async () => {
        const tune = makeVoiceTune(gMajorKey, [
            makeNote("F", 3),
            makeNote("F,", -4),
            makeNote("F,,", -11),
            makeNote("f", 10),
            makeNote("f'", 17),
            makeNote("f''", 24)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["F♯", 4],
            ["F♯", 3],
            ["F♯", 2],
            ["F♯", 5],
            ["F♯", 6],
            ["F♯", 7]
        ]);
    });

    test("inline accidental and octave marks together give a valid notename", async () => {
        const tune = makeVoiceTune({ root: "C", acc: "", mode: "", accidentals: [] }, [
            makeNote("_B,,", -8, 0.25, { accidental: "flat" }),
            makeNote("^^g'", 18, 0.25, { accidental: "dblsharp" })
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["B♭", 2],
            ["G𝄪", 6]
        ]);
    });
});

// ---------------------------------------------------------------------------
// Test 11 — Inline accidentals hold until the next bar line
// ---------------------------------------------------------------------------
describe("Test 11: Inline accidentals last for the rest of the bar", () => {
    const cMajorKey = { root: "C", acc: "", mode: "", accidentals: [] };
    const gMajorKey = {
        root: "G",
        acc: "",
        mode: "",
        accidentals: [{ acc: "sharp", note: "f", verticalPos: 10 }]
    };

    test("a sharp carries to later notes of the same pitch in the bar", async () => {
        const tune = makeVoiceTune(cMajorKey, [
            makeNote("^F", 3, 0.25, { accidental: "sharp" }),
            makeNote("F", 3),
            makeNote("G", 4),
            makeNote("F", 3)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["F♯", 4],
            ["F♯", 4],
            ["G", 4],
            ["F♯", 4]
        ]);
    });

    test("a natural cancels the key signature for the rest of the bar", async () => {
        const tune = makeVoiceTune(gMajorKey, [
            makeNote("=F", 3, 0.25, { accidental: "natural" }),
            makeNote("F", 3),
            makeBar(),
            makeNote("F", 3)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["F", 4],
            ["F", 4],
            ["F♯", 4]
        ]);
    });

    test("a later accidental in the bar replaces the earlier one", async () => {
        const tune = makeVoiceTune(cMajorKey, [
            makeNote("^F", 3, 0.25, { accidental: "sharp" }),
            makeNote("=F", 3, 0.25, { accidental: "natural" }),
            makeNote("F", 3)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["F♯", 4],
            ["F", 4],
            ["F", 4]
        ]);
    });

    test("the accidental is cleared at the bar line", async () => {
        const tune = makeVoiceTune(cMajorKey, [
            makeNote("^c", 7, 0.25, { accidental: "sharp" }),
            makeBar(),
            makeNote("c", 7)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["C♯", 5],
            ["C", 5]
        ]);
    });

    test("the accidental does not carry to the same letter in another octave", async () => {
        const tune = makeVoiceTune(cMajorKey, [
            makeNote("^c", 7, 0.25, { accidental: "sharp" }),
            makeNote("C", 0),
            makeNote("c", 7)
        ]);
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["C♯", 5],
            ["C", 4],
            ["C♯", 5]
        ]);
    });

    test("the accidental carries across a staff line break inside the bar", async () => {
        // abcjs splits "^F F" / "F F|F" on two source lines into two staff
        // lines with no bar between them.
        const staffLine = voice => ({
            meter: { value: [{ num: 4, den: 4 }] },
            key: cMajorKey,
            voices: [voice]
        });
        const tune = {
            metaText: { title: "Test", instruction: "guitar" },
            lines: [
                {
                    staff: [
                        staffLine([
                            makeNote("^F", 3, 0.25, { accidental: "sharp" }),
                            makeNote("F", 3)
                        ])
                    ]
                },
                {
                    staff: [
                        staffLine([makeNote("F", 3), makeNote("F", 3), makeBar(), makeNote("F", 3)])
                    ]
                }
            ]
        };
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["F♯", 4],
            ["F♯", 4],
            ["F♯", 4],
            ["F♯", 4],
            ["F", 4]
        ]);
    });

    test("the accidental does not carry into the next voice", async () => {
        const tune = makeTune({
            staves: [
                {
                    meter: { value: [{ num: 4, den: 4 }] },
                    key: cMajorKey,
                    voices: [[makeNote("^F", 3, 0.25, { accidental: "sharp" })], [makeNote("F", 3)]]
                }
            ]
        });
        const blocks = await parseAndCapture(tune);

        expect(pitchNames(blocks)).toEqual([
            ["F♯", 4],
            ["F", 4]
        ]);
    });
});

/**
 * Walks the imported start stack the way Logo runs it and returns the note
 * letters in play order: repeat blocks play their clamp twice and nameddo
 * blocks run their action.
 */
function playOrder(blocks) {
    const byId = new Map(blocks.map(b => [b[0], b]));
    const type = b => (Array.isArray(b[1]) ? b[1][0] : b[1]);
    const value = id => byId.get(id)[1][1].value;
    const actions = new Map(
        blocksOfType(blocks, "action").map(a => [value(a[4][1]), byId.get(a[4][2])])
    );
    const notes = [];
    const run = block => {
        for (; block; block = byId.get(block[4][block[4].length - 1])) {
            if (type(block) === "repeat") {
                run(byId.get(block[4][2]));
                run(byId.get(block[4][2]));
            } else if (type(block) === "nameddo") {
                run(byId.get(actions.get(value(block[0]))[4][1]));
            } else if (type(block) === "newnote") {
                const pitch = byId.get(byId.get(block[4][2])[4][1]);
                notes.push(value(pitch[4][1]));
            }
        }
    };
    const settimbre = blocksOfType(blocks, "settimbre")[0];
    run(byId.get(settimbre[4][2]));
    return notes.join("");
}

// ---------------------------------------------------------------------------
// Test 12 — Repeat bars wrap only their own bars
// ---------------------------------------------------------------------------
describe("Test 12: Repeat bars wrap only their own bars", () => {
    const key = { root: "C", acc: "", mode: "", accidentals: [] };
    const melody = (letters, pitch = 0) => [...letters].map((l, i) => makeNote(l, pitch + i));
    const parseLines = lines =>
        parseAndCapture({
            metaText: { title: "Repeats", instruction: "guitar" },
            lines: lines.map(voice => ({
                staff: [{ meter: { value: [{ num: 4, den: 4 }] }, key, voices: [voice] }]
            }))
        });

    test("a repeat that ends mid-line repeats only its own bars", async () => {
        const blocks = await parseLines([
            [
                makeBar("bar_left_repeat"),
                ...melody("CDEF"),
                makeBar("bar_right_repeat"),
                ...melody("GABC", 4),
                makeBar()
            ]
        ]);
        expect(playOrder(blocks)).toBe("CDEFCDEFGABC");
    });

    test("a :| with no |: repeats from the start of the tune", async () => {
        const blocks = await parseLines([
            [...melody("CDEF"), makeBar(), ...melody("GABC", 4), makeBar("bar_right_repeat")]
        ]);
        expect(playOrder(blocks)).toBe("CDEFGABCCDEFGABC");
    });

    test(":: ends one repeat and starts the next", async () => {
        const blocks = await parseLines([
            [
                makeBar("bar_left_repeat"),
                ...melody("CDEF"),
                makeBar("bar_dbl_repeat"),
                ...melody("GABC", 4),
                makeBar("bar_right_repeat")
            ]
        ]);
        expect(playOrder(blocks)).toBe("CDEFCDEFGABCGABC");
    });

    test("music after a repeated line plays once, after the repeat", async () => {
        const blocks = await parseLines([
            [makeBar("bar_left_repeat"), ...melody("CDEF"), makeBar("bar_right_repeat")],
            [...melody("GABC", 4), makeBar()],
            [makeBar("bar_left_repeat"), ...melody("DEFG", 8), makeBar("bar_right_repeat")],
            [...melody("ABC", 12), makeBar()]
        ]);
        expect(playOrder(blocks)).toBe("CDEFCDEFGABCDEFGDEFGABC");
    });

    test("a repeat can span two lines", async () => {
        const blocks = await parseLines([
            [makeBar("bar_left_repeat"), ...melody("CD"), makeBar()],
            [...melody("EF", 2), makeBar("bar_right_repeat"), ...melody("G", 4), makeBar()]
        ]);
        expect(playOrder(blocks)).toBe("CDEFCDEFG");
    });
});

describe("ABC meter import", () => {
    // M:C and M:C| come back as a type with no value array, so reading a number
    // straight out of one throws and the whole import stops.
    const meterOf = blocks => {
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const meter = blocksOfType(blocks, "meter")[0];
        const divide = byIndex.get(meter[4][2]);
        return {
            num: byIndex.get(meter[4][1])[1][1].value,
            den: byIndex.get(divide[4][2])[1][1].value
        };
    };

    const tuneWithMeter = meter =>
        makeTune({
            staves: [
                {
                    meter,
                    key: { root: "C", mode: "major", accidentals: [] },
                    voices: [[makeNote("C", 0)]]
                }
            ]
        });

    it("reads common time as 4/4", async () => {
        const blocks = await parseAndCapture(tuneWithMeter({ type: "common_time" }));

        expect(meterOf(blocks)).toEqual({ num: 4, den: 4 });
    });

    it("reads cut time as 2/2", async () => {
        const blocks = await parseAndCapture(tuneWithMeter({ type: "cut_time" }));

        expect(meterOf(blocks)).toEqual({ num: 2, den: 2 });
    });

    it("still reads a meter given as numbers", async () => {
        const blocks = await parseAndCapture(
            tuneWithMeter({ type: "specified", value: [{ num: "3", den: "4" }] })
        );

        expect(meterOf(blocks)).toEqual({ num: 3, den: 4 });
    });

    it.each([
        ["2+3/8", { num: 5, den: 8 }],
        ["3+3+2/8", { num: 8, den: 8 }],
        ["(2+2+3)/8", { num: 7, den: 8 }]
    ])("adds up the parts of the additive meter %s", async (meter, expected) => {
        const tune = ABCJS.parseOnly(`X:1\nM:${meter}\nL:1/8\nK:C\nCDEFG|`)[0];

        const blocks = await parseAndCapture(tune);

        expect(meterOf(blocks)).toEqual(expected);
    });

    it.each([
        ["2/8 3/8", 5, { num: 5, den: 8 }],
        ["2/4 3/8", 7, { num: 7, den: 8 }],
        ["2+2/4 3/8", 11, { num: 11, den: 8 }],
        ["(2.3)/8 1/4", 7, { num: 7, den: 8 }],
        ["2/8 3/8 1", 13, { num: 13, den: 8 }],
        ["9/8 9/8", 18, { num: 9, den: 4 }]
    ])("imports composite meter %s", async (meter, eighths, expected) => {
        const bar = "C".repeat(eighths);
        const tune = ABCJS.parseOnly(`X:1\nM:${meter}\nL:1/8\nK:C\n${bar}|${bar}|`)[0];

        expect(tune.warnings).toBeUndefined();
        expect(tune.lines[0].staff[0].meter.value.length).toBeGreaterThan(1);
        const blocks = await parseAndCapture(tune);
        expect(meterOf(blocks)).toEqual(expected);
        expect(blocksOfType(blocks, "pickup")).toHaveLength(0);
    });

    it("adds up an additive meter that changes inside the tune", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/8\nK:C\nCDEFGABc|[M:2+3/8]CDEFG|")[0];

        const blocks = await parseAndCapture(tune);
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const numerators = blocksOfType(blocks, "meter").map(
            meter => byIndex.get(meter[4][1])[1][1].value
        );

        expect(numerators).toEqual([4, 5]);
    });

    it("falls back to 4/4 when the tune states no meter at all", async () => {
        const blocks = await parseAndCapture(tuneWithMeter(undefined));

        expect(meterOf(blocks)).toEqual({ num: 4, den: 4 });
    });

    it("falls back to 4/4 when the meter carries an empty value", async () => {
        const blocks = await parseAndCapture(tuneWithMeter({ type: "specified", value: [] }));

        expect(meterOf(blocks)).toEqual({ num: 4, den: 4 });
    });

    it("keeps the notes a common-time tune carries", async () => {
        const blocks = await parseAndCapture(
            makeTune({
                staves: [
                    {
                        meter: { type: "common_time" },
                        key: { root: "C", mode: "major", accidentals: [] },
                        voices: [[makeNote("C", 0), makeNote("D", 1), makeNote("E", 2)]]
                    }
                ]
            })
        );

        expect(blocksOfType(blocks, "newnote")).toHaveLength(3);
    });
});

// ---------------------------------------------------------------------------
// Chords ([CEG]) — abcjs puts every note of the chord in pitches[]
// ---------------------------------------------------------------------------
describe("Chords", () => {
    const cMajor = { root: "C", acc: "", mode: "", accidentals: [] };
    const chord = (pitches, duration = 0.25) => ({
        el_type: "note",
        pitches,
        duration,
        startTriplet: null,
        endTriplet: null
    });

    test("imports every note of a chord into one note block", async () => {
        const blocks = await parseAndCapture(
            makeVoiceTune(cMajor, [
                chord([
                    { name: "C", pitch: 0 },
                    { name: "E", pitch: 2 },
                    { name: "G", pitch: 4 }
                ])
            ])
        );

        expect(blocksOfType(blocks, "newnote")).toHaveLength(1);
        expect(pitchNames(blocks)).toEqual([
            ["C", 4],
            ["E", 4],
            ["G", 4]
        ]);

        // Chained inside the note's clamp, and the note still reaches its
        // trailing hidden block.
        const byId = new Map(blocks.map(block => [block[0], block]));
        const [c, e, g] = blocksOfType(blocks, "pitch");
        const newnote = blocksOfType(blocks, "newnote")[0];
        expect(byId.get(c[4][0])[1]).toBe("vspace");
        expect([c[4][3], e[4][0], e[4][3], g[4][0], g[4][3]]).toEqual([
            e[0],
            c[0],
            g[0],
            e[0],
            null
        ]);
        expect(byId.get(newnote[4][3])[1]).toBe("hidden");
    });

    test("an accidental inside a chord carries to the end of the bar", async () => {
        const blocks = await parseAndCapture(
            makeVoiceTune(cMajor, [
                chord([
                    { name: "^F", pitch: 3, accidental: "sharp" },
                    { name: "A", pitch: 5 }
                ]),
                makeNote("F", 3),
                makeBar(),
                makeNote("F", 3)
            ])
        );

        expect(pitchNames(blocks)).toEqual([
            ["F♯", 4],
            ["A", 4],
            ["F♯", 4],
            ["F", 4]
        ]);
    });
});

describe("Key and meter changes inside a tune", () => {
    const parse = abc => parseAndCapture(ABCJS.parseOnly(abc)[0]);

    // What one voice plays, in order, with each repeat played its count: each
    // note as name and octave, each key change as K:root mode and each meter
    // change as M:num/den.
    const scoreOrder = (blocks, voice = 0) => {
        const byId = new Map(blocks.map(b => [b[0], b]));
        const type = b => (Array.isArray(b[1]) ? b[1][0] : b[1]);
        const value = id => byId.get(id)[1][1].value;
        const actions = new Map(
            blocksOfType(blocks, "action").map(a => [value(a[4][1]), byId.get(a[4][2])])
        );
        const out = [];
        const run = block => {
            for (; block; block = byId.get(block[4][block[4].length - 1])) {
                if (type(block) === "repeat") {
                    for (let i = 0; i < value(block[4][1]); i++) {
                        run(byId.get(block[4][2]));
                    }
                } else if (type(block) === "nameddo") {
                    run(byId.get(actions.get(value(block[0]))[4][1]));
                } else if (type(block) === "newnote") {
                    const pitch = byId.get(byId.get(block[4][2])[4][1]);
                    out.push(value(pitch[4][1]) + value(pitch[4][2]));
                } else if (type(block) === "setkey2") {
                    out.push(`K:${value(block[4][1])} ${value(block[4][2])}`);
                } else if (type(block) === "meter") {
                    const divide = byId.get(block[4][2]);
                    out.push(`M:${value(block[4][1])}/${value(divide[4][2])}`);
                }
            }
        };
        run(byId.get(blocksOfType(blocks, "settimbre")[voice][4][2]));
        return out;
    };

    // Every block id is unique and every connection is returned by the block
    // it points to, so the new blocks sit in the stack like the notes do.
    const expectLinked = blocks => {
        const byId = new Map(blocks.map(b => [b[0], b]));
        expect(byId.size).toBe(blocks.length);
        blocks.forEach(block => {
            block[4].forEach(id => {
                if (id !== null) {
                    expect(byId.get(id)[4]).toContain(block[0]);
                }
            });
        });
    };

    test("notes after an inline [K:] take the new key", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:C\nC F c F | [K:D] F c d F |]\n");

        expect(scoreOrder(blocks)).toEqual([
            "C4",
            "F4",
            "C5",
            "F4",
            "K:D major",
            "F♯4",
            "C♯5",
            "D5",
            "F♯4"
        ]);
        expect(blocksOfType(blocks, "setkey2")).toHaveLength(2);
        expectLinked(blocks);
    });

    test("a K: line between staff lines becomes a key change", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:C\nC F c F |\nK:Bb\nB E F B |]\n");

        expect(scoreOrder(blocks)).toEqual([
            "C4",
            "F4",
            "C5",
            "F4",
            "K:B♭ major",
            "B♭4",
            "E♭4",
            "F4",
            "B♭4"
        ]);
        expectLinked(blocks);
    });

    // abcjs reports no key element for these, only the new key on the next line.
    test.each([
        [
            "a K: line inside a voice's music",
            "V:1\nC F c F |\nV:2\nC F c F |\nV:1\nK:D\nF c d F |\nV:2\nF c d F |]\n"
        ],
        [
            "a K: line between the voices",
            "V:1\nC F c F |\nV:2\nC F c F |\nK:D\nV:1\nF c d F |\nV:2\nF c d F |]\n"
        ]
    ])("%s becomes a key change in each voice", async (_name, body) => {
        const blocks = await parse(`X:1\nM:4/4\nL:1/4\nK:C\n${body}`);
        const expected = ["C4", "F4", "C5", "F4", "K:D major", "F♯4", "C♯5", "D5", "F♯4"];

        expect(scoreOrder(blocks, 0)).toEqual(expected);
        expect(scoreOrder(blocks, 1)).toEqual(expected);
        expectLinked(blocks);
    });

    test("a key change keeps its mode", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:C\nC D E F | [K:Ador] F G A B |]\n");

        expect(scoreOrder(blocks)).toContain("K:A dorian");
        expect(scoreOrder(blocks).slice(-4)).toEqual(["F♯4", "G4", "A4", "B4"]);
    });

    test("restating the current key adds no block", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:G\nG A B c | [K:G] d e f g |]\n");

        expect(blocksOfType(blocks, "setkey2")).toHaveLength(1);
        expect(scoreOrder(blocks)).toContain("F♯5");
    });

    test("K:none is imported as C major", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:D\nF c d F | [K:none] F c d F |]\n");

        expect(scoreOrder(blocks)).toEqual([
            "F♯4",
            "C♯5",
            "D5",
            "F♯4",
            "K:C major",
            "F4",
            "C5",
            "D5",
            "F4"
        ]);
    });

    // An empty K: is the same as K:none, and K:none ^F keeps the explicit sharp.
    test.each([
        ["K:none", ["F4", "C5", "D5", "F4"]],
        ["K:", ["F4", "C5", "D5", "F4"]],
        ["K:none ^F", ["F♯4", "C5", "D5", "F♯4"]]
    ])("a %s header starts the tune in C major", async (header, notes) => {
        const blocks = await parse(`X:1\nM:4/4\nL:1/4\n${header}\nF c d F |]\n`);
        const byId = new Map(blocks.map(b => [b[0], b]));
        const key = blocksOfType(blocks, "setkey2")[0];

        expect(byId.get(key[4][1])[1][1].value).toBe("C");
        expect(byId.get(key[4][2])[1][1].value).toBe("major");
        expect(scoreOrder(blocks)).toEqual(notes);
    });

    test.each(["HP", "Hp"])("the bagpipe key K:%s is imported as A mixolydian", async key => {
        const blocks = await parse(`X:1\nM:4/4\nL:1/4\nK:${key}\nG c f g | =c ^g C F |]\n`);
        const byId = new Map(blocks.map(b => [b[0], b]));
        const keyBlock = blocksOfType(blocks, "setkey2")[0];

        expect(byId.get(keyBlock[4][1])[1][1].value).toBe("A");
        expect(byId.get(keyBlock[4][2])[1][1].value).toBe("mixolydian");
        expect(scoreOrder(blocks)).toEqual(["G4", "C♯5", "F♯5", "G5", "C5", "G♯5", "C♯4", "F♯4"]);
    });

    test.each(["HP", "Hp"])("K:%s keeps the accidentals written after it", async key => {
        const blocks = await parse(`X:1\nM:4/4\nL:1/4\nK:${key} =c ^g\nc f g a |]\n`);

        expect(scoreOrder(blocks)).toEqual(["C5", "F♯5", "G♯5", "A5"]);
    });

    test.each(["HP", "Hp"])("an accidental in K:%s lasts until the bar line", async key => {
        const blocks = await parse(`X:1\nM:3/4\nL:1/4\nK:${key}\n=c c f | c =f f |]\n`);

        expect(scoreOrder(blocks)).toEqual(["C5", "C5", "F♯5", "C♯5", "F5", "F5"]);
    });

    test("a change to and from a bagpipe key", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:C\nc f | [K:HP] c f | [K:C] c f |]\n");

        expect(scoreOrder(blocks)).toEqual([
            "C5",
            "F5",
            "K:A mixolydian",
            "C♯5",
            "F♯5",
            "K:C major",
            "C5",
            "F5"
        ]);
        expectLinked(blocks);
    });

    test("an inline [M:] becomes a meter block where it is written", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:C\nC D E F | [M:3/4] G A B |]\n");

        expect(scoreOrder(blocks)).toEqual(["C4", "D4", "E4", "F4", "M:3/4", "G4", "A4", "B4"]);
        expectLinked(blocks);
    });

    test("an M: line between staff lines becomes a meter block", async () => {
        const blocks = await parse(
            "X:1\nM:4/4\nL:1/4\nK:C\nC D E F |\nM:3/4\nG A B |\nc d e |\nM:6/8\nf3 g3 |]\n"
        );

        expect(scoreOrder(blocks)).toEqual([
            "C4",
            "D4",
            "E4",
            "F4",
            "M:3/4",
            "G4",
            "A4",
            "B4",
            "C5",
            "D5",
            "E5",
            "M:6/8",
            "F5",
            "G5"
        ]);
        expectLinked(blocks);
    });

    test("restating the current meter adds no block", async () => {
        const blocks = await parse(
            "X:1\nM:3/4\nL:1/4\nK:C\nC D E |\nM:3/4\nF G A | [M:3/4] B c d |]\n"
        );

        expect(blocksOfType(blocks, "meter")).toHaveLength(1);
    });

    test("the issue's tune imports its key and meter changes", async () => {
        const blocks = await parse(
            "X:1\nT:Key and meter change\nM:4/4\nL:1/4\nK:C\n" +
                "C D E F | G F E D | [K:D] D E F G | A G F E |\n" +
                "M:3/4\nD E F | A F D | [M:2/4] F A | d2 |]\n"
        );

        expect(scoreOrder(blocks)).toEqual([
            "C4",
            "D4",
            "E4",
            "F4",
            "G4",
            "F4",
            "E4",
            "D4",
            "K:D major",
            "D4",
            "E4",
            "F♯4",
            "G4",
            "A4",
            "G4",
            "F♯4",
            "E4",
            "M:3/4",
            "D4",
            "E4",
            "F♯4",
            "A4",
            "F♯4",
            "D4",
            "M:2/4",
            "F♯4",
            "A4",
            "D5"
        ]);
        expectLinked(blocks);
    });

    test("a key change that starts a repeated section plays inside the repeat", async () => {
        const blocks = await parse("X:1\nM:4/4\nL:1/4\nK:C\nC D E F |: [K:D] F G A B :|]\n");

        // The key block plays on both passes, not just once before the repeat.
        expect(scoreOrder(blocks)).toEqual([
            "C4",
            "D4",
            "E4",
            "F4",
            "K:D major",
            "F♯4",
            "G4",
            "A4",
            "B4",
            "K:D major",
            "F♯4",
            "G4",
            "A4",
            "B4"
        ]);
        expectLinked(blocks);
    });
});

describe("Accents", () => {
    const parse = music => parseAndCapture(ABCJS.parseOnly(`X:1\nL:1/4\nK:C\n${music}\n`)[0]);
    const expectLoadable = blocks => {
        blocks.forEach((block, position) => {
            expect(block[0]).toBe(position);
            block[4].forEach(connection => {
                if (connection !== null) expect(blocks[connection][4]).toContain(position);
            });
        });
    };

    const pitchesIn = (blocks, note) => {
        expect(note[1][0]).toBe("newnote");
        const pitches = [];
        for (let block = blocks[note[4][2]]; block; block = blocks[block[4].at(-1)]) {
            if (block[1] === "pitch") pitches.push(blocks[block[4][1]][1][1].value);
        }
        return pitches;
    };

    test("wraps each accented note in a set relative volume block", async () => {
        const blocks = await parse("!accent!C D !accent!E F|");

        const accents = blocksOfType(blocks, "articulation");
        const [c, d, e, f] = blocksOfType(blocks, "newnote");
        expect(accents).toHaveLength(2);
        // Each one holds its note, at the block's own 25, and leads on to the next note.
        expect(accents.map(accent => blocks[accent[4][1]][1])).toEqual([
            ["number", { value: 25 }],
            ["number", { value: 25 }]
        ]);
        expect(accents.map(accent => blocks[accent[4][2]])).toEqual([c, e]);
        expect(accents.map(accent => blocks[blocks[accent[4][3]][4][1]])).toEqual([d, f]);
        expect([c, e].map(note => blocks[note[4][3]][4][1])).toEqual([null, null]);
        expectLoadable(blocks);
    });

    test.each([
        ["!>!", "!>!C D|", ["C"]],
        ["!emphasis!", "!emphasis!C D|", ["C"]],
        ["the L shorthand", "LC D|", ["C"]],
        ["a chord", "!accent![CE] D|", ["C", "E"]],
        ["the first note of a repeat", "D|:!accent!C E:|", ["C"]],
        ["a note in a triplet", "(3!accent!CDE F|", ["C"]]
    ])("reads an accent written as %s", async (_case, music, pitches) => {
        const blocks = await parse(music);

        const accents = blocksOfType(blocks, "articulation");
        expect(accents).toHaveLength(1);
        expect(pitchesIn(blocks, blocks[accents[0][4][2]])).toEqual(pitches);
        expectLoadable(blocks);
    });

    test("puts the staccato of an accented note inside the accent", async () => {
        const blocks = await parse("!accent!.C D|");

        const [accent] = blocksOfType(blocks, "articulation");
        const [staccato] = blocksOfType(blocks, "newstaccato");
        const [c, d] = blocksOfType(blocks, "newnote");
        expect(blocks[accent[4][2]]).toBe(staccato);
        expect(blocks[blocks[staccato[4][2]][4][1]]).toBe(c);
        expect(blocks[blocks[accent[4][3]][4][1]]).toBe(d);
        expectLoadable(blocks);
    });

    test.each([
        ["accented", "!accent!C2D2|"],
        ["accented staccato", "!accent!.C2D2|"]
    ])("keeps an %s note whole when another voice changes the tempo", async (marks, music) => {
        const blocks = await parse(`V:1\n${music}\nV:2\nE[Q:1/4=60]FGA|`);

        // The tempo change splits the C into two tied notes.
        const accents = blocksOfType(blocks, "articulation");
        const [tie] = blocksOfType(blocks, "tie");
        const staccatos = blocksOfType(blocks, "newstaccato");
        expect(staccatos).toHaveLength(marks.includes("staccato") ? 1 : 0);
        const [staccato] = staccatos;
        const [c, , d] = blocksOfType(blocks, "newnote");
        expect(accents).toHaveLength(1);
        const [accent] = accents;
        const inside = blocks[accent[4][2]];
        expect(inside).toBe(staccato ?? tie);
        if (staccato) expect(blocks[blocks[staccato[4][2]][4][1]]).toBe(tie);
        expect(blocks[tie[4][1]]).toBe(c);
        // The tie is all that the accent holds, and the D comes after both.
        expect(blocks[inside[4].at(-1)][4][1]).toBeNull();
        expect(blocks[blocks[accent[4][3]][4][1]]).toBe(d);
        expectLoadable(blocks);
    });

    test("leaves an accented rest and other marks as plain notes", async () => {
        const blocks = await parse("!accent!z !tenuto!C !fermata!D|");

        expect(blocksOfType(blocks, "articulation")).toHaveLength(0);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(3);
        expectLoadable(blocks);
    });
});

describe("Staccato", () => {
    const parse = abc => parseAndCapture(ABCJS.parseOnly(abc)[0]);
    const expectLoadable = blocks => {
        blocks.forEach((block, position) => {
            expect(block[0]).toBe(position);
            block[4].forEach(connection => {
                if (connection !== null) {
                    expect(blocks[connection][4]).toContain(position);
                }
            });
        });
    };

    test("wraps each staccato note in a staccato block", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\n.C D .E F|\n");

        const staccatos = blocksOfType(blocks, "newstaccato");
        expect(staccatos).toHaveLength(2);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(4);

        // Each staccato holds one note, at the 1/32 factor the block defaults to,
        // and its hidden block leads on to the next note.
        const [c, d, e] = blocksOfType(blocks, "newnote");
        const factor = blocks[staccatos[0][4][1]];
        expect([blocks[factor[4][1]][1][1].value, blocks[factor[4][2]][1][1].value]).toEqual([
            1, 32
        ]);
        expect(blocks[staccatos[0][4][2]][4][1]).toBe(c[0]);
        expect(blocks[c[4][3]][4][1]).toBeNull();
        expect(blocks[staccatos[0][4][3]][4][1]).toBe(d[0]);
        expect(blocks[staccatos[1][4][2]][4][1]).toBe(e[0]);
        expectLoadable(blocks);
    });

    test("wraps a staccato chord and a staccato note that starts a repeat", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\n.[CE] D|:.E F:|\n");

        expect(blocksOfType(blocks, "newstaccato")).toHaveLength(2);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(4);
        expectLoadable(blocks);
    });

    test("wraps staccato notes inside a tuplet without changing their length", async () => {
        const blocks = await parse("X:1\nL:1/8\nK:C\n(3.C.DE F|\n");
        const lengthOf = note => {
            const divide = blocks[note[4][1]];
            return [blocks[divide[4][1]][1][1].value, blocks[divide[4][2]][1][1].value];
        };

        const staccatos = blocksOfType(blocks, "newstaccato");
        const notes = blocksOfType(blocks, "newnote");
        expect(staccatos).toHaveLength(2);
        expect(blocks[staccatos[0][4][2]][4][1]).toBe(notes[0][0]);
        expect(blocks[staccatos[1][4][2]][4][1]).toBe(notes[1][0]);
        // The triplet still ends after its third note, so F is a plain eighth.
        expect(notes.map(lengthOf)).toEqual([
            [1, 12],
            [1, 12],
            [1, 12],
            [1, 8]
        ]);
        expectLoadable(blocks);
    });

    test("leaves a staccato rest as a plain rest", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\n.z C|\n");

        expect(blocksOfType(blocks, "newstaccato")).toHaveLength(0);
        expectLoadable(blocks);
    });
});

describe("Slurs", () => {
    const parse = music => parseAndCapture(ABCJS.parseOnly(`X:1\nL:1/4\nK:C\n${music}\n`)[0]);
    const nextOf = (blocks, block) => blocks[block[4][block[4].length - 1]];
    const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);
    // The pitches of every note under a block, in the order they play.
    const pitchesUnder = (blocks, first) => {
        const pitches = [];
        for (let block = first; block !== undefined; block = nextOf(blocks, block)) {
            if (nameOf(block) === "pitch") {
                pitches.push(blocks[block[4][1]][1][1].value);
            } else if (nameOf(block) === "rest2") {
                pitches.push("rest");
            } else if (["newnote", "newstaccato"].includes(nameOf(block))) {
                pitches.push(...pitchesUnder(blocks, blocks[block[4][2]]));
            } else if (nameOf(block) === "tie") {
                pitches.push(...pitchesUnder(blocks, blocks[block[4][1]]));
            }
        }
        return pitches;
    };
    const slursOf = blocks => {
        // Every block is at the position of its id and every connection goes both ways,
        // which is what loadNewBlocks needs.
        blocks.forEach((block, position) => {
            expect(block[0]).toBe(position);
            block[4].forEach(connection => {
                if (connection !== null) expect(blocks[connection][4]).toContain(position);
            });
        });
        return blocksOfType(blocks, "newslur").map(slur =>
            pitchesUnder(blocks, blocks[slur[4][2]]).join(" ")
        );
    };

    test("wraps the notes of a slur in a slur block", async () => {
        const blocks = await parse("C (D E F)|G|");

        expect(slursOf(blocks)).toEqual(["D E F"]);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(5);

        // At the 1/16 the block has in the palette, and leading on to the next note.
        const [slur] = blocksOfType(blocks, "newslur");
        const factor = blocks[slur[4][1]];
        expect([blocks[factor[4][1]][1][1].value, blocks[factor[4][2]][1][1].value]).toEqual([
            1, 16
        ]);
        const notes = blocksOfType(blocks, "newnote");
        expect(nextOf(blocks, blocks[slur[4][3]])).toBe(notes[4]);
        expect(nextOf(blocks, blocks[notes[0][4][3]])).toBe(slur);
    });

    test.each([
        ["slurs side by side", "(CD)(EF)|", ["C D", "E F"]],
        ["a slur across a bar line", "(CD|E)F|", ["C D E"]],
        ["a slur with a rest in it", "(CzD)E|", ["C rest D"]],
        ["a slur between chords", "([CE][DF])G|", ["C E D F"]],
        ["a slur that ends inside a triplet", "(C(3DE)F|", ["C D E"]],
        ["a slur over staccato notes", "(.C.D)E|", ["C D"]],
        ["a slur over a key change", "(C[K:G]D)E|", ["C D"]],
        ["a slur inside another one", "(C(DE)F)|", ["C D E F"]],
        ["two slurs that start together", "((CD)E)F|", ["C D E"]],
        ["a slur that starts where one ends", "(CD(E)FG)|", ["C D E", "F G"]],
        ["a slur that starts on a grace note", "{(c}CD)E|", ["C D"]],
        ["a slur that ends on a grace note", "(CD{e)}F|", ["C D"]],
        ["a slur over grace notes alone", "{(cd)}CD|", []],
        ["slurs over grace notes alone on two notes", "{(cd)}CD{(ef)}EF|", []],
        ["slurs from a grace note to its own note", "{(c}C)D{(e}E)F|", []],
        ["slurs over one grace note each", "{(c)}CD{(e)}EF|", []],
        ["a slur over a single note", "(C)D|", []],
        ["slurs over a single note each", "(C)D(E)F|", []],
        ["slurs over a single chord each", "([CE])D([EG])F|", []],
        ["a slur over a single note inside another one", "((C)D)E(F)G|", ["C D"]],
        ["a slur on one pitch of a chord", "[(C(E)]FG)A|", ["C E F G"]],
        ["a slur on the other pitch of a chord", "[(C)(E]FG)A|", ["C E F G"]],
        ["a slur from a chord with one on a pitch in it", "([(C)E]FG)A|", ["C E F G"]],
        ["slurs on both pitches of a chord", "[(C(E]F[G)A)]c|", ["C E F G A"]],
        ["a slur that never ends", "(CDEF|", []],
        ["an end with no start", "CD)EF|", []]
    ])("imports %s", async (_case, music, slurs) => {
        const blocks = await parse(music);

        expect(slursOf(blocks)).toEqual(slurs);
    });

    test.each([
        ["lines", "C(DE|\nFG)A|", ["D E", "F G"]],
        ["lines, leaving out a part of one note", "CD(E|\nFG)A|", ["F G"]],
        ["the start of a repeat", "(CD|:EF)G:|", ["C D", "E F"]],
        ["a line between two others", "(CD|\nEF|\nGA)|", ["C D", "E F", "G A"]]
    ])("splits a slur that crosses %s, as each is its own action", async (_case, music, slurs) => {
        const blocks = await parse(music);

        expect(slursOf(blocks)).toEqual(slurs);
    });

    test("keeps the slurs of each voice apart", async () => {
        const blocks = await parse("V:1\n(CD)EF|\nV:2\nG(AB)c|");

        expect(slursOf(blocks)).toEqual(["C D", "A B"]);
    });

    test("keeps a tempo that another voice changes during a slurred note", async () => {
        const blocks = await parse("V:1\n(C2D2)|\nV:2\nE[Q:1/4=60]FGA|");

        // The tempo change splits the C into two tied notes.
        expect(slursOf(blocks)).toEqual(["C C D"]);
        expect(blocksOfType(blocks, "setbpm3").length).toBeGreaterThan(1);
    });
});

describe("octave-transposing ABC clefs", () => {
    const pitchesOf = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        return blocks
            .filter(block => block[1] === "pitch")
            .map(block => [byId.get(block[4][1])[1][1].value, byId.get(block[4][2])[1][1].value]);
    };

    test.each([
        ["treble", 4],
        ["bass", 4],
        ["alto", 4],
        ["treble-8", 3],
        ["treble+8", 5],
        ["bass-8", 3],
        ["bass+8", 5],
        ["treble-16", 2],
        ["tenor-16", 2]
    ])("imports %s at sounding octave %i", async (clef, octave) => {
        const tune = ABCJS.parseOnly(`X:1\nM:4/4\nL:1/4\nK:C clef=${clef}\nC D E F|\n`)[0];
        const original = JSON.stringify(tune);
        const blocks = await parseAndCapture(tune);
        expect(pitchesOf(blocks)).toEqual(["C", "D", "E", "F"].map(name => [name, octave]));
        expect(JSON.stringify(tune)).toBe(original);
    });

    test("applies inline changes and restores ordinary clef pitch", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nK:C clef=treble-8\nC [K:C clef=treble+8] D [K:C clef=treble] E|\n"
        )[0];
        expect(pitchesOf(await parseAndCapture(tune))).toEqual([
            ["C", 3],
            ["D", 5],
            ["E", 4]
        ]);
    });

    test("shifts a note split by a tempo change in another voice", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nQ:1/4=120\nV:1\nV:2 clef=treble-8\nK:C\n" +
                "[V:1] C/2 [Q:1/4=60] D/2 E|\n" +
                "[V:2] G A|"
        )[0];
        const blocks = await parseAndCapture(tune);
        const voiceTwo = pitchesOf(blocks).slice(-3);
        expect(voiceTwo).toEqual([
            ["G", 3],
            ["G", 3],
            ["A", 3]
        ]);
    });

    test("keeps each staff's clef through line breaks", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nV:1 clef=treble-8\nV:2 clef=treble+8\nK:C\n[V:1] C D|\n[V:2] E F|\n[V:1] G A|\n[V:2] B c|\n"
        )[0];
        expect(pitchesOf(await parseAndCapture(tune))).toEqual([
            ["C", 3],
            ["D", 3],
            ["G", 3],
            ["A", 3],
            ["E", 5],
            ["F", 5],
            ["B", 5],
            ["C", 6]
        ]);
    });

    test("imports treble+16 at sounding octave 6", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C clef=treble+16\nC D|\n")[0];
        // abcjs 6.3.0 drops "+16" from clef.type; project-manager restores it before parseABC.
        tune.lines[0].staff[0].clef.type = "treble+16";
        expect(pitchesOf(await parseAndCapture(tune))).toEqual([
            ["C", 6],
            ["D", 6]
        ]);
    });

    test("imports treble-16 at sounding octave 2", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C clef=treble-16\nC D|\n")[0];
        expect(pitchesOf(await parseAndCapture(tune))).toEqual([
            ["C", 2],
            ["D", 2]
        ]);
    });

    test("shifts every chord member while preserving accidentals and octave marks", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:G clef=treble-8\n[CEG] F, c' z|\n")[0];
        const blocks = await parseAndCapture(tune);
        expect(pitchesOf(blocks)).toEqual([
            ["C", 3],
            ["E", 3],
            ["G", 3],
            ["F♯", 2],
            ["C", 5]
        ]);
        expect(blocks.filter(block => block[1] === "rest2")).toHaveLength(1);
        const byId = new Map(blocks.map(block => [block[0], block]));
        for (const block of blocks) {
            for (const connection of block[4]) {
                if (connection !== null) expect(byId.get(connection)[4]).toContain(block[0]);
            }
        }
    });

    test("applies an inline double-octave clef change", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nK:C\nC [K:C clef=treble-16] D [K:C clef=treble] E|\n"
        )[0];
        expect(pitchesOf(await parseAndCapture(tune))).toEqual([
            ["C", 4],
            ["D", 2],
            ["E", 4]
        ]);
    });

    test("shifts both pieces of a tempo-split note under a double-octave clef", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nQ:1/4=120\nV:1\nV:2 clef=treble-16\nK:C\n" +
                "[V:1] C/2 [Q:1/4=60] D/2 E|\n" +
                "[V:2] G A|"
        )[0];
        const voiceTwo = pitchesOf(await parseAndCapture(tune)).slice(-3);
        expect(voiceTwo).toEqual([
            ["G", 2],
            ["G", 2],
            ["A", 2]
        ]);
    });

    test("shifts every chord member under a double-octave clef", async () => {
        const tune = ABCJS.parseOnly("X:1\nM:4/4\nL:1/4\nK:G clef=treble-16\n[CEG] F, c'|\n")[0];
        expect(pitchesOf(await parseAndCapture(tune))).toEqual([
            ["C", 2],
            ["E", 2],
            ["G", 2],
            ["F♯", 1],
            ["C", 4]
        ]);
    });
});

// ---------------------------------------------------------------------------
// Lyrics (w: lines) - ABCJS attaches them to note events as element.lyric,
// one { syllable, divider } entry per verse.
// ---------------------------------------------------------------------------
describe("Lyrics", () => {
    const parse = abc => parseAndCapture(ABCJS.parseOnly(abc)[0]);
    const expectLoadable = blocks => {
        blocks.forEach((block, position) => {
            expect(block[0]).toBe(position);
            block[4].forEach(connection => {
                if (connection !== null) {
                    expect(blocks[connection][4]).toContain(position);
                }
            });
        });
    };

    // The first print on each voice is the tune title; lyric prints follow it.
    const lyricTexts = blocks =>
        blocksOfType(blocks, "print")
            .slice(1)
            .map(print => blocks.find(block => block[0] === print[4][1])[1][1].value);

    // A note's first lyric print: its vspace leads to the print when it has one,
    // and to the pitch content when it does not.
    const firstStackChildOf = (blocks, note) => blocks[note[4][2]][4][1];

    test("imports a w: syllable into the note as a print block", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\nCDEF|\nw: Hel-lo world test\n");

        expect(lyricTexts(blocks)).toEqual(["Hel-", "lo", "world", "test"]);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(4);
        expectLoadable(blocks);
    });

    test("nests the lyric between the note's vspace and its content", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\nC D|\nw: Hel-lo\n");
        const notes = blocksOfType(blocks, "newnote");

        const firstPrint = blocks[firstStackChildOf(blocks, notes[0])];
        expect(firstPrint[1]).toBe("print");
        expect(blocks[firstPrint[4][1]][1]).toEqual(["text", { value: "Hel-" }]);
        // After the word comes the note's pitch content, not another print.
        expect(blocks[firstPrint[4][2]][1]).toBe("pitch");
        expectLoadable(blocks);
    });

    test("keeps one print per verse and links them in order", async () => {
        const blocks = await parse(
            "X:1\nL:1/4\nK:C\nCDEF|\nw: Hel-lo world test\nw: One two three four\n"
        );

        expect(lyricTexts(blocks)).toEqual([
            "Hel-",
            "One",
            "lo",
            "two",
            "world",
            "three",
            "test",
            "four"
        ]);

        const firstNote = blocksOfType(blocks, "newnote")[0];
        const firstPrint = blocks[firstStackChildOf(blocks, firstNote)];
        const secondPrint = blocks[firstPrint[4][2]];
        expect(secondPrint[1]).toBe("print");
        expect(blocks[secondPrint[4][1]][1][1].value).toBe("One");
        expect(blocks[secondPrint[4][2]][1]).toBe("pitch");
        expectLoadable(blocks);
    });

    test("skips empty syllables from melismas and skipped verse slots", async () => {
        const blocks = await parse(
            "X:1\nL:1/4\nK:C\nC D E F|\nw: Hel-lo _ world\nw: * * three *\n"
        );

        expect(lyricTexts(blocks)).toEqual(["Hel-", "lo", "three", "world"]);

        // The note sung only on "three" has a single print, not a blank one.
        const thirdNote = blocksOfType(blocks, "newnote")[2];
        const firstPrint = blocks[firstStackChildOf(blocks, thirdNote)];
        expect(blocks[firstPrint[4][1]][1][1].value).toBe("three");
        expect(blocks[firstPrint[4][2]][1]).toBe("pitch");
        expectLoadable(blocks);
    });

    test("attaches lyrics to a chord without dropping its pitches", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\n[CEG] D|\nw: chord word\n");

        expect(lyricTexts(blocks)).toEqual(["chord", "word"]);

        const chord = blocksOfType(blocks, "newnote")[0];
        const names = [];
        let pitch = blocks[blocks[firstStackChildOf(blocks, chord)][4][2]];
        while (pitch && pitch[1] === "pitch") {
            names.push(blocks[pitch[4][1]][1][1].value);
            pitch = pitch[4][3] === null ? null : blocks[pitch[4][3]];
        }
        expect(names).toEqual(["C", "E", "G"]);
        expectLoadable(blocks);
    });

    test("leaves notes without lyrics plain", async () => {
        const blocks = await parse("X:1\nL:1/4\nK:C\nCD EF|\nw: Hel-lo\n");

        expect(lyricTexts(blocks)).toEqual(["Hel-", "lo"]);
        const lastNote = blocksOfType(blocks, "newnote")[3];
        // A note with no lyric goes straight from vspace to its pitch content.
        expect(blocks[firstStackChildOf(blocks, lastNote)][1]).toBe("pitch");
        expectLoadable(blocks);
    });

    test("keeps two verses on a staccato chord and continues after it", async () => {
        const blocks = await parse(
            "X:1\nL:1/4\nK:C\n.[CEG] D E|\nw: chord word two\nw: first more three\n"
        );

        expect(lyricTexts(blocks)).toEqual(["chord", "first", "word", "more", "two", "three"]);

        const staccato = blocksOfType(blocks, "newstaccato")[0];
        const chord = blocks[blocks[staccato[4][2]][4][1]];
        const firstPrint = blocks[firstStackChildOf(blocks, chord)];
        const secondPrint = blocks[firstPrint[4][2]];
        expect(blocks[firstPrint[4][1]][1][1].value).toBe("chord");
        expect(blocks[secondPrint[4][1]][1][1].value).toBe("first");
        expect(blocks[secondPrint[4][2]][1]).toBe("pitch");

        // The chord's hidden block ends the clamp; the staccato's hidden block
        // leads on to the next note.
        expect(blocks[chord[4][3]][4][1]).toBeNull();
        expect(blocks[staccato[4][3]][4][1]).toBe(blocksOfType(blocks, "newnote")[1][0]);
        expectLoadable(blocks);
    });

    test("shows a lyric when a tempo-split note starts", async () => {
        const blocks = await parse(
            "X:1\nM:4/4\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n" +
                "[V:1] C [Q:1/4=60] D E F|\n" +
                "[V:2] G2 A2|\n" +
                "w: hello world\n"
        );

        const tie = blocksOfType(blocks, "tie")[0];
        const first = blocks[tie[4][1]];
        const tempo = blocks[blocks[first[4][3]][4][1]];
        const second = blocks[blocks[tempo[4][3]][4][1]];

        // The syllable belongs to the first piece so it prints at the note's
        // onset; the later piece begins with its pitch content.
        const print = blocks[firstStackChildOf(blocks, first)];
        expect(print[1]).toBe("print");
        expect(blocks[print[4][1]][1][1].value).toBe("hello");
        expect(blocks[print[4][2]][1]).toBe("pitch");
        expect(blocks[firstStackChildOf(blocks, second)][1]).toBe("pitch");
        expectLoadable(blocks);
    });

    test("tolerates empty and non-array lyric payloads", async () => {
        const blocks = await parseAndCapture(
            makeTune({
                staves: [
                    {
                        meter: { value: [{ num: 4, den: 4 }] },
                        key: { root: "C", mode: "major", accidentals: [] },
                        voices: [
                            [
                                { ...makeNote("C", 0), lyric: [] },
                                { ...makeNote("D", 1), lyric: {} }
                            ]
                        ]
                    }
                ]
            })
        );

        expect(lyricTexts(blocks)).toEqual([]);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(2);
        expectLoadable(blocks);
    });
});

describe("ABC hairpins", () => {
    const expectLoadable = blocks => {
        blocks.forEach((block, position) => {
            expect(block[0]).toBe(position);
            block[4].forEach(connection => {
                if (connection !== null) {
                    expect(blocks[connection][4]).toContain(position);
                }
            });
        });
    };

    const blockName = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

    const insideClamp = (blocks, clamp) => {
        const inside = [];
        let id = clamp[4][2];
        while (id !== null && id !== undefined) {
            const block = blocks[id];
            inside.push(block);
            const next = block[4][block[4].length - 1];
            id = next;
        }
        return inside;
    };

    test("imports !<(! ... !<)! as a crescendo clamp ending before the following note", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!<(! C D !<)! E |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const crescendos = blocksOfType(blocks, "crescendo");
        expect(crescendos).toHaveLength(1);
        expect(blocks[crescendos[0][4][1]][1][1].value).toBe(5);
        expect(
            insideClamp(blocks, crescendos[0]).filter(b => blockName(b) === "newnote")
        ).toHaveLength(2);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(3);
    });

    test("imports !>(! ... !>)! ending at a barline as a decrescendo clamp", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!>(! C D !>)! | E |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const decrescendos = blocksOfType(blocks, "decrescendo");
        expect(decrescendos).toHaveLength(1);
        expect(
            insideClamp(blocks, decrescendos[0]).filter(b => blockName(b) === "newnote")
        ).toHaveLength(2);
    });

    test("supports long-form !crescendo(! / !diminuendo(! aliases and closes at end of voice", async () => {
        const tune = ABCJS.parseOnly(
            "X:1\nL:1/4\nK:C\n!crescendo(! C D !crescendo)! !diminuendo(! E F\n"
        )[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        expect(blocksOfType(blocks, "crescendo")).toHaveLength(1);
        expect(blocksOfType(blocks, "decrescendo")).toHaveLength(1);
        expect(
            insideClamp(blocks, blocksOfType(blocks, "crescendo")[0]).filter(
                b => blockName(b) === "newnote"
            )
        ).toHaveLength(2);
        expect(
            insideClamp(blocks, blocksOfType(blocks, "decrescendo")[0]).filter(
                b => blockName(b) === "newnote"
            )
        ).toHaveLength(2);
    });

    test("nests a hairpin inside a slur with valid connections", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n(C !<(! D E !<)! F) |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const slurs = blocksOfType(blocks, "newslur");
        const crescendos = blocksOfType(blocks, "crescendo");
        expect(slurs).toHaveLength(1);
        expect(crescendos).toHaveLength(1);
        expect(insideClamp(blocks, slurs[0]).map(b => b[0])).toContain(crescendos[0][0]);
        expect(
            insideClamp(blocks, crescendos[0]).filter(b => blockName(b) === "newnote")
        ).toHaveLength(2);
    });

    test("splits and continues hairpins crossing slur boundaries", async () => {
        const outerCross = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!<(! C (D !<)! E) F |\n")[0];
        const outerBlocks = await parseAndCapture(outerCross);
        expectLoadable(outerBlocks);
        const outerCresc = blocksOfType(outerBlocks, "crescendo")[0];
        const outerInside = insideClamp(outerBlocks, outerCresc);
        expect(outerInside.filter(b => blockName(b) === "newnote")).toHaveLength(1);
        const innerSlur = outerInside.find(b => blockName(b) === "newslur");
        expect(innerSlur).toBeDefined();
        expect(
            insideClamp(outerBlocks, innerSlur).filter(b => blockName(b) === "newnote")
        ).toHaveLength(1);
        expect(blocksOfType(outerBlocks, "newnote")).toHaveLength(4);

        const collectSolfegeOrder = (blocks, startId, out = []) => {
            let id = startId;
            while (id !== null && id !== undefined) {
                const b = blocks[id];
                const name = blockName(b);
                if (name === "newnote") {
                    const vspace = blocks[b[4][2]];
                    const pitch = blocks[vspace[4][1]];
                    out.push(blocks[pitch[4][1]][1][1].value);
                } else if (name === "newslur" || name === "crescendo" || name === "decrescendo") {
                    collectSolfegeOrder(blocks, b[4][2], out);
                }
                id = b[4][b[4].length - 1];
            }
            return out;
        };

        const innerCross = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n(C !<(! D E) F !<)! G |\n")[0];
        const innerBlocks = await parseAndCapture(innerCross);
        expectLoadable(innerBlocks);
        const innerCrescs = blocksOfType(innerBlocks, "crescendo");
        expect(innerCrescs).toHaveLength(2);
        expect(collectSolfegeOrder(innerBlocks, innerCrescs[1][4][2])).toEqual(["F"]);

        const barCross = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!<(! C (D !<)! | E) F |\n")[0];
        const barBlocks = await parseAndCapture(barCross);
        expectLoadable(barBlocks);
        expect(blocksOfType(barBlocks, "newnote")).toHaveLength(4);
        const actionBlock = blocksOfType(barBlocks, "action")[0];
        expect(collectSolfegeOrder(barBlocks, actionBlock[4][2])).toEqual(["C", "D", "E", "F"]);
    });

    test("closes hairpin before a dynamic written before the closing mark (!f!!<)!)", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!p! C !<(! D E !f!!<)! F |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const cresc = blocksOfType(blocks, "crescendo")[0];
        const insideVolumes = insideClamp(blocks, cresc).filter(
            b => blockName(b) === "setsynthvolume"
        );
        expect(insideVolumes).toHaveLength(0);
        const volumeValues = blocksOfType(blocks, "setsynthvolume").map(
            v => blocks[v[4][2]][1][1].value
        );
        expect(volumeValues).toEqual([35, 80]);
    });

    test.each([
        ["!<(! C !f! D !<)! G |", "crescendo", [1, 1], 80, []],
        ["!p! !<(! C D |\n!f! E F !<)! G |", "crescendo", [2, 2], 80, []],
        ["!p! !<(! C D |\nE !f! F !<)! G |", "crescendo", [2, 1, 1], 80, [10]],
        ["!f! !>(! C D |\nE !p! F !>)! G |", "decrescendo", [2, 1, 1], 35, [-10]],
        ["!p! !<(! C !f!y D !<)! G |", "crescendo", [1, 1], 80, []]
    ])("rebases the ramp in %s", async (body, type, noteCounts, level, offsets) => {
        const blocks = await parseAndCapture(ABCJS.parseOnly(`X:1\nL:1/4\nK:C\n${body}\n`)[0]);
        expectLoadable(blocks);

        const clamps = blocksOfType(blocks, type);
        const notes = blocksOfType(blocks, "newnote");
        let start = 0;
        expect(clamps).toHaveLength(noteCounts.length);
        clamps.forEach((clamp, index) => {
            const inside = insideClamp(blocks, clamp);
            const end = start + noteCounts[index];
            expect(inside.filter(b => blockName(b) === "newnote")).toEqual(notes.slice(start, end));
            expect(inside.filter(b => blockName(b) === "setsynthvolume")).toHaveLength(0);
            start = end;
        });
        expect(start).toBe(notes.length - 1);

        // The explicit dynamic is outside the old ramp and immediately precedes the new one.
        const dynamic = blocksOfType(blocks, "setsynthvolume").at(-1);
        const restarted = clamps.at(-1);
        expect(blocks[dynamic[4][2]][1][1].value).toBe(level);
        expect(blocks[dynamic[4][3]][4][1]).toBe(restarted[0]);
        expect(blocks[restarted[4][3]][4][1]).toBe(notes.at(-1)[0]);

        const wrappers = blocksOfType(blocks, "setsynthvolume2");
        const wrapperOffsets = wrappers.map(
            wrapper => blocks[blocks[wrapper[4][2]][4][2]][1][1].value
        );
        expect(wrapperOffsets).toEqual(offsets);
        // Any old continuation wrapper closes before the new absolute volume is set.
        if (wrappers.length > 0) {
            expect(blocks[wrappers.at(-1)[4][4]][4][1]).toBe(dynamic[0]);
        }
    });

    test("retains a slur and rebases a hairpin crossing an explicit dynamic", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!p! !<(! C (D !f! E) F !<)! G |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const [first, restarted, continuation] = blocksOfType(blocks, "crescendo");
        const [firstSlur, secondSlur] = blocksOfType(blocks, "newslur");
        const dynamic = blocksOfType(blocks, "setsynthvolume").at(-1);
        const [wrapper] = blocksOfType(blocks, "setsynthvolume2");

        expect(insideClamp(blocks, first)).toContain(firstSlur);
        expect(insideClamp(blocks, secondSlur)).toContain(dynamic);
        expect(insideClamp(blocks, secondSlur)).toContain(restarted);
        expect(blocks[wrapper[4][3]]).toBe(continuation);
        expect(blocks[blocks[wrapper[4][2]][4][2]][1][1].value).toBe(5);
        expect(blocks[wrapper[4][4]][4][1]).toBe(blocksOfType(blocks, "newnote").at(-1)[0]);
    });

    test("handles a hairpin start attached to a barline", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\nC D !<(! | E F !<)! G |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const crescendos = blocksOfType(blocks, "crescendo");
        expect(crescendos).toHaveLength(1);
        expect(
            insideClamp(blocks, crescendos[0]).filter(b => blockName(b) === "newnote")
        ).toHaveLength(2);
    });

    test.each([
        ["<", "crescendo", "|:"],
        [">", "decrescendo", ":|:"]
    ])("keeps a %s start on a repeat bar", async (mark, type, bar) => {
        const tune = ABCJS.parseOnly(
            `X:1\nL:1/4\nK:C\nC D !${mark}(! ${bar} E F !${mark})! G :|\n`
        )[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);
        const clamps = blocksOfType(blocks, type);
        expect(clamps).toHaveLength(1);
        expect(insideClamp(blocks, clamps[0]).filter(b => blockName(b) === "newnote")).toEqual(
            blocksOfType(blocks, "newnote").slice(2, 4)
        );
    });

    test.each([
        ["!p! !<(! C D |\nE F !<)! G |", "crescendo", 10],
        ["!f! !>(! C D |\nE F !>)! G |", "decrescendo", -10],
        ["(C !<(! D E) F !<)! G |", "crescendo", 10]
    ])("scopes the continued ramp to the remaining notes in %s", async (body, type, offset) => {
        const blocks = await parseAndCapture(ABCJS.parseOnly(`X:1\nL:1/4\nK:C\n${body}\n`)[0]);
        expectLoadable(blocks);
        const [first, continuation] = blocksOfType(blocks, type);
        const [volume] = blocksOfType(blocks, "setsynthvolume2");
        expect(volume).toBeDefined();
        expect(volume[4][3]).toBe(continuation[0]);
        expect(first[4][0]).not.toBe(volume[0]);
        const sum = blocks[volume[4][2]];
        expect(sum[1]).toBe("plus");
        const current = blocks[sum[4][1]];
        expect(current[1]).toBe("synthvolumefactor");
        expect(blocks[current[4][1]][1]).toEqual(blocks[volume[4][1]][1]);
        expect(blocks[sum[4][2]][1]).toEqual(["number", { value: offset }]);
        expect(blocks[continuation[4][3]][4][1]).toBeNull();
        expect(blocks[volume[4][4]][4][1]).toBe(blocksOfType(blocks, "newnote").at(-1)[0]);
    });

    test("continues a hairpin across staff lines", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!<(! C D |\nE F !<)! G |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        const crescendos = blocksOfType(blocks, "crescendo");
        expect(crescendos).toHaveLength(2);
        expect(
            insideClamp(blocks, crescendos[0]).filter(b => blockName(b) === "newnote")
        ).toHaveLength(2);
        expect(
            insideClamp(blocks, crescendos[1]).filter(b => blockName(b) === "newnote")
        ).toHaveLength(2);
    });

    test("ignores an empty hairpin with no notes inside", async () => {
        const tune = ABCJS.parseOnly("X:1\nL:1/4\nK:C\n!<(! !<)! C |\n")[0];
        const blocks = await parseAndCapture(tune);
        expectLoadable(blocks);

        expect(blocksOfType(blocks, "crescendo")).toHaveLength(0);
        expect(blocksOfType(blocks, "newnote")).toHaveLength(1);
    });
});
