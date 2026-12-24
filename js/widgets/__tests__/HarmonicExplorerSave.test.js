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
const HarmonicExplorerSave = require("../HarmonicExplorerSave");

describe("HarmonicExplorerSave", () => {
    test("builds valid bidirectional sequence stack for pure harmonic series and round-trips", () => {
        const series = HarmonicExplorerMath.buildSeries({ f0: 261.63, count: 8 });
        const { blocks, exportSpec, layout } = HarmonicExplorerSave.buildStackBlocks(series, {
            layout: "sequence",
            durationNum: 1,
            durationDen: 8
        });

        expect(layout).toBe("sequence");
        expect(exportSpec.mode).toBe("harmonic");

        const graph = HarmonicExplorerSave.validateBlockGraph(blocks);
        expect(graph).toEqual({ ok: true, errors: [] });

        // Explicitly assert real Music Blocks start (3 slots), vspace, and hidden wrappers
        expect(blocks[0][1]).toBe("start");
        expect(blocks[0][4]).toHaveLength(3);
        expect(blocks.some(b => b[1] === "vspace")).toBe(true);
        expect(blocks.some(b => b[1] === "hidden")).toBe(true);

        const check = HarmonicExplorerSave.verifySavedStackRoundTrip(series, blocks);
        expect(check.ok).toBe(true);
        expect(check.checkedCount).toBe(8);
        expect(check.maxCentsError).toBeLessThan(0.001);
    });

    test("preserves exact stretched frequencies (beta !== 1) in sequence and chord layouts (@Shivam-processing invariant)", () => {
        const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 8, beta: 1.07 });

        for (const layout of ["sequence", "chord"]) {
            const { blocks, exportSpec } = HarmonicExplorerSave.buildStackBlocks(series, {
                layout
            });
            expect(exportSpec.mode).toBe("frequencies");

            const graph = HarmonicExplorerSave.validateBlockGraph(blocks);
            expect(graph).toEqual({ ok: true, errors: [] });

            const freqs = HarmonicExplorerSave.extractFrequenciesFromStack(blocks);
            expect(freqs).toHaveLength(8);
            expect(freqs[2]).toBeCloseTo(220 * Math.pow(3, 1.07), 6);

            const check = HarmonicExplorerSave.verifySavedStackRoundTrip(series, blocks);
            expect(check.ok).toBe(true);
            expect(check.maxCentsError).toBeLessThan(0.001);
        }
    });

    test("preserves inharmonic bell preset frequencies and drops ultrasonic partials by default", () => {
        const bell = HarmonicExplorerMath.buildSeries({ f0: 220, preset: "bell" });
        const bellOut = HarmonicExplorerSave.buildStackBlocks(bell, { layout: "chord" });
        expect(bellOut.exportSpec.mode).toBe("frequencies");
        expect(HarmonicExplorerSave.validateBlockGraph(bellOut.blocks).ok).toBe(true);
        expect(HarmonicExplorerSave.verifySavedStackRoundTrip(bell, bellOut.blocks).ok).toBe(true);

        const high = HarmonicExplorerMath.buildSeries({ f0: 10000, count: 4, nyquistHz: 22050 });
        const highOut = HarmonicExplorerSave.buildStackBlocks(high);
        expect(HarmonicExplorerSave.extractFrequenciesFromStack(highOut.blocks)).toEqual([
            10000, 20000
        ]);
        expect(HarmonicExplorerSave.verifySavedStackRoundTrip(high, highOut.blocks).ok).toBe(true);
    });

    test("validates errors in roundFrequencyHz, duration, and corrupted block graphs", () => {
        expect(() => HarmonicExplorerSave.roundFrequencyHz(-10)).toThrow(RangeError);
        expect(() => HarmonicExplorerSave.roundFrequencyHz(440, 20)).toThrow(RangeError);

        const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 2 });
        expect(() =>
            HarmonicExplorerSave.buildStackBlocks(series, { durationNum: 0, durationDen: 4 })
        ).toThrow(RangeError);
        expect(() =>
            HarmonicExplorerSave.buildStackBlocks(series, { durationNum: 1, durationDen: -2 })
        ).toThrow(RangeError);

        // Corrupted graph detection
        const badGraph = [
            [0, "start", 0, 0, [null, 99]], // missing target
            [1, ["number", { value: -5 }], 0, 0, [0]] // negative number + asymmetric link
        ];
        const validation = HarmonicExplorerSave.validateBlockGraph(badGraph);
        expect(validation.ok).toBe(false);
        expect(validation.errors.length).toBeGreaterThanOrEqual(2);

        const empty = HarmonicExplorerMath.buildSeries({
            f0: 20000,
            count: 2,
            nyquistHz: 10000
        });
        expect(HarmonicExplorerSave.buildStackBlocks(empty).blocks).toEqual([]);
    });

    test("honors mutedIndices and soloIndex consistently with audio preview", () => {
        const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 4 });

        const muted = HarmonicExplorerSave.buildStackBlocks(series, {
            mutedIndices: new Set([2, 4])
        });
        expect(HarmonicExplorerSave.extractFrequenciesFromStack(muted.blocks)).toEqual([220, 660]);
        expect(
            HarmonicExplorerSave.verifySavedStackRoundTrip(series, muted.blocks, 0.01, {
                mutedIndices: new Set([2, 4])
            }).ok
        ).toBe(true);

        const solo = HarmonicExplorerSave.buildStackBlocks(series, {
            soloIndex: 3,
            mutedIndices: new Set([3])
        });
        expect(HarmonicExplorerSave.extractFrequenciesFromStack(solo.blocks)).toEqual([660]);
        expect(
            HarmonicExplorerSave.verifySavedStackRoundTrip(series, solo.blocks, 0.01, {
                soloIndex: 3,
                mutedIndices: new Set([3])
            }).ok
        ).toBe(true);

        const allMuted = HarmonicExplorerSave.buildStackBlocks(series, {
            mutedIndices: new Set([1, 2, 3, 4])
        });
        expect(allMuted.blocks).toEqual([]);
    });
});
