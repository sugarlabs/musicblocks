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
const {
    DRUM_MIDI_MAP,
    REVERSE_DRUM_MIDI_MAP,
    MIDI_INSTRUMENTS
} = require("../../utils/musicutils-constants.js");

global.DRUM_MIDI_MAP = DRUM_MIDI_MAP;
global.REVERSE_DRUM_MIDI_MAP = REVERSE_DRUM_MIDI_MAP;
global._ = jest.fn(str => str);
global.MIDI_INSTRUMENTS = MIDI_INSTRUMENTS;
global.VOICENAMES = [
    ["harmonium", "harmonium", "images/voices.svg", "string"],
    ["mandolin", "mandolin", "images/voices.svg", "string"]
];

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

    it.each([3, 4])(
        "places a partial-backup tempo at its exact note boundary (divisions %i)",
        async divisions => {
            const note = "<note><rest/><duration>1</duration></note>";
            const xml = scorePartwise(
                note.repeat(3) +
                    "<backup><duration>2</duration></backup>" +
                    '<direction><sound tempo="90"/></direction>' +
                    note.repeat(2),
                `<divisions>${divisions}</divisions>`
            );
            const { blocks } = await parseAndCapture(xml);
            const notes = blocks.filter(b => blockName(b) === "newnote");
            const changes = blocks.filter(b => blockName(b) === "setbpm3");
            expect(changes).toHaveLength(2);
            expect(notes[1][4][0]).toBe(changes[0][0] + 5);
            expect(notes[4][4][0]).toBe(changes[1][0] + 5);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    );

    it.each([3, 4])(
        "keeps document order for equivalent tempo offsets (divisions %i)",
        async divisions => {
            const note = "<note><rest/><duration>1</duration></note>";
            const xml = scorePartwise(
                note.repeat(3) +
                    "<backup><duration>2</duration></backup>" +
                    '<sound tempo="90"/>' +
                    "<backup><duration>1</duration></backup>" +
                    "<forward><duration>1</duration></forward>" +
                    '<sound tempo="120"/>' +
                    note.repeat(2),
                `<divisions>${divisions}</divisions>`
            );
            const { blocks } = await parseAndCapture(xml);
            expect(tempos(blocks)).toEqual([90, 120, 90, 120]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    );

    it.each([
        "<note><rest/><duration>1</duration></note>",
        "<forward><duration>1</duration></forward>"
    ])("keeps a tiny positive tempo offset after its first duration: %s", async first => {
        const xml = scorePartwise(
            first + '<sound tempo="90"/>' + "<note><rest/><duration>1</duration></note>",
            "<divisions>100000000000</divisions>"
        );
        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");
        expect(tempo[4][0]).toBe(notes[0][4][3]);
        expect(notes[1][4][0]).toBe(tempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it.each([
        [3, 27, 26],
        [5, 15, 14],
        [13, 11, 10],
        [10, 100, 0]
    ])(
        "keeps long fractional timelines aligned (divisions %i)",
        async (divisions, count, backup) => {
            const note = "<note><rest/><duration>1</duration></note>";
            const xml = scorePartwise(
                note.repeat(count) +
                    (backup ? `<backup><duration>${backup}</duration></backup>` : "") +
                    '<sound tempo="90"/>' +
                    note,
                `<divisions>${divisions}</divisions>`
            );
            const { blocks } = await parseAndCapture(xml);
            const notes = blocks.filter(b => blockName(b) === "newnote");
            const tempo = blocks.find(b => blockName(b) === "setbpm3");
            expect(tempo[4][0]).toBe(notes[backup ? count - backup - 1 : count - 1][4][3]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    );

    it("places a tempo after a long fractional backup", async () => {
        const note = "<note><rest/><duration>1</duration></note>";
        const xml = scorePartwise(
            note.repeat(15) +
                "<backup><duration>14</duration></backup>" +
                '<sound tempo="90"/>' +
                note.repeat(14),
            "<divisions>5</divisions>"
        );
        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const changes = blocks.filter(b => blockName(b) === "setbpm3");
        expect(changes).toHaveLength(2);
        expect(notes[1][4][0]).toBe(changes[0][0] + 5);
        expect(notes[16][4][0]).toBe(changes[1][0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("uses the second voice tempo at beat zero after a fractional backup", async () => {
        const note = "<note><rest/><duration>1</duration></note>";
        const xml = scorePartwise(
            '<sound tempo="60"/>' +
                note.repeat(3) +
                "<backup><duration>3</duration></backup>" +
                '<direction><sound tempo="90"/></direction>' +
                note.repeat(3),
            "<divisions>5</divisions>"
        );
        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([90, 90]);
    });

    it("places a tempo from the second voice on the same beat in both stacks", async () => {
        const xml = scorePartwise(
            SIMPLE_NOTE("C", 4, "quarter") +
                SIMPLE_NOTE("D", 4, "quarter") +
                "<backup><duration>2</duration></backup>" +
                SIMPLE_NOTE("E", 4, "quarter") +
                '<direction><sound tempo="90"/></direction>' +
                SIMPLE_NOTE("F", 4, "quarter"),
            "<divisions>1</divisions>"
        );

        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([90, 90]);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const changes = blocks.filter(b => blockName(b) === "setbpm3");
        for (const [voice, tempo] of changes.entries()) {
            expect(tempo[4][0]).toBe(notes[2 * voice][4][3]);
            expect(notes[2 * voice + 1][4][0]).toBe(tempo[0] + 5);
        }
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
        ["x", "4", 4, 4],
        ["3+", "8", 4, 8],
        ["+3", "8", 4, 8],
        ["3++2", "8", 4, 8],
        ["", "4", 4, 4],
        ["3", "0", 3, 4]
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
});

describe("Test 8b: Pickup", () => {
    const THREE_FOUR =
        "<divisions>1</divisions><time><beats>3</beats><beat-type>4</beat-type></time>";
    // One <measure> per string, the first one implicit and holding the attributes.
    const pickupScore = (measures, attributes = THREE_FOUR) =>
        '<score-partwise><part id="P1">' +
        measures
            .map((notes, index) =>
                index === 0
                    ? `<measure number="0" implicit="yes"><attributes>${attributes}</attributes>${notes}</measure>`
                    : `<measure number="${index}">${notes}</measure>`
            )
            .join("") +
        "</part></score-partwise>";
    const quarters = (...steps) => steps.map(step => SIMPLE_NOTE(step, 4, "quarter")).join("");

    // Each pickup block's [numerator, denominator].
    const pickupsOf = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        return blocks
            .filter(block => blockName(block) === "pickup")
            .map(pickup => {
                const divide = byId.get(pickup[4][1]);
                return [byId.get(divide[4][1])[1][1].value, byId.get(divide[4][2])[1][1].value];
            });
    };

    // The blocks from the meter down to settimbre, following each one's next link.
    const preambleOf = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        const names = [];
        let block = blocks.find(b => blockName(b) === "meter");
        while (block !== undefined) {
            if (blockName(block) !== "vspace") names.push(blockName(block));
            if (blockName(block) === "settimbre") break;
            block = byId.get(block[4].at(-1));
        }
        return names;
    };

    it("imports a short first measure as a pickup block", async () => {
        const { blocks } = await parseAndCapture(
            pickupScore([quarters("G"), quarters("C", "D", "E"), quarters("F", "G", "A")])
        );

        expect(pickupsOf(blocks)).toEqual([[1, 4]]);
        expect(preambleOf(blocks)).toEqual(["meter", "setkey2", "pickup", "settimbre"]);
        expect(noteValues(blocks)).toHaveLength(7);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("puts the pickup between the key and the tempo", async () => {
        const tempo =
            "<direction><direction-type><metronome><beat-unit>quarter</beat-unit>" +
            '<per-minute>90</per-minute></metronome></direction-type><sound tempo="90"/></direction>';
        const { blocks } = await parseAndCapture(
            pickupScore([tempo + quarters("G"), quarters("C", "D", "E")])
        );

        expect(pickupsOf(blocks)).toEqual([[1, 4]]);
        expect(preambleOf(blocks)).toEqual(["meter", "setkey2", "pickup", "setbpm3", "settimbre"]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("measures the pickup from its notes and gaps, not chord tones or grace notes", async () => {
        const eighth = (step, extra = "") =>
            `<note>${extra}<pitch><step>${step}</step><octave>4</octave></pitch>` +
            "<duration>2</duration><type>eighth</type></note>";
        const grace =
            "<note><grace/><pitch><step>B</step><octave>3</octave></pitch><type>16th</type></note>";
        const { blocks } = await parseAndCapture(
            pickupScore(
                [
                    grace +
                        eighth("C") +
                        eighth("E", "<chord/>") +
                        "<forward><duration>1</duration></forward>",
                    quarters("C", "D", "E")
                ],
                "<divisions>4</divisions><time><beats>3</beats><beat-type>4</beat-type></time>"
            )
        );

        expect(pickupsOf(blocks)).toEqual([[3, 16]]);
    });

    it("leaves out the pickup when the first measure is full or is the only one", async () => {
        const full = await parseAndCapture(
            pickupScore([quarters("C", "D", "E"), quarters("F", "G", "A")])
        );
        const alone = await parseAndCapture(pickupScore([quarters("G")]));

        expect(pickupsOf(full.blocks)).toEqual([]);
        expect(preambleOf(full.blocks)).toEqual(["meter", "setkey2", "settimbre"]);
        expect(pickupsOf(alone.blocks)).toEqual([]);
    });

    it("leaves out the pickup when the first measure has no length", async () => {
        const empty = await parseAndCapture(pickupScore(["", quarters("C", "D", "E")]));
        const blankForward = await parseAndCapture(
            pickupScore(["<forward><duration></duration></forward>", quarters("C", "D", "E")])
        );

        for (const { blocks } of [empty, blankForward]) {
            expect(pickupsOf(blocks)).toEqual([]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    });

    it("imports a pickup that has no note value of its own", async () => {
        const thirtySecond =
            "<note><pitch><step>D</step><octave>4</octave></pitch>" +
            "<duration>1</duration><type>32nd</type></note>";
        const tripletEighth =
            "<note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration>" +
            "<type>eighth</type><time-modification><actual-notes>3</actual-notes>" +
            "<normal-notes>2</normal-notes></time-modification></note>";
        const short = await parseAndCapture(
            pickupScore(
                [thirtySecond, quarters("C", "D", "E")],
                "<divisions>8</divisions><time><beats>3</beats><beat-type>4</beat-type></time>"
            )
        );
        const triplet = await parseAndCapture(
            pickupScore(
                [tripletEighth, quarters("C", "D", "E")],
                "<divisions>3</divisions><time><beats>3</beats><beat-type>4</beat-type></time>"
            )
        );

        expect(pickupsOf(short.blocks)).toEqual([[1, 32]]);
        expect(pickupsOf(triplet.blocks)).toEqual([[1, 12]]);
        expect(preambleOf(short.blocks)).toEqual(["meter", "setkey2", "pickup", "settimbre"]);
    });

    it("imports a pickup that only a decimal duration gives the length of", async () => {
        const shortNote =
            "<note><pitch><step>G</step><octave>4</octave></pitch>" +
            "<duration>0.1</duration></note>";
        const { blocks } = await parseAndCapture(pickupScore([shortNote, quarters("C", "D", "E")]));

        expect(pickupsOf(blocks)).toEqual([[1, 40]]);
    });

    it("gives a voice that rests through the pickup the same pickup", async () => {
        const voice = (n, notes) => notes.replace(/<\/pitch>/g, `</pitch><voice>${n}</voice>`);
        const bass =
            "<backup><duration>3</duration></backup>" +
            "<note><pitch><step>C</step><octave>3</octave></pitch><voice>2</voice>" +
            "<duration>3</duration><type>half</type><dot/></note>";
        const { blocks } = await parseAndCapture(
            pickupScore([voice(1, quarters("G")), voice(1, quarters("C", "D", "E")) + bass])
        );

        expect(pickupsOf(blocks)).toEqual([
            [1, 4],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("gives both voices the pickup when only the second one plays in it", async () => {
        const inVoice = (n, notes) => notes.replace(/<\/pitch>/g, `</pitch><voice>${n}</voice>`);
        const back = duration => `<backup><duration>${duration}</duration></backup>`;
        const full =
            inVoice(1, quarters("C", "D", "E")) + back(3) + inVoice(2, quarters("E", "F", "G"));
        const rest =
            "<note><rest/><duration>1</duration><voice>1</voice><type>quarter</type></note>";
        const gap = "<forward><duration>1</duration></forward>";

        for (const firstVoice of [rest, gap]) {
            const { blocks } = await parseAndCapture(
                pickupScore([firstVoice + back(1) + inVoice(2, quarters("G")), full])
            );

            expect(pickupsOf(blocks)).toEqual([
                [1, 4],
                [1, 4]
            ]);
            // Each voice has its quarter of pickup and then three quarters.
            expect(noteValues(blocks)).toEqual(Array(8).fill([1, 4]));
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    });

    it("reimports the pickup that the exporter writes", async () => {
        global.frequencyToPitch = require("../../utils/musicutils").frequencyToPitch;
        global.getMidiDrum = () => ({});
        const saveMxmlOutput = require("../../mxml");
        const note = (pitch, value = 4) => [[pitch], value, 0, null, null, false, false, null];

        const exported = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        "meter",
                        3,
                        4,
                        "pickup",
                        "4",
                        note("G4"),
                        note("C5"),
                        note("C5"),
                        note("D5"),
                        note("E5", 2),
                        note("E5")
                    ]
                }
            }
        });
        expect(exported).toContain('implicit="yes"');

        const { blocks } = await parseAndCapture(exported);

        expect(pickupsOf(blocks)).toEqual([[1, 4]]);
        expect(noteValues(blocks)).toEqual([
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 4],
            [1, 2],
            [1, 4]
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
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

    it.each([
        '<sound tempo="90"><offset>-23</offset></sound>',
        "<direction><direction-type><words>Slower</words></direction-type>" +
            '<offset sound="yes">-23</offset><sound tempo="90"/></direction>'
    ])("places a negative playback offset on the intended fractional beat: %s", async mark => {
        const note = "<note><rest/><duration>1</duration></note>";
        const xml = scorePartwise(note.repeat(24) + mark, "<divisions>10</divisions>");
        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");

        expect(tempos(blocks)).toEqual([90]);
        expect(tempo[4][0]).toBe(notes[0][4][3]);
        expect(notes[1][4][0]).toBe(tempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("uses the new divisions for a tempo one beat before the end of a forward", async () => {
        const xml = scorePartwise(
            "<note><rest/><duration>4</duration></note>" +
                "<forward><duration>4</duration></forward>" +
                "<attributes><divisions>8</divisions></attributes>" +
                '<sound tempo="90"><offset>-8</offset></sound>' +
                "<note><rest/><duration>8</duration></note>",
            "<divisions>4</divisions>"
        );
        const { blocks } = await parseAndCapture(xml);
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const tempo = blocks.find(b => blockName(b) === "setbpm3");
        expect(tempo[4][0]).toBe(notes[0][4][3]);
        expect(notes[1][4][0]).toBe(tempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it.each([
        ["0.3333333333333333", 26, 8, 2],
        ["0.16666666666666666", 13, 2, 1],
        ["0.14285714285714285", 59, 8, 3]
    ])(
        "preserves the rest boundary after a backup over %s",
        async (duration, count, backup, index) => {
            const rest = `<note><rest/><duration>${duration}</duration></note>`;
            const xml = scorePartwise(
                rest.repeat(count) +
                    `<backup><duration>${backup}</duration></backup><sound tempo="90"/>` +
                    rest.repeat(3),
                "<divisions>1</divisions>"
            );
            const { blocks } = await parseAndCapture(xml);
            const notes = blocks.filter(b => blockName(b) === "newnote");
            const tempo = blocks.find(b => blockName(b) === "setbpm3");
            expect(tempo[4][0]).toBe(notes[index - 1][4][3]);
            expect(notes[index][4][0]).toBe(tempo[0] + 5);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    );

    it.each([
        ["0.3333333333333333", 19, 6],
        ["0.06666666666666667", 31, 2]
    ])("keeps cancellation at the second rest for duration %s", async (duration, count, amount) => {
        for (const movement of [
            `<sound tempo="90"><offset>-${amount}</offset></sound>`,
            `<backup><duration>${amount}</duration></backup><sound tempo="90"/>`
        ]) {
            const rest = `<note><rest/><duration>${duration}</duration></note>`;
            const xml = scorePartwise(rest.repeat(count) + movement, "<divisions>3</divisions>");
            const { blocks } = await parseAndCapture(xml);
            const notes = blocks.filter(b => blockName(b) === "newnote");
            const tempo = blocks.find(b => blockName(b) === "setbpm3");
            expect(tempo[4][0]).toBe(notes[0][4][3]);
            expect(notes[1][4][0]).toBe(tempo[0] + 5);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    });

    it.each([
        ["11", "0.2", 17, "3", 2],
        ["1", "0.8333333333333334", 25, "20", 1],
        ["3", "0.23", 11, "2.3", 1],
        ["3", "0.14285714285714285", 150, "21", 3]
    ])(
        "preserves cancellation boundaries at divisions %s",
        async (divisions, duration, count, amount, index) => {
            for (const movement of [
                `<sound tempo="90"><offset>-${amount}</offset></sound>`,
                `<backup><duration>${amount}</duration></backup><sound tempo="90"/>`
            ]) {
                const rest = `<note><rest/><duration>${duration}</duration></note>`;
                const { blocks } = await parseAndCapture(
                    scorePartwise(
                        rest.repeat(count) + movement,
                        `<divisions>${divisions}</divisions>`
                    )
                );
                const notes = blocks.filter(b => blockName(b) === "newnote");
                const tempo = blocks.find(b => blockName(b) === "setbpm3");
                expect(tempo[4][0]).toBe(notes[index - 1][4][3]);
                expect(notes[index][4][0]).toBe(tempo[0] + 5);
                expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            }
        }
    );

    it.each([
        '<sound tempo="90"><offset>-1125899906842624</offset></sound>',
        '<direction><offset sound="yes">-1125899906842624</offset><sound tempo="90"/></direction>'
    ])("preserves an exact positive remainder for %s", async mark => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<sound tempo="60"/>' +
                    "<note><rest/><duration>1</duration></note>" +
                    "<note><rest/><duration>1125899906842624</duration></note>" +
                    mark,
                "<divisions>1125899906842624</divisions>"
            )
        );
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const [, tempo] = blocks.filter(b => blockName(b) === "setbpm3");
        expect(tempos(blocks)).toEqual([60, 90]);
        expect(tempo[4][0]).toBe(notes[0][4][3]);
        expect(notes[1][4][0]).toBe(tempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it("keeps a tempo that cancels a large cursor at beat zero", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<sound tempo="60"/>' +
                    "<note><rest/><duration>6619980261472175</duration></note>" +
                    '<sound tempo="90"><offset>-6619980261472175</offset></sound>',
                "<divisions>3130015723831543</divisions>"
            )
        );
        expect(tempos(blocks)).toEqual([90]);
    });

    it("preserves a one-unit remainder after a large backup", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                '<sound tempo="60"/>' +
                    "<note><rest/><duration>1</duration></note>" +
                    "<note><rest/><duration>1125899906842624</duration></note>" +
                    "<backup><duration>1125899906842624</duration></backup>" +
                    '<sound tempo="90"/>',
                "<divisions>1125899906842624</divisions>"
            )
        );
        const notes = blocks.filter(b => blockName(b) === "newnote");
        const [, tempo] = blocks.filter(b => blockName(b) === "setbpm3");
        expect(tempos(blocks)).toEqual([60, 90]);
        expect(tempo[4][0]).toBe(notes[0][4][3]);
        expect(notes[1][4][0]).toBe(tempo[0] + 5);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    const hugeDivisions = `1${"0".repeat(308)}`;
    it.each([
        ["fractional subtraction", "5", "<duration>0.3</duration>", 50, "14.7", 1],
        ["a fractional cursor", "5", "<duration>0.3</duration>", 26, "7.5", 1],
        ["an integer offset from a fractional cursor", "5", "<duration>0.1</duration>", 81, "8", 1],
        ["round-off in the beat cursor", "5", "<duration>0.1</duration>", 41, "4", 1],
        ["a recurring seventh", "1", "<duration>0.14285714285714285</duration>", 59, "8", 3],
        ["a recurring sixth", "1", "<duration>0.16666666666666666</duration>", 13, "2", 1],
        ["a recurring third", "1", "<duration>0.3333333333333333</duration>", 26, "8", 2],
        ["cursor overflow", hugeDivisions, "<type>quarter</type>", 4, hugeDivisions, 3]
    ])(
        "places a negative offset at the correct rest despite %s",
        async (_, divisions, value, count, offset, index) => {
            const note = `<note><rest/>${value}</note>`;
            const xml = scorePartwise(
                note.repeat(count) + `<sound tempo="90"><offset>-${offset}</offset></sound>`,
                `<divisions>${divisions}</divisions>`
            );
            const { blocks } = await parseAndCapture(xml);
            const notes = blocks.filter(b => blockName(b) === "newnote");
            const tempo = blocks.find(b => blockName(b) === "setbpm3");
            expect(tempos(blocks)).toEqual([90]);
            expect(tempo[4][0]).toBe(notes[index - 1][4][3]);
            expect(notes[index][4][0]).toBe(tempo[0] + 5);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    );

    it.each([
        [5, 1, -3],
        [1, 0.1, -0.3]
    ])("returns to the initial tempo with divisions %s", async (divisions, duration, offset) => {
        const note = `<note><rest/><duration>${duration}</duration></note>`;
        const xml = scorePartwise(
            '<sound tempo="60"/>' +
                note.repeat(3) +
                `<sound tempo="90"><offset>${offset}</offset></sound>`,
            `<divisions>${divisions}</divisions>`
        );
        const { blocks } = await parseAndCapture(xml);
        expect(tempos(blocks)).toEqual([90]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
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

    const playbackPitches = blocks => {
        const visited = new Set();
        const walk = id => {
            const result = [];
            for (let next = id; next !== null;) {
                if (visited.has(next)) throw new Error("Cycle in imported flow");
                visited.add(next);
                const block = blocks[next];
                const connections = block[4];
                if (blockName(block) === "repeat") {
                    const count = blocks[connections[1]][1][1].value;
                    const body = walk(connections[2]);
                    for (let pass = 0; pass < count; pass++) result.push(...body);
                } else if (blockName(block) === "newnote") {
                    const vspace = blocks[connections[2]];
                    const pitch = blocks[vspace[4][1]];
                    result.push(blocks[pitch[4][1]][1][1].value);
                }
                next = connections.at(-1);
            }
            return result;
        };
        const timbre = blocks.find(block => blockName(block) === "settimbre");
        return walk(timbre[4][2]);
    };

    const repeatedScore = bars =>
        '<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">' +
        bars
            .map(
                ([left, step, right], index) =>
                    `<measure number="${index + 1}">${left}${SIMPLE_NOTE(step, 4, "quarter")}${right}</measure>`
            )
            .join("") +
        "</part></score-partwise>";

    it("replays an inner repeat on each pass of an outer repeat", async () => {
        const xml = repeatedScore([
            [BARLINE_FORWARD, "C", ""],
            [BARLINE_FORWARD, "D", barlineBackward(3)],
            ["", "E", barlineBackward(2)],
            ["", "F", ""]
        ]);
        const { blocks } = await parseAndCapture(xml);

        expect(playbackPitches(blocks)).toEqual("CDDDECDDDEF".split(""));
        const timbre = blocks.find(block => blockName(block) === "settimbre");
        const outer = blocks[timbre[4][2]];
        const firstNote = blocks[outer[4][2]];
        const spacer = blocks[firstNote[4][3]];
        const inner = blocks[spacer[4][1]];
        expect(blockName(outer)).toBe("repeat");
        expect(blockName(inner)).toBe("repeat");
        expect(blocks[outer[4][1]][1][1].value).toBe(2);
        expect(blocks[inner[4][1]][1][1].value).toBe(3);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    const firstEnding = '<barline location="left"><ending number="1" type="start"/></barline>';
    const endFirstEnding =
        '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>';
    const secondEnding = '<barline location="left"><ending number="2" type="start"/></barline>';
    const endSecondEnding = '<ending number="2" type="stop"/>';

    it("copies a nested repeat when expanding the outer alternate endings", async () => {
        const xml = repeatedScore([
            [BARLINE_FORWARD, "C", ""],
            [BARLINE_FORWARD, "D", barlineBackward(2)],
            [firstEnding, "E", endFirstEnding],
            [secondEnding, "F", `<barline location="right">${endSecondEnding}</barline>`]
        ]);
        const { blocks } = await parseAndCapture(xml);

        expect(playbackPitches(blocks)).toEqual("CDDECDDF".split(""));
        const repeats = blocks.filter(block => blockName(block) === "repeat");
        expect(repeats.map(block => blocks[block[4][1]][1][1].value)).toEqual([2, 2]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it("plays the inner alternate endings again on the second outer pass", async () => {
        const xml = repeatedScore([
            [BARLINE_FORWARD, "C", ""],
            [BARLINE_FORWARD, "D", ""],
            [firstEnding, "E", endFirstEnding],
            [
                secondEnding,
                "F",
                `<barline location="right">${endSecondEnding}<repeat direction="backward"/></barline>`
            ],
            ["", "G", ""]
        ]);
        const { blocks } = await parseAndCapture(xml);

        expect(playbackPitches(blocks)).toEqual("CDEDFCDEDFG".split(""));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    });

    it.each(["stop", "discontinue"])(
        "keeps the outer first ending open when the inner ending closes with %s",
        async type => {
            const xml = repeatedScore([
                [BARLINE_FORWARD, "C", ""],
                [firstEnding + BARLINE_FORWARD, "D", ""],
                [firstEnding, "E", endFirstEnding],
                [
                    secondEnding,
                    "F",
                    `<barline location="right"><ending number="2" type="${type}"/></barline>`
                ],
                ["", "G", endFirstEnding],
                [secondEnding, "A", `<barline location="right">${endSecondEnding}</barline>`]
            ]);
            const { blocks } = await parseAndCapture(xml);

            expect(playbackPitches(blocks)).toEqual("CDEDFGCA".split(""));
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        }
    );

    it("rejects an oversized nested ending expansion before loading the score", async () => {
        const levelCount = 10;
        const xml = repeatedScore([
            ...Array.from({ length: levelCount }, () => [BARLINE_FORWARD, "C", ""]),
            ["", "D", ""],
            ...Array.from({ length: levelCount }, () => [
                [firstEnding, "E", endFirstEnding],
                [secondEnding, "F", `<barline location="right">${endSecondEnding}</barline>`]
            ]).flat()
        ]);
        const activity = makeActivity();

        await expect(activity.parseMXML(xml)).resolves.toBeNull();
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Could not import the MusicXML file because its repeat endings expand to too many blocks."
        );
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
    });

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

    it("does not transpose a <step> that only matches an inherited object key", async () => {
        const { blocks } = await parseAndCapture(
            scorePartwise(
                SIMPLE_NOTE("toString", 4, "quarter"),
                "<divisions>8</divisions>" + BB_CLARINET
            )
        );

        expect(pitches(blocks)).toEqual([{ name: "toString", octave: 4 }]);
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

describe("MusicXML pitched instrument preservation", () => {
    it.each(["", '<midi-instrument id="P1-I1"><midi-program>25</midi-program></midi-instrument>'])(
        "restores violin independently of MIDI metadata %s",
        async midi => {
            const xml = `
            <score-partwise>
                <part-list>
                    <score-part id="P1">
                        <part-name>Violin</part-name>
                        <score-instrument id="P1-I1">
                            <instrument-name>violin</instrument-name>
                        </score-instrument>
                        ${midi}
                    </score-part>
                </part-list>
                <part id="P1">
                    <measure number="1">
                        <attributes>
                            <divisions>8</divisions>
                        </attributes>
                        <note>
                            <pitch>
                                <step>C</step>
                                <octave>4</octave>
                            </pitch>
                            <duration>8</duration>
                            <type>quarter</type>
                        </note>
                    </measure>
                </part>
            </score-partwise>
        `;

            const { blocks } = await parseAndCapture(xml);

            const setInstrument = blocks.find(block => blockName(block) === "settimbre");

            const instrument = blocks.find(block => block[0] === setInstrument[4][1]);

            expect(instrument[1][1].value).toBe("violin");
        }
    );
});

describe("MusicXML instrument import edge cases", () => {
    const importedVoice = blocks => {
        const setInstrument = blocks.find(block => blockName(block) === "settimbre");

        const voice = blocks.find(block => block[0] === setInstrument[4][1]);

        return voice[1][1].value;
    };

    it("does not select a drum name as a pitched instrument", async () => {
        const xml = `
            <score-partwise>
                <part-list>
                    <score-part id="D1">
                        <part-name>Percussion</part-name>
                        <score-instrument id="D1-X1">
                            <instrument-name>snare drum</instrument-name>
                        </score-instrument>
                    </score-part>
                </part-list>
                <part id="D1">
                    <measure number="1">
                        <attributes>
                            <divisions>8</divisions>
                        </attributes>
                        <note>
                            <unpitched>
                                <display-step>C</display-step>
                                <display-octave>5</display-octave>
                            </unpitched>
                            <duration>8</duration>
                            <type>quarter</type>
                            <instrument id="D1-X1"/>
                        </note>
                    </measure>
                </part>
            </score-partwise>
        `;

        const { blocks } = await parseAndCapture(xml);

        expect(importedVoice(blocks)).toBe("electronic synth");
        expect(drumNames(blocks)).toEqual(["snare drum"]);
    });

    it("falls back safely for an unsupported pitched instrument", async () => {
        const xml = `
            <score-partwise>
                <part-list>
                    <score-part id="P1">
                        <part-name>Unknown Voice</part-name>
                        <score-instrument id="P1-I1">
                            <instrument-name>Unknown Orchestra Preset</instrument-name>
                        </score-instrument>
                    </score-part>
                </part-list>
                <part id="P1">
                    <measure number="1">
                        <attributes>
                            <divisions>8</divisions>
                        </attributes>
                        <note>
                            <pitch>
                                <step>C</step>
                                <octave>4</octave>
                            </pitch>
                            <duration>8</duration>
                            <type>quarter</type>
                        </note>
                    </measure>
                </part>
            </score-partwise>
        `;

        const { blocks } = await parseAndCapture(xml);

        expect(importedVoice(blocks)).toBe("electronic synth");
    });
});

describe("MusicXML MIDI program instrument fallback", () => {
    it("recognizes violin from MIDI program 41", async () => {
        const xml = `
            <score-partwise>
                <part-list>
                    <score-part id="P1">
                        <part-name>Strings</part-name>
                        <score-instrument id="P1-I1">
                            <instrument-name>Unrecognized Strings</instrument-name>
                        </score-instrument>
                        <midi-instrument id="P1-I1">
                            <midi-program>41</midi-program>
                        </midi-instrument>
                    </score-part>
                </part-list>
                <part id="P1">
                    <measure number="1">
                        <attributes><divisions>8</divisions></attributes>
                        <note>
                            <pitch>
                                <step>C</step>
                                <octave>4</octave>
                            </pitch>
                            <duration>8</duration>
                            <type>quarter</type>
                            <instrument id="P1-I1"/>
                        </note>
                    </measure>
                </part>
            </score-partwise>
        `;

        const { blocks } = await parseAndCapture(xml);
        const setInstrument = blocks.find(block => blockName(block) === "settimbre");
        const voice = blocks.find(block => block[0] === setInstrument[4][1]);

        expect(voice[1][1].value).toBe("violin");
    });
});

describe("MusicXML pitched-note instrument selection", () => {
    it("uses the instrument referenced after a leading rest", async () => {
        const xml = `
            <score-partwise>
                <part-list>
                    <score-part id="P1">
                        <part-name>Voice 1</part-name>
                        <score-instrument id="P1-I1">
                            <instrument-name>electronic synth</instrument-name>
                        </score-instrument>
                        <score-instrument id="P1-I2">
                            <instrument-name>violin</instrument-name>
                        </score-instrument>
                        <midi-instrument id="P1-I2">
                            <midi-program>41</midi-program>
                        </midi-instrument>
                    </score-part>
                </part-list>
                <part id="P1">
                    <measure number="1">
                        <attributes><divisions>8</divisions></attributes>
                        <note>
                            <rest/>
                            <duration>8</duration>
                            <type>quarter</type>
                        </note>
                        <note>
                            <pitch>
                                <step>C</step>
                                <octave>4</octave>
                            </pitch>
                            <duration>8</duration>
                            <instrument id="P1-I2"/>
                            <type>quarter</type>
                        </note>
                    </measure>
                </part>
            </score-partwise>
        `;

        const { blocks } = await parseAndCapture(xml);
        const settimbre = blocks.find(block => blockName(block) === "settimbre");
        const voice = blocks.find(block => block[0] === settimbre[4][1]);

        expect(voice[1][1].value).toBe("violin");
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("MusicXML accents", () => {
    const marks = (...names) =>
        `<notations><articulations>${names.map(name => `<${name}/>`).join("")}</articulations></notations>`;
    const quarter = (step, opts = "") =>
        `<note><pitch><step>${step}</step><octave>4</octave></pitch>` +
        `<duration>8</duration><type>quarter</type>${opts}</note>`;

    // The notes in playing order, each with the clamps around it, outermost first.
    const clampedNotes = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        const visited = new Set();
        const walk = (id, clamps) => {
            const notes = [];
            for (let block = byId.get(id); block; block = byId.get(block[4].at(-1))) {
                if (visited.has(block)) throw new Error("Cycle in imported flow");
                visited.add(block);
                const name = blockName(block);
                if (name === "newnote") {
                    const pitch = blocks.find(
                        other => blockName(other) === "pitch" && other[4][0] === block[4][2]
                    );
                    notes.push([pitch ? byId.get(pitch[4][1])[1][1].value : "R", ...clamps]);
                } else if (["articulation", "newstaccato"].includes(name)) {
                    notes.push(...walk(block[4][2], [...clamps, name]));
                }
            }
            return notes;
        };
        const timbre = blocks.find(block => blockName(block) === "settimbre");
        return walk(timbre[4][2], []);
    };
    const importMeasure = async measure => {
        const { blocks } = await parseAndCapture(scorePartwise(measure));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
        return blocks;
    };

    it("puts an accented note in a set relative volume block of 25", async () => {
        const blocks = await importMeasure(quarter("C", marks("accent")) + quarter("D"));
        const [accent, ...others] = blocks.filter(block => blockName(block) === "articulation");

        expect(others).toEqual([]);
        expect(blocks.find(block => block[0] === accent[4][1])[1]).toEqual([
            "number",
            { value: 25 }
        ]);
        expect(clampedNotes(blocks)).toEqual([["C", "articulation"], ["D"]]);
    });

    it("keeps an accent and a staccato on one note", async () => {
        const blocks = await importMeasure(
            quarter("C", marks("accent", "staccato")) + quarter("D", marks("staccato"))
        );

        expect(clampedNotes(blocks)).toEqual([
            ["C", "newstaccato", "articulation"],
            ["D", "newstaccato"]
        ]);
    });

    it("accents a chord once", async () => {
        const chordNote = `<note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>8</duration><type>quarter</type>${marks("accent")}</note>`;
        const blocks = await importMeasure(quarter("C", marks("accent")) + chordNote);

        expect(clampedNotes(blocks)).toEqual([["C", "articulation"]]);
        expect(pitches(blocks).map(pitch => pitch.name)).toEqual(["C", "E"]);
    });

    it("accents a chord whose accent is on a later note", async () => {
        const chordNote = `<note><chord/><pitch><step>A</step><octave>4</octave></pitch><duration>8</duration><type>quarter</type>${marks("accent")}</note>`;
        const blocks = await importMeasure(quarter("F") + chordNote + quarter("D"));

        expect(clampedNotes(blocks)).toEqual([["F", "articulation"], ["D"]]);
        expect(pitches(blocks).map(pitch => pitch.name)).toEqual(["F", "A", "D"]);
    });

    it("adds no block for an accent on a rest", async () => {
        const blocks = await importMeasure(
            `<note><rest/><duration>8</duration><type>quarter</type>${marks("accent")}</note>` +
                quarter("D")
        );

        expect(clampedNotes(blocks)).toEqual([["R"], ["D"]]);
    });

    it("takes the accent of a tied note from the note that is struck", async () => {
        const start = '<tie type="start"/>';
        const stop = '<tie type="stop"/>';
        const blocks = await importMeasure(
            quarter("C", start + marks("accent")) +
                quarter("C", stop) +
                quarter("D", start) +
                quarter("D", stop + marks("accent")) +
                quarter("E")
        );

        expect(clampedNotes(blocks)).toEqual([["C", "articulation"], ["D"], ["E"]]);
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 2],
            [1, 4]
        ]);
    });

    it("keeps the accent of a note tied into a first ending on both passes", async () => {
        const blocks = await importMeasure(
            '<barline location="left"><repeat direction="forward"/></barline>' +
                quarter("C", `<tie type="start"/>${marks("accent")}`) +
                '<barline location="left"><ending number="1" type="start"/></barline>' +
                quarter("C", `<tie type="stop"/>${marks("staccato")}`) +
                '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                '<barline location="left"><ending number="2" type="start"/></barline>' +
                quarter("F")
        );

        // The staccato is only in the first ending, so the second pass has the accent alone.
        expect(clampedNotes(blocks)).toEqual([
            ["C", "newstaccato", "articulation"],
            ["C", "articulation"],
            ["F"]
        ]);
        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4],
            [1, 4]
        ]);
    });

    it("keeps an accented first note linked to the instrument before it", async () => {
        const blocks = await importMeasure(quarter("C", marks("accent")));
        const accent = blocks.find(block => blockName(block) === "articulation");

        expect(blockName(blocks.find(block => block[0] === accent[4][0]))).toBe("settimbre");
    });
});

describe("MusicXML instrument selection and dynamics", () => {
    const score = (measures, name = "violin", midi = "") => `
        <score-partwise>
            <part-list>
                <score-part id="P1">
                    <part-name>Part</part-name>
                    <score-instrument id="P1-I1"><instrument-name>${name}</instrument-name></score-instrument>
                    <score-instrument id="P1-I2"><instrument-name>flute</instrument-name></score-instrument>
                    ${midi}
                </score-part>
            </part-list>
            <part id="P1">${measures}</part>
        </score-partwise>`;
    const note = (step, id) => `<note><pitch><step>${step}</step><octave>4</octave></pitch>
        <duration>1</duration><type>quarter</type><instrument id="${id}"/></note>`;
    const voiceOf = (blocks, block) => blocks.find(b => b[0] === block[4][1])[1][1].value;

    it.each(["", "0", "129", "1.5", "invalid"])(
        "falls back for invalid MIDI program %s",
        async program => {
            const { blocks } = await parseAndCapture(
                score(
                    `<measure number="1">${note("C", "P1-I1")}</measure>`,
                    "unknown instrument",
                    `<midi-instrument id="P1-I1"><midi-program>${program}</midi-program></midi-instrument>`
                )
            );
            expect(
                voiceOf(
                    blocks,
                    blocks.find(b => blockName(b) === "settimbre")
                )
            ).toBe("electronic synth");
        }
    );

    it("resolves each split voice to its own instrument", async () => {
        const { blocks } = await parseAndCapture(
            score(
                `
            <measure number="1">
                <note><rest/><duration>1</duration><type>quarter</type></note>
                <backup><duration>1</duration></backup>
                ${note("F", "P1-I2")}
            </measure>
            <measure number="2">${note("C", "P1-I1")}</measure>`,
                "guitar"
            )
        );
        expect(
            blocks.filter(b => blockName(b) === "settimbre").map(b => voiceOf(blocks, b))
        ).toEqual(["guitar", "flute"]);

        expect(pitches(blocks)).toEqual([
            { name: "C", octave: 4 },
            { name: "F", octave: 4 }
        ]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });

    it.each(["harmonium", "mandolin"])(
        "restores the non-MIDI instrument %s by name",
        async name => {
            expect(Object.hasOwn(MIDI_INSTRUMENTS, name)).toBe(false);

            const { blocks } = await parseAndCapture(
                score(`<measure number="1">${note("C", "P1-I1")}</measure>`, name)
            );

            expect(
                voiceOf(
                    blocks,
                    blocks.find(b => blockName(b) === "settimbre")
                )
            ).toBe(name);
        }
    );

    it("applies imported dynamics to the selected violin", async () => {
        const { blocks } = await parseAndCapture(
            score(`
            <measure number="1">
                <direction><direction-type><dynamics><p/></dynamics></direction-type></direction>
                ${note("C", "P1-I1")}
                <direction><direction-type><dynamics><f/></dynamics></direction-type></direction>
                ${note("D", "P1-I1")}
            </measure>`)
        );
        expect(
            voiceOf(
                blocks,
                blocks.find(b => blockName(b) === "settimbre")
            )
        ).toBe("violin");
        expect(
            blocks.filter(b => blockName(b) === "setsynthvolume").map(b => voiceOf(blocks, b))
        ).toEqual(["violin", "violin"]);
        expect(synthVolumes(blocks)).toEqual([35, 80]);
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
    });
});

describe("Test 21: Slurs", () => {
    const slurMark = (type, number = null) =>
        `<slur type="${type}"${number === null ? "" : ` number="${number}"`}/>`;
    const note = (step, marks = "", lead = "") =>
        `<note>${lead}<pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration>` +
        `<type>quarter</type>${marks === "" ? "" : `<notations>${marks}</notations>`}</note>`;
    const REST = "<note><rest/><duration>1</duration><type>quarter</type></note>";
    const FORWARD = '<barline location="left"><repeat direction="forward"/></barline>';
    const BACKWARD = '<barline location="right"><repeat direction="backward"/></barline>';
    const quarters = measures => scorePartwise(measures, "<divisions>1</divisions>");

    /** The pitches of the note block at the head of a slur's clamp, joined for chords. */
    const noteLabel = (byId, noteBlock) => {
        const labels = [];
        let content = byId.get(byId.get(noteBlock[4][2])[4][1]);
        while (content) {
            if (blockName(content) === "pitch") {
                labels.push(
                    byId.get(content[4][1])[1][1].value + byId.get(content[4][2])[1][1].value
                );
            } else if (blockName(content) === "rest2") {
                labels.push("rest");
            }
            const next = content[4][content[4].length - 1];
            content = next === null ? undefined : byId.get(next);
        }
        return labels.join("+");
    };

    /** For each slur block, the notes inside its clamp, in order. */
    const slurSpans = blocks => {
        const byId = new Map(blocks.map(block => [block[0], block]));
        return blocks
            .filter(block => blockName(block) === "newslur")
            .map(slur => {
                const labels = [];
                let current = byId.get(slur[4][2]);
                while (current) {
                    if (blockName(current) === "newnote") labels.push(noteLabel(byId, current));
                    const next = current[4][current[4].length - 1];
                    current = next === null ? undefined : byId.get(next);
                }
                return labels;
            });
    };

    const expectSoundGraph = blocks => {
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
    };

    describe("tied notes that cannot carry a slur", () => {
        const TIE_START = '<tie type="start"/>';
        const TIE_STOP = '<tie type="stop"/>';
        const VOICE_1 = "<voice>1</voice>";
        const VOICE_2 = "<voice>2</voice>";

        it.each([
            [
                "a tie across a backward repeat",
                FORWARD +
                    note("C") +
                    note("D", slurMark("start"), TIE_START) +
                    BACKWARD +
                    note("D", "", TIE_STOP) +
                    note("E", slurMark("stop"))
            ],
            [
                "a tie across a forward repeat",
                note("C", slurMark("start"), TIE_START) +
                    FORWARD +
                    note("C", "", TIE_STOP) +
                    note("D", slurMark("stop")) +
                    BACKWARD
            ],
            [
                "a tie that mixes voices",
                note("C", "", VOICE_1 + TIE_START) +
                    note("C", slurMark("start"), VOICE_2 + TIE_STOP) +
                    note("G", slurMark("stop"), VOICE_2)
            ]
        ])("leaves out a slur on %s", async (_, measures) => {
            const { blocks } = await parseAndCapture(quarters(measures));

            expect(slurSpans(blocks)).toEqual([]);
            expectSoundGraph(blocks);
        });

        it("still imports a later slur after a tie across a repeat", async () => {
            const { blocks } = await parseAndCapture(
                quarters(
                    FORWARD +
                        note("C", "", TIE_START) +
                        BACKWARD +
                        note("C", "", TIE_STOP) +
                        note("D", slurMark("start")) +
                        note("E", slurMark("stop"))
                )
            );

            expect(slurSpans(blocks)).toEqual([["D4", "E4"]]);
            expectSoundGraph(blocks);
        });
    });

    describe("a first-ending tie and voices", () => {
        const ENDING_1 = '<barline location="left"><ending number="1" type="start"/></barline>';
        const tiedPhrase = stopVoice =>
            quarters(
                note("C", slurMark("start"), '<voice>1</voice><tie type="start"/>') +
                    ENDING_1 +
                    note("C", "", `<voice>${stopVoice}</voice><tie type="stop"/>`) +
                    note("D", slurMark("stop"), "<voice>1</voice>")
            );

        it("leaves out a slur when the tie mixes voices", async () => {
            const { blocks } = await parseAndCapture(tiedPhrase(2));

            expect(slurSpans(blocks)).toEqual([]);
            expectSoundGraph(blocks);
        });

        it("keeps the slur when the tie stays in one voice", async () => {
            const { blocks } = await parseAndCapture(tiedPhrase(1));

            expect(slurSpans(blocks)).toEqual([["C4", "D4"]]);
            expectSoundGraph(blocks);
        });
    });

    it.each([
        ["accented", "", "articulation"],
        ["accented staccato", "<staccato/>", "newstaccato"]
    ])("wraps %s notes at both ends of a slur", async (_, extra, wrapper) => {
        const marked = (step, type) =>
            note(step).replace(
                "</note>",
                `<notations><slur type="${type}"/><articulations><accent/>${extra}</articulations></notations></note>`
            );
        const { blocks } = await parseAndCapture(
            quarters(marked("C", "start") + note("D") + marked("E", "stop") + note("F"))
        );

        const byId = new Map(blocks.map(block => [block[0], block]));
        const slurs = blocks.filter(block => block[1] === "newslur");
        expect(slurs).toHaveLength(1);
        const covered = [];
        for (let block = byId.get(slurs[0][4][2]); block; block = byId.get(block[4].at(-1))) {
            if ([wrapper, "newnote"].includes(blockName(block))) covered.push(blockName(block));
        }
        expect(covered).toEqual([wrapper, "newnote", wrapper]);
        expectSoundGraph(blocks);
    });

    it("wraps the notes a slur covers in one slur block", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start")) + note("D") + note("E", slurMark("stop")) + note("F")
            )
        );

        expect(slurSpans(blocks)).toEqual([["C4", "D4", "E4"]]);
        expect(noteValues(blocks)).toHaveLength(4);
        expectSoundGraph(blocks);
    });

    it("gives the slur the palette default of 1/16, as a divide block", async () => {
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start")) + note("D", slurMark("stop")))
        );
        const slur = blocks.find(block => blockName(block) === "newslur");
        const divide = blocks[slur[4][1]];

        expect(blockName(divide)).toBe("divide");
        expect(divide[4].slice(1).map(id => blocks[id][1])).toEqual([
            ["number", { value: 1 }],
            ["number", { value: 16 }]
        ]);
    });

    it("hangs the slur's notes from a vspace, like the palette block", async () => {
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start")) + note("D", slurMark("stop")))
        );
        const slur = blocks.find(block => blockName(block) === "newslur");
        const vspace = blocks[slur[4][2]];

        expect(blockName(vspace)).toBe("vspace");
        expect(blockName(blocks[vspace[4][1]])).toBe("newnote");
        expect(blocks[vspace[4][1]][4][0]).toBe(vspace[0]);
        expectSoundGraph(blocks);
    });

    it("continues the flow after the slur with the note that follows it", async () => {
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start")) + note("D", slurMark("stop")) + note("F"))
        );
        const slur = blocks.find(block => blockName(block) === "newslur");
        const hidden = blocks[slur[4][3]];
        const following = blocks[hidden[4][1]];

        expect(blockName(hidden)).toBe("hidden");
        expect(blockName(following)).toBe("newnote");
        expect(noteLabel(new Map(blocks.map(b => [b[0], b])), following)).toBe("F4");
        expect(following[4][0]).toBe(hidden[0]);
        expectSoundGraph(blocks);
    });

    it("links a slur that starts on the first note into the part's flow", async () => {
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start", 1)) + note("D", slurMark("stop", 1)))
        );
        const slur = blocks.find(block => blockName(block) === "newslur");
        const settimbre = blocks.find(block => blockName(block) === "settimbre");

        expect(settimbre[4][2]).toBe(slur[0]);
        expect(slur[4][0]).toBe(settimbre[0]);
        expectSoundGraph(blocks);
    });

    it("keeps a slur that crosses a measure line", async () => {
        const xml =
            '<score-partwise><part id="P1">' +
            '<measure number="1"><attributes><divisions>1</divisions></attributes>' +
            note("C") +
            note("D", slurMark("start")) +
            "</measure>" +
            '<measure number="2">' +
            note("E") +
            note("F", slurMark("stop")) +
            note("G") +
            "</measure></part></score-partwise>";
        const { blocks } = await parseAndCapture(xml);

        expect(slurSpans(blocks)).toEqual([["D4", "E4", "F4"]]);
        expectSoundGraph(blocks);
    });

    it("counts a tied pair as the single note it is imported as", async () => {
        const tied = (type, marks = "") =>
            `<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration>` +
            `<tie type="${type}"/><type>quarter</type>${marks === "" ? "" : `<notations>${marks}</notations>`}</note>`;
        const { blocks } = await parseAndCapture(
            quarters(tied("start", slurMark("start")) + tied("stop") + note("D", slurMark("stop")))
        );

        expect(noteValues(blocks)).toEqual([
            [1, 2],
            [1, 4]
        ]);
        expect(slurSpans(blocks)).toEqual([["C4", "D4"]]);
        expectSoundGraph(blocks);
    });

    it("leaves out a slur that covers only one note", async () => {
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start") + slurMark("stop")) + note("D"))
        );

        expect(slurSpans(blocks)).toEqual([]);
        expect(noteValues(blocks)).toHaveLength(2);
        expectSoundGraph(blocks);
    });

    it("starts the next slur after the note that ends the previous one", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start")) +
                    note("D") +
                    note("E", slurMark("stop") + slurMark("start")) +
                    note("F") +
                    note("G", slurMark("stop"))
            )
        );

        expect(slurSpans(blocks)).toEqual([
            ["C4", "D4", "E4"],
            ["F4", "G4"]
        ]);
        expectSoundGraph(blocks);
    });

    it("covers a slur nested inside another with the outer one", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start", 1)) +
                    note("D", slurMark("start", 2)) +
                    note("E", slurMark("stop", 2)) +
                    note("F") +
                    note("G", slurMark("stop", 1))
            )
        );

        expect(slurSpans(blocks)).toEqual([["C4", "D4", "E4", "F4", "G4"]]);
        expectSoundGraph(blocks);
    });

    it("keeps two slurs that use different numbers apart", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start", 1)) +
                    note("D", slurMark("stop", 1)) +
                    note("E", slurMark("start", 2)) +
                    note("F", slurMark("stop", 2))
            )
        );

        expect(slurSpans(blocks)).toEqual([
            ["C4", "D4"],
            ["E4", "F4"]
        ]);
        expectSoundGraph(blocks);
    });

    it("ignores a start with no stop and a stop with no start", async () => {
        const { blocks, activity } = await parseAndCapture(
            quarters(
                note("C", slurMark("stop")) + note("D", slurMark("start")) + note("E") + note("F")
            )
        );

        expect(slurSpans(blocks)).toEqual([]);
        expect(noteValues(blocks)).toHaveLength(4);
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expectSoundGraph(blocks);
    });

    it("reads a slur marked on a chord member as covering the whole chord", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C") + note("E", slurMark("start"), "<chord/>") + note("D", slurMark("stop"))
            )
        );

        expect(slurSpans(blocks)).toEqual([["C4+E4", "D4"]]);
        expectSoundGraph(blocks);
    });

    it("includes a rest inside the slur", async () => {
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start")) + REST + note("D", slurMark("stop")))
        );

        expect(slurSpans(blocks)).toEqual([["C4", "rest", "D4"]]);
        expectSoundGraph(blocks);
    });

    it("keeps a slur that lies inside a repeat, within the repeat", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                FORWARD +
                    note("C", slurMark("start")) +
                    note("D", slurMark("stop")) +
                    note("E") +
                    BACKWARD
            )
        );
        const repeat = blocks.find(block => blockName(block) === "repeat");
        const slur = blocks.find(block => blockName(block) === "newslur");

        expect(slurSpans(blocks)).toEqual([["C4", "D4"]]);
        expect(repeat[4][2]).toBe(slur[0]);
        expect(slur[4][0]).toBe(repeat[0]);
        expectSoundGraph(blocks);
    });

    it("leaves out a slur that crosses into a repeat, and still imports every note", async () => {
        const { blocks, activity } = await parseAndCapture(
            quarters(
                note("A") +
                    note("B", slurMark("start")) +
                    FORWARD +
                    note("C", slurMark("stop")) +
                    note("D") +
                    BACKWARD
            )
        );

        expect(slurSpans(blocks)).toEqual([]);
        expect(blocks.some(block => blockName(block) === "repeat")).toBe(true);
        expect(pitches(blocks).map(p => p.name)).toEqual(["A", "B", "C", "D"]);
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expectSoundGraph(blocks);
    });

    it("leaves out a slur inside a repeat that has a first and second ending", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                FORWARD +
                    note("C", slurMark("start")) +
                    note("D", slurMark("stop")) +
                    '<barline location="left"><ending number="1" type="start"/></barline>' +
                    note("E") +
                    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                    note("F")
            )
        );

        expect(slurSpans(blocks)).toEqual([]);
        expectSoundGraph(blocks);
    });

    it("imports a slur in each voice of a part with <backup>", async () => {
        const voice = (id, ...notes) =>
            notes.map(xml => xml.replace("<note>", `<note><voice>${id}</voice>`)).join("");
        const xml = quarters(
            voice(1, note("C", slurMark("start")), note("D", slurMark("stop"))) +
                "<backup><duration>2</duration></backup>" +
                voice(2, note("E", slurMark("start")), note("F", slurMark("stop")))
        );
        const { blocks } = await parseAndCapture(xml);

        expect(blocks.filter(block => blockName(block) === "start")).toHaveLength(2);
        expect(slurSpans(blocks)).toEqual([
            ["C4", "D4"],
            ["E4", "F4"]
        ]);
        expectSoundGraph(blocks);
    });

    it("keeps a slur across a <forward> gap, which is imported as a rest", async () => {
        const forward = "<forward><duration>1</duration></forward>";
        const { blocks } = await parseAndCapture(
            quarters(note("C", slurMark("start")) + forward + note("D", slurMark("stop")))
        );

        expect(slurSpans(blocks)).toEqual([["C4", "rest", "D4"]]);
        expectSoundGraph(blocks);
    });

    it("drops a note's own start and stop pair instead of leaving the start open", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start", 1) + slurMark("stop", 1)) +
                    note("D", slurMark("stop", 1)) +
                    note("E") +
                    note("F")
            )
        );

        expect(slurSpans(blocks)).toEqual([]);
        expect(noteValues(blocks)).toHaveLength(4);
        expectSoundGraph(blocks);
    });

    it("still closes an earlier slur on a note that also starts the next one, which is left with one note", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start", 1)) +
                    note("D", slurMark("stop", 1) + slurMark("start", 1)) +
                    note("E", slurMark("stop", 1))
            )
        );

        expect(slurSpans(blocks)).toEqual([["C4", "D4"]]);
        expectSoundGraph(blocks);
    });

    describe("in a part with several voices and no <backup>", () => {
        const inVoice = (id, xml) => xml.replace("<note>", `<note><voice>${id}</voice>`);

        it("does not let one voice close another voice's slur", async () => {
            const { blocks } = await parseAndCapture(
                quarters(
                    inVoice(1, note("C", slurMark("start", 1))) +
                        inVoice(2, note("D", slurMark("start", 1))) +
                        inVoice(1, note("E", slurMark("stop", 1))) +
                        inVoice(2, note("F", slurMark("stop", 1)))
                )
            );

            expect(slurSpans(blocks)).toEqual([]);
            expect(noteValues(blocks)).toHaveLength(4);
            expectSoundGraph(blocks);
        });

        it("keeps a slur that sits entirely inside one voice's run of notes", async () => {
            const { blocks } = await parseAndCapture(
                quarters(
                    inVoice(1, note("C", slurMark("start"))) +
                        inVoice(1, note("D", slurMark("stop"))) +
                        inVoice(2, note("E", slurMark("start"))) +
                        inVoice(2, note("F", slurMark("stop")))
                )
            );

            expect(slurSpans(blocks)).toEqual([
                ["C4", "D4"],
                ["E4", "F4"]
            ]);
            expectSoundGraph(blocks);
        });
    });

    it("still imports a slur after a repeat with endings that held a skipped slur", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                FORWARD +
                    note("C", slurMark("start")) +
                    note("D", slurMark("stop")) +
                    '<barline location="left"><ending number="1" type="start"/></barline>' +
                    note("E") +
                    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                    note("F") +
                    note("G", slurMark("start")) +
                    note("A", slurMark("stop"))
            )
        );

        expect(slurSpans(blocks)).toEqual([["G4", "A4"]]);
        expectSoundGraph(blocks);
    });

    it("handles a note with many distinct unmatched stops and one start/stop pair of its own", async () => {
        const stops = Array.from({ length: 300 }, (_, i) => slurMark("stop", `s${i}`)).join("");
        const { blocks } = await parseAndCapture(
            quarters(note("C", stops + slurMark("start", "x") + slurMark("stop", "x")) + note("D"))
        );

        expect(slurSpans(blocks)).toEqual([]);
        expect(noteValues(blocks)).toHaveLength(2);
        expectSoundGraph(blocks);
    });

    it("leaves out slurs that enclose a whole repeat, and still imports a later one", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("A", slurMark("start")) +
                    FORWARD +
                    note("B") +
                    note("C") +
                    BACKWARD +
                    note("D", slurMark("stop")) +
                    note("E", slurMark("start")) +
                    note("F", slurMark("stop"))
            )
        );

        expect(slurSpans(blocks)).toEqual([["E4", "F4"]]);
        expectSoundGraph(blocks);
    });

    it("leaves out overlapping slurs that start inside a repeat and end outside it", async () => {
        const starts = [1, 2, 3, 4].map(n => note("C", slurMark("start", n))).join("");
        const stops = [1, 2, 3, 4].map(n => note("D", slurMark("stop", n))).join("");
        const { blocks } = await parseAndCapture(
            quarters(
                FORWARD +
                    starts +
                    BACKWARD +
                    stops +
                    note("E", slurMark("start", 9)) +
                    note("F", slurMark("stop", 9))
            )
        );

        expect(slurSpans(blocks)).toEqual([["E4", "F4"]]);
        expect(noteValues(blocks)).toHaveLength(10);
        expectSoundGraph(blocks);
    });

    it("pairs equivalent spellings of a slur number", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                note("C", slurMark("start", "01")) +
                    note("D", slurMark("stop", "1")) +
                    note("E", slurMark("start", " 2 ")) +
                    note("F", slurMark("stop", "2")) +
                    note("G", slurMark("start", "+3")) +
                    note("A", slurMark("stop", "3"))
            )
        );

        expect(slurSpans(blocks)).toEqual([
            ["C4", "D4"],
            ["E4", "F4"],
            ["G4", "A4"]
        ]);
        expectSoundGraph(blocks);
    });

    it.each([
        ["a whitespace-only", "<voice>  </voice>"],
        ["an empty", "<voice/>"]
    ])(
        "matches a slur across a note with %s <voice> after a <backup>",
        async (_label, blankVoice) => {
            const voiced = (id, xml) => xml.replace("<note>", `<note><voice>${id}</voice>`);
            const { blocks } = await parseAndCapture(
                quarters(
                    voiced(1, note("E")) +
                        voiced(1, note("F")) +
                        "<backup><duration>2</duration></backup>" +
                        note("C", slurMark("start"), blankVoice) +
                        voiced(2, note("D", slurMark("stop")))
                )
            );

            expect(slurSpans(blocks)).toEqual([["C4", "D4"]]);
            expectSoundGraph(blocks);
        }
    );

    it("matches a slur across a note with no <voice> after a <backup>", async () => {
        const voiced = (id, xml) => xml.replace("<note>", `<note><voice>${id}</voice>`);
        const { blocks } = await parseAndCapture(
            quarters(
                voiced(1, note("E")) +
                    voiced(1, note("F")) +
                    "<backup><duration>2</duration></backup>" +
                    voiced(2, note("C", slurMark("start"))) +
                    note("D", slurMark("stop"))
            )
        );

        expect(slurSpans(blocks)).toEqual([["C4", "D4"]]);
        expectSoundGraph(blocks);
    });

    it("judges a slur's repeat boundaries on its own range, not the part left after trimming", async () => {
        const { blocks } = await parseAndCapture(
            quarters(
                FORWARD +
                    note("C", slurMark("start", 1)) +
                    note("D", slurMark("start", 2)) +
                    note("E", slurMark("stop", 1)) +
                    BACKWARD +
                    note("F") +
                    note("G", slurMark("stop", 2))
            )
        );

        expect(slurSpans(blocks)).toEqual([["C4", "D4", "E4"]]);
        expect(noteValues(blocks)).toHaveLength(5);
        expectSoundGraph(blocks);
    });

    describe("with endings expanded by cloning, the 20000-block budget", () => {
        // 1107 body notes leave room for one slur's six blocks; 1108 do not.
        const scoreWithEndings = bodyNotes =>
            quarters(
                FORWARD +
                    Array.from({ length: bodyNotes }, () => note("C")).join("") +
                    '<barline location="left"><ending number="1" type="start"/></barline>' +
                    note("D") +
                    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
                    '<barline location="left"><ending number="2" type="start"/></barline>' +
                    note("E") +
                    '<barline location="right"><ending number="2" type="stop"/></barline>' +
                    note("F", slurMark("start")) +
                    note("G", slurMark("stop"))
            );

        it("includes a slur that fits", async () => {
            const { blocks, activity } = await parseAndCapture(scoreWithEndings(1107));

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(slurSpans(blocks)).toEqual([["F4", "G4"]]);
            expect(blocks.length).toBeLessThanOrEqual(20000);
        });

        it("leaves out a slur that would pass the budget, and still imports the score", async () => {
            const { blocks, activity } = await parseAndCapture(scoreWithEndings(1108));

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(slurSpans(blocks)).toEqual([]);
            expect(blocks.length).toBeLessThanOrEqual(20000);
        });
    });

    describe("across parts, with the 20000-block cap on endings expanded by cloning", () => {
        const part = (id, body) =>
            `<part id="${id}"><measure number="1"><attributes><divisions>1</divisions></attributes>${body}</measure></part>`;
        const slurredPairs = [1, 2, 3, 4]
            .map(n => note("C", slurMark("start", n)) + note("D", slurMark("stop", n)))
            .join("");
        const endings = bodyNotes =>
            FORWARD +
            Array.from({ length: bodyNotes }, () => note("C")).join("") +
            '<barline location="left"><ending number="1" type="start"/></barline>' +
            note("D") +
            '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>' +
            '<barline location="left"><ending number="2" type="start"/></barline>' +
            note("E") +
            '<barline location="right"><ending number="2" type="stop"/></barline>';
        const twoParts = bodyNotes =>
            `<score-partwise>${part("P1", slurredPairs)}${part("P2", endings(bodyNotes))}</score-partwise>`;

        it("does not refuse a score because an earlier part's slurs moved its endings toward the cap", async () => {
            // 1104 body notes pass the cap on their own (19996 blocks with plain
            // notes in part 1); four slurs in part 1 add 24 blocks to part 2's ids.
            const { blocks, activity } = await parseAndCapture(twoParts(1104));

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(slurSpans(blocks)).toEqual([
                ["C4", "D4"],
                ["C4", "D4"],
                ["C4", "D4"],
                ["C4", "D4"]
            ]);
        });

        it("charges a part's own slurs to its budget without counting earlier parts' slurs", async () => {
            // Part 2's own blocks (with its slur) stay under the cap once part 1's
            // 24 slur blocks are set aside, so its slur is kept. The whole score
            // can then total a little over 20000, by part 1's slur blocks.
            const tail = note("F", slurMark("start")) + note("G", slurMark("stop"));
            const { blocks, activity } = await parseAndCapture(
                `<score-partwise>${part("P1", slurredPairs)}${part("P2", endings(1102) + tail)}</score-partwise>`
            );

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(slurSpans(blocks)).toHaveLength(5);
            // 4 slurs in part 1 and 1 in part 2, six blocks each.
            expect(blocks.length - 6 * 5).toBeLessThanOrEqual(20000);
        });

        it("still refuses a score whose endings expand past the cap on their own", async () => {
            const activity = makeActivity();
            await activity.parseMXML(twoParts(1105));

            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        });
    });

    it("numbers the blocks of a second part after the first part's slurs", async () => {
        const part = (id, first, second) =>
            `<part id="${id}"><measure number="1"><attributes><divisions>1</divisions></attributes>` +
            note(first, slurMark("start")) +
            note(second, slurMark("stop")) +
            "</measure></part>";
        const { blocks } = await parseAndCapture(
            `<score-partwise>${part("P1", "C", "D")}${part("P2", "E", "F")}</score-partwise>`
        );

        expect(slurSpans(blocks)).toEqual([
            ["C4", "D4"],
            ["E4", "F4"]
        ]);
        expectSoundGraph(blocks);
    });
});

describe("Navigation marks", () => {
    const sound = attributes => `<direction><sound ${attributes}/></direction>`;
    const FINE = sound('fine="yes"');
    const DA_CAPO = sound('dacapo="yes"');
    const SEGNO = sound('segno="s"');
    const DAL_SEGNO = sound('dalsegno="s"');
    const TO_CODA = sound('tocoda="c"');
    const CODA = sound('coda="c"');
    const FORWARD = '<barline location="left"><repeat direction="forward"/></barline>';
    const BACKWARD = '<barline location="right"><repeat direction="backward"/></barline>';
    const endingStart = number =>
        `<barline location="left"><ending number="${number}" type="start"/></barline>`;
    const endingStop = (number, repeat = "") =>
        `<barline location="right"><ending number="${number}" type="stop"/>${repeat}</barline>`;
    const BACK = '<repeat direction="backward"/>';
    const dynamics = mark =>
        `<direction><direction-type><dynamics><${mark}/></dynamics></direction-type></direction>`;
    const fifths = value => `<attributes><key><fifths>${value}</fifths></key></attributes>`;
    const transpose = (diatonic, chromatic) =>
        `<attributes><transpose><diatonic>${diatonic}</diatonic><chromatic>${chromatic}</chromatic></transpose></attributes>`;
    const note = (step, extra = "", duration = 4) =>
        `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${duration}</duration>${extra}</note>`;

    // A letter outside any tag stands for a whole note.
    const expand = content =>
        content.replace(/<note>.*?<\/note>|<[^>]*>|[A-G]/g, match =>
            match.startsWith("<") ? match : note(match)
        );

    // Each part is a list of measures.
    const score = (...parts) =>
        `<score-partwise><part-list>${parts
            .map((_part, i) => `<score-part id="P${i}"><part-name>Piano</part-name></score-part>`)
            .join("")}</part-list>${parts
            .map(
                (measures, i) =>
                    `<part id="P${i}">${measures
                        .map(
                            (content, m) =>
                                `<measure number="${m + 1}">${expand(content)}</measure>`
                        )
                        .join("")}</part>`
            )
            .join("")}</score-partwise>`;

    // Follows the flow of every part as Music Blocks runs it, and describes each
    // note as it is played: its pitch and the key, tempo and volume in force.
    const play = blocks => {
        const valueOf = id => {
            const block = blocks[id];
            if (blockName(block) === "divide") return valueOf(block[4][1]) / valueOf(block[4][2]);
            return block[1][1].value;
        };
        // Jest can't time out a loop, so blocks linked in a circle have to be caught here.
        let stepsLeft = 20000;
        return blocks
            .filter(block => blockName(block) === "settimbre")
            .map(timbre => {
                const state = {};
                const notes = [];
                const walk = id => {
                    for (let next = id; next !== null; next = blocks[next][4].at(-1)) {
                        if (stepsLeft-- === 0) throw new Error("The blocks never end");
                        const connections = blocks[next][4];
                        const name = blockName(blocks[next]);
                        if (name === "repeat") {
                            for (let i = 0; i < valueOf(connections[1]); i++) walk(connections[2]);
                        } else if (name === "setkey2") state.key = valueOf(connections[1]);
                        else if (name === "setbpm3") state.tempo = valueOf(connections[1]);
                        else if (name === "setsynthvolume") state.volume = valueOf(connections[2]);
                        else if (name === "newslur") {
                            const first = notes.length;
                            walk(connections[2]);
                            notes.slice(first).forEach(slurred => (slurred.slur = first));
                        } else if (name === "newnote") {
                            const pitch = blocks[blocks[connections[2]][4][1]];
                            const step =
                                blockName(pitch) === "pitch" ? valueOf(pitch[4][1]) : "rest";
                            notes.push({ step, length: valueOf(connections[1]), ...state });
                        }
                    }
                };
                walk(timbre[4][2]);
                return notes;
            });
    };

    const importScore = async (...parts) => {
        const { blocks } = await parseAndCapture(score(...parts));
        expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        expect(findPositionMismatches(blocks)).toEqual([]);
        return play(blocks);
    };
    const steps = notes => notes.map(({ step }) => step).join(" ");

    it.each([
        ["D.C.", ["C", `D${DA_CAPO}`], "C D C D"],
        ["D.C. al Fine", ["C", `D${FINE}`, "E", `F${DA_CAPO}`], "C D E F C D"],
        [
            "D.C. al Coda",
            ["C", `D${TO_CODA}`, "E", `F${DA_CAPO}`, `${CODA}G`, "A"],
            "C D E F C D G A"
        ],
        ["D.S.", ["C", `${SEGNO}D`, `E${DAL_SEGNO}`], "C D E D E"],
        ["D.S. al Fine", ["C", `${SEGNO}D`, `E${FINE}`, `F${DAL_SEGNO}`], "C D E F D E"],
        [
            "D.S. al Coda",
            ["C", `${SEGNO}D`, `E${TO_CODA}`, `F${DAL_SEGNO}`, `${CODA}G`],
            "C D E F D E G"
        ],
        [
            "a bare sound element",
            ["C", `D<sound fine="yes"/>`, `E<sound dacapo="yes"/>`],
            "C D E C D"
        ],
        ["marks ahead of a measure's notes", ["C", `${FINE}D`, `E${DA_CAPO}`], "C D E C"]
    ])("plays %s in order", async (_name, measures, expected) => {
        const [notes] = await importScore(measures);
        expect(steps(notes)).toBe(expected);
    });

    it("matches signs to the nearest target when their ids differ", async () => {
        const [notes] = await importScore([
            "C",
            `${sound('segno="1"')}D`,
            `E${sound('tocoda="coda"')}`,
            `F${sound('dalsegno="segno"')}`,
            `${sound('coda="codab"')}G`
        ]);
        expect(steps(notes)).toBe("C D E F D E G");
    });

    it("follows a second D.S. to a second coda", async () => {
        const [notes] = await importScore([
            `${SEGNO}C${TO_CODA}`,
            `D${sound('tocoda="c2"')}`,
            `E${DAL_SEGNO}`,
            `${CODA}F${DAL_SEGNO}`,
            `${sound('coda="c2"')}G`
        ]);
        expect(steps(notes)).toBe("C D E C F C D G");
    });

    it.each([
        ["a D.S. with no segno", ["C", `D${DAL_SEGNO}`, "E"], "C D E"],
        ["a Fine with no jump", ["C", `D${FINE}`, "E"], "C D E"],
        ["a To Coda with no jump", ["C", `D${TO_CODA}`, `${CODA}E`], "C D E"],
        ["a To Coda with no coda", ["C", `D${TO_CODA}`, `E${DA_CAPO}`], "C D E C D E"],
        ["dacapo and fine set to no", ["C", `D${sound('fine="no" dacapo="no"')}`, "E"], "C D E"]
    ])("handles %s", async (_name, measures, expected) => {
        const [notes] = await importScore(measures);
        expect(steps(notes)).toBe(expected);
    });

    it("imports the same blocks when a mark sends the music nowhere", async () => {
        const marked = await parseAndCapture(score(["C", `D${FINE}${DAL_SEGNO}`, `E${BACKWARD}`]));
        const plain = await parseAndCapture(score(["C", "D", `E${BACKWARD}`]));
        expect(marked.blocks).toEqual(plain.blocks);
    });

    it("takes repeats the first time through but not after the jump", async () => {
        const [notes] = await importScore([
            `${FORWARD}C`,
            `D${BACKWARD}${FINE}`,
            `${FORWARD}E`,
            `F${BACKWARD}${DA_CAPO}`
        ]);
        expect(steps(notes)).toBe("C D C D E F E F C D");
    });

    it("takes only the last ending after the jump", async () => {
        const [notes] = await importScore([
            `${FORWARD}C`,
            `${endingStart(1)}D${endingStop(1, BACK)}`,
            `${endingStart(2)}E${endingStop(2)}${FINE}`,
            `F${DA_CAPO}`
        ]);
        expect(steps(notes)).toBe("C D C E F C E");
    });

    it("skips a first ending with no second ending marked", async () => {
        const [notes] = await importScore([
            `${FORWARD}C`,
            `${endingStart(1)}D${endingStop(1, BACK)}`,
            `E${DA_CAPO}`
        ]);
        expect(steps(notes)).toBe("C D C E C E");
    });

    it("repeats the coda alone when its repeat has no start", async () => {
        const [notes] = await importScore([
            `C${TO_CODA}`,
            `D${DA_CAPO}`,
            `${CODA}E`,
            `F${BACKWARD}`
        ]);
        expect(steps(notes)).toBe("C D C E F E F");
    });

    it.each([
        [
            "opens with one",
            [`${CODA}${FORWARD}E`, `F${BACKWARD}`, `G${BACKWARD}`],
            "C D C E F E F G G"
        ],
        [
            "has one further on",
            [`${CODA}E`, `${FORWARD}F${BACKWARD}`, `G${BACKWARD}`],
            "C D C E F F G G"
        ]
    ])("adds no repeat start to a coda that %s", async (_name, coda, expected) => {
        const [notes] = await importScore([`C${TO_CODA}`, `D${DA_CAPO}`, ...coda]);
        expect(steps(notes)).toBe(expected);
    });

    it.each([
        [
            "from a repeat start before it",
            [`${FORWARD}C`, `D${DA_CAPO}`, `E${BACKWARD}`],
            "C D C D E"
        ],
        ["with no repeat start", ["C", `D${DA_CAPO}`, `E${BACKWARD}`], "C D C D E"],
        [
            "but takes one that is all after it",
            [`${FORWARD}C`, `D${DA_CAPO}`, `${FORWARD}E${BACKWARD}`, `F${BACKWARD}`],
            "C D C D E E F F"
        ],
        [
            "but takes one that is all before it",
            ["C", `${FORWARD}D${BACKWARD}`, `E${DA_CAPO}`, "F"],
            "C D D E C D E F"
        ]
    ])("doesn't take a repeat across a jump, %s", async (_name, measures, expected) => {
        const [notes] = await importScore(measures);
        expect(steps(notes)).toBe(expected);
    });

    it("follows a To Coda to its own coda, even one already played", async () => {
        const [notes] = await importScore([
            `C${sound('tocoda="c2"')}`,
            `${sound('coda="c1"')}D`,
            `${sound('coda="c2"')}E`,
            `F${DA_CAPO}`
        ]);
        expect(steps(notes)).toBe("C D E F C E F");
    });

    it.each([
        ["a direction", '<direction><sound fine="yes"/><offset sound="yes">2</offset></direction>'],
        ["a sound", '<sound fine="yes"><offset>2</offset></sound>']
    ])("counts the playback offset of %s", async (_name, fine) => {
        const [notes] = await importScore(["C", `${fine}D`, `E${DA_CAPO}`]);
        expect(steps(notes)).toBe("C D E C D");
    });

    it("counts an offset back over notes in different divisions", async () => {
        const divisions = value => `<attributes><divisions>${value}</divisions></attributes>`;
        const fine = '<direction><sound fine="yes"/><offset sound="yes">-6</offset></direction>';
        const [notes] = await importScore([
            `${divisions(1)}C`,
            `${note("D", "", 1)}${divisions(4)}${note("E", "", 4)}${fine}`,
            `${divisions(1)}F${DA_CAPO}`
        ]);
        expect(steps(notes)).toBe("C D E F C D E");
    });

    it("ignores an offset that only moves the printed mark", async () => {
        const fine = '<direction><offset>2</offset><sound fine="yes"/></direction>';
        const [notes] = await importScore(["C", `${fine}D`, `E${DA_CAPO}`]);
        expect(steps(notes)).toBe("C D E C");
    });

    it("applies marks written in one part to every part and voice", async () => {
        const twoVoices = (first, second) =>
            `${note(first, "<voice>1</voice>")}<backup><duration>4</duration></backup>` +
            note(second, "<voice>2</voice>");
        const voices = await importScore(
            [`C${FINE}`, "D", `E${DA_CAPO}`],
            [twoVoices("F", "A"), twoVoices("G", "B"), twoVoices("A", "C")]
        );
        expect(voices.map(steps)).toEqual(["C D E C", "F G A F", "A B C A"]);
    });

    it("goes back to the key, tempo and volume in force at the target", async () => {
        const [notes] = await importScore([
            `${fifths(1)}${sound('tempo="60"')}${dynamics("p")}C`,
            `${SEGNO}D${FINE}`,
            `${fifths(-1)}${sound('tempo="120"')}${dynamics("ff")}E${DAL_SEGNO}`
        ]);
        expect(notes.map(({ step, tempo, volume }) => [step, tempo, volume])).toEqual([
            ["C", undefined, 35],
            ["D", undefined, 35],
            ["E", 120, 100],
            ["D", 60, 35]
        ]);
        expect(notes.map(({ key }) => key)).toEqual([undefined, undefined, "F", "G"]);
    });

    it("goes back to the defaults when nothing was marked before the target", async () => {
        const [notes] = await importScore([
            `C${FINE}`,
            `${fifths(2)}${sound('tempo="120"')}${dynamics("ff")}D${DA_CAPO}`
        ]);
        expect(notes[2]).toEqual({ step: "C", length: 1, key: "C", tempo: 90, volume: 50 });
    });

    it("doesn't go back to the volume of another voice", async () => {
        const voiced = (mark, voice) =>
            dynamics(mark).replace("</direction>", `<voice>${voice}</voice></direction>`);
        const [notes] = await importScore([
            `${voiced("ff", 2)}${note("C", "<voice>1</voice>")}`,
            `${SEGNO}${note("D", "<voice>1</voice>")}`,
            `${voiced("p", 1)}${note("E", "<voice>1</voice>")}${DAL_SEGNO}`
        ]);
        expect(notes.map(({ step, volume }) => [step, volume])).toEqual([
            ["C", undefined],
            ["D", undefined],
            ["E", 35],
            ["D", 50],
            ["E", 35]
        ]);
    });

    it("doesn't go back to the volume of a grace note, which isn't imported", async () => {
        const grace =
            "<note><grace/><pitch><step>B</step><octave>4</octave></pitch>" +
            "<notations><dynamics><ff/></dynamics></notations></note>";
        const [notes] = await importScore([
            `${dynamics("p")}C${grace}`,
            `${SEGNO}D${FINE}`,
            `${dynamics("f")}E${DAL_SEGNO}`
        ]);
        expect(steps(notes)).toBe("C D E D");
        expect(notes.map(({ volume }) => volume)).toEqual([35, 35, 80, 35]);
    });

    it("goes by the volume played, not written, around alternate endings", async () => {
        const endings = [
            `${FORWARD}${dynamics("ff")}B`,
            `${endingStart(1)}${dynamics("mp")}C${endingStop(1, BACK)}`
        ];
        const [daCapo] = await importScore([
            `A${FINE}`,
            ...endings,
            `${endingStart(2)}D${endingStop(2)}${DA_CAPO}`
        ]);
        expect(steps(daCapo)).toBe("A B C B D A");
        expect(daCapo.at(-1).volume).toBe(50);

        const [dalSegno] = await importScore([
            ...endings,
            `${endingStart(2)}D${endingStop(2)}`,
            `${SEGNO}E${FINE}`,
            `${dynamics("p")}F${DAL_SEGNO}`
        ]);
        expect(steps(dalSegno)).toBe("B C B D E F E");
        expect(dalSegno.slice(-3).map(({ volume }) => volume)).toEqual([100, 35, 100]);
    });

    it.each([
        ["nothing else is marked", "", "", 100, 120],
        [
            "something is marked before the repeat",
            `${dynamics("p")}${sound('tempo="80"')}A`,
            "",
            100,
            80
        ],
        ["the repeated measures are marked", "", `${dynamics("mp")}${sound('tempo="70"')}`, 50, 70]
    ])(
        "goes back to what a first ending left in force when %s",
        async (_name, before, body, volume, tempo) => {
            const [notes] = await importScore([
                ...(before === "" ? [] : [before]),
                `${FORWARD}${body}B`,
                `${endingStart(1)}${dynamics("ff")}${sound('tempo="120"')}C${endingStop(1, BACK)}`,
                `${endingStart(2)}D${endingStop(2)}`,
                `${SEGNO}E${FINE}`,
                `${dynamics("pp")}${sound('tempo="60"')}F${DAL_SEGNO}`
            ]);
            const [first, , returned] = notes.slice(-3);
            expect(steps(notes.slice(-3))).toBe("E F E");
            expect(returned).toMatchObject({ volume, tempo });
            expect(returned).toEqual(first);
        }
    );

    it("goes back to the tempo of the repeat it follows, not of an earlier ending", async () => {
        const repeat = (tempo, first) => [
            `${FORWARD}B`,
            `${endingStart(1)}${sound(`tempo="${tempo}"`)}${first}${endingStop(1, BACK)}`,
            `${endingStart(2)}D${endingStop(2)}`
        ];
        const [notes] = await importScore([
            ...repeat(120, "C"),
            ...repeat(100, "G"),
            `${SEGNO}E${FINE}`,
            `${sound('tempo="60"')}F${DAL_SEGNO}`
        ]);
        expect(steps(notes)).toBe("B C B D B G B D E F E");
        expect(notes.at(-1).tempo).toBe(notes.at(-3).tempo);
    });

    it("goes back into a repeat at the volume marked ahead of it", async () => {
        const [notes] = await importScore([
            `${dynamics("p")}A`,
            `${FORWARD}${SEGNO}B${FINE}`,
            `${endingStart(1)}${dynamics("ff")}C${endingStop(1, BACK)}`,
            `${endingStart(2)}D${endingStop(2)}${DAL_SEGNO}`
        ]);
        expect(steps(notes)).toBe("A B C B D B");
        expect(notes.at(-1).volume).toBe(35);
    });

    it("goes back to the key and tempo after alternate endings that changed them", async () => {
        const [notes] = await importScore([
            `${fifths(0)}${sound('tempo="90"')}A${FINE}`,
            `${FORWARD}${fifths(1)}${sound('tempo="120"')}B`,
            `${endingStart(1)}${fifths(0)}${sound('tempo="90"')}C${endingStop(1, BACK)}`,
            `${endingStart(2)}D${endingStop(2)}${DA_CAPO}`
        ]);
        expect(steps(notes)).toBe("A B C B D A");
        expect(notes.at(-1)).toMatchObject({ key: "C", tempo: 90 });

        const [dalSegno] = await importScore([
            `${FORWARD}${sound('tempo="120"')}B`,
            `${endingStart(1)}${sound('tempo="90"')}C${endingStop(1, BACK)}`,
            `${endingStart(2)}D${endingStop(2)}`,
            `${SEGNO}E${FINE}`,
            `${sound('tempo="60"')}F${DAL_SEGNO}`
        ]);
        expect(steps(dalSegno)).toBe("B C B D E F E");
        expect(dalSegno.slice(-3).map(({ tempo }) => tempo)).toEqual([120, 60, 120]);
    });

    it("goes back to the transposition and divisions in force at the target", async () => {
        const [notes] = await importScore([
            `<attributes><divisions>1</divisions></attributes>C${FINE}`,
            `<attributes><divisions>2</divisions></attributes>${transpose(-1, -2)}${note("D", "", 8)}${DA_CAPO}`
        ]);
        expect(notes.map(({ step, length }) => [step, length])).toEqual([
            ["C", 1],
            ["C", 1],
            ["C", 1]
        ]);
    });

    it("keeps parts together when one has fewer measures", async () => {
        const divisions = value => `<attributes><divisions>${value}</divisions></attributes>`;
        const [long, short] = await importScore(
            ["C", note("D", "", 2), `E${DA_CAPO}`],
            [`${divisions(2)}${note("F", "", 8)}`]
        );
        expect(steps(long)).toBe("C D E C D E");
        expect(steps(short)).toBe("F rest rest F rest rest");
        expect(short.map(({ length }) => length)).toEqual(long.map(({ length }) => length));
    });

    it("plays slurs again after a jump, and carries one into the coda", async () => {
        const slur = type => `<notations><slur type="${type}"/></notations>`;
        const [notes] = await importScore([
            note("C", slur("start")),
            note("D", slur("stop")),
            `${note("E", slur("start"))}${TO_CODA}`,
            `${note("F", slur("stop"))}${DA_CAPO}`,
            `${CODA}${note("G", slur("stop"))}`,
            "A"
        ]);
        expect(steps(notes)).toBe("C D E F C D E G A");
        expect(notes.map(({ slur: first }) => first)).toEqual([0, 0, 2, 2, 4, 4, 6, 6, undefined]);
    });

    it("accepts a long score with a single jump", async () => {
        const measures = Array.from({ length: 1500 }, () => "C");
        const { blocks } = await parseAndCapture(score([...measures, `D${DA_CAPO}`]));
        expect(blocks.filter(block => blockName(block) === "newnote")).toHaveLength(3002);
    });

    it.each([
        ["measures", "C"],
        ["empty measures", ""]
    ])("rejects a chain of jumps over %s that grows out of proportion", async (_name, content) => {
        const activity = makeActivity();
        const measures = Array.from({ length: 200 }, () => `${content}${DA_CAPO}`);
        await expect(activity.parseMXML(score(["C", ...measures]))).resolves.toBeNull();
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
    });
});
