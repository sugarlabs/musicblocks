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

global.GCD = require("../../utils/utils-logic.js").GCD;

const { setupActivityMxmlParser } = require("../mxml-parser.js");

// Globals in the browser (js/utils/musicutils-constants.js); the drum-name
// lookup reads them.
const { DRUM_MIDI_MAP, REVERSE_DRUM_MIDI_MAP } = require("../../utils/musicutils-constants.js");

global.DRUM_MIDI_MAP = DRUM_MIDI_MAP;
global.REVERSE_DRUM_MIDI_MAP = REVERSE_DRUM_MIDI_MAP;
global._ = jest.fn(str => str);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create a minimal activity instance with a spy on loadNewBlocks. */
function makeActivity() {
    const activity = {
        errorMsg: jest.fn(),
        blocks: {
            loadNewBlocks: jest.fn(() => 42)
        }
    };
    setupActivityMxmlParser(activity);
    return activity;
}

/**
 * Returns the flat block array passed to loadNewBlocks after calling parseMXML.
 * Asserts that loadNewBlocks was called exactly once, so a parse failure that
 * never reaches loadNewBlocks fails loudly here instead of being misread as
 * "zero blocks".
 */
async function parseAndCapture(xml) {
    const activity = makeActivity();
    await activity.parseMXML(xml);
    expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
    return { blocks: activity.blocks.loadNewBlocks.mock.calls[0][0], activity };
}

const blockName = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

test.each([
    ["abc-parser.js", "mxml-parser.js"],
    ["mxml-parser.js", "abc-parser.js"]
])("keeps ABC and MusicXML key helpers separate when loading %s then %s", (first, second) => {
    const vm = require("vm");
    const context = vm.createContext({});
    for (const filename of [first, second]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", filename), "utf8"), context);
    }
    expect(vm.runInContext("_createKeyBlocks.length", context)).toBe(4);
    expect(
        vm.runInContext("_createMxmlKeyBlocks(1, {root: 'G', mode: 'major'}, 0).length", context)
    ).toBe(3);
    expect(vm.runInContext("_createMeterBlocks.length", context)).toBe(4);
    expect(
        vm.runInContext("_createMxmlMeterBlocks(1, {beats: 3, beatType: 4}, 0).length", context)
    ).toBe(6);
});

test("imports an in-score key change before the next note", async () => {
    const xml = `<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure><measure number="2"><attributes><key><fifths>1</fifths></key></attributes><note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>`;
    const { blocks } = await parseAndCapture(xml);
    const keys = blocks.filter(block => blockName(block) === "setkey2");
    expect(keys).toHaveLength(2);
    const key = keys[1];
    expect(blocks[key[4][1]][1][1].value).toBe("G");
    expect(blockName(blocks[key[4][3]])).toBe("newnote");
    expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    expect(findPositionMismatches(blocks)).toEqual([]);
});

test.each([
    ["no key", "<divisions>1</divisions>"],
    ["blank fifths", "<key><fifths> </fifths></key>"],
    ["unmapped fifths", "<key><fifths>99</fifths></key>"]
])("keeps the current key after attributes with %s", async (_, attributes) => {
    const xml = `<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>1</fifths></key></attributes><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></measure><measure number="2"><attributes>${attributes}</attributes><note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></measure></part></score-partwise>`;
    const { blocks } = await parseAndCapture(xml);
    const keys = blocks.filter(block => blockName(block) === "setkey2");
    expect(keys).toHaveLength(1);
    expect(blocks[keys[0][4][1]][1][1].value).toBe("G");
    expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    expect(findPositionMismatches(blocks)).toEqual([]);
});

test("preserves a tied note across a key change and places the change before the next note", async () => {
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="start"/></note></measure><measure number="2"><attributes><key><fifths>1</fifths></key></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/></note><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></measure></part></score-partwise>`;
    const { blocks } = await parseAndCapture(xml);
    expect(noteValues(blocks)).toEqual([
        [1, 2],
        [1, 4]
    ]);
    const notes = blocks.filter(block => blockName(block) === "newnote");
    const keys = blocks.filter(block => blockName(block) === "setkey2");
    expect(keys).toHaveLength(2);
    expect(keys[1][4][3]).toBe(notes[1][0]);
    expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    expect(findPositionMismatches(blocks)).toEqual([]);
});

test("preserves lyrics and the new key when a tie crosses a key change", async () => {
    const xml = `<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="start"/><lyric><text>held</text></lyric></note></measure><measure number="2"><attributes><key><fifths>1</fifths></key></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/></note><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><lyric><text>next</text></lyric></note></measure></part></score-partwise>`;
    const { blocks } = await parseAndCapture(xml);
    expect(noteValues(blocks)).toEqual([
        [1, 2],
        [1, 4]
    ]);
    expect(lyricTexts(blocks)).toEqual(["held", "next"]);
    const keys = blocks.filter(block => blockName(block) === "setkey2");
    const notes = blocks.filter(block => blockName(block) === "newnote");
    expect(keys).toHaveLength(2);
    expect(blocks[keys[1][4][1]][1][1].value).toBe("G");
    expect(keys[1][4][3]).toBe(notes[1][0]);
    expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    expect(findPositionMismatches(blocks)).toEqual([]);
});

test("resets the key at the start of each pass through a repeat", async () => {
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key></attributes><barline location="left"><repeat direction="forward"/></barline><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></measure><measure number="2"><attributes><key><fifths>1</fifths></key></attributes><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note><barline location="right"><repeat direction="backward"/></barline></measure></part></score-partwise>`;
    const { blocks } = await parseAndCapture(xml);
    const repeat = blocks.find(block => blockName(block) === "repeat");
    const reset = blocks[repeat[4][2]];
    expect(blockName(reset)).toBe("setkey2");
    expect(blocks[reset[4][1]][1][1].value).toBe("C");
    expect(blocks.filter(block => blockName(block) === "setkey2")).toHaveLength(3);
    expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    expect(findPositionMismatches(blocks)).toEqual([]);
});

/**
 * Mirrors the integrity check Blocks.adjustDocks() performs: for every
 * non-null connection A -> B, block B must list A among its own connections.
 * (Same helper shape as js/__tests__/midi.test.js's findUnreciprocatedConnections.)
 */
function findUnreciprocatedConnections(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    const broken = [];
    blocks.forEach(block => {
        const [index, , , , connections] = block;
        (connections || []).forEach((target, dock) => {
            if (target === null || target === undefined) return;
            const other = byIndex.get(target);
            if (other === undefined) {
                broken.push(
                    `${blockName(block)}(${index}).connections[${dock}] -> missing block ${target}`
                );
                return;
            }
            if (!(other[4] || []).includes(index)) {
                broken.push(
                    `${blockName(block)}(${index}).connections[${dock}] -> ` +
                        `${blockName(other)}(${target}), which does not connect back`
                );
            }
        });
    });
    return broken;
}

/**
 * Blocks.loadNewBlocks() (js/blocks.js, _makeNewBlockWithConnections) resolves
 * every connection by adding it to the array's own position --
 * `connections[c] + blockOffset` -- it never reads a block's own [0] id back
 * out of the data at all. findUnreciprocatedConnections() above checks id-based
 * graph consistency, which is necessary but not sufficient: a block whose
 * array position doesn't match its own embedded id can still pass that check
 * while loading completely wrong (a connection written as "14" resolves to
 * whatever sits at array position 14, regardless of which block claims id 14).
 * This checks the invariant the loader actually depends on.
 */
function findPositionMismatches(blocks) {
    return blocks
        .map((block, position) =>
            block[0] !== position ? `position ${position} has id ${block[0]}` : null
        )
        .filter(Boolean);
}

/** The [numerator, denominator] value of a newnote block in `blocks`. */
function noteValueOf(blocks, newnoteBlock) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    const divide = byIndex.get(newnoteBlock[4][1]);
    return [byIndex.get(divide[4][1])[1][1].value, byIndex.get(divide[4][2])[1][1].value];
}

/** Every newnote block's [numerator, denominator] value, in block-array order. */
function noteValues(blocks) {
    return blocks.filter(b => blockName(b) === "newnote").map(b => noteValueOf(blocks, b));
}

/** Every pitch block's {name, octave}, in block-array order. */
function pitches(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    return blocks
        .filter(b => blockName(b) === "pitch")
        .map(b => ({
            name: byIndex.get(b[4][1])[1][1].value,
            octave: byIndex.get(b[4][2])[1][1].value
        }));
}

/** Every playdrum block's drum name, in block-array order. */
function drumNames(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    return blocks
        .filter(b => blockName(b) === "playdrum")
        .map(b => byIndex.get(b[4][1])[1][1].value);
}

/**
 * Every lyric print's text, in block-array order. A lyric print is chained
 * off a note's vspace -- possibly through earlier verses' prints -- rather
 * than hanging off the preamble's "start".
 */
function lyricTexts(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    const lyrics = [];
    for (const vspace of blocks.filter(b => blockName(b) === "vspace")) {
        let next = byIndex.get(vspace[4][1]);
        while (next && blockName(next) === "print") {
            lyrics.push(byIndex.get(next[4][1])[1][1].value);
            next = byIndex.get(next[4][2]);
        }
    }
    return lyrics;
}

const LYRIC = (text, { verse = null, syllabic = null, extra = "" } = {}) =>
    `<lyric${verse === null ? "" : ` number="${verse}"`}>${extra}${
        syllabic === null ? "" : `<syllabic>${syllabic}</syllabic>`
    }<text>${text}</text></lyric>`;

const SIMPLE_NOTE = (step, octave, type, opts = "") =>
    `<note><pitch><step>${step}</step>${opts}<octave>${octave}</octave></pitch><duration>1</duration><type>${type}</type></note>`;

const scorePartwise = (measuresXml, attributesXml = "<divisions>8</divisions>") =>
    `<score-partwise><part id="P1"><measure number="1"><attributes>${attributesXml}</attributes>${measuresXml}</measure></part></score-partwise>`;

// ---------------------------------------------------------------------------

describe("Test 1: A single pitched note", () => {
    it("builds a newnote/pitch chain with the right value, name and octave", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("connects the note's top dock to settimbre, and settimbre's third dock to the note", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        const settimbre = blocks.find(b => blockName(b) === "settimbre");
        const newnote = blocks.find(b => blockName(b) === "newnote");
        expect(newnote[4][0]).toBe(settimbre[0]);
        expect(settimbre[4][2]).toBe(newnote[0]);
    });

    it("wraps a staccato-marked note in one newstaccato block", async () => {
        const note =
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration>" +
            "<type>quarter</type><notations><articulations><staccato/></articulations></notations></note>";
        const { blocks } = await parseAndCapture(scorePartwise(note));
        const staccatos = blocks.filter(b => blockName(b) === "newstaccato");
        const newnotes = blocks.filter(b => blockName(b) === "newnote");
        expect(newnotes).toHaveLength(1);
        expect(staccatos).toHaveLength(1);

        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const staccatoVspace = byIndex.get(staccatos[0][4][2]);

        expect(blockName(byIndex.get(staccatoVspace[4][1]))).toBe("newnote");
        expect(newnotes[0][4][0]).toBe(staccatoVspace[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("connects the staccato wrapper to a following ordinary note", async () => {
        const staccatoNote =
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration>" +
            "<type>quarter</type><notations><articulations><staccato/></articulations></notations></note>";
        const { blocks } = await parseAndCapture(
            scorePartwise(staccatoNote + SIMPLE_NOTE("D", 4, "quarter"))
        );
        const staccato = blocks.find(block => blockName(block) === "newstaccato");
        const newnotes = blocks.filter(block => blockName(block) === "newnote");
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const staccatoVspace = byIndex.get(staccato[4][2]);
        const innerNoteId = staccatoVspace[4][1];
        const outerHidden = byIndex.get(staccato[4][3]);
        const followingNote = newnotes.find(block => block[0] !== innerNoteId);

        expect(newnotes).toHaveLength(2);
        expect(blockName(byIndex.get(innerNoteId))).toBe("newnote");
        expect(blockName(byIndex.get(outerHidden[4][1]))).toBe("newnote");
        expect(followingNote[4][0]).toBe(outerHidden[0]);
        expect(outerHidden[4][0]).toBe(staccato[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("returns loadNewBlocks's own token so callers can track this load's completion", async () => {
        const activity = makeActivity();
        const result = await activity.parseMXML(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        expect(result).toBe(activity.blocks.loadNewBlocks.mock.results[0].value);
    });
});

describe("Test 2: Rests", () => {
    it("builds a rest2 block for an explicit <rest/>", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise("<note><rest/><duration>8</duration><type>quarter</type></note>")
        );

        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
        expect(blocks.filter(b => blockName(b) === "pitch")).toHaveLength(0);
    });

    it("reads a whole-measure rest's length from <duration>, not its whole-note <type>", async () => {
        // PhotoScore writes a 3/4 bar's rest this way; reading <type> made it four beats.
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<note><rest measure="yes"/><duration>24</duration><type>whole</type></note>' +
                    SIMPLE_NOTE("C", 4, "quarter"),
                "<divisions>8</divisions><time><beats>3</beats><beat-type>4</beat-type></time>"
            )
        );

        expect(noteValues(blocks)).toEqual([
            [24, 32],
            [1, 4]
        ]);
    });

    it.each([
        ["no <duration>", ""],
        ["an empty <duration>", "<duration></duration>"],
        ["a non-numeric <duration>", "<duration>abc</duration>"],
        ["a zero <duration>", "<duration>0</duration>"]
    ])("keeps <type> for a whole-measure rest with %s", async (_label, durationXml) => {
        const { blocks } = await parseAndCapture(
            scorePartwise(`<note><rest measure="yes"/>${durationXml}<type>whole</type></note>`)
        );

        expect(noteValues(blocks)).toEqual([[1, 1]]);
    });

    it("treats a <note> with neither <pitch> nor <rest/> as a rest rather than crashing", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise("<note><duration>8</duration><type>quarter</type></note>")
        );

        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
    });
});

describe("Test 3: Accidentals", () => {
    it.each([
        ["0", "F"],
        ["1", "F♯"],
        ["1.0", "F♯"],
        ["+1", "F♯"],
        ["-1", "F♭"],
        ["2", "F𝄪"],
        ["-2", "F𝄫"]
    ])("maps alter %s to %s", async (alter, expectedName) => {
        const { blocks } = await parseAndCapture(
            scorePartwise(SIMPLE_NOTE("F", 4, "quarter", `<alter>${alter}</alter>`))
        );

        expect(pitches(blocks)).toEqual([{ name: expectedName, octave: 4 }]);
    });
});

describe("Test 4: Note values from <type> and <dot>", () => {
    it.each([
        ["whole", 0, [1, 1]],
        ["half", 0, [1, 2]],
        ["quarter", 0, [1, 4]],
        ["eighth", 0, [1, 8]],
        ["16th", 0, [1, 16]],
        ["quarter", 1, [3, 8]],
        ["eighth", 2, [7, 32]]
    ])("%s note with %i dot(s) is %j", async (type, dotCount, expected) => {
        const dots = "<dot/>".repeat(dotCount);
        const { blocks } = await parseAndCapture(
            scorePartwise(
                `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>${type}</type>${dots}</note>`
            )
        );

        expect(noteValues(blocks)).toEqual([expected]);
    });
});

describe("Test 5: Duration/divisions fallback when <type> is absent", () => {
    it("reads a plain quarter note from duration == divisions, with no <type> at all", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                "<note><pitch><step>D</step><octave>4</octave></pitch><duration>8</duration></note>",
                "<divisions>8</divisions>"
            )
        );

        // duration(8) / (divisions(8) * 4) == 8/32, the same reducible fraction
        // the "divide" block itself resolves to 1/4 at runtime.
        expect(noteValues(blocks)).toEqual([[8, 32]]);
    });

    it("falls back to a quarter note when both <type> and <duration> are missing", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise("<note><pitch><step>D</step><octave>4</octave></pitch></note>")
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
    });

    it("falls back safely when finite divisions overflow the computed denominator", async () => {
        const hugeDivisions = `1${"0".repeat(308)}`;

        const { blocks } = await parseAndCapture(
            scorePartwise(
                "<note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration></note>",
                `<divisions>${hugeDivisions}</divisions>`
            )
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
    });

    it("falls back safely when the computed duration underflows to zero", async () => {
        const tinyDuration = `0.${"0".repeat(308)}1`;
        const hugeDivisions = `1${"0".repeat(307)}`;

        const { blocks } = await parseAndCapture(
            scorePartwise(
                `<note><pitch><step>D</step><octave>4</octave></pitch>` +
                    `<duration>${tinyDuration}</duration></note>`,
                `<divisions>${hugeDivisions}</divisions>`
            )
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
    });
});

describe("Test 6: Multiple notes chain correctly", () => {
    it("keeps every newnote's prev pointing at the previous note's hidden spacer", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") +
                    SIMPLE_NOTE("D", 4, "quarter") +
                    "<note><rest/><duration>1</duration><type>quarter</type></note>" +
                    SIMPLE_NOTE("E", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "E", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);

        const newnotes = blocks.filter(b => blockName(b) === "newnote");
        // The preamble's own hidden block is settimbre's flow-next, not a note's
        // trailing spacer; exclude it by that relationship, not a hardcoded id --
        // the preamble's exact block count has already changed across PRs once.
        const settimbre = blocks.find(b => blockName(b) === "settimbre");
        const hiddens = blocks.filter(b => blockName(b) === "hidden" && b[0] !== settimbre[4][3]);
        expect(newnotes[1][4][0]).toBe(hiddens[0][0]);
        expect(newnotes[2][4][0]).toBe(hiddens[1][0]);
        expect(newnotes[3][4][0]).toBe(hiddens[2][0]);
        // The last note's trailing hidden spacer has no next block.
        expect(hiddens[hiddens.length - 1][4][1]).toBeNull();
    });

    it("carries an updated <divisions> across measures (no <type>, so duration/divisions is what's being tested)", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>4</divisions></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note>" +
            "</measure>" +
            '<measure number="2"><attributes><divisions>8</divisions></attributes>' +
            "<note><pitch><step>D</step><octave>4</octave></pitch><duration>8</duration></note>" +
            "</measure>" +
            "</part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        // Both notes are a quarter note (duration == divisions in both measures),
        // but at each measure's own divisions value: 4/16 and 8/32 respectively,
        // not 4/16 twice -- proving divisions was re-read for the second measure.
        expect(noteValues(blocks)).toEqual([
            [4, 16],
            [8, 32]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 7: Chords and voices within a part", () => {
    const CHORD_NOTE = (step, octave, opts = "") =>
        `<note><chord/><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>1</duration>${opts}<type>quarter</type></note>`;

    it("imports every note of a chord into one note block", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") +
                    CHORD_NOTE("E", 4) +
                    CHORD_NOTE("G", 4) +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "E", octave: 4 },
            { name: "G", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);

        // The chord's pitches are chained inside the first newnote's clamp.
        const byId = new Map(blocks.map(block => [block[0], block]));
        const [c, e, g] = blocks.filter(b => blockName(b) === "pitch");
        expect(byId.get(c[4][0])[1]).toBe("vspace");
        expect([c[4][3], e[4][0], e[4][3], g[4][0], g[4][3]]).toEqual([
            e[0],
            c[0],
            g[0],
            e[0],
            null
        ]);
    });

    it("plays drums struck together as one note with a playdrum each", async () => {
        const { blocks } = await parseAndCapture(
            '<score-partwise><part-list><score-part id="D1">' +
                '<score-instrument id="D1-K"><instrument-name>kick drum</instrument-name></score-instrument>' +
                '<score-instrument id="D1-H"><instrument-name>hi hat</instrument-name></score-instrument>' +
                "</score-part></part-list>" +
                '<part id="D1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
                '<note><unpitched><display-step>F</display-step><display-octave>4</display-octave></unpitched><duration>1</duration><instrument id="D1-K"/><type>quarter</type></note>' +
                '<note><chord/><unpitched><display-step>G</display-step><display-octave>5</display-octave></unpitched><duration>1</duration><instrument id="D1-H"/><type>quarter</type></note>' +
                "</measure></part></score-partwise>"
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(drumNames(blocks)).toEqual(["kick drum", "hi hat"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("ties a chord to the same chord, and not to a different one", async () => {
        const TIE_START = '<tie type="start"/>';
        const TIE_STOP = '<tie type="stop"/>';
        const note = (step, tie) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration>${tie}<type>quarter</type></note>`;
        const { blocks } = await parseAndCapture(
            scorePartwise(
                note("C", TIE_START) +
                    CHORD_NOTE("E", 4, TIE_START) +
                    note("C", TIE_STOP) +
                    CHORD_NOTE("E", 4, TIE_STOP) +
                    note("C", TIE_START) +
                    CHORD_NOTE("E", 4, TIE_START) +
                    note("C", TIE_STOP) +
                    CHORD_NOTE("F", 4, TIE_STOP)
            )
        );

        // C+E tied to C+E is one half note; C+E "tied" to C+F is two notes.
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4],
            [1, 4]
        ]);
    });

    it("ties a chord to the same chord written in another order", async () => {
        const note = (step, tie) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration>${tie}<type>quarter</type></note>`;
        const { blocks } = await parseAndCapture(
            scorePartwise(
                note("C", '<tie type="start"/>') +
                    CHORD_NOTE("E", 4, '<tie type="start"/>') +
                    note("E", '<tie type="stop"/>') +
                    CHORD_NOTE("C", 4, '<tie type="stop"/>')
            )
        );

        expect(noteValues(blocks)).toEqual([[1, 2]]);
    });

    it("keeps one of a pitch doubled inside a chord, wherever it repeats", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(SIMPLE_NOTE("C", 4, "quarter") + CHORD_NOTE("E", 4) + CHORD_NOTE("C", 4))
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "E", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("imports both voices separated by <backup> as simultaneous turtles", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "quarter") +
                "<backup><duration>1</duration></backup>" +
                SIMPLE_NOTE("G", 3, "quarter")
        );

        const { blocks } = await parseAndCapture(xml);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "G", octave: 3 }
        ]);
        expect(blocks.filter(b => blockName(b) === "start")).toHaveLength(2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps chord members together when splitting simultaneous voices", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "quarter") +
                CHORD_NOTE("E", 4) +
                "<backup><duration>1</duration></backup>" +
                SIMPLE_NOTE("G", 3, "quarter") +
                CHORD_NOTE("B", 3)
        );

        const { blocks } = await parseAndCapture(xml);
        expect(blocks.filter(b => blockName(b) === "start")).toHaveLength(2);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "E", octave: 4 },
            { name: "G", octave: 3 },
            { name: "B", octave: 3 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("applies score tempo changes to both voices after splitting a part", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>4</divisions></attributes>' +
            '<direction><sound tempo="60"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "<backup><duration>4</duration></backup>" +
            SIMPLE_NOTE("E", 4, "quarter") +
            '</measure><measure number="2"><direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "<backup><duration>4</duration></backup>" +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([60, 120, 60, 120]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "E", octave: 4 },
            { name: "F", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a later voice aligned when it enters in the second measure", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>4</divisions></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type><voice>1</voice></note>" +
            '</measure><measure number="2">' +
            "<note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type><voice>1</voice></note>" +
            "<backup><duration>4</duration></backup>" +
            "<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type><voice>2</voice></note>" +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "E", octave: 4 }
        ]);
        expect(blocks.filter(b => blockName(b) === "start")).toHaveLength(2);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [4, 16],
            [1, 4]
        ]);
    });

    it("keeps a voice's <forward> gap and does not count grace notes as time", async () => {
        const xml = scorePartwise(
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type><voice>1</voice></note>" +
                "<note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type><voice>1</voice></note>" +
                "<backup><duration>8</duration></backup>" +
                "<forward><duration>4</duration></forward>" +
                "<note><grace/><pitch><step>F</step><octave>4</octave></pitch><voice>2</voice></note>" +
                "<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type><voice>2</voice></note>",
            "<divisions>4</divisions>"
        );

        const { blocks } = await parseAndCapture(xml);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "E", octave: 4 }
        ]);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [4, 16],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 8: Title and meter extraction", () => {
    it("reads the title from <work><work-title>", async () => {
        const xml =
            "<score-partwise><work><work-title>My Tune</work-title></work>" +
            '<part id="P1"><measure number="1">' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const text = blocks.find(b => blockName(b) === "text" && b[0] === 2);
        expect(text[1][1].value).toBe("My Tune");
    });

    it("falls back to <movement-title>, then to a default, when <work-title> is absent", async () => {
        const withMovement =
            "<score-partwise><movement-title>Movement One</movement-title>" +
            '<part id="P1"><measure number="1">' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";
        const { blocks: b1 } = await parseAndCapture(withMovement);
        expect(b1.find(b => b[0] === 2)[1][1].value).toBe("Movement One");

        const withNeither = scorePartwise(SIMPLE_NOTE("C", 4, "quarter"));
        const { blocks: b2 } = await parseAndCapture(withNeither);
        expect(b2.find(b => b[0] === 2)[1][1].value).toBe("title");
    });

    it("reads a non-default time signature into the meter block", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "quarter"),
            "<divisions>8</divisions><time><beats>3</beats><beat-type>8</beat-type></time>"
        );

        const { blocks } = await parseAndCapture(xml);
        const meter = blocks.find(b => blockName(b) === "meter");
        const numBlock = blocks.find(b => b[0] === meter[4][1]);
        const divide = blocks.find(b => b[0] === meter[4][2]);
        expect(numBlock[1][1].value).toBe(3);
        const denBlock = blocks.find(b => b[0] === divide[4][2]);
        expect(denBlock[1][1].value).toBe(8);
    });

    it.each([
        ["3+2", "8", 5, 8],
        ["2+2+3", "8", 7, 8],
        [" 3 + 2 ", "8", 5, 8],
        ["1", "4", 1, 4],
        ["16", "4", 16, 4],
        ["17", "4", 4, 4],
        ["8+9", "4", 4, 4],
        ["3.5", "4", 4, 4],
        ["1.5+2", "4", 4, 4],
        ["1.5+1.5", "4", 4, 4],
        ["x", "4", 4, 4],
        ["3+", "8", 4, 8],
        ["+3", "8", 4, 8],
        ["3++2", "8", 4, 8],
        ["", "4", 4, 4],
        ["3", "0", 3, 4],
        ["3", "2.5", 3, 4]
    ])(
        "reads <beats>%s</beats><beat-type>%s</beat-type> as %i/%i",
        async (beatsText, beatTypeText, beats, beatType) => {
            const xml = scorePartwise(
                SIMPLE_NOTE("C", 4, "eighth"),
                `<divisions>8</divisions><time><beats>${beatsText}</beats><beat-type>${beatTypeText}</beat-type></time>`
            );

            const { blocks } = await parseAndCapture(xml);
            const meter = blocks.find(b => blockName(b) === "meter");
            const numBlock = blocks.find(b => b[0] === meter[4][1]);
            const divide = blocks.find(b => b[0] === meter[4][2]);
            const denBlock = blocks.find(b => b[0] === divide[4][2]);
            expect(numBlock[1][1].value).toBe(beats);
            expect(denBlock[1][1].value).toBe(beatType);
        }
    );

    it("defaults to 4/4 when no <time> element is present", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        const meter = blocks.find(b => blockName(b) === "meter");
        const numBlock = blocks.find(b => b[0] === meter[4][1]);
        expect(numBlock[1][1].value).toBe(4);
    });

    it("normalizes an initial composite time signature across pairs", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "eighth"),
            "<divisions>8</divisions><time><beats>2</beats><beat-type>4</beat-type><beats>3</beats><beat-type>8</beat-type></time>"
        );

        const { blocks } = await parseAndCapture(xml);
        const meter = blocks.find(b => blockName(b) === "meter");
        const numBlock = blocks.find(b => b[0] === meter[4][1]);
        const divide = blocks.find(b => b[0] === meter[4][2]);
        const denBlock = blocks.find(b => b[0] === divide[4][2]);
        expect(numBlock[1][1].value).toBe(7);
        expect(denBlock[1][1].value).toBe(8);
    });
});

describe("Test 9: Degenerate input guards", () => {
    beforeEach(() => {
        global._.mockClear();
    });

    it("reports an error and does not throw for unparseable XML", async () => {
        const badXml = "not xml at all <<<";
        const expectedDetail = new DOMParser()
            .parseFromString(badXml, "application/xml")
            .querySelector("parsererror").textContent;
        global._.mockImplementationOnce(str => `[tr] ${str}`);
        const activity = makeActivity();
        const result = await activity.parseMXML(badXml);

        expect(global._).toHaveBeenCalledTimes(1);
        expect(global._).toHaveBeenCalledWith("Could not parse the MusicXML file:");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            `[tr] Could not parse the MusicXML file: ${expectedDetail}`
        );
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        // A null return tells project-manager.js's wiring that no block load
        // was started, so it doesn't wait on a "finishedLoading" event that
        // will never come.
        expect(result).toBeNull();
    });

    it("reports an error when the file has no <part>", async () => {
        global._.mockImplementationOnce(str => `[tr] ${str}`);
        const activity = makeActivity();
        const result = await activity.parseMXML("<score-partwise></score-partwise>");

        expect(global._).toHaveBeenCalledTimes(1);
        expect(global._).toHaveBeenCalledWith(
            "Could not find a part to import in this MusicXML file."
        );
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "[tr] Could not find a part to import in this MusicXML file."
        );
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(result).toBeNull();
    });

    it("loads just the preamble, with settimbre's note dock left null, for a part with no notes", async () => {
        const { blocks } = await parseAndCapture(
            '<score-partwise><part id="P1"><measure number="1"></measure></part></score-partwise>'
        );

        expect(blocks.filter(b => blockName(b) === "newnote")).toHaveLength(0);
        const settimbre = blocks.find(b => blockName(b) === "settimbre");
        expect(settimbre[4][2]).toBeNull();
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 10: Round-trips what this project's own exporter writes", () => {
    it("reimports a file produced by js/mxml.js with the right values and pitches", async () => {
        global.frequencyToPitch = require("../../utils/musicutils").frequencyToPitch;
        global.getMidiDrum = () => ({});
        const saveMxmlOutput = require("../../mxml");

        const exported = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        [["C4"], 4, 0, null, null, false, false, null],
                        [["E4"], 4, 0, null, null, false, false, null],
                        [["R"], 8, 0, null, null, false, false, null],
                        [["G5"], 2, 0, null, null, false, false, null]
                    ]
                }
            }
        });

        const { blocks } = await parseAndCapture(exported);

        // The exporter writes <type>, which the parser prefers over dividing the
        // duration by the divisions, so each note comes back as the value it was
        // staged with rather than as a thirty-second-note count.
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [1, 8],
            [1, 2]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "E", octave: 4 },
            { name: "G", octave: 5 }
        ]);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("reimports the tempo the exporter writes with a metronome mark", async () => {
        global.frequencyToPitch = require("../../utils/musicutils").frequencyToPitch;
        global.getMidiDrum = () => ({});
        const saveMxmlOutput = require("../../mxml");

        // 90 beats per dotted quarter: marked as a dotted quarter = 90, played as 135
        // quarter notes per minute.
        const exported = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: ["tempo", 90, "4.", [["C4"], 4, 0, null, null, false, false, null]]
                }
            }
        });
        expect(exported).toContain("<metronome>");

        const { blocks } = await parseAndCapture(exported);
        expect(tempos(blocks)).toEqual([135]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("reimports the printed tempo when two turtles set different tempos at once", async () => {
        global.frequencyToPitch = require("../../utils/musicutils").frequencyToPitch;
        global.getMidiDrum = () => ({});
        const saveMxmlOutput = require("../../mxml");
        const note = pitch => [[pitch], 4, 0, null, null, false, false, null];

        const exported = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: ["tempo", 100, "4", note("C4")],
                    1: ["tempo", 140, "4", note("E4")]
                }
            }
        });

        const { blocks } = await parseAndCapture(exported);
        // Each imported voice gets the tempo the score prints.
        expect(new Set(tempos(blocks))).toEqual(new Set([100]));
    });
});

/** A part's {root, mode} from its setkey2 block. */
function keySignatureOf(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    const setkey2 = blocks.find(b => blockName(b) === "setkey2");
    return {
        root: byIndex.get(setkey2[4][1])[1][1].value,
        mode: byIndex.get(setkey2[4][2])[1][1].value
    };
}

/** Every setkey2 block's {root, mode}, in block-array order (one per part). */
function keySignatures(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    return blocks
        .filter(b => blockName(b) === "setkey2")
        .map(b => ({
            root: byIndex.get(b[4][1])[1][1].value,
            mode: byIndex.get(b[4][2])[1][1].value
        }));
}

/** Every setbpm3 block's quarter-notes-per-minute value, in block-array order. */
function tempos(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    return blocks
        .filter(b => blockName(b) === "setbpm3")
        .map(b => byIndex.get(b[4][1])[1][1].value);
}

/** Every set-synth-volume block's numeric value, in block-array order. */
function synthVolumes(blocks) {
    const byIndex = new Map(blocks.map(block => [block[0], block]));
    return blocks
        .filter(block => blockName(block) === "setsynthvolume")
        .map(block => byIndex.get(block[4][2])[1][1].value);
}

const withKey = (fifths, mode) =>
    `<key><fifths>${fifths}</fifths>${mode ? `<mode>${mode}</mode>` : ""}</key>`;

describe("Test 11: Real key-signature extraction", () => {
    it("defaults to C major when the file has no <key> at all", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        expect(keySignatureOf(blocks)).toEqual({ root: "C", mode: "major" });
    });

    it.each([
        [0, null, "C", "major"],
        [1, null, "G", "major"],
        [-1, null, "F", "major"],
        [7, null, "C♯", "major"],
        [-7, null, "C♭", "major"],
        [0, "minor", "A", "minor"],
        [-3, "minor", "C", "minor"],
        [0, "dorian", "D", "dorian"],
        [-2, "dorian", "C", "dorian"],
        [2, "mixolydian", "A", "mixolydian"],
        [0, "ionian", "C", "major"],
        [-3, "aeolian", "C", "minor"]
    ])("fifths %i, mode %s -> %s %s", async (fifths, mode, expectedRoot, expectedMode) => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter"),
                `<divisions>8</divisions>${withKey(fifths, mode)}`
            )
        );

        expect(keySignatureOf(blocks)).toEqual({ root: expectedRoot, mode: expectedMode });
    });

    it("treats an unrecognized <mode> as a major-offset key, reading <fifths> at face value", async () => {
        // An unrecognized mode name falls back to a 0 fifths-offset (as if it
        // were major) and a "major" mode name -- not a blanket "always C major"
        // regardless of <fifths>, which fifths=3 here would otherwise hide.
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter"),
                `<divisions>8</divisions>${withKey(3, "whatever")}`
            )
        );

        expect(keySignatureOf(blocks)).toEqual({ root: "A", mode: "major" });
    });

    it("falls back to C major when the combination falls outside a sane fifths range", async () => {
        // fifths=7 (C# major territory) with locrian's -5 offset needs a major
        // key at fifths=12, which no reasonable key signature reaches.
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter"),
                `<divisions>8</divisions>${withKey(7, "locrian")}`
            )
        );

        expect(keySignatureOf(blocks)).toEqual({ root: "C", mode: "major" });
    });

    // Regression tests: no file writes a major key this far round the circle
    // of fifths, but a minor (or other non-major) mode legitimately needs
    // majorTonicFifths out here. js/mxml.js's own _MAJOR_FIFTHS carries these
    // same four entries for exactly this reason; _MXML_FIFTHS_TO_MAJOR_TONIC
    // originally only mirrored its -7..7 "a major key could actually use this"
    // subset, silently falling back to C major for every one of these instead.
    it.each([
        [5, "minor", "G♯", "minor"],
        [6, "minor", "D♯", "minor"],
        [7, "minor", "A♯", "minor"],
        [-7, "lydian", "F♭", "lydian"]
    ])(
        "fifths %i, mode %s -> %s %s (extended range)",
        async (fifths, mode, expectedRoot, expectedMode) => {
            const { blocks } = await parseAndCapture(
                scorePartwise(
                    SIMPLE_NOTE("C", 4, "quarter"),
                    `<divisions>8</divisions>${withKey(fifths, mode)}`
                )
            );

            expect(keySignatureOf(blocks)).toEqual({ root: expectedRoot, mode: expectedMode });
        }
    );
});

describe("Test 12: Tempo", () => {
    it("loads correctly ordered: setkey2 reaches setbpm3, not settimbre, when a tempo is present", async () => {
        // Regression test: the tempo segment is appended after
        // settimbre/voicename/hidden in array order despite having lower ids
        // (Blocks.loadNewBlocks() resolves connections by array position, not
        // by matching a block's own [0] id -- see findPositionMismatches).
        // Before the fix, setkey2's connection to the tempo block's id instead
        // resolved to whatever sat at that array *position*, which was settimbre.
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            '<direction><sound tempo="96"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(findPositionMismatches(blocks)).toEqual([]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);

        const setkey2 = blocks.find(b => blockName(b) === "setkey2");
        const next = blocks.find(b => b[0] === setkey2[4][3]);
        expect(blockName(next)).toBe("setbpm3");
    });

    it("omits the setbpm3 block entirely when the file stages no tempo", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        expect(blocks.filter(b => blockName(b) === "setbpm3")).toHaveLength(0);
    });

    it("reads <sound tempo> into a setbpm3 block at 4/4", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            '<direction><sound tempo="96"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([96]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("reads a standard metronome marking into a setbpm3 block", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            "<direction><direction-type><metronome><beat-unit>quarter</beat-unit>" +
            "<per-minute>120</per-minute></metronome></direction-type></direction>" +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([120]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);

        const setkey2 = blocks.find(b => blockName(b) === "setkey2");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");
        const spacer = blocks.find(b => b[0] === tempo[4][3]);
        const settimbre = blocks.find(b => blockName(b) === "settimbre");
        const note = blocks.find(b => blockName(b) === "newnote");
        expect(setkey2[4][3]).toBe(tempo[0]);
        expect(spacer[4][1]).toBe(settimbre[0]);
        expect(settimbre[4][2]).toBe(note[0]);
    });

    it("converts dotted metronome beat units to quarter notes per minute", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            "<direction><direction-type><metronome><beat-unit>eighth</beat-unit>" +
            "<beat-unit-dot/><per-minute>120</per-minute></metronome></direction-type></direction>" +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([90]);
    });

    it.each([
        ["long", 128],
        ["maxima", 256]
    ])("converts a %s metronome beat unit", async (unit, expected) => {
        const xml = scorePartwise(
            `<direction><direction-type><metronome><beat-unit>${unit}</beat-unit>` +
                `<per-minute>8</per-minute></metronome></direction-type></direction>` +
                SIMPLE_NOTE("C", 4, "quarter")
        );
        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([expected]);
    });

    it.each([
        "",
        "<beat-unit>unknown</beat-unit><per-minute>120</per-minute>",
        "<beat-unit>quarter</beat-unit><beat-unit-tied><beat-unit>unknown</beat-unit></beat-unit-tied><per-minute>120</per-minute>",
        "<beat-unit>quarter</beat-unit>",
        ...["0", "-1", "Infinity", "NaN"].map(
            value => `<beat-unit>quarter</beat-unit><per-minute>${value}</per-minute>`
        )
    ])("ignores an invalid metronome marking: %s", async marking => {
        const xml = scorePartwise(
            `<direction><direction-type><metronome>${marking}</metronome></direction-type></direction>` +
                SIMPLE_NOTE("C", 4, "quarter")
        );
        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([]);
    });

    it("keeps a sound tempo when the metronome marking is invalid", async () => {
        const xml = scorePartwise(
            "<direction><direction-type><metronome><beat-unit>unknown</beat-unit>" +
                '</metronome></direction-type><sound tempo="96"/></direction>' +
                SIMPLE_NOTE("C", 4, "quarter")
        );
        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([96]);
    });

    it("preserves fractional metronome tempos", async () => {
        const xml = scorePartwise(
            "<direction><direction-type><metronome><beat-unit>eighth</beat-unit>" +
                "<beat-unit-dot/><per-minute>150</per-minute></metronome></direction-type></direction>" +
                SIMPLE_NOTE("C", 4, "quarter")
        );
        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([112.5]);
    });

    it("includes tied metronome beat units in the quarter-note tempo", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            "<direction><direction-type><metronome><beat-unit>quarter</beat-unit>" +
            "<beat-unit-tied><beat-unit>eighth</beat-unit></beat-unit-tied>" +
            "<per-minute>120</per-minute></metronome></direction-type></direction>" +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([180]);
    });

    it("prefers a valid sound tempo and falls back to a metronome tempo", async () => {
        const metronome =
            "<direction-type><metronome><beat-unit>quarter</beat-unit>" +
            "<per-minute>120</per-minute></metronome></direction-type>";
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>8</divisions></attributes>' +
            `<direction>${metronome}<sound tempo="96"/></direction>` +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2">' +
            `<direction>${metronome}<sound tempo="invalid"/></direction>` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([96, 120]);
    });

    it("applies a playback direction offset to a metronome tempo", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            "<direction><direction-type><metronome><beat-unit>quarter</beat-unit>" +
            "<per-minute>120</per-minute></metronome></direction-type>" +
            '<offset sound="yes">8</offset></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const [cNote, dNote] = blocks.filter(b => blockName(b) === "newnote");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");
        expect(tempos(blocks)).toEqual([120]);
        expect(tempo[4][0]).toBe(cNote[4][3]);
        expect(dNote[4][0]).toBe(tempo[0] + 5);
    });

    it.each([
        ['<sound tempo="120"/>', '<offset sound="yes">8</offset>'],
        ['<sound tempo="120"><offset>8</offset></sound>', '<offset sound="yes">0</offset>'],
        ['<sound tempo="invalid"/>', '<offset sound="yes">8</offset>']
    ])("uses the playback offset with %s", async (sound, offset) => {
        const xml = scorePartwise(
            "<attributes><divisions>8</divisions></attributes>" +
                "<direction><direction-type><metronome><beat-unit>quarter</beat-unit>" +
                "<per-minute>120</per-minute></metronome></direction-type>" +
                offset +
                sound +
                "</direction>" +
                SIMPLE_NOTE("C", 4, "quarter") +
                SIMPLE_NOTE("D", 4, "quarter")
        );
        const { blocks } = await parseAndCapture(xml);
        const [cNote, dNote] = blocks.filter(b => blockName(b) === "newnote");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");
        expect(tempos(blocks)).toEqual([120]);
        expect(tempo[4][0]).toBe(cNote[4][3]);
        expect(dNote[4][0]).toBe(tempo[0] + 5);
    });

    it.each([
        ['<offset sound="no">8</offset>', '<sound tempo="120"/>'],
        ['<offset sound="yes">8</offset>', '<sound tempo="120"><offset>0</offset></sound>']
    ])("does not apply a non-playback or overridden direction offset", async (offset, sound) => {
        const xml = scorePartwise(
            "<attributes><divisions>8</divisions></attributes>" +
                "<direction>" +
                offset +
                sound +
                "</direction>" +
                SIMPLE_NOTE("C", 4, "quarter") +
                SIMPLE_NOTE("D", 4, "quarter")
        );
        const { blocks } = await parseAndCapture(xml);
        const tempo = blocks.find(b => blockName(b) === "setbpm3");
        const setkey = blocks.find(b => blockName(b) === "setkey2");
        expect(tempos(blocks)).toEqual([120]);
        expect(setkey[4][3]).toBe(tempo[0]);
    });

    it("reads a measure-level <sound tempo> into a setbpm3 block", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            '<sound tempo="96"/>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(tempos(blocks)).toEqual([96]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("ignores a direction with no tempo sound element", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            "<direction><direction-type><words>dolce</words></direction-type></direction>" +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(tempos(blocks)).toEqual([]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
    });

    it("scales the setbpm3 value by the time signature's beat type", async () => {
        // MusicXML tempo is always quarter notes per minute; the setbpm3 block
        // counts beats of the project's own time signature (see
        // js/midi.js's finalizeTracks(), which uses the same conversion).
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes>" +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        // 120 quarter notes/min at a 1/8-beat time signature == 240 eighth-beats/min.
        expect(tempos(blocks)).toEqual([240]);
    });

    it("inserts a later tempo change before the following note", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>8</divisions></attributes>' +
            '<direction><sound tempo="60"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const [cNote, dNote] = blocks.filter(b => blockName(b) === "newnote");
        const [, secondTempo] = blocks.filter(b => blockName(b) === "setbpm3");

        expect(tempos(blocks)).toEqual([60, 120]);
        expect(secondTempo[4][0]).toBe(cNote[4][3]);
        expect(dNote[4][0]).toBe(secondTempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("applies a sound offset before inserting a later tempo change", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            '<sound tempo="120"><offset>8</offset></sound>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const [cNote, dNote] = blocks.filter(b => blockName(b) === "newnote");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");

        expect(tempos(blocks)).toEqual([120]);
        expect(tempo[4][0]).toBe(cNote[4][3]);
        expect(dNote[4][0]).toBe(tempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("applies a tempo change from one part to every part", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>8</divisions></attributes>' +
            '<direction><sound tempo="60"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part>" +
            '<part id="P2">' +
            '<measure number="1"><attributes><divisions>8</divisions></attributes>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure>" +
            '<measure number="2">' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const [, , , fNote] = blocks.filter(b => blockName(b) === "newnote");
        const [, , , secondPartTempo] = blocks.filter(b => blockName(b) === "setbpm3");

        expect(tempos(blocks)).toEqual([60, 120, 60, 120]);
        expect(fNote[4][0]).toBe(secondPartTempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a shared tempo change on the same beat after divisions change mid-measure", async () => {
        const firstPart = [
            "<attributes><divisions>8</divisions></attributes>",
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>8</duration></note>",
            "<attributes><divisions>4</divisions></attributes>",
            "<note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration></note>",
            "<forward><duration>4</duration></forward>",
            '<sound tempo="90"/>',
            "<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration></note>"
        ].join("");
        const secondPart = ["F", "G", "A", "B"]
            .map(pitch => SIMPLE_NOTE(pitch, 4, "quarter"))
            .join("");
        const xml =
            '<score-partwise version="4.0"><part-list>' +
            '<score-part id="P1"><part-name>First</part-name></score-part>' +
            '<score-part id="P2"><part-name>Second</part-name></score-part>' +
            '</part-list><part id="P1"><measure number="1">' +
            firstPart +
            '</measure></part><part id="P2"><measure number="1">' +
            secondPart +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const tempoBlocks = blocks.filter(b => blockName(b) === "setbpm3");
        expect(tempos(blocks)).toEqual([90, 90]);
        expect(notes[3][4][0]).toBe(tempoBlocks[0][0] + 5);
        expect(notes[7][4][0]).toBe(tempoBlocks[1][0] + 5);
        expect(
            noteValues(blocks).map(([numerator, denominator]) => numerator / denominator)
        ).toEqual(Array(8).fill(1 / 4));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps quarter notes and tempo aligned after a divisions change in voice two", async () => {
        const note = (voice, duration) =>
            `<note><rest/><duration>${duration}</duration><voice>${voice}</voice></note>`;
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>4</divisions></attributes>" +
            note(1, 4).repeat(2) +
            "<backup><duration>8</duration></backup>" +
            note(2, 4) +
            "<attributes><divisions>8</divisions></attributes>" +
            note(2, 8) +
            '</measure><measure number="2">' +
            note(1, 8) +
            '<sound tempo="90"/>' +
            note(1, 8) +
            "<backup><duration>16</duration></backup>" +
            note(2, 8).repeat(2) +
            "</measure></part></score-partwise>";
        const { blocks } = await parseAndCapture(xml);
        expect(noteValues(blocks).map(([n, d]) => n / d)).toEqual(Array(8).fill(0.25));
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const changes = blocks.filter(b => blockName(b) === "setbpm3");
        expect(changes).toHaveLength(2);
        changes.forEach((change, i) => expect(notes[4 * i + 3][4][0]).toBe(change[0] + 5));
    });

    it("applies divisions from their position in the measure and carries them forward", async () => {
        const pitch = (step, duration) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${duration}</duration></note>`;
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>4</divisions></attributes>" +
            pitch("C", 4) +
            '</measure><measure number="2">' +
            pitch("D", 4) +
            "<attributes><divisions>8</divisions></attributes>" +
            pitch("E", 8) +
            '</measure><measure number="3">' +
            pitch("F", 8) +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(
            noteValues(blocks).map(([numerator, denominator]) => numerator / denominator)
        ).toEqual(Array(4).fill(1 / 4));
    });

    it("does not leave tempo-only blocks for a part with no notes", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>8</divisions></attributes>' +
            '<direction><sound tempo="60"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part>" +
            '<part id="P2"><measure number="1"><attributes><divisions>8</divisions></attributes></measure>' +
            '<measure number="2"></measure></part></score-partwise>';

        const { blocks } = await parseAndCapture(xml);

        // The empty part still has the shared initial tempo in its preamble,
        // but it must not receive the later, unreachable tempo change.
        expect(tempos(blocks)).toEqual([60, 120, 60]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("uses the last tempo direction before the first note", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            '<direction><sound tempo="60"/></direction>' +
            '<direction><sound tempo="80"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(tempos(blocks)).toEqual([80]);
    });

    it("ignores a non-positive or non-numeric tempo rather than staging a bad value", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1">' +
            "<attributes><divisions>8</divisions></attributes>" +
            '<direction><sound tempo="0"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(blocks.filter(b => blockName(b) === "setbpm3")).toHaveLength(0);
    });
});

describe("Test 13: Dynamic markings", () => {
    const dynamic = marking =>
        `<direction><direction-type><dynamics><${marking}/></dynamics></direction-type></direction>`;
    const noteDynamic = marking => `<notations><dynamics><${marking}/></dynamics></notations>`;

    it("places each supported dynamic's synth-volume block before its following note", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                dynamic("p") +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    dynamic("f") +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(synthVolumes(blocks)).toEqual([35, 80]);
        const volumeBlocks = blocks.filter(block => blockName(block) === "setsynthvolume");
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        expect(blockName(byIndex.get(volumeBlocks[0][4][3]))).toBe("newnote");
        expect(blockName(byIndex.get(volumeBlocks[1][4][3]))).toBe("newnote");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("places a note-attached dynamic's synth-volume block before that note", async () => {
        const noteWithDynamic =
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>quarter</type>" +
            noteDynamic("f") +
            "</note>";
        const { blocks } = await parseAndCapture(scorePartwise(noteWithDynamic));

        expect(synthVolumes(blocks)).toEqual([80]);
        const volumeBlock = blocks.find(block => blockName(block) === "setsynthvolume");
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        expect(blockName(byIndex.get(volumeBlock[4][3]))).toBe("newnote");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("uses a supported dynamic after an unsupported note-attached marking", async () => {
        const xml =
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><notations><dynamics><sfz/></dynamics><dynamics><p/></dynamics></notations></note>";
        const { blocks } = await parseAndCapture(scorePartwise(xml));
        expect(synthVolumes(blocks)).toEqual([35]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("imports the note-attached dynamics example", async () => {
        const fixture = path.join(
            __dirname,
            "../../../cypress/fixtures/mxml-note-dynamics.musicxml"
        );
        const { blocks } = await parseAndCapture(fs.readFileSync(fixture, "utf8"));
        expect(synthVolumes(blocks)).toEqual([35, 80]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("imports common dynamics from the committed MusicXML fixture", async () => {
        const fixturePath = path.join(__dirname, "fixtures", "dynamics.musicxml");
        const { blocks } = await parseAndCapture(fs.readFileSync(fixturePath, "utf8"));

        expect(synthVolumes(blocks)).toEqual([35, 80]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
    });

    it.each([
        ["pp", 20],
        ["p", 35],
        ["mp", 50],
        ["mf", 65],
        ["f", 80],
        ["ff", 100]
    ])("maps %s to synth volume %i", async (marking, volume) => {
        const { blocks } = await parseAndCapture(
            scorePartwise(dynamic(marking) + SIMPLE_NOTE("C", 4, "quarter"))
        );

        expect(synthVolumes(blocks)).toEqual([volume]);
    });

    it("ignores an unsupported dynamic marking without creating a volume block", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(dynamic("sfz") + SIMPLE_NOTE("C", 4, "quarter"))
        );

        expect(synthVolumes(blocks)).toEqual([]);
    });

    it("keeps a dynamic marking inside a repeated section connected to its note", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<barline><repeat direction="forward"/></barline>' +
                    dynamic("mf") +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    '<barline><repeat direction="backward"/></barline>'
            )
        );

        expect(synthVolumes(blocks)).toEqual([65]);
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const repeat = blocks.find(block => blockName(block) === "repeat");
        expect(repeat).toBeDefined();
        expect(blockName(byIndex.get(repeat[4][2]))).toBe("setsynthvolume");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps consecutive dynamic markings in document order", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(dynamic("p") + dynamic("f") + SIMPLE_NOTE("C", 4, "quarter"))
        );

        const volumeBlocks = blocks.filter(block => blockName(block) === "setsynthvolume");
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        expect(synthVolumes(blocks)).toEqual([35, 80]);
        expect(volumeBlocks[0][4][3]).toBe(volumeBlocks[1][0]);
        expect(blockName(byIndex.get(volumeBlocks[1][4][3]))).toBe("newnote");
    });

    it("ignores a dynamic direction with an explicit offset", async () => {
        const offsetDynamic =
            "<direction><offset>1</offset><direction-type><dynamics><p/></dynamics></direction-type></direction>";
        const { blocks } = await parseAndCapture(
            scorePartwise(offsetDynamic + SIMPLE_NOTE("C", 4, "quarter"))
        );

        expect(synthVolumes(blocks)).toEqual([]);
    });

    it("applies a dynamic targeting the second voice only to that voice", async () => {
        const voiceTwoDynamic =
            "<direction><voice>2</voice><direction-type><dynamics><f/></dynamics></direction-type></direction>";
        const voiceOneNote =
            "<note><voice>1</voice><pitch><step>C</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>quarter</type></note>";
        const voiceTwoNote =
            "<note><voice>2</voice><pitch><step>D</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>quarter</type></note>";
        const { blocks } = await parseAndCapture(
            scorePartwise(voiceTwoDynamic + voiceOneNote + "<backup/>" + voiceTwoNote)
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(synthVolumes(blocks)).toEqual([80]);
        const settimbres = blocks.filter(block => blockName(block) === "settimbre");
        const volume = blocks.find(block => blockName(block) === "setsynthvolume");
        expect(settimbres).toHaveLength(2);
        expect(volume[4][0]).toBe(settimbres[1][0]);
    });

    it("keeps unscoped directions with their voice across a backup", async () => {
        const firstNote =
            "<note><voice>1</voice><pitch><step>C</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>quarter</type></note>";
        const secondNote =
            "<note><voice>2</voice><pitch><step>D</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>quarter</type></note>";
        const quiet =
            "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";
        const loud =
            "<direction><direction-type><dynamics><f/></dynamics></direction-type></direction>";
        const { blocks } = await parseAndCapture(
            scorePartwise(
                quiet + firstNote + "<backup><duration>1</duration></backup>" + loud + secondNote
            )
        );

        const settimbres = blocks.filter(block => blockName(block) === "settimbre");
        const volumes = blocks.filter(block => blockName(block) === "setsynthvolume");
        expect(synthVolumes(blocks)).toEqual([35, 80]);
        expect(volumes.map(block => block[4][0])).toEqual(settimbres.map(block => block[0]));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("uses explicit voice labels for unscoped directions in reversed sections", async () => {
        const note = (name, voice) =>
            `<note><voice>${voice}</voice><pitch><step>${name}</step><octave>4</octave></pitch>` +
            "<duration>1</duration><type>quarter</type></note>";
        const quiet =
            "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";
        const { blocks } = await parseAndCapture(
            scorePartwise(
                quiet + note("D", 2) + "<backup><duration>1</duration></backup>" + note("C", 1)
            )
        );

        const settimbres = blocks.filter(block => blockName(block) === "settimbre");
        const volume = blocks.find(block => blockName(block) === "setsynthvolume");
        expect(pitches(blocks)).toEqual([
            { name: "D", octave: 4 },
            { name: "C", octave: 4 }
        ]);
        expect(synthVolumes(blocks)).toEqual([35]);
        expect(volume[4][0]).toBe(settimbres[0][0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("does not insert a forward gap twice when a direction precedes the note", async () => {
        const note = (name, voice) =>
            `<note><voice>${voice}</voice><pitch><step>${name}</step><octave>4</octave></pitch>` +
            "<duration>4</duration><type>quarter</type></note>";
        const quiet =
            "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";
        const { blocks } = await parseAndCapture(
            scorePartwise(
                note("C", 1) +
                    note("D", 1) +
                    "<backup><duration>8</duration></backup>" +
                    "<forward><duration>4</duration></forward>" +
                    quiet +
                    note("E", 2),
                "<divisions>4</divisions>"
            )
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "E", octave: 4 }
        ]);
        expect(synthVolumes(blocks)).toEqual([35]);
        expect(blocks.filter(block => blockName(block) === "rest2")).toHaveLength(1);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [4, 16],
            [1, 4]
        ]);
    });

    it("keeps a dynamic that explicitly targets the imported voice", async () => {
        const voiceOneDynamic =
            "<direction><voice>1</voice><direction-type><dynamics><f/></dynamics></direction-type></direction>";
        const voiceOneNote =
            "<note><voice>1</voice><pitch><step>C</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>quarter</type></note>";
        const { blocks } = await parseAndCapture(scorePartwise(voiceOneDynamic + voiceOneNote));

        expect(synthVolumes(blocks)).toEqual([80]);
    });
});

describe("Test 14: Multi-part scores", () => {
    const twoPartScore = (part1Measures, part2Measures) =>
        "<score-partwise>" +
        '<part-list><score-part id="P1"/><score-part id="P2"/></part-list>' +
        `<part id="P1"><measure number="1"><attributes><divisions>8</divisions></attributes>${part1Measures}</measure></part>` +
        `<part id="P2"><measure number="1"><attributes><divisions>8</divisions></attributes>${part2Measures}</measure></part>` +
        "</score-partwise>";

    it("builds a separate note chain per part, each with its own voice label", async () => {
        const { blocks } = await parseAndCapture(
            twoPartScore(SIMPLE_NOTE("C", 4, "quarter"), SIMPLE_NOTE("E", 3, "quarter"))
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "E", octave: 3 }
        ]);
        const voiceTexts = blocks
            .filter(b => blockName(b) === "text")
            .map(b => b[1][1].value)
            .filter(v => v.startsWith("Voice"));
        expect(voiceTexts).toEqual(["Voice 1", "Voice 2"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("gives each part its own settimbre/newnote chain, not a shared one", async () => {
        const { blocks } = await parseAndCapture(
            twoPartScore(SIMPLE_NOTE("C", 4, "quarter"), SIMPLE_NOTE("E", 3, "quarter"))
        );

        const settimbres = blocks.filter(b => blockName(b) === "settimbre");
        const newnotes = blocks.filter(b => blockName(b) === "newnote");
        expect(settimbres).toHaveLength(2);
        expect(newnotes).toHaveLength(2);
        expect(newnotes[0][4][0]).toBe(settimbres[0][0]);
        expect(newnotes[1][4][0]).toBe(settimbres[1][0]);
    });

    it("keeps dynamic markings in their own imported voice", async () => {
        const quiet =
            "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";
        const loud =
            "<direction><direction-type><dynamics><f/></dynamics></direction-type></direction>";
        const { blocks } = await parseAndCapture(
            twoPartScore(
                quiet + SIMPLE_NOTE("C", 4, "quarter"),
                loud + SIMPLE_NOTE("E", 3, "quarter")
            )
        );

        const settimbres = blocks.filter(block => blockName(block) === "settimbre");
        const volumeBlocks = blocks.filter(block => blockName(block) === "setsynthvolume");
        expect(synthVolumes(blocks)).toEqual([35, 80]);
        expect(volumeBlocks.map(block => block[4][0])).toEqual(settimbres.map(block => block[0]));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("extracts each part's own key signature independently", async () => {
        const xml =
            "<score-partwise>" +
            '<part-list><score-part id="P1"/><score-part id="P2"/></part-list>' +
            '<part id="P1"><measure number="1"><attributes><divisions>8</divisions>' +
            withKey(2, null) +
            "</attributes>" +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part>" +
            '<part id="P2"><measure number="1"><attributes><divisions>8</divisions>' +
            withKey(-3, "minor") +
            "</attributes>" +
            SIMPLE_NOTE("C", 3, "quarter") +
            "</measure></part>" +
            "</score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(keySignatures(blocks)).toEqual([
            { root: "D", mode: "major" },
            { root: "C", mode: "minor" }
        ]);
    });

    it("shares one tempo across every part, same as a MIDI file's tempo applies to every track", async () => {
        const xml =
            "<score-partwise>" +
            '<part-list><score-part id="P1"/><score-part id="P2"/></part-list>' +
            '<part id="P1"><measure number="1"><attributes><divisions>8</divisions></attributes>' +
            '<direction><sound tempo="100"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part>" +
            '<part id="P2"><measure number="1"><attributes><divisions>8</divisions></attributes>' +
            SIMPLE_NOTE("E", 3, "quarter") +
            "</measure></part>" +
            "</score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([100, 100]);
    });

    it("keeps full block-graph integrity across three parts, key signatures and a tempo", async () => {
        const xml =
            "<score-partwise>" +
            '<part-list><score-part id="P1"/><score-part id="P2"/><score-part id="P3"/></part-list>' +
            '<part id="P1"><measure number="1"><attributes><divisions>8</divisions>' +
            withKey(1, null) +
            "<time><beats>3</beats><beat-type>4</beat-type></time></attributes>" +
            '<direction><sound tempo="110"/></direction>' +
            SIMPLE_NOTE("G", 4, "quarter") +
            SIMPLE_NOTE("A", 4, "eighth") +
            "</measure></part>" +
            '<part id="P2"><measure number="1"><attributes><divisions>4</divisions>' +
            withKey(-2, "dorian") +
            "</attributes>" +
            "<note><rest/><duration>4</duration><type>quarter</type></note>" +
            SIMPLE_NOTE("B", 3, "quarter") +
            "</measure></part>" +
            '<part id="P3"><measure number="1"><attributes><divisions>8</divisions></attributes>' +
            "</measure></part>" +
            "</score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
        // Part 3 has no notes at all -- its settimbre note-dock stays null,
        // same single-part behaviour Test 9 already covers.
        const settimbres = blocks.filter(b => blockName(b) === "settimbre");
        expect(settimbres).toHaveLength(3);
        expect(settimbres[2][4][2]).toBeNull();
    });
});

describe("Timewise score layout", () => {
    it("imports multiple parts across multiple measures in part-list order", async () => {
        const durationNote = (step, octave, duration) =>
            `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration></note>`;
        const xml =
            '<score-timewise xmlns="http://www.musicxml.org/ns/musicxml"><movement-title>Timewise Tune</movement-title>' +
            '<part-list><score-part id="P1"/><score-part id="P2"/></part-list>' +
            '<measure number="1">' +
            `<part id="P2"><attributes><divisions>4</divisions></attributes>${durationNote("D", 3, 4)}</part>` +
            `<part id="P1"><attributes><divisions>8</divisions></attributes>${durationNote("C", 4, 8)}</part>` +
            "</measure>" +
            '<measure number="2">' +
            `<part id="P1">${durationNote("G", 4, 4)}</part>` +
            `<part id="P2">${durationNote("A", 3, 2)}</part>` +
            "</measure></score-timewise>";

        const { blocks } = await parseAndCapture(xml);

        expect(blocks.find(b => b[0] === 2)[1][1].value).toBe("Timewise Tune");
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "G", octave: 4 },
            { name: "D", octave: 3 },
            { name: "A", octave: 3 }
        ]);
        expect(noteValues(blocks)).toEqual([
            [8, 32],
            [4, 32],
            [4, 16],
            [2, 16]
        ]);
        expect(
            blocks
                .filter(b => blockName(b) === "text")
                .map(b => b[1][1].value)
                .filter(value => value.startsWith("Voice"))
        ).toEqual(["Voice 1", "Voice 2"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 14: Grace notes", () => {
    it("skips a grace note rather than importing it as a full-length note", async () => {
        // A grace note has a <type> (quarter here) but no <duration> -- it
        // doesn't take up measure time. Importing it as a full note would make
        // the following note start late and throw off every note after it.
        // (Re-covers what part 1 of this series intended to fix but never
        // actually pushed -- see this PR's description.)
        const { blocks } = await parseAndCapture(
            scorePartwise(
                "<note><grace/><pitch><step>D</step><octave>4</octave></pitch><type>quarter</type></note>" +
                    SIMPLE_NOTE("C", 4, "quarter")
            )
        );

        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 15: Drum/unpitched parts", () => {
    const drumScore = noteXml =>
        "<score-partwise>" +
        '<part-list><score-part id="D1">' +
        '<score-instrument id="D1-X1"><instrument-name>snare drum</instrument-name></score-instrument>' +
        "</score-part></part-list>" +
        `<part id="D1"><measure number="1"><attributes><divisions>8</divisions></attributes>${noteXml}</measure></part>` +
        "</score-partwise>";

    it("builds a playdrum/drumname pair nested in the newnote wrapper, not a pitch", async () => {
        const { blocks } = await parseAndCapture(
            drumScore(
                "<note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>" +
                    "<duration>8</duration><type>quarter</type>" +
                    '<instrument id="D1-X1"/></note>'
            )
        );

        expect(drumNames(blocks)).toEqual(["snare drum"]);
        expect(pitches(blocks)).toEqual([]);
        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);

        // playdrum sits where pitch normally would -- inside the newnote's
        // clamp (connected from the vspace), not appended after it.
        const newnote = blocks.find(b => blockName(b) === "newnote");
        const vspace = blocks.find(b => b[0] === newnote[4][2]);
        const playdrum = blocks.find(b => blockName(b) === "playdrum");
        expect(playdrum[4][0]).toBe(vspace[0]);
    });

    it("falls back to kick drum when the <instrument> reference doesn't resolve", async () => {
        const { blocks } = await parseAndCapture(
            drumScore(
                "<note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>" +
                    '<duration>8</duration><type>quarter</type><instrument id="nonexistent"/></note>'
            )
        );

        expect(drumNames(blocks)).toEqual(["kick drum"]);
    });

    it("falls back to kick drum when the note has no <instrument> reference at all", async () => {
        const { blocks } = await parseAndCapture(
            drumScore(
                "<note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>" +
                    "<duration>8</duration><type>quarter</type></note>"
            )
        );

        expect(drumNames(blocks)).toEqual(["kick drum"]);
    });

    it("falls back to kick drum when the matched <score-instrument> has an empty <instrument-name>", async () => {
        // A different fallback path than "the id doesn't resolve at all" --
        // this is the score-instrument being found, but its own name text
        // being empty/whitespace-only.
        const xml =
            "<score-partwise>" +
            '<part-list><score-part id="D1">' +
            '<score-instrument id="D1-X1"><instrument-name></instrument-name></score-instrument>' +
            "</score-part></part-list>" +
            '<part id="D1"><measure number="1"><attributes><divisions>8</divisions></attributes>' +
            "<note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>" +
            '<duration>8</duration><type>quarter</type><instrument id="D1-X1"/></note>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(drumNames(blocks)).toEqual(["kick drum"]);
    });

    it("mixes drum and pitched notes in the same part correctly", async () => {
        const { blocks } = await parseAndCapture(
            drumScore(
                SIMPLE_NOTE("C", 4, "quarter") +
                    "<note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>" +
                    '<duration>8</duration><type>quarter</type><instrument id="D1-X1"/></note>'
            )
        );

        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(drumNames(blocks)).toEqual(["snare drum"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 15b: drum kits named by other programs", () => {
    const kitScore = (kit, ids = kit.map(([id]) => id)) =>
        '<score-partwise><part-list><score-part id="P1">' +
        kit
            .map(
                ([id, name]) =>
                    `<score-instrument id="P1-${id}"><instrument-name>${name}</instrument-name></score-instrument>`
            )
            .join("") +
        kit
            .map(
                ([id, , unpitched]) =>
                    `<midi-instrument id="P1-${id}"><midi-channel>10</midi-channel><midi-unpitched>${unpitched}</midi-unpitched></midi-instrument>`
            )
            .join("") +
        "</score-part></part-list>" +
        '<part id="P1"><measure number="1"><attributes><divisions>8</divisions></attributes>' +
        ids
            .map(
                id =>
                    "<note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>" +
                    `<duration>8</duration><type>quarter</type><instrument id="P1-${id}"/></note>`
            )
            .join("") +
        "</measure></part></score-partwise>";

    it("imports the MusicXML tutorial's drum kit as its own drums, not five kicks", async () => {
        // The kit in https://www.w3.org/2021/06/musicxml40/tutorial/percussion
        const { blocks } = await parseAndCapture(
            kitScore([
                ["X4", "Snare Drum", 39],
                ["X2", "Kick Drum", 37],
                ["X13", "Crash Cymbal", 50],
                ["X6", "Hi-Hat Closed", 43],
                ["X1", "Cowbell", 57]
            ])
        );

        expect(drumNames(blocks)).toEqual([
            "snare drum",
            "kick drum",
            "crash",
            "hi hat",
            "cow bell"
        ]);
    });

    it("maps General MIDI kit pieces Music Blocks has no exact drum for to the nearest one", async () => {
        const { blocks } = await parseAndCapture(
            kitScore([
                ["I36", "Acoustic Bass Drum", 36],
                ["I47", "Open Hi-Hat", 47],
                ["I52", "Ride Cymbal 1", 52],
                ["I49", "Hi-Mid Tom", 49]
            ])
        );

        expect(drumNames(blocks)).toEqual(["kick drum", "hi hat", "ride bell", "tom tom"]);
    });

    it("prefers a Music Blocks drum name over <midi-unpitched>", async () => {
        const { blocks } = await parseAndCapture(kitScore([["X", "Clap", 39]]));

        expect(drumNames(blocks)).toEqual(["clap"]);
    });

    it("resolves repeated notes referencing the same instrument correctly", async () => {
        const { blocks } = await parseAndCapture(
            kitScore([["X1", "Snare Drum", 39]], ["X1", "X1", "X1"])
        );

        expect(drumNames(blocks)).toEqual(["snare drum", "snare drum", "snare drum"]);
    });
});

describe("Test 15c: <forward>", () => {
    it("imports a <forward> as a rest of its length, so later notes keep their place", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") +
                    "<forward><duration>16</duration></forward>" +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [16, 32],
            [1, 4]
        ]);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("ends an open tie at a <forward> instead of stretching it over the gap", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<note><pitch><step>C</step><octave>4</octave></pitch><duration>8</duration><tie type="start"/><type>quarter</type></note>' +
                    "<forward><duration>8</duration></forward>"
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [8, 32]
        ]);
    });

    it("ignores a <forward> with no usable <duration>", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") +
                    "<forward><duration></duration></forward><forward/>" +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
    });
});

describe("Test 16: Ties", () => {
    const tiedNote = (step, octave, tieAttrs) =>
        `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch>` +
        `<duration>8</duration><type>quarter</type>${tieAttrs}</note>`;
    const tiedNoteWithDynamic = (step, octave, tieAttrs, marking) =>
        `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch>` +
        `<duration>8</duration><type>quarter</type>${tieAttrs}` +
        `<notations><dynamics><${marking}/></dynamics></notations></note>`;

    it("merges two tied notes into one note block with their durations summed", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') + tiedNote("C", 4, '<tie type="stop"/>')
            )
        );

        // Two tied quarter notes become one half note.
        expect(noteValues(blocks)).toEqual([[1, 2]]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a tie intact when a dynamic occurs between its start and stop", async () => {
        const dynamic =
            "<direction><direction-type><dynamics><mf/></dynamics></direction-type></direction>";
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') +
                    dynamic +
                    tiedNote("C", 4, '<tie type="stop"/>')
            )
        );

        expect(noteValues(blocks)).toEqual([[1, 2]]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(synthVolumes(blocks)).toEqual([65]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("merges a tie spanning three notes (a tie that both stops and restarts)", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') +
                    tiedNote("C", 4, '<tie type="stop"/><tie type="start"/>') +
                    tiedNote("C", 4, '<tie type="stop"/>')
            )
        );

        // Three tied quarter notes become one dotted half note.
        expect(noteValues(blocks)).toEqual([[3, 4]]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
    });

    it("keeps an untied note after a tie chain separate", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') +
                    tiedNote("C", 4, '<tie type="stop"/>') +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a note-attached dynamic with an unrelated note after an open tie", async () => {
        const noteWithDynamic =
            "<note><pitch><step>D</step><octave>4</octave></pitch>" +
            "<duration>8</duration><type>quarter</type>" +
            "<notations><dynamics><f/></dynamics></notations></note>";
        const { blocks } = await parseAndCapture(
            scorePartwise(tiedNote("C", 4, '<tie type="start"/>') + noteWithDynamic)
        );

        const [, dNote] = blocks.filter(b => blockName(b) === "newnote");
        const volumeBlock = blocks.find(block => blockName(block) === "setsynthvolume");
        expect(synthVolumes(blocks)).toEqual([80]);
        expect(volumeBlock[4][3]).toBe(dNote[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("does not leak a first-ending continuation's dynamic to a later note", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') +
                    '<barline><ending number="1" type="start"/></barline>' +
                    tiedNoteWithDynamic("C", 4, '<tie type="stop"/>', "f") +
                    '<barline><ending number="1" type="stop"/></barline>' +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4]
        ]);
        expect(synthVolumes(blocks)).toEqual([]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("does not carry a completed staccato tie into the following ordinary note", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote(
                    "C",
                    4,
                    '<tie type="start"/><notations><articulations><staccato/></articulations></notations>'
                ) +
                    tiedNote("C", 4, '<tie type="stop"/>') +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );
        const staccatos = blocks.filter(block => blockName(block) === "newstaccato");
        const newnotes = blocks.filter(block => blockName(block) === "newnote");
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const outerHidden = byIndex.get(staccatos[0][4][3]);
        const staccatoVspace = byIndex.get(staccatos[0][4][2]);
        const innerNoteId = staccatoVspace[4][1];
        const followingNote = newnotes.find(block => block[0] !== innerNoteId);

        expect(staccatos).toHaveLength(1);
        expect(newnotes).toHaveLength(2);
        expect(followingNote[4][0]).toBe(outerHidden[0]);
        expect(blocks.filter(block => blockName(block) === "pitch")).toHaveLength(2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a long tie chain finite when importing its combined duration", async () => {
        const notes = Array.from({ length: 512 }, (_, index) => {
            const ties =
                (index > 0 ? '<tie type="stop"/>' : "") +
                (index < 511 ? '<tie type="start"/>' : "");
            return tiedNote("C", 4, ties);
        }).join("");
        const { blocks } = await parseAndCapture(scorePartwise(notes));
        const values = noteValues(blocks);
        expect(values).toHaveLength(1);
        const [numerator, denominator] = values[0];
        expect(numerator / denominator).toBe(128);
        expect(Number.isSafeInteger(numerator)).toBe(true);
        expect(Number.isSafeInteger(denominator)).toBe(true);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("preserves the exact sum when tied notes have different denominators", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') +
                    "<note><pitch><step>C</step><octave>4</octave></pitch>" +
                    "<duration>1</duration><type>quarter</type><time-modification>" +
                    "<actual-notes>3</actual-notes><normal-notes>2</normal-notes>" +
                    '</time-modification><tie type="stop"/></note>'
            )
        );
        const [[numerator, denominator]] = noteValues(blocks);
        expect(numerator / denominator).toBe(5 / 12);
    });

    it.each([
        ["decimal durations", 0.1, 1],
        ["decimal divisions", 1, 0.3]
    ])("preserves tied %s without integer GCD rounding", async (_name, duration, divisions) => {
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>${duration}</duration><tie type="${tie}"/></note>`;
        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), `<divisions>${divisions}</divisions>`)
        );
        const values = noteValues(blocks);
        expect(values).toHaveLength(1);
        const [[numerator, denominator]] = values;
        expect(numerator / denominator).toBeCloseTo((2 * duration) / (divisions * 4));
        expect(Math.abs(numerator)).toBeLessThan(Number.MAX_SAFE_INTEGER);
        expect(Math.abs(denominator)).toBeLessThan(Number.MAX_SAFE_INTEGER);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("preserves the note-value fraction when decimal ties form a quarter note", async () => {
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>0.25</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), "<divisions>0.5</divisions>")
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("preserves very small decimal tie durations", async () => {
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>0.0001</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), "<divisions>1</divisions>")
        );

        expect(noteValues(blocks)).toEqual([[1, 20000]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps an extremely small decimal tie finite when integer conversion cannot scale it", async () => {
        const tinyDuration = `0.${"0".repeat(308)}1`;
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>${tinyDuration}</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), "<divisions>1</divisions>")
        );

        const values = noteValues(blocks);
        expect(values).toHaveLength(1);

        const [[numerator, denominator]] = values;
        expect(Number.isFinite(numerator)).toBe(true);
        expect(Number.isFinite(denominator)).toBe(true);
        expect(numerator).toBeGreaterThan(0);
        expect(denominator).toBeGreaterThan(0);
        expect(numerator / denominator).toBe(Number(tinyDuration) / 2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("reduces huge integer tie operands before addition can overflow", async () => {
        const hugeDuration = `1${"0".repeat(308)}`;
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>${hugeDuration}</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), "<divisions>1</divisions>")
        );

        const values = noteValues(blocks);
        expect(values).toHaveLength(1);

        const [[numerator, denominator]] = values;
        expect(Number.isFinite(numerator)).toBe(true);
        expect(Number.isFinite(denominator)).toBe(true);
        expect(numerator).toBeGreaterThan(0);
        expect(denominator).toBeGreaterThan(0);
        expect(numerator / denominator).toBe(Number(hugeDuration) / 2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a large decimal-denominator tie finite when direct addition overflows", async () => {
        const hugeDuration = `1${"0".repeat(308)}`;
        const divisions = 1.025;
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>${hugeDuration}</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), `<divisions>${divisions}</divisions>`)
        );

        const values = noteValues(blocks);
        expect(values).toHaveLength(1);

        const [[numerator, denominator]] = values;
        const expected = (Number(hugeDuration) / (divisions * 4)) * 2;

        expect(Number.isFinite(numerator)).toBe(true);
        expect(Number.isFinite(denominator)).toBe(true);
        expect(numerator).toBeGreaterThan(0);
        expect(denominator).toBeGreaterThan(0);
        expect(numerator / denominator).toBe(expected);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("preserves the sum when fallback denominator scaling underflows", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>5e-324</divisions></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            '<duration>2e-323</duration><tie type="start"/></note>' +
            "</measure>" +
            '<measure number="2"><attributes><divisions>2.5e307</divisions></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            '<duration>1e308</duration><tie type="stop"/></note>' +
            "</measure>" +
            "</part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const values = noteValues(blocks);

        expect(values).toHaveLength(1);

        const [[numerator, denominator]] = values;
        expect(Number.isFinite(numerator)).toBe(true);
        expect(Number.isFinite(denominator)).toBe(true);
        expect(numerator).toBeGreaterThan(0);
        expect(denominator).toBeGreaterThan(0);
        expect(numerator / denominator).toBe(2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("preserves a fractional sum when safe fallback scaling would round", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>5e-324</divisions></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            '<duration>2e-323</duration><tie type="start"/></note>' +
            "</measure>" +
            '<measure number="2"><attributes><divisions>2.5e307</divisions></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            '<duration>1.25e307</duration><tie type="stop"/></note>' +
            "</measure>" +
            "</part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const values = noteValues(blocks);

        expect(values).toHaveLength(1);

        const [[numerator, denominator]] = values;
        expect(Number.isFinite(numerator)).toBe(true);
        expect(Number.isFinite(denominator)).toBe(true);
        expect(numerator).toBeGreaterThan(0);
        expect(denominator).toBeGreaterThan(0);
        expect(numerator / denominator).toBe(1.125);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("falls back safely when a tied duration sum exceeds the numeric range", async () => {
        const hugeDuration = `17${"0".repeat(307)}`;
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>${hugeDuration}</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), "<divisions>0.275</divisions>")
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("falls back safely for a tied note with a non-numeric duration", async () => {
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>abc</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(scorePartwise(note("start") + note("stop")));

        expect(noteValues(blocks)).toEqual([[1, 2]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it.each([
        ["empty", ""],
        ["whitespace-only", "   "],
        ["zero", "0"],
        ["negative", "-1"]
    ])("falls back safely for tied notes with %s duration", async (_name, duration) => {
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>${duration}</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(scorePartwise(note("start") + note("stop")));

        expect(noteValues(blocks)).toEqual([[1, 2]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("falls back safely for tied notes with non-finite divisions", async () => {
        const note = tie =>
            "<note><pitch><step>C</step><octave>4</octave></pitch>" +
            `<duration>1</duration><tie type="${tie}"/></note>`;

        const { blocks } = await parseAndCapture(
            scorePartwise(note("start") + note("stop"), "<divisions>Infinity</divisions>")
        );

        expect(noteValues(blocks)).toEqual([[1, 2]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it.each([
        ["decimal durations", 0.1, 1],
        ["decimal divisions", 1, 0.3]
    ])("keeps a long tie chain with %s finite", async (_name, duration, divisions) => {
        const notes = Array.from({ length: 512 }, (_, index) => {
            const ties =
                (index > 0 ? '<tie type="stop"/>' : "") +
                (index < 511 ? '<tie type="start"/>' : "");

            return (
                "<note><pitch><step>C</step><octave>4</octave></pitch>" +
                `<duration>${duration}</duration>${ties}</note>`
            );
        }).join("");

        const { blocks } = await parseAndCapture(
            scorePartwise(notes, `<divisions>${divisions}</divisions>`)
        );

        const values = noteValues(blocks);
        expect(values).toHaveLength(1);

        const [[numerator, denominator]] = values;
        expect(Number.isFinite(numerator)).toBe(true);
        expect(Number.isFinite(denominator)).toBe(true);
        expect(numerator / denominator).toBeCloseTo((512 * duration) / (divisions * 4));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("emits the accumulated duration for a malformed file that ends mid-tie", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(tiedNote("C", 4, '<tie type="start"/>'))
        );

        expect(noteValues(blocks)).toEqual([[1, 4]]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("treats a note with both start and stop tags, and no active chain, as standalone", async () => {
        // Invalid MusicXML on its own (a tie can't stop before it starts),
        // but a defensive reading matters: this must not be read as a new
        // chain waiting for a stop that will never come (it already "has"
        // one), which would wrongly swallow the next note's duration into it.
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/><tie type="stop"/>') +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("flushes an open tie before an unrelated note instead of folding it in", async () => {
        // A tie left open (no matching stop) followed by a completely
        // unrelated note (different pitch, no tie tags at all) must not
        // silently absorb that note's duration/pitch into the open tie --
        // the open tie is flushed as-is, then D is handled as its own note.
        const { blocks } = await parseAndCapture(
            scorePartwise(tiedNote("C", 4, '<tie type="start"/>') + SIMPLE_NOTE("D", 4, "quarter"))
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("flushes an open tie before a note with a tie stop but a different pitch", async () => {
        // Invalid MusicXML (ties are always same-pitch), but defensively:
        // a mismatched "stop" must not be read as closing this tie.
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') + tiedNote("D", 4, '<tie type="stop"/>')
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
    });

    it("flushes an open tie before an intervening rest", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                tiedNote("C", 4, '<tie type="start"/>') +
                    "<note><rest/><duration>8</duration><type>quarter</type></note>"
            )
        );

        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
    });
});

describe("Test 17: Repeats", () => {
    it("updates the tied note rather than its preceding dynamic in a first ending", async () => {
        const tied = (type, dynamic = "") =>
            `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="${type}"/>${dynamic}</note>`;
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tied("start", "<notations><dynamics><p/></dynamics></notations>") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            tied("stop") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";
        const { blocks } = await parseAndCapture(xml);
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4],
            [1, 4]
        ]);
        expect(synthVolumes(blocks)).toEqual([35, 35]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });
    const BARLINE_FORWARD = '<barline location="left"><repeat direction="forward"/></barline>';
    const barlineBackward = times =>
        `<barline location="right"><repeat direction="backward"${times ? ` times="${times}"` : ""}/></barline>`;
    const keyAttr = fifths => `<attributes><key><fifths>${fifths}</fifths></key></attributes>`;
    const keyName = (blocks, block) => blocks[block[4][1]][1][1].value;

    it("keeps the latest key change across a tie into the first ending", async () => {
        const tied = type =>
            `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="${type}"/></note>`;
        const xml = scorePartwise(
            BARLINE_FORWARD +
                tied("start") +
                keyAttr(1) +
                '<barline location="left"><ending number="1" type="start"/></barline>' +
                keyAttr(2) +
                tied("stop") +
                SIMPLE_NOTE("D", 4, "quarter") +
                '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                SIMPLE_NOTE("E", 4, "quarter"),
            "<divisions>1</divisions><key><fifths>0</fifths></key>"
        );
        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(block => blockName(block) === "newnote");
        const key = blocks[notes[1][4][0]];
        expect(blockName(key)).toBe("setkey2");
        expect(keyName(blocks, key)).toBe("D");
        expect(noteValueOf(blocks, notes[0])).toEqual([1, 2]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("restores the second ending key after replaying the repeat body", async () => {
        const xml = scorePartwise(
            BARLINE_FORWARD +
                SIMPLE_NOTE("C", 4, "quarter") +
                '<barline location="left"><ending number="1" type="start"/></barline>' +
                keyAttr(1) +
                SIMPLE_NOTE("G", 4, "quarter") +
                '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                '<barline location="left"><ending number="2" type="start"/></barline>' +
                keyAttr(1) +
                SIMPLE_NOTE("F", 4, "quarter"),
            "<divisions>1</divisions><key><fifths>0</fifths></key>"
        );
        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(block => blockName(block) === "newnote");
        const ending = notes[2];
        const restore = blocks[ending[4][0]];
        expect(blockName(restore)).toBe("setkey2");
        expect(keyName(blocks, restore)).toBe("G");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("updates the tied note duration when a key block precedes it", async () => {
        const tied = tie =>
            `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="${tie}"/></note>`;
        const { blocks } = await parseAndCapture(
            scorePartwise(
                BARLINE_FORWARD +
                    keyAttr(1) +
                    tied("start") +
                    '<barline location="left"><ending number="1" type="start"/></barline>' +
                    tied("stop") +
                    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                    SIMPLE_NOTE("F", 4, "quarter"),
                "<divisions>1</divisions><key><fifths>0</fifths></key>"
            )
        );
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("applies a deferred key after the first-ending tie completes", async () => {
        const tied = tie =>
            `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="${tie}"/></note>`;
        const { blocks } = await parseAndCapture(
            scorePartwise(
                BARLINE_FORWARD +
                    tied("start") +
                    keyAttr(1) +
                    '<barline location="left"><ending number="1" type="start"/></barline>' +
                    tied("stop") +
                    SIMPLE_NOTE("G", 4, "quarter") +
                    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                    SIMPLE_NOTE("F", 4, "quarter"),
                "<divisions>1</divisions><key><fifths>0</fifths></key>"
            )
        );
        const notes = blocks.filter(block => blockName(block) === "newnote");
        const key = blocks[notes[1][4][0]];
        expect(blockName(key)).toBe("setkey2");
        expect(keyName(blocks, key)).toBe("G");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });
    const playedPitches = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        const settimbre = blocks.find(block => blockName(block) === "settimbre");
        const result = [];
        let note = byId.get(settimbre[4][2]);
        while (note !== undefined && note !== null) {
            const vspace = byId.get(note[4][2]);
            const pitch = byId.get(vspace[4][1]);
            result.push({
                name: byId.get(pitch[4][1])[1][1].value,
                octave: byId.get(pitch[4][2])[1][1].value
            });
            note = byId.get(byId.get(note[4][3])[4][1]);
        }
        return result;
    };

    it("wraps the whole part in a repeat block when there's no explicit forward repeat", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") + SIMPLE_NOTE("D", 4, "quarter") + barlineBackward(3)
            )
        );

        const repeat = blocks.find(b => blockName(b) === "repeat");
        const settimbre = blocks.find(b => blockName(b) === "settimbre");
        const newnotes = blocks.filter(b => blockName(b) === "newnote");
        expect(repeat).toBeDefined();
        const countBlock = blocks.find(b => b[0] === repeat[4][1]);
        expect(countBlock[1][1].value).toBe(3);
        // settimbre connects to the repeat block, not straight to the first note.
        expect(settimbre[4][2]).toBe(repeat[0]);
        expect(repeat[4][2]).toBe(newnotes[0][0]);
        // The range covers the whole part, so nothing follows the repeat.
        expect(repeat[4][3]).toBeNull();
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("defaults to a repeat count of 2 when times is absent", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(SIMPLE_NOTE("C", 4, "quarter") + barlineBackward(null))
        );

        const repeat = blocks.find(b => blockName(b) === "repeat");
        const countBlock = blocks.find(b => b[0] === repeat[4][1]);
        expect(countBlock[1][1].value).toBe(2);
    });

    it("keeps a tempo after a repeat on the repeat's outgoing flow", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<direction><sound tempo="60"/></direction>' +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    barlineBackward(null) +
                    '<direction><sound tempo="120"/></direction>' +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        const repeat = blocks.find(b => blockName(b) === "repeat");
        const [, secondTempo] = blocks.filter(b => blockName(b) === "setbpm3");

        expect(repeat[4][3]).toBe(secondTempo[0]);
        expect(secondTempo[4][0]).toBe(repeat[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("restores the repeat's starting tempo on every loop", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<direction><sound tempo="60"/></direction>' +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    barlineBackward(null) +
                    '<direction><sound tempo="120"/></direction>' +
                    SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        const repeat = blocks.find(b => blockName(b) === "repeat");
        const initialTempo = blocks.filter(b => blockName(b) === "setbpm3")[0];
        const repeatedTempo = blocks.find(b => b[0] === repeat[4][2]);
        const laterTempo = blocks.find(b => b[0] === repeat[4][3]);
        const cNote = blocks.find(b => blockName(b) === "newnote");

        expect(tempos(blocks)).toEqual([60, 120, 60]);
        expect(repeat[4][2]).toBe(repeatedTempo[0]);
        expect(repeatedTempo[4][0]).toBe(repeat[0]);
        expect(cNote[4][0]).toBe(repeatedTempo[0] + 5);
        expect(initialTempo[4][0]).not.toBe(repeat[0]);
        expect(laterTempo[4][0]).toBe(repeat[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("flattens first and second MusicXML repeat endings into the correct playback order", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2">' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            '<barline location="right"><ending number="2" type="stop"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(playedPitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "E", octave: 4 },
            { name: "C", octave: 4 },
            { name: "D", octave: 4 },
            { name: "F", octave: 4 }
        ]);
        expect(blocks.filter(b => blockName(b) === "repeat")).toHaveLength(0);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a split voice's left first-ending barline before its notes", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "<backup><duration>1</duration></backup>" +
            SIMPLE_NOTE("G", 3, "quarter") +
            "</measure>" +
            '<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "<backup><duration>1</duration></backup>" +
            SIMPLE_NOTE("A", 3, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "<backup><duration>1</duration></backup>" +
            SIMPLE_NOTE("B", 3, "quarter") +
            '<barline location="right"><ending number="2" type="stop"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual(["C", "D", "C", "E"]);
        expect(blocks.filter(block => blockName(block) === "start")).toHaveLength(2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("flattens a first ending with no shared repeat-body notes", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            SIMPLE_NOTE("G", 4, "quarter") +
            '<barline location="left"><repeat direction="forward"/><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual(["G", "C", "D"]);
        expect(blocks.filter(block => blockName(block) === "repeat")).toHaveLength(0);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("flattens a three-pass first and second ending", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="3"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual([
            "C",
            "D",
            "E",
            "C",
            "D",
            "E",
            "C",
            "D",
            "F"
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("restores the repeat's starting tempo before each flattened pass", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<direction><sound tempo="60"/></direction>' +
            BARLINE_FORWARD +
            SIMPLE_NOTE("C", 4, "quarter") +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(tempos(blocks)).toEqual([60, 120, 60, 120]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("flattens an ending repeat that starts after an earlier note", async () => {
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            SIMPLE_NOTE("A", 4, "quarter") +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual([
            "A",
            "C",
            "D",
            "E",
            "C",
            "D",
            "F"
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a shared 1,2 ending in the repeat clamp", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                BARLINE_FORWARD +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    '<barline location="left"><ending number="1,2" type="start"/></barline>' +
                    SIMPLE_NOTE("E", 4, "quarter") +
                    '<barline location="right"><ending number="1,2" type="stop"/><repeat direction="backward"/></barline>' +
                    SIMPLE_NOTE("F", 4, "quarter")
            )
        );

        expect(blocks.filter(block => blockName(block) === "repeat")).toHaveLength(1);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps an oversized ending repeat in the repeat clamp", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                BARLINE_FORWARD +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    '<barline location="left"><ending number="1" type="start"/></barline>' +
                    SIMPLE_NOTE("E", 4, "quarter") +
                    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="17"/></barline>' +
                    SIMPLE_NOTE("F", 4, "quarter")
            )
        );

        const repeat = blocks.find(block => blockName(block) === "repeat");
        const count = blocks.find(block => block[0] === repeat[4][1]);
        expect(count[1][1].value).toBe(17);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a body-to-first-ending tie on the first pass only", async () => {
        const tiedNote = (step, tie) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
            `<duration>1</duration><type>quarter</type>${tie}</note>`;
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", '<tie type="start"/>') +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            tiedNote("C", '<tie type="stop"/>') +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual(["C", "C", "F"]);
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it.each([
        ["unmarked", "", 1],
        ["already staccato", "<notations><articulations><staccato/></articulations></notations>", 2]
    ])(
        "preserves original body articulation in the repeat clone (%s)",
        async (_, bodyArticulation, expectedStaccatos) => {
            const tiedNote = (step, tie) =>
                `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
                `<duration>1</duration><type>quarter</type>${tie}</note>`;
            const xml =
                '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
                '<barline location="left"><repeat direction="forward"/></barline>' +
                tiedNote("C", `<tie type="start"/>${bodyArticulation}`) +
                '<barline location="left"><ending number="1" type="start"/></barline>' +
                tiedNote(
                    "C",
                    '<tie type="stop"/><notations><articulations><staccato/></articulations></notations>'
                ) +
                '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                '<barline location="left"><ending number="2" type="start"/></barline>' +
                SIMPLE_NOTE("F", 4, "quarter") +
                "</measure></part></score-partwise>";
            const { blocks } = await parseAndCapture(xml);
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const staccatos = blocks.filter(block => blockName(block) === "newstaccato");
            const staccatoFactors = staccatos.map(block => {
                const divide = byIndex.get(block[4][1]);
                return [
                    byIndex.get(divide[4][1])[1][1].value,
                    byIndex.get(divide[4][2])[1][1].value
                ];
            });

            expect(noteValues(blocks)).toEqual([
                [1, 2],
                [1, 4],
                [1, 4]
            ]);
            expect(blocks.filter(block => blockName(block) === "newnote")).toHaveLength(3);
            expect(staccatos).toHaveLength(expectedStaccatos);
            expect(staccatoFactors).toEqual(
                Array.from({ length: expectedStaccatos }, () => [1, 32])
            );
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            expect(findPositionMismatches(blocks)).toEqual([]);
        }
    );

    it("keeps a tie chain through the first ending", async () => {
        const tiedNote = (step, tie) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
            `<duration>1</duration><type>quarter</type>${tie}</note>`;
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            BARLINE_FORWARD +
            tiedNote("C", '<tie type="start"/>') +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            tiedNote("C", '<tie type="stop"/><tie type="start"/>') +
            tiedNote("C", '<tie type="stop"/>') +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual(["C", "C", "F"]);
        expect(noteValues(blocks)).toEqual([
            [3, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps an unmatched body tie separate from the first ending", async () => {
        const tiedNote = (step, tie) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
            `<duration>1</duration><type>quarter</type>${tie}</note>`;
        const xml =
            '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", '<tie type="start"/>') +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual(["C", "D", "C", "F"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("clears an ending marker that closes without a backward repeat", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<barline location="left"><ending number="1" type="start"/></barline>' +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    '<barline location="right"><ending number="1" type="stop"/></barline>' +
                    SIMPLE_NOTE("D", 4, "quarter") +
                    barlineBackward(null) +
                    SIMPLE_NOTE("F", 4, "quarter")
            )
        );

        expect(blocks.filter(block => blockName(block) === "repeat")).toHaveLength(1);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("does not merge a tie from the first ending into the second ending", async () => {
        const tiedEndingNote = (step, tie) =>
            `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
            `<duration>1</duration><type>quarter</type>${tie}</note>`;
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2">' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>' +
            tiedEndingNote("E", '<tie type="start"/>') +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            tiedEndingNote("E", '<tie type="stop"/>') +
            '<barline location="right"><ending number="2" type="stop"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        expect(playedPitches(blocks).map(pitch => pitch.name)).toEqual([
            "C",
            "D",
            "E",
            "C",
            "D",
            "E"
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("wraps only a middle section, leaving notes before and after it outside the clamp", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") +
                    BARLINE_FORWARD +
                    SIMPLE_NOTE("D", 4, "quarter") +
                    SIMPLE_NOTE("E", 4, "quarter") +
                    barlineBackward(null) +
                    SIMPLE_NOTE("F", 4, "quarter")
            )
        );

        const [cNote, dNote, eNote, fNote] = blocks.filter(b => blockName(b) === "newnote");
        const repeat = blocks.find(b => blockName(b) === "repeat");

        // C, before the range, is untouched and still leads into the repeat block.
        expect(cNote[4][1]).toBeDefined(); // sanity: still a real block
        expect(dNote[4][0]).toBe(repeat[0]); // D (range start) connects from repeat
        // E (range end)'s own trailing hidden spacer has nothing following it
        // from inside the clamp.
        const eHidden = blocks.find(b => blockName(b) === "hidden" && b[4][0] === eNote[0]);
        expect(eHidden[4][1]).toBeNull();
        expect(fNote[4][0]).toBe(repeat[0]); // F (after the range) connects from repeat
        expect(repeat[4][2]).toBe(dNote[0]);
        expect(repeat[4][3]).toBe(fNote[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("ignores an unmatched forward repeat (no backward repeat ever closes it)", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") + BARLINE_FORWARD + SIMPLE_NOTE("D", 4, "quarter")
            )
        );

        expect(blocks.filter(b => blockName(b) === "repeat")).toHaveLength(0);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("treats a second forward repeat before any backward repeat as moving the start forward", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 4, "quarter") +
                    BARLINE_FORWARD +
                    SIMPLE_NOTE("D", 4, "quarter") +
                    BARLINE_FORWARD +
                    SIMPLE_NOTE("E", 4, "quarter") +
                    barlineBackward(null)
            )
        );

        const [, dNote, eNote] = blocks.filter(b => blockName(b) === "newnote");
        const repeat = blocks.find(b => blockName(b) === "repeat");
        // The range starts at E (the second, later forward repeat), not D.
        expect(repeat[4][2]).toBe(eNote[0]);
        expect(dNote[4][1]).toBeDefined(); // D is unaffected, still outside the range
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps two sequential unpaired backward repeats as separate, non-overlapping ranges", async () => {
        // "A :| B :|" is two one-note repeats (A alone, then B alone), not
        // two ranges that both claim to start at A -- the second repeat's
        // implicit start must pick up right after the first one ended.
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("A", 4, "quarter") +
                    barlineBackward(null) +
                    SIMPLE_NOTE("B", 4, "quarter") +
                    barlineBackward(null)
            )
        );

        const [aNote, bNote] = blocks.filter(b => blockName(b) === "newnote");
        const [repeat1, repeat2] = blocks.filter(b => blockName(b) === "repeat");
        expect(repeat1[4][2]).toBe(aNote[0]);
        expect(repeat2[4][2]).toBe(bNote[0]);
        // The two repeats are chained directly: the first's flow-next is the
        // second repeat block, not A or B's own hidden spacer.
        expect(repeat1[4][3]).toBe(repeat2[0]);
        expect(bNote[4][0]).toBe(repeat2[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });
});

describe("Test 11: Tuplets are played at their time-modification ratio", () => {
    const TUPLET_NOTE = (step, type, actual, normal) =>
        `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration>` +
        `<type>${type}</type><time-modification><actual-notes>${actual}</actual-notes>` +
        `<normal-notes>${normal}</normal-notes></time-modification></note>`;

    const total = values => values.reduce((sum, [n, d]) => sum + n / d, 0);

    it("shortens an eighth-note triplet to a third of a quarter each", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                TUPLET_NOTE("C", "eighth", 3, 2) +
                    TUPLET_NOTE("D", "eighth", 3, 2) +
                    TUPLET_NOTE("E", "eighth", 3, 2)
            )
        );

        // Written as eighths, played three in the time of two, so each is a
        // twelfth of a whole note and the three together fill one quarter.
        expect(noteValues(blocks)).toEqual([
            [2, 24],
            [2, 24],
            [2, 24]
        ]);
        expect(total(noteValues(blocks))).toBeCloseTo(1 / 4);
    });

    it("handles a ratio other than three in the time of two", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(TUPLET_NOTE("C", "16th", 5, 4)));

        expect(noteValues(blocks)).toEqual([[4, 80]]);
    });

    it("keeps the dots on a dotted tuplet note", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration>` +
                    `<type>eighth</type><dot/><time-modification><actual-notes>3</actual-notes>` +
                    `<normal-notes>2</normal-notes></time-modification></note>`
            )
        );

        // A dotted eighth is 3/16; three in the time of two makes it 3/24.
        expect(noteValues(blocks)).toEqual([[6, 48]]);
    });

    it("leaves a note with no time-modification at its written length", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(SIMPLE_NOTE("C", 4, "quarter")));

        expect(noteValues(blocks)).toEqual([[1, 4]]);
    });

    it.each([0, Infinity])(
        "ignores malformed actual-notes %s rather than producing an invalid length",
        async actual => {
            const { blocks } = await parseAndCapture(
                scorePartwise(TUPLET_NOTE("C", "quarter", actual, 2))
            );

            expect(noteValues(blocks)).toEqual([[1, 4]]);
        }
    );

    it("uses the duration fallback when a finite tuplet ratio overflows", async () => {
        const hugeActual = `1${"0".repeat(308)}`;

        const { blocks } = await parseAndCapture(
            scorePartwise(TUPLET_NOTE("C", "quarter", hugeActual, 2))
        );

        expect(noteValues(blocks)).toEqual([[1, 32]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("does not touch a note that falls back to duration, which already has the ratio", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                `<note><pitch><step>C</step><octave>4</octave></pitch><duration>8</duration>` +
                    `<time-modification><actual-notes>3</actual-notes>` +
                    `<normal-notes>2</normal-notes></time-modification></note>`,
                "<divisions>24</divisions>"
            )
        );

        expect(noteValues(blocks)).toEqual([[8, 96]]);
    });
});

describe("Test 19: Cue notes", () => {
    it("takes a cue note's length from <duration>, not its drawn <type>", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                "<note><cue/><pitch><step>E</step><octave>5</octave></pitch><duration>8</duration><type>half</type></note>" +
                    SIMPLE_NOTE("C", 4, "quarter")
            )
        );

        // divisions 8: a duration of 8 is a quarter, whatever <type> says.
        expect(noteValues(blocks)).toEqual([
            [8, 32],
            [1, 4]
        ]);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
    });

    it("imports a cue note as a rest of the same length, since it isn't played", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                "<note><cue/><pitch><step>E</step><octave>5</octave></pitch><duration>8</duration><type>quarter</type></note>" +
                    SIMPLE_NOTE("C", 4, "quarter")
            )
        );

        expect(noteValues(blocks)).toEqual([
            [8, 32],
            [1, 4]
        ]);
        expect(blocks.filter(b => blockName(b) === "rest2")).toHaveLength(1);
        expect(pitches(blocks)).toEqual([{ name: "C", octave: 4 }]);
    });
});

describe("Test 20: Lyrics", () => {
    const sungNote = (step, lyricXml) =>
        `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
        `<duration>1</duration><type>quarter</type>${lyricXml}</note>`;

    it("imports a verse as a print nested inside its note", async () => {
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", LYRIC("star"))));

        expect(lyricTexts(blocks)).toEqual(["star"]);

        // The print sits between the note's vspace and its pitch -- inside the
        // newnote clamp, the shape Music Blocks' own lyric convention uses
        // (issue #948), not a print block beside the note.
        const newnote = blocks.find(b => blockName(b) === "newnote");
        const vspace = blocks.find(b => b[0] === newnote[4][2]);
        const lyricPrint = blocks.find(b => b[0] === vspace[4][1]);
        const pitch = blocks.find(b => blockName(b) === "pitch");
        expect(blockName(lyricPrint)).toBe("print");
        expect(lyricPrint[4][2]).toBe(pitch[0]);
        expect(pitch[4][0]).toBe(lyricPrint[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("puts a chord's lyric before all of its pitches", async () => {
        // A chord member is a <chord/> note after the one that carries the lyric.
        const xml =
            sungNote("C", LYRIC("star")) +
            "<note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>";
        const { blocks } = await parseAndCapture(scorePartwise(xml));

        expect(lyricTexts(blocks)).toEqual(["star"]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "E", octave: 4 }
        ]);
        expect(blocks.filter(b => blockName(b) === "newnote")).toHaveLength(1);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("joins text fragments within one syllable in document order", async () => {
        const lyric = '<lyric><text>hel</text><text font-style="italic">lo</text></lyric>';
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

        expect(lyricTexts(blocks)).toEqual(["hello"]);
    });

    it("preserves elisions between text fragments", async () => {
        const lyric = "<lyric><text>cro</text><elision>‿</elision><text>a</text></lyric>";
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

        expect(lyricTexts(blocks)).toEqual(["cro‿a"]);
    });

    it("shows an empty <elision/> as an undertie instead of joining the syllables", async () => {
        const lyric =
            "<lyric><syllabic>single</syllabic><text>Lo</text>" +
            "<elision/><syllabic>single</syllabic><text>rem</text></lyric>";
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

        expect(lyricTexts(blocks)).toEqual(["Lo‿rem"]);
    });

    it("adds no lyric for an elision between empty syllables", async () => {
        for (const lyric of [
            "<lyric><text/><elision/><text/></lyric>",
            "<lyric><text> </text><elision>‿</elision><text/></lyric>"
        ]) {
            const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

            expect(lyricTexts(blocks)).toEqual([]);
        }
    });

    it("treats a pretty-printed empty <elision> as an undertie", async () => {
        const lyric = "<lyric><text>Lo</text><elision>\n  </elision><text>rem</text></lyric>";
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

        expect(lyricTexts(blocks)).toEqual(["Lo‿rem"]);
    });

    it("keeps an <elision> that holds a single space as a space", async () => {
        const lyric = "<lyric><text>Lo</text><elision> </elision><text>rem</text></lyric>";
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

        expect(lyricTexts(blocks)).toEqual(["Lo rem"]);
    });

    it("keeps the elision symbol a score gives, including a no-break space", async () => {
        const lyric = "<lyric><text>e</text><elision> </elision><text>il</text></lyric>";
        const { blocks } = await parseAndCapture(scorePartwise(sungNote("C", lyric)));

        expect(lyricTexts(blocks)).toEqual(["e il"]);
    });

    it("hyphenates an elided lyric by its last syllable's <syllabic>", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                sungNote(
                    "C",
                    "<lyric><syllabic>end</syllabic><text>ma</text><elision>‿</elision>" +
                        "<syllabic>begin</syllabic><text>a</text></lyric>"
                ) +
                    sungNote("D", LYRIC("mor", { syllabic: "end" })) +
                    sungNote(
                        "E",
                        "<lyric><syllabic>begin</syllabic><text>can</text><elision>‿</elision>" +
                            "<syllabic>end</syllabic><text>to</text></lyric>"
                    )
            )
        );

        expect(lyricTexts(blocks)).toEqual(["ma‿a-", "mor", "can‿to"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("writes <syllabic> as the hyphen a singer reads", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                sungNote("C", LYRIC("twin", { syllabic: "begin" })) +
                    sungNote("C", LYRIC("kle", { syllabic: "middle" })) +
                    sungNote("C", LYRIC("star", { syllabic: "end" })) +
                    sungNote("C", LYRIC("how", { syllabic: "single" }))
            )
        );

        expect(lyricTexts(blocks)).toEqual(["twin-", "kle-", "star", "how"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps each verse in its own print, in verse-number order", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                sungNote("C", LYRIC("tenth", { verse: 10 }) + LYRIC("second", { verse: 2 }))
            )
        );

        // Two verses on one note are separate, editable prints -- numbered
        // 2 then 10, not 10 then 2 -- chained before the pitch.
        expect(lyricTexts(blocks)).toEqual(["second", "tenth"]);

        const newnote = blocks.find(b => blockName(b) === "newnote");
        const vspace = blocks.find(b => b[0] === newnote[4][2]);
        const firstPrint = blocks.find(b => b[0] === vspace[4][1]);
        const secondPrint = blocks.find(b => b[0] === firstPrint[4][2]);
        const pitch = blocks.find(b => blockName(b) === "pitch");
        expect(blockName(secondPrint)).toBe("print");
        expect(secondPrint[4][2]).toBe(pitch[0]);
        expect(pitch[4][0]).toBe(secondPrint[0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("imports no lyric for an empty verse slot or a melisma <extend/>", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                sungNote("C", LYRIC("", { extra: "<extend/>" })) +
                    sungNote("D", "<lyric><text>   </text></lyric>")
            )
        );

        expect(lyricTexts(blocks)).toEqual([]);
        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "D", octave: 4 }
        ]);
    });

    it("keeps the lyric when a tie merges its notes into one", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                sungNote("C", `${LYRIC("star")}<tie type="start"/>`) +
                    sungNote("C", '<tie type="stop"/>')
            )
        );

        expect(noteValues(blocks)).toEqual([[1, 2]]);
        expect(lyricTexts(blocks)).toEqual(["star"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a tied note's lyric when a tempo change flushes the tie", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            sungNote("C", `${LYRIC("star")}<tie type="start"/>`) +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="120"/></direction>' +
            sungNote("C", '<tie type="stop"/>') +
            "</measure></part></score-partwise>";
        const { blocks } = await parseAndCapture(xml);

        expect(lyricTexts(blocks)).toEqual(["star"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 18: Transposing parts are imported at sounding pitch", () => {
    const BB_CLARINET = "<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>";

    it("moves a B-flat clarinet's written notes down a major second", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("D", 5, "quarter") +
                    SIMPLE_NOTE("F", 5, "quarter", "<alter>1</alter>") +
                    SIMPLE_NOTE("C", 4, "quarter") +
                    SIMPLE_NOTE("B", 4, "quarter", "<alter>-1</alter>"),
                "<divisions>8</divisions>" + BB_CLARINET
            )
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 5 },
            { name: "E", octave: 5 },
            { name: "B♭", octave: 3 },
            { name: "A♭", octave: 4 }
        ]);
    });

    it("moves every note of a chord, not only the first", async () => {
        // A part written in chords (two horns on one staff, a clarinet double stop).
        const chordNote = (step, octave, alter = "") =>
            `<note><chord/><pitch><step>${step}</step>${alter}<octave>${octave}</octave></pitch><duration>8</duration><type>quarter</type></note>`;
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("D", 5, "quarter") +
                    chordNote("F", 5, "<alter>1</alter>") +
                    chordNote("A", 5),
                "<divisions>8</divisions>" + BB_CLARINET
            )
        );

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 5 },
            { name: "E", octave: 5 },
            { name: "G", octave: 5 }
        ]);
    });

    it("moves the written key signature to the sounding key", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("D", 5, "quarter"),
                "<divisions>8</divisions><key><fifths>2</fifths></key>" + BB_CLARINET
            )
        );

        expect(keySignatureOf(blocks)).toEqual({ root: "C", mode: "major" });
    });

    it("moves a key change later in the part to the sounding key too", async () => {
        // Written D major then A major on a B-flat clarinet: C major then G major.
        const note =
            "<note><pitch><step>D</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note>";
        const xml =
            '<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Clarinet</part-name></score-part></part-list><part id="P1">' +
            `<measure number="1"><attributes><divisions>1</divisions><key><fifths>2</fifths></key>${BB_CLARINET}</attributes>${note}</measure>` +
            `<measure number="2"><attributes><key><fifths>3</fifths></key></attributes>${note}</measure>` +
            "</part></score-partwise>";
        const { blocks } = await parseAndCapture(xml);

        expect(keySignatures(blocks)).toEqual([
            { root: "C", mode: "major" },
            { root: "G", mode: "major" }
        ]);
    });

    it.each([
        // Horn in F: written C5 sounds F4.
        ["<diatonic>-4</diatonic><chromatic>-7</chromatic>", { name: "F", octave: 4 }],
        // Alto saxophone: written C5 sounds E-flat 4.
        ["<diatonic>-5</diatonic><chromatic>-9</chromatic>", { name: "E♭", octave: 4 }],
        // Tenor saxophone: a major ninth down.
        [
            "<diatonic>-1</diatonic><chromatic>-2</chromatic><octave-change>-1</octave-change>",
            { name: "B♭", octave: 3 }
        ],
        // Guitar: an octave down, nothing else.
        [
            "<diatonic>0</diatonic><chromatic>0</chromatic><octave-change>-1</octave-change>",
            { name: "C", octave: 4 }
        ],
        // No <diatonic>: the nearest step count for two semitones down is one.
        ["<chromatic>-2</chromatic>", { name: "B♭", octave: 4 }]
    ])("reads written C5 under <transpose>%s as %o", async (transposeXml, expected) => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("C", 5, "quarter"),
                `<divisions>8</divisions><transpose>${transposeXml}</transpose>`
            )
        );

        expect(pitches(blocks)).toEqual([expected]);
    });

    it("applies a transposition from the measure it appears in", async () => {
        const { blocks } = await parseAndCapture(
            '<score-partwise><part id="P1">' +
                '<measure number="1"><attributes><divisions>8</divisions></attributes>' +
                SIMPLE_NOTE("D", 5, "quarter") +
                "</measure>" +
                `<measure number="2"><attributes>${BB_CLARINET}</attributes>` +
                SIMPLE_NOTE("D", 5, "quarter") +
                "</measure></part></score-partwise>"
        );

        expect(pitches(blocks)).toEqual([
            { name: "D", octave: 5 },
            { name: "C", octave: 5 }
        ]);
    });

    it("ignores a <transpose> for a staff other than the first", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("D", 5, "quarter"),
                '<divisions>8</divisions><transpose number="2"><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>'
            )
        );

        expect(pitches(blocks)).toEqual([{ name: "D", octave: 5 }]);
    });

    it("moves the key by a transposition declared in an earlier <attributes>", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                "<attributes><key><fifths>2</fifths></key></attributes>" +
                    SIMPLE_NOTE("D", 5, "quarter"),
                "<divisions>8</divisions>" + BB_CLARINET
            )
        );

        expect(keySignatureOf(blocks)).toEqual({ root: "C", mode: "major" });
    });

    it("leaves a note before a mid-measure <transpose> at the old pitch", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("D", 5, "quarter") +
                    `<attributes>${BB_CLARINET}</attributes>` +
                    SIMPLE_NOTE("D", 5, "quarter")
            )
        );

        expect(pitches(blocks)).toEqual([
            { name: "D", octave: 5 },
            { name: "C", octave: 5 }
        ]);
    });

    it("applies a mid-measure transposition at the same time in both split voices", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("D", 5, "quarter") +
                `<attributes>${BB_CLARINET}</attributes>` +
                SIMPLE_NOTE("D", 5, "quarter") +
                "<backup><duration>2</duration></backup>" +
                SIMPLE_NOTE("E", 5, "quarter") +
                SIMPLE_NOTE("F", 5, "quarter")
        );

        const { blocks } = await parseAndCapture(xml);
        expect(pitches(blocks)).toEqual([
            { name: "D", octave: 5 },
            { name: "C", octave: 5 },
            { name: "E", octave: 5 },
            { name: "E♭", octave: 5 }
        ]);
    });
});

describe("Time signature changes", () => {
    const timeAttr = (beats, beatType) =>
        `<attributes><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time></attributes>`;
    const keyAttr = fifths => `<attributes><key><fifths>${fifths}</fifths></key></attributes>`;
    const tiedNote = (step, octave, type, tie) =>
        `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch>` +
        `<duration>1</duration><type>${type}</type><tie type="${tie}"/></note>`;
    const meterOf = (blocks, meterBlock) => {
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        const divide = byIndex.get(meterBlock[4][2]);
        return [byIndex.get(meterBlock[4][1])[1][1].value, byIndex.get(divide[4][2])[1][1].value];
    };
    const walkFlow = (blocks, onBlock) => {
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        const walk = startId => {
            let id = startId;
            while (id !== null && id !== undefined) {
                const block = byIndex.get(id);
                if (!block) break;
                const name = blockName(block);
                onBlock(block, name, byIndex);
                if (name === "repeat") {
                    walk(block[4][2]);
                    id = block[4][3];
                } else if (name === "tie") {
                    walk(block[4][1]);
                    id = block[4][2];
                } else if (name === "newstaccato") {
                    walk(byIndex.get(block[4][2])[4][1]);
                    id = block[4][3];
                } else if (
                    name === "start" ||
                    name === "print" ||
                    name === "setturtlename2" ||
                    name === "settimbre"
                ) {
                    id = block[4][2];
                } else if (
                    name === "meter" ||
                    name === "setbpm3" ||
                    name === "setkey2" ||
                    name === "setsynthvolume" ||
                    name === "newnote"
                ) {
                    id = block[4][3];
                } else {
                    id = block[4][1];
                }
            }
        };
        const start = blocks.find(b => blockName(b) === "start");
        walk(start[4][1]);
    };
    const flowNotes = blocks => {
        const result = [];
        walkFlow(blocks, (block, name) => {
            if (name === "newnote") result.push(block);
        });
        return result;
    };
    const flowMeters = blocks => {
        const result = [];
        walkFlow(blocks, (block, name) => {
            if (name === "meter") result.push(meterOf(blocks, block));
        });
        return result;
    };
    const flowVolumes = blocks => {
        const result = [];
        walkFlow(blocks, (block, name, byIndex) => {
            if (name === "setsynthvolume") result.push(byIndex.get(block[4][2])[1][1].value);
        });
        return result;
    };
    const flowTempos = blocks => {
        const result = [];
        walkFlow(blocks, (block, name, byIndex) => {
            if (name === "setbpm3") {
                const divide = byIndex.get(block[4][2]);
                result.push([
                    byIndex.get(block[4][1])[1][1].value,
                    byIndex.get(divide[4][2])[1][1].value
                ]);
            }
        });
        return result;
    };
    const tempoValues = blocks => {
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        return blocks
            .filter(b => blockName(b) === "setbpm3")
            .map(b => {
                const divide = byIndex.get(b[4][2]);
                return [byIndex.get(b[4][1])[1][1].value, byIndex.get(divide[4][2])[1][1].value];
            });
    };

    it("preserves meter changes across measures in order (4/4 -> 3/4 -> 4/4)", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            SIMPLE_NOTE("G", 4, "quarter") +
            "</measure>" +
            `<measure number="3">${timeAttr(4, 4)}` +
            SIMPLE_NOTE("C", 5, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [4, 4]
        ]);
        expect(pitches(blocks).map(p => p.name)).toEqual(["C", "D", "G", "C"]);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const meters = blocks.filter(b => blockName(b) === "meter");
        expect(meters[1][4][3]).toBe(meters[1][0] + 5);
        expect(blocks[meters[1][4][3]][4][1]).toBe(notes[2][0]);
        expect(blocks[meters[2][4][3]][4][1]).toBe(notes[3][0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("supports additive beat counts in subsequent meter changes", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr("3+2", 8)}` +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure>" +
            `<measure number="3">${timeAttr(4, 4)}` +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [5, 8],
            [4, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("defaults measure 1 to 4/4 when only measure 2 specifies a time signature", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("does not treat a mid-measure-1 time signature as the initial meter", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "quarter") + timeAttr(3, 4) + SIMPLE_NOTE("D", 4, "quarter"),
            "<divisions>1</divisions>"
        );

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("skips redundant meter changes and back-to-back round-trip changes before one note", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(4, 4)}` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure>" +
            `<measure number="3">${timeAttr(3, 4)}${timeAttr(4, 4)}` +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([[4, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it.each([
        ["missing beat-type", "<time><beats>3</beats></time>"],
        ["missing beats", "<time><beat-type>8</beat-type></time>"],
        ["senza-misura", "<time><senza-misura/></time>"],
        ["malformed additive beats", "<time><beats>3+</beats><beat-type>8</beat-type></time>"],
        ["negative additive term", "<time><beats>5+-2</beats><beat-type>8</beat-type></time>"],
        ["non-numeric beats", "<time><beats>x</beats><beat-type>4</beat-type></time>"],
        ["fractional beats", "<time><beats>3.5</beats><beat-type>4</beat-type></time>"],
        [
            "fractional additive beats",
            "<time><beats>1.5+1.5</beats><beat-type>4</beat-type></time>"
        ],
        ["beat count above 16", "<time><beats>17</beats><beat-type>4</beat-type></time>"],
        ["additive beats above 16", "<time><beats>8+9</beats><beat-type>8</beat-type></time>"],
        ["zero beat-type", "<time><beats>3</beats><beat-type>0</beat-type></time>"],
        ["negative beat-type", "<time><beats>3</beats><beat-type>-4</beat-type></time>"],
        ["fractional beat-type", "<time><beats>3</beats><beat-type>2.5</beat-type></time>"],
        [
            "incomplete composite pair",
            "<time><beats>2</beats><beat-type>4</beat-type><beats>3</beats></time>"
        ],
        [
            "composite beats above 16",
            "<time><beats>5</beats><beat-type>4</beat-type><beats>7</beats><beat-type>8</beat-type></time>"
        ],
        ["reordered composite tags", "<time><beat-type>4</beat-type><beats>2</beats></time>"]
    ])("keeps the active meter after malformed mid-score %s", async (_, timeXml) => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2"><attributes>${timeXml}</attributes>` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([[3, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("normalizes mid-score composite time signatures to a common denominator", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2"><attributes><time>' +
            "<beats>2</beats><beat-type>4</beat-type><beats>3</beats><beat-type>8</beat-type>" +
            "<interchangeable><beats>6</beats><beat-type>8</beat-type></interchangeable>" +
            "</time></attributes>" +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [7, 8]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("splits a tied note at a meter change inside a tie block so the meter runs at the barline", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const meters = blocks.filter(b => blockName(b) === "meter");
        const ties = blocks.filter(b => blockName(b) === "tie");

        expect(ties).toHaveLength(1);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4]
        ]);
        expect(ties[0][4][1]).toBe(notes[0][0]);
        expect(byIndex.get(notes[0][4][3])[4][1]).toBe(meters[1][0]);
        expect(byIndex.get(meters[1][4][3])[4][1]).toBe(notes[1][0]);
        expect(byIndex.get(notes[1][4][3])[4][1]).toBeNull();
        expect(byIndex.get(ties[0][4][2])[4][1]).toBe(notes[2][0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("marks middle segments when a tie spans two meter changes", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="3">${timeAttr(2, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const ties = blocks.filter(b => blockName(b) === "tie");

        expect(ties).toHaveLength(1);
        expect(notes).toHaveLength(3);
        expect(notes.map(n => n[1][1].abcTempoContinuation === true)).toEqual([false, true, false]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("wraps staccato outside the tie clamp and keeps lyrics on the opening segment", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>" +
            '<tie type="start"/><notations><articulations><staccato/></articulations></notations>' +
            "<lyric><text>hold</text></lyric></note>" +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const staccatos = blocks.filter(b => blockName(b) === "newstaccato");
        const ties = blocks.filter(b => blockName(b) === "tie");
        const byIndex = new Map(blocks.map(b => [b[0], b]));

        expect(staccatos).toHaveLength(1);
        expect(ties).toHaveLength(1);
        expect(byIndex.get(staccatos[0][4][2])[4][1]).toBe(ties[0][0]);
        expect(lyricTexts(blocks)).toEqual(["hold"]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("flushes an unclosed tie before emitting a meter change for the following note", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const meters = blocks.filter(b => blockName(b) === "meter");

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(0);
        expect(blocks[meters[1][4][3]][4][1]).toBe(notes[1][0]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("omits a redundant meter block when a tie crosses 4/4 -> 3/4 -> 4/4", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}${timeAttr(4, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([[4, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("places a meter change before a same-offset tempo change and scales tempo with the new meter", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 8)}` +
            '<direction><sound tempo="90"/></direction>' +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const meters = blocks.filter(b => blockName(b) === "meter");
        const temposList = blocks.filter(b => blockName(b) === "setbpm3");

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8]
        ]);
        expect(blocks[meters[1][4][3]][4][1]).toBe(temposList[1][0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("processes same-offset attributes before a preceding tempo direction", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="90"/></direction>' +
            timeAttr(3, 8) +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const meters = blocks.filter(b => blockName(b) === "meter");
        const temposList = blocks.filter(b => blockName(b) === "setbpm3");

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8]
        ]);
        expect(blocks[meters[1][4][3]][4][1]).toBe(temposList[1][0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("scales a later tempo change by an earlier meter change", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 8)}` +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure>" +
            '<measure number="3"><direction><sound tempo="90"/></direction>' +
            SIMPLE_NOTE("E", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("orders meter before key, dynamic, and note when all change together", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}${keyAttr(1)}` +
            "<direction><direction-type><dynamics><f/></dynamics></direction-type></direction>" +
            SIMPLE_NOTE("G", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        const meter = blocks.filter(b => blockName(b) === "meter")[1];
        const key = byIndex.get(byIndex.get(meter[4][3])[4][1]);
        const volume = byIndex.get(key[4][3]);
        const note = byIndex.get(volume[4][3]);

        expect(blockName(key)).toBe("setkey2");
        expect(blockName(volume)).toBe("setsynthvolume");
        expect(blockName(note)).toBe("newnote");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("resets the meter (and scales tempo reset) at the start of each repeat pass", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 8)}` +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure>" +
            `<measure number="3">${timeAttr(4, 4)}` +
            SIMPLE_NOTE("E", 4, "quarter") +
            '<barline location="right"><repeat direction="backward"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const repeat = blocks.find(b => blockName(b) === "repeat");
        const firstInside = blocks[repeat[4][2]];

        // D already carries its own 3/8 meter block inside the repeat, so there
        // must be no duplicate meter block prepended ahead of it.
        expect(blockName(firstInside)).toBe("setbpm3");
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [240, 8]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8],
            [4, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("resets the meter when a repeat changes meter after its opening note", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="right"><repeat direction="backward"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const repeat = blocks.find(b => blockName(b) === "repeat");
        const reset = blocks[repeat[4][2]];

        expect(blockName(reset)).toBe("meter");
        expect(meterOf(blocks, reset)).toEqual([4, 4]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("resets and restores meter across flattened first and second endings", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(3, 4)}` +
            SIMPLE_NOTE("G", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("does not duplicate meter before a second ending that declares its own meter", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(3, 4)}` +
            SIMPLE_NOTE("G", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            `<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>${timeAttr(2, 4)}` +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [4, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("restores meter before an inherited second ending even when the repeat starts on its own meter block", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2"><barline location="left"><repeat direction="forward"/></barline>${timeAttr(3, 4)}` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure>" +
            `<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(2, 4)}` +
            SIMPLE_NOTE("G", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [2, 4],
            [3, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("preserves meter changes in every voice split from a multi-voice part", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "<backup><duration>1</duration></backup>" +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "<backup><duration>1</duration></backup>" +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const meters = blocks.filter(b => blockName(b) === "meter");

        expect(meters.map(m => meterOf(blocks, m))).toEqual([
            [4, 4],
            [3, 4],
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("does not emit a trailing meter block when no note follows", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}</measure></part></score-partwise>`;

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([[4, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("splits a first-ending tie at a barline meter change and keeps body cloning intact", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            timeAttr(3, 4) +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            timeAttr(2, 4) +
            tiedNote("C", 4, "quarter", "stop") +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const ties = blocks.filter(b => blockName(b) === "tie");

        expect(ties).toHaveLength(1);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [2, 4],
            [4, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps leading meter and tempo blocks connected after an empty first measure", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction></measure>' +
            `<measure number="2">${timeAttr(3, 8)}` +
            '<direction><sound tempo="90"/></direction>' +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const timbres = blocks.filter(b => blockName(b) === "settimbre");
        const meters = blocks.filter(b => blockName(b) === "meter");

        expect(timbres[0][4][2]).toBe(meters[1][0]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("ignores earlier pre-note measure-1 time elements overridden before the first note", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>3</beats><beat-type>8</beat-type></time></attributes>' +
            "<attributes><time><beats>3</beats></time></attributes>" +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([[3, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("resets meter on repeat clones when a cross-meter tie begins the repeated range", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            '<barline location="right"><repeat direction="backward" times="2"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("merges same-meter tie segments and splits only at the meter change", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            tiedNote("C", 4, "quarter", "start") +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(1);
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps leading meter and tempo reachable when a repeat starts after an empty first measure", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction></measure>' +
            `<measure number="2">${timeAttr(3, 8)}` +
            '<direction><sound tempo="90"/></direction>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("D", 4, "eighth") +
            '<barline location="right"><repeat direction="backward" times="2"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const timbres = blocks.filter(b => blockName(b) === "settimbre");
        const meters = blocks.filter(b => blockName(b) === "meter");

        expect(timbres[0][4][2]).toBe(meters[1][0]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8],
            [180, 8]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps pre-note measure-1 fallback consistent and preserves mid-bar changes across voices", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>3</beats><beat-type>8</beat-type></time></attributes>' +
            "<attributes><time><beats>3</beats></time></attributes>" +
            SIMPLE_NOTE("C", 4, "quarter") +
            timeAttr(2, 4) +
            SIMPLE_NOTE("D", 4, "quarter") +
            "<backup><duration>2</duration></backup>" +
            SIMPLE_NOTE("E", 3, "quarter") +
            SIMPLE_NOTE("F", 3, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const meters = blocks.filter(b => blockName(b) === "meter");

        expect(meters.map(m => meterOf(blocks, m))).toEqual([
            [3, 4],
            [2, 4],
            [3, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("handles times=3 and staccato on a first-ending cross-meter tie", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            timeAttr(2, 4) +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>" +
            '<tie type="stop"/><notations><articulations><staccato/></articulations></notations></note>' +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="3"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const ties = blocks.filter(b => blockName(b) === "tie");
        const staccatos = blocks.filter(b => blockName(b) === "newstaccato");

        expect(ties).toHaveLength(2);
        expect(staccatos).toHaveLength(2);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("does not duplicate meter or key when a second ending resets to the body meter after a key change", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(3, 4)}${keyAttr(1)}` +
            SIMPLE_NOTE("G", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            "</measure>" +
            `<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>${timeAttr(4, 4)}` +
            SIMPLE_NOTE("F", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const secondEndingNote = notes[2];
        const secondEndingMeter = byIndex.get(byIndex.get(secondEndingNote[4][0])[4][0]);
        const restoredKey = byIndex.get(secondEndingMeter[4][0]);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [4, 4],
            [4, 4]
        ]);
        expect(blockName(secondEndingMeter)).toBe("meter");
        expect(blockName(restoredKey)).toBe("setkey2");
        expect(byIndex.get(restoredKey[4][1])[1][1].value).toBe("G");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it.each([
        [
            "8/4 + 2/8",
            "<beats>8</beats><beat-type>4</beat-type><beats>2</beats><beat-type>8</beat-type>",
            [9, 4]
        ],
        [
            "4/4 + 12/8",
            "<beats>4</beats><beat-type>4</beat-type><beats>12</beats><beat-type>8</beat-type>",
            [5, 2]
        ]
    ])("reduces composite %s exceeding 16 beats when reducible", async (_, innerXml, expected) => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2"><attributes><time>${innerXml}</time></attributes>` +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([[4, 4], expected]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it.each([
        [
            "attributes before direction",
            `${timeAttr(3, 8)}<direction><sound tempo="90"/></direction>`
        ],
        [
            "direction before attributes",
            `<direction><sound tempo="90"/></direction>${timeAttr(3, 8)}`
        ]
    ])(
        "applies bar-opening attributes after a left repeat barline before tempo (%s)",
        async (_, midXml) => {
            const xml =
                '<score-partwise><part id="P1">' +
                '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
                '<direction><sound tempo="120"/></direction>' +
                SIMPLE_NOTE("C", 4, "quarter") +
                "</measure>" +
                '<measure number="2"><barline location="left"><repeat direction="forward"/></barline>' +
                midXml +
                SIMPLE_NOTE("D", 4, "eighth") +
                '<barline location="right"><repeat direction="backward" times="2"/></barline>' +
                "</measure></part></score-partwise>";

            const { blocks } = await parseAndCapture(xml);
            const meters = blocks.filter(b => blockName(b) === "meter");
            const temposList = blocks.filter(b => blockName(b) === "setbpm3");

            expect(flowMeters(blocks)).toEqual([
                [4, 4],
                [3, 8]
            ]);
            expect(tempoValues(blocks)).toEqual([
                [120, 4],
                [180, 8],
                [180, 8]
            ]);
            expect(blocks[meters[1][4][3]][4][1]).toBe(temposList[1][0]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            expect(findPositionMismatches(blocks)).toEqual([]);
        }
    );

    it("handles bar-opening divisions + time changes before a preceding direction", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note>" +
            "</measure>" +
            '<measure number="2"><barline location="left"><repeat direction="forward"/></barline>' +
            '<direction><sound tempo="90"/></direction>' +
            "<attributes><divisions>8</divisions><time><beats>3</beats><beat-type>8</beat-type></time></attributes>" +
            "<note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration></note>" +
            '<barline location="right"><repeat direction="backward" times="2"/></barline>' +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8],
            [180, 8]
        ]);
        expect(noteValues(blocks)).toEqual([
            [4, 16],
            [4, 32]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("processes a long consecutive run of same-offset directions before attributes in one pass", async () => {
        const wordsDirections =
            "<direction><direction-type><words>x</words></direction-type></direction>".repeat(1500);
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            SIMPLE_NOTE("C", 4, "quarter") +
            "</measure>" +
            `<measure number="2">${wordsDirections}` +
            '<direction><sound tempo="90"/></direction>' +
            timeAttr(3, 8) +
            SIMPLE_NOTE("D", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it.each([2, 3])(
        "detaches the inner hidden link from the first-ending meter on final-pass staccato clones (times=%i)",
        async times => {
            const xml =
                '<score-partwise><part id="P1">' +
                '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
                '<barline location="left"><repeat direction="forward"/></barline>' +
                "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>" +
                '<tie type="start"/><notations><articulations><staccato/></articulations></notations></note>' +
                '<barline location="left"><ending number="1" type="start"/></barline>' +
                timeAttr(2, 4) +
                tiedNote("C", 4, "quarter", "stop") +
                `<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="${times}"/></barline>` +
                '<barline location="left"><ending number="2" type="start"/></barline>' +
                SIMPLE_NOTE("E", 4, "quarter") +
                "</measure></part></score-partwise>";

            const { blocks } = await parseAndCapture(xml);
            const byIndex = new Map(blocks.map(b => [b[0], b]));
            const staccatos = blocks.filter(b => blockName(b) === "newstaccato");
            const finalPassStaccato = staccatos[staccatos.length - 1];
            const finalInnerNote = byIndex.get(byIndex.get(finalPassStaccato[4][2])[4][1]);
            const finalInnerHidden = byIndex.get(finalInnerNote[4][3]);

            expect(blockName(finalInnerNote)).toBe("newnote");
            expect(finalInnerHidden[4][1]).toBeNull();
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            expect(findPositionMismatches(blocks)).toEqual([]);
        }
    );

    it("preserves opening dynamics on intermediate repeat passes when the entry note ties across endings", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>" +
            tiedNote("C", 4, "quarter", "start") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            timeAttr(2, 4) +
            tiedNote("C", 4, "quarter", "stop") +
            "<direction><direction-type><dynamics><f/></dynamics></direction-type></direction>" +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="3"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(flowVolumes(blocks)).toEqual([35, 80, 35, 80, 35]);
        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(2);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a repeat-body cross-meter tie in one sustained sequence into a same-meter first ending", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>' +
            tiedNote("C", 4, "quarter", "stop") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="2"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const ties = blocks.filter(b => blockName(b) === "tie");

        expect(ties).toHaveLength(2);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 2],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [4, 4],
            [3, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a repeat-body cross-meter tie sustained across cross-meter and staccato first endings (times=3)", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(2, 4)}` +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>" +
            '<tie type="stop"/><notations><articulations><staccato/></articulations></notations></note>' +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="3"/></barline>' +
            "</measure>" +
            `<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>${timeAttr(4, 4)}` +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const ties = blocks.filter(b => blockName(b) === "tie");
        const staccatos = blocks.filter(b => blockName(b) === "newstaccato");
        const notes = flowNotes(blocks);

        expect(ties).toHaveLength(3);
        expect(staccatos).toHaveLength(2);
        expect(notes.map(n => n[1][1].abcTempoContinuation === true)).toEqual([
            false,
            true,
            false,
            false,
            true,
            false,
            false,
            false,
            false
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [2, 4],
            [4, 4],
            [3, 4],
            [2, 4],
            [4, 4],
            [3, 4],
            [4, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps a repeat-body cross-meter tie sustained through a multi-measure first ending", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>' +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="4">${timeAttr(2, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="2"/></barline>' +
            "</measure>" +
            '<measure number="5"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(2);
        expect(flowNotes(blocks).map(n => noteValueOf(blocks, n))).toEqual([
            [1, 4],
            [1, 2],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [2, 4],
            [4, 4],
            [3, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("reduces initial composite 8/4 + 2/8 exceeding 16 beats to 9/4", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "quarter"),
            "<divisions>1</divisions><time><beats>8</beats><beat-type>4</beat-type><beats>2</beats><beat-type>8</beat-type></time>"
        );

        const { blocks } = await parseAndCapture(xml);

        expect(flowMeters(blocks)).toEqual([[9, 4]]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("continues a cross-meter first-ending tie across a second meter+tempo change inside ending 1", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(3, 8)}` +
            '<direction><sound tempo="90"/></direction>' +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="3">${timeAttr(2, 4)}<direction><sound tempo="100"/></direction>` +
            tiedNote("C", 4, "quarter", "stop") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="2"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const notes = flowNotes(blocks);

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(1);
        expect(notes.map(n => n[1][1].abcTempoContinuation === true)).toEqual([
            false,
            true,
            false,
            false,
            false
        ]);
        expect(notes.map(n => noteValueOf(blocks, n))).toEqual([
            [1, 4],
            [1, 8],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8],
            [2, 4],
            [4, 4],
            [2, 4]
        ]);
        expect(flowTempos(blocks)).toEqual([
            [120, 4],
            [180, 8],
            [100, 4],
            [120, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps simultaneous meter and tempo changes inside a first-ending tie clamp", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(3, 8)}` +
            '<direction><sound tempo="90"/></direction>' +
            tiedNote("C", 4, "eighth", "stop") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="2"/></barline>' +
            "</measure>" +
            '<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "eighth") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const byIndex = new Map(blocks.map(b => [b[0], b]));
        const ties = blocks.filter(b => blockName(b) === "tie");
        const meters = blocks.filter(b => blockName(b) === "meter");
        const temposList = blocks.filter(b => blockName(b) === "setbpm3");

        expect(ties).toHaveLength(1);
        expect(flowNotes(blocks).map(n => noteValueOf(blocks, n))).toEqual([
            [1, 4],
            [1, 8],
            [1, 4],
            [1, 8]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8],
            [4, 4],
            [3, 8]
        ]);
        expect(flowTempos(blocks)).toEqual([
            [120, 4],
            [180, 8],
            [120, 4]
        ]);
        expect(byIndex.get(meters[1][4][3])[4][1]).toBe(temposList[1][0]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("keeps an open tie sustained across tempo and simultaneous meter+tempo changes", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 8)}<direction><sound tempo="90"/></direction>` +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="3">${timeAttr(2, 4)}<direction><sound tempo="100"/></direction>` +
            tiedNote("C", 4, "quarter", "stop") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(1);
        expect(notes.map(n => n[1][1].abcTempoContinuation === true)).toEqual([false, true, false]);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 8],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8],
            [2, 4]
        ]);
        expect(tempoValues(blocks)).toEqual([
            [120, 4],
            [180, 8],
            [100, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("merges round-trip tempo changes during an open tie and flushes trailing tempo before unrelated notes", async () => {
        const roundTripXml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="90"/></direction><direction><sound tempo="120"/></direction>' +
            tiedNote("C", 4, "quarter", "stop") +
            "</measure></part></score-partwise>";

        const { blocks: rtBlocks } = await parseAndCapture(roundTripXml);
        expect(rtBlocks.filter(b => blockName(b) === "tie")).toHaveLength(0);
        expect(noteValues(rtBlocks)).toEqual([[1, 2]]);
        expect(tempoValues(rtBlocks)).toEqual([[120, 4]]);
        expect(findUnreciprocatedConnections(rtBlocks)).toEqual([]);
        expect(findPositionMismatches(rtBlocks)).toEqual([]);

        const unclosedXml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            '<measure number="2"><direction><sound tempo="90"/></direction>' +
            SIMPLE_NOTE("D", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks: unclosedBlocks } = await parseAndCapture(unclosedXml);
        const byIndex = new Map(unclosedBlocks.map(b => [b[0], b]));
        const notes = unclosedBlocks.filter(b => blockName(b) === "newnote");
        const temposList = unclosedBlocks.filter(b => blockName(b) === "setbpm3");

        expect(unclosedBlocks.filter(b => blockName(b) === "tie")).toHaveLength(0);
        expect(tempoValues(unclosedBlocks)).toEqual([
            [120, 4],
            [90, 4]
        ]);
        expect(byIndex.get(notes[1][4][0])[4][0]).toBe(temposList[1][0]);
        expect(findUnreciprocatedConnections(unclosedBlocks)).toEqual([]);
        expect(findPositionMismatches(unclosedBlocks)).toEqual([]);
    });

    it("keeps body staccato wrapped around multi-segment body ties across cross-meter first endings", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>" +
            '<tie type="start"/><notations><articulations><staccato/></articulations></notations></note>' +
            "</measure>" +
            `<measure number="2">${timeAttr(3, 4)}` +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="3"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(2, 4)}` +
            tiedNote("C", 4, "quarter", "stop") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="2"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);
        const staccatos = blocks.filter(b => blockName(b) === "newstaccato");

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(2);
        expect(staccatos).toHaveLength(2);
        expect(flowNotes(blocks).map(n => noteValueOf(blocks, n))).toEqual([
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4]
        ]);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 4],
            [2, 4],
            [4, 4],
            [3, 4],
            [2, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("breaks an ending tie continuation cleanly on a different pitch and applies deferred meter+tempo", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
            '<direction><sound tempo="120"/></direction>' +
            '<barline location="left"><repeat direction="forward"/></barline>' +
            tiedNote("C", 4, "quarter", "start") +
            "</measure>" +
            `<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${timeAttr(3, 8)}` +
            '<direction><sound tempo="90"/></direction>' +
            '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type><tie type="stop"/><tie type="start"/></note>' +
            "</measure>" +
            `<measure number="3">${timeAttr(2, 4)}<direction><sound tempo="100"/></direction>` +
            SIMPLE_NOTE("D", 4, "quarter") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward" times="2"/></barline>' +
            "</measure>" +
            '<measure number="4"><barline location="left"><ending number="2" type="start"/></barline>' +
            SIMPLE_NOTE("E", 4, "quarter") +
            "</measure></part></score-partwise>";

        const { blocks } = await parseAndCapture(xml);

        expect(blocks.filter(b => blockName(b) === "tie")).toHaveLength(1);
        expect(flowMeters(blocks)).toEqual([
            [4, 4],
            [3, 8],
            [2, 4],
            [4, 4],
            [2, 4]
        ]);
        expect(flowTempos(blocks)).toEqual([
            [120, 4],
            [180, 8],
            [100, 4],
            [120, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });
});
