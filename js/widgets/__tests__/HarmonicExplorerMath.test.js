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

const HarmonicExplorerMath = require("../HarmonicExplorerMath");

describe("HarmonicExplorerMath", () => {
    describe("validation helpers", () => {
        test("rejects invalid fundamental frequencies", () => {
            for (const bad of [0, -220, NaN, Infinity, -Infinity, "440", null, undefined]) {
                expect(() => HarmonicExplorerMath.validateFundamental(bad)).toThrow(RangeError);
            }
            expect(HarmonicExplorerMath.validateFundamental(261.63)).toBe(261.63);
        });

        test("rejects out-of-range stretch factors and partial counts", () => {
            for (const bad of [0, -1, 0.49, 2.01, NaN, Infinity, "1"]) {
                expect(() => HarmonicExplorerMath.validateStretch(bad)).toThrow(RangeError);
            }
            expect(HarmonicExplorerMath.validateStretch(1.005)).toBe(1.005);

            for (const bad of [0, -5, 1.5, 65, NaN, "8"]) {
                expect(() => HarmonicExplorerMath.validatePartialCount(bad)).toThrow(RangeError);
            }
            expect(HarmonicExplorerMath.validatePartialCount(16)).toBe(16);
        });

        test("validates foldIntoPeriod boundaries and rejects bad period ratios", () => {
            expect(HarmonicExplorerMath.foldIntoPeriod(1)).toBe(1);
            expect(HarmonicExplorerMath.foldIntoPeriod(2)).toBe(1);
            expect(HarmonicExplorerMath.foldIntoPeriod(3)).toBe(1.5);
            expect(HarmonicExplorerMath.foldIntoPeriod(0.5)).toBe(1);
            expect(HarmonicExplorerMath.foldIntoPeriod(9, 3)).toBeCloseTo(1, 12);
            expect(() => HarmonicExplorerMath.foldIntoPeriod(0)).toThrow(RangeError);
            expect(() => HarmonicExplorerMath.foldIntoPeriod(2, 1)).toThrow(RangeError);
        });
    });

    describe("rational reduction and temperament offsets", () => {
        test("computes exact reduced fractions for rationals and returns null for irrational/stretched values", () => {
            expect(HarmonicExplorerMath.exactReducedRatio(1.5)).toEqual([3, 2]);
            expect(HarmonicExplorerMath.exactReducedRatio(1.25)).toEqual([5, 4]);
            expect(HarmonicExplorerMath.exactReducedRatio(1.75)).toEqual([7, 4]);
            expect(HarmonicExplorerMath.exactReducedRatio(Math.pow(3, 1.05))).toBeNull();
            expect(HarmonicExplorerMath.exactReducedRatio(NaN)).toBeNull();
            expect(HarmonicExplorerMath.exactReducedRatio(1.5, 0)).toBeNull();
        });

        test("computes famous harmonic cents deviations against 12-EDO", () => {
            const p3 = HarmonicExplorerMath.nearestTemperamentOffset(3, 12);
            const p5 = HarmonicExplorerMath.nearestTemperamentOffset(5, 12);
            const p7 = HarmonicExplorerMath.nearestTemperamentOffset(7, 12);

            expect(p3.stepIndex).toBe(7);
            expect(p3.cents).toBeCloseTo(1.955, 2);
            expect(p5.stepIndex).toBe(4);
            expect(p5.cents).toBeCloseTo(-13.686, 2);
            expect(p7.stepIndex).toBe(10);
            expect(p7.cents).toBeCloseTo(-31.174, 2);
        });

        test("wraps cleanly across upper period boundary and supports non-octave temperaments", () => {
            const nearOctave = HarmonicExplorerMath.nearestTemperamentOffset(1.999, 12);
            expect(nearOctave.stepIndex).toBe(0);
            expect(nearOctave.targetRatio).toBe(2);
            expect(nearOctave.cents).toBeCloseTo(-0.866, 2);

            // Non-octave tritave scale (Bohlen-Pierce-like 13 equal steps of 3:1)
            const bp = HarmonicExplorerMath.nearestTemperamentOffset(3, {
                pitchNumber: 13,
                octaveRatio: 3
            });
            expect(bp.periodRatio).toBe(3);
            expect(bp.stepIndex).toBe(0);
            expect(bp.cents).toBe(0);

            expect(HarmonicExplorerMath.nearestTemperamentOffset(1.5, [])).toBeNull();
            expect(HarmonicExplorerMath.nearestTemperamentOffset(-1, 12)).toBeNull();
            expect(HarmonicExplorerMath.buildTemperamentPeriodRatios([NaN, -2])).toBeNull();
        });

        test("supports unsorted and duplicate custom ratio arrays in temperament specs", () => {
            const spec = HarmonicExplorerMath.buildTemperamentPeriodRatios([1.5, 1, 1.5, 1.25, 2]);
            expect(spec.ratios).toEqual([1, 1.25, 1.5]);
        });
    });

    describe("buildSeries", () => {
        test("builds immutable 16-partial pure harmonic series with exact metadata", () => {
            const series = HarmonicExplorerMath.buildSeries({ f0: 261.63 });
            expect(Object.isFrozen(series)).toBe(true);
            expect(Object.isFrozen(series.partials)).toBe(true);
            expect(series.isHarmonic).toBe(true);
            expect(series.partials).toHaveLength(16);

            const third = series.partials[2];
            expect(third.nominal).toBe(3);
            expect(third.frequency).toBeCloseTo(261.63 * 3, 6);
            expect(third.reducedFraction).toEqual([3, 2]);
            expect(third.nearest12EdoCents).toBeCloseTo(1.955, 2);
            expect(third.audible).toBe(true);
        });

        test("handles stretched partials (beta !== 1) without fabricating rational fractions", () => {
            const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 8, beta: 1.05 });
            expect(series.isHarmonic).toBe(false);
            expect(series.beta).toBe(1.05);
            expect(series.partials[2].ratio).toBeCloseTo(Math.pow(3, 1.05), 10);
            expect(series.partials[2].reducedFraction).toBeNull();
        });

        test("supports odd-harmonic, bell, marimba, and sorted custom presets", () => {
            const odd = HarmonicExplorerMath.buildSeries({ f0: 110, preset: "odd", count: 4 });
            expect(odd.isHarmonic).toBe(true);
            expect(odd.partials.map(p => p.nominal)).toEqual([1, 3, 5, 7]);

            const bell = HarmonicExplorerMath.buildSeries({ f0: 220, preset: "bell" });
            expect(bell.isHarmonic).toBe(false);
            expect(bell.partials[2].ratio).toBe(2.4);

            const marimba = HarmonicExplorerMath.buildSeries({ f0: 220, preset: "marimba" });
            expect(marimba.isHarmonic).toBe(true);
            expect(marimba.partials.map(p => p.ratio)).toEqual([1, 4, 10]);

            // Unsorted custom ratios must be sorted deterministically by ascending frequency
            const custom = HarmonicExplorerMath.buildSeries({
                f0: 200,
                preset: "custom",
                customRatios: [3.1, 1, 2.05],
                customAmps: [0.3, 1, 0.5]
            });
            expect(custom.partials.map(p => p.ratio)).toEqual([1, 2.05, 3.1]);
            expect(custom.partials.map(p => p.amplitude)).toEqual([1, 0.5, 0.3]);
        });

        test("flags Nyquist-exceeding and sub-audible partials accurately", () => {
            const series = HarmonicExplorerMath.buildSeries({
                f0: 10000,
                count: 4,
                nyquistHz: 22050
            });
            expect(series.partials.map(p => p.audible)).toEqual([true, true, false, false]);

            const sub = HarmonicExplorerMath.buildSeries({
                f0: 10,
                count: 3,
                minAudibleHz: 20
            });
            expect(sub.partials.map(p => p.audible)).toEqual([false, true, true]);
        });

        test("throws on invalid presets, custom ratios/amps, or audible bounds", () => {
            expect(() => HarmonicExplorerMath.buildSeries({ f0: 220, preset: "unknown" })).toThrow(
                RangeError
            );
            expect(() =>
                HarmonicExplorerMath.buildSeries({ f0: 220, preset: "custom", customRatios: [] })
            ).toThrow(TypeError);
            expect(() =>
                HarmonicExplorerMath.buildSeries({
                    f0: 220,
                    preset: "custom",
                    customRatios: [1, -2]
                })
            ).toThrow(RangeError);
            expect(() =>
                HarmonicExplorerMath.buildSeries({
                    f0: 220,
                    preset: "custom",
                    customRatios: [1, 2],
                    customAmps: [1, -0.5]
                })
            ).toThrow(RangeError);
            expect(() =>
                HarmonicExplorerMath.buildSeries({ f0: 220, minAudibleHz: 500, nyquistHz: 200 })
            ).toThrow(RangeError);
        });
    });

    describe("Save-as-Stack export & round-trip invariant (#11265)", () => {
        test("exports harmonic indices for pure harmonic series and verifies round-trip", () => {
            const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 8, beta: 1 });
            const spec = HarmonicExplorerMath.buildStackExportSpec(series);
            expect(spec.mode).toBe("harmonic");
            expect(spec.entries[2].harmonic).toBe(3);

            const check = HarmonicExplorerMath.verifyStackRoundTrip(series, spec);
            expect(check.ok).toBe(true);
            expect(check.maxCentsError).toBe(0);
            expect(check.checkedCount).toBe(8);
        });

        test("preserves exact computed Hz frequencies for stretched partials (beta !== 1)", () => {
            const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 8, beta: 1.07 });
            const spec = HarmonicExplorerMath.buildStackExportSpec(series);

            expect(spec.mode).toBe("frequencies");
            expect(spec.entries[0].harmonic).toBeUndefined();
            expect(spec.entries[2].frequencyHz).toBeCloseTo(220 * Math.pow(3, 1.07), 10);

            const check = HarmonicExplorerMath.verifyStackRoundTrip(series, spec);
            expect(check.ok).toBe(true);
            expect(check.maxCentsError).toBe(0);

            // Prove that reconstructing integer harmonics instead would fail round-trip
            const badHarmonicSpec = {
                ...spec,
                mode: "harmonic",
                entries: spec.entries.map(e => ({ ...e, harmonic: e.index }))
            };
            const badCheck = HarmonicExplorerMath.verifyStackRoundTrip(series, badHarmonicSpec);
            expect(badCheck.ok).toBe(false);
            expect(badCheck.mismatches.length).toBeGreaterThan(0);
        });

        test("drops inaudible partials by default during export", () => {
            const series = HarmonicExplorerMath.buildSeries({
                f0: 10000,
                count: 4,
                nyquistHz: 22050
            });
            const defaultSpec = HarmonicExplorerMath.buildStackExportSpec(series);
            const allSpec = HarmonicExplorerMath.buildStackExportSpec(series, {
                includeInaudible: true
            });
            expect(defaultSpec.entries).toHaveLength(2);
            expect(allSpec.entries).toHaveLength(4);
        });
    });

    describe("toDissonancePartials (Phase 2 Sethares handoff contract)", () => {
        test("returns ascending audible positive freqs/amps and merges near-duplicates when requested", () => {
            const series = HarmonicExplorerMath.buildSeries({
                f0: 200,
                preset: "custom",
                customRatios: [2.0001, 1, 2.0, 150],
                customAmps: [0.6, 1, 0.4, 0.1],
                nyquistHz: 22050
            });

            const unmerged = HarmonicExplorerMath.toDissonancePartials(series);
            expect(unmerged.freqs).toHaveLength(3);
            expect(unmerged.freqs[0]).toBeCloseTo(200, 10);
            expect(unmerged.freqs[1]).toBeCloseTo(400, 10);
            expect(unmerged.freqs[2]).toBeCloseTo(400.02, 10);
            expect(unmerged.amps).toEqual([1, 0.4, 0.6]);

            const merged = HarmonicExplorerMath.toDissonancePartials(series, {
                mergeEpsilonHz: 0.1
            });
            expect(merged.freqs).toEqual([200, 400]);
            expect(merged.amps).toEqual([1, 0.6]);

            expect(() =>
                HarmonicExplorerMath.toDissonancePartials(series, { mergeEpsilonHz: -1 })
            ).toThrow(RangeError);
            expect(() =>
                HarmonicExplorerMath.toDissonancePartials(series, { mergeEpsilonHz: NaN })
            ).toThrow(RangeError);
        });
    });

    describe("deep audit regressions (schema, lower wrap, completeness, bounds)", () => {
        test("supports Music Blocks TEMPERAMENT descriptors with edo, string octaveRatio, and fraction strings", () => {
            const edo19 = HarmonicExplorerMath.nearestTemperamentOffset(1.5, {
                isEDO: true,
                edo: 19
            });
            expect(edo19.stepIndex).toBe(11);
            expect(edo19.periodRatio).toBe(2);

            const fractionTable = HarmonicExplorerMath.buildTemperamentPeriodRatios({
                ratios: ["1", "9/8", { ratio: "5/4" }, "3/2", "bad", "1/0"],
                octaveRatio: "2"
            });
            expect(fractionTable.ratios).toEqual([1, 1.125, 1.25, 1.5]);
            expect(fractionTable.periodRatio).toBe(2);

            expect(
                HarmonicExplorerMath.buildTemperamentPeriodRatios({
                    ratios: [1, 1.5],
                    octaveRatio: 0.5
                })
            ).toBeNull();
        });

        test("wraps cleanly across the lower period boundary when ratios do not include 1", () => {
            const offset = HarmonicExplorerMath.nearestTemperamentOffset(1.0, [1.2, 1.5, 1.95]);
            expect(offset.stepIndex).toBe(2);
            expect(offset.targetRatio).toBeCloseTo(0.975, 10);
            expect(offset.cents).toBeCloseTo(43.829, 2);
        });

        test("verifyStackRoundTrip detects dropped audible partials and duplicate indices", () => {
            const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 4 });
            const spec = HarmonicExplorerMath.buildStackExportSpec(series);

            const dropped = { ...spec, entries: spec.entries.slice(0, 2) };
            const dropCheck = HarmonicExplorerMath.verifyStackRoundTrip(series, dropped);
            expect(dropCheck.ok).toBe(false);
            expect(dropCheck.mismatches.map(m => m.reason)).toEqual([
                "missing-exported-partial",
                "missing-exported-partial"
            ]);

            const allowedPartial = HarmonicExplorerMath.verifyStackRoundTrip(
                series,
                dropped,
                0.01,
                {
                    requireAllAudible: false
                }
            );
            expect(allowedPartial.ok).toBe(true);

            const duplicated = { ...spec, entries: [...spec.entries, spec.entries[0]] };
            const dupCheck = HarmonicExplorerMath.verifyStackRoundTrip(series, duplicated);
            expect(dupCheck.ok).toBe(false);
            expect(dupCheck.mismatches).toEqual([
                { index: 1, reason: "duplicate-exported-partial" }
            ]);
        });

        test("rejects null options and customRatios exceeding MAX_PARTIALS", () => {
            expect(() => HarmonicExplorerMath.buildSeries(null)).toThrow(TypeError);
            const tooMany = Array.from(
                { length: HarmonicExplorerMath.MAX_PARTIALS + 1 },
                (_, i) => i + 1
            );
            expect(() =>
                HarmonicExplorerMath.buildSeries({
                    f0: 220,
                    preset: "custom",
                    customRatios: tooMany
                })
            ).toThrow(RangeError);
        });

        test("marks a partial at exact Nyquist frequency as inaudible to match Audio", () => {
            const series = HarmonicExplorerMath.buildSeries({
                f0: 1000,
                count: 2,
                nyquistHz: 2000
            });
            expect(series.partials[0].audible).toBe(true);
            expect(series.partials[1].frequency).toBe(2000);
            expect(series.partials[1].audible).toBe(false);
        });

        test("never fabricates large approximate fractions for stretched-piano partials", () => {
            const stretched = HarmonicExplorerMath.buildSeries({
                f0: 261.63,
                preset: "stretched-piano",
                count: 8
            });
            expect(stretched.partials[0].reducedFraction).toEqual([1, 1]);
            for (let i = 1; i < stretched.partials.length; i++) {
                expect(stretched.partials[i].reducedFraction).toBeNull();
            }

            // Bell preset uses clean rational ratios (max denominator 20 <= 64)
            const bell = HarmonicExplorerMath.buildSeries({ f0: 261.63, preset: "bell" });
            expect(bell.partials[2].reducedFraction).toEqual([6, 5]);
            expect(bell.partials[7].reducedFraction).toEqual([17, 10]);

            // Default maxDenominator=64 rejects overly complex fractions
            expect(HarmonicExplorerMath.exactReducedRatio(1730 / 979)).toBeNull();
            // Integer beta keeps exact integer ratios
            const squared = HarmonicExplorerMath.buildSeries({
                f0: 100,
                count: 3,
                beta: 2
            });
            expect(squared.partials[2].reducedFraction).toEqual([9, 8]);
        });
    });
});
