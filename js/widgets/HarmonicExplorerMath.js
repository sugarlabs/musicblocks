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

/* exported HarmonicExplorerMath */

/**
 * @file HarmonicExplorerMath.js
 * @description Pure, DOM-free math engine for RFC #11265 Phase 1 (Harmonic Series
 * & Sensory Dissonance Explorer) and reusable tuning/overtone lens for the Music
 * Blocks Visualizer. Computes exact harmonic and stretched/inharmonic partial
 * ladders, exact rational reduction (never fabricating fractions for irrational
 * partials), wrap-safe cents offsets against arbitrary temperaments (EDO, Just,
 * non-octave), lossless Save-as-Stack export specs with round-trip verification
 * (preserving exact Hz frequencies when beta !== 1 or inharmonic), and a clean
 * Phase 2 handoff contract for Sethares roughness curves.
 */

const HarmonicExplorerMath = (() => {
    const MIN_AUDIBLE_HZ = 20;
    const DEFAULT_NYQUIST_HZ = 22050;
    const DEFAULT_PARTIAL_COUNT = 16;
    const MAX_PARTIALS = 64;
    const DEFAULT_STRETCH_MIN = 0.5;
    const DEFAULT_STRETCH_MAX = 2.0;
    const RATIONAL_TOLERANCE = 1e-6;
    const HARMONIC_REL_TOLERANCE = 1e-9;

    const PRESETS = Object.freeze({
        "harmonic": Object.freeze({
            id: "harmonic",
            label: "Harmonic Series",
            kind: "harmonic",
            defaultBeta: 1
        }),
        "odd": Object.freeze({
            id: "odd",
            label: "Odd Harmonics (Clarinet-like)",
            kind: "odd",
            defaultBeta: 1
        }),
        "stretched-piano": Object.freeze({
            id: "stretched-piano",
            label: "Stretched Piano-like",
            kind: "harmonic",
            defaultBeta: 1.005
        }),
        "bell": Object.freeze({
            id: "bell",
            label: "Bell (Inharmonic)",
            kind: "ratios",
            defaultBeta: 1,
            ratios: Object.freeze([1, 2.0, 2.4, 3.0, 4.0, 4.2, 5.4, 6.8]),
            amplitudes: Object.freeze([1, 0.85, 0.72, 0.58, 0.45, 0.4, 0.28, 0.2])
        }),
        "marimba": Object.freeze({
            id: "marimba",
            label: "Marimba Bar (Inharmonic)",
            kind: "ratios",
            defaultBeta: 1,
            ratios: Object.freeze([1, 4.0, 10.0]),
            amplitudes: Object.freeze([1, 0.5, 0.2])
        })
    });

    function validateFundamental(f0) {
        if (typeof f0 !== "number" || !Number.isFinite(f0) || f0 <= 0) {
            throw new RangeError("Fundamental frequency f0 must be a finite positive number");
        }
        return f0;
    }

    function validateStretch(beta = 1) {
        if (
            typeof beta !== "number" ||
            !Number.isFinite(beta) ||
            beta < DEFAULT_STRETCH_MIN ||
            beta > DEFAULT_STRETCH_MAX
        ) {
            throw new RangeError(
                `Stretch factor beta must be a finite number in [${DEFAULT_STRETCH_MIN}, ${DEFAULT_STRETCH_MAX}]`
            );
        }
        return beta;
    }

    function validatePartialCount(count = DEFAULT_PARTIAL_COUNT) {
        if (
            typeof count !== "number" ||
            !Number.isInteger(count) ||
            count < 1 ||
            count > MAX_PARTIALS
        ) {
            throw new RangeError(`Partial count must be an integer in [1, ${MAX_PARTIALS}]`);
        }
        return count;
    }

    /**
     * Folds a finite positive ratio strictly into [1, periodRatio), handling
     * floating-point rounding near power-of-period boundaries.
     * @param {number} ratio
     * @param {number} [periodRatio=2]
     * @returns {number}
     */
    function foldIntoPeriod(ratio, periodRatio = 2) {
        if (typeof ratio !== "number" || !Number.isFinite(ratio) || ratio <= 0) {
            throw new RangeError("ratio must be a finite positive number");
        }
        if (typeof periodRatio !== "number" || !Number.isFinite(periodRatio) || periodRatio <= 1) {
            throw new RangeError("periodRatio must be a finite number > 1");
        }
        let k = Math.floor(Math.log(ratio) / Math.log(periodRatio));
        let folded = ratio / Math.pow(periodRatio, k);
        while (folded >= periodRatio) {
            k += 1;
            folded = ratio / Math.pow(periodRatio, k);
        }
        while (folded < 1) {
            k -= 1;
            folded = ratio / Math.pow(periodRatio, k);
        }
        return folded;
    }

    function gcd(a, b) {
        let x = Math.abs(Math.trunc(a));
        let y = Math.abs(Math.trunc(b));
        while (y !== 0) {
            const tmp = x % y;
            x = y;
            y = tmp;
        }
        return x;
    }

    /**
     * Returns [num, den] only when `value` matches a reduced integer ratio
     * within `tolerance` and denominator <= `maxDenominator`; returns null for
     * irrational/stretched values so the UI never fabricates misleading fractions.
     * @param {number} value
     * @param {number} [maxDenominator=64]
     * @param {number} [tolerance=RATIONAL_TOLERANCE]
     * @returns {Array<number>|null}
     */
    function exactReducedRatio(value, maxDenominator = 64, tolerance = RATIONAL_TOLERANCE) {
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
            return null;
        }
        if (!Number.isInteger(maxDenominator) || maxDenominator < 1) {
            return null;
        }

        let h1 = 1;
        let h2 = 0;
        let k1 = 0;
        let k2 = 1;
        let b = value;

        for (let iter = 0; iter < 64; iter++) {
            const a = Math.floor(b);
            const nextH = a * h1 + h2;
            const nextK = a * k1 + k2;
            if (nextK > maxDenominator) {
                break;
            }
            h2 = h1;
            h1 = nextH;
            k2 = k1;
            k1 = nextK;
            if (Math.abs(value - h1 / k1) <= tolerance) {
                const divisor = gcd(h1, k1);
                return [h1 / divisor, k1 / divisor];
            }
            const frac = b - a;
            if (frac === 0) {
                break;
            }
            b = 1 / frac;
        }

        return null;
    }

    /**
     * Converts a frequency ratio relative to a reference ratio into cents.
     * @param {number} ratio
     * @param {number} [referenceRatio=1]
     * @returns {number}
     */
    function ratioToCents(ratio, referenceRatio = 1) {
        if (
            typeof ratio !== "number" ||
            !Number.isFinite(ratio) ||
            ratio <= 0 ||
            typeof referenceRatio !== "number" ||
            !Number.isFinite(referenceRatio) ||
            referenceRatio <= 0
        ) {
            throw new RangeError("Both ratio and referenceRatio must be finite positive numbers");
        }
        return 1200 * Math.log2(ratio / referenceRatio);
    }

    function _parseRatioEntry(entry) {
        if (typeof entry === "number") {
            return Number.isFinite(entry) && entry > 0 ? entry : null;
        }
        if (entry && typeof entry === "object" && "ratio" in entry) {
            return _parseRatioEntry(entry.ratio);
        }
        if (typeof entry === "string") {
            const trimmed = entry.trim();
            if (!trimmed) {
                return null;
            }
            const slash = trimmed.indexOf("/");
            if (slash !== -1 && trimmed.indexOf("/", slash + 1) === -1) {
                const num = Number(trimmed.slice(0, slash).trim());
                const den = Number(trimmed.slice(slash + 1).trim());
                if (Number.isFinite(num) && Number.isFinite(den) && num > 0 && den > 0) {
                    return num / den;
                }
                return null;
            }
            const num = Number(trimmed);
            return Number.isFinite(num) && num > 0 ? num : null;
        }
        return null;
    }

    /**
     * Normalizes a temperament specification (EDO integer, ratio array, or
     * Music Blocks TEMPERAMENT descriptor object supporting `edo`, `pitchNumber`,
     * `ratios` with numeric/fraction-string entries, and `octaveRatio`) into
     * sorted unique ratios in [1, periodRatio) plus periodRatio.
     * @param {number|Array<number|string|Object>|Object} temperament
     * @returns {{ratios: Array<number>, periodRatio: number}|null}
     */
    function buildTemperamentPeriodRatios(temperament = 12) {
        let periodRatio = 2;
        let rawRatios = null;

        if (typeof temperament === "number") {
            if (!Number.isInteger(temperament) || temperament < 1) {
                return null;
            }
            rawRatios = Array.from({ length: temperament }, (_, i) => Math.pow(2, i / temperament));
        } else if (Array.isArray(temperament)) {
            rawRatios = temperament;
        } else if (temperament && typeof temperament === "object") {
            if (temperament.octaveRatio !== undefined) {
                const parsedOctave = Number(temperament.octaveRatio);
                if (!Number.isFinite(parsedOctave) || parsedOctave <= 1) {
                    return null;
                }
                periodRatio = parsedOctave;
            }
            if (Array.isArray(temperament.ratios) && temperament.ratios.length > 0) {
                rawRatios = temperament.ratios;
            } else {
                const stepCount =
                    temperament.edo !== undefined ? temperament.edo : temperament.pitchNumber;
                if (
                    typeof stepCount === "number" &&
                    Number.isInteger(stepCount) &&
                    stepCount >= 1
                ) {
                    rawRatios = Array.from({ length: stepCount }, (_, i) =>
                        Math.pow(periodRatio, i / stepCount)
                    );
                }
            }
        }

        if (!rawRatios || rawRatios.length === 0) {
            return null;
        }

        const folded = [];
        for (const r of rawRatios) {
            const parsed = _parseRatioEntry(r);
            if (parsed !== null) {
                folded.push(foldIntoPeriod(parsed, periodRatio));
            }
        }
        if (folded.length === 0) {
            return null;
        }

        folded.sort((a, b) => a - b);
        const unique = [];
        for (const r of folded) {
            if (unique.length === 0 || Math.abs(r - unique[unique.length - 1]) > 1e-12) {
                unique.push(r);
            }
        }

        return { ratios: unique, periodRatio };
    }

    /**
     * Computes the shortest signed cents offset from `ratio` (folded into the
     * temperament period) to the nearest scale degree, wrapping cleanly across
     * BOTH upper and lower period boundaries (e.g. 1.999 -> 2.0, and 1.0 against
     * [1.2, 1.5, 1.95] -> 1.95 / 2 = 0.975).
     * @param {number} ratio
     * @param {number|Array<number|string|Object>|Object} [temperament=12]
     * @returns {{stepIndex: number, targetRatio: number, cents: number, periodRatio: number}|null}
     */
    function nearestTemperamentOffset(ratio, temperament = 12) {
        if (typeof ratio !== "number" || !Number.isFinite(ratio) || ratio <= 0) {
            return null;
        }
        const spec = buildTemperamentPeriodRatios(temperament);
        if (!spec) {
            return null;
        }

        const { ratios, periodRatio } = spec;
        const folded = foldIntoPeriod(ratio, periodRatio);
        let bestStep = 0;
        let bestTarget = ratios[0];
        let bestCents = Infinity;

        for (let i = 0; i < ratios.length; i++) {
            const candidate = ratios[i];
            const cents = ratioToCents(folded, candidate);
            if (Math.abs(cents) < Math.abs(bestCents)) {
                bestCents = cents;
                bestStep = i;
                bestTarget = candidate;
            }
        }

        // Check upper wrap-around (ratios[0] * periodRatio, e.g. 1.999 -> 2.0)
        const upperWrapTarget = ratios[0] * periodRatio;
        const upperWrapCents = ratioToCents(folded, upperWrapTarget);
        if (Math.abs(upperWrapCents) < Math.abs(bestCents)) {
            bestCents = upperWrapCents;
            bestStep = 0;
            bestTarget = upperWrapTarget;
        }

        // Check lower wrap-around (ratios[last] / periodRatio, e.g. 1.0 vs [1.2, 1.95] -> 0.975)
        const lastIndex = ratios.length - 1;
        const lowerWrapTarget = ratios[lastIndex] / periodRatio;
        const lowerWrapCents = ratioToCents(folded, lowerWrapTarget);
        if (Math.abs(lowerWrapCents) < Math.abs(bestCents)) {
            bestCents = lowerWrapCents;
            bestStep = lastIndex;
            bestTarget = lowerWrapTarget;
        }

        return {
            stepIndex: bestStep,
            targetRatio: bestTarget,
            cents: Object.is(bestCents, -0) ? 0 : bestCents,
            periodRatio
        };
    }

    function _resolveRawPartials(options) {
        const presetId = options.preset || "harmonic";
        if (presetId === "custom") {
            if (!Array.isArray(options.customRatios) || options.customRatios.length === 0) {
                throw new TypeError("customRatios must be a non-empty array for preset 'custom'");
            }
            if (options.customRatios.length > MAX_PARTIALS) {
                throw new RangeError(
                    `customRatios length must not exceed MAX_PARTIALS (${MAX_PARTIALS})`
                );
            }
            const beta = validateStretch(options.beta ?? 1);
            const items = [];
            for (let i = 0; i < options.customRatios.length; i++) {
                const rawRatio = options.customRatios[i];
                if (typeof rawRatio !== "number" || !Number.isFinite(rawRatio) || rawRatio <= 0) {
                    throw new RangeError(`customRatios[${i}] must be a finite positive number`);
                }
                const ratio = beta === 1 ? rawRatio : Math.pow(rawRatio, beta);
                const rawAmp =
                    Array.isArray(options.customAmps) && options.customAmps[i] !== undefined
                        ? options.customAmps[i]
                        : 1 / (i + 1);
                if (typeof rawAmp !== "number" || !Number.isFinite(rawAmp) || rawAmp < 0) {
                    throw new RangeError(`customAmps[${i}] must be a finite non-negative number`);
                }
                items.push({ nominal: rawRatio, ratio, amplitude: rawAmp });
            }
            return { presetId: "custom", beta, items };
        }

        const preset = PRESETS[presetId];
        if (!preset) {
            throw new RangeError(`Unknown preset: ${String(presetId)}`);
        }
        const beta = validateStretch(options.beta ?? preset.defaultBeta);

        if (preset.kind === "ratios") {
            const items = preset.ratios.map((rawRatio, i) => ({
                nominal: rawRatio,
                ratio: beta === 1 ? rawRatio : Math.pow(rawRatio, beta),
                amplitude: preset.amplitudes[i] ?? 1 / (i + 1)
            }));
            return { presetId: preset.id, beta, items };
        }

        const count = validatePartialCount(options.count ?? DEFAULT_PARTIAL_COUNT);
        const items = [];
        for (let i = 1; i <= count; i++) {
            const nominal = preset.kind === "odd" ? 2 * i - 1 : i;
            const ratio = beta === 1 ? nominal : Math.pow(nominal, beta);
            items.push({
                nominal,
                ratio,
                amplitude: 1 / nominal
            });
        }
        return { presetId: preset.id, beta, items };
    }

    /**
     * Builds an immutable, validated overtone/partial series descriptor.
     * @param {Object} options
     * @returns {Object}
     */
    function buildSeries(options = {}) {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError("options must be a plain object");
        }
        const f0 = validateFundamental(options.f0);
        const minAudibleHz =
            options.minAudibleHz !== undefined ? options.minAudibleHz : MIN_AUDIBLE_HZ;
        const nyquistHz = options.nyquistHz !== undefined ? options.nyquistHz : DEFAULT_NYQUIST_HZ;
        if (
            typeof minAudibleHz !== "number" ||
            !Number.isFinite(minAudibleHz) ||
            minAudibleHz < 0 ||
            typeof nyquistHz !== "number" ||
            !Number.isFinite(nyquistHz) ||
            nyquistHz <= minAudibleHz
        ) {
            throw new RangeError("Invalid audible frequency bounds");
        }

        const temperament = options.temperament !== undefined ? options.temperament : 12;
        const { presetId, beta, items } = _resolveRawPartials(options);

        // Sort deterministically by ascending frequency so downstream UI and
        // roughness calculations always see an ordered acoustic ladder.
        const sorted = items
            .map((item, sourceIndex) => ({ ...item, sourceIndex }))
            .sort((a, b) => a.ratio - b.ratio || a.sourceIndex - b.sourceIndex);

        const maxAmp = sorted.reduce((m, item) => Math.max(m, item.amplitude), 0);
        let isHarmonic = true;

        const partials = sorted.map((item, idx) => {
            const frequency = f0 * item.ratio;
            if (!Number.isFinite(frequency)) {
                throw new RangeError("Computed partial frequency overflowed finite range");
            }
            const nearestInt = Math.round(item.ratio);
            if (
                nearestInt < 1 ||
                Math.abs(item.ratio - nearestInt) / Math.max(1, nearestInt) > HARMONIC_REL_TOLERANCE
            ) {
                isHarmonic = false;
            }
            const octaveReducedRatio = foldIntoPeriod(item.ratio, 2);
            const allowFraction =
                Number.isInteger(beta) || Math.abs(item.ratio - 1) <= RATIONAL_TOLERANCE;
            const reducedFraction = allowFraction ? exactReducedRatio(octaveReducedRatio) : null;
            const nearest12Edo = nearestTemperamentOffset(item.ratio, 12);
            const temperamentOffset = nearestTemperamentOffset(item.ratio, temperament);
            const semitoneOffset = Math.round(12 * Math.log2(item.ratio));
            const audible = frequency >= minAudibleHz && frequency < nyquistHz;

            return Object.freeze({
                index: idx + 1,
                nominal: item.nominal,
                ratio: item.ratio,
                frequency,
                amplitude: item.amplitude,
                amplitudeNormalized: maxAmp > 0 ? item.amplitude / maxAmp : 0,
                octaveReducedRatio,
                reducedFraction: reducedFraction ? Object.freeze(reducedFraction) : null,
                nearestSemitoneOffset: Object.is(semitoneOffset, -0) ? 0 : semitoneOffset,
                nearest12EdoCents: nearest12Edo ? nearest12Edo.cents : null,
                temperamentOffset: temperamentOffset ? Object.freeze(temperamentOffset) : null,
                audible
            });
        });

        return Object.freeze({
            f0,
            preset: presetId,
            beta,
            isHarmonic,
            minAudibleHz,
            nyquistHz,
            partials: Object.freeze(partials)
        });
    }

    /**
     * Builds a lossless Save-as-Stack export specification.
     * For pure integer harmonic series (beta === 1), harmonic indices are safe.
     * For stretched (beta !== 1) or inharmonic presets, exact computed Hz
     * frequencies are always preserved so the exported stack matches preview.
     * @param {Object} series
     * @param {Object} [options]
     * @returns {Object}
     */
    function buildStackExportSpec(series, options = {}) {
        if (!series || !Array.isArray(series.partials)) {
            throw new TypeError("series must be an object produced by buildSeries()");
        }
        const includeInaudible = Boolean(options.includeInaudible);
        const forceFrequencies = Boolean(options.forceFrequencies);
        const useHarmonicIndices = series.isHarmonic && !forceFrequencies;

        const selected = includeInaudible
            ? series.partials
            : series.partials.filter(partial => partial.audible);

        const entries = selected.map(partial =>
            Object.freeze(
                useHarmonicIndices
                    ? {
                          index: partial.index,
                          harmonic: Math.round(partial.ratio),
                          frequencyHz: partial.frequency,
                          amplitude: partial.amplitudeNormalized
                      }
                    : {
                          index: partial.index,
                          frequencyHz: partial.frequency,
                          ratio: partial.ratio,
                          amplitude: partial.amplitudeNormalized
                      }
            )
        );

        return Object.freeze({
            f0: series.f0,
            preset: series.preset,
            beta: series.beta,
            mode: useHarmonicIndices ? "harmonic" : "frequencies",
            entries: Object.freeze(entries)
        });
    }

    /**
     * Verifies that reconstructing frequencies from a Save-as-Stack export spec
     * reproduces the audible source partials within `toleranceCents`.
     * @param {Object} series
     * @param {Object} exportSpec
     * @param {number} [toleranceCents=0.01]
     * @returns {{ok: boolean, maxCentsError: number, checkedCount: number, mismatches: Array<Object>}}
     */
    function verifyStackRoundTrip(series, exportSpec, toleranceCents = 0.01, options = {}) {
        if (!series || !Array.isArray(series.partials)) {
            throw new TypeError("series must be an object produced by buildSeries()");
        }
        if (!exportSpec || !Array.isArray(exportSpec.entries)) {
            throw new TypeError("exportSpec must be an object produced by buildStackExportSpec()");
        }
        if (
            typeof toleranceCents !== "number" ||
            !Number.isFinite(toleranceCents) ||
            toleranceCents < 0
        ) {
            throw new RangeError("toleranceCents must be a finite non-negative number");
        }

        const requireAllAudible =
            options && options.requireAllAudible !== undefined
                ? Boolean(options.requireAllAudible)
                : true;

        const expectedByIndex = new Map();
        for (const partial of series.partials) {
            expectedByIndex.set(partial.index, partial);
        }

        const seenIndices = new Set();
        let maxCentsError = 0;
        const mismatches = [];

        for (const entry of exportSpec.entries) {
            if (seenIndices.has(entry.index)) {
                mismatches.push({ index: entry.index, reason: "duplicate-exported-partial" });
                continue;
            }
            seenIndices.add(entry.index);

            const expected = expectedByIndex.get(entry.index);
            if (!expected) {
                mismatches.push({ index: entry.index, reason: "missing-source-partial" });
                continue;
            }
            const reconstructedHz =
                exportSpec.mode === "harmonic" ? exportSpec.f0 * entry.harmonic : entry.frequencyHz;
            if (
                typeof reconstructedHz !== "number" ||
                !Number.isFinite(reconstructedHz) ||
                reconstructedHz <= 0
            ) {
                mismatches.push({ index: entry.index, reason: "invalid-reconstructed-frequency" });
                continue;
            }
            const centsError = Math.abs(ratioToCents(reconstructedHz, expected.frequency));
            if (centsError > maxCentsError) {
                maxCentsError = centsError;
            }
            if (centsError > toleranceCents) {
                mismatches.push({
                    index: entry.index,
                    expectedHz: expected.frequency,
                    reconstructedHz,
                    centsError
                });
            }
        }

        if (requireAllAudible) {
            for (const partial of series.partials) {
                if (partial.audible && !seenIndices.has(partial.index)) {
                    mismatches.push({ index: partial.index, reason: "missing-exported-partial" });
                }
            }
        }

        return {
            ok: mismatches.length === 0,
            maxCentsError,
            checkedCount: exportSpec.entries.length,
            mismatches
        };
    }

    /**
     * Phase 2 handoff contract for Sethares Plomp-Levelt dissonance curves:
     * returns sorted audible positive frequencies and amplitudes (compatible with
     * min(a_i, a_j) pairwise weighting).
     * @param {Object} series
     * @param {Object} [options]
     * @returns {{freqs: Array<number>, amps: Array<number>}}
     */
    function toDissonancePartials(series, options = {}) {
        if (!series || !Array.isArray(series.partials)) {
            throw new TypeError("series must be an object produced by buildSeries()");
        }
        const includeInaudible = Boolean(options.includeInaudible);
        let mergeEpsilonHz = 0;
        if (options.mergeEpsilonHz !== undefined) {
            if (
                typeof options.mergeEpsilonHz !== "number" ||
                !Number.isFinite(options.mergeEpsilonHz) ||
                options.mergeEpsilonHz < 0
            ) {
                throw new RangeError("mergeEpsilonHz must be a finite non-negative number");
            }
            mergeEpsilonHz = options.mergeEpsilonHz;
        }

        const filtered = series.partials
            .filter(
                p =>
                    (includeInaudible || p.audible) &&
                    Number.isFinite(p.frequency) &&
                    p.frequency > 0 &&
                    Number.isFinite(p.amplitudeNormalized) &&
                    p.amplitudeNormalized > 0
            )
            .slice()
            .sort((a, b) => a.frequency - b.frequency);

        const freqs = [];
        const amps = [];

        for (const p of filtered) {
            if (
                mergeEpsilonHz > 0 &&
                freqs.length > 0 &&
                Math.abs(p.frequency - freqs[freqs.length - 1]) <= mergeEpsilonHz
            ) {
                amps[amps.length - 1] = Math.max(amps[amps.length - 1], p.amplitudeNormalized);
            } else {
                freqs.push(p.frequency);
                amps.push(p.amplitudeNormalized);
            }
        }

        return { freqs, amps };
    }

    return Object.freeze({
        MIN_AUDIBLE_HZ,
        DEFAULT_NYQUIST_HZ,
        DEFAULT_PARTIAL_COUNT,
        MAX_PARTIALS,
        RATIONAL_TOLERANCE,
        PRESETS,
        validateFundamental,
        validateStretch,
        validatePartialCount,
        foldIntoPeriod,
        gcd,
        exactReducedRatio,
        ratioToCents,
        buildTemperamentPeriodRatios,
        nearestTemperamentOffset,
        buildSeries,
        buildStackExportSpec,
        verifyStackRoundTrip,
        toDissonancePartials
    });
})();

if (typeof window !== "undefined") {
    window.HarmonicExplorerMath = HarmonicExplorerMath;
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return HarmonicExplorerMath;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = HarmonicExplorerMath;
}
