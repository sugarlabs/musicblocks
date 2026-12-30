/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Diwangshu Kakoty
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

// Mock global constants
global.NOTATIONNOTE = 0;
global.NOTATIONDURATION = 1;
global.NOTATIONDOTCOUNT = 2;
global.NOTATIONTUPLETVALUE = 3;
global.NOTATIONROUNDDOWN = 4;
global.NOTATIONINSIDECHORD = 5; // deprecated
global.NOTATIONSTACCATO = 6;

global.frequencyToPitch = jest.fn(freq => {
    if (freq === 440) return ["A", "4"];
    return ["G♯", "4"];
});
const mockFrequencyToPitch = global.frequencyToPitch;

global.toFraction = jest.fn(num => [1, 1]);
global._ = jest.fn(str => str);
global.plainUnwritableTuplets = require("../utils/musicutils-rhythm").plainUnwritableTuplets;

const { frequencyToPitch: realFrequencyToPitch } = require("../utils/musicutils-pitch");

const {
    getABCHeader,
    processABCNotes,
    saveAbcOutput,
    ACCIDENTAL_MAP,
    OCTAVE_NOTATION_MAP,
    AbcExporter
} = require("../abc");

describe("getABCHeader", () => {
    it("should return the correct ABC header", () => {
        const expectedHeader = "X:1\nT:Music Blocks composition\nC:Mr. Mouse\nL:1/16\nM:C\n";
        expect(getABCHeader()).toBe(expectedHeader);
    });
});

describe("processABCNotes - Basic Note Processing", () => {
    let logo;

    beforeEach(() => {
        logo = {
            notationNotes: { 0: "" },
            notation: {
                notationStaging: {
                    0: [
                        [["G♯4"], 4, 0, null, null, -1, false],
                        [["F4"], 4, 0, null, null, -1, false],
                        [["G♯4"], 2, 0, null, null, -1, false]
                    ]
                }
            }
        };
    });

    it("should process notes and update notationNotes correctly", () => {
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("^G4 F4 ^G8 | ");
    });

    it("should handle octaves 5 and above correctly (lowercase and proper octave markers)", () => {
        logo.notation.notationStaging["0"] = [
            [["G5"], 4, 0, null, null, -1, false],
            [["C8"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("g4 c'''4 ");
    });

    it("should write a note with no pitches as a rest", () => {
        logo.notation.notationStaging["0"] = [[[], 4, 0, null, null, -1, false]];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("z4 ");
    });

    it("should insert a newline after every 8 notes", () => {
        const notes = [];
        // Add 9 notes
        for (let i = 0; i < 9; i++) {
            notes.push([["C4"], 4, 0, null, null, -1, false]);
        }
        logo.notation.notationStaging["0"] = notes;

        processABCNotes(logo, "0");
        // Check if newline exists in the output
        expect(logo.notationNotes["0"]).toMatch(/\n/);
    });

    it("should format octave 0 and negative octaves (-1 and -2) with correct ABC octave commas and no hyphens", () => {
        logo.notation.notationStaging["0"] = [
            [["C0"], 4, 0, null, null, -1, false],
            [["C-1"], 4, 0, null, null, -1, false],
            [["D-2"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0", "C major");
        expect(logo.notationNotes["0"]).toBe("C,,,,4 C,,,,,4 D,,,,,,4 ");
    });

    it("should format signed octaves in unkeyed __toABCnote fallback", () => {
        const mockLogo = { notation: { notationStaging: { 0: [] } } };
        const exporter = new AbcExporter(mockLogo, "0", "C major", "0");
        expect(exporter.__toABCnote("C♯♯♯0")).toBe("^^^C,,,,");
        expect(exporter.__toABCnote("C♯♯♯-1")).toBe("^^^C,,,,,");
        expect(exporter.__toABCnote("C♯♯♯-2")).toBe("^^^C,,,,,,");
    });
});
describe("processABCNotes - Advanced Note Handling", () => {
    let logo;

    beforeEach(() => {
        logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: [] } } };
    });

    it("should handle frequency (number) inputs", () => {
        logo.notation.notationStaging["0"] = [
            [[440], 4, 0, null, null, -1, false] // 440Hz -> A4
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("A4");
        expect(global.frequencyToPitch).toHaveBeenCalledWith(440);
    });

    it("should handle staccato and dots", () => {
        logo.notation.notationStaging["0"] = [[["C4"], 4, 2, null, null, -1, true]];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe(".C7 ");
    });

    it("should convert durations using the map and fallback to string", () => {
        logo.notation.notationStaging["0"] = [
            [["C4"], 64, 0, null, null, -1, false], // Map: 1/4
            [["D4"], 32, 0, null, null, -1, false], // Map: 1/2
            [["E4"], 1, 0, null, null, -1, false], // Map: 16
            [["F4"], 5, 0, null, null, -1, false] // No map: "5"
        ];
        processABCNotes(logo, "0");
        const output = logo.notationNotes["0"];
        expect(output).toContain("C1/4");
        expect(output).toContain("D1/2");
        expect(output).toContain("E16");
        expect(output).toContain("F16/5");
    });

    it("should write accidental markers before the ABC pitch", () => {
        logo.notation.notationStaging["0"] = [
            [["C𝄪4"], 4, 0, null, null, -1, false],
            [["D♯4"], 4, 0, null, null, -1, false],
            [["E♮4"], 4, 0, null, null, -1, false],
            [["F♭4"], 4, 0, null, null, -1, false],
            [["G𝄫4"], 4, 0, null, null, -1, false]
        ];

        processABCNotes(logo, "0");

        // The header opens in M:C, so a barline falls after the fourth quarter note.
        expect(logo.notationNotes["0"]).toBe("^^C4 ^D4 =E4 _F4 | __G4 ");
    });

    it("should support ASCII accidentals without changing lowercase B notes", () => {
        logo.notation.notationStaging["0"] = [
            [["G#4"], 4, 0, null, null, -1, false],
            [["Bb4"], 4, 0, null, null, -1, false],
            [["b4"], 4, 0, null, null, -1, false]
        ];

        processABCNotes(logo, "0");

        // The natural cancels the B flat, which is still in force: this exporter writes no
        // bar line to end its reach, so a bare B would sound flat too.
        expect(logo.notationNotes["0"]).toBe("^G4 _B4 =B4 ");
    });

    it("should preserve rests without accidental matching", () => {
        logo.notation.notationStaging["0"] = [[["R"], 4, 0, null, null, -1, false]];

        processABCNotes(logo, "0");

        expect(logo.notationNotes["0"]).toBe("z4 ");
    });
});
describe("processABCNotes - Control Strings", () => {
    let logo;
    beforeEach(() => {
        logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: [] } } };
    });

    it("should handle all string commands correctly", () => {
        logo.notation.notationStaging["0"] = [
            "break",
            [["C4"], 4, 0, null, null, -1, false],
            "break",
            "begin articulation",
            [["D4"], 4, 0, null, null, -1, false],
            "end articulation",
            "begin crescendo",
            "end crescendo",
            "begin decrescendo",
            "end decrescendo",
            "begin slur",
            [["E4"], 4, 0, null, null, -1, false],
            "end slur",
            "tie",
            "voice one",
            "voice two",
            "voice three",
            "voice four",
            "one voice",
            "unknown command"
        ];

        processABCNotes(logo, "0");
        const out = logo.notationNotes["0"];

        expect(out).toContain("\n");
        expect(out).toContain("!<(!");
        expect(out).toContain("!<)!");
        expect(out).toContain("!>(!");
        expect(out).toContain("!>)!");
        expect(out).toContain("V:1");
        expect(out).toContain("V:2");
        expect(out).toContain("V:3");
        expect(out).toContain("V:4");
        expect(out).not.toContain("unknown command");
    });

    it("should handle meter command", () => {
        logo.notation.notationStaging["0"] = ["meter", "4", "4"];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("M:4/4");
    });

    it("should handle pickup command", () => {
        logo.notation.notationStaging["0"] = ["pickup", "8"];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).not.toContain("K:");
    });

    it("should handle slurs beginning before the first note", () => {
        logo.notation.notationStaging["0"] = [
            "begin slur",
            [["C4"], 4, 0, null, null, -1, false],
            [["D4"], 4, 0, null, null, -1, false],
            "end slur"
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("(C4 D4) ");
    });

    it("should attach tie directly to preceding note without whitespace", () => {
        logo.notation.notationStaging["0"] = [
            [["C4"], 4, 0, null, null, -1, false],
            "tie",
            [["C4"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("C4- C4 ");
    });

    it("should place opening slur on the correct note when preceded by another note", () => {
        logo.notation.notationStaging["0"] = [
            [["B3"], 4, 0, null, null, -1, false],
            "begin slur",
            [["C4"], 4, 0, null, null, -1, false],
            [["D4"], 4, 0, null, null, -1, false],
            "end slur"
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("B,4 (C4 D4) ");
    });

    it("should leave out a slur with no notes in it", () => {
        const note = pitch => [[pitch], 4, 0, null, null, -1, false];
        logo.notation.notationStaging["0"] = [
            note("C4"),
            "begin slur",
            "end slur",
            note("D4"),
            "begin slur",
            "begin slur",
            "end slur",
            note("E4"),
            note("F4"),
            "end slur"
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"].replace("| ", "")).toBe("C4 D4 (E4 F4) ");
    });

    it("should handle nested slurs with consecutive begin slur markers", () => {
        logo.notation.notationStaging["0"] = [
            "begin slur",
            "begin slur",
            [["C4"], 4, 0, null, null, -1, false],
            [["D4"], 4, 0, null, null, -1, false],
            "end slur",
            [["E4"], 4, 0, null, null, -1, false],
            "end slur"
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("((C4 D4) E4) ");
    });
});

describe("processABCNotes - Chords", () => {
    let logo;
    beforeEach(() => {
        logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: [] } } };
    });

    it("should handle chords correctly (Start, Middle, End)", () => {
        const chordID = 123;
        logo.notation.notationStaging["0"] = [
            [["C4"], 4, 0, null, null, chordID, false],
            [["E4"], 4, 0, null, null, chordID, false],
            [["G4"], 4, 0, null, null, chordID, false],
            [["A4"], 4, 0, null, null, 999, false]
        ];

        processABCNotes(logo, "0");
        const out = logo.notationNotes["0"];
        expect(out).toBe("[C E G]4 [A]4 ");
    });

    it("should handle articulation inside chords", () => {
        const chordID = 55;
        logo.notation.notationStaging["0"] = [
            "begin articulation",
            [["C4"], 4, 0, null, null, chordID, false],
            [["E4"], 4, 0, null, null, chordID, false],
            "end articulation"
        ];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("!accent![C E]4 ");
    });

    it("should leave a rest out of a chord that has real pitches", () => {
        logo.notation.notationStaging["0"] = [[["C4", "R", "E4"], 4, 0, null, null, -1, false]];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("[CE]4 ");
    });

    it("should leave a rest entry out of a chord that has real pitches", () => {
        const chordID = 77;
        logo.notation.notationStaging["0"] = [
            [["C4"], 4, 0, null, null, chordID, false],
            [["R"], 4, 0, null, null, chordID, false],
            [["E4"], 4, 0, null, null, chordID, false]
        ];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).not.toContain("z");
        expect(logo.notationNotes["0"]).toContain("[C");
        expect(logo.notationNotes["0"]).toContain("E]4");
    });

    it("should leave a leading rest entry out of a chord that has real pitches", () => {
        const chordID = 78;
        logo.notation.notationStaging["0"] = [
            [["R"], 4, 0, null, null, chordID, false],
            ["C4", 4, 0, null, null, chordID, false],
            [["E4"], 4, 0, null, null, chordID, false]
        ];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).not.toContain("z");
        expect(logo.notationNotes["0"]).toContain("[C");
        expect(logo.notationNotes["0"]).toContain("E]4");
    });

    it("should write one rest for a chord of only rest entries", () => {
        const chordID = 79;
        logo.notation.notationStaging["0"] = [
            [["R"], 4, 0, null, null, chordID, false],
            [["R"], 4, 0, null, null, chordID, false]
        ];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("z");
        expect(logo.notationNotes["0"]).not.toContain("[zz]");
    });

    it("should write one rest for a chord of only rests", () => {
        logo.notation.notationStaging["0"] = [[["R", "R"], 4, 0, null, null, -1, false]];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("z4 ");
    });
});

describe("processABCNotes - Tuplet Handling", () => {
    let logo;
    beforeEach(() => {
        logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: [] } } };
    });

    it("should process standard tuplets correctly", () => {
        logo.notation.notationStaging["0"] = [
            [["G♯4"], 1, 0, [3, 1], 2, -1, false],
            [["F4"], 1, 0, [3, 1], 2, -1, false],
            [["G♯4"], 1, 0, [3, 1], 2, -1, false]
        ];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("(3:2^G8F8^G8 | ");
    });

    it("should preserve each note in a tuplet", () => {
        logo.notation.notationStaging["0"] = [
            [["G4"], 1, 0, [3, 1], 2, -1, false],
            [["F4"], 1, 0, [3, 1], 2, -1, false],
            [["A4"], 1, 0, [3, 1], 2, -1, false]
        ];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("(3:2G8F8A8 | ");
    });

    it("should handle array of notes (chords) inside tuplets", () => {
        logo.notation.notationStaging["0"] = [[["C4", "E4"], 1, 0, [3, 1], 2, -1, false]];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("(3:2:1[CE]8 ");
    });

    it("should handle staccato inside tuplets", () => {
        logo.notation.notationStaging["0"] = [[["C4", "E4"], 1, 0, [3, 1], 2, -1, true]];

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain(".");
    });

    it("should handle a partial tuplet followed by a string entry", () => {
        logo.notation.notationStaging["0"] = [
            [["A4"], 1, 0, [3, 1], 2, -1, false],
            [["B4"], 1, 0, [3, 1], 2, -1, false],
            ")"
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("(3:2:2A8B8 ");
    });

    it("should handle incomplete/mixed tuplets logic", () => {
        logo.notation.notationStaging["0"] = [
            [["A4"], 1, 0, [3, 1], 2, -1, false],
            [["B4"], 1, 0, [3, 1], 2, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("(");
    });

    it("should handle tuplet with matching chord IDs (skip logic)", () => {
        logo.notation.notationStaging["0"] = [
            [["A4"], 1, 0, [3, 1], 2, 100, false],
            [["B4"], 1, 0, [3, 1], 2, 100, false],
            [["C4"], 1, 0, [3, 1], 2, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).not.toBe("");
    });
});

describe("processABCNotes - Edge Cases for 100% Coverage", () => {
    let logo;

    beforeEach(() => {
        logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: [] } } };
    });

    it("should handle array of notes in NOTATIONNOTE field", () => {
        logo.notation.notationStaging["0"] = [[["C4", "E4"], 4, 0, null, null, -1, false]];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("[CE]4");
    });

    it("should write a string note that follows an array note", () => {
        logo.notation.notationStaging["0"] = [
            [["C4", "E4"], 4, 0, null, null, -1, false],
            ["G4", 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("[CE]4 G4 ");
    });
    it("should handle incomplete tuplets with different tuplet values", () => {
        logo.notation.notationStaging["0"] = [
            [["A4"], 1, 0, [3, 1], 2, -1, false],
            [["B4"], 1, 0, [5, 1], 2, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("(");
    });
    it("should handle closing parenthesis in notation staging", () => {
        logo.notation.notationStaging["0"] = [
            [["C4"], 1, 0, [3, 1], 2, -1, false],
            [["D4"], 1, 0, [3, 1], 2, -1, false],
            [["E4"], 1, 0, [3, 1], 2, -1, false],
            ")"
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).not.toBe("");
    });
    it("should handle chords with multiple notes outside tuplets", () => {
        logo.notation.notationStaging["0"] = [[["C4", "E4", "G4"], 4, 0, null, null, -1, false]];
        processABCNotes(logo, "0");
        const out = logo.notationNotes["0"];
        expect(out).toContain("[");
        expect(out).toContain("]");
    });
    it("should handle dots when closing chords", () => {
        const chordID = 456;
        logo.notation.notationStaging["0"] = [
            [["C4"], 4, 2, null, null, chordID, false],
            [["E4"], 4, 2, null, null, chordID, false],
            [["G4"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toContain("[C E]7 G4 ");
    });
});
describe("saveAbcOutput", () => {
    let activity;

    beforeEach(() => {
        global.frequencyToPitch = mockFrequencyToPitch;
        activity = {
            logo: {
                notationOutput: "",
                notationNotes: { 0: "" },
                notation: {
                    notationStaging: {
                        0: [[["G♯4"], 4, 0, null, null, -1, false]]
                    }
                }
            },
            turtles: {
                ithTurtle: t => ({
                    singer: {
                        keySignature: "C major"
                    }
                })
            }
        };
    });

    it("uses the current project title on each export without changing the music", () => {
        const abcjs = require("abcjs");
        const original = saveAbcOutput(activity);
        activity.planet = { getCurrentProjectName: () => "  राग Yaman 🎵  " };
        const named = saveAbcOutput(activity);
        expect(named).toBe(original.replace("T:Music Blocks composition", "T:राग Yaman 🎵"));
        expect(abcjs.parseOnly(named)[0].metaText.title).toBe("राग Yaman 🎵");

        activity.planet.getCurrentProjectName = () => "Second Tune";
        expect(saveAbcOutput(activity)).toContain("\nT:Second Tune\n");
    });

    it("keeps ABC control characters in the title from changing the score", () => {
        const abcjs = require("abcjs");
        activity.planet = { getCurrentProjectName: () => '50% "Rain"\\\r\nK:G\uD800' };
        const result = saveAbcOutput(activity);
        expect(decodeURIComponent(encodeURIComponent(result))).toBe(result);
        expect(abcjs.parseOnly(result)[0].metaText.title).toBe('50％ "Rain"＼ K:G');
        expect(result).toContain("\nC:Mr. Mouse\n");
        expect(result).not.toContain("\nK:G");
    });

    it.each([" \r\n ", null, undefined, 42])("uses the default title for %p", name => {
        activity.planet = { getCurrentProjectName: () => name };
        expect(saveAbcOutput(activity).startsWith(getABCHeader())).toBe(true);
    });

    afterEach(() => {
        global.frequencyToPitch = mockFrequencyToPitch;
    });

    it("should generate the correct ABC notation output with key signature replacements", () => {
        // A key set before the first note is the key the voice starts in.
        activity.logo.notation.notationStaging[0].unshift("key", "B♭", "major");

        const result = saveAbcOutput(activity);

        expect(result).toContain("K:Bb\n");
        expect(result).not.toContain("[K:");
        expect(result).toContain("b");
    });

    it("warns when a Hertz pitch has cents that ABC cannot preserve", () => {
        global.frequencyToPitch = realFrequencyToPitch;
        activity.logo.notation.notationStaging[0] = [[[445], 4, 0, null, null, -1, false]];

        const result = saveAbcOutput(activity);

        expect(result).toContain(
            "% WARNING: Music Blocks 445 Hz was rounded to A4 (+19.6 cents); the cents offset was not exported."
        );
        expect(activity.logo.abcExportWarnings).toEqual(["445 Hz was rounded to A4 (+19.6 cents)"]);
    });

    it("warns only when a Hertz pitch is at least half a cent from its ABC note", () => {
        global.frequencyToPitch = jest.fn(frequency => {
            const centsByFrequency = {
                440: 0,
                441: 0.49,
                442: -0.49,
                443: 0.5,
                444: -0.5
            };
            return ["A", 4, centsByFrequency[frequency]];
        });
        activity.logo.notation.notationStaging[0] = [440, 441, 442, 443, 444].map(frequency => [
            [frequency],
            4,
            0,
            null,
            null,
            -1,
            false
        ]);

        const result = saveAbcOutput(activity);

        expect(result).toContain("443 Hz was rounded to A4 (+0.5 cents)");
        expect(result).toContain("444 Hz was rounded to A4 (-0.5 cents)");
        expect(result).not.toContain("440 Hz was rounded");
        expect(result).not.toContain("441 Hz was rounded");
        expect(result).not.toContain("442 Hz was rounded");
    });

    it("does not warn when the score is empty", () => {
        activity.logo.notation.notationStaging[0] = [];

        saveAbcOutput(activity);

        expect(activity.logo.abcExportWarnings).toEqual([]);
    });

    const note = pitch => [[pitch], 4, 0, null, null, -1, false];

    it("starts in C major and writes a later key change where it happens", () => {
        // The turtle's keySignature is the key the run ended in.
        activity.turtles.ithTurtle = () => ({ singer: { keySignature: "D major" } });
        activity.logo.notation.notationStaging[0] = [
            note("C4"),
            note("F4"),
            "key",
            "D",
            "major",
            note("F♯4"),
            note("C5")
        ];

        const result = saveAbcOutput(activity);

        expect(result).toContain("V:t1\nK:C\nC4 F4 [K:D]F4 =c4 ");
    });

    it("writes a key change on a barline after the barline", () => {
        activity.logo.notation.notationStaging[0] = [
            note("C4"),
            note("D4"),
            note("E4"),
            note("F4"),
            "key",
            "D",
            "major",
            note("F♯4"),
            note("A4")
        ];

        expect(saveAbcOutput(activity)).toContain("K:C\nC4 D4 E4 F4 | [K:D]F4 A4 ");
    });

    it("writes a return to the starting key", () => {
        activity.logo.notation.notationStaging[0] = [
            note("F4"),
            "key",
            "D",
            "major",
            note("F♯4"),
            "key",
            "C",
            "major",
            note("F4")
        ];

        expect(saveAbcOutput(activity)).toContain("K:C\nF4 [K:D]F4 [K:C]F4 ");
    });

    it("writes each voice's own starting key", () => {
        activity.logo.notationNotes[1] = "";
        activity.logo.notation.notationStaging = {
            0: ["key", "G", "major", note("F♯4"), note("G4")],
            1: [note("B♭4"), "key", "F", "major", note("B♭4")]
        };

        const result = saveAbcOutput(activity);

        expect(result).toContain("V:t1\nK:G\nF4 G4 ");
        expect(result).toContain("V:t2\nK:C\n_B4 [K:F]B4 ");
    });

    it("returns the voice's starting key from processABCNotes", () => {
        const logo = {
            notationNotes: { 0: "" },
            notation: { notationStaging: { 0: ["key", "E♭", "major", note("E♭4")] } }
        };

        expect(processABCNotes(logo, "0")).toBe("Eb");
        expect(logo.notationNotes["0"]).toBe("E4 ");
    });
});

describe("processABCNotes - Tuplet Handling", () => {
    it("should process tuplets correctly", () => {
        const logo = {
            notationNotes: { 0: "" },
            notation: {
                notationStaging: {
                    0: [
                        [["G♯4"], 1, 0, [3, 1], 2, -1, false],
                        [["F4"], 1, 0, [3, 1], 2, -1, false],
                        [["G♯4"], 1, 0, [3, 1], 2, -1, false]
                    ]
                }
            }
        };

        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("(3:2^G8F8^G8 | ");
    });
});

describe("processABCNotes - Octave Conversion", () => {
    let logo;
    beforeEach(() => {
        logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: [] } } };
    });

    it("should keep octave 4 notes uppercase", () => {
        logo.notation.notationStaging["0"] = [
            [["C4"], 4, 0, null, null, -1, false],
            [["B4"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("C4 B4 ");
    });

    it("should write octave 5 notes in lowercase without octave marks", () => {
        logo.notation.notationStaging["0"] = [
            [["C5"], 4, 0, null, null, -1, false],
            [["B5"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("c4 b4 ");
    });

    it("should mark octaves above 5 with apostrophes and lowercase letters", () => {
        logo.notation.notationStaging["0"] = [
            [["C6"], 4, 0, null, null, -1, false],
            [["C7"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("c'4 c''4 ");
    });

    it("should mark octaves below 4 with commas and uppercase letters", () => {
        logo.notation.notationStaging["0"] = [
            [["C3"], 4, 0, null, null, -1, false],
            [["C2"], 4, 0, null, null, -1, false]
        ];
        processABCNotes(logo, "0");
        expect(logo.notationNotes["0"]).toBe("C,4 C,,4 ");
    });
});

describe("OCTAVE_NOTATION_MAP", () => {
    it("should correctly map octaves to ABC notation", () => {
        expect(OCTAVE_NOTATION_MAP[10]).toBe("'''''");
        expect(OCTAVE_NOTATION_MAP[2]).toBe(",,");
        expect(OCTAVE_NOTATION_MAP[1]).toBe(",,,");
        expect(OCTAVE_NOTATION_MAP[0]).toBe(",,,,");
        expect(OCTAVE_NOTATION_MAP[-1]).toBe(",,,,,");
        expect(OCTAVE_NOTATION_MAP[-2]).toBe(",,,,,,");
    });
});

describe("ACCIDENTAL_MAP", () => {
    test("should correctly map accidentals to ABC notation", () => {
        expect(ACCIDENTAL_MAP["𝄪"]).toBe("^^");
        expect(ACCIDENTAL_MAP["♯"]).toBe("^");
        expect(ACCIDENTAL_MAP["#"]).toBe("^");
        expect(ACCIDENTAL_MAP["♮"]).toBe("=");
        expect(ACCIDENTAL_MAP["♭"]).toBe("_");
        expect(ACCIDENTAL_MAP.b).toBe("_");
        expect(ACCIDENTAL_MAP["𝄫"]).toBe("__");
    });

    test("should return undefined for unmapped accidentals", () => {
        expect(ACCIDENTAL_MAP["x"]).toBeUndefined();
    });
});

describe("processABCNotes - notation markers", () => {
    const abcjs = require("abcjs");

    // Staged entries mirror js/notation.js: notes are
    // [pitches, noteValue, dotCount, tupletValue, roundDown, insideChord, staccato],
    // markers are bare strings followed by their arguments.
    const note = (pitch, noteValue = 4) => [[pitch], noteValue, 0, null, null, -1, false];
    const tupletNote = pitch => [[pitch], 1, 0, [3, 1], 2, -1, false];

    const exportBody = staged => {
        const logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: staged } } };
        processABCNotes(logo, "0");
        return logo.notationNotes["0"];
    };

    // Parses the exported body with abcjs, which Music Blocks already depends on, and
    // fails on any parser warning. Returns the parsed notes in order.
    const parseNotes = body => {
        const [tune] = abcjs.parseOnly(`${getABCHeader()}K:C\n${body}\n`);
        const warnings = (tune.warnings || []).map(w => w.replace(/<[^>]*>/g, ""));
        expect(warnings).toEqual([]);
        return tune.lines
            .flatMap(line => (line.staff || []).flatMap(staff => staff.voices.flat()))
            .filter(element => element.el_type === "note");
    };

    const annotationsOf = n => (n.chord || []).map(c => `${c.position}:${c.name}`);
    const decorationsOf = n => n.decoration || [];

    // Every marker notation.js can stage, with the arguments it stages alongside.
    const EVERY_MARKER = [
        ["markup", 261.63],
        ["markdown", "pp"],
        ["voice one"],
        ["voice two"],
        ["voice three"],
        ["voice four"],
        ["one voice"],
        ["key", "C", "major"],
        ["meter", 3, 4],
        ["swing"],
        ["tempo", 90, "4"],
        ["pickup", "8"],
        ["begin articulation"],
        ["end articulation"],
        ["begin crescendo"],
        ["begin decrescendo"],
        ["end crescendo"],
        ["end decrescendo"],
        ["begin slur"],
        ["begin harmonics"],
        ["end harmonics"]
    ].flat();

    it("writes every staged marker as valid ABC without losing or adding notes", () => {
        const body = exportBody([
            ...EVERY_MARKER,
            note("C4"),
            "tie",
            "end slur",
            ...EVERY_MARKER,
            note("D4"),
            "tie",
            "end slur",
            ...EVERY_MARKER
        ]);

        expect(parseNotes(body)).toHaveLength(2);
        // Swing is written as an annotation; outside annotations no marker name may appear.
        const outsideAnnotations = body.replace(/"[^"]*"/g, "");
        for (const word of ["markup", "markdown", "key", "major", "swing", "harmonics", "pickup"]) {
            expect(outsideAnnotations).not.toContain(word);
        }
    });

    it("skips marker strings and stray values it has no ABC for", () => {
        let body;
        expect(() => {
            body = exportBody([note("C4"), "unknown command", 42, note("D4")]);
        }).not.toThrow();

        expect(body).not.toContain("unknown command");
        expect(body).not.toContain("42");
        expect(parseNotes(body)).toHaveLength(2);
    });

    it("writes a rest for a staged note with no pitches inside a tuplet", () => {
        const tupletNote = pitches => [pitches, 1, 0, [3, 2], 4, -1, false];
        const body = exportBody([
            note("C4"),
            tupletNote(["G4"]),
            tupletNote([]),
            tupletNote(["B4"]),
            note("C5")
        ]);
        const notes = parseNotes(body);

        // Without the rest the note is left out and its duration runs on from the G,
        // which abcjs reads as a single note eleven times as long.
        expect(notes).toHaveLength(5);
        expect(notes[2].rest).toBeDefined();
        expect(notes.map(n => n.duration)).toEqual([0.25, 0.25, 0.25, 0.25, 0.25]);
    });

    describe("tempo", () => {
        it.each([
            ["4", "1/4"],
            ["8", "1/8"],
            ["2", "1/2"],
            ["4.", "3/8"],
            ["8..", "7/32"],
            ["4 16", "1/4 1/16"]
        ])("writes 90 beats per %s note as an inline [Q:%s=90] field", (beat, fraction) => {
            const body = exportBody([note("C4"), "tempo", 90, beat, note("D4")]);

            expect(body).toContain(`[Q:${fraction}=90]`);
            expect(parseNotes(body)).toHaveLength(2);
        });

        it.each([
            [90.49, 90],
            [90.5, 91],
            [119.99, 120]
        ])("rounds %s BPM to the nearest integer for ABC playback", (bpm, expected) => {
            const body = exportBody([note("C4"), "tempo", bpm, "4.", note("D4")]);
            const [tune] = abcjs.parseOnly(`${getABCHeader()}K:C\n${body}\n`);
            const tempo = tune.lines[0].staff[0].voices[0].find(el => el.el_type === "tempo");
            expect(tempo.bpm).toBe(expected);
            expect(tempo.duration).toEqual([3 / 8]);
            expect(parseNotes(body)).toHaveLength(2);
        });

        it("skips a tempo whose beat isn't a duration", () => {
            const body = exportBody(["tempo", 90, "not a beat", note("C4")]);

            expect(body).not.toContain("Q:");
            expect(parseNotes(body)).toHaveLength(1);
        });
    });

    it("writes voice changes inline and a meter change on its own line", () => {
        const body = exportBody([
            note("C4"),
            "meter",
            3,
            4,
            note("D4"),
            "voice two",
            note("E4"),
            "one voice",
            note("F4")
        ]);

        expect(body).toContain("\nM:3/4\n");
        expect(body).toContain("[V:2]");
        expect(body).toContain("[V:1]");
        expect(parseNotes(body)).toHaveLength(4);
    });

    it("never writes an empty line, which would end the tune", () => {
        const body = exportBody([
            "meter",
            3,
            4,
            ...Array.from({ length: 8 }, () => note("C4")),
            "meter",
            6,
            8,
            "meter",
            2,
            4,
            ...Array.from({ length: 9 }, () => note("D4")),
            "meter",
            4,
            4
        ]);

        expect(body).not.toMatch(/\n\s*\n/);
        expect(parseNotes(body)).toHaveLength(17);
    });

    it("does not start an empty line for a break at the start or after a meter change", () => {
        const body = exportBody([
            "begin slur",
            "break",
            note("C4"),
            "meter",
            3,
            4,
            "break",
            "break",
            note("D4")
        ]);

        expect(body.startsWith("\n")).toBe(false);
        expect(body).not.toMatch(/\n\s*\n/);
        expect(parseNotes(body)).toHaveLength(2);
    });

    it("parses a meter change right after returning to a voice on a later line", () => {
        // abcjs 6.3.0 throws on this sequence when the meter is written inline as [M:3/4].
        const staged = [
            "voice one",
            note("C4"),
            "voice two",
            ...Array.from({ length: 9 }, () => note("D4")),
            "one voice",
            "meter",
            3,
            4,
            note("F4")
        ];

        let notes;
        expect(() => {
            notes = parseNotes(exportBody(staged));
        }).not.toThrow();
        expect(notes).toHaveLength(11);
    });

    it("writes fields before a crescendo mark still waiting for its note", () => {
        const body = exportBody([
            note("C4"),
            "begin crescendo",
            "voice two",
            "tempo",
            90,
            "4",
            "meter",
            3,
            4,
            note("D4")
        ]);

        expect(body.indexOf("!<(!")).toBeGreaterThan(body.indexOf("M:3/4"));
        expect(body).toContain("!<(!D");
        const notes = parseNotes(body);
        expect(notes).toHaveLength(2);
        expect(notes[1].decoration).toContain("crescendo(");
    });

    it("writes no field for a pickup, since the exporter writes no bar lines", () => {
        const body = exportBody(["pickup", "8", note("C4"), note("D4")]);

        expect(body).not.toMatch(/K:|pickup/);
        expect(parseNotes(body)).toHaveLength(2);
    });

    it("writes a key change, and the accidentals the new key calls for", () => {
        const body = exportBody([note("C4"), "key", "G", "major", note("F4")]);

        expect(body).toContain("[K:G]");
        // Staged pitches are absolute, so the F stays an F natural under the new key.
        expect(parseNotes(body).map(n => n.pitches[0].accidental)).toEqual([undefined, "natural"]);
    });

    describe("annotations", () => {
        it("puts markup above the note it follows", () => {
            const notes = parseNotes(exportBody([note("C4"), "markup", 261.63, note("D4")]));

            expect(notes.map(annotationsOf)).toEqual([["above:261.63"], []]);
        });

        it("puts markdown below the note it follows", () => {
            const notes = parseNotes(exportBody([note("C4"), "markdown", "dolce", note("D4")]));

            expect(notes.map(annotationsOf)).toEqual([["below:dolce"], []]);
        });

        it("keeps two texts on one note in the order they were printed", () => {
            const body = exportBody([
                note("C4"),
                "markdown",
                "one",
                "markdown",
                "two",
                note("D4"),
                "markdown",
                "three"
            ]);
            expect(body.indexOf('"_one"')).toBeGreaterThanOrEqual(0);
            expect(body.indexOf('"_one"')).toBeLessThan(body.indexOf('"_two"'));
            expect(parseNotes(body).map(n => (n.chord || []).map(c => c.name))).toEqual([
                ["one\ntwo"],
                ["three"]
            ]);
        });

        it("attaches markup to the chord it follows", () => {
            const notes = parseNotes(
                exportBody([
                    [["C4"], 4, 0, null, null, 7, false],
                    [["E4"], 4, 0, null, null, 7, false],
                    "markup",
                    440,
                    note("D4")
                ])
            );

            expect(notes.map(annotationsOf)).toEqual([["above:440"], []]);
        });

        it("attaches markup to the last note of the tuplet it follows", () => {
            const notes = parseNotes(
                exportBody([
                    tupletNote("C4"),
                    tupletNote("D4"),
                    tupletNote("E4"),
                    "markup",
                    330,
                    note("F4")
                ])
            );

            expect(notes.map(annotationsOf)).toEqual([[], [], ["above:330"], []]);
        });

        it("keeps each text of a tuplet on its own note", () => {
            const notes = parseNotes(
                exportBody([
                    tupletNote("C4"),
                    "markdown",
                    "a",
                    tupletNote("D4"),
                    tupletNote("E4"),
                    "markdown",
                    "b",
                    "markdown",
                    "c",
                    note("F4")
                ])
            );

            expect(notes.map(annotationsOf)).toEqual([["below:a"], [], ["below:b\nc"], []]);
        });

        it("attaches markup staged before any note to the first note", () => {
            const notes = parseNotes(exportBody(["markup", 440, note("C4")]));

            expect(notes.map(annotationsOf)).toEqual([["above:440"]]);
        });

        it("writes swing above the note after it", () => {
            const notes = parseNotes(exportBody([note("C4"), "swing", note("D4")]));

            expect(notes.map(annotationsOf)).toEqual([[], ["above:swing"]]);
        });

        it("keeps annotation text intact and parseable", () => {
            // abcjs has no escape for "%" (it always starts a comment) and treats "\"
            // before the closing quote as escaping it, so those two are written as
            // their fullwidth forms.
            const notes = parseNotes(
                exportBody([note("C4"), "markdown", 'say "hi" 50% a\\b\nc\\', note("D4")])
            );

            expect(notes.map(annotationsOf)).toEqual([['below:say "hi" 50％ a＼b c＼'], []]);
        });
    });

    it("leaves half of a surrogate pair out of annotation text, so the file can be saved", () => {
        const body = exportBody([note("C4"), "markdown", "a\uD83Cb \u{1F3B5}", note("D4")]);

        expect(body).toContain('"_ab \u{1F3B5}"');
        expect(() => encodeURIComponent(body)).not.toThrow();
    });

    describe("decorations", () => {
        it("accents every note inside a relative-volume block, including nested ones", () => {
            const notes = parseNotes(
                exportBody([
                    "begin articulation",
                    note("C4"),
                    "begin articulation",
                    note("D4"),
                    "end articulation",
                    note("E4"),
                    "end articulation",
                    note("F4")
                ])
            );

            expect(notes.map(n => decorationsOf(n).includes("accent"))).toEqual([
                true,
                true,
                true,
                false
            ]);
        });

        it("marks notes, chords and tuplet notes inside a harmonic block as harmonics", () => {
            const notes = parseNotes(
                exportBody([
                    note("C4"),
                    "begin harmonics",
                    note("D4"),
                    [["E4"], 4, 0, null, null, 9, false],
                    [["G4"], 4, 0, null, null, 9, false],
                    tupletNote("A4"),
                    tupletNote("B4"),
                    tupletNote("C5"),
                    "end harmonics",
                    note("D5")
                ])
            );

            expect(notes.map(n => decorationsOf(n).includes("open"))).toEqual([
                false,
                true,
                true,
                true,
                true,
                true,
                false
            ]);
        });

        it("leaves rests without marks", () => {
            const staccato = (pitches, tuplet = null) => [pitches, 4, 0, tuplet, 8, -1, true];
            const body = exportBody([
                "begin articulation",
                "begin harmonics",
                staccato(["C4"]),
                staccato(["R"]),
                staccato([]),
                staccato(["D4"], [3, 2]),
                staccato(["R"], [3, 2]),
                staccato(["E4"], [3, 2]),
                "end harmonics",
                "end articulation"
            ]);

            expect(
                parseNotes(body).map(n => [n.rest !== undefined, decorationsOf(n).sort()])
            ).toEqual(
                [false, true, true, false, true, false].map(isRest => [
                    isRest,
                    isRest ? [] : ["accent", "open", "staccato"]
                ])
            );
        });

        it("keeps staccato alongside a decoration", () => {
            const notes = parseNotes(
                exportBody(["begin articulation", [["C4"], 4, 0, null, null, -1, true]])
            );

            expect(decorationsOf(notes[0]).sort()).toEqual(["accent", "staccato"]);
        });
    });
});

describe("processABCNotes - key signatures", () => {
    const abcjs = require("abcjs");
    const { Midi } = require("@tonejs/midi");
    const { abcKeySignature } = require("../abc");

    const note = pitch => [[pitch], 4, 0, null, null, -1, false];

    const exportInKey = (keySignature, staged) => {
        const logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: staged } } };
        processABCNotes(logo, "0", keySignature);
        return logo.notationNotes["0"];
    };

    const exportTune = (keySignature, staged) =>
        saveAbcOutput({
            turtles: { ithTurtle: () => ({ singer: { keySignature } }) },
            logo: { notationNotes: {}, notation: { notationStaging: { 0: staged } } }
        });

    // The pitches the exported tune sounds, as abcjs plays it: the key signature and the
    // accidentals still in force applied, in the order they are played.
    const soundedPitches = (keySignature, staged) => {
        const [file] = abcjs.synth.getMidiFile(exportTune(keySignature, staged), {
            midiOutputType: "binary"
        });
        return new Midi(file instanceof Uint8Array ? file : new Uint8Array(file)).tracks
            .flatMap(track => track.notes)
            .sort((a, b) => a.ticks - b.ticks)
            .map(n => n.midi);
    };

    describe("abcKeySignature", () => {
        it("names the modes ABC knows", () => {
            expect(abcKeySignature("C major").field).toBe("C");
            expect(abcKeySignature("B♭ major").field).toBe("Bb");
            expect(abcKeySignature("F♯ minor").field).toBe("F#m");
            expect(abcKeySignature("A natural minor").field).toBe("Am");
            expect(abcKeySignature("D dorian").field).toBe("DDor");
            expect(abcKeySignature("G mixolydian").field).toBe("GMix");
            expect(abcKeySignature("E♭ lydian").field).toBe("EbLyd");
            expect(abcKeySignature("B locrian").field).toBe("BLoc");
            // An alias Music Blocks offers for the natural minor.
            expect(abcKeySignature("C geez").field).toBe("Cm");
        });

        it("counts the alterations a signature makes", () => {
            expect(abcKeySignature("C major").alterations).toEqual({
                C: 0,
                D: 0,
                E: 0,
                F: 0,
                G: 0,
                A: 0,
                B: 0
            });
            expect(abcKeySignature("D major").alterations).toMatchObject({ F: 1, C: 1, G: 0 });
            expect(abcKeySignature("E♭ major").alterations).toMatchObject({ B: -1, E: -1, A: -1 });
            expect(abcKeySignature("A minor").alterations).toMatchObject({ F: 0, B: 0 });
            expect(abcKeySignature("D dorian").alterations).toMatchObject({ F: 0, B: 0, C: 0 });
            expect(abcKeySignature("C♯ major").alterations).toEqual({
                C: 1,
                D: 1,
                E: 1,
                F: 1,
                G: 1,
                A: 1,
                B: 1
            });
        });

        it("falls back to the signature the mode's own name points at", () => {
            // ABC cannot name these modes; the notes carry the rest as accidentals.
            expect(abcKeySignature("G harmonic minor").field).toBe("Gm");
            expect(abcKeySignature("A romanian minor").field).toBe("Am");
            expect(abcKeySignature("C major pentatonic").field).toBe("C");
            expect(abcKeySignature("D chromatic").field).toBe("D");
            expect(abcKeySignature("F bebop").field).toBe("F");
        });

        it("writes no signature where ABC has none to write", () => {
            // A♯ major would need ten sharps; ABC prints at most seven.
            expect(abcKeySignature("A♯ major").field).toBe("none");
            expect(abcKeySignature("A♯ major").alterations).toMatchObject({ A: 0, B: 0 });
        });

        it("reads the key signature as Music Blocks writes it", () => {
            expect(abcKeySignature("B ♭ major").field).toBe("Bb");
            expect(abcKeySignature("Bb major").field).toBe("Bb");
            expect(abcKeySignature("Bbm").field).toBe("Bbm");
            expect(abcKeySignature("C").field).toBe("C");
            expect(abcKeySignature("").field).toBe("C");
            expect(abcKeySignature(null).field).toBe("C");
        });
    });

    describe("accidentals against the key", () => {
        it("writes a natural where the key would alter the note", () => {
            // Staged pitches are absolute: "F4" is F natural even in G major.
            expect(exportInKey("G major", [note("F4")])).toContain("=F");
            expect(exportInKey("E♭ major", [note("B4")])).toContain("=B");
        });

        it("leaves a note the key already alters unmarked", () => {
            expect(exportInKey("G major", [note("F♯4")]).trim()).toBe("F4");
            expect(exportInKey("E♭ major", [note("B♭4")]).trim()).toBe("B4");
        });

        it("writes an accidental the key does not make", () => {
            expect(exportInKey("C major", [note("F♯4")])).toContain("^F");
            expect(exportInKey("C major", [note("B♭4")])).toContain("_B");
            expect(exportInKey("C major", [note("F𝄪4")])).toContain("^^F");
            expect(exportInKey("C major", [note("B𝄫4")])).toContain("__B");
        });

        it("reads a courtesy natural staged after the octave", () => {
            // turtle-singer.js stages one as "F4♮", the accidental after the octave.
            const body = exportInKey("G major", [note("F4♮")]);

            expect(body).toContain("=F");
            expect(body).not.toContain("♮");
        });

        it("cancels an accidental still in force", () => {
            // No bar line ends its reach, so the F natural has to say so.
            expect(exportInKey("C major", [note("F♯4"), note("F4")]).trim()).toBe("^F4 =F4");
        });

        it("keeps an accidental for a note in another octave to itself", () => {
            expect(exportInKey("C major", [note("F♯4"), note("F5")]).trim()).toBe("^F4 f4");
        });

        it("writes an accidental again rather than lean on the one in force", () => {
            // Bar lines added to the tune later would otherwise change its pitches.
            expect(exportInKey("C major", [note("F♯4"), note("F♯4")]).trim()).toBe("^F4 ^F4");
        });

        it("writes the accidentals of a chord and of a tuplet against the key too", () => {
            expect(exportInKey("G major", [[["F4", "A4"], 4, 0, null, null, -1, false]])).toContain(
                "[=FA]"
            );
            expect(exportInKey("G major", [[["F4"], 1, 0, [3, 1], 2, -1, false]])).toContain("=F");
        });

        it("states the accidentals in force again after a voice change", () => {
            // Voices carry their own accidentals in ABC readers that keep them apart.
            const body = exportInKey("C major", [note("F♯4"), note("F4"), "voice two", note("F4")]);

            expect(body).toContain("[V:2]=F");
        });
    });

    describe("a key change mid-tune", () => {
        it("writes the new signature and the accidentals it calls for", () => {
            const body = exportInKey("C major", [note("F4"), "key", "G", "major", note("F4")]);

            expect(body).toBe("F4 [K:G]=F4 ");
        });

        it("leaves a key change to the key already in force out", () => {
            expect(
                exportInKey("C major", [note("C4"), "key", "C", "major", note("C4")])
            ).not.toContain("[K:");
        });
    });

    describe("the pitches the tune sounds", () => {
        // C4 is middle C, MIDI 60.
        const C4 = 60;
        const scale = ["C4", "D4", "E4", "F4", "G4", "A4", "B4"].map(note);
        const cMajorScale = [C4, C4 + 2, C4 + 4, C4 + 5, C4 + 7, C4 + 9, C4 + 11];

        it.each([
            ["C major"],
            ["G major"],
            ["D major"],
            ["F major"],
            ["B♭ major"],
            ["F♯ minor"],
            ["E♭ harmonic minor"],
            ["D dorian"],
            ["C major pentatonic"],
            ["A♯ major"]
        ])("sounds C D E F G A B as written in %s", keySignature => {
            expect(soundedPitches(keySignature, scale)).toEqual(cMajorScale);
        });

        it("sounds the accidentals a mode outside ABC calls for", () => {
            // G harmonic minor: G A B♭ C D E♭ F♯.
            const staged = ["G4", "A4", "B♭4", "C5", "D5", "E♭5", "F♯5"].map(note);

            expect(soundedPitches("G harmonic minor", staged)).toEqual([
                67, 69, 70, 72, 74, 75, 78
            ]);
        });

        it("sounds a courtesy natural as a natural", () => {
            expect(soundedPitches("D major", [note("F4♮"), note("C4♮")])).toEqual([65, 60]);
        });

        it("sounds the pitches on either side of a key change", () => {
            const staged = [note("F4"), "key", "G", "major", note("F♯4"), note("F4")];

            expect(soundedPitches("C major", staged)).toEqual([65, 66, 65]);
        });
    });
});

describe("saveAbcOutput - one K: field per turtle", () => {
    const note = pitch => [[pitch], 4, 0, null, null, -1, false];

    const build = staging => ({
        logo: {
            notationOutput: "",
            notationNotes: Object.fromEntries(Object.keys(staging).map(t => [t, ""])),
            notation: { notationStaging: staging }
        },
        turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
    });

    it("starts each turtle's K: field on its own line", () => {
        const result = saveAbcOutput(build({ 0: [note("C4")], 1: [note("D4")] }));

        expect(result.split("\n").filter(line => line.startsWith("K:"))).toHaveLength(2);
        expect(result).not.toMatch(/\S +K:/);
    });

    it("does not leave a blank line after an empty turtle", () => {
        const result = saveAbcOutput(build({ 0: [], 1: [note("D4")] }));

        expect(result.replace(/\n+$/, "")).not.toContain("\n\n");
    });
});

describe("saveAbcOutput - one voice per turtle", () => {
    const note = pitch => [[pitch], 4, 0, null, null, -1, false];

    const build = staging => ({
        logo: {
            notationOutput: "",
            notationNotes: Object.fromEntries(Object.keys(staging).map(t => [t, ""])),
            notation: { notationStaging: staging }
        },
        turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
    });

    it("gives each turtle its own V: field", () => {
        const result = saveAbcOutput(build({ 0: [note("C4")], 1: [note("D4")] }));

        expect(result.split("\n").filter(line => line.startsWith("V:"))).toEqual(["V:t1", "V:t2"]);
    });

    it("writes a staged voice change inside the turtle it belongs to", () => {
        const result = saveAbcOutput(build({ 0: [note("C4")], 1: ["voice one", note("D4")] }));

        // A note block inside a note block stages "voice one". Written as a
        // bare [V:1] it would move these notes onto the first turtle's staff.
        expect(result).toContain("[V:t2v1]");
        expect(result).not.toContain("[V:1]");
        expect(result.split("\n").filter(line => line.startsWith("V:"))).toEqual(["V:t1", "V:t2"]);
    });

    it("returns to the turtle's own voice when the nesting ends", () => {
        const result = saveAbcOutput(
            build({ 0: [note("C4")], 1: ["voice one", note("D4"), "one voice", note("E4")] })
        );

        expect(result).toContain("[V:t2v1]");
        expect(result).toContain("[V:t2]");
    });

    it("skips a turtle that staged fields but no notes", () => {
        const result = saveAbcOutput(build({ 0: ["meter", 3, 4], 1: [note("D4")] }));

        expect(result.split("\n").filter(line => line.startsWith("V:"))).toEqual(["V:t1"]);
    });

    it("starts each V: field on its own line", () => {
        const result = saveAbcOutput(build({ 0: [note("C4")], 1: [note("D4")] }));

        expect(result).not.toMatch(/\S +V:/);
    });
});

describe("saveAbcOutput - forever repeats", () => {
    const note = pitch => [[pitch], 4, 0, null, null, -1, false];

    const notesOf = staged => {
        const logo = {
            notationNotes: { 0: "" },
            notation: { notationStaging: { 0: staged } }
        };
        processABCNotes(logo, "0");
        return logo.notationNotes[0];
    };

    it("wraps the notes after a forever in repeat bars", () => {
        expect(notesOf(["begin repeat", note("G4"), note("E4")])).toBe("|: G4 E4 :|");
    });

    it("doesn't take print text for a repeat", () => {
        const text = ["markdown", "begin repeat"];
        expect(notesOf([note("C4"), ...text, note("G4")]).trim()).toBe('"_begin repeat"C4 G4');
        expect(notesOf(["begin repeat", note("C4"), ...text, note("G4")])).toBe(
            '|: "_begin repeat"C4 G4 :|'
        );
    });

    it("repeats after a custom mode called markup", () => {
        expect(notesOf(["key", "C", "markup", "begin repeat", note("C4")])).toMatch(/\|: C4 :\|$/);
    });

    it("starts the repeat where the forever starts", () => {
        expect(notesOf([note("C4"), "begin repeat", note("G4")])).toBe("C4 |: G4 :|");
    });

    it("repeats only the innermost of nested forevers", () => {
        expect(notesOf(["begin repeat", note("C4"), "begin repeat", note("G4")])).toBe(
            "C4 |: G4 :|"
        );
    });

    it("writes no repeat bars when no notes follow the forever", () => {
        expect(notesOf([note("C4"), "begin repeat"])).toBe("C4 ");
    });

    it("writes no repeat bars without a forever", () => {
        expect(notesOf([note("C4"), note("G4")])).toBe("C4 G4 ");
    });

    it("collapses twenty identical written passes into a repeat", () => {
        const Notation = require("../notation");
        const notation = new Notation({});
        notation._notationStaging = {
            0: ["begin forever", ...Array.from({ length: 20 }, () => note("G4"))]
        };
        notation._notationDrumStaging = {};
        const result = saveAbcOutput({
            logo: {
                notationOutput: "",
                notationNotes: { 0: "" },
                notation
            },
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        });

        expect(result).toContain("|: G4 :|");
    });

    it("writes out twenty passes when they change", () => {
        const Notation = require("../notation");
        const notation = new Notation({});
        notation._notationStaging = {
            0: ["begin forever", ...Array.from({ length: 20 }, (_, i) => note(i % 2 ? "G4" : "E4"))]
        };
        notation._notationDrumStaging = {};
        const result = saveAbcOutput({
            logo: {
                notationOutput: "",
                notationNotes: { 0: "" },
                notation
            },
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        });

        const openRepeat = result.indexOf("|:");
        const closeRepeat = result.indexOf(":|");
        const firstNote = Math.min(result.indexOf("E4"), result.indexOf("G4"));
        const lastNote = Math.max(result.lastIndexOf("E4"), result.lastIndexOf("G4"));

        expect(openRepeat).toBeGreaterThanOrEqual(0);
        expect(openRepeat).toBeLessThan(firstNote);
        expect(closeRepeat).toBeGreaterThan(lastNote);
        expect(result.split("G4").length - 1).toBe(10);
        expect(result.split("E4").length - 1).toBe(10);
    });
});

describe("processABCNotes - bar lines", () => {
    const abcjs = require("abcjs");

    const note = (pitch, noteValue = 4, dotCount = 0) => [
        [pitch],
        noteValue,
        dotCount,
        null,
        null,
        -1,
        false
    ];

    const exportBody = staged => {
        const logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: staged } } };
        processABCNotes(logo, "0");
        return logo.notationNotes["0"];
    };

    // What each measure of the exported body adds up to, in whole notes, as abcjs
    // reads it. A measure has to come to exactly what the meter says it does.
    const measureLengths = body => {
        const [tune] = abcjs.parseOnly(`${getABCHeader()}K:C\n${body}\n`);
        expect((tune.warnings || []).map(w => w.replace(/<[^>]*>/g, ""))).toEqual([]);
        const elements = tune.lines.flatMap(line =>
            (line.staff || []).flatMap(staff => staff.voices.flat())
        );
        const lengths = [];
        let measure = 0;
        for (const element of elements) {
            if (element.el_type === "bar") {
                lengths.push(measure);
                measure = 0;
            } else if (element.el_type === "note") {
                measure += element.duration;
            }
        }
        if (measure > 0) lengths.push(measure);
        return lengths;
    };

    const parseElements = body => {
        const [tune] = abcjs.parseOnly(`${getABCHeader()}K:C\n${body}\n`);
        const warnings = (tune.warnings || []).map(w => w.replace(/<[^>]*>/g, ""));
        expect(warnings).toEqual([]);
        return tune.lines
            .flatMap(line => (line.staff || []).flatMap(staff => staff.voices.flat()))
            .filter(element => element.el_type === "note" || element.el_type === "bar");
    };

    const quarters = count => Array.from({ length: count }, () => note("C4"));

    it("closes a measure of 4/4 after four quarter notes", () => {
        expect(measureLengths(exportBody(["meter", 4, 4, ...quarters(8)]))).toEqual([1, 1]);
    });

    it("uses the meter the header opens in when none is staged", () => {
        expect(measureLengths(exportBody(quarters(8)))).toEqual([1, 1]);
    });

    it.each([
        [3, 4, 6, 0.75],
        [6, 8, 6, 0.75],
        [2, 4, 4, 0.5]
    ])("closes a measure of %i/%i", (beats, beatType, count, want) => {
        expect(measureLengths(exportBody(["meter", beats, beatType, ...quarters(count)]))).toEqual([
            want,
            want
        ]);
    });

    it("counts a dotted note for what it is worth", () => {
        const staged = ["meter", 6, 8, note("C4", 4, 1), note("D4", 4, 1), note("E4", 4, 1)];

        expect(measureLengths(exportBody(staged))).toEqual([0.75, 0.375]);
    });

    it("counts a chord once, not once per pitch", () => {
        const chord = [["C4", "E4", "G4"], 4, 0, null, null, -1, false];
        const staged = ["meter", 4, 4, chord, ...quarters(3), chord, ...quarters(3)];

        expect(measureLengths(exportBody(staged))).toEqual([1, 1]);
    });

    it("counts a rest for what it is worth", () => {
        const staged = ["meter", 4, 4, note("R"), note("C4"), note("R"), note("D4"), note("E4")];

        expect(measureLengths(exportBody(staged))).toEqual([1, 0.25]);
    });

    it("closes the measure a meter change interrupts", () => {
        const staged = ["meter", 4, 4, ...quarters(4), "meter", 3, 4, ...quarters(6)];

        expect(measureLengths(exportBody(staged))).toEqual([1, 0.75, 0.75]);
    });

    it("writes the barline before a decoration already waiting for its note", () => {
        const staged = ["meter", 4, 4, ...quarters(4), "begin crescendo", note("D4")];

        expect(exportBody(staged)).toContain("| !<(!D4");
    });

    // A note that runs over a barline would have to be split in two and tied for the
    // barline to have anywhere to go. Until then it costs that one barline, and the
    // barlines after it still land where they belong.
    it("gives up one barline to a note that runs over it, and no more", () => {
        const staged = [
            "meter",
            4,
            4,
            ...quarters(3),
            note("F4", 2),
            note("G4", 2),
            note("A4"),
            note("B4")
        ];

        expect(measureLengths(exportBody(staged))).toEqual([2, 0.25]);
    });

    it("bars an initial pickup measure and subsequent full measures", () => {
        const staged = [
            "pickup",
            "8",
            note("C4", 8),
            note("D4"),
            note("E4"),
            note("F4"),
            note("G4")
        ];
        const body = exportBody(staged);

        expect(body).toBe("C2 | D4 E4 F4 G4 | ");
        const elements = parseElements(body);
        const bars = elements.filter(e => e.el_type === "bar");
        expect(bars).toHaveLength(2);
    });

    it("bars a pickup staged as a fraction of a whole note", () => {
        const body = exportBody([
            "pickup",
            "1*1/32",
            note("C4", 32),
            note("D4"),
            note("E4"),
            note("F4"),
            note("G4"),
            note("A4")
        ]);

        expect(body).toBe("C1/2 | D4 E4 F4 G4 | A4 ");
    });

    it("bars a pickup that ends partway through a run of triplet notes", () => {
        const triplet = pitch => [[pitch], 1, 0, [3, 4], 8, -1, false];
        const body = exportBody([
            "pickup",
            "1*1/12",
            ...["G4", "C4", "D4", "E4"].map(triplet),
            note("F4"),
            note("G4"),
            note("A4"),
            note("B4")
        ]);

        expect(body).toBe("(3:2:1G2 | (3:2C2D2E2 F4 G4 A4 | B4 ");
    });

    it("counts a chord as one note when it ends a triplet group at a pickup's barline", () => {
        const triplet = (pitch, chord = -1) => [[pitch], 1, 0, [3, 4], 8, chord, false];
        const body = exportBody([
            "pickup",
            "1*1/12",
            triplet("G4", 1),
            triplet("B4", 1),
            triplet("C4"),
            triplet("D4", 2),
            triplet("F4", 2),
            triplet("E4"),
            note("F4"),
            note("G4"),
            note("A4"),
            note("B4")
        ]);

        expect(body).toBe("(3:2:1[GB]2 | (3:2C2[DF]2E2 F4 G4 A4 | B4 ");
    });

    it("bars a pickup that float error leaves a hair longer than its notes", () => {
        // Five triplet eighths add up to just under 5/12.
        const tripletEighth = [["G4"], 1, 0, [3, 4], 8, -1, false];
        const body = exportBody([
            "pickup",
            "1*5/12",
            ...Array.from({ length: 5 }, () => [...tripletEighth]),
            note("C4"),
            note("D4"),
            note("E4"),
            note("F4"),
            note("G4")
        ]);

        expect(body).toBe("(3:2G2G2G2 (3:2:2G2G2 | C4 D4 E4 F4 | G4 ");
    });

    it("attaches a tie to the preceding note before the bar line", () => {
        const staged = [
            note("C4"),
            note("D4"),
            note("E4"),
            note("F4"),
            "tie",
            note("F4"),
            note("G4"),
            note("A4"),
            note("B4")
        ];
        const body = exportBody(staged);

        expect(body).toBe("C4 D4 E4 F4- | F4 G4 A4 B4 | ");
        const elements = parseElements(body);
        const bars = elements.filter(e => e.el_type === "bar");
        expect(bars).toHaveLength(2);
    });

    it("attaches a slur ending to the preceding note before the bar line", () => {
        const staged = [
            "begin slur",
            note("C4"),
            note("D4"),
            note("E4"),
            note("F4"),
            "end slur",
            note("G4"),
            note("A4"),
            note("B4"),
            note("C5")
        ];
        const body = exportBody(staged);

        expect(body).toBe("(C4 D4 E4 F4) | G4 A4 B4 c4 | ");
        const elements = parseElements(body);
        const bars = elements.filter(e => e.el_type === "bar");
        expect(bars).toHaveLength(2);
    });

    it("avoids redundant double bar lines when a repeat starts at a measure boundary", () => {
        const staged = [
            note("C4"),
            note("D4"),
            note("E4"),
            note("F4"),
            "begin repeat",
            note("G4"),
            note("A4"),
            note("B4"),
            note("C5")
        ];
        const body = exportBody(staged);

        expect(body).toBe("C4 D4 E4 F4 |: G4 A4 B4 c4 :|");
        const elements = parseElements(body);
        const bars = elements.filter(e => e.el_type === "bar");
        expect(bars.map(b => b.type)).toEqual(["bar_left_repeat", "bar_right_repeat"]);
    });

    it("aligns subsequent full measures when preceded by a quarter-note pickup", () => {
        const staged = [
            "pickup",
            "4",
            note("C4", 4),
            ...Array.from({ length: 8 }, () => note("D4", 8))
        ];
        const body = exportBody(staged);

        expect(body.replace(/\n/g, "")).toBe("C4 | D2 D2 D2 D2 D2 D2 D2 D2 | ");
        const elements = parseElements(body);
        const bars = elements.filter(e => e.el_type === "bar");
        expect(bars).toHaveLength(2);
    });

    it("keeps the barline after a pickup when its key comes before the meter", () => {
        const Notation = require("../notation");
        const { convertFactor, durationToNoteValue } = require("../utils/musicutils-rhythm");
        Object.assign(global, {
            convertFactor,
            durationToNoteValue,
            last: list => list[list.length - 1],
            toFixed2: number => parseFloat(number.toFixed(2))
        });
        const singer = { staccato: [], instrumentNames: [], voices: [] };
        const notation = new Notation({
            turtles: { ithTurtle: () => ({ singer }) },
            logo: { updateNotation: jest.fn() }
        });
        notation._notationStaging[0] = [];
        notation._notationDrumStaging[0] = [];
        notation._markup[0] = [];

        notation.notationPickup(0, 1 / 4);
        notation.notationKey(0, "G", "major");
        notation.notationMeter(0, 3, 4);
        for (const pitch of ["G4", "C4", "D4", "E4", "F4", "G4", "A4"]) {
            notation.doUpdateNotation([pitch], 4, 0, false, []);
        }

        const body = exportBody(notation.notationStaging[0]);
        const measures = body.split("|").map(measure => measure.match(/[A-G]4/g));
        expect(measures.slice(0, 3)).toEqual([["G4"], ["C4", "D4", "E4"], ["F4", "G4", "A4"]]);
    });

    it("tracks measure timing independently per active voice", () => {
        const staged = [
            note("C4"),
            note("D4"),
            "voice two",
            note("E4"),
            note("F4"),
            note("G4"),
            note("A4"),
            "one voice",
            note("E4"),
            note("F4")
        ];
        const body = exportBody(staged);

        expect(body).toContain("[V:2]E4 F4 G4 A4 |");
        expect(body).toContain("[V:1]E4 F4 |");
        const elements = parseElements(body);
        const bars = elements.filter(e => e.el_type === "bar");
        expect(bars).toHaveLength(2);
    });

    it("handles notes that exceed measure duration and formats staccato on chords", () => {
        const chordNote = (pitch, staccato) => [[pitch], 4, 0, null, null, 1, staccato];
        const staged = [
            "meter",
            2,
            4,
            chordNote("C4", true),
            chordNote("E4", false),
            note("D4", 4),
            note("G4", 1)
        ];
        const body = exportBody(staged);
        expect(body).toContain(".[C E]4");
        expect(body).toContain("G16 |");
    });

    it("writes no tie between rests, or from a note to a rest", () => {
        const body = exportBody([
            note("R"),
            "tie",
            note("R"),
            note("C4"),
            "tie",
            note("R"),
            note("E4")
        ]);
        expect(body).not.toContain("-");
        expect(exportBody([note("C4"), "tie", note("C4")])).toContain("C4-");

        const empty = [[], 4, 0, null, null, -1, false];
        const bodyWithEmptyRests = exportBody([empty, "tie", note("C4"), "tie", empty, note("E4")]);
        expect(bodyWithEmptyRests).toContain("z4 C4 z4 E4");
        expect(bodyWithEmptyRests).not.toContain("-");
    });

    it("handles isolated ties and slurs gracefully", () => {
        const bodyTie = exportBody(["tie", note("C4")]);
        expect(bodyTie).toContain("-C4 ");

        const bodySlur = exportBody(["end slur", note("C4")]);
        expect(bodySlur).toContain(")C4 ");
    });

    it("carries pickup duration into newly selected voices to align first measure barlines", () => {
        const staged = [
            "pickup",
            "4",
            note("C4", 4),
            "voice two",
            note("E4", 4),
            "one voice",
            note("D4", 4),
            note("E4", 4),
            note("F4", 4),
            note("G4", 4)
        ];
        const body = exportBody(staged);
        expect(body).toContain("C4 |");
        expect(body).toContain("[V:2]E4 |");
    });

    it("places begin repeat barline ahead of pending crescendo prefix", () => {
        const staged = ["begin crescendo", "begin repeat", note("C4"), note("D4")];
        const body = exportBody(staged);
        expect(body).toContain("|: !<(!C4 D4");
    });

    it("propagates meter change to all affected voice states and emits M: field on voice restore", () => {
        const staged = [
            note("C4"),
            "voice two",
            note("D4"),
            "one voice",
            "meter",
            3,
            4,
            note("E4", 4),
            note("F4", 4),
            note("G4", 4),
            "voice two",
            note("A4", 4),
            note("B4", 4),
            note("c5", 4)
        ];
        const body = exportBody(staged);
        expect(body).toContain("E4 F4 G4 |");
        expect(body).toContain("[V:2]\nM:3/4\nA4 B4 c4 |");
    });

    it("avoids duplicate bar lines when a voice switches away at a measure boundary and returns", () => {
        const staged = [
            note("C4", 4),
            note("D4", 4),
            note("E4", 4),
            note("F4", 4),
            "voice two",
            note("G4", 4),
            note("A4", 4),
            note("B4", 4),
            note("c5", 4),
            "one voice",
            note("d5", 4),
            note("e5", 4),
            note("f5", 4),
            note("g5", 4)
        ];
        const body = exportBody(staged);
        expect(body).not.toContain("| [V:1]| ");
        expect(body).not.toContain("[V:1]| ");
        expect(body).toContain("C4 D4 E4 F4 | ");
        expect(body).toContain("[V:2]G4 A4 B4 c4 | ");
        expect(body).toMatch(/\[V:1\]\s*d4 e4 f4 g4 \| /);
    });

    it("declares the meter field for voices created after a meter change", () => {
        const staged = [
            note("C4", 4),
            note("D4", 4),
            note("E4", 4),
            note("F4", 4),
            "meter",
            3,
            4,
            note("G4", 4),
            note("A4", 4),
            note("B4", 4),
            "voice two",
            note("C5", 4),
            note("D5", 4),
            note("E5", 4)
        ];
        const body = exportBody(staged);
        expect(body).toContain("[V:2]\nM:3/4\nc4 d4 e4 |");
    });
});

describe("processABCNotes - fractional tuplets", () => {
    const abcjs = require("abcjs");

    const exportParsed = staged => {
        const logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: staged } } };
        processABCNotes(logo, "0");
        const body = logo.notationNotes["0"];
        const [tune] = abcjs.parseOnly(`${getABCHeader()}K:C\n${body}\n`);
        expect((tune.warnings || []).map(w => w.replace(/<[^>]*>/g, ""))).toEqual([]);
        return body;
    };

    it("writes the rows examples/test-suite.html stages as plain notes", () => {
        const body = exportParsed([
            [["G4"], 4, 0, null, 0, -1, false, null],
            [["G4"], 1, 0, [4.012036108324975, 0.5], 2, -1, false, null],
            [["A4"], 1, 0, [3.988035892323031, 0.5], 1, -1, false, null]
        ]);
        expect(body).not.toContain("(");
        expect(body).toContain("G8");
        expect(body).toContain("A8");
    });

    it("writes a rest for a pitchless fractional tuplet", () => {
        expect(exportParsed([[[], 1, 0, [4.012036108324975, 0.5], 2, -1, false, null]])).toContain(
            "z8"
        );
    });

    it("writes what is left of a note at a bar line as a plain note", () => {
        expect(exportParsed([[["A4"], 1, 0, [27, 1], 16, -1, false, null]])).not.toContain("(");
    });

    it("writes a note of two whole notes as a breve", () => {
        expect(exportParsed([[["G4"], 1, 0, [1, 0.5], 1, -1, false, null]])).toContain("G32");
    });

    it("leaves a whole tuplet alone", () => {
        const triplet = [["G4"], 1, 0, [3, 0.5], 1, -1, false, null];
        expect(exportParsed([triplet, triplet, triplet])).toContain("(3:2");
    });

    // abcjs cannot represent notes this short, so these check the written lengths only.
    const exportRaw = staged => {
        const logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: staged } } };
        processABCNotes(logo, "0");
        return logo.notationNotes["0"];
    };

    it("writes a 256th note at its true length, keeping the tuplet", () => {
        const note256 = [["G4"], 1, 0, [2, 128], 128, -1, false, null];
        expect(exportRaw([note256, note256])).toContain("(2:2G1/16G1/16");
    });

    it("writes triplet 256th notes at their true length, keeping the tuplet", () => {
        const triplet256 = [["G4"], 1, 0, [3, 128], 128, -1, false, null];
        const body = exportRaw([triplet256, triplet256, triplet256]);
        expect(body).toContain("(3:2G1/16G1/16G1/16");
    });

    it("keeps the barline aligned after notes shorter than a 128th", () => {
        const remainder = [2, 4, 8, 16, 32, 64, 128].map(val => [
            ["C4"],
            val,
            0,
            null,
            null,
            -1,
            false
        ]);
        const note256 = [["G4"], 1, 0, [2, 128], 128, -1, false, null];
        const body256 = exportRaw([note256, note256, ...remainder]);
        expect(body256).toContain("(2:2G1/16G1/16");
        expect(body256).toMatch(/\| $/);
        const triplet256 = [["G4"], 1, 0, [3, 128], 128, -1, false, null];
        const bodyTriplet = exportRaw([triplet256, triplet256, triplet256, ...remainder]);
        expect(bodyTriplet).toContain("(3:2G1/16G1/16G1/16 ");
        expect(bodyTriplet).toMatch(/\| $/);
    });

    it("leaves triplet 128th notes as a tuplet", () => {
        const triplet128 = [["G4"], 1, 0, [3, 64], 128, -1, false, null];
        expect(exportRaw([triplet128, triplet128, triplet128])).toContain("(3:2");
    });

    it("writes a short note in an unwritable tuplet at its true length", () => {
        const note = [["G4"], 1, 0, [11, 16], 128, -1, false, null];
        const body = exportRaw([note]);
        expect(body).not.toContain("(");
        expect(body).toContain("G1/11");
    });

    it("leaves ordinary tuplet notes alone", () => {
        const quint = [["G4"], 5, 0, [5, 4], 8, 1, false, null];
        expect(exportRaw([quint])).toContain("(5:4:1[G]2 ");
    });

    it("does not crash on a tuplet with a non-finite length", () => {
        const note = [["G4"], 1, 0, [3, Infinity], 128, -1, false, null];
        expect(() => exportRaw([note, note, note])).not.toThrow();
    });
});

describe("processABCNotes - tuplets with chords and inline markers", () => {
    const abcjs = require("abcjs");

    const makeNote = (
        pitches,
        duration = 4,
        tuplet = null,
        roundDown = null,
        chordId = -1,
        staccato = false,
        dotCount = 0
    ) => {
        const entry = [];
        entry[NOTATIONNOTE] = pitches;
        entry[NOTATIONDURATION] = duration;
        entry[NOTATIONDOTCOUNT] = dotCount;
        entry[NOTATIONTUPLETVALUE] = tuplet;
        entry[NOTATIONROUNDDOWN] = roundDown;
        entry[NOTATIONINSIDECHORD] = chordId;
        entry[NOTATIONSTACCATO] = staccato;
        return entry;
    };

    const tri = (pitches, chordId = -1, staccato = false, dotCount = 0) =>
        makeNote(pitches, 6, [3, 2], 8, chordId, staccato, dotCount);
    const quarter = (pitches, chordId = -1, staccato = false) =>
        makeNote(pitches, 4, null, null, chordId, staccato);
    const quint = (pitches, chordId = -1) => makeNote(pitches, 5, [5, 4], 8, chordId, false);

    const exportBody = staged => {
        const logo = { notationNotes: { 0: "" }, notation: { notationStaging: { 0: staged } } };
        processABCNotes(logo, "0");
        return logo.notationNotes["0"];
    };

    const parseNotes = body => {
        const [tune] = abcjs.parseOnly(`${getABCHeader()}K:C\n${body}\n`);
        expect((tune.warnings || []).map(w => w.replace(/<[^>]*>/g, ""))).toEqual([]);
        return tune.lines.flatMap(line => (line.staff || []).flatMap(staff => staff.voices.flat()));
    };

    it("exports sequential chords inside a complete triplet without splitting it", () => {
        const body = exportBody([tri(["C4"], 1), tri(["E4"], 1), tri(["D4"], 0), tri(["F4"], 0)]);
        expect(body).toBe("(3:2[CE]2D2F2 ");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);
        expect(notes[0].pitches.map(p => p.name)).toEqual(["C", "E"]);
    });

    it("preserves inline tie markers inside a complete triplet", () => {
        const body = exportBody([tri(["C4"], 0), "tie", tri(["C4"], 0), tri(["D4"], 0)]);
        expect(body).toBe("(3:2C2-C2D2 ");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);
        expect(notes[0].pitches[0].startTie).toBeDefined();
    });

    it("counts logical notes rather than chord slots for incomplete tuplets", () => {
        const body = exportBody([
            tri(["C4"], 1),
            tri(["E4"], 1),
            tri(["D4"], 0),
            quarter(["G4"], 0)
        ]);
        expect(body).toBe("(3:2:2[CE]2D2 G4 ");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);
    });

    it("resets prefixStart across dynamics inside tuplets before meter and tempo fields", () => {
        const meterBody = exportBody([
            tri(["C4"]),
            "begin crescendo",
            tri(["D4"]),
            tri(["E4"]),
            "end crescendo",
            "meter",
            3,
            4,
            quarter(["F4"])
        ]);
        expect(meterBody).toBe("(3:2C2!<(!D2E2 | \nM:3/4\n!<)!F4 ");
        expect(parseNotes(meterBody).some(e => e.el_type === "bar")).toBe(true);

        const tempoBody = exportBody([
            tri(["C4"]),
            "begin decrescendo",
            tri(["D4"]),
            tri(["E4"]),
            "tempo",
            120,
            "4",
            quarter(["F4"])
        ]);
        expect(tempoBody).toBe("(3:2C2!>(!D2E2 [Q:1/4=120]F4 ");
        parseNotes(tempoBody);
    });

    it("flushes swing pending annotations inside complete and incomplete tuplets", () => {
        const completeBody = exportBody([
            tri(["C4"]),
            "swing",
            tri(["D4"]),
            tri(["E4"]),
            quarter(["G4"])
        ]);
        expect(completeBody).toBe('(3:2C2"^swing"D2E2 G4 ');
        const completeNotes = parseNotes(completeBody).filter(e => e.el_type === "note");
        expect(completeNotes.map(n => (n.chord || []).map(c => c.name))).toEqual([
            [],
            ["swing"],
            [],
            []
        ]);

        const incompleteBody = exportBody([tri(["C4"]), "swing", tri(["D4"])]);
        expect(incompleteBody).toBe('(3:2:2C2"^swing"D2 ');
        const incompleteNotes = parseNotes(incompleteBody).filter(e => e.el_type === "note");
        expect(incompleteNotes.map(n => (n.chord || []).map(c => c.name))).toEqual([[], ["swing"]]);
    });

    it("attaches mid-tuplet markup to its preceding note while attaching trailing markup to the last tuplet note", () => {
        const body = exportBody([
            tri(["C4"]),
            tri(["D4"]),
            "markup",
            "mid",
            tri(["E4"]),
            "markdown",
            "low",
            quarter(["F4"])
        ]);
        expect(body).toBe('(3:2C2"^mid"D2"_low"E2 F4 ');
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes.map(n => (n.chord || []).map(c => `${c.position}:${c.name}`))).toEqual([
            [],
            ["above:mid"],
            ["below:low"],
            []
        ]);

        const chordBody = exportBody([
            tri(["C4"]),
            tri(["D4"], 1),
            tri(["F4"], 1),
            "markup",
            "onChord",
            tri(["E4"])
        ]);
        expect(chordBody).toBe('(3:2C2"^onChord"[DF]2E2 ');
        const chordNotes = parseNotes(chordBody).filter(e => e.el_type === "note");
        expect(chordNotes.map(n => (n.chord || []).map(c => c.name))).toEqual([
            [],
            ["onChord"],
            []
        ]);
    });

    it("stops chord lookahead at tuplet boundaries even when chord IDs match", () => {
        const tupletToPlain = exportBody([tri(["C4"], 1), tri(["E4"], 1), quarter(["G4"], 1)]);
        expect(tupletToPlain).toBe("(3:2:1[CE]2 [G]4 ");
        expect(parseNotes(tupletToPlain).filter(e => e.el_type === "note")).toHaveLength(2);

        const plainToTuplet = exportBody([quarter(["G4"], 1), tri(["C4"], 1), tri(["E4"], 1)]);
        expect(plainToTuplet).toBe("[G]4 (3:2:1[CE]2 ");
        expect(parseNotes(plainToTuplet).filter(e => e.el_type === "note")).toHaveLength(2);

        const crossTuplet = exportBody([tri(["C4"], 1), tri(["E4"], 1), quint(["G4"], 1)]);
        expect(crossTuplet).toBe("(3:2:1[CE]2 (5:4:1[G]2 ");
        expect(parseNotes(crossTuplet).filter(e => e.el_type === "note")).toHaveLength(2);
    });

    it("preserves staccato, slurs, ties, and barline alignment for tuplet chords", () => {
        const articulatedBody = exportBody([
            tri(["C4"], 1, true),
            tri(["E4"], 1, true),
            "begin slur",
            tri(["D4"], 2),
            tri(["F4"], 2),
            "end slur",
            "tie",
            tri(["D4"], 3),
            tri(["F4"], 3)
        ]);
        expect(articulatedBody).toBe("(3:2.[CE]2([DF]2)-[DF]2 ");
        const notes = parseNotes(articulatedBody).filter(e => e.el_type === "note");
        expect(notes[0].decoration).toContain("staccato");
        expect(notes[1].startSlur).toBeDefined();
        expect(notes[1].endSlur).toBeDefined();
        expect(notes[1].pitches.every(p => p.startTie)).toBe(true);

        const barBody = exportBody([
            tri(["C4"], 1),
            tri(["E4"], 1),
            tri(["D4"]),
            tri(["F4"]),
            tri(["C4"], 2),
            tri(["E4"], 2),
            tri(["D4"]),
            tri(["F4"]),
            tri(["C4"], 3),
            tri(["E4"], 3),
            tri(["D4"]),
            tri(["F4"]),
            tri(["C4"], 4),
            tri(["E4"], 4),
            tri(["D4"]),
            tri(["F4"]),
            quarter(["G4"])
        ]);
        expect(barBody).toBe("(3:2[CE]2D2F2 (3:2[CE]2D2F2 (3:2[CE]2D2F2 (3:2[CE]2D2F2 | G4 ");
        expect(parseNotes(barBody).some(e => e.el_type === "bar")).toBe(true);
    });

    it("exports mixed array and bare-string chord components inside a complete triplet", () => {
        const chordSecond = "E4";
        const staged = [tri(["C4"], 1), tri(chordSecond, 1), tri(["D4"], 0), tri(["F4"], 0)];
        const body = exportBody(staged);
        expect(body).toBe("(3:2[CE]2D2F2 ");
        expect(staged[1][NOTATIONNOTE]).toBe("E4");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);
        expect(notes[0].pitches.map(p => p.name)).toEqual(["C", "E"]);
    });

    it("exports sequential bare-string chord components inside a complete triplet", () => {
        const body = exportBody([tri("C4", 1), tri("E4", 1), tri("D4", -1), tri("F4", -1)]);
        expect(body).toBe("(3:2[CE]2D2F2 ");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);
        expect(notes[0].pitches.map(p => p.name)).toEqual(["C", "E"]);
    });

    it("exports bare-string pitches inside an incomplete triplet and handles null chord continuations", () => {
        const body = exportBody([tri("C4"), tri("D4"), quarter("G4")]);
        expect(body).toBe("(3:2:2C2D2 G4 ");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);

        const nullishBody = exportBody([
            tri(["C4"], 1),
            tri(null, 1),
            tri(["D4"]),
            quarter(["G4"])
        ]);
        expect(nullishBody).toBe("(3:2:2[C]2D2 G4 ");
        expect(parseNotes(nullishBody).filter(e => e.el_type === "note")).toHaveLength(3);

        const midChordNullBody = exportBody([
            tri(["C4"], 1),
            tri(null, 1),
            tri(["E4"], 1),
            tri(["D4"]),
            tri(["F4"])
        ]);
        expect(midChordNullBody).toBe("(3:2[CE]2D2F2 ");
        expect(parseNotes(midChordNullBody).filter(e => e.el_type === "note")).toHaveLength(3);
    });

    it("emits timed rests for standalone null pitches inside complete and incomplete tuplets", () => {
        const midNullBody = exportBody([tri(["C4"]), tri(null), tri(["D4"])]);
        expect(midNullBody).toBe("(3:2C2z2D2 ");
        const midNotes = parseNotes(midNullBody).filter(e => e.el_type === "note");
        expect(midNotes).toHaveLength(3);
        expect(midNotes[1].rest).toBeDefined();

        const leadNullBody = exportBody([tri(null), tri(["C4"]), tri(["D4"])]);
        expect(leadNullBody).toBe("(3:2z2C2D2 ");
        const leadNotes = parseNotes(leadNullBody).filter(e => e.el_type === "note");
        expect(leadNotes).toHaveLength(3);
        expect(leadNotes[0].rest).toBeDefined();

        const incompleteNullBody = exportBody([tri(["C4"]), tri(null), quarter(["G4"])]);
        expect(incompleteNullBody).toBe("(3:2:2C2z2 G4 ");
        const incompleteNotes = parseNotes(incompleteNullBody).filter(e => e.el_type === "note");
        expect(incompleteNotes).toHaveLength(3);
        expect(incompleteNotes[1].rest).toBeDefined();

        const barNullBody = exportBody([
            tri(["C4"]),
            tri(null),
            tri(["D4"]),
            tri(["C4"]),
            tri(["D4"]),
            tri(["E4"]),
            tri(["C4"]),
            tri(["D4"]),
            tri(["E4"]),
            tri(["C4"]),
            tri(["D4"]),
            tri(["E4"]),
            quarter(["G4"])
        ]);
        expect(barNullBody).toBe("(3:2C2z2D2 (3:2C2D2E2 (3:2C2D2E2 (3:2C2D2E2 | G4 ");
        expect(parseNotes(barNullBody).some(e => e.el_type === "bar")).toBe(true);
    });

    it("exports dotted sequential chord components inside a tuplet with accurate duration", () => {
        const body = exportBody([
            tri(["C4"], 1, false, 1),
            tri(["E4"], 1, false, 1),
            tri(["D4"], 0, false, 1),
            tri(["F4"], 0, false, 1),
            tri(["C4"], 2, false, 1),
            tri(["E4"], 2, false, 1),
            tri(["D4"], 0, false, 1),
            tri(["F4"], 0, false, 1),
            quarter(["G4"]),
            quarter(["A4"])
        ]);
        expect(body).toBe("(3:2[CE]3D3F3 (3:2[CE]3D3F3 G4 | A4 ");
        const elems = parseNotes(body);
        expect(elems.some(e => e.el_type === "bar")).toBe(true);
        expect(elems.filter(e => e.el_type === "note")).toHaveLength(8);
    });

    it("exports rests staged as empty arrays, bare R strings, or empty strings inside a tuplet", () => {
        const body = exportBody([tri([]), tri("R"), tri("")]);
        expect(body).toBe("(3:2z2z2z2 ");
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes).toHaveLength(3);
        expect(notes.every(n => n.rest)).toBe(true);
    });

    it("resets prefixStart across dynamics inside tuplets before key and voice changes", () => {
        const keyBody = exportBody([
            tri(["C4"]),
            "begin crescendo",
            tri(["D4"]),
            tri(["E4"]),
            "key",
            "G",
            "major",
            quarter(["F4"])
        ]);
        expect(keyBody).toBe("(3:2C2!<(!D2E2 [K:G]=F4 ");
        const keyNotes = parseNotes(keyBody).filter(e => e.el_type === "note");
        expect(keyNotes[3].pitches[0].accidental).toBe("natural");

        const voiceBody = exportBody([
            tri(["C4"]),
            "begin decrescendo",
            tri(["D4"]),
            tri(["E4"]),
            "voice two",
            quarter(["G4"])
        ]);
        expect(voiceBody).toBe("(3:2C2!>(!D2E2 [V:2]G4 ");
        const voiceNotes = parseNotes(voiceBody).filter(e => e.el_type === "note");
        expect(voiceNotes).toHaveLength(4);
    });

    it("closes tuplet chords cleanly when interrupted by non-inline markers", () => {
        const breakBody = exportBody([tri(["C4"], 1), "break", tri(["E4"], 1)]);
        expect(breakBody).toBe("(3:2:1[C]2 \n(3:2:1[E]2 ");
        expect(parseNotes(breakBody).filter(e => e.el_type === "note")).toHaveLength(2);

        const meterBody = exportBody([tri(["C4"], 1), "meter", 3, 4, tri(["E4"], 1)]);
        expect(meterBody).toBe("(3:2:1[C]2 | \nM:3/4\n(3:2:1[E]2 ");
        const elems = parseNotes(meterBody);
        expect(elems.some(e => e.el_type === "bar")).toBe(true);
        expect(elems.filter(e => e.el_type === "note")).toHaveLength(2);
    });

    it("keeps first-note markup and trailing tuplet markup valid when both are present", () => {
        const body = exportBody([
            tri(["C4"]),
            "markup",
            "m0",
            tri(["D4"]),
            tri(["E4"]),
            "markup",
            "trail"
        ]);
        expect(body).toBe('"^m0"(3:2C2D2"^trail"E2 ');
        const notes = parseNotes(body).filter(e => e.el_type === "note");
        expect(notes[0].chord.map(c => c.name)).toEqual(["m0"]);
        expect(notes[2].chord.map(c => c.name)).toEqual(["trail"]);
    });

    it("handles nullish round-down durations and non-pitch entries inside tuplets without throwing", () => {
        const missingDurationBody = exportBody([
            tri(["C4"]),
            makeNote(["D4"], 6, [3, 2], null),
            tri(["E4"])
        ]);
        expect(missingDurationBody).toBe("(3:2C2DE2 ");
        expect(parseNotes(missingDurationBody).filter(e => e.el_type === "note")).toHaveLength(3);

        const nonPitchBody = exportBody([
            tri(["C4"]),
            makeNote(42, 6, [3, 2], 8),
            tri(["E4"]),
            quarter(["G4"])
        ]);
        expect(nonPitchBody).toBe("(3:2C2z2E2 G4 ");
        const nonPitchNotes = parseNotes(nonPitchBody).filter(e => e.el_type === "note");
        expect(nonPitchNotes).toHaveLength(4);
        expect(nonPitchNotes[3].startTriplet).toBeUndefined();
        expect(nonPitchNotes[3].endTriplet).toBeUndefined();
    });
});

describe("saveAbcOutput - nested note timing (#11926)", () => {
    const note = (pitch, duration = 4) => [[pitch], duration, 0, null, null, -1, false];

    const build = staging => ({
        logo: {
            notationOutput: "",
            notationNotes: Object.fromEntries(Object.keys(staging).map(t => [t, ""])),
            notation: { notationStaging: staging }
        },
        turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
    });

    const abcjs = require("abcjs");
    const expectCleanParse = abc => {
        const [tune] = abcjs.parseOnly(abc);
        expect((tune.warnings || []).map(w => w.replace(/<[^>]*>/g, ""))).toEqual([]);
        return tune;
    };
    const audioTracks = abc => {
        const tune = expectCleanParse(abc);
        return tune
            .setUpAudio()
            .tracks.map(track =>
                track
                    .filter(ev => ev.cmd === "note")
                    .map(ev => ({ pitch: ev.pitch, start: ev.start }))
            );
    };

    it("keeps the outer note in the main voice and aligns the inner note with an invisible rest", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4"),
                    "voice two",
                    note("E4"),
                    "voice one",
                    note("G4"),
                    "one voice",
                    note("D4")
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC4 G4 D4 \nV:t1v2\nK:C\nx4 E4 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 67, start: 0.25 },
                { pitch: 62, start: 0.5 }
            ],
            [{ pitch: 64, start: 0.25 }]
        ]);
    });

    it("aligns a second nested passage from the end of the previous inner voice note", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4"),
                    "voice two",
                    note("E4"),
                    "voice one",
                    note("G4"),
                    "one voice",
                    note("D4"),
                    note("A4"),
                    "voice two",
                    note("F4"),
                    "voice one",
                    note("B4"),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC4 G4 D4 A4 | B4 \nV:t1v2\nK:C\nx4 E4 x8 | F4 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 67, start: 0.25 },
                { pitch: 62, start: 0.5 },
                { pitch: 69, start: 0.75 },
                { pitch: 71, start: 1 }
            ],
            [
                { pitch: 64, start: 0.25 },
                { pitch: 65, start: 1 }
            ]
        ]);
    });

    it("aligns multiple inner voices in triple-nested notes", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4"),
                    "voice three",
                    note("E4"),
                    "voice two",
                    note("G4"),
                    "voice one",
                    note("c5"),
                    "one voice",
                    note("D4")
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC4 c4 D4 \nV:t1v3\nK:C\nx4 E4 \nV:t1v2\nK:C\nx4 G4 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 72, start: 0.25 },
                { pitch: 62, start: 0.5 }
            ],
            [{ pitch: 64, start: 0.25 }],
            [{ pitch: 67, start: 0.25 }]
        ]);
    });

    it("parses cleanly when a nested note is followed by a key change", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("E4"),
                    "voice one",
                    note("G4"),
                    "one voice",
                    "key",
                    "G",
                    "major",
                    note("F♯4")
                ]
            })
        );

        expectCleanParse(abc);
        expect(abc).toContain("V:t1\nK:C\nG4 [K:G]F4 \nV:t1v2\nK:C\nE4 ");
    });

    it("keeps consecutive inner notes at the same depth in one voice without redundant tags", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4", 4),
                    "voice two",
                    note("D4", 8),
                    "voice two",
                    note("E4", 8),
                    "voice one",
                    note("G4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC4 G4 \nV:t1v2\nK:C\nx4 D2 E2 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 67, start: 0.25 }
            ],
            [
                { pitch: 62, start: 0.25 },
                { pitch: 64, start: 0.375 }
            ]
        ]);
    });

    it("formats triplet and very short alignment rests as exact rationals", () => {
        const triNote = pitch => [[pitch], 6, 0, [3, 2], 8, -1, false];
        const tripletAbc = saveAbcOutput(
            build({
                0: [
                    triNote("C4"),
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("G4", 4),
                    "one voice"
                ]
            })
        );

        expect(tripletAbc).toContain("V:t1v2\nK:C\nx4/3 E4 ");
        expect(tripletAbc).not.toContain("1333/1000");

        const shortNote = [["C4"], 65536, 0, null, null, -1, false];
        const shortAbc = saveAbcOutput(
            build({
                0: [shortNote, "voice two", note("E4", 4), "voice one", note("G4", 4), "one voice"]
            })
        );

        expect(shortAbc).toContain("V:t1v2\nK:C\nx1/4096 E4 ");
        expect(shortAbc).not.toContain("x0 ");
    });

    it("keeps tempo and key markers at their original position inside nested passages", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("D4", 8),
                    "tempo",
                    60,
                    "4",
                    note("E4", 8),
                    "voice one",
                    note("G4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nG4 \nV:t1v2\nK:C\nD2 [Q:1/4=60]E2 ");
        expectCleanParse(abc);
    });

    it("splits alignment rests at meter changes to preserve barline positions", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4", 4),
                    note("D4", 4),
                    "meter",
                    3,
                    4,
                    note("E4", 4),
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("G4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\nx8 | [M:3/4]x4 F4 ");
        expect(abc).toContain("V:t1\nK:C\nC4 D4 | [M:3/4]E4 G4 ");
        expectCleanParse(abc);
    });

    it("preserves begin repeat bars inside nested passages without hoisting them", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("D4", 8),
                    "begin repeat",
                    note("E4", 8),
                    "voice one",
                    note("G4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nG4 \nV:t1v2\nK:C\nD2 |: E2 :|");
        expectCleanParse(abc);
    });

    it("emits a reused side voice's meter change at its actual position instead of before alignment rests", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("C4", 4),
                    "one voice",
                    note("D4", 4),
                    "meter",
                    3,
                    4,
                    note("A4", 4),
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("B4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\nE4 x4 | [M:3/4]x4 F4 ");
        expect(abc).not.toContain("V:t1v2\nK:C\n[M:3/4]");
        expectCleanParse(abc);
    });

    it("emits a reused side voice's meter change exactly once when it falls on the voice's previous end", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("C4", 4),
                    "one voice",
                    "meter",
                    3,
                    4,
                    note("A4", 4),
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("B4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\nE4 | [M:3/4]x4 F4 ");
        expect((abc.match(/M:3\/4/g) || []).length).toBe(2);
        expectCleanParse(abc);
    });

    it("allocates another side voice when the existing side voice extends past the next nested passage", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4", 4),
                    "voice two",
                    note("E4", 2),
                    "voice one",
                    note("G4", 4),
                    "one voice",
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("A4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC4 G4 A4 \nV:t1v2\nK:C\nx4 E8 \nV:t1v3\nK:C\nx8 F4 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 67, start: 0.25 },
                { pitch: 69, start: 0.5 }
            ],
            [{ pitch: 64, start: 0.25 }],
            [{ pitch: 65, start: 0.5 }]
        ]);
    });

    it("skips voice numbers reserved by other depths in the same passage when resolving an overlap", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4", 4),
                    "voice two",
                    note("E4", 2),
                    "voice one",
                    note("G4", 4),
                    "one voice",
                    "voice three",
                    note("D4", 4),
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("A4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC4 G4 A4 ");
        expect(abc).toContain("V:t1v2\nK:C\nx4 E8 ");
        expect(abc).toContain("V:t1v3\nK:C\nx8 D4 ");
        expect(abc).toContain("V:t1v4\nK:C\nx8 F4 ");
        expectCleanParse(abc);
    });

    it("clears pickup when replaying a meter change for a reused side voice", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "pickup",
                    "4",
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("C4", 4),
                    "one voice",
                    note("D4", 4),
                    "meter",
                    3,
                    4,
                    note("A4", 4),
                    "voice two",
                    note("F4", 4),
                    note("G4", 4),
                    note("A4", 4),
                    "voice one",
                    note("B4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\nE4 | x4 | [M:3/4]x4 F4 G4 | A4 ");
        expectCleanParse(abc);
    });

    it("preserves a pickup that follows the replayed initial meter", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "meter",
                    3,
                    4,
                    "pickup",
                    "4",
                    note("C4", 4),
                    "voice two",
                    note("E4", 4),
                    note("F4", 4),
                    note("G4", 4),
                    note("A4", 4),
                    "voice one",
                    note("B4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\n[M:3/4]x4 | E4 F4 G4 | A4 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 71, start: 0.25 }
            ],
            [
                { pitch: 64, start: 0.25 },
                { pitch: 65, start: 0.5 },
                { pitch: 67, start: 0.75 },
                { pitch: 69, start: 1 }
            ]
        ]);
    });

    it("aligns reused nested voices to the group's runtime start for interleaved depths", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice three",
                    note("E4", 8),
                    "voice two",
                    note("G4", 4),
                    "voice three",
                    note("F4", 8),
                    "voice two",
                    note("A4", 4),
                    "voice one",
                    note("C4", 2),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nC8 \nV:t1v3\nK:C\nE2 x2 F2 \nV:t1v2\nK:C\nG4 A4 ");
        expect(audioTracks(abc)).toEqual([
            [{ pitch: 60, start: 0 }],
            [
                { pitch: 64, start: 0 },
                { pitch: 65, start: 0.25 }
            ],
            [
                { pitch: 67, start: 0 },
                { pitch: 69, start: 0.25 }
            ]
        ]);
    });

    it("allocates a new side voice when an interleaved deeper group overlaps its previous voice", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice three",
                    note("E4", 4),
                    "voice two",
                    note("G4", 8),
                    "voice three",
                    note("F4", 8),
                    "voice one",
                    note("C4", 2),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain(
            "V:t1\nK:C\nC8 \nV:t1v3\nK:C\nE4 \nV:t1v2\nK:C\nG2 \nV:t1v4\nK:C\nx2 F2 "
        );
        expect(audioTracks(abc)).toEqual([
            [{ pitch: 60, start: 0 }],
            [{ pitch: 64, start: 0 }],
            [{ pitch: 67, start: 0 }],
            [{ pitch: 65, start: 0.125 }]
        ]);
    });

    it("preserves voice identity and note starts across separate passages with unequal side-voice durations", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C4", 4),
                    "voice three",
                    note("E4", 8),
                    "voice two",
                    note("G4", 4),
                    "voice one",
                    note("B4", 4),
                    "one voice",
                    "voice two",
                    note("A4", 4),
                    "voice one",
                    note("F4", 4),
                    "one voice",
                    note("D4", 4)
                ]
            })
        );

        expect(abc).toContain(
            "V:t1\nK:C\nC4 B4 F4 D4 | \nV:t1v3\nK:C\nx4 E2 \nV:t1v2\nK:C\nx4 G4 A4 "
        );
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 71, start: 0.25 },
                { pitch: 65, start: 0.5 },
                { pitch: 62, start: 0.75 }
            ],
            [{ pitch: 64, start: 0.25 }],
            [
                { pitch: 67, start: 0.25 },
                { pitch: 69, start: 0.5 }
            ]
        ]);
    });

    it("preserves articulation state across interleaved nested groups in staging order", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "begin articulation",
                    "voice three",
                    note("E4", 8),
                    "voice two",
                    note("G4", 4),
                    "end articulation",
                    "voice three",
                    note("F4", 8),
                    "voice two",
                    note("A4", 4),
                    "voice one",
                    note("C4", 2),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain(
            "V:t1\nK:C\nC8 \nV:t1v3\nK:C\n!accent!E2 x2 F2 \nV:t1v2\nK:C\n!accent!G4 A4 "
        );
        expect(audioTracks(abc)).toEqual([
            [{ pitch: 60, start: 0 }],
            [
                { pitch: 64, start: 0 },
                { pitch: 65, start: 0.25 }
            ],
            [
                { pitch: 67, start: 0 },
                { pitch: 69, start: 0.25 }
            ]
        ]);
    });

    it("uses inline [M:] for mid-voice meter changes so abcjs keeps later side voices separated", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice three",
                    note("B4", 8),
                    note("E4", 8),
                    "begin articulation",
                    "voice one",
                    note("D5", 16),
                    "end articulation",
                    "one voice",
                    note("B4", 8),
                    "meter",
                    5,
                    4,
                    "voice three",
                    note("F4", 4),
                    "voice one",
                    note("E4", 8),
                    note("D4", 2),
                    "one voice",
                    note("D4", 4)
                ]
            })
        );

        expect(abc).toContain("V:t1v4\nK:C\nx3 | [M:5/4]F4 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 74, start: 0 },
                { pitch: 71, start: 0.0625 },
                { pitch: 64, start: 0.1875 },
                { pitch: 62, start: 0.3125 },
                { pitch: 62, start: 0.8125 }
            ],
            [
                { pitch: 71, start: 0 },
                { pitch: 64, start: 0.125 }
            ],
            [{ pitch: 65, start: 0.1875 }]
        ]);
    });

    it("splits non-representable integer alignment rests so abcjs parses cleanly", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("C5", 2),
                    note("C4", 8),
                    "voice two",
                    note("D4", 16),
                    "voice three",
                    note("E4", 16),
                    "voice one",
                    note("D4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\nx8 x2 D1 ");
        expect(abc).toContain("V:t1v3\nK:C\nx8 x3 E1 ");
        expectCleanParse(abc);
    });

    it("avoids mid-voice line wraps in nested exports so abcjs keeps 9+ notes in their voice", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("C4", 16),
                    note("D4", 16),
                    note("E4", 16),
                    note("F4", 16),
                    note("G4", 16),
                    note("A4", 16),
                    note("B4", 16),
                    note("C5", 16),
                    note("D5", 16),
                    "voice one",
                    note("E4", 2),
                    "one voice",
                    "voice three",
                    note("G4", 16),
                    "voice one",
                    note("F4", 4),
                    "one voice"
                ]
            })
        );

        expect(abc).toContain("V:t1v2\nK:C\nC1 D1 E1 F1 G1 A1 B1 c1 d1 ");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 64, start: 0 },
                { pitch: 65, start: 0.5 }
            ],
            [
                { pitch: 60, start: 0 },
                { pitch: 62, start: 0.0625 },
                { pitch: 64, start: 0.125 },
                { pitch: 65, start: 0.1875 },
                { pitch: 67, start: 0.25 },
                { pitch: 69, start: 0.3125 },
                { pitch: 71, start: 0.375 },
                { pitch: 72, start: 0.4375 },
                { pitch: 74, start: 0.5 }
            ],
            [{ pitch: 67, start: 0.5 }]
        ]);
    });

    it("repeats nested side voices in lockstep with a top-level Forever loop", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "begin repeat",
                    note("C4", 4),
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("G4", 4),
                    "one voice",
                    note("D4", 4)
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\n|: C4 G4 D4 :|\nV:t1v2\nK:C\n|: x4 E4 x4 :|");
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 67, start: 0.25 },
                { pitch: 62, start: 0.5 },
                { pitch: 60, start: 0.75 },
                { pitch: 67, start: 1 },
                { pitch: 62, start: 1.25 }
            ],
            [
                { pitch: 64, start: 0.25 },
                { pitch: 64, start: 1 }
            ]
        ]);
    });

    it("opens nested side-voice repeats at the Forever start after intro notes", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("A4", 4),
                    note("B4", 4),
                    "begin repeat",
                    note("C4", 4),
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("G4", 4),
                    "one voice",
                    note("D4", 4)
                ]
            })
        );

        expect(abc).toContain(
            "V:t1\nK:C\nA4 B4 |: C4 G4 | D4 :|\nV:t1v2\nK:C\nx8 |: x4 E4 | x4 :|"
        );
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 69, start: 0 },
                { pitch: 71, start: 0.25 },
                { pitch: 60, start: 0.5 },
                { pitch: 67, start: 0.75 },
                { pitch: 62, start: 1 },
                { pitch: 60, start: 1.25 },
                { pitch: 67, start: 1.5 },
                { pitch: 62, start: 1.75 }
            ],
            [
                { pitch: 64, start: 0.75 },
                { pitch: 64, start: 1.5 }
            ]
        ]);
    });

    it("repeats a side voice reused across intro and Forever loop without repeating an intro-only voice", () => {
        const reused = saveAbcOutput(
            build({
                0: [
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("A4", 4),
                    "one voice",
                    note("B4", 4),
                    "begin repeat",
                    note("C4", 4),
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("G4", 4),
                    "one voice",
                    note("D4", 4)
                ]
            })
        );

        expect(reused).toContain(
            "V:t1\nK:C\nA4 B4 |: C4 G4 | D4 :|\nV:t1v2\nK:C\nF4 x4 |: x4 E4 | x4 :|"
        );
        expect(audioTracks(reused)).toEqual([
            [
                { pitch: 69, start: 0 },
                { pitch: 71, start: 0.25 },
                { pitch: 60, start: 0.5 },
                { pitch: 67, start: 0.75 },
                { pitch: 62, start: 1 },
                { pitch: 60, start: 1.25 },
                { pitch: 67, start: 1.5 },
                { pitch: 62, start: 1.75 }
            ],
            [
                { pitch: 65, start: 0 },
                { pitch: 64, start: 0.75 },
                { pitch: 64, start: 1.5 }
            ]
        ]);

        const introOnly = saveAbcOutput(
            build({
                0: [
                    note("A4", 4),
                    "voice two",
                    note("F4", 4),
                    "voice one",
                    note("B4", 4),
                    "one voice",
                    "begin repeat",
                    note("C4", 4),
                    note("D4", 4)
                ]
            })
        );

        expect(introOnly).toContain("V:t1\nK:C\nA4 B4 |: C4 D4 :|\nV:t1v2\nK:C\nx4 F4 ");
        expect(audioTracks(introOnly)).toEqual([
            [
                { pitch: 69, start: 0 },
                { pitch: 71, start: 0.25 },
                { pitch: 60, start: 0.5 },
                { pitch: 62, start: 0.75 },
                { pitch: 60, start: 1 },
                { pitch: 62, start: 1.25 }
            ],
            [{ pitch: 65, start: 0.25 }]
        ]);
    });

    it("handles meter changes, triple nesting, and barline starts inside a Forever loop", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    note("A4", 4),
                    "begin repeat",
                    "meter",
                    3,
                    4,
                    "voice three",
                    note("E4", 4),
                    "voice two",
                    note("G4", 4),
                    "voice one",
                    note("C4", 4),
                    "one voice",
                    note("D4", 4),
                    note("F4", 4)
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nA4 |: [M:3/4]C4 D4 F4 :|");
        expect(abc).toContain("V:t1v3\nK:C\nx4 |: [M:3/4]E4 x8 :|");
        expect(abc).toContain("V:t1v2\nK:C\nx4 |: [M:3/4]G4 x8 :|");
        expectCleanParse(abc);
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 69, start: 0 },
                { pitch: 60, start: 0.25 },
                { pitch: 62, start: 0.5 },
                { pitch: 65, start: 0.75 },
                { pitch: 60, start: 1 },
                { pitch: 62, start: 1.25 },
                { pitch: 65, start: 1.5 }
            ],
            [
                { pitch: 64, start: 0.25 },
                { pitch: 64, start: 1 }
            ],
            [
                { pitch: 67, start: 0.25 },
                { pitch: 67, start: 1 }
            ]
        ]);
    });

    it("pads a repeated side voice across a trailing meter change in the main voice", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "begin repeat",
                    note("C4", 4),
                    "voice two",
                    note("E4", 4),
                    "voice one",
                    note("G4", 4),
                    "one voice",
                    "meter",
                    3,
                    4,
                    note("D4", 4)
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\n|: C4 G4 | [M:3/4]D4 :|");
        expect(abc).toContain("V:t1v2\nK:C\n|: x4 E4 | [M:3/4]x4 :|");
        expectCleanParse(abc);
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 60, start: 0 },
                { pitch: 67, start: 0.25 },
                { pitch: 62, start: 0.5 },
                { pitch: 60, start: 0.75 },
                { pitch: 67, start: 1 },
                { pitch: 62, start: 1.25 }
            ],
            [
                { pitch: 64, start: 0.25 },
                { pitch: 64, start: 1 }
            ]
        ]);
    });

    it("keeps pre-repeat alignment rests outside |: when a reused side voice ended before the Forever start", () => {
        const abc = saveAbcOutput(
            build({
                0: [
                    "voice three",
                    note("G4", 4),
                    "voice two",
                    note("A4", 8),
                    "voice one",
                    note("F4", 8),
                    "one voice",
                    note("D4", 4),
                    "begin repeat",
                    "voice three",
                    note("E4", 8),
                    "voice two",
                    note("G4", 8),
                    "voice one",
                    note("C4", 8),
                    "one voice",
                    note("B4", 16)
                ]
            })
        );

        expect(abc).toContain("V:t1\nK:C\nF2 D4 |: C2 B1 :|");
        expect(abc).toContain("V:t1v3\nK:C\nG4 x2 |: E2 x1 :|");
        expect(abc).toContain("V:t1v2\nK:C\nA2 x4 |: G2 x1 :|");
        expectCleanParse(abc);
        expect(audioTracks(abc)).toEqual([
            [
                { pitch: 65, start: 0 },
                { pitch: 62, start: 0.125 },
                { pitch: 60, start: 0.375 },
                { pitch: 71, start: 0.5 },
                { pitch: 60, start: 0.5625 },
                { pitch: 71, start: 0.6875 }
            ],
            [
                { pitch: 67, start: 0 },
                { pitch: 64, start: 0.375 },
                { pitch: 64, start: 0.5625 }
            ],
            [
                { pitch: 69, start: 0 },
                { pitch: 67, start: 0.375 },
                { pitch: 67, start: 0.5625 }
            ]
        ]);
    });
});
