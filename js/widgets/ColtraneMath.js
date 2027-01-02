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

/* exported ColtraneMath */

/**
 * @file ColtraneMath.js
 * @description Pure helpers for the Coltrane circle widget: place the twelve
 * pitch classes on a circle in one of three layouts, find the pitch class of a
 * sounding frequency, and recognise the sets that divide the octave equally
 * (tritone, augmented triad, diminished seventh, whole-tone and chromatic
 * scales), which are the shapes the circle makes visible.
 *
 * The "coltrane" layout follows the tone circle John Coltrane drew: the circle
 * of fifths with every other note moved to an inner ring, so each ring holds
 * one whole-tone scale and a step between the rings is a fourth or a fifth.
 */
const ColtraneMath = {
    /** Pitch classes in an octave. */
    PITCH_CLASSES: 12,

    /** Frequency of A4, the reference of the equal-tempered pitch classes. */
    A4: 440,

    /** The pitch class of A. */
    A_PITCH_CLASS: 9,

    /**
     * Names of the pitch classes, spelled as they most often are in jazz
     * (the Giant Steps keys are B, G and E♭).
     * @type {string[]}
     */
    NAMES: ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"],

    /** The layouts, in the order the layout button cycles through them. */
    LAYOUTS: ["coltrane", "fifths", "chromatic"],

    /**
     * Pitch classes clockwise from the top, for each layout.
     * @type {Object<string, number[]>}
     */
    ORDERS: {
        chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        fifths: [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5],
        coltrane: [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]
    },

    /**
     * Equal divisions of the octave, by the number of pitch classes in them.
     * @type {Object<number, {name: string, step: number}>}
     */
    SYMMETRIC_SETS: {
        2: { name: "tritone", step: 6 },
        3: { name: "augmented triad", step: 4 },
        4: { name: "diminished seventh", step: 3 },
        6: { name: "whole-tone scale", step: 2 },
        12: { name: "chromatic scale", step: 1 }
    },

    /**
     * Interval classes (the shorter way round the circle), by semitones 0 to 6.
     * @type {string[]}
     */
    INTERVAL_CLASSES: [
        "unison",
        "minor second",
        "major second",
        "minor third",
        "major third",
        "perfect fourth",
        "tritone"
    ],

    /**
     * Normalises a number to a pitch class from 0 to 11.
     * @param {number} n
     * @returns {number}
     */
    mod12(n) {
        return (
            ((Math.round(n) % ColtraneMath.PITCH_CLASSES) + ColtraneMath.PITCH_CLASSES) %
            ColtraneMath.PITCH_CLASSES
        );
    },

    /**
     * The nearest equal-tempered pitch class to a frequency, and how far the
     * frequency is from it. Notes outside 12-EDO (19-EDO, just intonation, a
     * note in hertz) land on their nearest pitch class with the difference in
     * cents, so the circle reads the same in every temperament.
     * @param {number} hertz
     * @returns {{pitchClass: number, cents: number}|null} null for a frequency
     *     that is not a positive finite number.
     */
    frequencyToPitchClass(hertz) {
        if (typeof hertz !== "number" || !Number.isFinite(hertz) || hertz <= 0) {
            return null;
        }
        const semitonesFromA4 = 12 * Math.log2(hertz / ColtraneMath.A4);
        const nearest = Math.round(semitonesFromA4);
        let cents = Math.round((semitonesFromA4 - nearest) * 100);
        // -0 reads as "-0¢" in a label.
        if (cents === 0) cents = 0;
        return {
            pitchClass: ColtraneMath.mod12(nearest + ColtraneMath.A_PITCH_CLASS),
            cents
        };
    },

    /**
     * Where a pitch class sits in a layout.
     * @param {number} pitchClass - 0 (C) to 11 (B).
     * @param {string} layout - "coltrane", "fifths" or "chromatic".
     * @returns {{index: number, angle: number, ring: string}} index clockwise
     *     from the top (0 to 11), its angle in radians clockwise from the top,
     *     and its ring: "outer", or "inner" for the whole-tone scale on C in the
     *     Coltrane layout.
     */
    position(pitchClass, layout) {
        const order = ColtraneMath.ORDERS[layout] || ColtraneMath.ORDERS.chromatic;
        const pc = ColtraneMath.mod12(pitchClass);
        const index = order.indexOf(pc);
        const ring = layout === "coltrane" && pc % 2 === 0 ? "inner" : "outer";
        return {
            index,
            angle: (index * 2 * Math.PI) / ColtraneMath.PITCH_CLASSES,
            ring
        };
    },

    /**
     * The layout after the given one, in the order of LAYOUTS.
     * @param {string} layout
     * @returns {string}
     */
    nextLayout(layout) {
        const i = ColtraneMath.LAYOUTS.indexOf(layout);
        return ColtraneMath.LAYOUTS[(i + 1) % ColtraneMath.LAYOUTS.length];
    },

    /**
     * The distinct pitch classes of a list, in ascending order.
     * @param {number[]} pitchClasses
     * @returns {number[]}
     */
    distinct(pitchClasses) {
        return [...new Set(pitchClasses.map(ColtraneMath.mod12))].sort((a, b) => a - b);
    },

    /**
     * Recognises a set that divides the octave into equal steps: a tritone, an
     * augmented triad, a diminished seventh, a whole-tone or a chromatic scale.
     * These are the regular polygons on the chromatic circle.
     * @param {number[]} pitchClasses - Pitch classes, in any order, repeats allowed.
     * @returns {{name: string, step: number, size: number}|null} null when the
     *     notes are not such a set.
     */
    symmetricSet(pitchClasses) {
        const set = ColtraneMath.distinct(pitchClasses);
        const known = ColtraneMath.SYMMETRIC_SETS[set.length];
        if (!known) {
            return null;
        }
        const even = set.every(
            (pc, i) => ColtraneMath.mod12(set[(i + 1) % set.length] - pc) === known.step
        );
        return even ? { name: known.name, step: known.step, size: set.length } : null;
    },

    /**
     * The interval class between two pitch classes, and which way round the
     * chromatic circle is shorter.
     * @param {number} from
     * @param {number} to
     * @returns {{semitones: number, name: string, direction: string}} semitones
     *     0 to 6, its name, and "up", "down", or "" for a unison or a tritone,
     *     which are the same distance both ways.
     */
    intervalClass(from, to) {
        const up = ColtraneMath.mod12(to - from);
        const semitones = Math.min(up, ColtraneMath.PITCH_CLASSES - up);
        let direction = "";
        if (semitones !== 0 && semitones !== 6) {
            direction = up === semitones ? "up" : "down";
        }
        return { semitones, name: ColtraneMath.INTERVAL_CLASSES[semitones], direction };
    }
};

if (typeof window !== "undefined") {
    window.ColtraneMath = ColtraneMath;
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return ColtraneMath;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ColtraneMath;
}
