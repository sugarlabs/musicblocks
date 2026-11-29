/**
 * @license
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

const { TextEncoder } = require("util");

global.TextEncoder = TextEncoder;
global._ = jest.fn(str => str);

const constants = require("../../utils/musicutils-constants");
const modecore = require("../../utils/musicutils-modecore");

global.INTERVALVALUES = constants.INTERVALVALUES;
global.CHORDNAMES = constants.CHORDNAMES;
global.CHORDVALUES = modecore.CHORDVALUES;

const HarmonyUtils = require("../HarmonyUtils");

// 12-EDO frequencies, A4 = 440 Hz.
const edo = semitonesFromA4 => 440 * Math.pow(2, semitonesFromA4 / 12);
const C4 = edo(-9);
const E4 = edo(-5);
const G4 = edo(-2);

describe("HarmonyUtils.describeInterval", () => {
    it("names a 12-EDO major third and measures it against 5:4", () => {
        const interval = HarmonyUtils.describeInterval(C4, E4);
        expect(interval.name).toBe("major 3");
        expect(interval.octaves).toBe(0);
        expect(interval.ideal).toBeCloseTo(1.25, 10);
        expect(interval.played).toBeCloseTo(1.2599, 4);
        expect(interval.cents).toBeCloseTo(13.69, 2);
    });

    it("measures a 12-EDO fifth as about two cents flat of 3:2", () => {
        const interval = HarmonyUtils.describeInterval(C4, G4);
        expect(interval.name).toBe("perfect 5");
        expect(interval.cents).toBeCloseTo(-1.96, 2);
    });

    it("reports zero cents for a just major third", () => {
        const interval = HarmonyUtils.describeInterval(200, 250);
        expect(interval.name).toBe("major 3");
        expect(interval.cents).toBeCloseTo(0, 10);
    });

    it("names unisons and octaves", () => {
        expect(HarmonyUtils.describeInterval(C4, C4).name).toBe("perfect 1");

        const octave = HarmonyUtils.describeInterval(C4, 2 * C4);
        expect(octave.name).toBe("perfect 8");
        expect(octave.octaves).toBe(0);
        expect(octave.cents).toBeCloseTo(0, 10);

        const twoOctaves = HarmonyUtils.describeInterval(C4, 4 * C4);
        expect(twoOctaves.name).toBe("perfect 8");
        expect(twoOctaves.octaves).toBe(1);
        expect(twoOctaves.ideal).toBeCloseTo(4, 10);
    });

    it("splits a compound interval into the simple interval plus octaves", () => {
        const tenth = HarmonyUtils.describeInterval(C4, 2 * E4);
        expect(tenth.name).toBe("major 3");
        expect(tenth.octaves).toBe(1);
        expect(tenth.ideal).toBeCloseTo(2.5, 10);
        expect(tenth.cents).toBeCloseTo(13.69, 2);
    });

    it("rounds a microtonal interval to the nearest step and keeps the offset in cents", () => {
        // 30 cents above a 12-EDO major third
        const interval = HarmonyUtils.describeInterval(C4, C4 * Math.pow(2, 430 / 1200));
        expect(interval.name).toBe("major 3");
        expect(interval.cents).toBeCloseTo(43.69, 2);
    });

    it("returns null for missing or invalid frequencies", () => {
        expect(HarmonyUtils.describeInterval(0, E4)).toBeNull();
        expect(HarmonyUtils.describeInterval(C4, -1)).toBeNull();
        expect(HarmonyUtils.describeInterval(C4, NaN)).toBeNull();
        expect(HarmonyUtils.describeInterval(Infinity, E4)).toBeNull();
        expect(HarmonyUtils.describeInterval(undefined, E4)).toBeNull();
    });

    it("returns null when the frequency ratio overflows or underflows", () => {
        expect(HarmonyUtils.describeInterval(1e-308, 1e308)).toBeNull();
        expect(HarmonyUtils.describeInterval(1e308, 1e-308)).toBeNull();
    });
});

describe("HarmonyUtils.findChord", () => {
    it.each([
        [[0, 4, 7], "major"],
        [[0, 3, 7], "minor"],
        [[0, 4, 8], "augmented"],
        [[0, 3, 6], "diminished"],
        [[0, 4, 7, 11], "major 7th"],
        [[0, 3, 7, 10], "minor 7th"],
        [[0, 4, 7, 10], "dominant 7th"],
        [[0, 3, 7, 11], "minor-major 7th"],
        [[0, 3, 6, 9], "fully-diminished 7th"],
        [[0, 3, 6, 10], "half-diminished 7th"]
    ])("recognizes %j as %s", (pitchClasses, name) => {
        expect(HarmonyUtils.findChord(pitchClasses)).toEqual({ name, root: 0 });
    });

    it("finds the root of an inversion", () => {
        // E G C: first-inversion C major
        expect(HarmonyUtils.findChord([4, 7, 0])).toEqual({ name: "major", root: 0 });
    });

    it("ignores doubled pitch classes", () => {
        expect(HarmonyUtils.findChord([0, 4, 7, 0])).toEqual({ name: "major", root: 0 });
    });

    it("returns null for dyads and unknown shapes", () => {
        expect(HarmonyUtils.findChord([0, 4])).toBeNull();
        expect(HarmonyUtils.findChord([0, 1, 2])).toBeNull();
    });

    it("normalizes negative pitch classes, filters non-finite values, and handles non-arrays", () => {
        expect(HarmonyUtils.findChord([0, -8, -5])).toEqual({ name: "major", root: 0 });
        expect(HarmonyUtils.findChord([0, 4, NaN, 7])).toEqual({ name: "major", root: 0 });
        expect(HarmonyUtils.findChord(null)).toBeNull();
        expect(HarmonyUtils.findChord(undefined)).toBeNull();
    });
});

describe("HarmonyUtils.analyze", () => {
    it("measures each voice against the lowest one and names the chord", () => {
        const result = HarmonyUtils.analyze([
            { label: "G4", frequency: G4 },
            { label: "C4", frequency: C4 },
            { label: "E4", frequency: E4 }
        ]);

        expect(result.voices.map(voice => voice.label)).toEqual(["C4", "E4", "G4"]);
        expect(result.intervals.map(i => [i.from, i.to, i.name])).toEqual([
            ["C4", "E4", "major 3"],
            ["C4", "G4", "perfect 5"]
        ]);
        expect(result.chord).toEqual({ name: "major", root: "C4" });
    });

    it("reports the root voice of an inverted chord", () => {
        const result = HarmonyUtils.analyze([
            { label: "E4", frequency: E4 },
            { label: "G4", frequency: G4 },
            { label: "C5", frequency: 2 * C4 }
        ]);
        expect(result.chord).toEqual({ name: "major", root: "C5" });
    });

    it("returns no intervals for a single note or silence", () => {
        expect(HarmonyUtils.analyze([{ label: "C4", frequency: C4 }])).toEqual({
            voices: [{ label: "C4", frequency: C4 }],
            intervals: [],
            chord: null
        });
        expect(HarmonyUtils.analyze([])).toEqual({ voices: [], intervals: [], chord: null });
        expect(HarmonyUtils.analyze(undefined)).toEqual({ voices: [], intervals: [], chord: null });
    });

    it("skips voices without a usable frequency", () => {
        const result = HarmonyUtils.analyze([
            { label: "C4", frequency: C4 },
            { label: "R", frequency: null },
            { label: "E4", frequency: E4 },
            null
        ]);
        expect(result.intervals).toHaveLength(1);
        expect(result.intervals[0].name).toBe("major 3");
        expect(result.chord).toBeNull();
    });

    it("filters null or non-finite interval results without breaking chord voice alignment", () => {
        const spy = jest.spyOn(HarmonyUtils, "describeInterval");
        spy.mockImplementationOnce(() => null)
            .mockImplementationOnce(() => ({ name: "minor 3", semitones: 3, played: 1.2 }))
            .mockImplementationOnce(() => ({ name: "minor 6", semitones: 8, played: 1.6 }))
            .mockImplementationOnce(() => ({ name: "invalid", semitones: NaN, played: 1 }));

        try {
            const result = HarmonyUtils.analyze([
                { label: "E4", frequency: E4 },
                { label: "SKIP", frequency: E4 + 1 },
                { label: "G4", frequency: G4 },
                { label: "C5", frequency: 2 * C4 },
                { label: "BAD", frequency: 2 * E4 }
            ]);

            expect(result.intervals).toHaveLength(2);
            expect(result.chord).toEqual({ name: "major", root: "C5" });
        } finally {
            spy.mockRestore();
        }
    });

    it("normalizes negative semitones when computing chord pitch classes", () => {
        const spy = jest.spyOn(HarmonyUtils, "describeInterval");
        spy.mockImplementationOnce(() => ({
            name: "minor 6",
            semitones: -8,
            played: 0.63
        })).mockImplementationOnce(() => ({ name: "perfect 4", semitones: -5, played: 0.75 }));

        try {
            const result = HarmonyUtils.analyze([
                { label: "C4", frequency: C4 },
                { label: "E4", frequency: E4 },
                { label: "G4", frequency: G4 }
            ]);
            expect(result.chord).toEqual({ name: "major", root: "C4" });
        } finally {
            spy.mockRestore();
        }
    });

    it("handles missing rootVoice label or unmatched chord root safely", () => {
        const spy = jest.spyOn(HarmonyUtils, "findChord").mockReturnValueOnce({
            name: "major",
            root: 99
        });
        try {
            const result = HarmonyUtils.analyze([
                { label: "C4", frequency: C4 },
                { label: "E4", frequency: E4 },
                { label: "G4", frequency: G4 }
            ]);
            expect(result.chord).toEqual({ name: "major", root: "" });
        } finally {
            spy.mockRestore();
        }

        const noLabel = HarmonyUtils.analyze([
            { frequency: C4 },
            { label: "E4", frequency: E4 },
            { label: "G4", frequency: G4 }
        ]);
        expect(noLabel.chord).toEqual({ name: "major", root: "" });
    });

    it("handles extreme frequency ratios without crashing", () => {
        const result = HarmonyUtils.analyze([
            { label: "LOW", frequency: 1e-308 },
            { label: "HIGH", frequency: 1e308 }
        ]);
        expect(result.intervals).toEqual([]);
        expect(result.chord).toBeNull();
    });
});

describe("HarmonyUtils.findParallels", () => {
    // 12-EDO frequency of a MIDI note number.
    const midi = number => edo(number - 69);
    const voice = (id, number, label = String(number)) => ({
        voice: id,
        label,
        frequency: midi(number)
    });
    const kinds = (before, after) =>
        HarmonyUtils.findParallels(before, after).map(parallel => parallel.kind);

    it("finds parallel fifths when both voices move up", () => {
        const result = HarmonyUtils.findParallels(
            [voice(1, 60, "C4"), voice(2, 67, "G4")],
            [voice(1, 62, "D4"), voice(2, 69, "A4")]
        );
        expect(result).toEqual([
            { kind: "fifths", voices: [1, 2], from: ["C4", "G4"], to: ["D4", "A4"] }
        ]);
    });

    it("finds parallel octaves and unisons, compound intervals included", () => {
        expect(kinds([voice(1, 48), voice(2, 60)], [voice(1, 50), voice(2, 62)])).toEqual([
            "octaves"
        ]);
        expect(kinds([voice(1, 48), voice(2, 72)], [voice(1, 47), voice(2, 71)])).toEqual([
            "octaves"
        ]);
        expect(kinds([voice(1, 60), voice(2, 60)], [voice(1, 62), voice(2, 62)])).toEqual([
            "unisons"
        ]);
        // A twelfth moving to a twelfth is a compound fifth.
        expect(kinds([voice(1, 48), voice(2, 67)], [voice(1, 50), voice(2, 69)])).toEqual([
            "fifths"
        ]);
        // Unison to octave: both are octaves of each other.
        expect(kinds([voice(1, 60), voice(2, 60)], [voice(1, 62), voice(2, 74)])).toEqual([
            "octaves"
        ]);
    });

    it("ignores contrary and oblique motion", () => {
        // C4/G4 to D4/G3: a fifth to a fifth, but the voices move apart.
        expect(kinds([voice(1, 60), voice(2, 67)], [voice(1, 62), voice(2, 55)])).toEqual([]);
        // The upper voice holds its note.
        expect(kinds([voice(1, 60), voice(2, 67)], [voice(1, 55), voice(2, 67)])).toEqual([]);
    });

    it("ignores other intervals and unequal fifths", () => {
        // Fourths, thirds, and a diminished fifth moving to a perfect fifth.
        expect(kinds([voice(1, 60), voice(2, 65)], [voice(1, 62), voice(2, 67)])).toEqual([]);
        expect(kinds([voice(1, 60), voice(2, 64)], [voice(1, 62), voice(2, 65)])).toEqual([]);
        expect(kinds([voice(1, 71), voice(2, 77)], [voice(1, 72), voice(2, 79)])).toEqual([]);
    });

    it("counts just-tuned fifths as fifths", () => {
        const before = [
            { voice: 1, label: "a", frequency: 200 },
            { voice: 2, label: "b", frequency: 300 }
        ];
        const after = [
            { voice: 1, label: "c", frequency: 225 },
            { voice: 2, label: "d", frequency: 337.5 }
        ];
        expect(kinds(before, after)).toEqual(["fifths"]);
    });

    it("counts tempered fifths but not the neighbouring steps of finer temperaments", () => {
        // Voice 1 moves up one step of an n-EDO; voice 2 sits `size` steps above.
        const moveInEdo = (n, size, step = 1) => {
            const pitch = steps => ({
                voice: 0,
                label: "",
                frequency: 200 * Math.pow(2, steps / n)
            });
            return kinds(
                [Object.assign(pitch(0), { voice: 1 }), Object.assign(pitch(size), { voice: 2 })],
                [
                    Object.assign(pitch(step), { voice: 1 }),
                    Object.assign(pitch(size + step), { voice: 2 })
                ]
            );
        };
        expect(moveInEdo(19, 11)).toEqual(["fifths"]); // 695 cents
        expect(moveInEdo(31, 18)).toEqual(["fifths"]); // 697 cents
        expect(moveInEdo(5, 3)).toEqual(["fifths"]); // 720 cents
        expect(moveInEdo(7, 4)).toEqual(["fifths"]); // 686 cents
        expect(moveInEdo(31, 17)).toEqual([]); // 658 cents
        expect(moveInEdo(31, 19)).toEqual([]); // 735 cents
        // One 31-EDO step (39 cents) is a move; both voices make it.
        expect(moveInEdo(31, 31)).toEqual(["octaves"]);
        // The meantone wolf fifth (737 cents) is not a fifth.
        expect(
            kinds(
                [
                    { voice: 1, label: "", frequency: 200 },
                    { voice: 2, label: "", frequency: 200 * Math.pow(2, 737 / 1200) }
                ],
                [
                    { voice: 1, label: "", frequency: 210 },
                    { voice: 2, label: "", frequency: 210 * Math.pow(2, 737 / 1200) }
                ]
            )
        ).toEqual([]);
    });

    it("matches voices by id and skips voices without a valid next note", () => {
        expect(
            kinds([voice(2, 67), voice(1, 60)], [voice(1, 62), voice(2, 69), voice(3, 40)])
        ).toEqual(["fifths"]);
        expect(kinds([voice(1, 60), voice(2, 67)], [voice(1, 62)])).toEqual([]);
        expect(
            kinds(
                [voice(1, 60), voice(2, 67)],
                [voice(1, 62), { voice: 2, label: "x", frequency: NaN }]
            )
        ).toEqual([]);
        expect(HarmonyUtils.findParallels(null, undefined)).toEqual([]);
    });

    it("checks every pair of voices", () => {
        const result = HarmonyUtils.findParallels(
            [voice(1, 48), voice(2, 60), voice(3, 67)],
            [voice(1, 50), voice(2, 62), voice(3, 69)]
        );
        expect(result.map(parallel => [parallel.kind, parallel.voices])).toEqual([
            ["octaves", [1, 2]],
            ["fifths", [1, 3]],
            ["fifths", [2, 3]]
        ]);
    });

    it("agrees with the textbook rule for every two-voice move within two octaves", () => {
        // Parallel when both voices move the same way and the interval between
        // them is a perfect fifth, octave or unison (plus octaves) both times.
        const perfect = semitones => {
            const size = Math.abs(semitones);
            if (size === 0) return "unison";
            if (size % 12 === 0) return "octave";
            return size % 12 === 7 ? "fifth" : null;
        };
        const expected = (a1, b1, a2, b2) => {
            const sameWay = (a2 - a1) * (b2 - b1) > 0;
            const was = perfect(b1 - a1);
            const now = perfect(b2 - a2);
            if (!sameWay || !was || !now) return null;
            if (was === "unison" && now === "unison") return "unisons";
            if (was === "fifth" && now === "fifth") return "fifths";
            if (was !== "fifth" && now !== "fifth") return "octaves";
            return null;
        };

        let checked = 0;
        for (let a1 = 48; a1 <= 72; a1++) {
            for (let b1 = 48; b1 <= 72; b1++) {
                for (let a2 = 48; a2 <= 72; a2++) {
                    for (let b2 = 48; b2 <= 72; b2++) {
                        const want = expected(a1, b1, a2, b2);
                        const got = kinds(
                            [voice(1, a1), voice(2, b1)],
                            [voice(1, a2), voice(2, b2)]
                        );
                        if (got.length !== (want ? 1 : 0) || (want && got[0] !== want)) {
                            throw new Error(`${a1} ${b1} -> ${a2} ${b2}: ${got} != ${want}`);
                        }
                        checked++;
                    }
                }
            }
        }
        expect(checked).toBe(25 ** 4);
    });
});

describe("HarmonyUtils.classifyConsonance", () => {
    const midi = number => edo(number - 69);
    const classify = (low, high) =>
        HarmonyUtils.classifyConsonance(HarmonyUtils.describeInterval(low, high));

    it("follows the counterpoint table for every 12-EDO interval up to three octaves", () => {
        const table = {
            0: "perfect",
            1: "dissonant",
            2: "dissonant",
            3: "imperfect",
            4: "imperfect",
            5: "dissonant", // a fourth above the bass
            6: "dissonant",
            7: "perfect",
            8: "imperfect",
            9: "imperfect",
            10: "dissonant",
            11: "dissonant"
        };
        for (let semitones = 0; semitones <= 36; semitones++) {
            expect([semitones, classify(midi(60), midi(60 + semitones))]).toEqual([
                semitones,
                table[semitones % 12]
            ]);
        }
    });

    it("classifies just intervals the same way", () => {
        expect(classify(200, 300)).toBe("perfect"); // 3:2
        expect(classify(200, 250)).toBe("imperfect"); // 5:4
        expect(classify(200, 320)).toBe("imperfect"); // 8:5
        expect(classify(300, 400)).toBe("dissonant"); // 4:3
        expect(classify(200, 400)).toBe("perfect"); // 2:1
    });

    it("counts tempered fifths but not the neighbouring steps of 31-EDO", () => {
        const step = (n, size) => classify(200, 200 * Math.pow(2, size / n));
        expect(step(19, 11)).toBe("perfect"); // 695 cents
        expect(step(31, 18)).toBe("perfect"); // 697 cents
        expect(step(31, 17)).toBe("dissonant"); // 658 cents, nearest semitone a fifth
        expect(step(31, 19)).toBe("dissonant"); // 735 cents
        expect(step(31, 1)).toBe("dissonant"); // 39 cents, nearest semitone a unison
    });

    it("returns null for an invalid interval", () => {
        expect(HarmonyUtils.classifyConsonance(null)).toBeNull();
        expect(HarmonyUtils.classifyConsonance({ played: NaN, semitones: 7 })).toBeNull();
        expect(HarmonyUtils.classifyConsonance({ played: 1.25, semitones: NaN })).toBeNull();
        expect(HarmonyUtils.classifyConsonance({ played: 1.5, semitones: NaN })).toBeNull();
    });

    it("normalizes negative semitones when classifying consonance", () => {
        expect(HarmonyUtils.classifyConsonance({ played: 200 / 320, semitones: -8 })).toBe(
            "imperfect"
        );
    });
});

describe("HarmonyUtils.findHiddenPerfects", () => {
    const midi = number => edo(number - 69);
    const voice = (id, number, label = String(number)) => ({
        voice: id,
        label,
        frequency: midi(number)
    });
    const kinds = (before, after) =>
        HarmonyUtils.findHiddenPerfects(before, after).map(hidden => hidden.kind);

    it("finds hidden fifths when the upper voice leaps", () => {
        // C4/E4 to D4/A4: both up, into a fifth, the upper voice by a fourth.
        const result = HarmonyUtils.findHiddenPerfects(
            [voice(2, 64, "E4"), voice(1, 60, "C4")],
            [voice(1, 62, "D4"), voice(2, 69, "A4")]
        );
        expect(result).toEqual([
            {
                kind: "fifths",
                voices: [1, 2],
                from: ["C4", "E4"],
                to: ["D4", "A4"],
                frequencies: [midi(62), midi(69)]
            }
        ]);
    });

    it("finds hidden octaves, and fifths from an octave or as a twelfth", () => {
        // A3/F4 to C4/C5: into an octave, the upper voice by a fifth.
        expect(kinds([voice(1, 57), voice(2, 65)], [voice(1, 60), voice(2, 72)])).toEqual([
            "octaves"
        ]);
        // D3/E4 to E3/B4: a twelfth reached the same way is a hidden fifth.
        expect(kinds([voice(1, 50), voice(2, 64)], [voice(1, 52), voice(2, 71)])).toEqual([
            "fifths"
        ]);
        // G3/G4 to A3/E5: from an octave into a twelfth.
        expect(kinds([voice(1, 55), voice(2, 67)], [voice(1, 57), voice(2, 76)])).toEqual([
            "fifths"
        ]);
    });

    it("allows the upper voice to move by step", () => {
        // A3/B4 to C4/C5 (a semitone), G3/Bb4 to A3/C5 (a whole tone).
        expect(kinds([voice(1, 57), voice(2, 71)], [voice(1, 60), voice(2, 72)])).toEqual([]);
        expect(kinds([voice(1, 55), voice(2, 70)], [voice(1, 57), voice(2, 72)])).toEqual([]);
    });

    it("ignores contrary, oblique and parallel motion and crossing voices", () => {
        // Contrary motion into a fifth: C4/E5 to E4/B4.
        expect(kinds([voice(1, 60), voice(2, 76)], [voice(1, 64), voice(2, 71)])).toEqual([]);
        // The lower voice holds.
        expect(kinds([voice(1, 62), voice(2, 64)], [voice(1, 62), voice(2, 69)])).toEqual([]);
        // Already a fifth: parallel fifths, which findParallels() reports.
        expect(kinds([voice(1, 60), voice(2, 67)], [voice(1, 64), voice(2, 71)])).toEqual([]);
        // Unison to octave: parallel octaves.
        expect(kinds([voice(1, 60), voice(2, 60)], [voice(1, 62), voice(2, 74)])).toEqual([]);
        // The voices cross.
        expect(kinds([voice(1, 60), voice(2, 62)], [voice(1, 74), voice(2, 67)])).toEqual([]);
    });

    it("does not count a 31-EDO step near a fifth as a fifth", () => {
        const cents = (id, size) => ({
            voice: id,
            label: "",
            frequency: 200 * Math.pow(2, size / 1200)
        });
        // Both voices up, the upper by 358 cents, into a 658-cent interval.
        expect(kinds([cents(1, 0), cents(2, 400)], [cents(1, 100), cents(2, 758)])).toEqual([]);
        // The same move into a 697-cent 31-EDO fifth is a hidden fifth.
        expect(kinds([cents(1, 0), cents(2, 400)], [cents(1, 100), cents(2, 797)])).toEqual([
            "fifths"
        ]);
    });

    it("finds the same hidden fifth from a unison whichever voice is listed first", () => {
        // C4/C4 to D4/A4: both up, into a fifth, the upper voice by a sixth.
        const up = [voice(1, 60), voice(2, 60)];
        expect(kinds(up, [voice(1, 62), voice(2, 69)])).toEqual(["fifths"]);
        expect(kinds(up, [voice(1, 69), voice(2, 62)])).toEqual(["fifths"]);
    });

    it("needs exactly two valid voices", () => {
        expect(HarmonyUtils.findHiddenPerfects(null, [])).toEqual([]);
        expect(kinds([voice(1, 60)], [voice(1, 62)])).toEqual([]);
        expect(kinds([voice(1, 60), voice(2, 64)], [voice(1, 62)])).toEqual([]);
        expect(
            kinds([voice(1, 60), voice(2, 64)], [voice(1, 62), { voice: 2, frequency: NaN }])
        ).toEqual([]);
    });

    it("agrees with the textbook rule for every two-voice move within two octaves", () => {
        // In semitones: both voices move the same way without crossing, into a
        // fifth or octave (compound included) they did not form before, and
        // the upper voice leaps (three semitones or more).
        const perfect = size => {
            if (size === 0) return "unison";
            if (size % 12 === 0) return "octave";
            return size % 12 === 7 ? "fifth" : null;
        };
        const expected = (a1, b1, a2, b2) => {
            // From a unison, the lower voice is the one that ends lower.
            const [low1, high1, low2, high2] =
                a1 < b1 || (a1 === b1 && a2 <= b2) ? [a1, b1, a2, b2] : [b1, a1, b2, a2];
            if (low2 >= high2) return null;
            const lowMove = low2 - low1;
            const highMove = high2 - high1;
            if (lowMove * highMove <= 0 || Math.abs(highMove) < 3) return null;
            const was = perfect(high1 - low1);
            const now = perfect(high2 - low2);
            if (now === "fifth" && was !== "fifth") return "fifths";
            if (now === "octave" && was !== "octave" && was !== "unison") return "octaves";
            return null;
        };

        let checked = 0;
        for (let a1 = 48; a1 <= 72; a1++) {
            for (let b1 = 48; b1 <= 72; b1++) {
                for (let a2 = 48; a2 <= 72; a2++) {
                    for (let b2 = 48; b2 <= 72; b2++) {
                        const want = expected(a1, b1, a2, b2);
                        const got = kinds(
                            [voice(1, a1), voice(2, b1)],
                            [voice(1, a2), voice(2, b2)]
                        );
                        if (got.length !== (want ? 1 : 0) || (want && got[0] !== want)) {
                            throw new Error(`${a1} ${b1} -> ${a2} ${b2}: ${got} != ${want}`);
                        }
                        checked++;
                    }
                }
            }
        }
        expect(checked).toBe(25 ** 4);
    });
});
