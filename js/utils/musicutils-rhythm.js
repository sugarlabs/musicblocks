// Copyright (c) 2016-23 Walter Bender
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   NOTATIONDURATION, NOTATIONDOTCOUNT, NOTATIONTUPLETVALUE
 */

/*
   exported

   reducedFraction, calcNoteValueToDisplay, durationToNoteValue, plainUnwritableTuplets,
   convertFactor, getMeasurePosition, getMeterAnchor, saveMeterState, restoreMeterState,
   computeEuclideanRhythm, isEuclideanStep, euclideanToDurations, MusicUtilsRhythm
 */

// var, not const or let: a hoisted var in musicutils.js cannot redeclare a top-level const or let.

if (typeof module !== "undefined" && module.exports) {
    var MusicUtilsConstants =
        (typeof window !== "undefined" && window.MusicUtilsConstants) ||
        (typeof require !== "undefined" ? require("./musicutils-constants") : {});
    var { NSYMBOLS, POWER2 } = MusicUtilsConstants;
    var UtilsLogic =
        (typeof window !== "undefined" && window.UtilsLogic) ||
        (typeof require !== "undefined" ? require("./utils-logic") : {});
    var { toFraction } = UtilsLogic;
}

/**
 * Get the reduced fraction representation of a fraction.
 * @function
 * @param {number} a - The numerator.
 * @param {number} b - The denominator.
 * @returns {string} The reduced fraction as a string.
 */
var reducedFraction = (a, b) => {
    // Not GCD from utils-logic.js: that takes the absolute value of both arguments, but
    // callers rely on a negative b (or a) surviving into the displayed denominator here.
    // A NaN or non-finite operand never satisfies the Euclid stop condition
    // (NaN === 0 is false, and x % NaN stays NaN), so it recursed until the
    // stack overflowed. Fall back the way toFraction does for invalid input
    // ([0, 1]); 0/0 needs the same fallback, since its GCD is 0 and dividing
    // by it would otherwise render as "NaN".
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
        return "0<br>&mdash;<br>1<br><br>";
    }
    if (b === 0) {
        if (a === 0) {
            return "0<br>&mdash;<br>1<br><br>";
        }
        return "1<br>&mdash;<br>0<br><br>";
    }
    if (!Number.isInteger(a) || !Number.isInteger(b)) {
        if (a === 0) {
            return "0<br>&mdash;<br>1<br><br>";
        }
        // Euclid's algorithm requires integers; decimal inputs can hit floating-point
        // modulo drift and produce huge or overflowing denominators.
        [a, b] = toFraction(a / b);
    }
    const greatestCommonMultiple = (a, b) => {
        return b === 0 ? a : greatestCommonMultiple(b, a % b);
    };
    const gcm = greatestCommonMultiple(a, b);

    if (gcm === 0) {
        return "0<br>&mdash;<br>1<br><br>";
    }

    if ([1, 2, 4, 8, 16].includes(b / gcm)) {
        return a / gcm + "<br>&mdash;<br>" + b / gcm + "<br>" + NSYMBOLS[b / gcm];
    } else {
        return a / gcm + "<br>&mdash;<br>" + b / gcm + "<br><br>";
    }
};

/**
 * Calculate the note value to display based on numerator and denominator.
 * @function
 * @param {number} a - The numerator.
 * @param {number} b - The denominator.
 * @returns {string} The note value to display.
 */
var calcNoteValueToDisplay = (a, b) => {
    const noteValue = a / b;
    let noteValueToDisplay = null;

    if (noteValue in NSYMBOLS) {
        noteValueToDisplay =
            "1<br>&mdash;<br>" + noteValue.toString() + "<br>" + NSYMBOLS[noteValue];
    } else {
        noteValueToDisplay = reducedFraction(b, a);
    }

    // A dotted note lasts 1.5 times its undotted value and a double-dotted note
    // 1.75 times, so the undotted value is noteValue times that factor and has to
    // come out whole. parseInt only truncated it, so durations in between were
    // labelled dotted and the symbol then disagreed with the fraction beside it.
    if (parseInt(noteValue, 10) < noteValue) {
        // Callers pass the note value as a float, which reducedFraction cannot
        // reduce: its Euclid loop needs whole numbers. Go through toFraction.
        const [numerator, denominator] = toFraction(b / a);
        noteValueToDisplay = reducedFraction(numerator, denominator);

        for (const [factor, dots] of [
            [1.5, "."],
            [1.75, ".."]
        ]) {
            const undotted = Math.round(noteValue * factor);
            if (Math.abs(noteValue * factor - undotted) > 1e-9 || !(undotted in NSYMBOLS)) {
                continue;
            }

            noteValueToDisplay =
                numerator + "<br>&mdash;<br>" + denominator + "<br>" + NSYMBOLS[undotted] + dots;
            break;
        }
    }

    return noteValueToDisplay;
};

/**
 * Convert a duration value to its note value representation.
 * @function
 * @param {number} duration - The duration value.
 * @returns {Array} An array containing the note value, number of dots, and tuplet factor.
 */
var durationToNoteValue = duration => {
    // returns [note value, no. of dots, tuplet factor]
    if (typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0) {
        return [4, 0, null];
    }

    // Floating-point noise should not turn a triplet into a fractional tuplet.
    const nearestHalf = Math.round(duration * 2) / 2;
    if (Math.abs(duration - nearestHalf) < 1e-6) {
        duration = nearestHalf;
    }

    let currentDotFactor;
    let d;
    // Try to find a match or a dotted match.
    for (let dotCount = 0; dotCount < 3; dotCount++) {
        currentDotFactor = 2 - 1 / Math.pow(2, dotCount);
        d = duration * currentDotFactor;
        if (POWER2.includes(d)) {
            return [d, dotCount, null];
        }
    }

    // First, round down.
    let roundDown = duration;
    for (let i = 1; i < POWER2.length; i++) {
        // Rounding down
        if (roundDown < POWER2[i]) {
            roundDown = POWER2[i - 1];
            break;
        }
    }

    if (!POWER2.includes(roundDown)) {
        roundDown = 128;
    }

    // Convert duration into parts based on POW2 factors
    // e.g., 1 / 6 ==> [3, 2], 1 / 12 ==> [3, 4]
    let j = 1;
    while (Math.floor(duration / j) * j === duration) {
        j = j * 2;
        if (j > duration / 2) {
            break;
        }
    }

    j = j / 2;

    return [1, 0, [duration / j, j], roundDown];
};

/**
 * Replace the tuplets an exporter cannot write with the nearest plain note. durationToNoteValue()
 * keeps any duration that is not a power of two as a tuplet, which mxml.js uses to give the note
 * its true length, but a tuplet needs a whole count above 1, and the part of a note left over at
 * a bar line can have a count far past anything playable, such as 625.
 * @function
 * @param {Array} staging - The notation staging of a turtle.
 * @param {number} maxCount - The most notes the exporter can write in a tuplet.
 * @returns {Array} The staging with those notes written as plain notes.
 */
var plainUnwritableTuplets = (staging, maxCount) =>
    staging.map(row => {
        const tuplet = Array.isArray(row) ? row[NOTATIONTUPLETVALUE] : null;
        if (
            !Array.isArray(tuplet) ||
            (Number.isInteger(tuplet[0]) && tuplet[0] > 1 && tuplet[0] <= maxCount)
        ) {
            return row;
        }

        const duration = tuplet[0] * tuplet[1];
        const plainNote = row.slice();
        let closest = Infinity;
        plainNote[NOTATIONTUPLETVALUE] = null;
        // 0.5 is a breve, two whole notes, which a note longer than a whole note can be.
        for (const noteValue of [0.5, ...POWER2]) {
            for (let dotCount = 0; dotCount < 3; dotCount++) {
                const dotFactor = 2 - 1 / Math.pow(2, dotCount);
                const distance = Math.abs(Math.log(noteValue / dotFactor / duration));
                if (distance < closest) {
                    closest = distance;
                    plainNote[NOTATIONDURATION] = noteValue;
                    plainNote[NOTATIONDOTCOUNT] = dotCount;
                }
            }
        }

        return plainNote;
    });

/**
 * Convert a duration factor to a string representation.
 * @function
 * @param {number} factor - The duration factor to convert.
 * @returns {string|null} The string representation of the duration factor.
 */
var convertFactor = factor => {
    switch (factor) {
        case 0.0625: // 1/16
            return "16";
        case 0.125: // 1/8
            return "8";
        case 0.09375: // 3/32
            return "16.";
        case 0.1875: // 3/16
            return "8.";
        case 0.21875: // 7/32
            return "8..";
        case 0.25: // 1/4
            return "4";
        case 0.3125: // 5/16
            return "4 16";
        case 0.375: // 3/8
            return "4.";
        case 0.4375: // 7/16
            return "4..";
        case 0.5: // 1/2
            return "2";
        case 0.5625: // 9/16
            return "2 16";
        case 0.625: // 5/8
            return "2 8";
        case 0.6875: // 11/16
            return "2 8 16";
        case 0.75: // 3/4
            return "2.";
        case 0.8125: // 13/16
            return "2 4 16";
        case 0.875: // 7/8
            return "2..";
        case 0.9375: // 15/16
            return "2 4 8 16";
        case 1: // 1/1
            return "1";
        default:
            return null;
    }
};

/**
 * Where a moment in a turtle's music falls in the meter.
 *
 * The position is counted from the latest meter change (singer.meterAnchor),
 * or from the end of the pickup if the meter has not changed since.
 * @function
 * @param {Object} singer - A turtle's singer.
 * @param {number} wholeNotes - The moment, in whole notes from the start.
 * @returns {{beat: number, measure: number, timeLeftInMeasure: number, beats: number}} beat
 *   and measure count from 1 (both 0 during the pickup); timeLeftInMeasure is in whole notes;
 *   beats is how many beats have been played since the pickup, across meter changes, each
 *   meter counting in its own beat value (0 during the pickup).
 */
var getMeasurePosition = (singer, wholeNotes) => {
    if (wholeNotes < singer.pickup) {
        return { beat: 0, measure: 0, timeLeftInMeasure: singer.pickup - wholeNotes, beats: 0 };
    }

    const anchor =
        singer.meterAnchor && singer.meterAnchor.wholeNotes > singer.pickup
            ? singer.meterAnchor
            : { wholeNotes: singer.pickup, measures: 0, beats: 0 };
    let beats = (wholeNotes - anchor.wholeNotes) * singer.noteValuePerBeat;
    // Keep float error in note durations from being read as a sliver of a beat.
    if (Math.abs(beats - Math.round(beats)) < 1e-9) {
        beats = Math.round(beats);
    }
    const beatInMeasure = beats % singer.beatsPerMeasure;
    return {
        beat: 1 + beatInMeasure,
        measure: anchor.measures + 1 + Math.floor(beats / singer.beatsPerMeasure),
        timeLeftInMeasure: (singer.beatsPerMeasure - beatInMeasure) / singer.noteValuePerBeat,
        beats: (anchor.beats ?? 0) + beats
    };
};

/**
 * The anchor a meter change starts counting from: the moment of the change, the
 * measures before it and the beats played before it. A meter change starts a new
 * measure, so a measure it cuts short still counts.
 * @function
 * @param {Object} singer - A turtle's singer, still in the old meter.
 * @returns {{wholeNotes: number, measures: number, beats: number}|null} null before the
 *   pickup ends.
 */
var getMeterAnchor = singer => {
    const wholeNotes = singer.notesPlayed[0] / singer.notesPlayed[1];
    if (wholeNotes <= singer.pickup) {
        return null;
    }

    const { beat, measure, beats } = getMeasurePosition(singer, wholeNotes);
    return { wholeNotes, measures: beat > 1 ? measure : measure - 1, beats };
};

/**
 * A copy of the meter state a stack run can change (meter, pickup, meter anchor
 * and default strong beats), for runs that only count or measure the stack.
 * @function
 * @param {Object} singer - A turtle's singer.
 * @returns {Object} the state, for restoreMeterState.
 */
var saveMeterState = singer => ({
    beatsPerMeasure: singer.beatsPerMeasure,
    noteValuePerBeat: singer.noteValuePerBeat,
    pickup: singer.pickup,
    meterAnchor: singer.meterAnchor,
    beatList: singer.beatList.slice(),
    defaultStrongBeats: singer.defaultStrongBeats
});

/**
 * Puts back the meter state saved by saveMeterState.
 * @function
 * @param {Object} singer - A turtle's singer.
 * @param {Object} state - The state saveMeterState returned.
 * @returns {void}
 */
var restoreMeterState = (singer, state) => {
    Object.assign(singer, state, { beatList: state.beatList.slice() });
};

/**
 * Compute Bjorklund's algorithm for Euclidean rhythm distribution.
 * Distributes k active pulses across n steps as evenly as possible.
 *
 * @function
 * @param {number|string} pulses - Number of active pulses (k).
 * @param {number|string} steps - Total number of subdivisions/steps in cycle (n).
 * @param {number|string} [rotation=0] - Offset / cyclic rotation (positive shifts onsets forward).
 * @returns {Array<number>} An array of 1s (pulses) and 0s (rests) of length n.
 */
var computeEuclideanRhythm = (pulses, steps, rotation = 0) => {
    const k = Math.floor(Number(pulses));
    const n = Math.floor(Number(steps));
    const r = Math.floor(Number(rotation)) || 0;

    if (!Number.isFinite(n) || n <= 0) {
        return [];
    }
    if (!Number.isFinite(k) || k <= 0) {
        return new Array(n).fill(0);
    }
    if (k >= n) {
        return new Array(n).fill(1);
    }

    let front = Array.from({ length: k }, () => [1]);
    let back = Array.from({ length: n - k }, () => [0]);

    while (back.length > 1) {
        const minLen = Math.min(front.length, back.length);
        const remainderFront = front.slice(minLen);
        const remainderBack = back.slice(minLen);
        const combined = [];
        for (let i = 0; i < minLen; i++) {
            combined.push(front[i].concat(back[i]));
        }
        front = combined;
        back = remainderFront.length > 0 ? remainderFront : remainderBack;
    }

    let pattern = front.concat(back).flat();

    if (r !== 0 && pattern.length > 0) {
        const rot = ((r % n) + n) % n;
        if (rot > 0) {
            pattern = pattern.slice(n - rot).concat(pattern.slice(0, n - rot));
        }
    }

    return pattern;
};

/**
 * Determine if a specific step is an active onset in a Euclidean rhythm.
 *
 * @function
 * @param {number|string} pulses - Number of active pulses (k).
 * @param {number|string} steps - Total steps in cycle (n).
 * @param {number|string} currentStep - Current step index (0-based, wraps with modulo).
 * @param {number|string} [rotation=0] - Offset / cyclic rotation.
 * @returns {number} 1 if active onset, 0 if rest.
 */
var isEuclideanStep = (pulses, steps, currentStep, rotation = 0) => {
    const pattern = computeEuclideanRhythm(pulses, steps, rotation);
    if (pattern.length === 0) {
        return 0;
    }

    const s =
        currentStep === null || currentStep === undefined || !Number.isFinite(Number(currentStep))
            ? 0
            : Math.floor(Number(currentStep));

    const idx = ((s % pattern.length) + pattern.length) % pattern.length;
    return pattern[idx];
};

/**
 * Convert a Euclidean rhythm into inter-onset duration fractions.
 *
 * @function
 * @param {number|string} pulses - Number of active pulses (k).
 * @param {number|string} steps - Total steps in cycle (n).
 * @param {number|string} [totalDuration=1] - Total duration of the metric cycle.
 * @param {number|string} [rotation=0] - Offset / cyclic rotation.
 * @returns {Array<number>} An array of duration fractions.
 */
var euclideanToDurations = (pulses, steps, totalDuration = 1, rotation = 0) => {
    let dur = Number(totalDuration);
    if (!Number.isFinite(dur) || dur <= 0) {
        dur = 1;
    }

    const pattern = computeEuclideanRhythm(pulses, steps, rotation);
    if (pattern.length === 0) {
        return [];
    }

    const indices = [];
    for (let i = 0; i < pattern.length; i++) {
        if (pattern[i] === 1) {
            indices.push(i);
        }
    }

    if (indices.length === 0) {
        return [dur];
    }

    const n = pattern.length;
    const stepDuration = dur / n;
    const durations = [];

    for (let i = 0; i < indices.length; i++) {
        const currentIdx = indices[i];
        const nextIdx = i + 1 < indices.length ? indices[i + 1] : indices[0] + n;
        const intervalSteps = nextIdx - currentIdx;
        durations.push(intervalSteps * stepDuration);
    }

    return durations;
};

var MusicUtilsRhythm = {
    reducedFraction,
    calcNoteValueToDisplay,
    durationToNoteValue,
    plainUnwritableTuplets,
    convertFactor,
    getMeasurePosition,
    getMeterAnchor,
    saveMeterState,
    restoreMeterState,
    computeEuclideanRhythm,
    isEuclideanStep,
    euclideanToDurations
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicUtilsRhythm;
}

if (typeof window !== "undefined") {
    window.MusicUtilsRhythm = MusicUtilsRhythm;
}
