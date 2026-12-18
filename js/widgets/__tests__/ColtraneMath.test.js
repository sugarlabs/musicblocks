/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Music Blocks Contributors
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

const ColtraneMath = require("../ColtraneMath");

const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

describe("ColtraneMath.frequencyToPitchClass", () => {
    it("finds the pitch class of every piano key, with no cents off", () => {
        for (let midi = 21; midi <= 108; midi++) {
            const hertz = 440 * Math.pow(2, (midi - 69) / 12);
            expect(ColtraneMath.frequencyToPitchClass(hertz)).toEqual({
                pitchClass: midi % 12,
                cents: 0
            });
        }
    });

    it("keeps a detuned note on its nearest pitch class and reports the cents", () => {
        const a4 = 440;
        const detune = cents => a4 * Math.pow(2, cents / 1200);
        expect(ColtraneMath.frequencyToPitchClass(detune(49))).toEqual({
            pitchClass: 9,
            cents: 49
        });
        expect(ColtraneMath.frequencyToPitchClass(detune(-49))).toEqual({
            pitchClass: 9,
            cents: -49
        });
        // Past half a semitone it is the next pitch class.
        expect(ColtraneMath.frequencyToPitchClass(detune(51))).toEqual({
            pitchClass: 10,
            cents: -49
        });
    });

    it("reads a 19-EDO note as its nearest pitch class", () => {
        // C4 one 19-EDO step down (C♭ = B♯ there) is 63 cents below C: nearest is B.
        const c4 = 440 * Math.pow(2, -9 / 12);
        const step = c4 * Math.pow(2, -1 / 19);
        expect(ColtraneMath.frequencyToPitchClass(step)).toEqual({ pitchClass: 11, cents: 37 });
    });

    it("rejects what is not a positive finite frequency", () => {
        for (const bad of [0, -440, NaN, Infinity, "440", null, undefined]) {
            expect(ColtraneMath.frequencyToPitchClass(bad)).toBeNull();
        }
    });
});

describe("ColtraneMath.position", () => {
    it("puts each layout's twelve pitch classes at twelve different places", () => {
        for (const layout of ColtraneMath.LAYOUTS) {
            const indices = ALL.map(pc => ColtraneMath.position(pc, layout).index);
            expect([...indices].sort((a, b) => a - b)).toEqual(ALL);
        }
    });

    it("orders the circle of fifths by fifths", () => {
        for (const pc of ALL) {
            const { index } = ColtraneMath.position(pc, "fifths");
            expect((index * 7) % 12).toBe(pc);
        }
    });

    it("splits the Coltrane circle into the two whole-tone scales", () => {
        const inner = ALL.filter(pc => ColtraneMath.position(pc, "coltrane").ring === "inner");
        const outer = ALL.filter(pc => ColtraneMath.position(pc, "coltrane").ring === "outer");
        expect(inner).toEqual([0, 2, 4, 6, 8, 10]);
        expect(outer).toEqual([1, 3, 5, 7, 9, 11]);
        expect(ColtraneMath.symmetricSet(inner).name).toBe("whole-tone scale");
        expect(ColtraneMath.symmetricSet(outer).name).toBe("whole-tone scale");
    });

    it("makes each step between the rings a fourth or a fifth", () => {
        const byIndex = [];
        for (const pc of ALL) byIndex[ColtraneMath.position(pc, "coltrane").index] = pc;
        for (let i = 0; i < 12; i++) {
            const a = byIndex[i];
            const b = byIndex[(i + 1) % 12];
            expect(ColtraneMath.position(a, "coltrane").ring).not.toBe(
                ColtraneMath.position(b, "coltrane").ring
            );
            expect(ColtraneMath.intervalClass(a, b).name).toBe("perfect fourth");
        }
    });

    it("puts the Giant Steps keys, B, G and E♭, on one ring 120° apart", () => {
        const keys = [11, 7, 3].map(pc => ColtraneMath.position(pc, "coltrane"));
        expect(keys.map(k => k.ring)).toEqual(["outer", "outer", "outer"]);
        const angles = keys.map(k => k.angle).sort((a, b) => a - b);
        expect(angles[1] - angles[0]).toBeCloseTo((2 * Math.PI) / 3);
        expect(angles[2] - angles[1]).toBeCloseTo((2 * Math.PI) / 3);
    });

    it("places a pitch class given outside 0 to 11 where its pitch class goes", () => {
        expect(ColtraneMath.position(-1, "coltrane")).toEqual(
            ColtraneMath.position(11, "coltrane")
        );
        expect(ColtraneMath.position(14, "fifths")).toEqual(ColtraneMath.position(2, "fifths"));
    });

    it("falls back to the chromatic circle for an unknown layout", () => {
        expect(ColtraneMath.position(5, "bogus")).toEqual(ColtraneMath.position(5, "chromatic"));
    });

    it("cycles through the layouts", () => {
        expect(ColtraneMath.nextLayout("coltrane")).toBe("fifths");
        expect(ColtraneMath.nextLayout("fifths")).toBe("chromatic");
        expect(ColtraneMath.nextLayout("chromatic")).toBe("coltrane");
    });
});

describe("ColtraneMath.symmetricSet", () => {
    it("recognises exactly the sets that divide the octave equally", () => {
        // The oracle builds every equal division instead of measuring gaps.
        const expected = new Map();
        for (const [size, name] of [
            [2, "tritone"],
            [3, "augmented triad"],
            [4, "diminished seventh"],
            [6, "whole-tone scale"],
            [12, "chromatic scale"]
        ]) {
            for (let start = 0; start < 12; start++) {
                const set = [];
                for (let j = 0; j < size; j++) set.push((start + (j * 12) / size) % 12);
                expected.set([...set].sort((a, b) => a - b).join(","), name);
            }
        }
        expect(expected.size).toBe(6 + 4 + 3 + 2 + 1);

        let found = 0;
        for (let mask = 0; mask < 4096; mask++) {
            const set = ALL.filter(pc => mask & (1 << pc));
            const result = ColtraneMath.symmetricSet(set);
            const name = expected.get(set.join(","));
            if (name) {
                found++;
                expect(result && result.name).toBe(name);
                expect(result.size).toBe(set.length);
                expect(result.step * result.size).toBe(12);
            } else {
                expect(result).toBeNull();
            }
        }
        expect(found).toBe(expected.size);
    });

    it("ignores order and repeated notes", () => {
        expect(ColtraneMath.symmetricSet([8, 0, 4, 0, 16]).name).toBe("augmented triad");
        expect(ColtraneMath.symmetricSet([])).toBeNull();
        expect(ColtraneMath.symmetricSet([5, 5, 5])).toBeNull();
    });
});

describe("ColtraneMath.intervalClass", () => {
    it("measures every pair the shorter way round", () => {
        for (const from of ALL) {
            for (const to of ALL) {
                const up = (to - from + 12) % 12;
                const down = (from - to + 12) % 12;
                const semitones = Math.min(up, down);
                const result = ColtraneMath.intervalClass(from, to);
                expect(result.semitones).toBe(semitones);
                expect(result.name).toBe(ColtraneMath.INTERVAL_CLASSES[semitones]);
                if (up === down) {
                    expect(result.direction).toBe("");
                } else {
                    expect(result.direction).toBe(up < down ? "up" : "down");
                }
            }
        }
    });
});
