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

/* global _ */

/* exported JustLatticeMath */

/**
 * @file JustLatticeMath.js
 * @description Pure rational mathematics, note spelling, harmonic interval labeling,
 * and live integer chord-ratio simplification for the Just Intonation 2D Lattice Keyboard.
 */

const FIFTH_LETTER_SEQUENCE = ["F", "C", "G", "D", "A", "E", "B"];

const ROOT_NOTE_TO_FIFTH_OFFSET = {
    "Cb": -7,
    "Gb": -6,
    "Db": -5,
    "Ab": -4,
    "Eb": -3,
    "Bb": -2,
    "F": -1,
    "C": 0,
    "G": 1,
    "D": 2,
    "A": 3,
    "E": 4,
    "B": 5,
    "F#": 6,
    "C#": 7,
    "G#": 8,
    "D#": 9,
    "A#": 10,
    "Fb": -8,
    "E#": 11,
    "B#": 12
};

const ROOT_BASE_FREQUENCIES = {
    "Cb": 246.94165062806206,
    "C": 261.6255653005986,
    "C#": 277.1826309768721,
    "Db": 277.1826309768721,
    "D": 293.6647679174076,
    "D#": 311.1269837220809,
    "Eb": 311.1269837220809,
    "E": 329.6275569128699,
    "Fb": 329.6275569128699,
    "E#": 349.2282314330039,
    "F": 349.2282314330039,
    "F#": 369.9944227116344,
    "Gb": 369.9944227116344,
    "G": 391.99543598174927,
    "G#": 415.3046975799451,
    "Ab": 415.3046975799451,
    "A": 440.0,
    "A#": 466.1637615180899,
    "Bb": 466.1637615180899,
    "B": 493.8833012561241,
    "B#": 523.2511306011972
};

const DROPDOWN_ROOT_NAMES = [
    "C",
    "C#",
    "Db",
    "D",
    "Eb",
    "E",
    "F",
    "F#",
    "Gb",
    "G",
    "Ab",
    "A",
    "Bb",
    "B"
];

const SOLFEGE_TO_NOTE_MAP = {
    do: "C",
    di: "C#",
    ra: "Db",
    re: "D",
    ri: "D#",
    me: "Eb",
    mi: "E",
    fa: "F",
    fi: "F#",
    se: "Gb",
    sol: "G",
    so: "G",
    si: "G#",
    le: "Ab",
    la: "A",
    li: "A#",
    te: "Bb",
    ti: "B"
};

let knownIntervalNames = null;

/**
 * Returns the translated name of a known just interval, built on first use so that
 * the translation function is ready by then.
 * @param {string} ratioText
 * @returns {string|undefined}
 */
function getKnownIntervalName(ratioText) {
    if (knownIntervalNames === null) {
        knownIntervalNames = {
            "1/1": _("Unison"),
            "16/15": _("Diatonic Semitone"),
            "25/24": _("Chromatic Semitone"),
            "135/128": _("Major Chroma"),
            "10/9": _("Minor Whole Tone"),
            "9/8": _("Major Whole Tone"),
            "8/7": _("Septimal Whole Tone"),
            "7/6": _("Septimal Minor 3rd"),
            "6/5": _("Pure Minor 3rd"),
            "32/27": _("Pythagorean Minor 3rd"),
            "5/4": _("Pure Major 3rd"),
            "81/64": _("Pythagorean Major 3rd"),
            "9/7": _("Septimal Major 3rd"),
            "4/3": _("Pure Fourth"),
            "27/20": _("Wolf Fourth"),
            "7/5": _("Septimal Tritone"),
            "45/32": _("Just Augmented 4th"),
            "64/45": _("Just Diminished 5th"),
            "40/27": _("Wolf Fifth"),
            "3/2": _("Pure Fifth"),
            "25/16": _("Augmented Fifth"),
            "8/5": _("Pure Minor 6th"),
            "128/81": _("Pythagorean Minor 6th"),
            "5/3": _("Pure Major 6th"),
            "27/16": _("Pythagorean Major 6th"),
            "7/4": _("Harmonic Seventh"),
            "16/9": _("Pythagorean Minor 7th"),
            "9/5": _("Just Minor 7th"),
            "15/8": _("Classic Major 7th"),
            "243/128": _("Pythagorean Major 7th")
        };
    }
    return knownIntervalNames[ratioText];
}

/**
 * Greatest common divisor for non-negative BigInt values.
 * @param {bigint} a
 * @param {bigint} b
 * @returns {bigint}
 */
function gcdBigInt(a, b) {
    let x = a < 0n ? -a : a;
    let y = b < 0n ? -b : b;
    while (y !== 0n) {
        const t = x % y;
        x = y;
        y = t;
    }
    return x === 0n ? 1n : x;
}

/**
 * Least common multiple for positive BigInt values.
 * @param {bigint} a
 * @param {bigint} b
 * @returns {bigint}
 */
function lcmBigInt(a, b) {
    if (a === 0n || b === 0n) return 1n;
    return (a / gcdBigInt(a, b)) * b;
}

/**
 * Raises a positive BigInt base to a non-negative integer exponent.
 * @param {bigint} base
 * @param {number} exp
 * @returns {bigint}
 */
function powBigInt(base, exp) {
    let result = 1n;
    for (let i = 0; i < exp; i++) {
        result *= base;
    }
    return result;
}

/**
 * Converts a circle-of-fifths index (C = 0, G = 1, F = -1, ...) into
 * standard letter + accidental spelling ("C", "F#", "Bb", "Cx", etc.).
 * @param {number} fifthIndex
 * @returns {string}
 */
function spellFromFifthIndex(fifthIndex) {
    // Anchor F = -1 => index 0 inside shifted fifth circle (F=-1, C=0, G=1, D=2, A=3, E=4, B=5).
    const shifted = fifthIndex + 1;
    const letterIdx = ((shifted % 7) + 7) % 7;
    const accidentalCycle = Math.floor(shifted / 7);
    const letter = FIFTH_LETTER_SEQUENCE[letterIdx];

    if (accidentalCycle === 0) return letter;
    if (accidentalCycle > 0) {
        return letter + "#".repeat(accidentalCycle);
    }
    return letter + "b".repeat(-accidentalCycle);
}

/**
 * Builds the comma/septimal suffix relative to the Pythagorean axis (b = 0, c = 0).
 * Moving +1 along major thirds (×5/4) lowers by one syntonic comma (81:80), labeled "-".
 * @param {number} thirdsB
 * @param {number} septimalC
 * @returns {string}
 */
function formatCommaMarker(thirdsB, septimalC) {
    let marker = "";
    const syntonicDelta = -thirdsB;
    if (syntonicDelta > 0) {
        marker += "+".repeat(syntonicDelta);
    } else if (syntonicDelta < 0) {
        marker += "-".repeat(-syntonicDelta);
    }
    if (septimalC > 0) {
        marker += "7-".repeat(septimalC);
    } else if (septimalC < 0) {
        marker += "7+".repeat(-septimalC);
    }
    return marker;
}

/**
 * Normalizes a positive rational num/den into the octave [1, 2) using powers of 2
 * and reduces it to lowest terms.
 * @param {bigint} rawNum
 * @param {bigint} rawDen
 * @returns {{ num: number, den: number, numBig: bigint, denBig: bigint }}
 */
function normalizeRationalToOctave(rawNum, rawDen) {
    if (rawNum <= 0n || rawDen <= 0n) {
        return { num: 1, den: 1, numBig: 1n, denBig: 1n };
    }
    let num = rawNum;
    let den = rawDen;

    while (num < den) {
        num *= 2n;
    }
    while (num >= 2n * den) {
        den *= 2n;
    }

    const g = gcdBigInt(num, den);
    num /= g;
    den /= g;

    return {
        num: Number(num),
        den: Number(den),
        numBig: num,
        denBig: den
    };
}

class JustLatticeMath {
    static MIN_FREQUENCY = 27.5;
    static MAX_FREQUENCY = 16744.04;
    static DEFAULT_BASE_FREQ = ROOT_BASE_FREQUENCIES.C;
    static ROOT_NAMES = DROPDOWN_ROOT_NAMES;

    /**
     * Returns the standard octave-4 reference frequency for a root note name.
     * Falls back to C4 (~261.63 Hz) if unrecognized.
     * @param {string} rootName
     * @returns {number}
     */
    static getRootFrequency(rootName) {
        if (typeof rootName !== "string") return JustLatticeMath.DEFAULT_BASE_FREQ;
        const normalized = JustLatticeMath.normalizeRootName(rootName);
        return ROOT_BASE_FREQUENCIES[normalized] || JustLatticeMath.DEFAULT_BASE_FREQ;
    }

    /**
     * Returns the 12-tone root name nearest to a frequency (A4 = 440 Hz), so a lattice
     * started from a hertz value is labelled from the right tonic.
     * @param {number} freqHz
     * @returns {string}
     */
    static rootNameFromFrequency(freqHz) {
        if (!Number.isFinite(freqHz) || freqHz <= 0) return "C";
        const names = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
        const semitonesFromA4 = Math.round(12 * Math.log2(freqHz / 440));
        return names[(((semitonesFromA4 + 9) % 12) + 12) % 12];
    }

    /**
     * Normalizes sharp/flat symbols, solfege names, and casing onto a supported root name.
     * @param {string} noteName
     * @returns {string}
     */
    static normalizeRootName(noteName) {
        if (typeof noteName !== "string") return "C";
        const trimmed = noteName.trim().replace(/♯/g, "#").replace(/♭/g, "b");
        if (!trimmed) return "C";

        const lower = trimmed.toLowerCase();
        const solfegeMatch = lower.match(/^([a-z]+?)([#b]*)$/);
        if (solfegeMatch && SOLFEGE_TO_NOTE_MAP[solfegeMatch[1]]) {
            const baseNote = SOLFEGE_TO_NOTE_MAP[solfegeMatch[1]];
            if (!solfegeMatch[2]) return baseNote;
            const combined = baseNote + solfegeMatch[2];
            if (combined in ROOT_NOTE_TO_FIFTH_OFFSET) {
                return combined;
            }
            return baseNote;
        }

        const canonical = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
        if (canonical in ROOT_NOTE_TO_FIFTH_OFFSET) {
            return canonical;
        }
        return "C";
    }

    /**
     * Computes complete Just Intonation metadata for lattice coordinates (a, b, c).
     * a: Fifths axis (×3/2), b: Major Thirds axis (×5/4), c: Septimal axis (×7/4).
     *
     * @param {number} a - Exponent for prime 3 (fifths)
     * @param {number} b - Exponent for prime 5 (major thirds)
     * @param {number} [c=0] - Exponent for prime 7 (septimal)
     * @param {object} [options={}]
     * @param {number} [options.baseFreq=261.625565] - Fundamental frequency at (0,0,0), octaveShift 0
     * @param {number} [options.octaveShift=0] - Octave transpose multiplier
     * @param {string} [options.rootName="C"] - Root letter used for note spelling
     * @returns {object}
     */
    static computeCell(a, b, c = 0, options = {}) {
        const fifthsA = Math.trunc(Number(a) || 0);
        const thirdsB = Math.trunc(Number(b) || 0);
        const septimalC = Math.trunc(Number(c) || 0);
        const rawBase = Number(options.baseFreq);
        const baseFreq =
            Number.isFinite(rawBase) && rawBase > 0 ? rawBase : JustLatticeMath.DEFAULT_BASE_FREQ;
        const octaveShift = Math.trunc(Number(options.octaveShift) || 0);
        const rootName = JustLatticeMath.normalizeRootName(options.rootName || "C");

        let rawNum = 1n;
        let rawDen = 1n;

        if (fifthsA >= 0) rawNum *= powBigInt(3n, fifthsA);
        else rawDen *= powBigInt(3n, -fifthsA);

        if (thirdsB >= 0) rawNum *= powBigInt(5n, thirdsB);
        else rawDen *= powBigInt(5n, -thirdsB);

        if (septimalC >= 0) rawNum *= powBigInt(7n, septimalC);
        else rawDen *= powBigInt(7n, -septimalC);

        const reduced = normalizeRationalToOctave(rawNum, rawDen);
        const ratio = reduced.num / reduced.den;
        const ratioText = `${reduced.num}/${reduced.den}`;
        const cents = 1200 * Math.log2(ratio);
        const nearestSemitone = Math.round(cents / 100);
        const edoDeviationCents = cents - nearestSemitone * 100;

        const rootFifth = ROOT_NOTE_TO_FIFTH_OFFSET[rootName] || 0;
        const fifthIndex = rootFifth + fifthsA + 4 * thirdsB - 2 * septimalC;
        const noteName = spellFromFifthIndex(fifthIndex);
        const commaMarker = formatCommaMarker(thirdsB, septimalC);
        const noteLabel = `${noteName}${commaMarker}`;

        const rawFreq = baseFreq * Math.pow(2, octaveShift) * ratio;
        const freqHz = Math.max(
            JustLatticeMath.MIN_FREQUENCY,
            Math.min(JustLatticeMath.MAX_FREQUENCY, rawFreq)
        );

        return {
            key: `${fifthsA || 0},${thirdsB || 0},${septimalC || 0}`,
            a: fifthsA || 0,
            b: thirdsB || 0,
            c: septimalC || 0,
            num: reduced.num,
            den: reduced.den,
            ratio,
            ratioText,
            cents,
            edoDeviationCents,
            syntonicCommaOffset: thirdsB === 0 ? 0 : -thirdsB,
            noteName,
            commaMarker,
            noteLabel,
            intervalName: getKnownIntervalName(ratioText) || ratioText,
            freqHz,
            octaveShift,
            isRoot: fifthsA === 0 && thirdsB === 0 && septimalC === 0
        };
    }

    /**
     * Generates a 2D array of lattice rows (top row = highest b / +5/4, bottom = lowest b / -5/4;
     * left-to-right columns = increasing fifths ×3/2).
     *
     * @param {object} [options={}]
     * @param {number} [options.cols=7]
     * @param {number} [options.rows=5]
     * @param {number} [options.centerA=0]
     * @param {number} [options.centerB=0]
     * @param {number} [options.septimalC=0]
     * @param {number} [options.baseFreq]
     * @param {number} [options.octaveShift=0]
     * @param {string} [options.rootName="C"]
     * @returns {Array<Array<object>>}
     */
    static generateGrid(options = {}) {
        const cols = Math.max(1, Math.trunc(Number(options.cols) || 7));
        const rows = Math.max(1, Math.trunc(Number(options.rows) || 5));
        const centerA = Math.trunc(Number(options.centerA) || 0);
        const centerB = Math.trunc(Number(options.centerB) || 0);
        const septimalC = Math.trunc(Number(options.septimalC) || 0);

        const halfCols = Math.floor(cols / 2);
        const halfRows = Math.floor(rows / 2);
        const grid = [];

        for (let r = 0; r < rows; r++) {
            const b = centerB + halfRows - r;
            const row = [];
            for (let c = 0; c < cols; c++) {
                const a = centerA - halfCols + c;
                row.push(
                    JustLatticeMath.computeCell(a, b, septimalC, {
                        baseFreq: options.baseFreq,
                        octaveShift: options.octaveShift,
                        rootName: options.rootName
                    })
                );
            }
            grid.push(row);
        }

        return grid;
    }

    /**
     * Simplifies a list of active lattice notes (optionally across octaves) into their
     * smallest integer harmonic proportion string, e.g. "4 : 5 : 6" or "10 : 12 : 15".
     *
     * @param {Array<{num: number, den: number, octaveShift?: number}>} cells
     * @returns {{ parts: number[], formatted: string } | null}
     */
    static simplifyChordRatio(cells) {
        if (!Array.isArray(cells) || cells.length === 0) return null;

        const normalized = cells
            .filter(
                cell =>
                    cell && Number.isFinite(cell.num) && Number.isFinite(cell.den) && cell.den > 0
            )
            .map(cell => {
                const oct = Math.trunc(Number(cell.octaveShift) || 0);
                let num = BigInt(Math.round(cell.num));
                let den = BigInt(Math.round(cell.den));
                if (oct > 0) num *= powBigInt(2n, oct);
                else if (oct < 0) den *= powBigInt(2n, -oct);
                const g = gcdBigInt(num, den);
                return { num: num / g, den: den / g, value: Number(num) / Number(den) };
            });

        if (normalized.length === 0) return null;

        // Deduplicate unison ratios and order ascending by pitch
        const seen = new Set();
        const unique = normalized
            .sort((x, y) => x.value - y.value)
            .filter(item => {
                const key = `${item.num}/${item.den}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

        let commonDen = 1n;
        for (const item of unique) {
            commonDen = lcmBigInt(commonDen, item.den);
        }

        const numerators = unique.map(item => (item.num * commonDen) / item.den);
        let allGcd = numerators[0];
        for (let i = 1; i < numerators.length; i++) {
            allGcd = gcdBigInt(allGcd, numerators[i]);
        }

        const parts = numerators.map(n => Number(n / allGcd));
        return {
            parts,
            formatted: parts.join(" : ")
        };
    }

    /**
     * Returns preset cell descriptors for pedagogical JI harmonic overlays.
     * @param {string} presetId
     * @param {string} [rootName="C"] - Root note used for root-aware spelling descriptions.
     * @returns {{ label: string, ratioText: string, description: string, coords: Array<[number, number, number]>, recommendedC?: number } | null}
     */
    static getHarmonyPreset(presetId, rootName = "C") {
        const normalizedRoot = JustLatticeMath.normalizeRootName(rootName);
        const wolfHighSecond = JustLatticeMath.computeCell(2, 0, 0, { rootName: normalizedRoot });
        const wolfSixth = JustLatticeMath.computeCell(-1, 1, 0, { rootName: normalizedRoot });
        const pureSecond = JustLatticeMath.computeCell(-2, 1, 0, { rootName: normalizedRoot });
        const rootContext = normalizedRoot === "C" ? `C ${_("major")}` : normalizedRoot;

        const presets = {
            "major-triad": {
                label: _("Major Triad (4:5:6)"),
                ratioText: "4 : 5 : 6",
                description: _(
                    "Pure root, major third (5/4), and perfect fifth (3/2) with zero beating."
                ),
                recommendedC: 0,
                coords: [
                    [0, 0, 0],
                    [0, 1, 0],
                    [1, 0, 0]
                ]
            },
            "minor-triad": {
                label: _("Minor Triad (10:12:15)"),
                ratioText: "10 : 12 : 15",
                description: _(
                    "Pure minor third (6/5) and perfect fifth (3/2) aligned cleanly on the lattice."
                ),
                recommendedC: 0,
                coords: [
                    [0, 0, 0],
                    [1, -1, 0],
                    [1, 0, 0]
                ]
            },
            "harmonic-seventh": {
                label: _("Harmonic 7th (4:5:6:7)"),
                ratioText: "4 : 5 : 6 : 7",
                description: _(
                    "Includes the 7-limit septimal seventh (7/4, -31 cents vs equal temperament)."
                ),
                recommendedC: 1,
                coords: [
                    [0, 0, 0],
                    [0, 1, 0],
                    [1, 0, 0],
                    [0, 0, 1]
                ]
            },
            "wolf-vs-pure": {
                label: `${_("Wolf vs Pure Fifth")} (${wolfHighSecond.noteLabel}→${wolfSixth.noteLabel} vs ${pureSecond.noteLabel}→${wolfSixth.noteLabel})`,
                ratioText: "40:27 vs 3:2",
                description: _(
                    "In %1 just intonation, %2 (9/8) to %3 (5/3) forms a flat 40:27 wolf fifth; shift one syntonic comma (81:80) to %4 (10/9) for a pure 3:2 fifth."
                )
                    .replace("%1", rootContext)
                    .replace("%2", wolfHighSecond.noteLabel)
                    .replace("%3", wolfSixth.noteLabel)
                    .replace("%4", pureSecond.noteLabel),
                recommendedC: 0,
                coords: [
                    [2, 0, 0],
                    [-1, 1, 0],
                    [-2, 1, 0]
                ]
            }
        };

        return presets[presetId] || null;
    }
}

if (typeof window !== "undefined") {
    window.JustLatticeMath = JustLatticeMath;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = JustLatticeMath;
}
