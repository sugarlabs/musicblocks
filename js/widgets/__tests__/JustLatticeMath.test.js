// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global describe, test, expect, jest */

global._ = s => s;
const JustLatticeMath = require("../JustLatticeMath");

describe("JustLatticeMath", () => {
    describe("computeCell rational geometry and cents", () => {
        test("computes exact 1/1 tonic at origin (0, 0, 0)", () => {
            const cell = JustLatticeMath.computeCell(0, 0, 0, {
                baseFreq: 261.6255653005986,
                rootName: "C"
            });
            expect(cell.num).toBe(1);
            expect(cell.den).toBe(1);
            expect(cell.ratioText).toBe("1/1");
            expect(cell.cents).toBeCloseTo(0, 5);
            expect(cell.edoDeviationCents).toBeCloseTo(0, 5);
            expect(cell.noteLabel).toBe("C");
            expect(cell.intervalName).toBe("Unison");
            expect(cell.isRoot).toBe(true);
            expect(cell.freqHz).toBeCloseTo(261.625565, 4);
        });

        test("maps pure fifths horizontally (3/2 right, 4/3 left)", () => {
            const fifth = JustLatticeMath.computeCell(1, 0, 0);
            expect(fifth.ratioText).toBe("3/2");
            expect(fifth.noteLabel).toBe("G");
            expect(fifth.intervalName).toBe("Pure Fifth");
            expect(fifth.cents).toBeCloseTo(701.955, 2);
            expect(fifth.edoDeviationCents).toBeCloseTo(1.955, 2);

            const fourth = JustLatticeMath.computeCell(-1, 0, 0);
            expect(fourth.ratioText).toBe("4/3");
            expect(fourth.noteLabel).toBe("F");
            expect(fourth.intervalName).toBe("Pure Fourth");
            expect(fourth.cents).toBeCloseTo(498.045, 2);
        });

        test("maps pure major thirds vertically and tracks syntonic comma shifts", () => {
            const justE = JustLatticeMath.computeCell(0, 1, 0);
            expect(justE.ratioText).toBe("5/4");
            expect(justE.noteLabel).toBe("E-");
            expect(justE.syntonicCommaOffset).toBe(-1);
            expect(justE.cents).toBeCloseTo(386.314, 2);
            expect(justE.edoDeviationCents).toBeCloseTo(-13.686, 2);

            // Compare Pythagorean D (2,0) = 9/8 vs syntonic comma-lowered D- (-2,1) = 10/9
            const pythD = JustLatticeMath.computeCell(2, 0, 0);
            const commaD = JustLatticeMath.computeCell(-2, 1, 0);
            expect(pythD.ratioText).toBe("9/8");
            expect(pythD.noteLabel).toBe("D");
            expect(commaD.ratioText).toBe("10/9");
            expect(commaD.noteLabel).toBe("D-");
            expect(pythD.ratio / commaD.ratio).toBeCloseTo(81 / 80, 10);
        });

        test("supports 7-limit septimal harmonic coordinates (7/4)", () => {
            const harm7 = JustLatticeMath.computeCell(0, 0, 1);
            expect(harm7.ratioText).toBe("7/4");
            expect(harm7.noteLabel).toBe("Bb7-");
            expect(harm7.intervalName).toBe("Harmonic Seventh");
            expect(harm7.cents).toBeCloseTo(968.826, 2);
            expect(harm7.edoDeviationCents).toBeCloseTo(-31.174, 2);
        });

        test("transposes note spellings relative to selected root and octaveShift", () => {
            const fifthFromA = JustLatticeMath.computeCell(1, 0, 0, {
                baseFreq: 440,
                rootName: "A",
                octaveShift: 1
            });
            expect(fifthFromA.noteLabel).toBe("E");
            expect(fifthFromA.ratioText).toBe("3/2");
            expect(fifthFromA.freqHz).toBeCloseTo(440 * 2 * 1.5, 4);
        });

        test("clamps extreme frequencies within Music Blocks audible bounds", () => {
            const sub = JustLatticeMath.computeCell(0, 0, 0, { baseFreq: 20, octaveShift: -3 });
            const sup = JustLatticeMath.computeCell(0, 0, 0, { baseFreq: 4000, octaveShift: 4 });
            expect(sub.freqHz).toBe(JustLatticeMath.MIN_FREQUENCY);
            expect(sup.freqHz).toBe(JustLatticeMath.MAX_FREQUENCY);
        });

        test("handles solfege, sharp/flat enharmonic roots, and avoids negative zero", () => {
            expect(JustLatticeMath.normalizeRootName("sol")).toBe("G");
            expect(JustLatticeMath.normalizeRootName("do♯")).toBe("C#");
            expect(JustLatticeMath.normalizeRootName("ti♭")).toBe("Bb");

            // C# major 5/4 is E#-, whereas Db major 5/4 is F-
            const cSharpThird = JustLatticeMath.computeCell(0, 1, 0, { rootName: "C#" });
            const dFlatThird = JustLatticeMath.computeCell(0, 1, 0, { rootName: "Db" });
            expect(cSharpThird.noteLabel).toBe("E#-");
            expect(dFlatThird.noteLabel).toBe("F-");

            expect(JustLatticeMath.rootNameFromFrequency(440)).toBe("A");
            expect(JustLatticeMath.rootNameFromFrequency(261.63)).toBe("C");
            expect(JustLatticeMath.rootNameFromFrequency(392)).toBe("G");
            expect(JustLatticeMath.rootNameFromFrequency(110)).toBe("A");
            expect(JustLatticeMath.rootNameFromFrequency(466.16)).toBe("Bb");
            expect(JustLatticeMath.rootNameFromFrequency(NaN)).toBe("C");

            const origin = JustLatticeMath.computeCell(-0, -0, -0);
            expect(Object.is(origin.syntonicCommaOffset, 0)).toBe(true);
            expect(Object.is(origin.a, 0)).toBe(true);
            expect(origin.key).toBe("0,0,0");
        });
    });

    describe("generateGrid", () => {
        test("generates a 5x7 lattice with center tonic at [2][3] when pan is (0,0)", () => {
            const grid = JustLatticeMath.generateGrid({ cols: 7, rows: 5 });
            expect(grid).toHaveLength(5);
            expect(grid[0]).toHaveLength(7);
            expect(grid[2][3].isRoot).toBe(true);
            // Moving right increases a (+1 fifth), moving up (row index decreasing) increases b (+1 third)
            expect(grid[2][4].a).toBe(1);
            expect(grid[1][3].b).toBe(1);
            expect(grid[3][3].b).toBe(-1);
        });
    });

    describe("simplifyChordRatio", () => {
        test("simplifies Major Triad (1/1, 5/4, 3/2) to 4 : 5 : 6", () => {
            const c = JustLatticeMath.computeCell(0, 0, 0);
            const e = JustLatticeMath.computeCell(0, 1, 0);
            const g = JustLatticeMath.computeCell(1, 0, 0);
            expect(JustLatticeMath.simplifyChordRatio([c, g, e])).toEqual({
                parts: [4, 5, 6],
                formatted: "4 : 5 : 6"
            });
        });

        test("simplifies Minor Triad (1/1, 6/5, 3/2) to 10 : 12 : 15", () => {
            const c = JustLatticeMath.computeCell(0, 0, 0);
            const eb = JustLatticeMath.computeCell(1, -1, 0);
            const g = JustLatticeMath.computeCell(1, 0, 0);
            expect(JustLatticeMath.simplifyChordRatio([c, eb, g])).toEqual({
                parts: [10, 12, 15],
                formatted: "10 : 12 : 15"
            });
        });

        test("simplifies 7-limit tetrad to 4 : 5 : 6 : 7", () => {
            const notes = [
                JustLatticeMath.computeCell(0, 0, 0),
                JustLatticeMath.computeCell(0, 1, 0),
                JustLatticeMath.computeCell(1, 0, 0),
                JustLatticeMath.computeCell(0, 0, 1)
            ];
            expect(JustLatticeMath.simplifyChordRatio(notes)).toEqual({
                parts: [4, 5, 6, 7],
                formatted: "4 : 5 : 6 : 7"
            });
        });

        test("exposes 27 : 40 ratio on the D (9/8) -> A- (5/3) wolf fifth", () => {
            const dWolf = JustLatticeMath.computeCell(2, 0, 0);
            const aJust = JustLatticeMath.computeCell(-1, 1, 0);
            expect(JustLatticeMath.simplifyChordRatio([dWolf, aJust]).formatted).toBe("27 : 40");

            // Comma-shifted D- (10/9) -> A- (5/3) recovers pure 2 : 3 fifth
            const dPure = JustLatticeMath.computeCell(-2, 1, 0);
            expect(JustLatticeMath.simplifyChordRatio([dPure, aJust]).formatted).toBe("2 : 3");
        });
    });

    describe("getHarmonyPreset", () => {
        test("returns metadata and coordinates for known presets and null for unknown", () => {
            expect(JustLatticeMath.getHarmonyPreset("major-triad").ratioText).toBe("4 : 5 : 6");
            expect(JustLatticeMath.getHarmonyPreset("wolf-vs-pure").coords).toHaveLength(3);
            expect(JustLatticeMath.getHarmonyPreset("wolf-vs-pure", "G").label).toBe(
                "Wolf vs Pure Fifth (A→E- vs A-→E-)"
            );
            expect(JustLatticeMath.getHarmonyPreset("nonexistent")).toBeNull();
        });

        test("shows interval names and preset text through the translation function", () => {
            const realGettext = global._;
            const dictionary = {
                "Pure Fifth": "Quinta justa",
                "Major Triad (4:5:6)": "Tríada mayor (4:5:6)",
                "Wolf vs Pure Fifth": "Quinta del lobo frente a quinta justa",
                "In %1 just intonation, %2 (9/8) to %3 (5/3) forms a flat 40:27 wolf fifth; shift one syntonic comma (81:80) to %4 (10/9) for a pure 3:2 fifth.":
                    "%1: %2 a %3 es una quinta del lobo; %4 da una quinta justa."
            };
            global._ = s => dictionary[s] || s;
            try {
                jest.isolateModules(() => {
                    const FreshMath = require("../JustLatticeMath");
                    expect(FreshMath.computeCell(1, 0, 0).intervalName).toBe("Quinta justa");
                    expect(FreshMath.getHarmonyPreset("major-triad").label).toBe(
                        "Tríada mayor (4:5:6)"
                    );
                    const wolf = FreshMath.getHarmonyPreset("wolf-vs-pure", "G");
                    expect(wolf.label).toBe(
                        "Quinta del lobo frente a quinta justa (A→E- vs A-→E-)"
                    );
                    expect(wolf.description).toBe(
                        "G: A a E- es una quinta del lobo; A- da una quinta justa."
                    );
                });
            } finally {
                global._ = realGettext;
            }
        });

        test("handles negative septimal exponents and unknown note/solfege accidentals", () => {
            const subSeptimal = JustLatticeMath.computeCell(0, 0, -1, {
                baseFreq: 261.6255653005986,
                rootName: "C"
            });
            expect(subSeptimal.num).toBe(8);
            expect(subSeptimal.den).toBe(7);
            expect(subSeptimal.noteLabel).toContain("7+");

            expect(JustLatticeMath.normalizeRootName("do###")).toBe("C");
            expect(JustLatticeMath.normalizeRootName("X")).toBe("C");
        });
    });
});
