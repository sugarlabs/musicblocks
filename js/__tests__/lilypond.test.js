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

const frequencyToPitch = jest.fn(n => {
    return ["C", "4"];
});
const getScaleAndHalfSteps = jest.fn(() => {
    return [
        ["C", "D", "E", "F", "G", "A", "B"],
        ["", "", "", "", "", "", ""]
    ];
});
const toFraction = jest.fn(num => {
    return [num, 1];
});

const {
    NOTATIONNOTE,
    NOTATIONDURATION,
    NOTATIONDOTCOUNT,
    NOTATIONTUPLETVALUE,
    NOTATIONROUNDDOWN,
    NOTATIONSTACCATO
} = require("../logoconstants");

global.frequencyToPitch = frequencyToPitch;
global.getScaleAndHalfSteps = getScaleAndHalfSteps;
global.toFraction = toFraction;
global.NOTATIONDURATION = NOTATIONDURATION;
global.NOTATIONNOTE = NOTATIONNOTE;
global.NOTATIONROUNDDOWN = NOTATIONROUNDDOWN;
global.NOTATIONSTACCATO = NOTATIONSTACCATO;
global.NOTATIONTUPLETVALUE = NOTATIONTUPLETVALUE;
global.NOTATIONDOTCOUNT = NOTATIONDOTCOUNT;

global._ = jest.fn(str => str);
global.last = jest.fn(array => array[array.length - 1]);
global.getCurrentEDO = jest.fn(() => 12);
global.plainUnwritableTuplets = require("../utils/musicutils-rhythm").plainUnwritableTuplets;
const { PITCH_COLLECTIONS, PITCH_COLLECTION_ALIASES } = require("../utils/musicutils-constants");
global.PITCH_COLLECTIONS = PITCH_COLLECTIONS;
global.PITCH_COLLECTION_ALIASES = PITCH_COLLECTION_ALIASES;

const { getLilypondHeader, processLilypondNotes, saveLilypondOutput } = require("../lilypond");
const Notation = require("../notation");

describe("getLilypondHeader", () => {
    test("should return the LilyPond header as a string", () => {
        const result = getLilypondHeader();
        expect(typeof result).toBe("string");
        expect(result).toContain('\\version "2.18.2"');
        expect(result).toContain("Made with LilyPond and Music Blocks");
        expect(result).toContain("Creative Commons Attribution ShareAlike 3.0");
        expect(result).toContain("(https://frescobaldi.org/download.html)");
    });
});

describe("processLilypondNotes", () => {
    let logo;
    let turtle;
    let lilypond;

    beforeEach(() => {
        turtle = "0";
        logo = {
            notationNotes: {
                [turtle]: "0"
            },
            notation: {
                notationStaging: {
                    [turtle]: [[["G4"], 4, 0, null, 0, -1, false], "meter", 4, 4]
                }
            },
            synth: {
                inTemperament: "equal"
            }
        };
        lilypond = "";
    });

    test('should initialize notationNotes with "\\meter\n" and process staging commands', () => {
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\meter\n");
        expect(logo.notationNotes[turtle]).toContain(" \\time 4/4\n");
    });

    test("should process a note object correctly", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\meter\n" + "g'4 ");
        expect(logo.notationNotes[turtle]).toContain("4");
    });

    test("should raise each octave by exactly one", () => {
        logo.notation.notationStaging[turtle] = [
            [["G7"], 4, 0, null, 0, -1, false],
            [["G8"], 4, 0, null, 0, -1, false],
            [["G9"], 4, 0, null, 0, -1, false],
            [["G10"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("g''''4 g'''''4 g''''''4 g'''''''4 ");
    });

    test("should format low octaves (0 to 2) with correct LilyPond octave commas and no extra spaces", () => {
        logo.notation.notationStaging[turtle] = [
            [["A0"], 4, 0, null, 0, -1, false],
            [["C1"], 4, 0, null, 0, -1, false],
            [["C2"], 4, 0, null, 0, -1, false],
            [["C3"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("a,,,4 c,,4 c,4 c4 ");
    });

    test("should format negative octaves (-1 and -2) with correct LilyPond octave commas and no hyphens", () => {
        logo.notation.notationStaging[turtle] = [
            [["C-1"], 4, 0, null, 0, -1, false],
            [["D-2"], 4, 0, null, 0, -1, false],
            [["F♯-1"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("c,,,,4 d,,,,,4 fis,,,,4 ");
    });

    test("should not produce undefined when processing unsupported negative octaves", () => {
        logo.notation.notationStaging[turtle] = [[["C-3"], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("undefined");
    });

    test("should process a key signature correctly", () => {
        logo.notation.notationStaging[turtle] = ["key", "C", "major"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\key c \\major");
    });

    test("should process a tempo change correctly", () => {
        logo.notation.notationStaging[turtle] = ["tempo", 120, "4"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tempo 4 = 120");
    });

    test("should quote the swing tempo text", () => {
        logo.notation.notationStaging[turtle] = ["swing"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain('\\tempo "swing"\n');
        expect(logo.notationNotes[turtle]).not.toContain("\\tempo swing");
    });

    test.each([
        ["4", "\\tempo 4 = 90\n"],
        ["4.", "\\tempo 4. = 90\n"],
        ["8..", "\\tempo 8.. = 90\n"],
        // Five sixteenths, which Lilypond cannot write as one note: 90 of them a minute is
        // 450 sixteenths a minute.
        ["4 16", "\\tempo 16 = 450\n"],
        // Fifteen sixteenths.
        ["2 4 8 16", "\\tempo 16 = 1350\n"]
    ])("should count a tempo of 90 beats per %s in a note Lilypond reads", (beat, expected) => {
        logo.notation.notationStaging[turtle] = ["tempo", 90, beat];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain(expected);
    });

    test.each([["Allegro"], ["0"], ["4 0"], [""], ["3"], ["4 3"]])(
        "should skip a tempo whose beat is not a note value Lilypond reads (%s)",
        beat => {
            logo.notation.notationStaging[turtle] = ["tempo", 120, beat];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).not.toContain("\\tempo");
        }
    );

    // \tempo takes an unsigned whole number of beats per minute.
    test.each([[0], [-90], [0.4], ["fast"], [Infinity]])(
        "should skip a tempo of %s beats per minute",
        bpm => {
            logo.notation.notationStaging[turtle] = ["tempo", bpm, "4"];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).not.toContain("\\tempo");
        }
    );

    // It is the count after the "=" that has to be a whole number, not the beats per
    // minute: 0.4 beats of five sixteenths a minute is exactly 2 sixteenths a minute.
    test.each([
        [0.4, "4 16", "\\tempo 16 = 2\n"],
        [0.1, "4 16", "\\tempo 16 = 1\n"],
        [0.2, "2 4 8 16", "\\tempo 16 = 3\n"]
    ])("should write %s beats per %s a minute as a whole count", (bpm, beat, expected) => {
        logo.notation.notationStaging[turtle] = ["tempo", bpm, beat];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain(expected);
    });

    test.each([[-90], [NaN], [Infinity], [0.01]])(
        "should skip a tempo of %s beats per minute on a tied beat too",
        bpm => {
            logo.notation.notationStaging[turtle] = ["tempo", bpm, "4 16"];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).not.toContain("\\tempo");
        }
    );

    test("should process a slur correctly", () => {
        logo.notation.notationStaging[turtle] = [
            "begin slur",
            [["G4"], 4, 0, null, 0, -1, false],
            [["A4"], 4, 0, null, 0, -1, false],
            "end slur"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\meter\n" + "g'4 (  a'4 )  ");
    });

    test("should process a crescendo correctly", () => {
        logo.notation.notationStaging[turtle] = [
            "begin crescendo",
            [["G4"], 4, 0, null, 0, -1, false],
            [["A4"], 4, 0, null, 0, -1, false],
            "end crescendo"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\meter\n" + "  g'4 \\< a'4 \\! ");
    });

    test("should process a decrescendo correctly", () => {
        logo.notation.notationStaging[turtle] = [
            "begin decrescendo",
            [["G4"], 4, 0, null, 0, -1, false],
            [["A4"], 4, 0, null, 0, -1, false],
            "end decrescendo"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\meter\n" + "  g'4 \\> a'4 \\! ");
    });

    // Lilypond cannot end a slur or hairpin on the note it starts on, so these
    // are left out rather than written as "g'4 (  )" or "g'4 \< \!".
    describe("a slur or hairpin that covers fewer than two notes", () => {
        test.each([
            ["begin slur", "end slur"],
            ["begin crescendo", "end crescendo"],
            ["begin decrescendo", "end decrescendo"]
        ])("should leave out %s / %s around a single note", (begin, end) => {
            logo.notation.notationStaging[turtle] = [
                begin,
                [["G4"], 4, 0, null, 0, -1, false],
                end,
                [["A4"], 4, 0, null, 0, -1, false]
            ];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).toBe("\\meter\n" + "g'4 a'4 ");
        });

        test("should not open an empty slur on the note after it", () => {
            logo.notation.notationStaging[turtle] = [
                "begin slur",
                "end slur",
                [["A4"], 4, 0, null, 0, -1, false]
            ];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).toBe("\\meter\n" + "a'4 ");
        });

        test("should keep a following slur that covers two notes", () => {
            logo.notation.notationStaging[turtle] = [
                "begin slur",
                [["C4"], 4, 0, null, 0, -1, false],
                "end slur",
                "begin slur",
                [["D4"], 4, 0, null, 0, -1, false],
                [["E4"], 4, 0, null, 0, -1, false],
                "end slur"
            ];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).toBe("\\meter\n" + "c'4 d'4 (  e'4 )  ");
        });

        test("should not treat markup text that reads 'end slur' as a marker", () => {
            logo.notation.notationStaging[turtle] = [
                "begin slur",
                [["C4"], 4, 0, null, 0, -1, false],
                "markup",
                "end slur",
                [["D4"], 4, 0, null, 0, -1, false],
                "end slur"
            ];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).toContain("c'4 (  ");
            expect(logo.notationNotes[turtle]).toContain("d'4 )  ");
        });
    });

    test("should process a tuplet correctly", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, [3, 2], 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\meter\n" + "\\tuplet Infinity/1 { g' 0} ");
    });

    test("should process staccato on a note inside a tuplet", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, [3, 2], 0, -1, true]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\staccato ");
    });

    test("should not add staccato to a tuplet chord when staccato flag is false", () => {
        logo.notation.notationStaging[turtle] = [
            [["C4", "D4", "E4", "F4", "G4", "A4", "B4"], 4, 0, [3, 2], 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("\\staccato");
    });

    test("should place staccato after the duration on a note inside a tuplet", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 8, [3, 2], 8, -1, true]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("g' 8 \\staccato ");
    });

    // One note of a triplet of eighth notes, as notation.js stages it.
    const tripletNote = pitch => [[pitch], 1, 8, [3, 4], 8, -1, false];

    test("should write a natural as the plain note name followed by !", () => {
        logo.notation.notationStaging[turtle] = [[["C♮4"], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("c'!4 ");
    });

    test("should write double sharps and double flats", () => {
        logo.notation.notationStaging[turtle] = [
            [["C𝄪4"], 4, 0, null, 0, -1, false],
            [["E𝄫4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("cisis'4 eeses'4 ");
    });

    test("should round the tempo to a whole number of beats per minute", () => {
        logo.notation.notationStaging[turtle] = ["tempo", 90.5, "4"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tempo 4 = 91\n");
    });

    test("should quote markup text so Lilypond does not parse it", () => {
        logo.notation.notationStaging[turtle] = [
            [["C4"], 4, 0, null, 0, -1, false],
            "markdown",
            '50% "loud" {x} a\\b'
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain('_\\markup { "50% \\"loud\\" {x} a\\\\b" } ');
    });

    test("should keep a slur that spans a tuplet inside the tuplet", () => {
        logo.notation.notationStaging[turtle] = [
            "begin slur",
            tripletNote("C4"),
            tripletNote("D4"),
            tripletNote("E4"),
            "end slur",
            [["F4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("{ c' 8(  d' 8e' 8)  } f'4 ");
    });

    test("should leave out a single-note slur that ends on the last note of a tuplet", () => {
        logo.notation.notationStaging[turtle] = [
            tripletNote("C4"),
            tripletNote("D4"),
            "begin slur",
            tripletNote("E4"),
            "end slur",
            [["F4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("(");
        expect(logo.notationNotes[turtle]).not.toContain(")");
        expect(logo.notationNotes[turtle]).toContain("f'4 ");
    });

    // Lilypond has one kind of slur, ( ), that can go inside one other kind, \( \).
    describe("a slur inside another slur", () => {
        const quarter = pitch => [[pitch], 4, 0, null, 0, -1, false];
        const written = staged => {
            logo.notation.notationStaging[turtle] = staged;
            processLilypondNotes(lilypond, logo, turtle);
            return logo.notationNotes[turtle].replace("\\meter\n", "").replace(/ +/g, " ").trim();
        };

        test("should write the outer slur as a phrasing slur", () => {
            expect(
                written([
                    "begin slur",
                    "begin slur",
                    quarter("C4"),
                    quarter("D4"),
                    "end slur",
                    quarter("E4"),
                    "end slur",
                    quarter("F4")
                ])
            ).toBe("c'4 \\( ( d'4 ) e'4 \\) f'4");
        });

        test("should keep every slur inside the outer one", () => {
            expect(
                written([
                    "begin slur",
                    quarter("C4"),
                    "begin slur",
                    quarter("D4"),
                    quarter("E4"),
                    "end slur",
                    "begin slur",
                    quarter("F4"),
                    quarter("G4"),
                    "end slur",
                    "end slur"
                ])
            ).toBe("c'4 \\( d'4 ( e'4 ) f'4 ( g'4 ) \\)");
        });

        test("should leave out a slur inside two others", () => {
            expect(
                written([
                    "begin slur",
                    quarter("C4"),
                    "begin slur",
                    quarter("D4"),
                    "begin slur",
                    quarter("E4"),
                    quarter("F4"),
                    "end slur",
                    "end slur",
                    "end slur"
                ])
            ).toBe("c'4 \\( d'4 ( e'4 f'4 ) \\)");
        });

        test("should write an ordinary slur when the one inside it covers a single note", () => {
            expect(
                written([
                    "begin slur",
                    "begin slur",
                    quarter("C4"),
                    "end slur",
                    quarter("D4"),
                    "end slur"
                ])
            ).toBe("c'4 ( d'4 )");
        });

        test("should end both slurs inside the tuplet they end on", () => {
            expect(
                written([
                    "begin slur",
                    "begin slur",
                    tripletNote("C4"),
                    tripletNote("D4"),
                    tripletNote("E4"),
                    "end slur",
                    "end slur",
                    quarter("F4")
                ])
            ).toContain("{ c' 8\\( ( d' 8e' 8) \\) } f'4");
        });
    });

    test("should wrap a forever loop in repeat bars that run to the end of the voice", () => {
        logo.notation.notationStaging[turtle] = [
            [["C4"], 4, 0, null, 0, -1, false],
            "begin repeat",
            [["G4"], 4, 0, null, 0, -1, false],
            [["E4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toBe(
            "\\meter\n" + "c'4 " + '\\bar ".|:" ' + "g'4 e'4 " + '\\bar ":|." '
        );
    });

    test("should only repeat the innermost of nested forever loops", () => {
        logo.notation.notationStaging[turtle] = [
            "begin repeat",
            [["G4"], 4, 0, null, 0, -1, false],
            "begin repeat",
            [["E4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toBe(
            "\\meter\n" + "g'4 " + '\\bar ".|:" ' + "e'4 " + '\\bar ":|." '
        );
    });

    test("should close a repeat that ends on a tuplet after the tuplet", () => {
        logo.notation.notationStaging[turtle] = [
            "begin repeat",
            tripletNote("C4"),
            tripletNote("D4"),
            tripletNote("E4")
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toMatch(
            /^\\meter\n\\bar "\.\|:" \\tuplet .*\} \\bar ":\|\." $/
        );
    });

    test("should not add repeat bars when no notes follow the forever loop", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, null, 0, -1, false],
            "begin repeat"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("\\bar");
    });

    test("should not add repeat bars without a forever loop", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("\\bar");
    });

    test("should not treat markdown text reading 'begin repeat' as a repeat marker", () => {
        logo.notation.notationStaging[turtle] = [
            [["C4"], 4, 0, null, 0, -1, false],
            "markdown",
            "begin repeat",
            [["D4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toBe("\\meter\nc'4 _\\markup { \"begin repeat\" } d'4 ");
    });

    test("should not treat markup text reading 'begin repeat' as a repeat marker", () => {
        logo.notation.notationStaging[turtle] = [
            [["C4"], 4, 0, null, 0, -1, false],
            "markup",
            "begin repeat",
            [["D4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("\\bar");
    });

    test("should keep a real opening repeat bar when later markdown text reads 'begin repeat'", () => {
        logo.notation.notationStaging[turtle] = [
            "begin repeat",
            [["C4"], 4, 0, null, 0, -1, false],
            "markdown",
            "begin repeat",
            [["D4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toBe(
            '\\meter\n\\bar ".|:" c\'4 _\\markup { "begin repeat" } d\'4 \\bar ":|." '
        );
    });

    test("should skip key and mode arguments when scanning for 'begin repeat'", () => {
        logo.notation.notationStaging[turtle] = [
            "key",
            "C",
            "begin repeat",
            [["C4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("\\bar");
    });

    test("should not let markdown text reading 'key' swallow a following 'begin repeat'", () => {
        logo.notation.notationStaging[turtle] = [
            [["C4"], 4, 0, null, 0, -1, false],
            "markdown",
            "key",
            "begin repeat",
            [["D4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toBe(
            '\\meter\nc\'4 _\\markup { "key" } \\bar ".|:" d\'4 \\bar ":|." '
        );
    });

    test("should keep a crescendo that spans a tuplet inside the tuplet", () => {
        logo.notation.notationStaging[turtle] = [
            "begin crescendo",
            tripletNote("C4"),
            tripletNote("D4"),
            tripletNote("E4"),
            "end crescendo",
            [["F4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("{ c' 8\\< d' 8e' 8\\! } f'4 ");
    });

    test("should accent tuplet notes inside an articulation", () => {
        logo.notation.notationStaging[turtle] = [
            "begin articulation",
            tripletNote("C4"),
            tripletNote("D4"),
            tripletNote("E4"),
            "end articulation"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("{ c' 8->d' 8->e' 8->} ");
    });

    test("should not accent rests or mark them staccato", () => {
        const staccato = pitches => [pitches, 4, 0, null, 0, -1, true];
        logo.notation.notationStaging[turtle] = [
            "begin articulation",
            staccato(["C4"]),
            staccato(["R"]),
            staccato([]),
            staccato(["E4"]),
            "end articulation"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("c'4-> \\staccato r4 r4 e'4-> \\staccato ");
    });

    test("should not accent rests or mark them staccato inside a tuplet", () => {
        const staccato = pitches => [pitches, 4, 8, [3, 2], 8, -1, true];
        logo.notation.notationStaging[turtle] = [
            "begin articulation",
            staccato(["C4"]),
            staccato(["R"]),
            staccato(["E4"]),
            "end articulation"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("{ c' 8-> \\staccato r 8e' 8-> \\staccato } ");
    });

    test("should place staccato after the chord on notes inside a tuplet", () => {
        logo.notation.notationStaging[turtle] = [[["C4", "E4"], 4, 8, [3, 2], 8, -1, true]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("<c' e'>8 \\staccato ");
    });

    test("should process a markup command correctly", () => {
        logo.notation.notationStaging[turtle] = ["markup", "Test Markup"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain(
            '^\\markup { \\abs-fontsize #6 { "Test Markup" } } '
        );
    });

    test("should process a markdown command correctly", () => {
        logo.notation.notationStaging[turtle] = ["markdown", "Test Markdown"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain('_\\markup { "Test Markdown" } ');
    });

    test("should process a break command correctly", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, null, 0, -1, false],
            "break",
            [["E4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\n");
    });

    test("should process articulation commands correctly", () => {
        logo.notation.notationStaging[turtle] = [
            "begin articulation",
            [["G4"], 4, 0, null, 0, -1, false],
            "end articulation"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("->");
    });

    test("should keep accenting the notes of an articulation after a nested one ends", () => {
        const note = pitch => [[pitch], 4, 0, null, 0, -1, false];
        logo.notation.notationStaging[turtle] = [
            "begin articulation",
            note("C4"),
            "begin articulation",
            note("D4"),
            "end articulation",
            note("E4"),
            "end articulation",
            note("F4")
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("c'4-> d'4-> e'4-> f'4 ");
    });

    test("should not accent a rest or a chord after nested articulations end", () => {
        const note = (...pitches) => [pitches, 4, 0, null, 0, -1, false];
        logo.notation.notationStaging[turtle] = [
            "begin articulation",
            "begin articulation",
            note("C4", "E4"),
            "end articulation",
            note("D4", "F4"),
            "end articulation",
            note("R"),
            note("E4", "G4")
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("<c' e'>4-> <d' f'>4-> r4 <e' g'>4 ");
    });

    test("should write a rest for a staged note with no pitches inside a tuplet", () => {
        const tupletNote = pitches => [pitches, 1, 0, [3, 2], 4, -1, false];
        logo.notation.notationStaging[turtle] = [
            tupletNote(["G4"]),
            tupletNote([]),
            tupletNote(["B4"])
        ];
        processLilypondNotes(lilypond, logo, turtle);

        // Without the rest nothing is written for the note and its duration runs on from
        // the g, giving "g' 44", which Lilypond rejects as not a duration.
        expect(logo.notationNotes[turtle]).toContain("{ g' 4r 4b' 4}");
        expect(logo.notationNotes[turtle]).not.toContain("44");
    });

    test("should process a pickup command correctly", () => {
        logo.notation.notationStaging[turtle] = ["pickup", 4, [["G4"], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\partial 4\n");
    });

    test.each([
        ["8", "\\partial 8\n"],
        ["4.", "\\partial 4.\n"],
        // Five sixteenths. \\partial takes one duration, with a multiplier for the rest.
        ["4 16", "\\partial 16*5\n"],
        ["2 4 8 16", "\\partial 16*15\n"],
        // Two eighths add up to a quarter, which needs no multiplier.
        ["8 8", "\\partial 4\n"],
        // A triplet eighth, which no note value or sum of them gives.
        ["1*1/12", "\\partial 1*1/12\n"]
    ])("should write a pickup of %s as a duration Lilypond reads", (beat, expected) => {
        logo.notation.notationStaging[turtle] = ["pickup", beat];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain(expected);
    });

    test.each([["half a bar"], ["0"], ["3"], [""]])(
        "should skip a pickup that is not a note value Lilypond reads (%s)",
        beat => {
            logo.notation.notationStaging[turtle] = ["pickup", beat];
            processLilypondNotes(lilypond, logo, turtle);
            expect(logo.notationNotes[turtle]).not.toContain("\\partial");
        }
    );

    test("should process voice commands correctly", () => {
        logo.notation.notationStaging[turtle] = [
            "voice one",
            [["G4"], 4, 0, null, 0, -1, false],
            "voice two",
            [["E4"], 4, 0, null, 0, -1, false],
            "one voice"
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("<< { \\voiceOne ");
        expect(logo.notationNotes[turtle]).toContain("}\n\\new Voice { \\voiceTwo ");
        expect(logo.notationNotes[turtle]).toContain("}\n>> \\oneVoice\n");
    });

    test("should process a tie command correctly", () => {
        logo.notation.notationStaging[turtle] = ["tie"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("~");
    });

    test("writes no tie between rests, or from a note to a rest", () => {
        const rest = [["R"], 4, 0, null, 0, -1, false];
        const c = [["C4"], 4, 0, null, 0, -1, false];
        logo.notation.notationStaging[turtle] = [rest, "tie", rest, c, "tie", rest];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).not.toContain("~");

        const empty = [[], 4, 0, null, 0, -1, false];
        const e = [["E4"], 4, 0, null, 0, -1, false];
        logo.notationNotes[turtle] = "";
        logo.notation.notationStaging[turtle] = [empty, "tie", c, "tie", empty, e];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("r4 c'4 r4 e'4 ");
        expect(logo.notationNotes[turtle]).not.toContain("~");
    });

    test("still ties two notes", () => {
        const c = [["C4"], 4, 0, null, 0, -1, false];
        logo.notation.notationStaging[turtle] = [c, "tie", c];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("~");
    });

    test("should append unrecognized command as is", () => {
        logo.notation.notationStaging[turtle] = ["unrecognized"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("unrecognized");
    });

    test("should process note object with dot notation", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 2, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("4..");
    });

    test("should process note object with staccato", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, null, 0, -1, true]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\staccato ");
    });

    test("should write a note with no pitches as a rest", () => {
        logo.notation.notationStaging[turtle] = [[[], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("r4 ");
    });
    test("should process saved key modes correctly", () => {
        getScaleAndHalfSteps.mockReturnValueOnce([
            ["C", "D", "E", "F", "G", "A", "B"],
            ["", "♭", "", "", "", "♭", ""]
        ]);
        logo.notation.notationStaging[turtle] = ["key", "C", "myCustomMode"];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\key c #`((0 . ,NATURAL)");
    });
    test("should insert newline after 8 notes", () => {
        const notesArray = [];
        for (let i = 0; i < 9; i++) {
            notesArray.push([["G4"], 4, 0, null, 0, -1, false]);
        }
        logo.notation.notationStaging[turtle] = notesArray;
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\n");
    });

    test("should handle incomplete tuplet gracefully", () => {
        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, [3, 2], 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });
    test("should handle tuplet with non-integer fraction", () => {
        toFraction.mockReturnValueOnce([3.5, 2]).mockReturnValueOnce([7, 4]);

        logo.notation.notationStaging[turtle] = [[["G4"], 4, 0, [3, 2], 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet 7/4");
    });
    test("should process chord with multiple notes correctly", () => {
        logo.notation.notationStaging[turtle] = [[["G4", "B4", "D5"], 4, 0, null, 0, -1, false]];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("<");
        expect(logo.notationNotes[turtle]).toContain(">");
        expect(logo.notationNotes[turtle]).toContain("g'");
        expect(logo.notationNotes[turtle]).toContain("b'");
    });
    test("should handle tuplet with notes of varying durations", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 8, 0, [3, 2], 4, -1, false],
            [["A4"], 4, 0, [3, 2], 2, -1, false],
            [["B4"], 8, 0, [3, 2], 4, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });

    test("should handle tuplet with varying tuplet factors", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 4], 2, -1, false],
            [["A4"], 4, 0, [3, 2], 2, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });

    test("should handle tie command within tuplet", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 2, -1, false],
            "tie",
            [["A4"], 4, 0, [3, 2], 2, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("~");
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });

    test("should break tuplet when reaching POW2 duration (0.5)", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 2, -1, false],
            [["A4"], 4, 0, [3, 2], 2, -1, false],
            [["B4"], 4, 0, [3, 2], 2, -1, false],
            [["C4"], 4, 0, null, 0, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });
    test("should handle null tuplet value interrupting tuplet", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 2, -1, false],
            [["A4"], 4, 0, null, 0, -1, false],
            [["B4"], 4, 0, [3, 2], 2, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });

    test.each([
        [
            "one-note incomplete tuplet followed by a key change",
            [[["G4"], 4, 0, [3, 2], 2, -1, false], "key", "G", "major"],
            ["\\tuplet", "g' 2}", "\\key g \\major"]
        ],
        [
            "two-note incomplete tuplet followed by a key change",
            [tripletNote("C4"), tripletNote("D4"), "key", "D", "minor"],
            ["\\tuplet", "c' 8d' 8}", "\\key d \\minor"]
        ],
        [
            "key change between tuplet notes",
            [tripletNote("C4"), "key", "G", "major", tripletNote("D4"), tripletNote("E4")],
            ["c' 8}", "\\key g \\major", "d' 8e' 8}"]
        ]
    ])("should handle %s", (_, staging, expected) => {
        logo.notation.notationStaging[turtle] = staging;
        processLilypondNotes(lilypond, logo, turtle);
        for (const fragment of expected) {
            expect(logo.notationNotes[turtle]).toContain(fragment);
        }
    });
    test("should break tuplet when tuplet factor changes", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 2, -1, false],
            [["A4"], 4, 0, [5, 2], 2, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });
    test("should handle tuplet with mixed NOTATIONROUNDDOWN values (greater)", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 2, -1, false],
            [["A4"], 8, 0, [3, 2], 4, -1, false],
            [["B4"], 4, 0, [3, 2], 2, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });

    test("should handle tuplet with mixed NOTATIONROUNDDOWN values (less)", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 4, -1, false],
            [["A4"], 8, 0, [3, 2], 2, -1, false],
            [["B4"], 4, 0, [3, 2], 4, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });

    test("should handle tuplet with equal NOTATIONROUNDDOWN values", () => {
        logo.notation.notationStaging[turtle] = [
            [["G4"], 4, 0, [3, 2], 2, -1, false],
            [["A4"], 4, 0, [3, 2], 2, -1, false],
            [["B4"], 4, 0, [3, 2], 2, -1, false]
        ];
        processLilypondNotes(lilypond, logo, turtle);
        expect(logo.notationNotes[turtle]).toContain("\\tuplet");
    });
});

describe("saveLilypondOutput", () => {
    let activity;

    beforeEach(() => {
        global.RODENTS = [
            "mouse",
            "brown rat",
            "mole",
            "chipmunk",
            "red squirrel",
            "guinea pig",
            "capybara",
            "coypu",
            "black rat",
            "grey squirrel",
            "flying squirrel",
            "bat"
        ];
        activity = {
            logo: {
                notation: {
                    notationStaging: {
                        0: [[["G4"], 4, 0, null, 0, -1, false]],
                        1: [[["E4"], 4, 0, null, 0, -1, false]]
                    },
                    notationDrumStaging: {}
                },
                notationNotes: {},
                notationOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: {
                    inTemperament: "equal"
                }
            },
            turtles: {
                turtleList: {
                    0: { name: "Turtle 0" },
                    1: { name: "Turtle 1" }
                },
                getTurtle: function (t) {
                    return this.turtleList[t];
                }
            },
            prepareExport: jest.fn(() => JSON.stringify({ project: "data" }))
        };
    });

    test("should collapse a forever loop whose written passes are all the same", () => {
        const notation = new Notation(activity);
        const note = pitch => [[pitch], 4, 0, null, 0, -1, false];
        notation._notationStaging = {
            0: ["begin forever", ...Array.from({ length: 20 }, () => note("G4"))]
        };
        notation._notationDrumStaging = {};
        activity.logo.notation = notation;

        const result = saveLilypondOutput(activity);

        expect(result).toContain('\\bar ".|:" g\'4 \\bar ":|." ');
        expect(result.split("g'4").length - 1).toBe(1);
    });

    test("should write out a forever loop whose passes change", () => {
        const notation = new Notation(activity);
        const note = pitch => [[pitch], 4, 0, null, 0, -1, false];
        notation._notationStaging = {
            0: ["begin forever", ...Array.from({ length: 20 }, (_, i) => note(i % 2 ? "G4" : "E4"))]
        };
        notation._notationDrumStaging = {};
        activity.logo.notation = notation;

        const result = saveLilypondOutput(activity);
        const openingRepeat = result.indexOf('\\bar ".|:"');
        const closingRepeat = result.indexOf('\\bar ":|."');
        const firstNote = Math.min(result.indexOf("g'4"), result.indexOf("e'4"));
        const lastNote = Math.max(result.lastIndexOf("g'4"), result.lastIndexOf("e'4"));

        expect(openingRepeat).toBeGreaterThanOrEqual(0);
        expect(openingRepeat).toBeLessThan(firstNote);
        expect(closingRepeat).toBeGreaterThan(lastNote);
        expect(result.split("g'4").length - 1).toBe(10);
        expect(result.split("e'4").length - 1).toBe(10);
    });

    test("ignores print text that looks like a repeat marker", () => {
        const notation = new Notation(activity);
        const note = pitch => [[pitch], 4, 0, null, 0, -1, false];
        notation._notationStaging = {
            0: [
                "begin forever",
                "markup",
                "begin repeat",
                ...Array.from({ length: 20 }, (_, i) => note(i % 2 ? "G4" : "E4"))
            ]
        };
        notation._notationDrumStaging = {};
        activity.logo.notation = notation;

        const result = saveLilypondOutput(activity);

        expect(result).toContain('\\bar ".|:"');
        expect(result).toContain('\\bar ":|."');
    });

    test("should generate LilyPond output correctly", () => {
        const result = saveLilypondOutput(activity);
        expect(result).toContain(
            "% You can change the MIDI instruments below to anything on this list:"
        );
        expect(result).toContain("\\score {");
        expect(result).toContain("\\layout {}");
        expect(result).toContain("% MUSIC BLOCKS CODE");
        expect(result).toContain('{"project":"data"}');
    });

    test("should handle drum staging correctly", () => {
        activity.logo.notation.notationDrumStaging = {
            0: [[["C4"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("\\drummode {");
    });

    test("should preserve drum rests in drummode when drum staging contains rests", () => {
        activity.logo.notation.notationDrumStaging = {
            0: [
                [["sn"], 4, 0, null, 0, -1, false],
                [["R"], 4, 0, null, 0, -1, false],
                [["sn"], 4, 0, null, 0, -1, false],
                [["sn"], 4, 0, null, 0, -1, false]
            ]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("\\drummode {");
        expect(result).toContain("sn4 r4 sn4 sn4");
    });

    test("should write the drums of one note as a chord in drummode", () => {
        activity.logo.notation.notationDrumStaging = {
            0: [
                [["bd", "sn"], 4, 0, null, 0, -1, false],
                [["bd"], 4, 0, null, 0, -1, false]
            ]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("<bd sn>4 bd4");
    });

    test("should write the drums of nested notes as simultaneous drum voices", () => {
        const nested = (inner, outer, next) => [
            "voice two",
            [[inner], 4, 0, null, 0, -1, false],
            "voice one",
            [[outer], 2, 0, null, 0, -1, false],
            "one voice",
            [[next], 2, 0, null, 0, -1, false]
        ];
        activity.logo.notation.notationStaging = { 0: nested("E4", "C4", "D4") };
        activity.logo.notation.notationDrumStaging = { 0: nested("sn", "bd", "bd") };
        const result = saveLilypondOutput(activity).replace(/\s+/g, " ");
        expect(result).toContain(
            "<< { \\voiceTwo e'4 } \\new Voice { \\voiceOne c'2 } >> \\oneVoice d'2"
        );
        // A DrumStaff does not accept a plain Voice.
        expect(result).toContain(
            "<< { \\voiceTwo sn4 } \\new DrumVoice { \\voiceOne bd2 } >> \\oneVoice bd2"
        );
    });

    test("should write every level of nested drums as a drum voice", () => {
        const drum = name => [[name], 4, 0, null, 0, -1, false];
        activity.logo.notation.notationDrumStaging = {
            0: [
                "voice four",
                drum("hh"),
                "voice four",
                drum("hh"),
                "voice three",
                drum("cb"),
                "voice two",
                drum("sn"),
                "voice one",
                drum("bd"),
                "one voice"
            ]
        };
        const result = saveLilypondOutput(activity).replace(/\s+/g, " ");
        expect(result).toContain(
            "<< { \\voiceFour hh4 } \\new DrumVoice { \\voiceFour hh4 } " +
                "\\new DrumVoice { \\voiceThree cb4 } \\new DrumVoice { \\voiceTwo sn4 } " +
                "\\new DrumVoice { \\voiceOne bd4 } >> \\oneVoice"
        );
    });

    describe("notes inside a note", () => {
        const { toFraction: exactFraction } = require("../utils/utils-logic");
        const row = (pitch, duration, dots = 0, tuplet = null, roundDown = null) => [
            [pitch],
            duration,
            dots,
            tuplet,
            roundDown,
            -1,
            false
        ];
        const triplet = pitch => row(pitch, 1, 0, [3, 4], 8);
        const save = staging => {
            activity.logo.notation.notationStaging = { 0: staging };
            return saveLilypondOutput(activity).replace(/\s+/g, " ");
        };

        beforeEach(() => {
            global.toFraction = jest.fn(exactFraction);
        });

        afterEach(() => {
            global.toFraction = toFraction;
        });

        test("should follow each other in one voice", () => {
            const inner = ["voice two", row("C4", 8), "voice two", row("D4", 8)];
            expect(
                save([
                    ...inner,
                    "voice one",
                    row("G4", 4),
                    "one voice",
                    ...inner,
                    ...inner,
                    "voice one",
                    row("G4", 2),
                    "one voice"
                ])
            ).toContain(
                "<< { \\voiceTwo c'8 d'8 } \\new Voice { \\voiceOne g'4 } >> \\oneVoice " +
                    "<< { \\voiceTwo c'8 d'8 c'8 d'8 } \\new Voice { \\voiceOne g'2 } >> \\oneVoice"
            );
        });

        test("should follow each other in the drum staff too", () => {
            activity.logo.notation.notationDrumStaging = {
                0: [
                    "voice two",
                    row("sn", 4),
                    "voice two",
                    row("hh", 4),
                    "voice one",
                    row("bd", 2),
                    "one voice"
                ]
            };
            expect(saveLilypondOutput(activity).replace(/\s+/g, " ")).toContain(
                "<< { \\voiceTwo sn4 hh4 } \\new DrumVoice { \\voiceOne bd2 } >> \\oneVoice"
            );
        });

        test("should start with the note they are in at every depth", () => {
            // E4 is in C4, and F4 is in D4, which starts a quarter note later.
            expect(
                save([
                    "voice three",
                    row("E4", 8),
                    "voice two",
                    row("C4", 4),
                    "voice three",
                    row("F4", 8),
                    "voice two",
                    row("D4", 4),
                    "voice one",
                    row("G4", 2),
                    "one voice"
                ])
            ).toContain(
                "<< { \\voiceThree e'8 s1*1/8 f'8 } \\new Voice { \\voiceTwo c'4 d'4 } " +
                    "\\new Voice { \\voiceOne g'2 } >> \\oneVoice"
            );
        });

        test("should start after a dotted note and a tuplet note", () => {
            expect(
                save([
                    "voice two",
                    row("C4", 8, 1),
                    "voice two",
                    triplet("D4"),
                    "voice three",
                    row("F4", 16),
                    "voice two",
                    row("E4", 16),
                    "voice one",
                    row("G4", 2),
                    "one voice"
                ])
            ).toContain("\\new Voice { \\voiceThree s1*13/48 f'16 }");
        });

        test("should share the tuplet, slur and tie between them", () => {
            expect(
                save([
                    "voice two",
                    triplet("C4"),
                    "voice two",
                    triplet("D4"),
                    "voice two",
                    triplet("E4"),
                    "voice one",
                    row("G4", 4),
                    "one voice"
                ])
            ).toContain("<< { \\voiceTwo \\tuplet 3/2 { c' 8d' 8e' 8} } \\new Voice");
            const fifth = ["voice two", row("C4", 1, 0, [5, 1], 4)];
            expect(
                save([
                    ...fifth,
                    ...fifth,
                    ...fifth,
                    ...fifth,
                    ...fifth,
                    "voice one",
                    row("G4", 1),
                    "one voice"
                ])
            ).toContain("<< { \\voiceTwo \\tuplet 5/4 { c' 4c' 4c' 4c' 4c' 4} } \\new Voice");
            expect(
                save([
                    "begin slur",
                    "voice two",
                    row("C4", 8),
                    "voice two",
                    row("D4", 8),
                    "end slur",
                    "voice one",
                    row("G4", 4),
                    "one voice"
                ])
            ).toContain("<< { \\voiceTwo c'8 ( d'8 ) } \\new Voice");
            expect(
                save([
                    "voice two",
                    row("C4", 8),
                    "tie",
                    "voice two",
                    row("C4", 8),
                    "voice one",
                    row("G4", 4),
                    "one voice"
                ])
            ).toContain("<< { \\voiceTwo c'8 ~c'8 } \\new Voice");
        });

        test("should not delay the next notes when they play for longer", () => {
            expect(
                save([
                    "voice two",
                    row("C4", 2),
                    "voice one",
                    row("G4", 4),
                    "one voice",
                    "voice two",
                    row("E4", 8),
                    "voice one",
                    row("A4", 4),
                    "one voice",
                    row("B4", 4)
                ])
            ).toContain(
                "<< { \\voiceTwo c'2 } \\new Voice { \\voiceOne g'4 a'4 } " +
                    "\\new Voice { \\voiceTwo s1*1/4 e'8 } >> \\oneVoice b'4"
            );
            // The last note ends before the one inside it, so nothing comes after them.
            expect(
                save(["voice two", row("C4", 2), "voice one", row("G4", 4), "one voice"])
            ).toContain("<< { \\voiceTwo c'2 } \\new Voice { \\voiceOne g'4 } >> \\oneVoice");
        });
    });

    test.each([4, 5, 6])("should close the voices of notes nested %d deep once", depth => {
        const notation = new Notation(activity);
        notation._notationStaging[0] = [];
        notation._notationDrumStaging[0] = [];
        // The innermost note is staged first.
        for (let level = depth; level > 0; level--) {
            notation.notationVoices(0, level);
            notation._notationStaging[0].push([["C4"], 4, 0, null, 0, -1, false]);
            notation._notationDrumStaging[0].push([["sn"], 4, 0, null, 0, -1, false]);
        }
        notation.notationVoices(0, 0);
        activity.logo.notation.notationStaging = { 0: notation._notationStaging[0] };
        activity.logo.notation.notationDrumStaging = { 0: notation._notationDrumStaging[0] };

        const result = saveLilypondOutput(activity);
        const count = text => result.split(text).length - 1;
        // Once for the melody and once for the drums.
        expect(count("<< { \\voice")).toBe(2);
        expect(count(">> \\oneVoice")).toBe(2);
        expect(count("\\new DrumVoice {")).toBe(depth - 1);
    });

    test("should keep the rests of nested notes without drums simultaneous", () => {
        const nestedRests = [
            "voice two",
            [["R"], 4, 0, null, 0, -1, false],
            "voice one",
            [["R"], 2, 0, null, 0, -1, false],
            "one voice"
        ];
        activity.logo.notation.notationDrumStaging = {
            0: [...nestedRests, [["bd"], 2, 0, null, 0, -1, false]]
        };
        expect(saveLilypondOutput(activity).replace(/\s+/g, " ")).toContain(
            "<< { \\voiceTwo r4 } \\new DrumVoice { \\voiceOne r2 } >> \\oneVoice bd2"
        );

        // Voice markers and rests alone do not make a drum staff.
        activity.logo.notation.notationDrumStaging = { 0: nestedRests };
        activity.logo.notationOutput = "";
        expect(saveLilypondOutput(activity)).not.toContain("\\drummode {");
    });

    test("should keep drum voices out of the guitar tablature", () => {
        activity.logo.notation.notationDrumStaging = {
            0: [[["sn"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("\\drumoneVoice\n");
        expect(result).toContain('\\context TabVoice = "Turtlezero"');
        expect(result).not.toContain('\\context TabVoice = "drumone"');
    });

    test("should handle empty drum staging correctly", () => {
        activity.logo.notation.notationDrumStaging = {
            0: []
        };
        const result = saveLilypondOutput(activity);
        expect(result).not.toContain("\\drummode {");
    });

    test("should handle multiple turtles correctly", () => {
        const result = saveLilypondOutput(activity);
        expect(result).toContain("Turtlezero = {");
        expect(result).toContain("Turtleone = {");
    });

    test("should handle unique short instrument names correctly", () => {
        activity.turtles.turtleList = {
            0: { name: "Turtle 0" },
            1: { name: "Turtle 1" },
            2: { name: "Turtle 2" }
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "Tu"');
    });

    test("should handle empty notation staging correctly", () => {
        activity.logo.notation.notationStaging = {};
        const result = saveLilypondOutput(activity);
        const expected =
            "% You can change the MIDI instruments below to anything on this list:\n" +
            "% (https://lilypond.org/doc/v2.18/Documentation/notation/midi-instruments)\n\n" +
            "\\score {\n" +
            " <<\n\n" +
            " >>" +
            " \\layout {}\n" +
            "% MUSIC BLOCKS CODE\n" +
            "% Below is the code for the Music Blocks project that generated this Lilypond file.\n" +
            "%{\n\n" +
            '{"project":"data"}\n' +
            "%}\n\n";
        expect(result).not.toContain(expected);
    });

    test("should handle empty notation output correctly", () => {
        activity.logo.notationOutput = "";
        const result = saveLilypondOutput(activity);
        expect(result).toContain(
            "% You can change the MIDI instruments below to anything on this list:\n" +
                "% (https://lilypond.org/doc/v2.18/Documentation/notation/midi-instruments)\n"
        );
    });

    test("should fallback to RODENTS names if instrument name is empty", () => {
        activity.turtles.getTurtle = jest.fn(t => ({ name: "" }));
        activity.turtles.turtleList = { 0: {} };
        saveLilypondOutput(activity);
        expect(activity.logo.notationOutput).toContain(RODENTS[0]);
    });

    test("should handle multiple turtles with different clefs correctly", () => {
        activity.logo.notationNotes = {
            0: "\\note0",
            1: "\\note1"
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"]
        };
        clef = ["treble", "bass_8"];
        CLEFS = ["treble", "bass_8"];

        const result = saveLilypondOutput(activity);

        expect(result).toContain('\\context TabVoice = "Turtlezero" \\Turtlezero');
        expect(result).toContain('shortInstrumentName = "Tu"');
        expect(result).toContain("TurtleoneVoice = \\new Staff \\with {");
    });

    test("guitar tablature groups each instrument by its own clef, not turtle 0's", () => {
        activity.logo.notationNotes = {
            0: "\\note0",
            1: "\\note1"
        };
        // turtle 0 plays a low note (computed clef: bass_8), turtle 1 plays a
        // high note (computed clef: treble), so their clefs genuinely differ
        activity.logo.notation.notationStaging = {
            0: [[["C2"], 4, 0, null, 0, -1, false]],
            1: [[["C6"], 4, 0, null, 0, -1, false]]
        };

        const result = saveLilypondOutput(activity);

        const scoreVoice0 = result.indexOf("\\TurtlezeroVoice\n");
        const scoreVoice1 = result.indexOf("\\TurtleoneVoice\n");
        const tab0 = result.indexOf('\\context TabVoice = "Turtlezero"');
        const tab1 = result.indexOf('\\context TabVoice = "Turtleone"');

        expect(scoreVoice0).toBeGreaterThan(-1);
        expect(scoreVoice1).toBeGreaterThan(-1);
        expect(tab0).toBeGreaterThan(-1);
        expect(tab1).toBeGreaterThan(-1);

        // the score section above already groups treble on top, bass_8 on
        // the bottom, so Turtleone (treble) lists before Turtlezero (bass_8)
        expect(scoreVoice1).toBeLessThan(scoreVoice0);
        // the guitar tablature section must match that same ordering,
        // grouping each instrument by its own clef instead of turtle 0's
        expect(tab1).toBeLessThan(tab0);
    });

    test("should ensure last turtle adds a bar", () => {
        activity.logo.notationNotes["0"] = "g'4 ";
        activity.logo.notation.notationStaging["0"] = ["note"];
        turtleCount = 1;

        const result = saveLilypondOutput(activity);
        expect(result).toContain(' \\bar "|."');
    });

    test("should correctly handle score block generation", () => {
        activity.logo.notationNotes["0"] = "\\note0";
        activity.logo.notation.notationStaging["0"] = ["note"];
        activity.logo.notationNotes["1"] = "\\note1";
        activity.logo.notation.notationStaging["1"] = ["note"];
        CLEFS = ["treble", "bass_8"];

        const result = saveLilypondOutput(activity);
        expect(result).toContain("\\score {");
        expect(result).toContain("\\layout {}");
    });

    test("should handle music blocks code correctly", () => {
        activity.prepareExport = jest.fn(() => '{"musicBlocks": ["block1", "block2"]}');
        const result = saveLilypondOutput(activity);
        expect(result).toContain("% MUSIC BLOCKS CODE");
        expect(result).toContain('{"musicBlocks": ["block1", "block2"]}');
    });

    test("should handle custom mode definitions correctly", () => {
        activity.logo.notation.notationStaging["0"].push("custom mode");
        const result = saveLilypondOutput(activity);
        expect(result).toContain("custom mode");
    });

    test("should properly format guitar tab output", () => {
        activity.logo.guitarOutputHead = "% Guitar Output Head\n";
        activity.logo.guitarOutputEnd = "% Guitar Output End\n";
        activity.logo.notationNotes = { 0: "\\note0" };
        activity.logo.notation.notationStaging = { 0: ["note"] };

        const result = saveLilypondOutput(activity);
        expect(result).toContain("% Guitar Output Head");
        expect(result).toContain("% Guitar Output End");
    });

    test("should handle MIDI output correctly", () => {
        activity.logo.MIDIOutput = "% MIDI Output";
        const result = saveLilypondOutput(activity);
        expect(result).toContain("% MIDI Output");
    });
    test("should handle instrument short name collisions (no spaces)", () => {
        activity.turtles.turtleList = {
            0: { name: "Trumpet" },
            1: { name: "Trombone" },
            2: { name: "Tuba" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"]
        };
        frequencyToPitch.mockReturnValue(["C", 4]);

        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "Tr"');
        expect(result).toContain('instrumentName = "Trombone"');
    });

    test("should handle instrument short name collisions (with spaces)", () => {
        activity.turtles.turtleList = {
            0: { name: "Violin One" },
            1: { name: "Violin Two" }
        };
        activity.logo.notation.notationStaging = { 0: ["note"], 1: ["note"] };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "Vi"');
        expect(result).toContain('shortInstrumentName = "Vio"');
    });
    test("should map special turtle names (start, numeric) to Rodent names", () => {
        activity.turtles.turtleList = {
            0: { name: "start" },
            1: { name: "start drum" },
            2: { name: "2" }
        };

        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"]
        };

        const result = saveLilypondOutput(activity);
        expect(result).toContain('instrumentName = "mouse"');
        expect(result).toContain('instrumentName = "mole"');
    });
    test("should select bass_8 clef for very low notes", () => {
        frequencyToPitch.mockReturnValue(["C", 1]);

        activity.logo.notation.notationStaging = {
            0: [[["C1"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('\\clef "bass_8"');
    });
    test("should select bass_8 clef for negative octave sub-bass notes", () => {
        activity.logo.notation.notationStaging = {
            0: [[["C-1"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('\\clef "bass_8"');
    });
    test("should select bass_8 clef for numeric frequency in negative octave", () => {
        frequencyToPitch.mockReturnValue(["C", -1]);
        activity.logo.notation.notationStaging = {
            0: [[[16.35], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('\\clef "bass_8"');
        expect(frequencyToPitch).toHaveBeenCalledWith(16.35, "equal");
    });
    test("should parse signed and multi-digit octaves in octave calculation", () => {
        activity.logo.notation.notationStaging = {
            0: [[["C10", "C4"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('\\clef "treble"');
    });
    test("should select bass clef for mid-low notes", () => {
        frequencyToPitch.mockReturnValue(["C", 3]);
        activity.logo.notation.notationStaging = {
            0: [[["C3"], 4, 0, null, 0, -1, false]]
        };

        const result = saveLilypondOutput(activity);
        expect(result).toContain('\\clef "bass"');
    });

    test("should handle rest notes in octave calculation", () => {
        activity.logo.notation.notationStaging = {
            0: [[["R"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toBeDefined();
    });

    test("should handle numeric frequency in octave calculation", () => {
        frequencyToPitch.mockReturnValue(["A", 4]);
        activity.logo.notation.notationStaging = {
            0: [[[440], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toBeDefined();
        expect(frequencyToPitch).toHaveBeenCalledWith(440, "equal");
    });
    test("should handle short name collision for names without spaces (longer loop)", () => {
        activity.turtles.turtleList = {
            0: { name: "Trumpet" },
            1: { name: "Trombone" },
            2: { name: "Triangle" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"]
        };
        const result = saveLilypondOutput(activity);

        expect(result).toContain('shortInstrumentName = "Tr"');
        expect(result).toContain('shortInstrumentName = "Tro"');
        expect(result).toContain('shortInstrumentName = "Tri"');
    });

    test("should handle single character instrument names", () => {
        activity.turtles.turtleList = {
            0: { name: "A" },
            1: { name: "B" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "A"');
        expect(result).toContain('shortInstrumentName = "B"');
    });

    test("should handle instrument names with underscore and resolve collisions", () => {
        activity.turtles.turtleList = {
            0: { name: "violin_one" },
            1: { name: "viola_one" },
            2: { name: "v_one" },
            3: { name: "flute_two" },
            4: { name: "aa_bb" },
            5: { name: "aa_b" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"],
            3: ["note"],
            4: ["note"],
            5: ["note"]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "vo"');
        expect(result).toContain('shortInstrumentName = "von"');
        expect(result).toContain('shortInstrumentName = "vone"');
        expect(result).toContain('shortInstrumentName = "ft"');
        expect(result).toContain('shortInstrumentName = "ab"');
        expect(result).toContain('shortInstrumentName = "aab"');
    });

    test("should generate non-empty short names for two-character instrument names", () => {
        activity.turtles.turtleList = {
            0: { name: "do" },
            1: { name: "re" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "do"');
        expect(result).toContain('shortInstrumentName = "re"');
        expect(result).not.toContain('shortInstrumentName = ""');
    });

    test("should generate unique non-empty short names for duplicate one-character names", () => {
        activity.turtles.turtleList = {
            0: { name: "A" },
            1: { name: "A" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain('shortInstrumentName = "A"');
        expect(result).toContain('shortInstrumentName = "Ao"');
        expect(result).not.toContain('shortInstrumentName = ""');
    });

    test("should generate unique non-empty short names for duplicate full instrument names", () => {
        activity.turtles.turtleList = {
            0: { name: "Piano" },
            1: { name: "Piano" },
            2: { name: "Piano" },
            3: { name: "do" },
            4: { name: "do" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"],
            3: ["note"],
            4: ["note"]
        };
        const result = saveLilypondOutput(activity);
        const shortNames = Array.from(
            result.matchAll(/shortInstrumentName = "([^"]*)"/g),
            m => m[1]
        );
        expect(shortNames).toEqual(["Pi", "Pia", "Pian", "do", "dof"]);
        expect(new Set(shortNames).size).toBe(5);
    });

    test("should generate unique non-empty short names for empty or blank instrument names", () => {
        activity.turtles.turtleList = {
            0: { name: "" },
            1: { name: "" },
            2: { name: "   " }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"]
        };
        const result = saveLilypondOutput(activity);
        const shortNames = Array.from(
            result.matchAll(/shortInstrumentName = "([^"]*)"/g),
            m => m[1]
        );
        expect(shortNames).toEqual(["mo", "br", "mol"]);
        expect(shortNames.every(name => name.length > 0)).toBe(true);
        expect(new Set(shortNames).size).toBe(3);

        const origTranslate = global._;
        global._ = jest.fn(() => "");
        try {
            activity.logo.notationOutput = "";
            activity.turtles.turtleList = {
                0: { name: "" },
                1: { name: "" }
            };
            activity.logo.notation.notationStaging = {
                0: ["note"],
                1: ["note"]
            };
            const translatedEmpty = saveLilypondOutput(activity);
            const fallbackShortNames = Array.from(
                translatedEmpty.matchAll(/shortInstrumentName = "([^"]*)"/g),
                m => m[1]
            );
            expect(fallbackShortNames).toEqual(["vo", "voi"]);
            expect(new Set(fallbackShortNames).size).toBe(2);
        } finally {
            global._ = origTranslate;
        }
    });

    test("should reach full instrument name on prefix collisions", () => {
        activity.turtles.turtleList = {
            0: { name: "Capybara" },
            1: { name: "Cat" },
            2: { name: "aa_bb" },
            3: { name: "aa_b" },
            4: { name: "a_b" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"],
            2: ["note"],
            3: ["note"],
            4: ["note"]
        };
        const result = saveLilypondOutput(activity);
        const shortNames = Array.from(
            result.matchAll(/shortInstrumentName = "([^"]*)"/g),
            m => m[1]
        );
        expect(shortNames).toEqual(["Ca", "Cat", "ab", "aab", "a_b"]);
        expect(new Set(shortNames).size).toBe(5);
    });

    test("should run numeric fallback when the complete instrument name is already occupied", () => {
        // Turtle 0 ("a_b") claims short name "ab" via underscore initials.
        // Turtle 1 ("ab") then finds its entire name "ab" already in occupiedShortNames,
        // forcing the numeric fallback loop to append suffix 1 -> "ab1".
        activity.turtles.turtleList = {
            0: { name: "a_b" },
            1: { name: "ab" }
        };
        activity.logo.notation.notationStaging = {
            0: ["note"],
            1: ["note"]
        };
        const result = saveLilypondOutput(activity);
        const shortNames = Array.from(
            result.matchAll(/shortInstrumentName = "([^"]*)"/g),
            m => m[1]
        );
        expect(shortNames).toEqual(["ab", "ab1"]);
        expect(shortNames.every(name => name.length > 0)).toBe(true);
        expect(new Set(shortNames).size).toBe(2);
    });

    test("should spell out digits and drop punctuation in voice identifiers", () => {
        activity.turtles.turtleList = {
            0: { name: "Voice 1" },
            1: { name: "Bob's-flute" }
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("Voiceone = {");
        expect(result).toContain("Bobsflute = {");
        expect(result).toContain('instrumentName = "Voice 1"');
        expect(result).toContain('instrumentName = "Bob\'s-flute"');
        expect(result).toContain("\\VoiceoneVoice\n");
        expect(result).toContain("\\BobsfluteVoice\n");
    });

    test("should give turtles with the same name their own voices", () => {
        activity.turtles.turtleList = {
            0: { name: "Piano" },
            1: { name: "Piano" }
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("Piano = {");
        expect(result).toContain("Pianoone = {");
        expect(result).toContain("\\PianoVoice\n");
        expect(result).toContain("\\PianooneVoice\n");
    });

    test("should list an unnamed turtle under the same voice it was written to", () => {
        activity.turtles.turtleList = {
            0: { name: "start" },
            1: { name: "" }
        };
        const result = saveLilypondOutput(activity);
        expect(result).toContain("brownrat = {");
        expect(result).toContain("\\brownratVoice\n");
        expect(result.match(/\\mouseVoice\n/g)).toHaveLength(1);
    });

    test("should end the last voice with a bar even when every turtle has a drum slot", () => {
        activity.logo.notation.notationDrumStaging = { 0: [], 1: [] };
        const result = saveLilypondOutput(activity);
        expect(result.match(/\\bar "\|\."/g)).toHaveLength(1);
        expect(result).toMatch(/Turtleone = \{\n[^}]*\\bar "\|\."/);
    });

    test("should not add a final bar after a last voice that ends on a repeat", () => {
        activity.logo.notation.notationStaging[1] = [
            "begin repeat",
            [["E4"], 4, 0, null, 0, -1, false]
        ];
        const result = saveLilypondOutput(activity);
        expect(result).toMatch(/Turtleone = \{\n[^}]*\\bar ":\|\." \n\}/);
        expect(result).not.toContain('\\bar "|."');
    });

    test("should keep the final bar when no notes follow the last voice's forever", () => {
        activity.logo.notation.notationStaging[1] = [
            [["E4"], 4, 0, null, 0, -1, false],
            "begin repeat"
        ];
        const result = saveLilypondOutput(activity);
        expect(result).toMatch(/Turtleone = \{\n[^}]*\\bar "\|\."/);
        expect(result).not.toContain(":|.");
    });

    test("should repeat the drum staff along with the voice", () => {
        activity.logo.notation.notationStaging[0] = [
            "begin repeat",
            [["G4"], 4, 0, null, 0, -1, false]
        ];
        activity.logo.notation.notationDrumStaging = {
            0: ["begin repeat", [["sn"], 4, 0, null, 0, -1, false]]
        };
        const result = saveLilypondOutput(activity);
        expect(result).toMatch(/\\drummode \{\n[^}]*\\bar "\.\|:" sn4 \\bar ":\|\." \n\}/);
    });
});

describe("saveLilypondOutput - drum staff numbering", () => {
    const note = pitch => [[pitch], 4, 0, null, 0, -1, false];

    const build = melodicStaves => {
        const notationStaging = {};
        const notationDrumStaging = {};
        const turtleList = {};
        for (let t = 0; t < melodicStaves; t++) {
            notationStaging[t] = [note("G4")];
            notationDrumStaging[t] = [];
            turtleList[t] = { name: "Turtle " + t };
        }
        // One drum part, on the last turtle.
        notationDrumStaging[melodicStaves - 1] = [note("sn")];

        return {
            logo: {
                notation: { notationStaging, notationDrumStaging },
                notationNotes: {},
                notationOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: { inTemperament: "equal" }
            },
            turtles: { turtleList, getTurtle: t => turtleList[t] },
            prepareExport: jest.fn(() => "{}")
        };
    };

    it.each([1, 2, 3])("names the only drum staff drum one above %i melodic staves", n => {
        const result = saveLilypondOutput(build(n));

        expect(result).toContain("drumone = {");
        expect(result).not.toContain("drumtwo");
        expect(result).not.toContain("drumthree");
    });

    it.each([1, 2, 3])("keeps the short name in step above %i melodic staves", n => {
        const result = saveLilypondOutput(build(n));

        expect(result).toContain('shortInstrumentName = "d1"');
    });

    it.each([1, 2, 3])("plays the drum staff as drums in MIDI above %i melodic staves", n => {
        const result = saveLilypondOutput(build(n));

        // "drums" is LilyPond's name for the MIDI percussion channel;
        // "snare drum" is not a LilyPond MIDI instrument.
        expect(result.match(/midiInstrument = "[^"]*"/g)).toEqual([
            ...Array(n).fill('midiInstrument = "acoustic grand"'),
            'midiInstrument = "drums"'
        ]);
    });

    it("plays every drum staff as drums in MIDI when two turtles play drums", () => {
        const activity = build(2);
        activity.logo.notation.notationDrumStaging[0] = [[["sn"], 4, 0, null, 0, -1, false]];
        const result = saveLilypondOutput(activity);

        expect(result).toContain("drumtwo = {");
        expect(result.match(/midiInstrument = "[^"]*"/g)).toEqual([
            'midiInstrument = "acoustic grand"',
            'midiInstrument = "acoustic grand"',
            'midiInstrument = "drums"',
            'midiInstrument = "drums"'
        ]);
    });
});

describe("saveLilypondOutput - turtle that only plays drums", () => {
    const note = pitch => [[pitch], 4, 0, null, 0, -1, false];

    // Turtle 0 plays a melody; turtle 1 plays drum blocks inside notes, which
    // stages a rest for each note and the drum in the drum staging.
    const build = drummerStaging => {
        const turtleList = { 0: { name: "melody" }, 1: { name: "drummer" } };
        return {
            logo: {
                notation: {
                    notationStaging: { 0: [note("C4"), note("D4")], 1: drummerStaging },
                    notationDrumStaging: { 0: [], 1: [note("bd"), note("sn")] }
                },
                notationNotes: {},
                notationOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: { inTemperament: "equal" }
            },
            turtles: { turtleList, getTurtle: t => turtleList[t] },
            prepareExport: jest.fn(() => "{}")
        };
    };
    const staves = result => result.match(/\\new (Drum)?Staff/g);

    it("writes only its drum staff, not a staff of rests", () => {
        const result = saveLilypondOutput(build([note("R"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new DrumStaff"]);
        expect(result).not.toContain("drummer");
        expect(result).toContain("bd4 sn4");
    });

    it("keeps its pitched staff when it also plays notes", () => {
        const result = saveLilypondOutput(build([note("E4"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
        expect(result).toContain("drummerVoice");
    });

    it("keeps its staff of rests when it carries a tempo mark", () => {
        const result = saveLilypondOutput(build(["tempo", 90, 4, note("R"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
        expect(result).toContain("drummerVoice");
    });

    it("keeps its staff of rests when it carries text", () => {
        const result = saveLilypondOutput(build(["markup", "hello", note("R"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
        expect(result).toContain("drummerVoice");
    });

    it.each([
        ["a meter", ["meter", 3, 4], "\\time 3/4"],
        ["a pickup", ["pickup", 4], "\\partial 4"],
        ["swing", ["swing"], "swing"]
    ])("keeps its staff of rests when it carries %s", (_label, command, written) => {
        const result = saveLilypondOutput(build([...command, note("R"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
        expect(result).toContain(written);
    });

    it("keeps its staff of rests when a tempo mark follows a key", () => {
        const result = saveLilypondOutput(
            build(["key", "C", "major", "tempo", 90, 4, note("R"), note("R")])
        );

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
    });

    it("keeps its staff of rests when it carries markdown text", () => {
        const result = saveLilypondOutput(build(["markdown", "hello", note("R"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
    });

    it.each(["crescendo", "decrescendo"])("keeps its staff of rests for a %s hairpin", kind => {
        const result = saveLilypondOutput(
            build([`begin ${kind}`, note("R"), note("R"), `end ${kind}`])
        );

        expect(staves(result)).toEqual(["\\new Staff", "\\new Staff", "\\new DrumStaff"]);
        expect(result).toContain(kind === "crescendo" ? "\\<" : "\\>");
    });

    it("drops its staff of rests when it carries only a slur", () => {
        const result = saveLilypondOutput(build(["begin slur", note("R"), note("R"), "end slur"]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new DrumStaff"]);
    });

    it("drops its staff of rests when a note has no pitches", () => {
        const empty = [[], 4, 0, null, 0, -1, false];
        const result = saveLilypondOutput(build([empty, note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new DrumStaff"]);
    });

    it("drops its staff of rests when its key's mode shares a marker's name", () => {
        const result = saveLilypondOutput(build(["key", "C", "tempo", note("R"), note("R")]));

        expect(staves(result)).toEqual(["\\new Staff", "\\new DrumStaff"]);
    });
});

describe("processLilypondNotes - fractional tuplets", () => {
    const exportNotes = staged => {
        const logo = {
            notationNotes: { 0: "" },
            notation: { notationStaging: { 0: staged } },
            synth: { inTemperament: "equal" }
        };
        processLilypondNotes("", logo, 0);
        return logo.notationNotes[0];
    };

    it("writes the rows examples/test-suite.html stages as plain notes", () => {
        const notes = exportNotes([
            [["G4"], 1, 0, [4.012036108324975, 0.5], 2, -1, false, null],
            [["A4"], 1, 0, [3.988035892323031, 0.5], 1, -1, false, null]
        ]);
        expect(notes).not.toContain("\\tuplet");
        expect(notes.match(/2/g)).toHaveLength(2);
    });

    it("writes what is left of a note at a bar line as a plain note", () => {
        const notes = exportNotes([[["G4"], 1, 0, [625, 1], 128, -1, false, null]]);
        expect(notes).not.toContain("\\tuplet");
    });

    it("writes a note of two whole notes as a breve", () => {
        const notes = exportNotes([[["G4"], 1, 0, [1, 0.5], 1, -1, false, null]]);
        expect(notes).toContain("\\breve");
        expect(notes).not.toContain("\\tuplet");
    });

    it("leaves a whole tuplet alone", () => {
        const triplet = [["G4"], 1, 0, [3, 1], 2, -1, false, null];
        expect(exportNotes([triplet, triplet, triplet])).toContain("\\tuplet");
    });
});

describe("saveLilypondOutput - strict mode and staging preservation", () => {
    it("works when called as a bare function in strict mode", () => {
        "use strict";
        getScaleAndHalfSteps.mockReturnValueOnce([
            ["C", "D♭", "E", "F", "G", "A♭", "B"],
            [1, 3, 1, 2, 1, 3, 1]
        ]);
        const turtleList = [{ name: "start" }];
        const activity = {
            logo: {
                notationNotes: {},
                notation: {
                    notationStaging: {
                        0: ["key", "C", "byzantine", [["C4"], 4, 0, null, 0, -1, false]]
                    },
                    notationDrumStaging: {}
                },
                notationOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: { inTemperament: "equal" }
            },
            turtles: { turtleList, getTurtle: t => turtleList[t] },
            prepareExport: jest.fn(() => "{}")
        };

        const bareSave = saveLilypondOutput;
        const result = bareSave(activity);

        expect(result).toContain("byzantine =");
        expect(global.freygish).toBeUndefined();
    });

    it("does not mutate notationStaging when drum staging is present", () => {
        const turtleList = [{ name: "start" }];
        const originalMelodic = [[["G4"], 4, 0, null, 0, -1, false]];
        const originalDrum = [[["snare drum"], 4, 0, null, 0, -1, false]];
        const activity = {
            logo: {
                notationNotes: {},
                notation: {
                    notationStaging: { 0: originalMelodic },
                    notationDrumStaging: { 0: originalDrum }
                },
                notationOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: { inTemperament: "equal" }
            },
            turtles: { turtleList, getTurtle: t => turtleList[t] },
            prepareExport: jest.fn(() => "{}")
        };

        const first = saveLilypondOutput(activity);
        expect(Object.keys(activity.logo.notation.notationStaging)).toEqual(["0"]);
        expect(activity.logo.notation.notationStaging[0]).toEqual(originalMelodic);

        activity.logo.notationOutput = "";
        activity.logo.notationNotes = {};
        activity.logo.guitarOutputHead = "";
        activity.logo.guitarOutputEnd = "";
        activity.logo.MIDIOutput = "";

        const second = saveLilypondOutput(activity);
        expect(second).toBe(first);
    });
});

describe("processLilypondNotes - custom modes in any key", () => {
    const { getScaleAndHalfSteps: realScaleAndHalfSteps } = jest.requireActual(
        "../utils/musicutils-pitchscale"
    );
    const { NOTESSHARP, NOTENAMES, NOTESTEP } = jest.requireActual("../utils/musicutils-constants");

    beforeEach(() => {
        getScaleAndHalfSteps.mockImplementation(realScaleAndHalfSteps);
        global.NOTESSHARP = NOTESSHARP;
        global.NOTENAMES = NOTENAMES;
        global.NOTESTEP = NOTESTEP;
    });

    afterEach(() => {
        getScaleAndHalfSteps.mockReset();
        delete global.NOTESSHARP;
        delete global.NOTENAMES;
        delete global.NOTESTEP;
    });

    const exportKey = (key, mode) => {
        const lilypond = { freygish: "" };
        const logo = {
            notationNotes: { 0: "" },
            notation: { notationStaging: { 0: ["key", key, mode] } },
            synth: { inTemperament: "equal" }
        };
        processLilypondNotes(lilypond, logo, "0");
        return { notes: logo.notationNotes["0"], modes: lilypond.freygish };
    };

    it("writes a harmonic minor key in a sharp key", () => {
        const { notes, modes } = exportKey("F♯", "harmonic minor");
        expect(notes).toContain("\\key fis \\harmonic_minor");
        expect(modes).toContain(
            "harmonic_minor = #`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,FLAT) (3 . ,NATURAL) (4 . ,NATURAL) (5 . ,FLAT) (6 . ,NATURAL) )"
        );
    });

    it("spells a custom mode with sharps where flats repeat a letter", () => {
        const { notes, modes } = exportKey("G", "chinese");
        expect(notes).toContain("\\key g \\chinese");
        expect(modes).toContain(
            "chinese = #`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,NATURAL) (3 . ,SHARP) (4 . ,NATURAL) (5 . ,NATURAL) (6 . ,NATURAL) )"
        );
    });

    it.each([
        [
            "hungarian",
            "hungarian = #`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,FLAT) (3 . ,SHARP) (4 . ,NATURAL) (5 . ,FLAT) (6 . ,NATURAL) )"
        ],
        [
            "romanian minor",
            "romanian_minor = #`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,FLAT) (3 . ,SHARP) (4 . ,NATURAL) (5 . ,NATURAL) (6 . ,FLAT) )"
        ],
        [
            "enigmatic",
            "enigmatic = #`((0 . ,NATURAL) (1 . ,FLAT) (2 . ,NATURAL) (3 . ,SHARP) (4 . ,SHARP) (5 . ,SHARP) (6 . ,NATURAL) )"
        ]
    ])("spells %s with one letter a step where flats and sharps repeat one", (mode, definition) => {
        const { notes, modes } = exportKey("D", mode);
        expect(notes).toContain("\\key d \\" + mode.replace(/ /g, "_"));
        expect(modes).toContain(definition);
    });

    it.each(["major", "hungarian"])("clears a %s key before a mode that has no key", mode => {
        const logo = {
            notationNotes: { 0: "" },
            notation: {
                notationStaging: {
                    0: ["key", "D", mode, "key", "C", "bebop", "key", "D", "bebop"]
                }
            },
            synth: { inTemperament: "equal" }
        };
        processLilypondNotes({ freygish: "" }, logo, "0");
        // Once: after that there is no key left to clear.
        expect(logo.notationNotes["0"].match(/\\key .*/g)).toEqual([
            "\\key d \\" + mode,
            "\\key c \\major"
        ]);
    });

    it("leaves out the key of a mode that has more than seven notes", () => {
        const { notes, modes } = exportKey("C", "bebop");
        expect(notes).not.toContain("\\key");
        expect(modes).toBe("");
    });

    it.each([
        // C D♭ D E♭ E F G: E would be D, two semitones from its letter.
        ["a step two semitones from its letter", [1, 1, 1, 1, 1, 2, 5]],
        // A 24-EDO mode whose last note lands on the octave in 12-EDO.
        ["its last note on the octave", [4, 4, 2, 4, 4, 5, 1]]
    ])("leaves out the key of a seven-note mode with %s", (_, pattern) => {
        const { MUSICALMODES } = jest.requireActual("../utils/musicutils-modecore");
        MUSICALMODES["seven steps"] = pattern;
        try {
            const { notes, modes } = exportKey("C", "seven steps");
            expect(notes).not.toContain("\\key");
            expect(modes).toBe("");
        } finally {
            delete MUSICALMODES["seven steps"];
        }
    });

    it("defines a custom mode the same way whatever the key", () => {
        for (const mode of [
            "harmonic minor",
            "natural minor",
            "minor pentatonic",
            "whole tone",
            "chinese",
            "hungarian"
        ]) {
            const onC = exportKey("C", mode).modes;
            for (const key of ["F♯", "C♯", "G♯", "D♯", "A♯", "B♭", "G"]) {
                expect(exportKey(key, mode).modes).toBe(onC);
            }
        }
    });

    it("leaves out the key of a saved mode that reaches past the octave in 12-EDO", () => {
        // A 24-EDO mode, as a saved project loads it: in 12-EDO its last note
        // lands one step past B, where there is no note name.
        const { MUSICALMODES } = jest.requireActual("../utils/musicutils-modecore");
        MUSICALMODES["quarter tone"] = [6, 2, 2, 4, 4, 4, 1, 1];
        try {
            const { notes, modes } = exportKey("C", "quarter tone");
            expect(notes).not.toContain("\\key");
            expect(modes).toBe("");
        } finally {
            delete MUSICALMODES["quarter tone"];
        }
    });

    it("writes the steps of a saved mode in its key, whatever its name", () => {
        const { MUSICALMODES } = jest.requireActual("../utils/musicutils-modecore");
        const dorian =
            "#`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,FLAT) (3 . ,NATURAL) (4 . ,NATURAL) (5 . ,NATURAL) (6 . ,FLAT) )";
        // "meter" is a name the header defines.
        for (const name of ["my mode 1", "my-mode!", "meter"]) {
            MUSICALMODES[name] = [2, 1, 2, 2, 2, 1, 2];
            try {
                const { notes, modes } = exportKey("D", name);
                expect(notes).toContain(" \\key d " + dorian + "\n");
                expect(modes).toBe("");
            } finally {
                delete MUSICALMODES[name];
            }
        }
    });

    it("keeps saved modes apart when their names differ only by an underscore", () => {
        const { MUSICALMODES } = jest.requireActual("../utils/musicutils-modecore");
        MUSICALMODES["my mode"] = [2, 2, 1, 2, 2, 1, 2];
        MUSICALMODES["my_mode"] = [2, 1, 2, 2, 1, 3, 1];
        try {
            expect(exportKey("C", "my mode").notes).toContain(
                "\\key c #`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,NATURAL) (3 . ,NATURAL) (4 . ,NATURAL) (5 . ,NATURAL) (6 . ,FLAT) )"
            );
            expect(exportKey("C", "my_mode").notes).toContain(
                "\\key c #`((0 . ,NATURAL) (1 . ,NATURAL) (2 . ,FLAT) (3 . ,NATURAL) (4 . ,NATURAL) (5 . ,FLAT) (6 . ,NATURAL) )"
            );
        } finally {
            delete MUSICALMODES["my mode"];
            delete MUSICALMODES["my_mode"];
        }
    });

    it.each([
        ["B", "b"],
        ["F#", "fis"],
        ["Bb", "bes"],
        ["Bbb", "beses"],
        ["C##", "cisis"],
        ["B♭", "bes"],
        ["B♭♭", "beses"],
        ["C♯♯", "cisis"],
        ["G𝄪", "gisis"],
        ["D𝄫", "deses"],
        ["E♮", "e"]
    ])("formats key %s as LilyPond pitch %s", (inputKey, expectedPitch) => {
        const { notes } = exportKey(inputKey, "major");
        expect(notes).toContain(`\\key ${expectedPitch} \\major`);
    });
});

describe("processLilypondNotes - mixed-duration and equal-duration tuplets", () => {
    const { durationToNoteValue } = require("../utils/musicutils-rhythm");
    const { toFraction: realToFraction } = require("../utils/utils-logic");
    let previousToFraction;

    beforeEach(() => {
        previousToFraction = global.toFraction;
        global.toFraction = realToFraction;
    });

    afterEach(() => {
        global.toFraction = previousToFraction;
    });

    const stageDurations = durations => {
        const pitches = ["C4", "D4", "E4", "F4", "G4", "A4", "B4"];
        return durations.map((d, idx) => {
            const obj = durationToNoteValue(d);
            return [
                [pitches[idx % pitches.length]],
                obj[0],
                obj[1],
                obj[2],
                obj[3],
                -1,
                false,
                null
            ];
        });
    };

    const exportStaged = staged => {
        const logo = {
            notationNotes: { 0: "" },
            notation: { notationStaging: { 0: staged } },
            synth: { inTemperament: "equal" }
        };
        processLilypondNotes("", logo, 0);
        return logo.notationNotes[0];
    };

    test("writes complete mixed-duration triplet [1/3, 1/12, 1/12] with \\tuplet 3/2", () => {
        const output = exportStaged(stageDurations([3, 12, 12]));
        expect(output).toBe("\\meter\n\\tuplet 3/2 { c' 2d' 8e' 8} ");
    });

    test("writes complete mixed-duration triplet [1/3, 1/12, 1/6] with \\tuplet 3/2", () => {
        const output = exportStaged(stageDurations([3, 12, 6]));
        expect(output).toBe("\\meter\n\\tuplet 3/2 { c' 2d' 8e' 4} ");
    });

    test("writes mixed-duration quintuplet [1/5, 1/5, 1/10, 1/10, 1/10] with \\tuplet 5/4", () => {
        const output = exportStaged(stageDurations([5, 5, 10, 10, 10]));
        expect(output).toBe("\\meter\n\\tuplet 5/4 { c' 4d' 4e' 8} \\tuplet 5/4 { f' 8g' 8} ");
    });

    test("writes complete mixed-duration quintuplet [1/5, 1/10, 1/10, 1/5, 1/10] with \\tuplet 5/4", () => {
        const output = exportStaged(stageDurations([5, 10, 10, 5, 10]));
        expect(output).toBe("\\meter\n\\tuplet 5/4 { c' 4d' 8e' 8f' 4g' 8} ");
    });

    test("writes complete mixed-duration quintuplet [1/5, 1/5, 1/5, 1/10, 1/10] with \\tuplet 5/4", () => {
        const output = exportStaged(stageDurations([5, 5, 5, 10, 10]));
        expect(output).toBe("\\meter\n\\tuplet 5/4 { c' 4d' 4e' 4f' 8g' 8} ");
    });

    test("writes complete mixed-duration septuplet [1/7, 1/7, 1/14, 1/14, 1/14, 1/14, 1/7] with \\tuplet 7/4", () => {
        const output = exportStaged(stageDurations([7, 7, 14, 14, 14, 14, 7]));
        expect(output).toBe("\\meter\n\\tuplet 7/4 { c' 4d' 4e' 8f' 8g' 8a' 8b' 4} ");
    });

    test.each([
        ["[1/3, 1/3, 1/3]", [3, 3, 3], "\\tuplet 3/2 { c' 2d' 2e' 2} "],
        ["[1/5 x 5]", [5, 5, 5, 5, 5], "\\tuplet 5/4 { c' 4d' 4e' 4f' 4g' 4} "],
        ["[1/10 x 5]", [10, 10, 10, 10, 10], "\\tuplet 5/4 { c' 8d' 8e' 8f' 8g' 8} "],
        ["[1/7 x 7]", [7, 7, 7, 7, 7, 7, 7], "\\tuplet 7/4 { c' 4d' 4e' 4f' 4g' 4a' 4b' 4} "],
        [
            "[1/14 x 7]",
            [14, 14, 14, 14, 14, 14, 14],
            "\\tuplet 7/4 { c' 8d' 8e' 8f' 8g' 8a' 8b' 8} "
        ]
    ])("preserves equal-duration tuplet %s", (_label, durations, expected) => {
        const output = exportStaged(stageDurations(durations));
        expect(output).toBe("\\meter\n" + expected);
    });

    test("handles normal notes before and after consecutive mixed-duration tuplets", () => {
        const output = exportStaged(stageDurations([4, 3, 12, 6, 8, 5, 10, 10, 5, 10, 2]));
        expect(output).toBe(
            "\\meter\nc'4 \\tuplet 3/2 { d' 2e' 8f' 4} g'8 \\tuplet 5/4 { a' 4b' 8c' 8d' 4e' 8} f'2 "
        );
    });

    test.each([
        ["incomplete mixed triplet [1/6, 1/12]", [6, 12], "\\tuplet 3/2 { c' 4d' 8} "],
        ["incomplete equal triplet [1/6, 1/6, 1/6]", [6, 6, 6], "\\tuplet 3/2 { c' 4d' 4e' 4} "]
    ])("preserves %s", (_label, durations, expected) => {
        const output = exportStaged(stageDurations(durations));
        expect(output).toBe("\\meter\n" + expected);
    });

    test.each([
        [
            "zero total tuplet duration (canceling factors)",
            [
                [["C4"], 1, 0, [3, 1], 2, -1, false, null],
                [["D4"], 1, 0, [3, -2], 2, -1, false, null],
                [["E4"], 1, 0, [3, -2], 2, -1, false, null]
            ]
        ],
        [
            "zero total tuplet duration (product overflow)",
            [
                [["C4"], 1, 0, [3, 1e308], 2, -1, false, null],
                [["D4"], 1, 0, [3, 1e308], 2, -1, false, null],
                [["E4"], 1, 0, [3, 1e308], 2, -1, false, null]
            ]
        ],
        [
            "NaN total tuplet duration",
            [
                [["C4"], 1, 0, [3, 1], 2, -1, false, null],
                [["D4"], 1, 0, [3, NaN], 8, -1, false, null],
                [["E4"], 1, 0, [3, 4], 8, -1, false, null]
            ]
        ],
        [
            "infinite total tuplet duration",
            [
                [["C4"], 1, 0, [3, 1], 2, -1, false, null],
                [["D4"], 1, 0, [3, 0], 8, -1, false, null],
                [["E4"], 1, 0, [3, 4], 8, -1, false, null]
            ]
        ],
        ["zero tuplet numerator", [[["C4"], 1, 0, [0, 1], 2, -1, false, null]]],
        ["negative tuplet numerator", [[["C4"], 1, 0, [-3, 1], 2, -1, false, null]]],
        ["NaN tuplet numerator", [[["C4"], 1, 0, [NaN, 1], 2, -1, false, null]]],
        ["infinite tuplet numerator", [[["C4"], 1, 0, [Infinity, 1], 2, -1, false, null]]],
        ["non-numeric tuplet numerator", [[["C4"], 1, 0, ["3", 1], 2, -1, false, null]]],
        ["zero tuplet denominator factor", [[["C4"], 1, 0, [3, 0], 2, -1, false, null]]],
        ["negative tuplet denominator factor", [[["C4"], 1, 0, [3, -2], 2, -1, false, null]]],
        ["NaN tuplet denominator factor", [[["C4"], 1, 0, [3, NaN], 2, -1, false, null]]],
        ["infinite tuplet denominator factor", [[["C4"], 1, 0, [3, Infinity], 2, -1, false, null]]],
        ["non-numeric tuplet denominator factor", [[["C4"], 1, 0, [3, "2"], 2, -1, false, null]]],
        ["truncated tuplet tuple", [[["C4"], 1, 0, [3], 2, -1, false, null]]],
        ["non-array tuplet value", [[["C4"], 1, 0, "triplet", 2, -1, false, null]]],
        [
            "complete tuplet with zero roundDown duration",
            [
                [["C4"], 1, 0, [3, 1], 0, -1, false, null],
                [["D4"], 1, 0, [3, 4], 8, -1, false, null],
                [["E4"], 1, 0, [3, 4], 8, -1, false, null]
            ]
        ],
        [
            "complete tuplet with NaN roundDown duration",
            [
                [["C4"], 1, 0, [3, 1], NaN, -1, false, null],
                [["D4"], 1, 0, [3, 4], 8, -1, false, null],
                [["E4"], 1, 0, [3, 4], 8, -1, false, null]
            ]
        ],
        [
            "incomplete tuplet with NaN roundDown duration",
            [[["C4"], 1, 0, [3, 1], NaN, -1, false, null]]
        ],
        [
            "incomplete tuplet with zero roundDown under real toFraction",
            [[["C4"], 1, 0, [3, 2], 0, -1, false, null]]
        ]
    ])(
        "rejects malformed tuplet (%s) with a controlled error and emits no invalid ratio",
        (_label, malformed) => {
            const staged = [[["G4"], 4, 0, null, 0, -1, false, null], ...malformed];
            const logo = {
                notationNotes: { 0: "" },
                notation: { notationStaging: { 0: staged } },
                synth: { inTemperament: "equal" }
            };

            expect(() => processLilypondNotes("", logo, 0)).toThrow(
                /Invalid tuplet (duration|fraction) in LilyPond export\./
            );
            expect(logo.notationNotes[0]).toBe("");
            expect(logo.notationNotes[0]).not.toMatch(/\\tuplet\s+(?:0\/|NaN|Infinity|-)/);
        }
    );

    test("saveLilypondOutput rejects malformed tuplets cleanly without corrupting output or breaking subsequent exports", () => {
        const turtleList = [{ name: "start" }, { name: "flute" }];
        const initialPrefix = "% preserved header\n";
        const invalidActivity = {
            logo: {
                notation: {
                    notationStaging: {
                        0: [[["C4"], 4, 0, null, 0, -1, false, null]],
                        1: [
                            [["C4"], 1, 0, [3, 1], 2, -1, false, null],
                            [["D4"], 1, 0, [3, 0], 8, -1, false, null],
                            [["E4"], 1, 0, [3, 4], 8, -1, false, null]
                        ]
                    },
                    notationDrumStaging: {}
                },
                notationNotes: {},
                notationOutput: initialPrefix,
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: { inTemperament: "equal" }
            },
            turtles: { turtleList, getTurtle: t => turtleList[t] },
            prepareExport: jest.fn(() => "{}")
        };

        expect(() => saveLilypondOutput(invalidActivity)).toThrow(
            /Invalid tuplet duration in LilyPond export\./
        );
        expect(invalidActivity.logo.notationOutput).toBe(initialPrefix);
        expect(invalidActivity.logo.notationOutput).not.toContain("\\tuplet 0/1");

        invalidActivity.logo.notation.notationStaging = {
            0: stageDurations([3, 12, 12])
        };

        const recoveredResult = saveLilypondOutput(invalidActivity);
        expect(recoveredResult.startsWith(initialPrefix)).toBe(true);
        expect(recoveredResult).toContain("\\tuplet 3/2 { c' 2d' 8e' 8}");
    });

    test.each([
        ["[1/12, 1/12, 1/3]", [12, 12, 3], "\\tuplet 3/2 { c' 8d' 8e' 2} "],
        ["[1/12, 1/3, 1/12]", [12, 3, 12], "\\tuplet 3/2 { c' 8d' 2e' 8} "],
        ["[1/6, 1/6, 1/3]", [6, 6, 3], "\\tuplet 3/2 { c' 4d' 4e' 2} "],
        [
            "[1/10, 1/5, 1/10, 1/5, 1/10]",
            [10, 5, 10, 5, 10],
            "\\tuplet 5/4 { c' 8d' 4e' 8f' 4g' 8} "
        ]
    ])("writes reordered mixed-duration tuplet %s accurately", (_label, durations, expected) => {
        const output = exportStaged(stageDurations(durations));
        expect(output).toBe("\\meter\n" + expected);
    });

    test("handles empty staging array without throwing or emitting tuplets", () => {
        const output = exportStaged([]);
        expect(output).toBe("\\meter\n");
    });
});

describe("global scope compatibility", () => {
    test("loads alongside musicutils-modecore.js without redeclaring isBuiltInMode", () => {
        const fs = require("fs");
        const path = require("path");
        const vm = require("vm");

        const modeCoreSource = fs.readFileSync(
            path.join(__dirname, "..", "utils", "musicutils-modecore.js"),
            "utf8"
        );
        const lilypondSource = fs.readFileSync(path.join(__dirname, "..", "lilypond.js"), "utf8");

        const context = vm.createContext({
            console,
            setTimeout,
            clearTimeout,
            TextEncoder,
            document: { createElement: () => ({}) },
            btoa: str => Buffer.from(str, "binary").toString("base64")
        });
        context.window = context;

        expect(() => {
            vm.runInContext(modeCoreSource, context, { filename: "musicutils-modecore.js" });
            vm.runInContext(lilypondSource, context, { filename: "lilypond.js" });
        }).not.toThrow();
    });
});

describe("LilyPond escaping and validation (#12100)", () => {
    const makeNote = () => [["C4"], 4, 0, null, 0, -1, false];

    const makeLogo = (staging, inTemperament = "12-EDO") => ({
        notation: { notationStaging: { 0: staging } },
        notationNotes: {},
        synth: { inTemperament }
    });

    test("neutralizes %} inside embedded project JSON while keeping it losslessly parseable", () => {
        const payload = [
            ["text", { value: "%} #(display 42) %{" }],
            ["text", { value: "%%} \\%} %{ %}" }],
            ["%}", 1]
        ];
        const turtleList = { 0: { name: "mouse" } };
        const activity = {
            logo: {
                notation: {
                    notationStaging: { 0: [makeNote()] },
                    notationDrumStaging: {}
                },
                notationNotes: {},
                notationOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                MIDIOutput: "",
                synth: { inTemperament: "12-EDO" }
            },
            turtles: { turtleList, getTurtle: t => turtleList[t] },
            prepareExport: () => JSON.stringify(payload)
        };

        const output = saveLilypondOutput(activity);
        const start = output.lastIndexOf("%{\n\n") + 4;
        const end = output.lastIndexOf("\n%}");
        const embedded = output.slice(start, end);

        expect(embedded).not.toContain("%}");
        expect(JSON.parse(embedded)).toEqual(payload);
    });

    test("keeps non-12-EDO custom mode comments on a single line", () => {
        const prevGetCurrentEDO = global.getCurrentEDO;
        global.getCurrentEDO = () => 19;
        try {
            const logo = makeLogo(
                ["key", "C", "custom\r\n#(display 42)\u2028\u2029\u0085%", makeNote()],
                "19-EDO"
            );
            processLilypondNotes({ freygish: "" }, logo, "0");

            const commentLine = logo.notationNotes["0"]
                .split("\n")
                .find(line => line.startsWith("% Custom mode"));
            expect(commentLine).toBe(
                '% Custom mode "custom #(display 42) %" not supported in 19-EDO'
            );
            expect(logo.notationNotes["0"]).not.toContain("\n#(display 42)");
        } finally {
            global.getCurrentEDO = prevGetCurrentEDO;
        }
    });

    test.each([
        'c\n\\version "2.18.2"\n%',
        'c\\include "/etc/passwd"',
        "c #(display 42)",
        "h",
        "",
        null,
        undefined
    ])("omits invalid key pitch %p without emitting injected directives", badKey => {
        const logo = makeLogo(["key", badKey, "major", makeNote()]);
        processLilypondNotes({ freygish: "" }, logo, "0");

        expect(logo.notationNotes["0"]).not.toContain("\\key");
        expect(logo.notationNotes["0"]).not.toContain("version");
        expect(logo.notationNotes["0"]).not.toContain("include");
        expect(logo.notationNotes["0"]).not.toContain("display");
    });

    test("resets to C major when an invalid key follows a valid key", () => {
        const logo = makeLogo([
            "key",
            "G",
            "major",
            makeNote(),
            "key",
            'c\n\\version "2.18.2"\n%',
            "major",
            makeNote()
        ]);
        processLilypondNotes({ freygish: "" }, logo, "0");

        expect(logo.notationNotes["0"].match(/\\key .*/g)).toEqual([
            "\\key g \\major",
            "\\key c \\major"
        ]);
    });

    test.each([
        ["4/4\n#(display 42)\n%", "4"],
        ["4", "4\n#(display 42)\n%"],
        ["0", "4"],
        ["4", "0"],
        ["-3", "4"],
        ["3.5", "4"],
        ["1e5", "4"],
        [Number.MAX_SAFE_INTEGER + 1, 4],
        [4, Number.MAX_SAFE_INTEGER + 1],
        [String(Number.MAX_SAFE_INTEGER + 1), "4"],
        ["4", String(Number.MAX_SAFE_INTEGER + 1)],
        [true, 4],
        [4, null],
        [NaN, 4]
    ])("omits invalid meter %p/%p while keeping following notes", (num, den) => {
        const logo = makeLogo(["meter", num, den, makeNote()]);
        processLilypondNotes({ freygish: "" }, logo, "0");

        expect(logo.notationNotes["0"]).toBe("\\meter\nc'4 ");
    });

    test("accepts numeric and digit-string meters", () => {
        const maxSafe = Number.MAX_SAFE_INTEGER;
        const logo = makeLogo([
            "meter",
            3,
            4,
            makeNote(),
            "meter",
            " 6 ",
            "08",
            makeNote(),
            "meter",
            maxSafe,
            4,
            makeNote(),
            "meter",
            4,
            String(maxSafe),
            makeNote()
        ]);
        processLilypondNotes({ freygish: "" }, logo, "0");

        expect(logo.notationNotes["0"]).toContain(" \\time 3/4\n");
        expect(logo.notationNotes["0"]).toContain(" \\time 6/8\n");
        expect(logo.notationNotes["0"]).toContain(` \\time ${maxSafe}/4\n`);
        expect(logo.notationNotes["0"]).toContain(` \\time 4/${maxSafe}\n`);
    });
});
