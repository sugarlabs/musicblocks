/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

const saveMxmlOutput = require("../mxml");
const { frequencyToPitch } = require("../utils/musicutils");
global.frequencyToPitch = frequencyToPitch;
global.getMidiDrum = () => ({ "snare drum": 38, "kick drum": 36 });
global.MIDI_INSTRUMENTS = require("../utils/musicutils-constants").MIDI_INSTRUMENTS;

describe("saveMxmlOutput", () => {
    it("preserves the violin instrument in pitched MusicXML", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [[["C4"], 4, 0, null, null, false, false, null, "violin"]]
                }
            }
        });

        expect(output).toContain("<instrument-name>violin</instrument-name>");
        expect(output).toContain("<midi-program>41</midi-program>");
        expect(output).toContain('<instrument id="P1-I1"/>');
        expect(output).toContain("<step>C</step>");
    });

    it("exports a drum-only note as unpitched percussion rather than only a rest", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: { 0: [[["R"], 4, 0, null, null, false, false, ["snare drum"]]] }
            }
        });

        expect(output).toContain('<score-part id="D1">');
        expect(output).toContain('<part id="D1">');
        expect(output).not.toContain('<part id="P1">');
        expect(output).toContain("<sign>percussion</sign>");
        expect(output).toContain("<instrument-name>snare drum</instrument-name>");
        expect(output).toContain("<midi-unpitched>39</midi-unpitched>");
        expect(output).toMatch(
            /<\/unpitched>\s*<duration>8<\/duration>\s*<instrument id="D1-X1"\/>/
        );
    });

    it("writes instrument after each tie in a barline-split drum note", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        [["C4"], 4, 0, null, null, false, false, null],
                        [["C4"], 4, 0, null, null, false, false, null],
                        [["C4"], 2, 0, null, null, false, false, ["snare drum"]],
                        "tie",
                        [["C4"], 2, 0, null, null, false, false, ["snare drum"]]
                    ]
                }
            }
        });
        const percussion = output.split('<part id="D1">')[1].split("</part>")[0];

        expect(percussion).toMatch(
            /<\/unpitched>\s*<duration>16<\/duration>\s*<tie type="start"\/>\s*<instrument id="D1-X1"\/>/
        );
        expect(percussion).toMatch(
            /<\/unpitched>\s*<duration>16<\/duration>\s*<tie type="stop"\/>\s*<instrument id="D1-X1"\/>/
        );
        expect(percussion).toContain('<measure number="2">');
    });

    it("keeps pitched notes and sequential drum identities in separate aligned parts", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        [["C4"], 4, 0, null, null, false, false, ["snare drum"]],
                        [["D4"], 4, 0, null, null, false, false, ["kick drum"]]
                    ]
                }
            }
        });

        const pitched = output.split('<part id="P1">')[1].split("</part>")[0];
        const percussion = output.split('<part id="D1">')[1].split("</part>")[0];
        expect(pitched).toContain("<step>C</step>");
        expect(pitched).toContain("<step>D</step>");
        expect(pitched).not.toContain("<unpitched>");
        expect(percussion.match(/<unpitched>/g)).toHaveLength(2);
        expect(percussion).toContain('<instrument id="D1-X1"/>');
        expect(percussion).toContain('<instrument id="D1-X2"/>');
        expect(output).toContain("<midi-unpitched>37</midi-unpitched>");
        expect(output.indexOf('<score-instrument id="D1-X2">')).toBeLessThan(
            output.indexOf('<midi-instrument id="D1-X1">')
        );
    });

    it("writes every drum in a note as one chord in the percussion part", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        [["R"], 4, 0, null, null, false, false, ["kick drum", "snare drum"]],
                        [["R"], 4, 0, null, null, false, false, ["kick drum"]]
                    ]
                }
            }
        });
        const percussion = output.split('<part id="D1">')[1].split("</part>")[0];

        expect(output).toContain("<instrument-name>kick drum</instrument-name>");
        expect(output).toContain("<instrument-name>snare drum</instrument-name>");
        expect(percussion.match(/<unpitched>/g)).toHaveLength(3);
        expect(percussion.match(/<chord\/>/g)).toHaveLength(1);
        expect(percussion).toMatch(
            /<chord\/>\s*<unpitched>[\s\S]*?<\/unpitched>\s*<duration>8<\/duration>\s*<instrument id="D1-X2"\/>/
        );
    });

    it("keeps a silent interval before a later drum hit", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        [["R"], 4, 0, null, null, false, false, null],
                        [["R"], 4, 0, null, null, false, false, ["snare drum"]]
                    ]
                }
            }
        });
        const percussion = output.split('<part id="D1">')[1].split("</part>")[0];

        expect(percussion).toMatch(/<rest\/>\s*<duration>8<\/duration>/);
        expect(percussion).toMatch(/<\/unpitched>\s*<duration>8<\/duration>/);
    });

    it("exports an unmapped custom drum without an invalid MIDI assignment", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [[["R"], 4, 0, null, null, false, false, ["https://example.org/#12&x"]]]
                }
            }
        });

        expect(output).toContain("<unpitched>");
        expect(output).toContain("<instrument-name>Percussion</instrument-name>");
        expect(output).not.toContain("<midi-unpitched>");
        expect(output).not.toContain("example.org");
    });

    it.each([
        [445, "A", "<alter>0.196</alter>"],
        [470, "B", "<alter>-0.858</alter>"],
        [440, "A", null]
    ])("should export numeric frequency %s as a valid pitch", (frequency, step, alter) => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[[frequency], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain(`<step>${step}</step>`);
        expect(output).toContain("<octave>4</octave>");
        if (alter === null) {
            expect(output).not.toContain("<alter>");
        } else {
            expect(output).toContain(alter);
        }
        expect(output).not.toContain("undefined");
    });

    it("should return a valid XML string for a basic input", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C"], 4, 0]],
                    1: []
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<?xml version='1.0' encoding='UTF-8'?>");
        expect(output).toContain('<score-partwise version="3.1">');
        expect(output).toContain("<part-list>");
        expect(output).toContain('<score-part id="P1">');
        expect(output).toContain('<part id="P1">');
    });

    it("should export crescendo marks and stop them correctly", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: ["begin crescendo", [["C4"], 4, 0], "end crescendo"]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<wedge type="crescendo"/>');
        expect(output).toContain('<wedge type="stop"/>');
    });

    it("should express a quarter note using divisions per quarter note", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);
        const divisions = Number(output.match(/<divisions>(\d+)<\/divisions>/)[1]);
        const duration = Number(output.match(/<duration>(\d+)<\/duration>/)[1]);

        expect(duration / divisions).toBe(1);
    });

    it("should handle multiple voices", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        [["C"], 4, 0],
                        [["D"], 4, 0]
                    ],
                    1: [
                        [["E"], 4, 0],
                        [["F"], 4, 0]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<score-part id="P1">');
        expect(output).toContain('<score-part id="P2">');
        expect(output).toContain('<part id="P1">');
        expect(output).toContain('<part id="P2">');
        expect(output).toContain("<step>C</step>");
        expect(output).toContain("<step>E</step>");
    });

    it("should ignore specified elements", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: ["voice one", [["C"], 4, 0], "voice two"]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).not.toContain("voice one");
        expect(output).not.toContain("voice two");
        expect(output).toContain("<step>C</step>");
    });

    it("should handle tempo changes", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: ["tempo", 120, 4, [["C"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<sound tempo="120"/>');
        expect(output).toContain("<step>C</step>");
    });

    it("should handle meter changes", () => {
        const quarterNote = [["C4"], 4, 0];
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        quarterNote,
                        quarterNote,
                        quarterNote,
                        quarterNote,
                        "meter",
                        3,
                        4,
                        quarterNote
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<beats>3</beats>");
        expect(output).toContain("<beat-type>4</beat-type>");
        expect(output.match(/<divisions>8<\/divisions>/g)).toHaveLength(2);
    });

    it("should handle crescendo and decrescendo markings", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        "begin crescendo",
                        [["C"], 4, 0],
                        "end crescendo",
                        "begin decrescendo",
                        [["D"], 4, 0],
                        "end decrescendo"
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<wedge type="crescendo"/>');
        expect(output).toContain('<wedge type="diminuendo"/>');
        expect(output).toContain('<wedge type="stop"/>');
        expect(output).toContain("<step>C</step>");
        expect(output).toContain("<step>D</step>");
    });

    it("should handle tied notes", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C"], 4, 0], "tie", [["C"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<tie type="start"/>');
        expect(output).toContain('<tie type="stop"/>');
    });

    it("writes no tie between rests, or from a note to a rest", () => {
        const rest = [["R"], 4, 0];
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [rest, "tie", rest, [["C"], 4, 0], "tie", rest, [["E"], 4, 0]]
                }
            }
        });

        expect(output).not.toContain("<tie ");
        expect(output).not.toContain("<tied ");

        const empty = [[], 4, 0];
        const withEmptyRests = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [empty, "tie", [["C"], 4, 0], "tie", empty, [["E"], 4, 0]]
                }
            }
        });

        expect(withEmptyRests).not.toContain("<tie ");
        expect(withEmptyRests).not.toContain("<tied ");
        expect(withEmptyRests.match(/<rest\/>/g)).toHaveLength(2);
        expect(withEmptyRests).toContain("<step>C</step>");
        expect(withEmptyRests).toContain("<step>E</step>");
    });

    it("keeps the drum tie of tied Set Drum notes, which are rests in the melody", () => {
        const setDrumNote = [["R"], 4, 0, null, null, -1, false, ["snare drum"]];
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        setDrumNote,
                        "tie",
                        setDrumNote,
                        [["E4"], 4, 0, null, null, -1, false, null]
                    ]
                }
            }
        });
        const [melody, percussion] = output.split('<part id="D1">');

        expect(melody).not.toContain("<tie ");
        expect(percussion).toContain('<tie type="start"/>');
        expect(percussion).toContain('<tie type="stop"/>');
    });

    it("should compute duration correctly for a single-dotted note (base * 1.5)", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 4, 1]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        // Quarter note (32 / 4 = 8 divisions) with one dot: 8 * 1.5 = 12.
        expect(output).toContain("<duration>12</duration>");
        expect(output).toContain("<step>C</step>");
        expect(output).toContain("<octave>4</octave>");
    });

    it("should compute duration correctly for a double-dotted note (base * 1.75, not base * 2.25)", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 4, 2]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        // Quarter note (32 / 4 = 8 divisions) with two dots: 8 * 1.75 = 14.
        // A naive loop that multiplies by 1.5 per dot instead yields 8 * 2.25 = 18.
        expect(output).toContain("<duration>14</duration>");
        expect(output).not.toContain("<duration>18</duration>");
    });

    it("should account for double-dotted duration when deciding measure breaks", () => {
        // Two double-dotted quarter notes at 14 divisions each total 28, which
        // fits in one 32-division measure. With the old, inflated duration (18
        // each, 36 total), the second note would overflow the measure and force
        // a premature break into a second measure.
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        [["C4"], 4, 2],
                        [["D4"], 4, 2]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);
        const measureCount = (output.match(/<measure /g) || []).length;

        expect(measureCount).toBe(1);
    });

    it("should compute an exact duration for a tuplet note instead of a full measure", () => {
        // durationToNoteValue()'s tuplet fallback for an eighth-note triplet (3 in the
        // space of 2 eighths) returns [1, 0, [3, 4], 8], which notation.js stores as
        // this staging entry. Before the fix, mxml.js read the sentinel noteValue (1)
        // and dotCount (0) as if they were real, giving 32 / 1 = 32 divisions -- a
        // whole 4/4 measure for a single triplet eighth note.
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 1, 0, [3, 4], 8]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).not.toContain("<duration>32</duration>");
        // The internal divisions-per-whole-note resolution scales to 96, which MusicXML
        // represents as 24 divisions per quarter note (96 / 4 = 24). The exact duration remains 8.
        expect(output).toContain("<divisions>24</divisions>");
        expect(output).toContain("<duration>8</duration>");
        expect(output).toContain("<step>C</step>");
        expect(output).toContain("<octave>4</octave>");
    });

    it("should still fall back to rounding when a tuplet ratio can't be represented exactly", () => {
        // A tuplet whose actualNotes/roundDown combination can't reduce to a whole
        // division count even at the scaled resolution still gets a sane, rounded
        // <duration> rather than a fractional or wildly incorrect one. This only
        // matters for note values finer than this file otherwise supports (roundDown
        // above 32), which is already a pre-existing limitation of the plain,
        // non-tuplet path (e.g. a dotted 128th note isn't exact either).
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 1, 0, [3, 128], 128]]
                }
            }
        };

        const output = saveMxmlOutput(logo);
        const duration = Number(output.match(/<duration>(\d+)<\/duration>/)[1]);

        expect(Number.isInteger(duration)).toBe(true);
        expect(duration).toBeGreaterThan(0);
    });

    it("writes triplet 128th notes at their true length", () => {
        const triplet128th = pitch => [[pitch], 1, 0, [3, 64], 128, false, false, null, null];
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        triplet128th("C4"),
                        triplet128th("D4"),
                        triplet128th("E4"),
                        [["F4"], 4, 0, null, null, false, false, null, null]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);
        const divisions = Number(output.match(/<divisions>(\d+)<\/divisions>/)[1]);
        const durations = [...output.matchAll(/<duration>(\d+)<\/duration>/g)].map(m =>
            Number(m[1])
        );

        expect(durations).toHaveLength(4);
        durations.slice(0, 3).forEach(duration => {
            expect(duration * 48).toBe(divisions);
        });
        expect(durations[3]).toBe(divisions);
    });

    it("should scale divisions to satisfy every distinct tuplet ratio in a voice", () => {
        // A note reducing to a 3:2 tuplet and one reducing to a 5:2 tuplet in the same
        // voice both need to divide the voice's divisions-per-whole-note evenly;
        // scaling by their LCM (15) rather than just one of them keeps both exact.
        // MusicXML divisions element expresses divisions per quarter note (480 / 4 = 120).
        const tripletEighth = [["C4"], 1, 0, [3, 4], 8];
        const quintupletEighth = [["D4"], 1, 0, [5, 4], 8];
        const logo = {
            notation: {
                notationStaging: {
                    0: [tripletEighth, quintupletEighth]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<divisions>120</divisions>");
        // Triplet (3:2): (480 / 8) * (2 / 3) = 40. "Quintuplet" (5:2): (480 / 8) * (2 / 5) = 24.
        expect(output).toContain("<duration>40</duration>");
        expect(output).toContain("<duration>24</duration>");
    });

    it("keeps the grid bounded when staging carries huge tuplet factors", () => {
        // Linus-and-Lucy stages these: durations from floating-point arithmetic factor into
        // large primes, and the LCM of the three alone is about 1.6e11 divisions per whole
        // note. Taking it whole wrote <duration> values far past what readers accept.
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        [["C4"], 8, 0, null, null],
                        [["D4"], 1, 0, [5153, 1], 4096],
                        [["E4"], 1, 0, [5159, 1], 4096],
                        [["F4"], 1, 0, [6213, 1], 8192]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);
        const divisions = Number(output.match(/<divisions>(\d+)<\/divisions>/)[1]);
        const durations = [...output.matchAll(/<duration>([^<]*)<\/duration>/g)].map(m => m[1]);

        expect(divisions * 4).toBeLessThanOrEqual(2 ** 20);
        expect(durations.length).toBeGreaterThan(0);
        durations.forEach(d => expect(d).toMatch(/^[1-9]\d*$/));
    });

    it("writes a fractional tuplet factor as a plain note with a rounded duration", () => {
        // Bartok-fib-color stages [13.333333333333334, 0.5]: not a tuplet MusicXML can write,
        // and _gcd on it never settled. It becomes a plain note on the grid.
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 1, 0, [13.333333333333334, 0.5], 8]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).not.toContain("<time-modification>");
        expect(output).not.toMatch(/NaN|Infinity/);
        output
            .match(/<duration>([^<]*)<\/duration>/g)
            .forEach(d => expect(d).toMatch(/<duration>[1-9]\d*<\/duration>/));
    });

    it("does not build a zero grid from a zero tuplet factor", () => {
        const logo = { notation: { notationStaging: { 0: [[["C4"], 1, 0, [0, 1], 4]] } } };
        const output = saveMxmlOutput(logo);

        expect(output).not.toContain("<divisions>0</divisions>");
        expect(output).toMatch(/<duration>[1-9]\d*<\/duration>/);
    });

    it("keeps a NaN tuplet factor out of <duration>", () => {
        const logo = { notation: { notationStaging: { 0: [[["C4"], 1, 0, [NaN, 1], 4]] } } };
        const output = saveMxmlOutput(logo);

        expect(output).not.toMatch(/NaN|Infinity/);
        // Falls back to the staged quarter note: 32 divisions per whole note / 4.
        expect(output).toContain("<duration>8</duration>");
    });

    it("fills measures with the rounded durations it writes", () => {
        // The 5153 tuplet sets the grid to 32 * 5153 = 164896 divisions per whole note, which is
        // one 4/4 measure. The 5159 tuplet can't join it (it would pass the cap), so each of those
        // notes is written as round(164896 / 5159) = 32 divisions instead of 31.96. The
        // written lengths, 32 + 5153 * 32 = 164928, overflow the measure, so a second one
        // must start; counted at the exact length they would not.
        const first = [["C4"], 1, 0, [5153, 1], 4096];
        const rest = Array.from({ length: 5153 }, () => [["D4"], 1, 0, [5159, 1], 4096]);
        const logo = { notation: { notationStaging: { 0: [first, ...rest] } } };
        const output = saveMxmlOutput(logo);

        expect(output).toContain("<divisions>41224</divisions>");
        expect(output).toContain('<measure number="2"');
    });

    it("should emit time-modification with the reduced actual/normal notes ratio for a tuplet note", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 1, 0, [3, 4], 8]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<time-modification>");
        expect(output).toContain("<actual-notes>3</actual-notes>");
        expect(output).toContain("<normal-notes>2</normal-notes>");
    });

    it("should not emit time-modification for a plain, non-tuplet note", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).not.toContain("<time-modification>");
    });

    it("should keep measure-break accounting exact across a full run of tuplet notes", () => {
        // Three eighth-note triplets (3-in-the-space-of-2) followed by six plain eighth
        // notes together total exactly 8 eighth notes -- one full 4/4 measure. Rounding
        // each triplet note's <duration> to 3 (instead of the exact 2.667) would drift
        // the running total by a whole division per triplet if measure-break accounting
        // used the rounded value, forcing a spurious extra measure for the last note.
        const tripletEighth = [["C4"], 1, 0, [3, 4], 8];
        const plainEighth = [["D4"], 8, 0];
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        tripletEighth,
                        tripletEighth,
                        tripletEighth,
                        plainEighth,
                        plainEighth,
                        plainEighth,
                        plainEighth,
                        plainEighth,
                        plainEighth
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);
        const measureCount = (output.match(/<measure /g) || []).length;

        expect(measureCount).toBe(1);
    });

    it("should normalize part numbers when first active voice is not voice 0", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [],
                    1: [],
                    2: [[["C"], 4, 0]],
                    4: [[["E"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<score-part id="P1">');
        expect(output).toContain("<part-name> Voice #1 </part-name>");
        expect(output).toContain('<part id="P1">');
        expect(output).toContain('<score-part id="P2">');
        expect(output).toContain("<part-name> Voice #2 </part-name>");
        expect(output).toContain('<part id="P2">');
        expect(output).not.toContain('id="P0"');
        expect(output).not.toContain('id="P3"');
    });

    it("should handle 10 or more voices without digit truncation bugs", () => {
        const staging = {};
        for (let i = 0; i < 12; i++) {
            staging[i] = [[["C"], 4, 0]];
        }
        const logo = {
            notation: {
                notationStaging: staging
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<score-part id="P1">');
        expect(output).toContain('<score-part id="P10">');
        expect(output).toContain("<part-name> Voice #10 </part-name>");
        expect(output).toContain('<part id="P10">');
        expect(output).toContain('<score-part id="P11">');
        expect(output).toContain("<part-name> Voice #11 </part-name>");
        expect(output).toContain('<part id="P11">');
        expect(output).toContain('<score-part id="P12">');
        expect(output).toContain("<part-name> Voice #12 </part-name>");
        expect(output).toContain('<part id="P12">');
        // Ensure no corruptions like P100 or P00
        expect(output).not.toContain('id="P0');
        expect(output).not.toContain("Voice #0");
    });

    it("should handle empty notation staging gracefully by emitting a valid empty part", () => {
        const logo = {
            notation: {
                notationStaging: {}
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<?xml version='1.0' encoding='UTF-8'?>");
        expect(output).toContain('<score-partwise version="3.1">');
        expect(output).toContain("<part-list>");
        expect(output).toContain('<score-part id="P1">');
        expect(output).toContain("<part-name> Voice #1 </part-name>");
        expect(output).toContain("</part-list>");
        expect(output).toContain('<part id="P1">');
        expect(output).toContain('<measure number="1">');
        expect(output).toContain("<divisions>8</divisions>");
        expect(output).toContain("<barline>");
        expect(output).toContain("</measure>");
        expect(output).toContain("</part>");
        expect(output).toContain("</score-partwise>");
    });

    it("should handle rests, chords, accidentals, dotted notes, and staccato", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        // Rest note
                        [["R4"], 4, 0],
                        // Sharp and Flat accidentals in a chord with dot and staccato
                        [["C\u266F4", "D\u266d4"], 4, 1, null, null, null, true]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<rest/>");
        expect(output).toContain("<chord/>");
        expect(output).toContain("<alter>1</alter>");
        expect(output).toContain("<alter>-1</alter>");
        expect(output).toContain('<staccato placement="below"/>');
        expect(output).toContain("<duration>12</duration>"); // 8 + 4 for dotted quarter
    });

    it("should handle slurs and key signature tokens", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        "key",
                        "C",
                        "major",
                        "begin slur",
                        [["C4"], 4, 0],
                        [["D4"], 4, 0],
                        "end slur"
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<slur type="start"/>');
        expect(output).toContain('<slur type="stop"/>');
    });

    it("should handle measure overflow, barline, meter change across measures, and mid-measure tempo", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        // Measure 1 notes filling 32 divisions
                        [["C4"], 1, 0], // dur = 32
                        // Measure 2 note without meter change
                        [["D4"], 1, 0], // dur = 32
                        // Meter change for measure 3
                        "meter",
                        3,
                        4,
                        // Measure 3 note with tempo change inside measure
                        [["E4"], 4, 0], // dur = 8
                        "tempo",
                        140,
                        4,
                        [["F4"], 4, 0]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<measure number="1">');
        expect(output).toContain('<measure number="2">');
        expect(output).toContain('<measure number="3">');
        expect(output).toContain("<barline>");
        expect(output).toContain("<bar-style>light-heavy</bar-style>");
        expect(output).toContain('<sound tempo="140"/>');
        expect(output).toContain("<beats>3</beats>");
    });

    it("should ignore voices that contain only control tokens and no note entries", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: ["voice one", "tempo", 120, 4, "key", "C", "major"],
                    1: [[["C4"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain('<score-part id="P1">');
        expect(output).toContain("<part-name> Voice #1 </part-name>");
        expect(output).toContain('<part id="P1">');
        expect(output).not.toContain('<score-part id="P2">');
        expect(output).not.toContain('<part id="P2">');
    });

    it("should emit divisions per quarter note (8) for standard non-tuplet notes", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [[["C4"], 4, 0]]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        expect(output).toContain("<divisions>8</divisions>");
        expect(output).toContain("<duration>8</duration>");
    });

    it("should maintain divisions per quarter note (8) and correct measure boundaries on meter change", () => {
        const logo = {
            notation: {
                notationStaging: {
                    0: [
                        "meter",
                        3,
                        4,
                        [["C4"], 4, 0],
                        [["D4"], 4, 0],
                        [["E4"], 4, 0],
                        [["F4"], 4, 0]
                    ]
                }
            }
        };

        const output = saveMxmlOutput(logo);

        const measures = output.match(/<measure[\s\S]*?<\/measure>/g) || [];
        expect(measures).toHaveLength(2);

        const [measure1, measure2] = measures;

        expect(measure1).toContain('<measure number="1">');
        expect(measure1).toContain("<divisions>8</divisions>");
        expect(measure1).toContain("<beats>3</beats>");
        expect(measure1).toContain("<beat-type>4</beat-type>");
        expect(measure1.match(/<note>/g) || []).toHaveLength(3);
        expect(measure1).toContain("<step>C</step>");
        expect(measure1).toContain("<step>D</step>");
        expect(measure1).toContain("<step>E</step>");

        expect(measure2).toContain('<measure number="2">');
        expect(measure2.match(/<note>/g) || []).toHaveLength(1);
        expect(measure2).toContain("<step>F</step>");
    });

    it.each([
        ["C♯4", "C", "1", "4"],
        ["D♭4", "D", "-1", "4"],
        ["C𝄪4", "C", "2", "4"],
        ["D𝄫4", "D", "-2", "4"],
        ["F♯♯10", "F", "2", "10"],
        ["G♭♭-1", "G", "-2", "-1"],
        ["A##5", "A", "2", "5"],
        ["Cx4", "C", "2", "4"],
        ["C*4", "C", "2", "4"],
        ["Bbb3", "B", "-2", "3"],
        ["C♮4", "C", null, "4"],
        ["C4♮", "C", null, "4"],
        ["C", "C", null, "4"]
    ])("should preserve %s accidentals and octave in MusicXML", (note, step, alter, octave) => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [[[note], 4, 0]]
                }
            }
        });

        expect(output).toContain(`<step>${step}</step>`);
        expect(output).toContain(`<octave>${octave}</octave>`);
        if (alter === null) {
            expect(output).not.toContain("<alter>");
        } else {
            expect(output).toContain(`<alter>${alter}</alter>`);
        }
    });

    it("should write the courtesy natural a chord stages after the octave", () => {
        // A chord of F and F♯ in one octave is staged with the natural after the octave.
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [[["F4♮", "F♯4"], 2, 1, null, null, -1, false, null]]
                }
            }
        });

        expect(output.match(/<octave>[^<]*<\/octave>/g)).toEqual([
            "<octave>4</octave>",
            "<octave>4</octave>"
        ]);
        const [natural, sharp] = output.match(/<note>[\s\S]*?<\/note>/g);
        expect(natural).not.toContain("<alter>");
        // An accidental comes after the dots, in the order MusicXML requires.
        expect(natural).toMatch(/<dot\/>\s*<accidental>natural<\/accidental>/);
        expect(sharp).toContain("<chord/>");
        expect(sharp).toContain("<alter>1</alter>");
        expect(sharp).not.toContain("<accidental>");
    });

    it("should write the courtesy natural once when the chord is tied over a barline", () => {
        // A half-note chord on beat 4 of 4/4 crosses the barline, so it is staged as two
        // quarters, one on each side, joined by "tie".
        const chord = [["F4♮", "F♯4"], 4, 0, null, null, -1, false, null];
        const output = saveMxmlOutput({
            notation: {
                notationStaging: {
                    0: [
                        "meter",
                        4,
                        4,
                        [["C4"], 2, 1, null, null, -1, false, null],
                        chord,
                        "tie",
                        chord
                    ]
                }
            }
        });

        const measures = output.match(/<measure[\s\S]*?<\/measure>/g);
        expect(measures).toHaveLength(2);
        const naturalIn = measure =>
            measure
                .match(/<note>[\s\S]*?<\/note>/g)
                .filter(n => n.includes("<step>F</step>") && !n.includes("<alter>"));
        const [first] = naturalIn(measures[0]);
        const [continuation] = naturalIn(measures[1]);
        expect(first).toContain('<tie type="start"/>');
        expect(first).toContain("<accidental>natural</accidental>");
        expect(continuation).toContain('<tie type="stop"/>');
        expect(continuation).not.toContain("<accidental>");
    });
});

describe("saveMxmlOutput notation markers", () => {
    // Staged entries mirror what js/notation.js pushes: notes are
    // [pitches, noteValue, dotCount, tupletValue, roundDown, insideChord, staccato],
    // and markers are bare strings followed by their arguments.
    const note = (pitch, noteValue = 4) => [[pitch], noteValue, 0, null, null, false, false];

    const exportVoices = staging => saveMxmlOutput({ notation: { notationStaging: staging } });
    const exportVoice = staged => exportVoices({ 0: staged });

    const parseScore = xml => {
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        return doc;
    };

    const measuresOf = doc => Array.from(doc.getElementsByTagName("measure"));
    const notesOf = el => Array.from(el.getElementsByTagName("note"));
    const stepsOf = el => Array.from(el.getElementsByTagName("step")).map(s => s.textContent);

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
        ["meter", 4, 4],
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
        ["end slur"],
        ["tie"],
        ["begin harmonics"],
        ["end harmonics"],
        ["begin repeat"]
    ].flat();

    it("never renders a staged marker as a note", () => {
        const xml = exportVoice([
            ...EVERY_MARKER,
            note("C4"),
            ...EVERY_MARKER,
            note("D4"),
            ...EVERY_MARKER
        ]);
        const doc = parseScore(xml);

        expect(stepsOf(doc)).toEqual(["C", "D"]);
        expect(xml).not.toContain("NaN");
    });

    describe("pickup", () => {
        it("writes a pickup as a short, implicit first measure", () => {
            const doc = parseScore(
                exportVoice([
                    "meter",
                    3,
                    4,
                    "pickup",
                    "4",
                    note("G4"),
                    note("C4"),
                    note("D4"),
                    note("E4"),
                    note("F4")
                ])
            );
            const [pickup, first, second] = measuresOf(doc);

            expect(pickup.getAttribute("number")).toBe("0");
            expect(pickup.getAttribute("implicit")).toBe("yes");
            expect(stepsOf(pickup)).toEqual(["G"]);
            expect(pickup.getElementsByTagName("beats")[0].textContent).toBe("3");

            expect(first.getAttribute("number")).toBe("1");
            expect(first.hasAttribute("implicit")).toBe(false);
            expect(stepsOf(first)).toEqual(["C", "D", "E"]);

            expect(second.getAttribute("number")).toBe("2");
            expect(stepsOf(second)).toEqual(["F"]);
        });

        // Every duration convertFactor() (js/utils/musicutils.js) can return that is
        // shorter than a 4/4 measure, paired with its length in whole notes.
        const PICKUPS = [
            ["16", 1 / 16],
            ["8", 1 / 8],
            ["16.", 3 / 32],
            ["8.", 3 / 16],
            ["8..", 7 / 32],
            ["4", 1 / 4],
            ["4 16", 5 / 16],
            ["4.", 3 / 8],
            ["4..", 7 / 16],
            ["2", 1 / 2],
            ["2 16", 9 / 16],
            ["2 8", 5 / 8],
            ["2 8 16", 11 / 16],
            ["2.", 3 / 4],
            ["2 4 16", 13 / 16],
            ["2..", 7 / 8],
            ["2 4 8 16", 15 / 16]
        ];

        it.each(PICKUPS)("sizes a %s pickup to exactly its length", (duration, wholeNotes) => {
            // Thirty-second notes are one division each, so the pickup measure should
            // hold exactly one note per division of the pickup.
            const thirtySeconds = Array.from({ length: 64 }, () => note("C4", 32));
            const doc = parseScore(exportVoice(["pickup", duration, ...thirtySeconds]));
            const [pickup, first] = measuresOf(doc);

            expect(pickup.getAttribute("implicit")).toBe("yes");
            expect(notesOf(pickup)).toHaveLength(wholeNotes * 32);
            expect(notesOf(first)).toHaveLength(32);
        });

        it("sizes a pickup staged as a fraction of a whole note to its length", () => {
            const triplet = pitch => [[pitch], 1, 0, [3, 4], 8];
            const doc = parseScore(
                exportVoice([
                    "meter",
                    3,
                    4,
                    "pickup",
                    "1*1/12",
                    triplet("G4"),
                    note("C4"),
                    note("D4"),
                    note("E4"),
                    note("F4")
                ])
            );
            const [pickup, first, second] = measuresOf(doc);

            expect(pickup.getAttribute("implicit")).toBe("yes");
            expect(stepsOf(pickup)).toEqual(["G"]);
            expect(stepsOf(first)).toEqual(["C", "D", "E"]);
            expect(stepsOf(second)).toEqual(["F"]);
        });

        it("treats a pickup of a full measure as an ordinary first measure", () => {
            const doc = parseScore(
                exportVoice(["pickup", "1", note("C4"), note("D4"), note("E4"), note("F4")])
            );
            const [first] = measuresOf(doc);

            expect(first.getAttribute("number")).toBe("1");
            expect(first.hasAttribute("implicit")).toBe(false);
            expect(stepsOf(first)).toEqual(["C", "D", "E", "F"]);
        });

        it("ignores a pickup staged after the first note", () => {
            const doc = parseScore(exportVoice([note("C4"), "pickup", "4", note("D4")]));
            const [first] = measuresOf(doc);

            expect(measuresOf(doc)).toHaveLength(1);
            expect(first.hasAttribute("implicit")).toBe(false);
            expect(stepsOf(first)).toEqual(["C", "D"]);
        });
    });

    it("applies a meter staged before the first note to the first measure", () => {
        const doc = parseScore(
            exportVoice(["meter", 3, 4, note("C4"), note("D4"), note("E4"), note("F4")])
        );
        const [first, second] = measuresOf(doc);

        expect(first.getElementsByTagName("beats")[0].textContent).toBe("3");
        expect(stepsOf(first)).toEqual(["C", "D", "E"]);
        expect(stepsOf(second)).toEqual(["F"]);
    });

    it("starts the new meter at the next note even when the old measure has room", () => {
        const doc = parseScore(
            exportVoice([
                "meter",
                4,
                4,
                note("C4"),
                "meter",
                3,
                4,
                note("D4"),
                note("E4"),
                note("F4")
            ])
        );
        const measures = measuresOf(doc);

        expect(measures.map(stepsOf)).toEqual([["C"], ["D", "E", "F"]]);
        expect(measures.map(m => m.querySelector("beats").textContent)).toEqual(["4", "3"]);
    });

    it("uses the new measure capacity after a mid-measure meter change", () => {
        const doc = parseScore(
            exportVoice([
                "meter",
                4,
                4,
                note("C4"),
                "meter",
                2,
                4,
                note("D4"),
                note("E4"),
                note("F4")
            ])
        );
        const measures = measuresOf(doc);

        expect(measures.map(stepsOf)).toEqual([["C"], ["D", "E"], ["F"]]);
        expect(measures[1].querySelector("beats").textContent).toBe("2");
        expect(measures[1].querySelector("beat-type").textContent).toBe("4");
        expect(notesOf(doc).map(n => n.querySelector("duration").textContent)).toEqual([
            "8",
            "8",
            "8",
            "8"
        ]);
    });

    it("starts a new measure when only the beat value changes", () => {
        const doc = parseScore(exportVoice([note("C4"), "meter", 4, 8, note("D4", 8)]));
        const measures = measuresOf(doc);

        expect(measures.map(stepsOf)).toEqual([["C"], ["D"]]);
        expect(measures[1].querySelector("beat-type").textContent).toBe("8");
    });

    it("keeps the current measure when the same meter is restated", () => {
        const doc = parseScore(exportVoice(["meter", 3, 4, note("C4"), "meter", 3, 4, note("D4")]));

        expect(measuresOf(doc).map(stepsOf)).toEqual([["C", "D"]]);
    });

    it.each([
        ["4", 120],
        ["8", 60],
        ["2", 240],
        ["4.", 180],
        ["8.", 90],
        ["4 16", 150]
    ])("converts 120 beats per %s note to %i quarter notes per minute", (beat, quarterBpm) => {
        const doc = parseScore(exportVoice(["tempo", 120, beat, note("C4")]));
        const sounds = Array.from(doc.getElementsByTagName("sound"));

        expect(sounds.map(s => s.getAttribute("tempo"))).toEqual([String(quarterBpm)]);
        expect(sounds[0].closest("measure")).not.toBeNull();
    });

    // What a reader prints: <beat-unit>, its dots, and <per-minute>.
    const metronomesOf = doc =>
        Array.from(doc.getElementsByTagName("metronome")).map(metronome => ({
            unit: metronome.getElementsByTagName("beat-unit")[0].textContent,
            dots: metronome.getElementsByTagName("beat-unit-dot").length,
            perMinute: metronome.getElementsByTagName("per-minute")[0].textContent
        }));

    it.each([
        ["4", 120, { unit: "quarter", dots: 0, perMinute: "120" }],
        ["8", 120, { unit: "eighth", dots: 0, perMinute: "120" }],
        ["4.", 90, { unit: "quarter", dots: 1, perMinute: "90" }],
        ["8..", 60, { unit: "eighth", dots: 2, perMinute: "60" }],
        ["1", 30, { unit: "whole", dots: 0, perMinute: "30" }],
        // A tied beat has no single note, so it is counted in sixteenths, as Lilypond does.
        ["4 16", 120, { unit: "16th", dots: 0, perMinute: "600" }],
        ["2 8", 60, { unit: "eighth", dots: 0, perMinute: "300" }]
    ])("prints a %s beat at %i beats per minute as a metronome mark", (beat, bpm, mark) => {
        const doc = parseScore(exportVoice(["tempo", bpm, beat, note("C4")]));

        expect(metronomesOf(doc)).toEqual([mark]);
        const direction = doc.getElementsByTagName("metronome")[0].closest("direction");
        expect(direction.getAttribute("placement")).toBe("above");
        // The mark and the tempo that plays it travel together.
        expect(direction.getElementsByTagName("sound")).toHaveLength(1);
    });

    it("prints one metronome mark when several parts set the tempo", () => {
        const doc = parseScore(
            exportVoices({
                0: ["tempo", 100, "4", note("C4")],
                1: ["tempo", 100, "4", note("E4")]
            })
        );

        expect(metronomesOf(doc)).toHaveLength(1);
        expect(doc.querySelector('part[id="P1"] metronome')).not.toBeNull();
        expect(
            Array.from(doc.getElementsByTagName("sound")).map(s => s.getAttribute("tempo"))
        ).toEqual(["100", "100"]);
    });

    it.each([
        ["3", "160"],
        ["3 5", "256"]
    ])("keeps only the playback tempo for a %s beat, which no mark can show", (beat, tempo) => {
        const doc = parseScore(exportVoice(["tempo", 120, beat, note("C4")]));

        expect(doc.getElementsByTagName("metronome")).toHaveLength(0);
        expect(doc.getElementsByTagName("sound")[0].getAttribute("tempo")).toBe(tempo);
    });

    it("prints the mark in the first part that sets a tempo, not always the top part", () => {
        const doc = parseScore(
            exportVoices({
                0: [note("C4")],
                1: ["tempo", 100, "4", note("E4")]
            })
        );

        expect(doc.querySelector('part[id="P1"] sound')).toBeNull();
        expect(doc.querySelector('part[id="P2"] metronome')).not.toBeNull();
        expect(doc.querySelector('part[id="P2"] sound').getAttribute("tempo")).toBe("100");
    });

    it("keeps the first part's tempo when two parts set different tempos at once", () => {
        // A score has one tempo at a time, so the second part's 140 would play against a
        // printed 100. It is left out, and both parts play the 100 that is printed.
        const doc = parseScore(
            exportVoices({
                0: ["tempo", 100, "4", note("C4")],
                1: ["tempo", 140, "4", note("E4")]
            })
        );

        expect(metronomesOf(doc).map(mark => mark.perMinute)).toEqual(["100"]);
        expect(
            Array.from(doc.getElementsByTagName("sound")).map(s => s.getAttribute("tempo"))
        ).toEqual(["100"]);
        expect(doc.querySelector('part[id="P2"] sound')).toBeNull();
    });

    it("prints a later tempo change set by a part that did not set the first tempo", () => {
        const doc = parseScore(
            exportVoices({
                0: ["tempo", 100, "4", note("C4", 1), note("D4", 1)],
                1: [note("E4", 1), "tempo", 140, "4", note("F4", 1)]
            })
        );

        expect(metronomesOf(doc).map(mark => mark.perMinute)).toEqual(["100", "140"]);
        expect(doc.querySelector('part[id="P2"] metronome per-minute').textContent).toBe("140");
    });

    it("writes only the last of two tempos set before the same note", () => {
        // The second tempo has its own beat, so the beat is replaced along with the speed.
        const doc = parseScore(exportVoice(["tempo", 60, "4", "tempo", 90, "4.", note("C4")]));

        expect(metronomesOf(doc)).toEqual([{ unit: "quarter", dots: 1, perMinute: "90" }]);
        expect(
            Array.from(doc.getElementsByTagName("sound")).map(s => s.getAttribute("tempo"))
        ).toEqual(["135"]);
    });

    it("prints one metronome mark when a voice's drums get their own part", () => {
        const withSnare = [["C4"], 4, 0, null, null, false, false, ["snare drum"]];
        const doc = parseScore(exportVoice(["tempo", 100, "4", withSnare]));

        expect(doc.querySelector('part[id="D1"]')).not.toBeNull();
        expect(metronomesOf(doc)).toHaveLength(1);
        expect(doc.querySelector('part[id="P1"] metronome')).not.toBeNull();
        expect(doc.querySelector('part[id="D1"] sound').getAttribute("tempo")).toBe("100");
    });

    it("prints a tempo change in the part that printed the first tempo", () => {
        const doc = parseScore(
            exportVoice(["tempo", 60, "4", note("C4", 1), "tempo", 120, "4", note("D4", 1)])
        );

        expect(metronomesOf(doc).map(mark => mark.perMinute)).toEqual(["60", "120"]);
    });

    it.each([
        [90, "8.", "67.5"],
        [90, "16", "22.5"],
        [75, "8", "37.5"]
    ])("keeps a fractional tempo: %i beats per %s note is %s per minute", (bpm, beat, tempo) => {
        const doc = parseScore(exportVoice(["tempo", bpm, beat, note("C4")]));

        expect(doc.getElementsByTagName("sound")[0].getAttribute("tempo")).toBe(tempo);
    });

    describe("direction placement", () => {
        const childTags = measure => Array.from(measure.children).map(c => c.tagName);

        it("keeps a direction staged before the first note inside the first measure", () => {
            const doc = parseScore(
                exportVoice(["begin crescendo", note("C4"), note("D4"), "end crescendo"])
            );
            const [measure] = measuresOf(doc);
            const tags = childTags(measure);

            expect(doc.getElementsByTagName("part")[0].children[0].tagName).toBe("measure");
            expect(tags.indexOf("direction")).toBeLessThan(tags.indexOf("note"));
        });

        it("writes a direction staged after the last note into the final measure", () => {
            const doc = parseScore(exportVoice([note("C4"), note("D4"), "end crescendo"]));
            const [measure] = measuresOf(doc);
            const tags = childTags(measure);

            expect(tags.lastIndexOf("direction")).toBeGreaterThan(tags.lastIndexOf("note"));
            expect(tags.lastIndexOf("direction")).toBeLessThan(tags.indexOf("barline"));
        });

        it("attaches a direction to the note it precedes when that note opens a measure", () => {
            const doc = parseScore(
                exportVoice([
                    note("C4"),
                    note("D4"),
                    note("E4"),
                    note("F4"),
                    "begin crescendo",
                    note("G4")
                ])
            );
            const [first, second] = measuresOf(doc);

            expect(childTags(first)).not.toContain("direction");
            expect(childTags(second).slice(-3, -1)).toEqual(["direction", "note"]);
        });
    });

    it("accents every note inside a relative-volume block, including nested ones", () => {
        const doc = parseScore(
            exportVoice([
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
        const accented = notesOf(doc).map(n => n.getElementsByTagName("accent").length === 1);

        expect(accented).toEqual([true, true, true, false]);
    });

    it("marks only the notes inside a harmonic block as harmonics", () => {
        const doc = parseScore(
            exportVoice([note("C4"), "begin harmonics", note("D4"), "end harmonics", note("E4")])
        );
        const harmonics = notesOf(doc).map(n => {
            const technical = n.getElementsByTagName("technical");
            return technical.length === 1 && technical[0].children[0].tagName === "harmonic";
        });

        expect(harmonics).toEqual([false, true, false]);
    });

    it("does not emit <notations> or <articulations> on plain notes and rests", () => {
        const doc = parseScore(exportVoice([note("C4"), note("R")]));
        expect(doc.getElementsByTagName("notations")).toHaveLength(0);
        expect(doc.getElementsByTagName("articulations")).toHaveLength(0);
    });

    it("emits <articulations> with <accent/> only for accented notes, omitting it on rests", () => {
        const doc = parseScore(
            exportVoice([
                note("C4"),
                "begin articulation",
                note("D4"),
                note("R"),
                "end articulation",
                note("E4")
            ])
        );
        const notes = notesOf(doc);
        expect(notes[0].getElementsByTagName("articulations")).toHaveLength(0);
        expect(notes[1].getElementsByTagName("accent")).toHaveLength(1);
        expect(notes[2].getElementsByTagName("articulations")).toHaveLength(0);
        expect(notes[3].getElementsByTagName("articulations")).toHaveLength(0);
    });

    it("emits <staccato> inside <articulations> for notes with staccato flag", () => {
        const staccatoNote = [["C4"], 4, 0, null, null, false, true];
        const plainNote = note("D4");
        const doc = parseScore(exportVoice([staccatoNote, plainNote]));
        const notes = notesOf(doc);
        const staccato = notes[0].getElementsByTagName("staccato");
        expect(staccato).toHaveLength(1);
        expect(staccato[0].getAttribute("placement")).toBe("below");
        expect(notes[1].getElementsByTagName("articulations")).toHaveLength(0);
    });

    it("emits both <accent/> and <staccato> within a single <articulations> container", () => {
        const staccatoNote = [["C4"], 4, 0, null, null, false, true];
        const doc = parseScore(
            exportVoice(["begin articulation", staccatoNote, "end articulation"])
        );
        const notes = notesOf(doc);
        expect(notes[0].getElementsByTagName("articulations")).toHaveLength(1);
        expect(notes[0].getElementsByTagName("accent")).toHaveLength(1);
        expect(notes[0].getElementsByTagName("staccato")).toHaveLength(1);
    });

    it("does not emit <articulations> for notes that only have technical harmonics", () => {
        const doc = parseScore(exportVoice(["begin harmonics", note("C4"), "end harmonics"]));
        const notes = notesOf(doc);
        expect(notes[0].getElementsByTagName("technical")).toHaveLength(1);
        expect(notes[0].getElementsByTagName("articulations")).toHaveLength(0);
    });

    it("does not emit <notations> or <articulations> on rests even when staccato is set", () => {
        const staccatoRest = [["R"], 4, 0, null, null, false, true];
        const doc = parseScore(exportVoice([staccatoRest, note("C4")]));
        const notes = notesOf(doc);
        expect(notes).toHaveLength(2);
        expect(notes[0].getElementsByTagName("rest")).toHaveLength(1);
        expect(notes[0].getElementsByTagName("notations")).toHaveLength(0);
        expect(notes[0].getElementsByTagName("articulations")).toHaveLength(0);
        expect(notes[0].getElementsByTagName("staccato")).toHaveLength(0);
    });

    it("does not emit <technical> or <articulations> on a rest inside a harmonic block", () => {
        const doc = parseScore(
            exportVoice(["begin harmonics", note("R"), note("C4"), "end harmonics"])
        );
        const notes = notesOf(doc);
        expect(notes[0].getElementsByTagName("notations")).toHaveLength(0);
        expect(notes[0].getElementsByTagName("articulations")).toHaveLength(0);
        expect(notes[0].getElementsByTagName("technical")).toHaveLength(0);
        expect(notes[1].getElementsByTagName("technical")).toHaveLength(1);
        expect(notes[1].getElementsByTagName("harmonic")).toHaveLength(1);
    });

    it("correctly indents <note>, <notations>, and <articulations> hierarchy", () => {
        const xml = exportVoice(["begin articulation", note("C4"), "end articulation"]);
        const lines = xml.split("\n");
        const noteLine = lines.find(l => l.includes("<note>"));
        const notationsLine = lines.find(l => l.includes("<notations>"));
        const articulationsLine = lines.find(l => l.includes("<articulations>"));
        const accentLine = lines.find(l => l.includes("<accent/>"));
        const closeArticulationsLine = lines.find(l => l.includes("</articulations>"));
        const closeNotationsLine = lines.find(l => l.includes("</notations>"));
        const closeNoteLine = lines.find(l => l.includes("</note>"));

        expect(noteLine).toBe("            <note>");
        expect(notationsLine).toBe("                <notations>");
        expect(articulationsLine).toBe("                    <articulations>");
        expect(accentLine).toBe("                        <accent/>");
        expect(closeArticulationsLine).toBe("                    </articulations>");
        expect(closeNotationsLine).toBe("                </notations>");
        expect(closeNoteLine).toBe("            </note>");
    });

    it("writes markup above and print text below the note they follow", () => {
        // Notation.doUpdateNotation stages a note's markup right after that note.
        const doc = parseScore(
            exportVoice([note("C4"), "markup", 261.63, note("D4"), "markdown", "pp", note("E4")])
        );
        const words = Array.from(doc.getElementsByTagName("words")).map(w => {
            const direction = w.parentNode.parentNode;
            return [
                w.textContent,
                direction.getAttribute("placement"),
                stepsOf(direction.nextElementSibling)[0]
            ];
        });

        expect(words).toEqual([
            ["261.63", "above", "C"],
            ["pp", "below", "D"]
        ]);
        expect(stepsOf(doc)).toEqual(["C", "D", "E"]);
    });

    it("keeps markup with its note when that note ends a measure", () => {
        const doc = parseScore(
            exportVoice([note("C4"), note("D4"), note("E4"), note("F4"), "markup", 440, note("G4")])
        );
        const [first, second] = measuresOf(doc);
        const direction = first.getElementsByTagName("direction")[0];

        expect(stepsOf(direction.nextElementSibling)).toEqual(["F"]);
        expect(second.getElementsByTagName("direction")).toHaveLength(0);
    });

    it("keeps markup that follows a drum-only note, which has no pitches to write", () => {
        const drumOnly = [[], 4, 0, null, null, false, false];
        const doc = parseScore(exportVoice([drumOnly, "markup", 440, note("C4")]));
        const words = doc.getElementsByTagName("words");

        expect(words).toHaveLength(1);
        expect(words[0].textContent).toBe("440");
        expect(stepsOf(words[0].parentNode.parentNode.nextElementSibling)).toEqual(["C"]);
    });

    it("writes the text of a voice with pitches and drums once, on the pitched part", () => {
        const hit = [["D4"], 4, 0, null, null, false, false, ["snare drum"]];
        const doc = parseScore(
            exportVoice([note("C4"), "markdown", "markup", hit, "markdown", "hit", "markup", 440])
        );
        const wordsOf = id =>
            Array.from(doc.querySelectorAll(`part[id="${id}"] words`)).map(w => w.textContent);

        expect(wordsOf("P1")).toEqual(["markup", "hit", "440"]);
        expect(wordsOf("D1")).toEqual([]);
        expect(doc.querySelectorAll('part[id="D1"] unpitched')).toHaveLength(1);
        expect(doc.querySelectorAll('part[id="D1"] note')).toHaveLength(2);
    });

    it("repeats the drum part after a custom mode called markup", () => {
        const hit = [["D4"], 4, 0, null, null, false, false, ["snare drum"]];
        const doc = parseScore(exportVoice(["key", "C", "markup", "begin repeat", hit]));

        expect(doc.querySelectorAll('part[id="P1"] repeat')).toHaveLength(2);
        expect(doc.querySelectorAll('part[id="D1"] repeat')).toHaveLength(2);
    });

    it("keeps the text of a voice with only drum hits on its drum part", () => {
        const hit = [["R"], 4, 0, null, null, false, false, ["snare drum"]];
        const doc = parseScore(exportVoice([hit, "markdown", "hit", hit]));
        const words = doc.querySelectorAll('part[id="D1"] words');

        expect(doc.querySelector('part[id="P1"]')).toBeNull();
        expect(Array.from(words).map(w => w.textContent)).toEqual(["hit"]);
    });

    describe("ties and slurs between notes", () => {
        const marksOf = n =>
            ["tie", "slur"].flatMap(tag =>
                Array.from(n.getElementsByTagName(tag)).map(
                    el => `${tag} ${el.getAttribute("type")}`
                )
            );

        it.each([
            ["tie", "end slur"],
            ["end slur", "tie"]
        ])("starts a tie and ends a slur on one note when staged as %s, %s", (first, second) => {
            const doc = parseScore(
                exportVoice(["begin slur", note("C4"), first, second, note("C4")])
            );
            const [tied, continuation] = notesOf(doc);

            expect(marksOf(tied).sort()).toEqual(["slur start", "slur stop", "tie start"]);
            expect(marksOf(continuation)).toEqual(["tie stop"]);
        });

        it("keeps a tie when a direction is staged between the tied notes", () => {
            const doc = parseScore(
                exportVoice([note("C4"), "tie", "begin crescendo", note("C4"), "end crescendo"])
            );

            expect(notesOf(doc).map(marksOf)).toEqual([["tie start"], ["tie stop"]]);
        });

        it("both stops and starts a tie on the middle of three tied notes", () => {
            // A note split across two barlines is staged as three tied notes.
            const doc = parseScore(exportVoice([note("C4"), "tie", note("C4"), "tie", note("C4")]));

            expect(notesOf(doc).map(marksOf)).toEqual([
                ["tie start"],
                ["tie stop", "tie start"],
                ["tie stop"]
            ]);
        });

        it("draws each tie with <tied> in <notations> as well as sounding it with <tie>", () => {
            // <tie> only affects playback; notation programs draw the tie from <tied>.
            const doc = parseScore(exportVoice([note("C4"), "tie", note("C4"), "tie", note("C4")]));
            const typesOf = (n, tag) =>
                Array.from(n.getElementsByTagName(tag)).map(el => el.getAttribute("type"));

            expect(notesOf(doc).map(n => typesOf(n, "tie"))).toEqual([
                ["start"],
                ["stop", "start"],
                ["stop"]
            ]);
            expect(notesOf(doc).map(n => typesOf(n, "tied"))).toEqual([
                ["start"],
                ["stop", "start"],
                ["stop"]
            ]);
            for (const tied of doc.getElementsByTagName("tied")) {
                expect(tied.parentNode.tagName).toBe("notations");
            }
        });

        it("writes no <tied> for notes that aren't tied", () => {
            const doc = parseScore(exportVoice([note("C4"), note("C4"), "begin slur", note("D4")]));

            expect(doc.getElementsByTagName("tied")).toHaveLength(0);
        });

        it("leaves out a slur with no notes in it", () => {
            const doc = parseScore(
                exportVoice([
                    note("C4"),
                    "begin slur",
                    "end slur",
                    note("D4"),
                    "begin slur",
                    note("E4"),
                    note("F4"),
                    "end slur",
                    "begin slur",
                    "end slur",
                    note("G4")
                ])
            );

            expect(notesOf(doc).map(marksOf)).toEqual([[], [], ["slur start"], ["slur stop"], []]);
        });

        const slursOf = n =>
            Array.from(n.getElementsByTagName("slur")).map(
                el => `${el.getAttribute("type")} ${el.getAttribute("number") ?? 1}`
            );

        it("numbers a slur inside another one, so each start has its own stop", () => {
            const doc = parseScore(
                exportVoice([
                    "begin slur",
                    "begin slur",
                    note("C4"),
                    note("D4"),
                    "end slur",
                    note("E4"),
                    "begin slur",
                    note("F4"),
                    "begin slur",
                    note("G4"),
                    note("A4"),
                    "end slur",
                    "end slur",
                    "end slur",
                    "begin slur",
                    note("B4"),
                    note("C5"),
                    "end slur"
                ])
            );

            expect(notesOf(doc).map(slursOf)).toEqual([
                ["start 1", "start 2"],
                ["stop 2"],
                [],
                ["start 2"],
                ["start 3"],
                ["stop 3", "stop 2", "stop 1"],
                ["start 1"],
                ["stop 1"]
            ]);
        });

        it("leaves out a slur inside six others, as the numbers stop at 6", () => {
            const doc = parseScore(
                exportVoice([
                    ...Array(7).fill("begin slur"),
                    note("C4"),
                    note("D4"),
                    ...Array(7).fill("end slur")
                ])
            );

            expect(notesOf(doc).map(slursOf)).toEqual([
                [1, 2, 3, 4, 5, 6].map(n => `start ${n}`),
                [6, 5, 4, 3, 2, 1].map(n => `stop ${n}`)
            ]);
        });

        it("does not mistake a marker's argument for a tie or slur", () => {
            const doc = parseScore(
                exportVoice([note("C4"), "markdown", "tie", note("D4"), "markdown", "end slur"])
            );

            expect(notesOf(doc).map(marksOf)).toEqual([[], []]);
        });
    });

    describe("clef", () => {
        const clefOf = staged => {
            const clefs = parseScore(exportVoice(staged)).getElementsByTagName("clef");
            return Array.from(clefs).map(clef =>
                ["sign", "line", "clef-octave-change"]
                    .map(tag => clef.getElementsByTagName(tag)[0]?.textContent ?? "")
                    .join(" ")
                    .trim()
            );
        };

        it.each([
            ["treble for a voice around octave 4", ["C4", "G4", "B3"], "G 2"],
            ["bass for a voice around octave 3", ["C3", "G3", "D4"], "F 4"],
            ["bass an octave down for a voice around octave 2", ["C2", "G2", "C1"], "F 4 -1"],
            ["bass for notes with a courtesy natural", ["F3♮", "C3♮"], "F 4"],
            ["treble for a voice that ignores its rests", ["R", "C4", "R"], "G 2"],
            ["bass for a note given in Hertz", [130.81], "F 4"]
        ])("is %s", (_name, pitches, expected) => {
            expect(clefOf(pitches.map(pitch => note(pitch)))).toEqual([expected]);
        });

        it("counts every pitch of a chord", () => {
            const chord = note("C2");
            chord[0] = ["C2", "G3", "C3"];
            expect(clefOf([chord])).toEqual(["F 4"]);
        });

        it("stays the same when the meter changes", () => {
            expect(clefOf([note("C3", 1), "meter", 3, 4, note("D3")])).toEqual(["F 4", "F 4"]);
        });
    });

    it("still ties and slurs notes that carry markup", () => {
        // A note split across a barline is staged as the note, its markup, then "tie".
        const doc = parseScore(
            exportVoice([
                "begin slur",
                note("C4"),
                "markup",
                261.63,
                "tie",
                note("C4"),
                "markup",
                261.63,
                "end slur"
            ])
        );
        const [tied, continuation] = notesOf(doc);
        const typeOf = (el, tag) => el.getElementsByTagName(tag)[0].getAttribute("type");

        expect(typeOf(tied, "tie")).toBe("start");
        expect(typeOf(tied, "slur")).toBe("start");
        expect(typeOf(continuation, "tie")).toBe("stop");
        expect(typeOf(continuation, "slur")).toBe("stop");
    });

    it("writes swing as a words direction", () => {
        const doc = parseScore(exportVoice(["swing", note("C4")]));
        const words = doc.getElementsByTagName("words");

        expect(words).toHaveLength(1);
        expect(words[0].textContent).toBe("swing");
    });

    it("leaves out characters that XML doesn't allow in markup text", () => {
        const text = "a\u0000b\u0007c\u001Fd\uFFFFe\uD800f ド 🎵 ♯";
        const doc = parseScore(exportVoice([note("C4"), "markdown", text]));

        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        expect(doc.getElementsByTagName("words")[0].textContent).toBe("abcdef ド 🎵 ♯");
        expect(doc.getElementsByTagName("step")[0].textContent).toBe("C");
    });

    it("keeps markup text intact through XML escaping", () => {
        // Text that looks like a part id must be written as-is, and voice index 1 is still
        // written as part P1.
        const text = "a < b & P1 #2";
        const doc = parseScore(exportVoices({ 1: [note("C4"), "markdown", text, note("D4")] }));

        expect(doc.getElementsByTagName("words")[0].textContent).toBe(text);
        expect(doc.getElementsByTagName("score-part")[0].getAttribute("id")).toBe("P1");
        expect(doc.getElementsByTagName("part")[0].getAttribute("id")).toBe("P1");
    });

    it("omits a voice whose notes are all drum-only, since none of them has a pitch to write", () => {
        const drumOnly = [[], 4, 0, null, null, false, false];
        const doc = parseScore(
            exportVoices({
                0: [drumOnly, drumOnly, "begin crescendo", drumOnly, "end crescendo"],
                1: [note("C4"), note("D4")]
            })
        );

        expect(doc.getElementsByTagName("score-part")).toHaveLength(1);
        expect(doc.getElementsByTagName("part")).toHaveLength(1);
        expect(stepsOf(doc)).toEqual(["C", "D"]);
    });

    it.each([
        ["rests", [note("R"), note("R")]],
        [
            "drum hits and rests",
            [
                [[], 4, 0, null, null, false, false],
                note("R"),
                [[], 4, 0, null, null, false, false],
                note("R")
            ]
        ]
    ])("omits a voice with no pitched note: only %s", (_label, staged) => {
        const doc = parseScore(exportVoices({ 0: [note("C4"), note("D4")], 1: staged }));

        expect(doc.getElementsByTagName("part")).toHaveLength(1);
        expect(doc.getElementsByTagName("rest")).toHaveLength(0);
    });

    it("keeps rests in a voice that also has pitched notes", () => {
        const doc = parseScore(exportVoice([note("C4"), note("R"), note("D4")]));

        expect(doc.getElementsByTagName("rest")).toHaveLength(1);
        expect(stepsOf(doc)).toEqual(["C", "D"]);
    });

    it("omits a voice that stages markers but no notes", () => {
        const doc = parseScore(
            exportVoices({
                0: ["tempo", 90, "4", "meter", 3, 4],
                1: [note("C4"), note("D4")]
            })
        );

        expect(doc.getElementsByTagName("score-part")).toHaveLength(1);
        expect(doc.getElementsByTagName("part")).toHaveLength(1);
        expect(measuresOf(doc).length).toBeGreaterThan(0);
    });
});

describe("saveMxmlOutput - unpitched notes carry a staff position", () => {
    const drumNote = drum => [["R"], 4, 0, null, null, false, false, [drum]];

    it("gives every unpitched note a display step and octave", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: { 0: [drumNote("snare drum"), drumNote("kick drum")] }
            }
        });

        const unpitched = output.match(/<unpitched>[\s\S]*?<\/unpitched>/g);
        expect(unpitched).toHaveLength(2);
        unpitched.forEach(element => {
            expect(element).toMatch(/<display-step>[A-G]<\/display-step>/);
            expect(element).toMatch(/<display-octave>\d<\/display-octave>/);
        });
    });

    it("never writes an empty unpitched element", () => {
        const output = saveMxmlOutput({
            notation: { notationStaging: { 0: [drumNote("snare drum")] } }
        });

        expect(output).not.toContain("<unpitched/>");
        expect(output).not.toMatch(/<unpitched>\s*<\/unpitched>/);
    });
});

describe("saveMxmlOutput - key signature", () => {
    const note = pitch => [[pitch], 4, 0, null, null, false, false, null];
    const fifthsIn = staging =>
        (saveMxmlOutput({ notation: { notationStaging: { 0: staging } } }).match(
            /<fifths>(-?\d+)<\/fifths>/
        ) || [])[1];

    it.each([
        ["C", "major", "0"],
        ["G", "major", "1"],
        ["D", "major", "2"],
        ["F", "major", "-1"],
        ["Bb", "major", "-2"],
        ["A", "minor", "0"],
        ["A", "m", "0"],
        ["E", "minor", "1"],
        ["D", "dorian", "0"],
        ["G", "mixolydian", "0"],
        ["F", "lydian", "0"],
        ["G#", "minor", "5"],
        ["A#", "minor", "7"],
        ["E#", "phrygian", "7"],
        ["E♯", "locrian", "6"],
        ["B#", "locrian", "7"],
        ["B#", "phrygian", "0"],
        // Minor variants
        ["A", "harmonic minor", "0"],
        ["A", "melodic minor", "0"],
        ["A", "jazz minor", "0"],
        // Pentatonics
        ["C", "major pentatonic", "0"],
        ["A", "minor pentatonic", "0"],
        ["A", "minyo", "0"],
        ["C", "chinese", "0"],
        ["C", "egyptian", "-2"],
        // The signature that holds every note of the scale as MUSICALMODES defines it:
        // egyptian C D F G B♭, hirajoshi C D♭ F G♭ B♭, in C D♭ F G A♭.
        ["C", "hirajoshi", "-5"],
        ["C", "in", "-4"],
        ["A", "hirajoshi", "-2"],
        ["A", "in", "-1"],
        // Blues
        ["C", "major blues", "0"],
        ["A", "minor blues", "0"]
    ])("writes %s %s as fifths %s", (key, mode, expected) => {
        expect(fifthsIn(["key", key, mode, note("C4")])).toBe(expected);
    });

    it("reads a flat written as a sign", () => {
        expect(fifthsIn(["key", "B♭", "major", note("C4")])).toBe("-2");
    });

    it("stays where it was for a mode with no signature of its own", () => {
        // whole tone has no key signature — should leave the score in C (0)
        expect(fifthsIn(["key", "C", "whole tone", note("C4")])).toBe("0");
    });

    it("stays where it was for a key that cannot be written without double accidentals", () => {
        expect(fifthsIn(["key", "G#", "major", note("C4")])).toBe("0");
    });

    // A pentatonic mode's signature is only the nearest key, so past seven flats
    // it keeps seven rather than dropping the key change.
    it.each([
        ["Db", "egyptian", "-7"], // -5 - 2: exactly at the limit
        ["Gb", "egyptian", "-7"], // -6 - 2 = -8
        ["Cb", "egyptian", "-7"], // -7 - 2 = -9
        ["Ab", "hirajoshi", "-7"], // -4 - 5 = -9
        ["Eb", "hirajoshi", "-7"], // -3 - 5 = -8
        ["Bb", "hirajoshi", "-7"], // -2 - 5: exactly at the limit
        ["F", "hirajoshi", "-6"], // -1 - 5: just inside
        ["Ab", "in", "-7"], // -4 - 4 = -8
        ["Eb", "in", "-7"] // -3 - 4: exactly at the limit
    ])("clamps %s %s to fifths %s", (key, mode, expected) => {
        expect(fifthsIn(["key", key, mode, note("C4")])).toBe(expected);
    });

    it("still drops a diatonic key past seven flats", () => {
        // F♭ major needs eight flats; it is not an approximation to clamp.
        expect(fifthsIn(["key", "Fb", "major", note("C4")])).toBe("0");
    });

    it("defaults to C when nothing staged a key", () => {
        expect(fifthsIn([note("C4")])).toBe("0");
    });
});

describe("saveMxmlOutput - a key change part way through", () => {
    const note = (pitch, value = 4) => [[pitch], value, 0, null, null, false, false, null];
    const exportOf = staging => saveMxmlOutput({ notation: { notationStaging: { 0: staging } } });

    // Every <fifths> the export writes, in order.
    const fifthsIn = output => [...output.matchAll(/<fifths>(-?\d+)<\/fifths>/g)].map(m => m[1]);

    it("writes the new signature when a key changes at a measure boundary", () => {
        const output = exportOf([
            "key",
            "C",
            "major",
            note("C4", 1),
            "key",
            "G",
            "major",
            note("D4", 1)
        ]);

        expect(fifthsIn(output)).toEqual(["0", "1"]);
    });

    it("writes the new signature when a key changes inside a measure", () => {
        const output = exportOf(["key", "C", "major", note("C4"), "key", "G", "major", note("D4")]);

        expect(fifthsIn(output)).toEqual(["0", "1"]);
    });

    it("writes the signature once when the key does not change", () => {
        const output = exportOf(["key", "G", "major", note("C4"), note("D4"), note("E4")]);

        expect(fifthsIn(output)).toEqual(["1"]);
    });

    it("writes a key change that lands on the same measure as a meter change", () => {
        const output = exportOf([note("C4", 1), "key", "G", "major", "meter", 3, 4, note("D4", 1)]);

        // The measure attributes carry the signature, so it is not written twice.
        expect(fifthsIn(output)).toEqual(["0", "1"]);
    });
});

describe("saveMxmlOutput - short notes keep whole-number durations", () => {
    // [pitches, noteValue, dotCount, tupletValue, roundDown, insideChord, staccato, drum]
    const note = (value, dots = 0) => [["G4"], value, dots, null, null, false, false, null];

    const durationsOf = staging => {
        const output = saveMxmlOutput({ notation: { notationStaging: { 0: staging } } });
        return [...output.matchAll(/<duration>([^<]+)<\/duration>/g)].map(m => m[1]);
    };

    it("writes a sixty-fourth note as a whole number", () => {
        expect(durationsOf([note(64)])).toEqual(["1"]);
    });

    it("writes a dotted thirty-second note as a whole number", () => {
        expect(durationsOf([note(32, 1)])).toEqual(["3"]);
    });

    it("never writes a fractional duration", () => {
        const staging = [note(4), note(8), note(16), note(32), note(64)];
        durationsOf(staging).forEach(d => expect(d).toMatch(/^\d+$/));
    });

    it("keeps the durations in proportion", () => {
        const [quarter, eighth, sixteenth, thirtySecond, sixtyFourth] = durationsOf([
            note(4),
            note(8),
            note(16),
            note(32),
            note(64)
        ]).map(Number);

        expect(quarter).toBe(eighth * 2);
        expect(eighth).toBe(sixteenth * 2);
        expect(sixteenth).toBe(thirtySecond * 2);
        expect(thirtySecond).toBe(sixtyFourth * 2);
    });

    it("leaves a voice of ordinary note values on the grid it already used", () => {
        const output = saveMxmlOutput({
            notation: { notationStaging: { 0: [note(4), note(8), note(16)] } }
        });

        expect(output).toContain("<divisions>8</divisions>");
    });
});

describe("saveMxmlOutput - forever repeats", () => {
    const note = (pitch, noteValue = 4) => [[pitch], noteValue, 0, null, null, false, false];
    const drum = (name, noteValue = 4) => [[], noteValue, 0, null, null, false, false, [name]];

    const exportVoice = staged => {
        const xml = saveMxmlOutput({ notation: { notationStaging: { 0: staged } } });
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        return doc;
    };

    // Each measure's barlines as "location:direction", in document order.
    const barlinesOf = measure =>
        Array.from(measure.getElementsByTagName("barline")).map(barline => {
            const repeat = barline.getElementsByTagName("repeat")[0];
            return `${barline.getAttribute("location") || "plain"}:${
                repeat ? repeat.getAttribute("direction") : "none"
            }`;
        });
    const measuresOf = doc => Array.from(doc.getElementsByTagName("measure"));
    const stepsOf = measure =>
        Array.from(measure.getElementsByTagName("step")).map(s => s.textContent);
    const octavesOf = measure =>
        Array.from(measure.getElementsByTagName("octave")).map(o => o.textContent);

    it("wraps the notes after a forever in repeat barlines", () => {
        const measures = measuresOf(exportVoice(["begin repeat", note("G4"), note("E4")]));

        expect(measures).toHaveLength(1);
        expect(barlinesOf(measures[0])).toEqual(["left:forward", "right:backward"]);
        expect(stepsOf(measures[0])).toEqual(["G", "E"]);
    });

    it("doesn't take print text for a repeat", () => {
        const text = ["markdown", "begin repeat"];
        const repeatsOf = staged =>
            Array.from(exportVoice(staged).getElementsByTagName("repeat")).map(repeat =>
                repeat.getAttribute("direction")
            );

        expect(repeatsOf([note("C4"), ...text, note("G4")])).toEqual([]);
        expect(repeatsOf(["begin repeat", note("C4"), ...text, note("G4")])).toEqual([
            "forward",
            "backward"
        ]);
    });

    it("splits the measure where a forever starts mid-measure", () => {
        const measures = measuresOf(exportVoice([note("C4"), "begin repeat", note("G4")]));

        expect(measures.map(stepsOf)).toEqual([["C"], ["G"]]);
        expect(measures.map(m => m.getAttribute("implicit"))).toEqual([null, "yes"]);
        expect(barlinesOf(measures[0])).toEqual([]);
        expect(barlinesOf(measures[1])).toEqual(["left:forward", "right:backward"]);
    });

    it("keeps later barlines on the beat after a mid-measure split", () => {
        const measures = measuresOf(
            exportVoice([
                note("C4"),
                note("C4"),
                note("C4"),
                "begin repeat",
                note("D4"),
                note("E4"),
                note("F4"),
                note("G4")
            ])
        );

        // In 4/4 the D finishes the first measure, so E F G start the next one.
        expect(measures.map(stepsOf)).toEqual([["C", "C", "C"], ["D"], ["E", "F", "G"]]);
        expect(measures.map(m => m.getAttribute("implicit"))).toEqual([null, "yes", null]);
        expect(measures.map(barlinesOf)).toEqual([[], ["left:forward"], ["right:backward"]]);
    });

    it("repeats only the innermost of nested forevers", () => {
        const measures = measuresOf(
            exportVoice(["begin repeat", note("C4"), "begin repeat", note("G4")])
        );

        expect(measures.map(stepsOf)).toEqual([["C"], ["G"]]);
        expect(measures.map(m => m.getAttribute("implicit"))).toEqual([null, "yes"]);
        expect(barlinesOf(measures[0])).toEqual([]);
        expect(barlinesOf(measures[1])).toEqual(["left:forward", "right:backward"]);
    });

    it("gives a drum part the same repeat", () => {
        const doc = exportVoice(["begin repeat", drum("snare drum"), drum("kick drum")]);
        const instruments = [...doc.querySelectorAll("note > instrument")].map(el =>
            el.getAttribute("id")
        );

        expect(instruments).toEqual(["D1-X1", "D1-X2"]);
        const part = doc.getElementsByTagName("part")[0];

        expect(part.getAttribute("id")).toBe("D1");
        expect(barlinesOf(measuresOf(doc)[0])).toEqual(["left:forward", "right:backward"]);
    });

    it("keeps the plain final barline when no notes follow the forever", () => {
        const measures = measuresOf(exportVoice([note("C4"), "begin repeat"]));

        expect(measures).toHaveLength(1);
        expect(barlinesOf(measures[0])).toEqual(["plain:none"]);
    });

    it("writes no repeat barlines without a forever", () => {
        const measures = measuresOf(exportVoice([note("C4"), note("G4")]));

        expect(barlinesOf(measures[0])).toEqual(["plain:none"]);
    });

    it("collapses twenty identical written passes into a repeat", () => {
        const Notation = require("../notation");
        const notation = new Notation({});
        notation._notationStaging = {
            0: ["begin forever", ...Array.from({ length: 20 }, () => note("G4"))]
        };
        notation._notationDrumStaging = {};
        const doc = new DOMParser().parseFromString(
            saveMxmlOutput({ notation }),
            "application/xml"
        );
        const measures = measuresOf(doc);

        expect(measures).toHaveLength(1);
        expect(barlinesOf(measures[0])).toEqual(["left:forward", "right:backward"]);
        expect(stepsOf(measures[0])).toEqual(["G"]);
        expect(octavesOf(measures[0])).toEqual(["4"]);
        expect(measures[0].getElementsByTagName("note")).toHaveLength(1);
    });

    it("writes out twenty passes when they change", () => {
        const Notation = require("../notation");
        const notation = new Notation({});
        notation._notationStaging = {
            0: ["begin forever", ...Array.from({ length: 20 }, (_, i) => note(i % 2 ? "G4" : "E4"))]
        };
        notation._notationDrumStaging = {};
        const doc = new DOMParser().parseFromString(
            saveMxmlOutput({ notation }),
            "application/xml"
        );
        const measures = measuresOf(doc);

        expect(measures).toHaveLength(5);
        expect(barlinesOf(measures[0])).toEqual(["left:forward"]);
        expect(barlinesOf(measures[4])).toEqual(["right:backward"]);
        expect(measures.map(stepsOf).flat()).toEqual(
            Array.from({ length: 20 }, (_, i) => (i % 2 ? "G" : "E"))
        );
        expect(measures.map(octavesOf).flat()).toEqual(Array.from({ length: 20 }, () => "4"));
    });
});

describe("saveMxmlOutput - written note types", () => {
    // [pitches, noteValue, dotCount, tupletValue, roundDown, insideChord, staccato, drum]
    const note = (value, dots = 0) => [["G4"], value, dots, null, null, false, false, null];
    // durationToNoteValue()'s tuplet fallback: the sentinel note value, with the real
    // shape in tupletValue and the power of two it rounds down to in roundDown.
    const tuplet = (ratio, roundDown) => [["G4"], 1, 0, ratio, roundDown, false, false, null];

    const exportOf = staging => saveMxmlOutput({ notation: { notationStaging: { 0: staging } } });
    const typesOf = staging =>
        [...exportOf(staging).matchAll(/<type>([^<]+)<\/type>/g)].map(m => m[1]);
    const dotsOf = staging => (exportOf(staging).match(/<dot\/>/g) || []).length;

    it.each([
        [1, "whole"],
        [2, "half"],
        [4, "quarter"],
        [8, "eighth"],
        [16, "16th"],
        [32, "32nd"],
        [64, "64th"]
    ])("writes a note value of %i as %s", (value, type) => {
        expect(typesOf([note(value)])).toEqual([type]);
    });

    it("writes one dot per dot the note carries", () => {
        expect(dotsOf([note(2)])).toBe(0);
        expect(dotsOf([note(2, 1)])).toBe(1);
        expect(dotsOf([note(2, 2)])).toBe(2);
    });

    // A tuplet note's duration is scaled by its ratio, so a reader can only recover the
    // written note from <type>. Lilypond's own importer stops on a tuplet note without one.
    it("takes a tuplet note's type from the value it rounds down to", () => {
        expect(typesOf([tuplet([3, 4], 8)])).toEqual(["eighth"]);
        expect(typesOf([tuplet([5, 4], 16)])).toEqual(["16th"]);
    });

    // A note crossing a bar line is staged as a part that still fits the tuplet and a
    // leftover that doesn't (5 in the space of 4 leaves 1/20 + 3/20 here). The leftover
    // is written as a plain note, but its staged note value is still the tuplet sentinel,
    // so <type> has to come from the value it rounded down to -- not from that sentinel.
    it("takes an unwritable tuplet's type from the value it rounds down to", () => {
        const tupletPart = tuplet([2.5, 8], 16);
        const leftover = tuplet([13.333333333333334, 0.5], 4);
        const staging = [tupletPart, leftover];
        const output = exportOf(staging);

        expect(typesOf(staging)).toEqual(["16th", "quarter"]);

        // MusicXML keeps playback duration separate from the displayed type. Both
        // fragments must still add up to the original 4/20 of a whole note (32
        // divisions), and only the writable tuplet gets a <time-modification>.
        const durations = [...output.matchAll(/<duration>(\d+)<\/duration>/g)].map(match =>
            Number(match[1])
        );
        expect(durations).toEqual([8, 24]);
        expect(durations.reduce((total, duration) => total + duration, 0)).toBe(32);
        expect(output.match(/<time-modification>/g)).toHaveLength(1);
    });

    it("leaves a tuplet note undotted", () => {
        expect(dotsOf([tuplet([3, 4], 8)])).toBe(0);
    });

    it("writes the type before the time-modification, as the schema orders them", () => {
        const output = exportOf([tuplet([3, 4], 8)]);

        expect(output).toContain("<type>");
        expect(output).toContain("<time-modification>");
        expect(output.indexOf("<type>")).toBeLessThan(output.indexOf("<time-modification>"));
    });

    it("writes a type for a rest too", () => {
        const rest = [["R"], 2, 0, null, null, false, false, null];

        expect(typesOf([note(4), rest])).toEqual(["quarter", "half"]);
    });
});

describe("saveMxmlOutput - key mode", () => {
    const note = pitch => [[pitch], 4, 0, null, null, false, false, null];
    const exportOf = staging => saveMxmlOutput({ notation: { notationStaging: { 0: staging } } });
    const modesIn = staging =>
        [...exportOf(staging).matchAll(/<mode>([^<]+)<\/mode>/g)].map(m => m[1]);

    // A minor and C major share a signature, so <fifths> alone cannot tell a
    // reader which one the piece is in.
    it.each([
        ["C", "major", "major"],
        ["A", "minor", "minor"],
        ["A", "m", "minor"],
        ["A", "aeolian", "minor"],
        ["A", "natural minor", "minor"],
        ["D", "dorian", "dorian"],
        ["E", "phrygian", "phrygian"],
        ["F", "lydian", "lydian"],
        ["G", "mixolydian", "mixolydian"],
        ["B", "locrian", "locrian"],
        ["C", "ionian", "major"]
    ])("writes %s %s as mode %s", (key, mode, written) => {
        expect(modesIn(["key", key, mode, note("C4")])).toEqual([written]);
    });

    // These carry a signature of their own, so the key is still written, but
    // <mode> was never meant to name them.
    it.each(["major pentatonic", "minor pentatonic", "major blues", "minor blues", "hirajoshi"])(
        "writes a signature but no mode for %s",
        mode => {
            const output = exportOf(["key", "C", mode, note("C4")]);

            expect(output).toContain("<fifths>");
            expect(modesIn(["key", "C", mode, note("C4")])).toEqual([]);
        }
    );

    // These have no signature at all, so the key is left where it was, which is
    // the C major the score opens in.
    it.each(["whole tone", "chromatic"])("leaves the opening key alone for %s", mode => {
        expect(modesIn(["key", "C", mode, note("C4")])).toEqual(["major"]);
    });

    it("writes the mode in the measure header as well as on a later change", () => {
        const modes = modesIn(["key", "A", "minor", note("C4"), "key", "D", "dorian", note("D4")]);

        expect(modes).toEqual(["minor", "dorian"]);
    });

    it("writes a change of mode that keeps the same signature", () => {
        // C major to A minor is still a key change, though <fifths> stays 0.
        const output = exportOf(["key", "C", "major", note("C4"), "key", "A", "minor", note("D4")]);

        expect([...output.matchAll(/<mode>([^<]+)<\/mode>/g)].map(m => m[1])).toEqual([
            "major",
            "minor"
        ]);
    });

    it("keeps the mode out of a percussion part, which carries no key", () => {
        const output = saveMxmlOutput({
            notation: {
                notationStaging: { 0: ["key", "A", "minor", note("C4")] },
                notationDrumStaging: {
                    0: [[["snare drum"], 4, 0, null, null, false, false, ["snare drum"]]]
                }
            }
        });
        const percussion = output.slice(output.indexOf('<part id="D1"'));

        expect(percussion).not.toContain("<mode>");
    });
});

describe("saveMxmlOutput - nested notes", () => {
    const note = (pitch, noteValue = 4, dots = 0) => [
        [pitch],
        noteValue,
        dots,
        null,
        null,
        -1,
        false,
        null
    ];

    const measuresOf = staged => {
        const xml = saveMxmlOutput({ notation: { notationStaging: { 0: staged } } });
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        return Array.from(doc.getElementsByTagName("measure"));
    };

    // Each note in a measure as "pitch voice@start", the start in quarter notes, following
    // <backup> and <forward> the way a reader does. A rest is "R", a drum hit is its instrument
    // and a tied note ends in "~". A note of a chord starts with the note before it.
    const notesOf = measure => {
        const divisions = Number(measure.ownerDocument.querySelector("divisions").textContent);
        let position = 0,
            chordStart = 0;
        const notes = [];
        for (const element of measure.children) {
            if (element.tagName === "backup" || element.tagName === "forward") {
                const duration = Number(element.querySelector("duration").textContent);
                position += element.tagName === "backup" ? -duration : duration;
                expect(position).toBeGreaterThanOrEqual(0);
            }
            if (element.tagName !== "note") continue;
            const pitch = element.querySelector("rest")
                ? "R"
                : element.querySelector("unpitched")
                  ? element.querySelector("instrument").id
                  : element.querySelector("step").textContent +
                    element.querySelector("octave").textContent;
            const voice = element.querySelector("voice")?.textContent ?? "-";
            const tied = element.querySelector('tie[type="start"]') ? "~" : "";
            if (element.querySelector("chord")) {
                position = chordStart;
            } else {
                chordStart = position;
            }
            const start = Math.round((position / divisions) * 1000) / 1000;
            notes.push(`${pitch} ${voice}@${start}${tied}`);
            position += Number(element.querySelector("duration").textContent);
        }
        return notes;
    };

    it("writes the notes inside a note one after another from its start", () => {
        // A half-note C5 holding quarter notes E4 and G4, then D5, as notation.js stages it.
        const measures = measuresOf([
            "voice two",
            note("E4"),
            "voice two",
            note("G4"),
            "voice one",
            note("C5", 2),
            "one voice",
            note("D5", 2)
        ]);

        expect(measures).toHaveLength(1);
        expect(notesOf(measures[0])).toEqual(["C5 1@0", "D5 1@2", "E4 2@0", "G4 2@1"]);
    });

    it("starts a nested note with the note it is in at every depth", () => {
        // E4 is in C4, and F4 is in D4, which starts a quarter note later.
        const measures = measuresOf([
            "voice three",
            note("E4", 8),
            "voice two",
            note("C4"),
            "voice three",
            note("F4", 8),
            "voice two",
            note("D4"),
            "voice one",
            note("G4", 2),
            "one voice"
        ]);

        expect(notesOf(measures[0])).toEqual(["G4 1@0", "E4 2@0", "F4 2@1", "C4 3@0", "D4 3@1"]);
    });

    it("starts a nested note after a dotted note and a tuplet note", () => {
        const measures = measuresOf([
            "voice two",
            note("C4", 8, 1),
            "voice two",
            [["D4"], 1, 0, [3, 4], 8],
            "voice three",
            note("F4", 16),
            "voice two",
            note("E4", 16),
            "voice one",
            note("G4", 2),
            "one voice"
        ]);

        expect(notesOf(measures[0])).toEqual([
            "G4 1@0",
            "C4 2@0",
            "D4 2@0.75",
            "E4 2@1.083",
            "F4 3@1.083"
        ]);
    });

    it("gives a nested note its own voice while the one before it at its depth still plays", () => {
        // C4 is held under D4 for two beats, and E4 starts with F4 on beat 2.
        const measures = measuresOf([
            "voice three",
            note("C4", 2),
            "voice two",
            note("D4"),
            "voice three",
            note("E4"),
            "voice two",
            note("F4"),
            "voice one",
            note("G4", 2),
            "one voice"
        ]);

        expect(notesOf(measures[0])).toEqual(["G4 1@0", "C4 2@0", "D4 3@0", "F4 3@1", "E4 4@1"]);
    });

    it("ties two notes inside a note", () => {
        const measures = measuresOf([
            "voice two",
            note("E4", 8),
            "tie",
            "voice two",
            note("E4", 8),
            "voice one",
            note("C5"),
            "one voice"
        ]);

        expect(notesOf(measures[0])).toEqual(["C5 1@0", "E4 2@0~", "E4 2@0.5"]);
        expect(measures[0].querySelectorAll('tie[type="stop"]')).toHaveLength(1);
    });

    it("writes a nested note that starts after the barline in the next measure", () => {
        // A half note on beat 4 holding two quarter notes, split at the barline and tied.
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("E4"),
            "voice two",
            note("F4"),
            "voice one",
            note("G4"),
            "tie",
            note("G4"),
            "one voice"
        ]);

        expect(measures).toHaveLength(2);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3~", "E4 2@3"]);
        expect(notesOf(measures[1])).toEqual(["G4 1@0", "F4 2@0"]);
    });

    it("writes the drums inside a note one after another in the drum part", () => {
        const hit = (drum, noteValue = 4) => [[], noteValue, 0, null, null, -1, false, [drum]];
        const measures = measuresOf([
            "voice two",
            hit("snare drum"),
            "voice two",
            hit("snare drum"),
            "voice one",
            hit("kick drum", 2),
            "one voice"
        ]);

        expect(notesOf(measures[0])).toEqual(["D1-X2 1@0", "D1-X1 2@0", "D1-X1 2@1"]);
    });

    it("goes on from the end of the outer note when a nested note is longer", () => {
        const measures = measuresOf([
            "voice two",
            note("E4", 2),
            "voice one",
            note("C5"),
            "one voice",
            note("D5"),
            note("F5", 2)
        ]);

        expect(measures).toHaveLength(1);
        expect(notesOf(measures[0])).toEqual(["C5 1@0", "D5 1@1", "F5 1@2", "E4 2@0"]);
    });

    it.each([
        ["the last measure", []],
        ["a measure with more after it", [note("A4", 1)]]
    ])("ends the nested notes at the end of %s", (_label, after) => {
        const measures = measuresOf([
            "voice two",
            note("E4"),
            "voice two",
            note("C4"),
            "voice one",
            note("G4", 2),
            "one voice",
            note("G4", 2),
            ...after
        ]);
        const divisions = Number(measures[0].ownerDocument.querySelector("divisions").textContent);
        // Where a reader is when it reaches the barline or the end of the measure.
        let position = 0;
        for (const element of measures[0].children) {
            if (element.tagName === "barline") break;
            if (["note", "backup", "forward"].includes(element.tagName)) {
                if (element.tagName === "note" && element.querySelector("chord")) continue;
                const duration = Number(element.querySelector("duration").textContent);
                position += element.tagName === "backup" ? -duration : duration;
            }
        }
        expect(position).toBe(4 * divisions);
    });

    it("gives each level of nesting a voice of its own", () => {
        const measures = measuresOf([
            "voice three",
            note("G3", 8),
            "voice two",
            note("E4"),
            "voice one",
            note("C5", 2),
            "one voice",
            note("D5", 2)
        ]);

        expect(notesOf(measures[0])).toEqual(["C5 1@0", "D5 1@2", "G3 2@0", "E4 3@0"]);
    });

    it("writes each voice in the measures it plays in when the notes cross a barline", () => {
        // A dotted half, then a half note holding a half note, both split at the barline
        // and tied, the way the notes are staged when they reach it.
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("E4"),
            "tie",
            note("E4"),
            "voice one",
            note("G4"),
            "tie",
            note("G4"),
            "one voice",
            note("D4", 2)
        ]);

        expect(measures).toHaveLength(2);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3~", "E4 2@3~"]);
        expect(notesOf(measures[1])).toEqual(["G4 1@0", "D4 1@1", "E4 2@0"]);
        expect(measures[1].querySelectorAll('tie[type="stop"]')).toHaveLength(2);
    });

    it("writes the measures a nested note goes on into after the last outer note", () => {
        // A dotted half, then a quarter note holding a half note, split at the barline and
        // tied, with nothing after it.
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("E4"),
            "tie",
            note("E4"),
            "voice one",
            note("G4"),
            "one voice"
        ]);

        expect(measures).toHaveLength(2);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "E4 2@3~"]);
        expect(notesOf(measures[1])).toEqual(["E4 2@0"]);
        expect(measures[0].querySelector("barline")).toBeNull();
        expect(measures[1].querySelector("barline bar-style").textContent).toBe("light-heavy");
    });

    // The divisions each voice fills in a measure, after the last <backup> or <forward> into it.
    const voiceLengths = measure => {
        const lengths = {};
        for (const element of measure.querySelectorAll("note")) {
            if (element.querySelector("chord")) continue;
            const voice = element.querySelector("voice")?.textContent ?? "-";
            lengths[voice] =
                (lengths[voice] ?? 0) + Number(element.querySelector("duration").textContent);
        }
        return lengths;
    };

    const typesOf = (measure, voice) =>
        Array.from(measure.querySelectorAll("note"))
            .filter(element => element.querySelector("voice")?.textContent === voice)
            .map(
                element =>
                    element.querySelector("type").textContent +
                    ".".repeat(element.querySelectorAll("dot").length)
            );

    it("cuts a nested note at the barline after the last outer note and ties it over", () => {
        // A dotted half, then a quarter note holding a half note that runs past the barline.
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("E4", 2),
            "voice one",
            note("G4"),
            "one voice"
        ]);

        expect(measures).toHaveLength(2);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "E4 2@3~"]);
        expect(notesOf(measures[1])).toEqual(["E4 2@0"]);
        expect(voiceLengths(measures[0])).toEqual({ 1: 32, 2: 8 });
        expect(voiceLengths(measures[1])).toEqual({ 2: 8 });
        expect(typesOf(measures[0], "2")).toEqual(["quarter"]);
        expect(typesOf(measures[1], "2")).toEqual(["quarter"]);
        expect(measures[1].querySelectorAll('tie[type="stop"]')).toHaveLength(1);
        expect(measures[1].querySelectorAll('tied[type="stop"]')).toHaveLength(1);
    });

    it("cuts a nested note at the barline before the next outer note", () => {
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("E4", 2),
            "voice one",
            note("G4"),
            "one voice",
            note("D4", 2)
        ]);

        expect(measures).toHaveLength(2);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "E4 2@3~"]);
        expect(notesOf(measures[1])).toEqual(["D4 1@0", "E4 2@0"]);
        expect(voiceLengths(measures[0])).toEqual({ 1: 32, 2: 8 });
        expect(measures[1].querySelectorAll('tie[type="stop"]')).toHaveLength(1);
    });

    it("writes each part of a cut nested note as the note values that fill it", () => {
        // A whole note held under a quarter note on beat 2: a dotted half in the first
        // measure and a quarter in the second.
        const measures = measuresOf([
            note("C4"),
            "voice two",
            note("E4", 1),
            "voice one",
            note("G4"),
            "one voice",
            note("A4", 2)
        ]);

        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@1", "A4 1@2", "E4 2@1~"]);
        expect(typesOf(measures[0], "2")).toEqual(["half."]);
        expect(notesOf(measures[1])).toEqual(["E4 2@0"]);
        expect(voiceLengths(measures[1])).toEqual({ 2: 8 });
        expect(typesOf(measures[1], "2")).toEqual(["quarter"]);
    });

    it("ties a nested note over every barline it crosses", () => {
        // In 2/4, a whole note held under a quarter note on beat 2 runs through two barlines.
        const measures = measuresOf([
            "meter",
            2,
            4,
            note("C4"),
            "voice two",
            note("E4", 1),
            "voice one",
            note("G4"),
            "one voice"
        ]);

        expect(measures).toHaveLength(3);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@1", "E4 2@1~"]);
        expect(notesOf(measures[1])).toEqual(["E4 2@0~"]);
        expect(notesOf(measures[2])).toEqual(["E4 2@0"]);
        expect(measures.map(measure => voiceLengths(measure)[2])).toEqual([8, 16, 8]);
        expect(measures[1].querySelectorAll('tie[type="stop"]')).toHaveLength(1);
        expect(measures[2].querySelectorAll('tie[type="stop"]')).toHaveLength(1);
    });

    it("starts the slurs of a cut nested note on its first part and ends them on its last", () => {
        // In 2/4, a whole note held under a quarter note on beat 2 runs through two barlines.
        const measures = measuresOf([
            "meter",
            2,
            4,
            note("C4"),
            "voice two",
            "begin slur",
            "begin slur",
            note("E4", 1),
            "end slur",
            "end slur",
            "voice one",
            note("G4"),
            "one voice"
        ]);
        const slursIn = measure =>
            Array.from(measure.querySelectorAll("slur")).map(
                el => `${el.getAttribute("type")} ${el.getAttribute("number") ?? 1}`
            );

        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@1", "E4 2@1~"]);
        expect(measures.map(slursIn)).toEqual([["start 1", "start 2"], [], ["stop 2", "stop 1"]]);
    });

    it("keeps the marks of a cut nested note on the right part of it", () => {
        // A tie into the next nested note and the staccato stay on the last part, the
        // print text on the first.
        const staccato = [["E4"], 2, 0, null, null, -1, true, null];
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            staccato,
            "markup",
            "held",
            "tie",
            note("E4"),
            "voice one",
            note("G4"),
            "one voice",
            note("D4", 2, 1)
        ]);

        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "E4 2@3~"]);
        expect(notesOf(measures[1])).toEqual(["D4 1@0", "E4 2@0~", "E4 2@1"]);
        expect(measures[0].querySelector("words").textContent).toBe("held");
        expect(measures[1].querySelector("words")).toBeNull();
        expect(measures[0].querySelectorAll("staccato")).toHaveLength(0);
        expect(measures[1].querySelectorAll("staccato")).toHaveLength(1);
        expect(measures[1].querySelectorAll('tie[type="stop"]')).toHaveLength(2);
    });

    it("cuts a nested rest at the barline without tying it", () => {
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("R", 2),
            "voice one",
            note("G4"),
            "one voice"
        ]);

        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "R 2@3"]);
        expect(notesOf(measures[1])).toEqual(["R 2@0"]);
        expect(voiceLengths(measures[0])).toEqual({ 1: 32, 2: 8 });
        expect(voiceLengths(measures[1])).toEqual({ 2: 8 });
        expect(measures[1].querySelector("tie")).toBeNull();
    });

    it("cuts a nested tuplet at the barline into tied notes of the same tuplet", () => {
        // A triplet half note held under a quarter note on beat 4 runs a third of a beat
        // past the barline.
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            [["E4"], 1, 0, [3, 1], 2],
            "voice one",
            note("G4"),
            "one voice"
        ]);

        const divisions = Number(measures[0].querySelector("divisions").textContent);
        expect(divisions).toBe(24);
        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "E4 2@3~", "E4 2@3.667~"]);
        expect(notesOf(measures[1])).toEqual(["E4 2@0"]);
        expect(voiceLengths(measures[0])).toEqual({ 1: 96, 2: 24 });
        expect(voiceLengths(measures[1])).toEqual({ 2: 8 });
        expect(typesOf(measures[0], "2")).toEqual(["quarter", "eighth"]);
        expect(typesOf(measures[1], "2")).toEqual(["eighth"]);
        const nested = measures.flatMap(measure =>
            Array.from(measure.querySelectorAll("note")).filter(
                element => element.querySelector("voice").textContent === "2"
            )
        );
        expect(nested).toHaveLength(3);
        nested.forEach(element => {
            expect(element.querySelector("actual-notes").textContent).toBe("3");
            expect(element.querySelector("normal-notes").textContent).toBe("2");
        });
    });

    it("cuts a nested note with an unwritable tuplet length by its plain parts", () => {
        // 2/25 of a whole note is written as a rounded 3 divisions with no tuplet. Starting
        // on division 30, its first part is the 2 divisions left in the measure.
        const measures = measuresOf([
            note("C4", 2, 1),
            note("D4", 8),
            note("F4", 16),
            "voice two",
            [["E4"], 1, 0, [2.5, 5], 8],
            "voice one",
            note("G4", 16),
            "one voice"
        ]);

        expect(voiceLengths(measures[0])).toEqual({ 1: 32, 2: 2 });
        expect(voiceLengths(measures[1])).toEqual({ 2: 1 });
        expect(typesOf(measures[0], "2")).toEqual(["16th"]);
        expect(typesOf(measures[1], "2")).toEqual(["32nd"]);
    });

    it("cuts a nested tuplet into plain notes where no notes of the tuplet fit", () => {
        // A triplet eighth, 128 divisions on a 1536 grid, starts 6 divisions before the
        // barline. No triplet notes add up to 6, so that part is a plain 256th.
        const measures = measuresOf([
            note("C4", 2, 1),
            note("D4", 8, 1),
            note("E4", 32, 1),
            note("F4", 128, 1),
            "voice two",
            [["A4"], 1, 0, [3, 4], 8],
            "voice one",
            [["G4"], 1, 0, [2, 128], 128],
            "one voice"
        ]);

        expect(voiceLengths(measures[0])).toEqual({ 1: 1536, 2: 6 });
        expect(voiceLengths(measures[1])).toEqual({ 2: 122 });
        expect(typesOf(measures[0], "2")).toEqual(["256th"]);
        const [first] = Array.from(measures[0].querySelectorAll("note")).filter(
            element => element.querySelector("voice").textContent === "2"
        );
        expect(first.querySelector("time-modification")).toBeNull();
        expect(first.querySelector('tie[type="start"]')).not.toBeNull();
        expect(measures[1].querySelector('tie[type="stop"]')).not.toBeNull();
        // No eighths add up to the 122 divisions left, so the continuation is one eighth
        // at the ratio that makes it exactly that long.
        const [rest] = Array.from(measures[1].querySelectorAll("note")).filter(
            element => element.querySelector("voice").textContent === "2"
        );
        expect(rest.querySelector("type").textContent).toBe("eighth");
        const actual = Number(rest.querySelector("actual-notes").textContent);
        const normal = Number(rest.querySelector("normal-notes").textContent);
        expect([actual, normal]).toEqual([96, 61]);
        expect(((1536 / 8) * normal) / actual).toBe(
            Number(rest.querySelector("duration").textContent)
        );
    });

    it("gives a passage that starts while an earlier one still sounds voices of its own", () => {
        // E4 is held under C5 for two beats; D5 on beat 2 holds F4, which must not share
        // E4's voice.
        const measures = measuresOf([
            "voice two",
            note("E4", 2),
            "voice one",
            note("C5"),
            "one voice",
            "voice two",
            note("F4"),
            "voice one",
            note("D5"),
            "one voice",
            note("G5", 2)
        ]);

        expect(notesOf(measures[0])).toEqual(["C5 1@0", "D5 1@1", "G5 1@2", "E4 2@0", "F4 3@1"]);
    });

    it("keeps the voice of a nested note held over the barline from the passages after it", () => {
        // E4 is held under G4 from beat 4 into the next measure. F4 and B4 start under the
        // next two notes while it still sounds, and B4 also while F4 does.
        const measures = measuresOf([
            note("C4", 2, 1),
            "voice two",
            note("E4", 2, 1),
            "voice one",
            note("G4"),
            "one voice",
            "voice two",
            note("F4", 2),
            "voice one",
            note("A4"),
            "one voice",
            "voice two",
            note("B4"),
            "voice one",
            note("C5"),
            "one voice",
            note("D5", 2)
        ]);

        expect(notesOf(measures[0])).toEqual(["C4 1@0", "G4 1@3", "E4 2@3~"]);
        expect(notesOf(measures[1])).toEqual([
            "A4 1@0",
            "C5 1@1",
            "D5 1@2",
            "E4 2@0",
            "F4 3@0",
            "B4 4@1"
        ]);
    });

    it("starts and stops a slur around nested notes on those notes", () => {
        // A Slur block around two notes inside a note: notation.js stages "begin slur" before
        // the voice marker, which is staged when the first note plays.
        const slurs = staged =>
            Array.from(measuresOf(staged)[0].querySelectorAll("note")).map(
                element =>
                    element.querySelector("step").textContent +
                    (element.querySelector('slur[type="start"]') ? "(" : "") +
                    (element.querySelector('slur[type="stop"]') ? ")" : "")
            );

        expect(
            slurs([
                "begin slur",
                "voice two",
                note("E4", 8),
                note("F4", 8),
                "end slur",
                "voice one",
                note("C5", 2),
                "one voice",
                note("D5", 2)
            ])
        ).toEqual(["C", "D", "E(", "F)"]);
        expect(
            slurs([
                note("B4"),
                "begin slur",
                "voice two",
                note("E4", 8),
                "voice one",
                note("C5"),
                "one voice",
                note("D5", 2),
                "end slur"
            ])
        ).toEqual(["B", "C", "D)", "E("]);
    });

    it("keeps tuplets and rests inside a note on the same beats", () => {
        const triplet = pitch => [[pitch], 1, 0, [3, 4], 8];
        const measures = measuresOf([
            "voice two",
            triplet("E4"),
            triplet("R"),
            triplet("G4"),
            "voice one",
            note("C5"),
            "one voice",
            note("D5")
        ]);

        expect(notesOf(measures[0])).toEqual([
            "C5 1@0",
            "D5 1@1",
            "E4 2@0",
            "R 2@0.333",
            "G4 2@0.667"
        ]);
        const divisions = Number(measures[0].querySelector("divisions").textContent);
        const tuplets = Array.from(measures[0].querySelectorAll("note")).filter(element =>
            element.querySelector("time-modification")
        );
        expect(tuplets).toHaveLength(3);
        tuplets.forEach(element =>
            expect(Number(element.querySelector("duration").textContent) * 3).toBe(divisions)
        );
    });

    it("keeps short notes inside a note on the same beats", () => {
        const measures = measuresOf([
            "voice two",
            note("E4", 64),
            note("F4", 64),
            note("G4", 32, 1),
            "voice one",
            note("C5", 16),
            "one voice",
            note("D5", 16, 1)
        ]);

        expect(notesOf(measures[0])).toEqual([
            "C5 1@0",
            "D5 1@0.25",
            "E4 2@0",
            "F4 2@0.063",
            "G4 2@0.125"
        ]);
    });

    it("preserves instrument references in nested voices", () => {
        const staged = (pitch, duration, instrument) => [
            [pitch],
            duration,
            0,
            null,
            null,
            false,
            false,
            null,
            instrument
        ];

        const measures = measuresOf([
            "voice two",
            staged("E4", 4, "flute"),
            "voice one",
            staged("C5", 2, "violin"),
            "one voice",
            staged("D5", 2, "violin")
        ]);

        const doc = measures[0].ownerDocument;

        const names = new Map(
            Array.from(doc.querySelectorAll("score-instrument")).map(i => [
                i.getAttribute("id"),
                i.querySelector("instrument-name").textContent
            ])
        );

        const notes = Array.from(measures[0].querySelectorAll("note")).filter(n =>
            n.querySelector("pitch")
        );

        expect(
            notes.map(n => names.get(n.querySelector("instrument")?.getAttribute("id")))
        ).toEqual(["violin", "violin", "flute"]);
    });

    it("starts every note of a chord in a nested passage together", () => {
        const measures = measuresOf([
            "voice two",
            [["E4", "G4"], 4, 0, null, null, -1, false, null],
            "voice one",
            [["C5", "E5"], 2, 0, null, null, -1, false, null],
            "one voice",
            note("D5", 2)
        ]);

        expect(notesOf(measures[0])).toEqual(["C5 1@0", "E5 1@0", "D5 1@2", "E4 2@0", "G4 2@0"]);
    });

    it("accents and plays as harmonics the notes the blocks are around", () => {
        // An accent around a nested note is staged before its voice marker, since the marker
        // is staged when the note plays.
        const marked = staged =>
            Array.from(measuresOf(staged)[0].querySelectorAll("note")).map(
                element =>
                    element.querySelector("step").textContent +
                    (element.querySelector("accent") ? "!" : "") +
                    (element.querySelector("harmonic") ? "o" : "")
            );

        expect(
            marked([
                "begin articulation",
                "voice two",
                note("E4"),
                "end articulation",
                "voice one",
                note("C5", 2),
                "one voice",
                note("D5", 2)
            ])
        ).toEqual(["C", "D", "E!"]);
        expect(
            marked([
                "voice two",
                note("E4"),
                "begin harmonics",
                "voice two",
                note("G4"),
                "end harmonics",
                "voice one",
                note("C5", 2),
                "one voice"
            ])
        ).toEqual(["C", "E", "Go"]);
        expect(
            marked([
                "begin articulation",
                "voice two",
                note("E4"),
                "voice one",
                note("C5", 2),
                "one voice",
                "end articulation",
                note("D5", 2)
            ])
        ).toEqual(["C!", "D", "E!"]);
    });

    it("writes print text inside a nested note with that note", () => {
        const measures = measuresOf([
            "voice two",
            note("E4"),
            "markup",
            "inside",
            "voice one",
            note("C5", 2),
            "one voice",
            note("D5", 2)
        ]);

        const children = Array.from(measures[0].children);
        const words = children.find(element => element.tagName === "direction");
        const after = children[children.indexOf(words) + 1];
        expect(measures[0].querySelectorAll("words")).toHaveLength(1);
        expect(words.querySelector("words").textContent).toBe("inside");
        expect(children[children.indexOf(words) - 1].tagName).toBe("backup");
        expect(after.querySelector("step").textContent).toBe("E");
        expect(after.querySelector("voice").textContent).toBe("2");
    });

    it("reads print text that matches a voice marker as text", () => {
        const measures = measuresOf([note("C4"), "markup", "voice two", note("D4")]);

        expect(notesOf(measures[0])).toEqual(["C4 -@0", "D4 -@1"]);
        expect(measures[0].querySelector("words").textContent).toBe("voice two");
    });

    it("writes no voices for a part without nested notes", () => {
        const measures = measuresOf([note("C4"), note("D4"), note("E4", 2)]);

        expect(measures[0].querySelector("voice")).toBeNull();
        expect(measures[0].querySelector("backup")).toBeNull();
    });
});
