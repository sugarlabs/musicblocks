/**
 * @license
 * MusicBlocks v3.6.2
 * Copyright (C) 2025 Anubhab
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
const { setupIntervalsActions } = require("../IntervalsActions");
const { Logo } = require("../../logo");

describe("setupIntervalsActions", () => {
    let activity;
    let turtle;
    let logo;

    beforeEach(() => {
        jest.resetModules();

        global._ = x => x;
        global.NOINPUTERRORMSG = "NOINPUT";
        global.NANERRORMSG = "Not a number.";
        global.isUnsafeObjectKey = key => ["__proto__", "constructor", "prototype"].includes(key);

        // Mock temperament globals only for this test
        global.isCustomTemperament = jest.fn(() => false);
        global.isTrueEDO = jest.fn(() => true);
        global.TEMPERAMENT = { equal: { pitchNumber: 12 } };

        // Set up test-specific mocks for SEMITONETOINTERVALMAP and ALLNOTESTEP
        global.SEMITONETOINTERVALMAP = Array(13)
            .fill(null)
            .map(() => Array(7).fill("perfect"));

        global.MUSICALMODES = {
            major: [2, 2, 1, 2, 2, 2, 1],
            minor: [2, 1, 2, 2, 1, 2, 2],
            custom: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
        };

        global.ALLNOTESTEP = {
            "Cb": 0,
            "C": 1,
            "C#": 2,
            "Db": 2,
            "D": 3,
            "D#": 4,
            "Eb": 4,
            "E": 5,
            "E#": 6,
            "Fb": 5,
            "F": 6,
            "F#": 7,
            "Gb": 7,
            "G": 8,
            "G#": 9,
            "Ab": 9,
            "A": 10,
            "A#": 11,
            "Bb": 11,
            "B": 12,
            // B# is spelled in the octave of its letter but sounds as the next C.
            "B#": 13
        };

        global.pitchToNumber = jest.fn((note, octave, keySig, temperament) => {
            return global.ALLNOTESTEP[note] || 0;
        });

        global.GetNotesForInterval = jest.fn(() => ({
            firstNote: "C",
            secondNote: "G",
            octave: 0
        }));

        global.getNote = jest.fn(() => ["C"]);
        global.getModeLength = jest.fn(() => 7);
        global.getCurrentEDO = jest.fn(() => 12);

        global.MusicBlocks = { isRun: false };
        global.Mouse = { getMouseFromTurtle: jest.fn() };

        global.Singer = {};

        turtle = {
            singer: {
                keySignature: "C major",
                transposition: 0,
                movable: false,
                intervals: [],
                chordIntervals: [],
                semitoneIntervals: [],
                ratioIntervals: [],
                noteDirection: 1,
                inDefineMode: false,
                defineMode: []
            }
        };

        logo = {
            synth: {
                inTemperament: null,
                startingPitch: null,
                changeInTemperament: false
            },
            notation: {
                notationKey: jest.fn()
            },
            temperamentSelected: [],
            turtles: { ithTurtle: () => turtle },
            setClampListener: Logo.prototype.setClampListener,
            // The real one appends a counter; the old fixed name keeps these lookups readable.
            constructListenerName: (prefix, blk, turtle) => `_${prefix}_${turtle}_${blk}`,
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn()
        };

        activity = {
            turtles: {
                ithTurtle: () => turtle
            },
            blocks: {
                blockList: {},
                updateBlockText: jest.fn()
            },
            logo,
            errorMsg: jest.fn()
        };
        logo.blockList = activity.blocks.blockList;

        setupIntervalsActions(activity);
    });

    afterEach(() => {
        // Clean up globals to prevent test pollution
        delete global.isCustomTemperament;
        delete global.isTrueEDO;
        delete global.TEMPERAMENT;
    });

    describe("GetModename", () => {
        test("returns exact mode key from MUSICALMODES", () => {
            expect(Singer.IntervalsActions.GetModename("major")).toBe("major");
            expect(Singer.IntervalsActions.GetModename("minor")).toBe("minor");
        });

        test("returns 'major' as fallback when no match is found", () => {
            expect(Singer.IntervalsActions.GetModename("nonexistent")).toBe("major");
            expect(Singer.IntervalsActions.GetModename("invalidMode")).toBe("major");
        });

        test("handles invalid input gracefully", () => {
            expect(Singer.IntervalsActions.GetModename(null)).toBe("major");
            expect(Singer.IntervalsActions.GetModename(undefined)).toBe("major");
            expect(Singer.IntervalsActions.GetModename("")).toBe("major");
            expect(Singer.IntervalsActions.GetModename(123)).toBe("major");
        });

        test("matches localized mode name via _() function", () => {
            // Mock _() to return a localized version
            global._ = x => (x === "minor" ? "moll" : x);

            // When searching for localized name, it should find the original key
            expect(Singer.IntervalsActions.GetModename("moll")).toBe("minor");

            // Reset the mock
            global._ = x => x;
        });

        test("prefers exact key match over localized match", () => {
            // Create a fresh MUSICALMODES where "moll" comes before a mode that localizes to "moll"
            const originalModes = global.MUSICALMODES;
            global.MUSICALMODES = {
                moll: [2, 1, 2, 2, 1, 3, 1],
                minor: [2, 1, 2, 2, 1, 2, 2]
            };

            // Mock _() to translate "minor" to "moll"
            global._ = x => (x === "minor" ? "moll" : x);

            // "moll" should match the exact key "moll" since it's checked in the condition first
            expect(Singer.IntervalsActions.GetModename("moll")).toBe("moll");

            // Restore original
            global.MUSICALMODES = originalModes;
            global._ = x => x;
        });
    });

    test("GetIntervalNumber base case", () => {
        expect(typeof Singer.IntervalsActions.GetIntervalNumber(0)).toBe("number");
    });

    test("GetIntervalNumber octave > 1", () => {
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "C",
            octave: 2
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBeGreaterThan(12);
    });

    test("GetIntervalNumber octave < -1", () => {
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "D",
            octave: -3
        });
        expect(typeof Singer.IntervalsActions.GetIntervalNumber(0)).toBe("number");
    });

    test("GetIntervalNumber handles B to B# (same octave)", () => {
        // B (12) to B# (13) is an augmented unison: 1 semitone
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "B",
            secondNote: "B#",
            octave: 0
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(1);
    });

    test("GetIntervalNumber handles B up to Cb as the same pitch", () => {
        // B4 up to Cb5 is a diminished second: Cb5 sounds as B4, so 0 semitones
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "B",
            secondNote: "Cb",
            octave: 0
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(0);
    });

    test("GetIntervalNumber handles C to Cb (same octave)", () => {
        // C (1) to Cb (0) should be 1 semitone
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "Cb",
            octave: 0
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(1);
    });

    test("GetIntervalNumber handles Cb up to B in the same octave", () => {
        // Cb4 sounds as B3, so Cb4 up to B4 is an augmented seventh: 12 semitones
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "Cb",
            secondNote: "B",
            octave: 0
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(12);
    });

    test("GetIntervalNumber handles Cb down to B as the same pitch", () => {
        // Cb4 down to B3 is a diminished second below: 0 semitones
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "Cb",
            secondNote: "B",
            octave: -1
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(0);
    });

    test("GetIntervalNumber handles normal interval correctly", () => {
        // C (1) to G (8) should be 7 semitones (perfect fifth)
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "G",
            octave: 0
        });
        expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(7);
    });

    test("GetCurrentInterval normal", () => {
        expect(typeof Singer.IntervalsActions.GetCurrentInterval(0)).toBe("string");
    });

    test("GetCurrentInterval perfect octave above", () => {
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "C",
            octave: 2
        });
        expect(typeof Singer.IntervalsActions.GetCurrentInterval(0)).toBe("string");
    });

    test("GetCurrentInterval perfect octave below", () => {
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "C",
            octave: -1
        });
        expect(typeof Singer.IntervalsActions.GetCurrentInterval(0)).toBe("string");
    });

    test("GetCurrentInterval octave < -1", () => {
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "G",
            secondNote: "C",
            octave: -2
        });
        expect(typeof Singer.IntervalsActions.GetCurrentInterval(0)).toBe("string");
    });

    test("GetCurrentInterval totalIntervals > 21", () => {
        GetNotesForInterval.mockReturnValueOnce({
            firstNote: "C",
            secondNote: "B",
            octave: 3
        });
        expect(typeof Singer.IntervalsActions.GetCurrentInterval(0)).toBe("string");
    });

    describe("GetCurrentInterval with custom temperaments", () => {
        beforeEach(() => {
            logo.synth.inTemperament = "custom_edo19";
            global.TEMPERAMENT.custom_edo19 = { pitchNumber: 19 };

            // Extend SEMITONETOINTERVALMAP so indices up to 24 are accessible
            global.SEMITONETOINTERVALMAP = Array(25)
                .fill(null)
                .map(() => Array(7).fill("test_interval"));
        });

        test("19-EDO overflow guard triggers at > 28 (not > 21)", () => {
            // C→B (diff=11), octave=1 → totalIntervals = 11 + 19 = 30
            // 30 > 28 → trigger overflow, reduce by 19 → 11
            const notes = { firstNote: "C", secondNote: "B", octave: 1 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            const result = Singer.IntervalsActions.GetCurrentInterval(0);
            // lastWord = ", plus one octave" → "test_interval, plus one octave"
            expect(result).toContain("plus");
            expect(result).toContain("octave");
        });

        test("19-EDO overflow with multiple octaves uses correct plural", () => {
            // C→B (diff=11), octave=2 → totalIntervals = 11 + 19 + 19 = 49
            // 49 > 28 → trigger overflow, reduce: 49-19=30, 30-19=11
            const notes = { firstNote: "C", secondNote: "B", octave: 2 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            const result = Singer.IntervalsActions.GetCurrentInterval(0);
            // lastWord = ", plus two octaves"
            expect(result).toContain("plus");
            expect(result).toContain("two");
            expect(result).toContain("octaves");
        });

        test("19-EDO small interval skips overflow guard", () => {
            // C→D# (diff=3), octave=0 → totalIntervals = 3
            // 3 > 28 → false, no overflow
            const notes = { firstNote: "C", secondNote: "D#", octave: 0 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            const result = Singer.IntervalsActions.GetCurrentInterval(0);
            expect(result).toBe("test_interval"); // no lastWord
        });

        test("12-EDO regression: same behavior as before temperament fix", () => {
            // Reset to default 12-EDO temperament
            logo.synth.inTemperament = null;
            delete global.TEMPERAMENT.custom_edo19;

            // Use default mock SEMITONETOINTERVALMAP (13×7 "perfect")
            global.SEMITONETOINTERVALMAP = Array(13)
                .fill(null)
                .map(() => Array(7).fill("perfect"));

            // C→G (diff=7), octave=0 → totalIntervals = 7
            const notes = { firstNote: "C", secondNote: "G", octave: 0 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            const result = Singer.IntervalsActions.GetCurrentInterval(0);
            // SEMITONETOINTERVALMAP[7][4] = "perfect", no lastWord
            expect(result).toBe("perfect");
        });
    });

    describe("GetIntervalSemitones", () => {
        test("calculates correct semitones for standard intervals within one octave", () => {
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "C", 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "Db", 0)).toBe(1);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D", 0)).toBe(2);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "Eb", 0)).toBe(3);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "E", 0)).toBe(4);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "F", 0)).toBe(5);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "F#", 0)).toBe(6);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "G", 0)).toBe(7);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "Ab", 0)).toBe(8);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "A", 0)).toBe(9);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "Bb", 0)).toBe(10);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "B", 0)).toBe(11);
        });

        test("calculates correct semitones across octave boundaries", () => {
            // B4 up to D5 is a minor third (3 semitones)
            expect(Singer.IntervalsActions.GetIntervalSemitones("B", "D", 0)).toBe(3);
            // C4 up to C5 is an octave (12 semitones)
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "C", 1)).toBe(12);
            // C4 up to D5 is a major ninth (14 semitones)
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D", 1)).toBe(14);
            // C4 up to D6 is 2 octaves + major second (26 semitones)
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D", 2)).toBe(26);
        });

        test("calculates correct semitones for descending intervals", () => {
            // G4 down to C4 is a fifth (7 semitones)
            expect(Singer.IntervalsActions.GetIntervalSemitones("G", "C", -1)).toBe(7);
            // C5 down to C4 is an octave (12 semitones)
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "C", -1)).toBe(12);
        });

        test("defensively handles non-string, empty, or NaN pitch inputs", () => {
            expect(Singer.IntervalsActions.GetIntervalSemitones(null, "C", 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", undefined, 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones("", "C", 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "", 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones(NaN, "C", 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", NaN, 0)).toBe(0);
        });

        test("returns zero when pitch converter mock returns NaN or non-number", () => {
            global.pitchToNumber.mockReturnValueOnce(NaN);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D", 0)).toBe(0);

            global.pitchToNumber.mockReturnValueOnce("not-a-number");
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D", 0)).toBe(0);
        });

        test("calculates correct semitones for repeated accidentals such as C### and G###", () => {
            // C### and G### are both 3 sharps above their natural notes; distance is 7 semitones (fifth)
            expect(Singer.IntervalsActions.GetIntervalSemitones("C###", "G###", 0)).toBe(7);
            // Unequal repeated accidentals ensure the third accidental on the destination is counted
            expect(Singer.IntervalsActions.GetIntervalSemitones("C##", "G###", 0)).toBe(8);
            // Dbbb and Abbb are both 3 flats below their natural notes; distance is 7 semitones
            expect(Singer.IntervalsActions.GetIntervalSemitones("Dbbb", "Abbb", 0)).toBe(7);
        });

        test("calculates correct semitones for asymmetric Unicode double-sharp (𝄪) and double-flat (𝄫)", () => {
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D𝄫", 0)).toBe(0);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "D𝄪", 0)).toBe(4);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C", "F𝄫", 0)).toBe(3);
            expect(Singer.IntervalsActions.GetIntervalSemitones("C𝄪", "G", 0)).toBe(5);
        });
    });

    describe("Microtonal and temperament diatonic interval names in GetCurrentInterval", () => {
        let originalTemperament;
        let originalMap;
        let originalPitchToNumber;
        let originalGetCurrentEDO;

        beforeEach(() => {
            originalTemperament = logo.synth.inTemperament;
            originalMap = global.SEMITONETOINTERVALMAP;
            originalPitchToNumber = global.pitchToNumber;
            originalGetCurrentEDO = global.getCurrentEDO;

            // Load real SEMITONETOINTERVALMAP
            const { SEMITONETOINTERVALMAP: REAL_MAP } = require("../../utils/musicutils-i18n.js");
            global.SEMITONETOINTERVALMAP = REAL_MAP;

            // Use real pitchToNumber to verify full integration across temperaments
            const {
                pitchToNumber: realPitchToNumber
            } = require("../../utils/musicutils-pitchscale.js");
            global.pitchToNumber = realPitchToNumber;

            const {
                getCurrentEDO: realGetCurrentEDO
            } = require("../../utils/musicutils-temperament.js");
            global.getCurrentEDO = realGetCurrentEDO;

            global.TEMPERAMENT = {
                "equal": { pitchNumber: 12 },
                "equal19": { pitchNumber: 19 },
                "equal31": { pitchNumber: 31 },
                "equal53": { pitchNumber: 53 },
                // The real definition, so pitch positions and the octave length agree.
                "1/4 comma meantone": {
                    pitchNumber: require("../../utils/musicutils-temperament.js").TEMPERAMENT[
                        "1/4 comma meantone"
                    ].pitchNumber
                },
                "just intonation": { pitchNumber: 12 },
                "Pythagorean": { pitchNumber: 12 }
            };
        });

        afterEach(() => {
            logo.synth.inTemperament = originalTemperament;
            global.SEMITONETOINTERVALMAP = originalMap;
            global.pitchToNumber = originalPitchToNumber;
            global.getCurrentEDO = originalGetCurrentEDO;
        });

        test("19-EDO recognizes standard diatonic intervals correctly", () => {
            logo.synth.inTemperament = "equal19";

            const check = (first, second, oct = 0) => {
                const notes = { firstNote: first, secondNote: second, octave: oct };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);
                return Singer.IntervalsActions.GetCurrentInterval(0);
            };

            expect(check("C", "G")).toBe("Perfect fifth");
            expect(check("C", "E")).toBe("Major third");
            expect(check("C", "Eb")).toBe("Minor third");
            expect(check("C", "F#")).toBe("Augmented fourth");
            expect(check("C", "Gb")).toBe("Diminished fifth");
            expect(check("C", "C", 1)).toBe("Perfect octave");
            expect(check("C", "D", 1)).toBe("Major ninth");
            expect(check("G", "C", -1)).toBe("Perfect fifth below");
            expect(check("C", "C", -1)).toBe("Perfect octave below");
            expect(check("C", "D", 2)).toBe("Major second, plus two octaves");
        });

        test("31-EDO recognizes standard diatonic intervals without misidentification", () => {
            logo.synth.inTemperament = "equal31";

            const check = (first, second, oct = 0) => {
                const notes = { firstNote: first, secondNote: second, octave: oct };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);
                return Singer.IntervalsActions.GetCurrentInterval(0);
            };

            expect(check("C", "G")).toBe("Perfect fifth");
            expect(check("C", "E")).toBe("Major third");
            expect(check("C", "Eb")).toBe("Minor third");
            expect(check("C", "C", 1)).toBe("Perfect octave");
            expect(check("C", "D", 1)).toBe("Major ninth");
            expect(check("G", "C", -1)).toBe("Perfect fifth below");
            // Regression: C##6 down to Dbb4 in 31-EDO reduces two semitone octaves (26 -> 2)
            // for SEMITONETOINTERVALMAP lookup, which has no entry for letterGap=6; the
            // step fallback must pair with the single 31-step octave removed (61 -> 30).
            expect(check("C##", "Dbb", -2)).toBe("30 steps,  one octave below");
        });

        test("31-EDO unmapped fallback counts active-step octaves rather than semitone octaves (C##6 to Dbb4 and C##4 to Ebb6)", () => {
            logo.synth.inTemperament = "equal31";

            const downNotes = { firstNote: "C##", secondNote: "Dbb", octave: -2 };
            GetNotesForInterval.mockReturnValueOnce(downNotes);
            GetNotesForInterval.mockReturnValueOnce(downNotes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe(
                "30 steps,  one octave below"
            );

            // C##4 up to Ebb6 in 31-EDO spans 68 steps (two active-step octaves + 6 steps)
            // while semitones = 24 only triggers one semitone-octave reduction (24 -> 12).
            const upNotes = { firstNote: "C##", secondNote: "Ebb", octave: 2 };
            GetNotesForInterval.mockReturnValueOnce(upNotes);
            GetNotesForInterval.mockReturnValueOnce(upNotes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("6 steps, plus two octaves");
        });

        test("1/4 comma meantone recognizes diatonic intervals", () => {
            logo.synth.inTemperament = "1/4 comma meantone";

            const check = (first, second, oct = 0) => {
                const notes = { firstNote: first, secondNote: second, octave: oct };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);
                return Singer.IntervalsActions.GetCurrentInterval(0);
            };

            expect(check("C", "G")).toBe("Perfect fifth");
            expect(check("C", "E")).toBe("Major third");
            expect(check("C", "C", 1)).toBe("Perfect octave");
        });

        test("just intonation and Pythagorean recognize diatonic intervals", () => {
            const check = (first, second, oct = 0) => {
                const notes = { firstNote: first, secondNote: second, octave: oct };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);
                return Singer.IntervalsActions.GetCurrentInterval(0);
            };

            logo.synth.inTemperament = "just intonation";
            expect(check("C", "G")).toBe("Perfect fifth");
            expect(check("C", "E")).toBe("Major third");
            expect(check("C", "C", 1)).toBe("Perfect octave");

            logo.synth.inTemperament = "Pythagorean";
            expect(check("C", "G")).toBe("Perfect fifth");
            expect(check("C", "E")).toBe("Major third");
            expect(check("C", "C", 1)).toBe("Perfect octave");
        });

        test("53-EDO recognizes diatonic intervals with repeated accidentals such as C### and G###", () => {
            // Register 53-EDO where the real EDO resolver reads it.
            const temperaments = require("../../utils/musicutils-temperament.js");
            temperaments.addTemperamentToDictionary("equal53", { pitchNumber: 53 });
            const realPitchToNumber = global.pitchToNumber;
            // 53-EDO positions: a fifth is 31 steps and a sharp (apotome) is 5.
            const steps53 = { "C###": 15, "G###": 46 };
            global.pitchToNumber = (note, oct, key, temperament) =>
                temperament === "equal53"
                    ? steps53[note]
                    : realPitchToNumber(note, oct, key, temperament);

            try {
                logo.synth.inTemperament = "equal53";
                expect(global.getCurrentEDO("equal53")).toBe(53);

                const notes = { firstNote: "C###", secondNote: "G###", octave: 0 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                // 31 active steps: the 53-EDO path is the one being checked.
                expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(31);

                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);
                // Named from the standard spelling, not reported as "31 steps".
                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("Perfect fifth");
            } finally {
                delete temperaments.TEMPERAMENT.equal53;
            }
        });
    });

    describe("GetModename exact-vs-localized match precedence", () => {
        afterEach(() => {
            global._ = x => x;
        });

        test("prioritizes exact mode name over localized mode name", () => {
            // With a non-identity _(), "_mode === mode" and "_(_mode) === mode" are genuinely
            // different conditions. This confirms the exact-match clause is what finds "minor"
            // here, not an incidental side effect of _() being the identity function elsewhere.
            global._ = x => `${x}_localized`;

            expect(Singer.IntervalsActions.GetModename("minor")).toBe("minor");
        });
    });

    describe("GetIntervalNumber precise octave and wrap-around values", () => {
        // Same note letter on both ends keeps letterGap out of play, isolating the
        // octave-sign handling (below-wrap at line ~110, Math.abs at line ~113).
        test("octave === 0 evaluates identical notes to 0 semitones (unison)", () => {
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: "C",
                secondNote: "C",
                octave: 0
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(0);
        });

        test("octave === -1 wraps a single octave below", () => {
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: "C",
                secondNote: "C",
                octave: -1
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(12);
        });

        test("octave === -2 combines the below-wrap with the Math.abs(octave) accumulation", () => {
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: "C",
                secondNote: "C",
                octave: -2
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(24);
        });

        test("octave === 1 accumulates one temperament length without the below-wrap", () => {
            GetNotesForInterval.mockReturnValueOnce({ firstNote: "C", secondNote: "C", octave: 1 });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(12);
        });

        test("overflow-guard boundary: totalIntervals === temperamentLength + 9 is exact, not exceeded", () => {
            GetNotesForInterval.mockReturnValueOnce({ firstNote: "C", secondNote: "A", octave: 1 });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(21);
        });

        test("one semitone past the overflow-guard boundary still returns the raw (unreduced) count", () => {
            // GetIntervalNumber never reduces the value itself; the reduction only
            // happens later, in GetCurrentInterval. This pins the raw input to that step.
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: "C",
                secondNote: "A#",
                octave: 1
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(22);
        });

        test("octave === 0 counts up from the first note, across C when needed", () => {
            // G up to E (G4 -> E5) is a major sixth, not the minor third G4 -> E4.
            GetNotesForInterval.mockReturnValueOnce({ firstNote: "G", secondNote: "E", octave: 0 });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(9);
        });

        test("reads lowercase note letters", () => {
            // Like the real pitchToNumber, accept lowercase names.
            pitchToNumber.mockImplementation(note => ALLNOTESTEP[note.toUpperCase()] || 0);
            GetNotesForInterval.mockReturnValueOnce({ firstNote: "a", secondNote: "c", octave: 0 });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(3);
        });

        test("adds no octave shift for names that do not start with a letter", () => {
            // Without a letter to count, a unison must stay 0 steps, not 12.
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: "sol",
                secondNote: "sol",
                octave: 0
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(0);
        });

        test("octave === -1 counts down from the first note", () => {
            // G down to E (G4 -> E4) is a minor third.
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: "G",
                secondNote: "E",
                octave: -1
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(3);
        });

        test.each([
            ["A", "C", 3],
            ["A", "E", 7],
            ["B", "F", 6],
            ["G", "D", 7],
            ["E", "C", 8]
        ])("%s up to %s across C (octave === 0) is %i semitones", (first, second, steps) => {
            GetNotesForInterval.mockReturnValueOnce({
                firstNote: first,
                secondNote: second,
                octave: 0
            });
            expect(Singer.IntervalsActions.GetIntervalNumber(0)).toBe(steps);
        });
    });

    describe("GetCurrentInterval precise wording assertions", () => {
        test("octave === 0 evaluates identical notes to Perfect unison", () => {
            const notes = { firstNote: "C", secondNote: "C", octave: 0 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("perfect");
        });

        test.each([
            [-2, "Two perfect octaves below"],
            [-3, "Three perfect octaves below"],
            [-4, "Four perfect octaves below"],
            [-5, "Five perfect octaves below"],
            [-6, "Six perfect octaves below"],
            [-7, "Seven perfect octaves below"],
            [-8, "Eight perfect octaves below"],
            [-9, "Nine perfect octaves below"]
        ])("octave === %i produces %j", (octave, expected) => {
            const notes = { firstNote: "C", secondNote: "C", octave };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe(expected);
        });

        test("octave === -1 omits the octave-count prefix that only applies when octave < -1", () => {
            const notes = { firstNote: "C", secondNote: "C", octave: -1 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("Perfect octave below");
        });

        test("overflow-guard 'plus one octave' wording uses singular octave and the 'one' word", () => {
            const notes = { firstNote: "C", secondNote: "B", octave: 1 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("perfect, plus one octave");
        });

        test("overflow-guard boundary: exactly temperamentLength + 9 reports raw step count, unreduced", () => {
            const notes = { firstNote: "C", secondNote: "A", octave: 1 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("21 steps");
        });

        test("overflow-guard boundary: one past temperamentLength + 9 triggers the reduction and suffix", () => {
            const notes = { firstNote: "C", secondNote: "A#", octave: 1 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("perfect, plus one octave");
        });

        // Octaves are from GetNotesForInterval for each pair, e.g. C5 -> A3 is
        // 9 letter steps down, so octave is Math.floor(-9 / 7) = -2.
        test.each([
            ["C5 -> A3", "C", "A", -2, "s15g2 below"],
            ["G5 -> C4", "G", "C", -2, "s19g4 below"],
            ["C6 -> A3", "C", "A", -3, "s3g2,  two octaves below"],
            ["C6 -> D4", "C", "D", -2, "s10g6,  one octave below"],
            ["C2 -> Cb4", "C", "Cb", 2, "s11g0, plus one octave"]
        ])(
            "%s counts only the octaves taken off the name",
            (_pair, first, second, octave, name) => {
                global.SEMITONETOINTERVALMAP = Array(22)
                    .fill(null)
                    .map((row, steps) =>
                        Array.from({ length: 7 }, (cell, gap) => `s${steps}g${gap}`)
                    );
                const notes = { firstNote: first, secondNote: second, octave };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe(name);
            }
        );

        test("falls back to 'N steps' when SEMITONETOINTERVALMAP has no entry for the interval", () => {
            // G -> C, octave 1: letter-gap wraps and totalIntervals (17) has no
            // corresponding row in the default 13-row SEMITONETOINTERVALMAP mock.
            const notes = { firstNote: "G", secondNote: "C", octave: 1 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("17 steps");
        });

        test("falls back to 'N steps' when the row exists but has no entry for the computed letter gap", () => {
            // The real SEMITONETOINTERVALMAP (js/utils/musicutils.js) is sparse: each row only
            // defines the couple of letterGap keys matching that interval's conventional
            // spellings, not all 7. Mirror that shape here instead of the dense array fixture
            // used elsewhere in this file, so the missing-key fallback actually gets exercised.
            global.SEMITONETOINTERVALMAP = {
                1: { 0: "augmented unison", 1: "minor second" }
            };

            // B# up to Db: one half-step (totalIntervals 1), but spelled two letters
            // apart (a doubly diminished third), which isn't one of row 1's keys.
            const notes = { firstNote: "B#", secondNote: "Db", octave: 0 };
            GetNotesForInterval.mockReturnValueOnce(notes);
            GetNotesForInterval.mockReturnValueOnce(notes);

            const result = Singer.IntervalsActions.GetCurrentInterval(0);
            expect(result).toBe("1 steps");
            expect(result).not.toContain("undefined");
        });

        describe("letter-gap direction and wrap-around", () => {
            beforeEach(() => {
                // Each letterGap column maps to a distinct label so the returned
                // string directly reveals which letterGap value the code computed.
                global.SEMITONETOINTERVALMAP = Array(60)
                    .fill(null)
                    .map(() => ["lg0", "lg1", "lg2", "lg3", "lg4", "lg5", "lg6"]);
            });

            afterEach(() => {
                // Restore the default fixture so it can't leak into other describe blocks.
                global.SEMITONETOINTERVALMAP = Array(13)
                    .fill(null)
                    .map(() => Array(7).fill("perfect"));
            });

            test("wraps the letter gap when the first letter index exceeds the second and octave !== 0", () => {
                // G (index 4) -> C (index 0): raw gap 4, wrapped to NOTENAMES.length - 4 = 3.
                const notes = { firstNote: "G", secondNote: "C", octave: 1 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg3");
            });

            test("wraps the letter gap when octave === 0 and the interval crosses C", () => {
                // G up to C (G4 -> C5) is a fourth: letter gap 3, not 4.
                const notes = { firstNote: "G", secondNote: "C", octave: 0 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg3");
            });

            test("computes an asymmetric letter gap correctly (D -> G, no wrap needed)", () => {
                // D (index 1) -> G (index 4): gap is |4-1| = 3, not index2+index1 = 5.
                const notes = { firstNote: "D", secondNote: "G", octave: 0 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg3");
            });

            test("computes an asymmetric wrapped letter gap correctly (G -> D, wrap needed)", () => {
                // G (index 4) -> D (index 1): raw gap 3, wrapped to NOTENAMES.length - 3 = 4.
                const notes = { firstNote: "G", secondNote: "D", octave: 1 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg4");
            });

            test("uses only the note letter, ignoring accidentals, when computing the letter gap", () => {
                // C# -> G#: substring(0, 1) must strip the "#" so this behaves like C -> G.
                const notes = { firstNote: "C#", secondNote: "G#", octave: 0 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg4");
            });

            test("does not wrap when the first letter index equals the second, even with octave !== 0", () => {
                // C -> C: index1 === index2, so the wrap condition (index1 > index2) must
                // stay strictly false here rather than treating equal indices as a match.
                const notes = { firstNote: "C", secondNote: "C", octave: 1 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg0");
            });

            test("re-derives the letter gap for octave < 0 independently of the earlier wrap", () => {
                // G -> C, octave -1: the initial wrap (line ~142) sets letterGap to 3,
                // then the octave < 0 branch (line ~183) re-derives it from scratch to 4.
                // Skipping that re-derivation would leave the stale value of 3.
                const notes = { firstNote: "G", secondNote: "C", octave: -1 };
                GetNotesForInterval.mockReturnValueOnce(notes);
                GetNotesForInterval.mockReturnValueOnce(notes);

                expect(Singer.IntervalsActions.GetCurrentInterval(0)).toBe("lg4 below");
            });
        });
    });

    test("setKey updates keySignature", () => {
        Singer.IntervalsActions.setKey("C", "major", 0);
        expect(getNote).toHaveBeenCalledWith(
            "C",
            4,
            0,
            "C major",
            false,
            null,
            activity.errorMsg,
            null
        );
        expect(turtle.singer.keySignature).toBe("C major");
        expect(logo.notation.notationKey).toHaveBeenCalledWith(0, "C", "major");
    });

    describe("setKey keeps the key as written", () => {
        const music = require("../../utils/musicutils");

        beforeEach(() => {
            global.getNote = jest.fn(music.getNote);
            global.buildScale = music.buildScale;
            global.MUSICALMODES = require("../../utils/musicutils-modecore").MUSICALMODES;
            turtle.singer.keySignature = "C major";
            turtle.singer.transposition = 0;
        });

        afterEach(() => {
            delete global.buildScale;
        });

        it.each([
            // getNote respells each of these tonics; key signatures exist for all four.
            ["C♭", "major", "C♭"],
            ["C♭", "lydian", "C♭"],
            ["F♭", "lydian", "F♭"],
            ["E♯", "locrian", "E♯"],
            // No key signature has a double flat or sharp: F♭ major needs B𝄫, B♯ minor C𝄪.
            ["F♭", "major", "E"],
            ["B♯", "minor", "C"],
            // Nor does any key signature hold a double sharp or flat tonic.
            ["C𝄪", "major", "D"],
            ["D𝄫", "major", "C"]
        ])("%s %s is %s", (key, mode, name) => {
            Singer.IntervalsActions.setKey(key, mode, 0);
            expect(turtle.singer.keySignature).toBe(`${name} ${mode}`);
            expect(logo.notation.notationKey).toHaveBeenLastCalledWith(0, name, mode);
        });

        it("leaves the key to getNote outside 12 steps", () => {
            global.getCurrentEDO.mockReturnValue(21);
            logo.synth.inTemperament = "1/4 comma meantone";
            Singer.IntervalsActions.setKey("C♭", "major", 0);
            expect(turtle.singer.keySignature).toBe("B major");
        });

        it("still names a solfege key by its letter", () => {
            Singer.IntervalsActions.setKey("sol", "major", 0);
            expect(turtle.singer.keySignature).toBe("G major");
        });

        it("still transposes the key inside a transposition", () => {
            turtle.singer.transposition = 2;
            Singer.IntervalsActions.setKey("C♭", "major", 0);
            expect(turtle.singer.keySignature).toBe("C♯ major");
        });
    });

    test("getCurrentKey / Mode / Length", () => {
        turtle.singer.keySignature = "Db dorian";
        expect(Singer.IntervalsActions.getCurrentKey(0)).toBe("Db");
        expect(Singer.IntervalsActions.getCurrentMode(0)).toBe("dorian");
        expect(Singer.IntervalsActions.getModeLength(0)).toBe(7);

        turtle.singer.keySignature = "C harmonic minor";
        expect(Singer.IntervalsActions.getCurrentKey(0)).toBe("C");
        expect(Singer.IntervalsActions.getCurrentMode(0)).toBe("harmonic minor");

        turtle.singer.keySignature = "A natural minor";
        expect(Singer.IntervalsActions.getCurrentKey(0)).toBe("A");
        expect(Singer.IntervalsActions.getCurrentMode(0)).toBe("natural minor");

        turtle.singer.keySignature = "E major pentatonic";
        expect(Singer.IntervalsActions.getCurrentKey(0)).toBe("E");
        expect(Singer.IntervalsActions.getCurrentMode(0)).toBe("major pentatonic");
    });

    test("setMovableDo", () => {
        Singer.IntervalsActions.setMovableDo(true, 0);
        expect(turtle.singer.movable).toBe(true);
    });

    test("setScalarInterval push + pop", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.setScalarInterval(2.5, 0, "blk");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.intervals).toEqual([2]);
        listener();
        expect(turtle.singer.intervals.length).toBe(0);
    });

    test("setScalarInterval error on null", () => {
        Singer.IntervalsActions.setScalarInterval(null, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("NOINPUT", "blk");
        expect(turtle.singer.intervals).toEqual([1]);
    });

    test("setScalarInterval treats a non-number argument as invalid input", () => {
        Singer.IntervalsActions.setScalarInterval("two", 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("NOINPUT", "blk");
        expect(turtle.singer.intervals).toEqual([1]);
    });

    test("setScalarInterval rounds a negative value up with Math.ceil", () => {
        Singer.IntervalsActions.setScalarInterval(-2.5, 0, "blk");
        expect(turtle.singer.intervals).toEqual([-2]);
    });

    test("setScalarInterval rejects a value far past the bound instead of pushing it unbounded", () => {
        Singer.IntervalsActions.setScalarInterval(999999999, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Scalar interval must be within -63 to 69.",
            "blk"
        );
        expect(turtle.singer.intervals).toEqual([1]);
    });

    test("setScalarInterval rejects a large negative value past the bound", () => {
        Singer.IntervalsActions.setScalarInterval(-999999999, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Scalar interval must be within -63 to 69.",
            "blk"
        );
        expect(turtle.singer.intervals).toEqual([1]);
    });

    test("setScalarInterval rejects a value one past the positive bound", () => {
        Singer.IntervalsActions.setScalarInterval(70, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Scalar interval must be within -63 to 69.",
            "blk"
        );
        expect(turtle.singer.intervals).toEqual([1]);
    });

    test("setScalarInterval accepts a value exactly at the positive bound", () => {
        Singer.IntervalsActions.setScalarInterval(69, 0, "blk");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.intervals).toEqual([69]);
    });

    test("setScalarInterval rejects a value one past the negative bound", () => {
        Singer.IntervalsActions.setScalarInterval(-64, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Scalar interval must be within -63 to 69.",
            "blk"
        );
        expect(turtle.singer.intervals).toEqual([1]);
    });

    test("setScalarInterval accepts a value exactly at the negative bound", () => {
        Singer.IntervalsActions.setScalarInterval(-63, 0, "blk");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.intervals).toEqual([-63]);
    });

    test("setScalarInterval dispatches to setDispatchBlock when blk is registered", () => {
        activity.blocks.blockList.blk = {};
        Singer.IntervalsActions.setScalarInterval(2, 0, "blk");
        expect(logo.setDispatchBlock).toHaveBeenCalledWith("blk", 0, "_interval_0_blk");
    });

    test("setScalarInterval does not dispatch when blk is not registered", () => {
        Singer.IntervalsActions.setScalarInterval(2, 0, "unregistered_blk");
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setScalarInterval does not dispatch when blk is undefined even if 'undefined' is a stray blockList key", () => {
        activity.blocks.blockList["undefined"] = {};
        Singer.IntervalsActions.setScalarInterval(2, 0, undefined);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setScalarInterval does not throw when MusicBlocks is entirely undefined", () => {
        delete global.MusicBlocks;
        expect(() => Singer.IntervalsActions.setScalarInterval(2, 0, undefined)).not.toThrow();
    });

    test("setScalarInterval does not push a mouse listener when no mouse is found", () => {
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => null);
        expect(() => Singer.IntervalsActions.setScalarInterval(2, 0, undefined)).not.toThrow();
    });

    test("setScalarInterval MusicBlocks.isRun adds to mouse listeners", () => {
        const mockMouse = { MB: { listeners: [] } };
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

        Singer.IntervalsActions.setScalarInterval(2, 0, undefined);

        expect(mockMouse.MB.listeners).toContain("_interval_0_undefined");
    });

    test("a scalar interval that runs inside itself ends each run once", () => {
        // An action that calls itself runs the same block again before the first run ends.
        let count = 0;
        logo.constructListenerName = (prefix, blk, turtle) =>
            `_${prefix}_${turtle}_${blk}_${++count}`;
        const listeners = {};
        logo.setTurtleListener.mockImplementation((_, name, fn) => (listeners[name] = fn));
        Singer.IntervalsActions.setScalarInterval(2, 0, "blk");
        Singer.IntervalsActions.setScalarInterval(4, 0, "blk");
        expect(turtle.singer.intervals).toEqual([2, 4]);
        // Logo ends one run per visit by the block the listeners belong to.
        expect(Object.values(listeners).map(fn => fn.clampBlock)).toEqual(["blk", "blk"]);

        listeners["_interval_0_blk_2"]();
        listeners["_interval_0_blk_2"]();
        expect(turtle.singer.intervals).toEqual([2]);
        listeners["_interval_0_blk_1"]();
        expect(turtle.singer.intervals).toEqual([]);
    });

    test("one listener ends all the intervals of a chord", () => {
        // Logo ends one listener of a block per visit to its end, so a second one would stay.
        const triad = [
            [4, 0],
            [7, 0]
        ];
        turtle.singer.chordIntervals = [[3, 0]];
        Singer.IntervalsActions.setChordInterval(triad, 0, "blk");
        expect(turtle.singer.chordIntervals).toEqual([[3, 0], ...triad]);
        expect(logo.setTurtleListener).toHaveBeenCalledTimes(1);

        logo.setTurtleListener.mock.calls[0][2]();
        expect(turtle.singer.chordIntervals).toEqual([[3, 0]]);
    });

    test("setChordInterval push + pop", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.setChordInterval([[1, 0]], 0, "blk");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.chordIntervals.length).toBe(1);
        listener();
        expect(turtle.singer.chordIntervals.length).toBe(0);
    });

    test("setChordInterval does not dispatch when blk is not registered", () => {
        Singer.IntervalsActions.setChordInterval([[1, 0]], 0, "unregistered_blk");
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setChordInterval does not dispatch when blk is undefined even if 'undefined' is a stray blockList key", () => {
        activity.blocks.blockList["undefined"] = {};
        Singer.IntervalsActions.setChordInterval([[1, 0]], 0, undefined);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setChordInterval does not throw when MusicBlocks is entirely undefined", () => {
        delete global.MusicBlocks;
        expect(() =>
            Singer.IntervalsActions.setChordInterval([[1, 0]], 0, undefined)
        ).not.toThrow();
    });

    test("setChordInterval does not push a mouse listener when no mouse is found", () => {
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => null);
        expect(() =>
            Singer.IntervalsActions.setChordInterval([[1, 0]], 0, undefined)
        ).not.toThrow();
    });

    test("setChordInterval error on null", () => {
        Singer.IntervalsActions.setChordInterval(null, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("NOINPUT", "blk");
        expect(turtle.singer.chordIntervals).toContainEqual([1, 0]);
    });

    test("setChordInterval dispatches to setDispatchBlock when blk is registered", () => {
        activity.blocks.blockList.blk = {};
        Singer.IntervalsActions.setChordInterval([[1, 0]], 0, "blk");
        expect(logo.setDispatchBlock).toHaveBeenCalledWith("blk", 0, "_chord_interval_0_blk");
    });

    test("setChordInterval MusicBlocks.isRun adds to mouse listeners", () => {
        const mockMouse = { MB: { listeners: [] } };
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

        Singer.IntervalsActions.setChordInterval([[2, 1]], 0, undefined);

        expect(mockMouse.MB.listeners).toContain("_chord_interval_0_undefined");
    });

    test("setSemitoneInterval zero ignored", () => {
        Singer.IntervalsActions.setSemitoneInterval(0, 0);
        expect(turtle.singer.semitoneIntervals.length).toBe(0);
    });

    test("setSemitoneInterval push + pop", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.setSemitoneInterval(2.5, 0, "blk");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.semitoneIntervals).toEqual([[2, 1]]);
        listener();
        expect(turtle.singer.semitoneIntervals.length).toBe(0);
    });

    test("setSemitoneInterval error on null", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.setSemitoneInterval(null, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("NOINPUT", "blk");
        // Default value of 1 should be used
        expect(turtle.singer.semitoneIntervals.length).toBe(1);
    });

    test("setSemitoneInterval treats a non-number argument as invalid input", () => {
        Singer.IntervalsActions.setSemitoneInterval("two", 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("NOINPUT", "blk");
        expect(turtle.singer.semitoneIntervals).toEqual([[1, 1]]);
    });

    test("setSemitoneInterval rounds a negative value up with Math.ceil", () => {
        Singer.IntervalsActions.setSemitoneInterval(-2.5, 0, "blk");
        expect(turtle.singer.semitoneIntervals).toEqual([[-2, 1]]);
    });

    test("setSemitoneInterval rejects Infinity with an error and stores nothing", () => {
        Singer.IntervalsActions.setSemitoneInterval(Infinity, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("Not a number.", "blk");
        expect(turtle.singer.semitoneIntervals).toEqual([]);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setSemitoneInterval rejects -Infinity with an error and stores nothing", () => {
        Singer.IntervalsActions.setSemitoneInterval(-Infinity, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("Not a number.", "blk");
        expect(turtle.singer.semitoneIntervals).toEqual([]);
    });

    test("setSemitoneInterval rejects NaN with an error and stores nothing", () => {
        Singer.IntervalsActions.setSemitoneInterval(NaN, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("Not a number.", "blk");
        expect(turtle.singer.semitoneIntervals).toEqual([]);
    });

    test("setSemitoneInterval still accepts a finite value after a rejection", () => {
        Singer.IntervalsActions.setSemitoneInterval(Infinity, 0, "blk");
        Singer.IntervalsActions.setSemitoneInterval(5, 0, "blk");
        expect(turtle.singer.semitoneIntervals).toEqual([[5, 1]]);
    });

    test("setSemitoneInterval does not dispatch when blk is not registered", () => {
        Singer.IntervalsActions.setSemitoneInterval(2, 0, "unregistered_blk");
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setSemitoneInterval does not dispatch when blk is undefined even if 'undefined' is a stray blockList key", () => {
        activity.blocks.blockList["undefined"] = {};
        Singer.IntervalsActions.setSemitoneInterval(2, 0, undefined);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setSemitoneInterval does not throw when MusicBlocks is entirely undefined", () => {
        delete global.MusicBlocks;
        expect(() => Singer.IntervalsActions.setSemitoneInterval(2, 0, undefined)).not.toThrow();
    });

    test("setSemitoneInterval does not push a mouse listener when no mouse is found", () => {
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => null);
        expect(() => Singer.IntervalsActions.setSemitoneInterval(2, 0, undefined)).not.toThrow();
    });

    test("setSemitoneInterval dispatches to setDispatchBlock when blk is registered", () => {
        activity.blocks.blockList.blk = {};
        Singer.IntervalsActions.setSemitoneInterval(2, 0, "blk");
        expect(logo.setDispatchBlock).toHaveBeenCalledWith("blk", 0, "_semitone_interval_0_blk");
    });

    test("setSemitoneInterval MusicBlocks.isRun adds to mouse listeners", () => {
        const mockMouse = { MB: { listeners: [] } };
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

        Singer.IntervalsActions.setSemitoneInterval(3, 0, undefined);

        expect(mockMouse.MB.listeners).toContain("_semitone_interval_0_undefined");
    });

    test("setRatioInterval push + pop", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.setRatioInterval(1.5, 0, "blk");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.ratioIntervals).toEqual([1.5]);
        listener();
        expect(turtle.singer.ratioIntervals.length).toBe(0);
    });

    test("setRatioInterval does not dispatch when blk is not registered", () => {
        Singer.IntervalsActions.setRatioInterval(1.5, 0, "unregistered_blk");
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setRatioInterval does not dispatch when blk is undefined even if 'undefined' is a stray blockList key", () => {
        activity.blocks.blockList["undefined"] = {};
        Singer.IntervalsActions.setRatioInterval(1.5, 0, undefined);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("setRatioInterval does not throw when MusicBlocks is entirely undefined", () => {
        delete global.MusicBlocks;
        expect(() => Singer.IntervalsActions.setRatioInterval(1.5, 0, undefined)).not.toThrow();
    });

    test("setRatioInterval does not push a mouse listener when no mouse is found", () => {
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => null);
        expect(() => Singer.IntervalsActions.setRatioInterval(1.5, 0, undefined)).not.toThrow();
    });

    test("setRatioInterval error on null", () => {
        Singer.IntervalsActions.setRatioInterval(null, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("NOINPUT", "blk");
        // Default value of 1 should be used
        expect(turtle.singer.ratioIntervals).toContain(1);
    });

    test("setRatioInterval treats a non-number argument as invalid input", () => {
        Singer.IntervalsActions.setRatioInterval("two", 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("Not a number.", "blk");
        expect(turtle.singer.ratioIntervals).toContain(1);
    });

    test("setRatioInterval rejects zero, negative, and non-finite ratios with fallback 1", () => {
        const cases = [
            [0, "Ratio must be a number greater than 0"],
            [-2, "Ratio must be a number greater than 0"],
            [Infinity, "Not a number."],
            [-Infinity, "Not a number."],
            [NaN, "Not a number."]
        ];
        for (const [bad, expectedMsg] of cases) {
            activity.errorMsg.mockClear();
            let listener;
            logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
            Singer.IntervalsActions.setRatioInterval(bad, 0, "blk");
            expect(activity.errorMsg).toHaveBeenCalledWith(expectedMsg, "blk");
            expect(turtle.singer.ratioIntervals).toEqual([1]);
            listener();
            expect(turtle.singer.ratioIntervals).toEqual([]);
        }
    });

    test("setRatioInterval dispatches to setDispatchBlock when blk is registered", () => {
        activity.blocks.blockList.blk = {};
        Singer.IntervalsActions.setRatioInterval(1.5, 0, "blk");
        expect(logo.setDispatchBlock).toHaveBeenCalledWith("blk", 0, "_ratio_interval_0_blk");
    });

    test("setRatioInterval MusicBlocks.isRun adds to mouse listeners", () => {
        const mockMouse = { MB: { listeners: [] } };
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

        Singer.IntervalsActions.setRatioInterval(2.0, 0, undefined);

        expect(mockMouse.MB.listeners).toContain("_ratio_interval_0_undefined");
    });

    test("defineMode success path", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));

        activity.blocks.blockList.blk = { connections: [null, "text1"] };
        activity.blocks.blockList.text1 = { name: "text" };

        Singer.IntervalsActions.defineMode("custom", 0, "blk");

        turtle.singer.defineMode.push(0, 4, 7);
        listener();

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(MUSICALMODES.custom).toEqual([4, 3, 5]);
    });

    test("defineMode rejects __proto__ without touching MUSICALMODES", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));

        Singer.IntervalsActions.defineMode("__proto__", 0, "blk");

        expect(activity.errorMsg).toHaveBeenCalledWith("Invalid mode name.", "blk");
        expect(turtle.singer.inDefineMode).toBe(false);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
        // If a listener had been registered, running it would re-point
        // the registry's prototype; assert the invariant either way.
        if (listener !== undefined) {
            turtle.singer.defineMode.push(0, 2, 4, 5, 7, 9, 11);
            listener();
        }
        expect(Object.getPrototypeOf(global.MUSICALMODES)).toBe(Object.prototype);
        expect(Object.prototype.hasOwnProperty.call(global.MUSICALMODES, "__proto__")).toBe(false);
        expect(Object.keys(global.MUSICALMODES).sort()).toEqual(["custom", "major", "minor"]);
    });

    test("defineMode rejects constructor with an error and stores nothing", () => {
        Singer.IntervalsActions.defineMode("constructor", 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("Invalid mode name.", "blk");
        expect(turtle.singer.inDefineMode).toBe(false);
        expect(logo.setTurtleListener).not.toHaveBeenCalled();
    });

    test("defineMode rejects an unsafe name regardless of case", () => {
        Singer.IntervalsActions.defineMode("__PROTO__", 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith("Invalid mode name.", "blk");
        expect(turtle.singer.inDefineMode).toBe(false);
    });

    test("defineMode calculates the same steps after ignoring a repeated pitch", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.defineMode("custom", 0, undefined);

        turtle.singer.defineMode.push(0, 4, 7, 7);
        listener();

        expect(activity.errorMsg).toHaveBeenCalledWith(_("Ignoring duplicate pitch numbers."));
        expect(MUSICALMODES.custom).toEqual([4, 3, 5]);
    });

    test("defineMode does not dispatch when blk is undefined even if 'undefined' is a stray blockList key", () => {
        activity.blocks.blockList["undefined"] = {};
        Singer.IntervalsActions.defineMode("custom", 0, undefined);
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("defineMode does not throw when MusicBlocks is entirely undefined", () => {
        delete global.MusicBlocks;
        expect(() => Singer.IntervalsActions.defineMode("custom", 0, undefined)).not.toThrow();
    });

    test("defineMode does not push a mouse listener when no mouse is found", () => {
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => null);
        expect(() => Singer.IntervalsActions.defineMode("custom", 0, undefined)).not.toThrow();
    });

    test("defineMode excludes negative pitch numbers and flags EDOBOUNDEXCEEDED", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.defineMode("custom", 0, undefined);
        turtle.singer.defineMode.push(-5, 3);
        listener();
        expect(activity.errorMsg).toHaveBeenCalledWith(EDOBOUNDEXCEEDED, null);
    });

    test("defineMode raises no errors when every pitch number is already valid and unique", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.defineMode("custom", 0, undefined);
        turtle.singer.defineMode.push(0, 3, 5);
        listener();
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(MUSICALMODES.custom).toEqual([3, 2, 7]);
    });

    test("defineMode does not flag overflow when the pitch count exactly equals the temperament length", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.defineMode("custom", 0, undefined);
        turtle.singer.defineMode.push(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
        listener();
        expect(activity.errorMsg).not.toHaveBeenCalledWith(EDOBOUNDEXCEEDED, null);
    });

    test("defineMode removes a leading duplicate zero before calculating steps", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.defineMode("custom", 0, undefined);
        turtle.singer.defineMode.push(0, 0, 5);
        listener();
        expect(MUSICALMODES.custom).toEqual([5, 7]);
    });

    test("defineMode listener does not update block text when there is no connected child block", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        activity.blocks.blockList.blk = { connections: [null] };
        Singer.IntervalsActions.defineMode("custom", 0, "blk");
        turtle.singer.defineMode.push(0, 4, 7);
        expect(() => listener()).not.toThrow();
        expect(activity.blocks.updateBlockText).not.toHaveBeenCalled();
    });

    test("defineMode listener does not update block text when the connected block is not a text block", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        activity.blocks.blockList.blk = { connections: [null, "other1"] };
        activity.blocks.blockList.other1 = { name: "" };
        Singer.IntervalsActions.defineMode("custom", 0, "blk");
        turtle.singer.defineMode.push(0, 4, 7);
        listener();
        expect(activity.blocks.updateBlockText).not.toHaveBeenCalled();
    });

    test("defineMode listener does not update block text when blk is not registered", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        Singer.IntervalsActions.defineMode("custom", 0, "unregistered_blk");
        turtle.singer.defineMode.push(0, 4, 7);
        listener();
        expect(activity.blocks.updateBlockText).not.toHaveBeenCalled();
    });

    test("defineMode listener does not update block text when there is no connection array to read", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        activity.blocks.blockList.blk = { connections: [null] };
        activity.blocks.blockList["undefined"] = { name: "text" };
        Singer.IntervalsActions.defineMode("custom", 0, "blk");
        turtle.singer.defineMode.push(0, 4, 7);
        listener();
        expect(activity.blocks.updateBlockText).not.toHaveBeenCalled();
    });

    test("defineMode listener does not update block text when blk is undefined even if 'undefined' is a stray blockList key", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));
        activity.blocks.blockList["undefined"] = { connections: [null, "text1"] };
        activity.blocks.blockList.text1 = { name: "text" };
        Singer.IntervalsActions.defineMode("custom", 0, undefined);
        turtle.singer.defineMode.push(0, 4, 7);
        listener();
        expect(activity.blocks.updateBlockText).not.toHaveBeenCalled();
    });

    test("defineMode error paths", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));

        activity.blocks.blockList.blk = { connections: [null, "text1"] };
        activity.blocks.blockList.text1 = { name: "text" };

        Singer.IntervalsActions.defineMode(null, 0, "blk");
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blk");

        turtle.singer.defineMode.push(4);
        turtle.singer.defineMode.push(12);
        turtle.singer.defineMode.push(4);

        listener();

        expect(activity.errorMsg).toHaveBeenCalledWith(EDOBOUNDEXCEEDED, null);
        // A null mode name still falls back to the "custom" key, not an empty string.
        expect(MUSICALMODES.custom).toEqual([4, 8]);
    });

    test("defineMode sets dispatch, resets turtle state, and lowercases the mode name", () => {
        activity.blocks.blockList.blk = {};
        Singer.IntervalsActions.defineMode("Custom", 0, "blk");

        expect(logo.setDispatchBlock).toHaveBeenCalledWith("blk", 0, "_definemode_0_blk");
        expect(turtle.singer.inDefineMode).toBe(true);
        expect(turtle.singer.defineMode).toEqual([]);
    });

    test("defineMode does not dispatch when blk is not registered", () => {
        Singer.IntervalsActions.defineMode("custom", 0, "unregistered_blk");
        expect(logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    test("defineMode listener normalizes pitch numbers, auto-adds missing 0, skips duplicates, and updates the linked text block", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));

        activity.blocks.blockList.blk = { connections: [null, "text1"] };
        activity.blocks.blockList.text1 = { name: "text" };

        Singer.IntervalsActions.defineMode("Custom", 0, "blk");

        turtle.singer.defineMode.push(9, 7, 4, 7);
        listener();

        expect(activity.errorMsg).toHaveBeenCalledWith(_("Adding missing pitch number 0."));
        expect(activity.errorMsg).toHaveBeenCalledWith(_("Ignoring duplicate pitch numbers."));
        expect(MUSICALMODES.custom).toEqual([4, 3, 2, 3]);
        expect(activity.blocks.updateBlockText).toHaveBeenCalledWith("text1");
        expect(turtle.singer.inDefineMode).toBe(false);
    });

    test("defineMode does not crash when blk is undefined (JS-Export path)", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));

        // blk is not passed — simulates JS-Export / headless execution
        Singer.IntervalsActions.defineMode("pentatonic", 0, undefined);

        turtle.singer.defineMode.push(0, 2, 4, 7, 9);

        // Should not throw a TypeError even though blk is undefined
        expect(() => listener()).not.toThrow();
        expect(MUSICALMODES.pentatonic).toBeDefined();
    });

    test("defineMode MusicBlocks.isRun adds to mouse listeners", () => {
        const mockMouse = { MB: { listeners: [] } };
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

        Singer.IntervalsActions.defineMode("custom", 0, undefined);

        expect(mockMouse.MB.listeners).toContain("_definemode_0_undefined");
    });

    test("defineMode ignores duplicates when counting pitch numbers", () => {
        let listener;
        logo.setTurtleListener.mockImplementation((_, __, fn) => (listener = fn));

        Singer.IntervalsActions.defineMode("custom", 0, undefined);

        // Twelve unique pitch numbers plus one repeated tonic should fit in
        // the default 12-EDO temperament after duplicate removal.
        turtle.singer.defineMode.push(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0);
        listener();

        expect(activity.errorMsg).not.toHaveBeenCalledWith(EDOBOUNDEXCEEDED, null);
        expect(activity.errorMsg).toHaveBeenCalledWith(_("Ignoring duplicate pitch numbers."));
    });

    test("setTemperament state changes", () => {
        Singer.IntervalsActions.setTemperament("equal", "C", 4);
        expect(logo.synth.inTemperament).toBe("equal");
        expect(logo.synth.startingPitch).toBe("C4");
    });

    test("setTemperament change flag", () => {
        Singer.IntervalsActions.setTemperament("equal", "C", 4);
        Singer.IntervalsActions.setTemperament("pythagorean", "C", 4);
        expect(logo.synth.changeInTemperament).toBe(true);
    });

    test.each([
        ["A", 4],
        ["C", 5]
    ])("setTemperament flags a starting-pitch change to %s%s", (pitch, octave) => {
        Singer.IntervalsActions.setTemperament("just intonation", "C", 4);
        logo.synth.changeInTemperament = false;

        Singer.IntervalsActions.setTemperament("just intonation", pitch, octave);

        expect(logo.synth.changeInTemperament).toBe(true);
    });

    test("setTemperament does not flag an unchanged temperament and starting pitch", () => {
        Singer.IntervalsActions.setTemperament("just intonation", "C", 4);
        logo.synth.changeInTemperament = false;

        Singer.IntervalsActions.setTemperament("just intonation", "C", 4);

        expect(logo.synth.changeInTemperament).toBe(false);
    });

    test("setTemperament does not flag a change on the very first call when the temperament is unset", () => {
        Singer.IntervalsActions.setTemperament(undefined, "C", 4);
        expect(logo.synth.changeInTemperament).toBe(false);
    });

    test("setTemperament flags a change once a real temperament follows unset entries", () => {
        Singer.IntervalsActions.setTemperament(undefined, "C", 4);
        Singer.IntervalsActions.setTemperament(undefined, "C", 4);
        Singer.IntervalsActions.setTemperament("equal", "C", 4);
        expect(logo.synth.changeInTemperament).toBe(true);
    });

    test("setTemperament rebuilds the custom mode when the EDO changes", () => {
        global.getCurrentEDO = jest.fn(() => 19);
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        expect(MUSICALMODES.custom).toEqual(new Array(19).fill(1));
    });

    test("setTemperament leaves the custom mode untouched when the EDO is unchanged", () => {
        global.getCurrentEDO = jest.fn(() => 12);
        // A sentinel value distinct from what a rebuild would produce (Array(12).fill(1))
        // so an unwanted rebuild is observable. Its steps sum to 12.
        MUSICALMODES.custom = [2, 2, 1, 2, 2, 2, 1];
        Singer.IntervalsActions.setTemperament("equal", "C", 4);
        expect(MUSICALMODES.custom).toEqual([2, 2, 1, 2, 2, 2, 1]);
    });

    test("setTemperament keeps a defined custom mode with fewer steps than the EDO", () => {
        // define mode stores steps that sum to the EDO, not one step per pitch.
        global.getCurrentEDO = jest.fn(() => 12);
        MUSICALMODES.custom = [2, 2, 3, 2, 3];
        Singer.IntervalsActions.setTemperament("equal", "C", 4);
        expect(MUSICALMODES.custom).toEqual([2, 2, 3, 2, 3]);
    });

    test("setTemperament rebuilds a custom mode whose steps don't fit the new EDO", () => {
        global.getCurrentEDO = jest.fn(() => 19);
        MUSICALMODES.custom = [2, 2, 3, 2, 3]; // sums to 12
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        expect(MUSICALMODES.custom).toEqual(new Array(19).fill(1));
    });

    test("setTemperament tells the user when it drops a defined custom mode", () => {
        global.getCurrentEDO = jest.fn(() => 19);
        MUSICALMODES.custom = [2, 2, 3, 2, 3];
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "The custom mode does not fit the new tuning, so it was reset."
        );
    });

    test("setTemperament warns only once for the same mode and tuning", () => {
        global.getCurrentEDO = jest.fn(() => 19);
        const warning = "The custom mode does not fit the new tuning, so it was reset.";
        const countWarnings = () =>
            activity.errorMsg.mock.calls.filter(c => c[0] === warning).length;

        // the same saved 12-EDO mode comes back (e.g. after a reload) and is run in 19-EDO again
        MUSICALMODES.custom = [2, 2, 3, 2, 3];
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        MUSICALMODES.custom = [2, 2, 3, 2, 3];
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        expect(countWarnings()).toBe(1);

        // a different mode still gets its own warning
        MUSICALMODES.custom = [3, 4, 5];
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        expect(countWarnings()).toBe(2);
    });

    test("setTemperament stays quiet when it only resizes the default chromatic mode", () => {
        global.getCurrentEDO = jest.fn(() => 19);
        MUSICALMODES.custom = new Array(12).fill(1);
        Singer.IntervalsActions.setTemperament("equal19", "C", 4);
        expect(MUSICALMODES.custom).toEqual(new Array(19).fill(1));
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    test("setTemperament rebuilds a custom mode with a 0 step even if the sum fits", () => {
        global.getCurrentEDO = jest.fn(() => 12);
        MUSICALMODES.custom = [5, 0, 7]; // sums to 12
        Singer.IntervalsActions.setTemperament("equal", "C", 4);
        expect(MUSICALMODES.custom).toEqual(new Array(12).fill(1));
    });

    describe("getTemperamentLength", () => {
        beforeEach(() => {
            delete global.TEMPERAMENT.custom_edo19;
            global.TEMPERAMENT = {
                "equal": { pitchNumber: 12 },
                "equal19": { pitchNumber: 19 },
                "equal31": { pitchNumber: 31 },
                "just intonation": { pitchNumber: 12 },
                "1/3 comma meantone": { pitchNumber: 19 }
            };
        });

        test("returns 12 for equal temperament", () => {
            logo.synth.inTemperament = "equal";
            expect(Singer.IntervalsActions.getTemperamentLength()).toBe(12);
        });

        test("returns 19 for equal19", () => {
            logo.synth.inTemperament = "equal19";
            expect(Singer.IntervalsActions.getTemperamentLength()).toBe(19);
        });

        test("returns 31 for equal31", () => {
            logo.synth.inTemperament = "equal31";
            expect(Singer.IntervalsActions.getTemperamentLength()).toBe(31);
        });

        test("returns 12 for just intonation", () => {
            logo.synth.inTemperament = "just intonation";
            expect(Singer.IntervalsActions.getTemperamentLength()).toBe(12);
        });

        test("returns 19 for 1/3 comma meantone", () => {
            logo.synth.inTemperament = "1/3 comma meantone";
            expect(Singer.IntervalsActions.getTemperamentLength()).toBe(19);
        });

        test("falls back to 12 when no temperament is set", () => {
            logo.synth.inTemperament = undefined;
            expect(Singer.IntervalsActions.getTemperamentLength()).toBe(12);
        });
    });

    describe("nested clamp isolation", () => {
        let callbacks;

        beforeEach(() => {
            callbacks = {};
            logo.setTurtleListener.mockImplementation((t, name, cb) => {
                callbacks[name] = cb;
            });
        });

        test("nested setScalarInterval blocks have isolated listeners and pop in order", () => {
            Singer.IntervalsActions.setScalarInterval(3, 0, 1);
            Singer.IntervalsActions.setScalarInterval(5, 0, 2);
            expect(turtle.singer.intervals).toEqual([3, 5]);

            callbacks["_interval_0_2"]();
            expect(turtle.singer.intervals).toEqual([3]);

            callbacks["_interval_0_1"]();
            expect(turtle.singer.intervals).toEqual([]);
        });

        test("nested setChordInterval blocks have isolated listeners and pop in order", () => {
            Singer.IntervalsActions.setChordInterval([[3, 0]], 0, 1);
            Singer.IntervalsActions.setChordInterval([[5, 1]], 0, 2);
            expect(turtle.singer.chordIntervals).toEqual([
                [3, 0],
                [5, 1]
            ]);

            callbacks["_chord_interval_0_2"]();
            expect(turtle.singer.chordIntervals).toEqual([[3, 0]]);

            callbacks["_chord_interval_0_1"]();
            expect(turtle.singer.chordIntervals).toEqual([]);
        });

        test("nested setSemitoneInterval blocks have isolated listeners and pop in order", () => {
            Singer.IntervalsActions.setSemitoneInterval(4, 0, 1);
            Singer.IntervalsActions.setSemitoneInterval(7, 0, 2);
            expect(turtle.singer.semitoneIntervals).toEqual([
                [4, 1],
                [7, 0]
            ]);

            callbacks["_semitone_interval_0_2"]();
            expect(turtle.singer.semitoneIntervals).toEqual([[4, 1]]);

            callbacks["_semitone_interval_0_1"]();
            expect(turtle.singer.semitoneIntervals).toEqual([]);
        });

        test("nested setRatioInterval blocks have isolated listeners and pop in order", () => {
            Singer.IntervalsActions.setRatioInterval(1.5, 0, 1);
            Singer.IntervalsActions.setRatioInterval(2.0, 0, 2);
            expect(turtle.singer.ratioIntervals).toEqual([1.5, 2.0]);

            callbacks["_ratio_interval_0_2"]();
            expect(turtle.singer.ratioIntervals).toEqual([1.5]);

            callbacks["_ratio_interval_0_1"]();
            expect(turtle.singer.ratioIntervals).toEqual([]);
        });
    });

    describe("nested clamp isolation (real setTurtleListener)", () => {
        beforeEach(() => {
            turtle.listeners = {};
            activity.stage = {
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
            activity.logo.stage = activity.stage;
            activity.logo.turtles = activity.turtles;
            activity.logo.setTurtleListener = (t, name, cb) => {
                const tur = activity.turtles.ithTurtle(t);
                if (name in tur.listeners) {
                    activity.stage.removeEventListener(name, tur.listeners[name], false);
                }
                tur.listeners[name] = cb;
                activity.stage.addEventListener(name, cb, false);
            };
        });

        test("nested clamps register distinct listeners so inner clamp does not overwrite outer clamp on stage", () => {
            Singer.IntervalsActions.setScalarInterval(3, 0, 1);
            expect(activity.stage.addEventListener).toHaveBeenCalledWith(
                "_interval_0_1",
                expect.any(Function),
                false
            );

            Singer.IntervalsActions.setScalarInterval(5, 0, 2);
            expect(activity.stage.addEventListener).toHaveBeenCalledWith(
                "_interval_0_2",
                expect.any(Function),
                false
            );

            // Outer listener was not overwritten or removed when inner registered
            expect(activity.stage.removeEventListener).not.toHaveBeenCalled();

            // Inner completes
            turtle.listeners["_interval_0_2"]();
            expect(turtle.singer.intervals).toEqual([3]);

            // Outer completes
            turtle.listeners["_interval_0_1"]();
            expect(turtle.singer.intervals).toEqual([]);
        });
    });
});
