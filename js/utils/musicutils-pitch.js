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

   _, INVALIDPITCH
 */

/*
   exported

   stripMicrotonalPrefix, normalizeNoteAccidentals, noteToObj,
   frequencyToPitch, numberToPitchSharp, getNumber, _parse_pitch_string,
   _calculate_pitch_number, parseNoteString, noteToPitchOctave, getNumNote,
   calcOctave, calcOctaveInterval, ratioTableOctaveShift, MusicUtilsPitch
 */

// var, not const or let: a hoisted var in musicutils.js cannot redeclare a top-level const or let.

if (typeof module !== "undefined" && module.exports) {
    var MusicUtilsConstants =
        (typeof window !== "undefined" && window.MusicUtilsConstants) ||
        (typeof require !== "undefined" ? require("./musicutils-constants") : {});
    var {
        A0,
        C10,
        PITCHES,
        PITCHES2,
        NOTESTEP,
        DOUBLEFLAT,
        DOUBLESHARP,
        FLAT,
        SHARP,
        ACCIDENTAL_SEMITONE_MAP,
        EQUIVALENTSHARPS,
        EQUIVALENTFLATS,
        EQUIVALENTNATURALS,
        NOTESSHARP,
        NOTESFLAT,
        NOTESTABLE,
        SOLFEGENAMES1
    } = MusicUtilsConstants;
    var MusicUtilsI18n =
        (typeof window !== "undefined" && window.MusicUtilsI18n) ||
        (typeof require !== "undefined" ? require("./musicutils-i18n") : {});
    var { FIXEDSOLFEGE1 } = MusicUtilsI18n;
    var MusicUtilsTemperament =
        (typeof window !== "undefined" && window.MusicUtilsTemperament) ||
        (typeof require !== "undefined" ? require("./musicutils-temperament") : {});
    var {
        getCurrentEDO,
        normalizeEDO,
        getTemperament,
        generateNoteNames,
        isTrueEDO,
        TEMPERAMENT,
        getEffectiveOctaveRatio
    } = MusicUtilsTemperament;
    var UtilsLogic =
        (typeof window !== "undefined" && window.UtilsLogic) ||
        (typeof require !== "undefined" ? require("./utils-logic") : {});
    var { clampNumber } = UtilsLogic;
}

/**
 * Strip at most two leading microtonal ^ / v prefixes (the temperament
 * widget uses them for cents display, e.g. "^C" or "vvD♭"). Limiting to
 * two keeps any accidental real articulation prefix from being removed.
 * @param {string} note
 * @returns {string}
 */
var stripMicrotonalPrefix = s => (typeof s === "string" ? s.replace(/^[v^]{1,2}/, "") : "");

function normalizeNoteAccidentals(note) {
    if (typeof note !== "string") {
        return "";
    }
    const map = { "♭": "b", "♯": "#", "𝄫": "bb", "𝄪": "x" };
    // Strip at most two leading ^ / v so "^C"/"vvD♭" resolve but "^^^C" keeps a "^"
    return stripMicrotonalPrefix(note).replace(/[♭♯𝄫𝄪]/gu, m => map[m]);
}

/**
 * Convert a note string to an object containing the note and octave.
 * @function
 * @param {string} note - The note string.
 * @returns {Array} An array containing the note and octave.
 */
var noteToObj = note => {
    if (typeof note !== "string" || note.length === 0) {
        return [note, 4];
    }
    const match = note.match(/^(.*?)(-?\d+)$/);
    if (match) {
        return [match[1], parseInt(match[2], 10)];
    }
    return [note, 4];
};

/**
 * How many octaves above its row of a ratio table a label is written. A table row is an
 * octave from C upwards, but a pitch spelled below C, such as C♭, belongs to the next C's
 * octave when the table lists it at the top: the C♭ of 1/4-comma meantone (1124 cents)
 * is just below C5 in row 4, so it is C♭5, as C♭5 is B4 in 12 EDO and in the synth.
 * Likewise a B♯ listed at the bottom of a row would belong to the row below.
 * @function
 * @param {string} label - A note label of the table, e.g. "C♭".
 * @param {number} ratio - Its ratio above the row's C, from 1 up to the octave.
 * @returns {number} 1, -1 or 0.
 */
var ratioTableOctaveShift = (label, ratio) => {
    if (typeof label !== "string" || label.length < 2) {
        return 0;
    }
    let accidentals = 0;
    for (const symbol of label.slice(1)) {
        accidentals += { "♭": -1, "b": -1, "𝄫": -2, "♯": 1, "#": 1, "𝄪": 2, "x": 2 }[symbol] || 0;
    }
    if (label[0] === "C" && accidentals < 0 && ratio > Math.SQRT2) {
        return 1;
    }
    if (label[0] === "B" && accidentals > 0 && ratio < Math.SQRT2) {
        return -1;
    }
    return 0;
};

/**
 * Convert a frequency to pitch, returning the note, octave, and cents.
 * @function
 * @param {number} hz - The frequency in hertz.
 * @param {string} [temperament="equal"] - The temperament to use.
 * @returns {Array} An array containing the note, octave, and cents.
 */
var frequencyToPitch = (hz, temperament) => {
    if (typeof hz !== "number" || !Number.isFinite(hz) || hz < A0) {
        return ["A", 0, 0];
    }

    const currentEDO = normalizeEDO(getCurrentEDO(temperament));
    const t = getTemperament(temperament);
    const powerBase = getEffectiveOctaveRatio(t || temperament);
    const logBase = Math.log(powerBase);
    const names = currentEDO === 12 ? PITCHES : generateNoteNames(currentEDO);
    let aIndex = names.indexOf("A");

    if (aIndex === -1) {
        aIndex = Math.round((9 / 12) * currentEDO);
    }

    const usesRatioTable = t && !t.isEDO && t.noteLabels && t.ratios;
    let upperBound =
        powerBase === 2 && (currentEDO === 12 || usesRatioTable)
            ? C10
            : A0 * Math.pow(powerBase, 10 - aIndex / currentEDO);
    if (powerBase !== 2 && usesRatioTable) {
        const aRatio = t.ratios[t.noteLabels.indexOf("A")];
        const cRatio = t.ratios[t.noteLabels.indexOf("C")];
        const tableBound = (A0 / aRatio) * cRatio * Math.pow(powerBase, 10);
        if (Number.isFinite(tableBound) && tableBound > 0) {
            // If a note in octave 9 exceeds C10, the octaves overlap. Allow the
            // full table through octave 10 so C10 does not hide lower octaves.
            let highestRatio = cRatio;
            for (let i = 0; i < t.noteLabels.length; i++) {
                const ratio = t.ratios[i];
                if (Number.isFinite(ratio) && ratio > highestRatio) highestRatio = ratio;
            }
            upperBound =
                highestRatio > cRatio * powerBase
                    ? (A0 / aRatio) * highestRatio * Math.pow(powerBase, 10)
                    : tableBound;
        }
    }
    if (hz > upperBound) {
        return ["C", 10, 0];
    }
    if (usesRatioTable) {
        const aIdx = t.noteLabels.indexOf("A");
        if (aIdx >= 0 && Number.isFinite(t.ratios[aIdx]) && t.ratios[aIdx] > 0) {
            const baseRefFreq = A0 / t.ratios[aIdx];

            let bestNote;
            let bestOctave;
            let bestCents = Infinity;

            if (Number.isFinite(baseRefFreq) && baseRefFreq > 0) {
                for (let i = 0; i < t.noteLabels.length; i++) {
                    const ratio = t.ratios[i];
                    if (!Number.isFinite(ratio) || ratio <= 0) continue;
                    const noteBase = baseRefFreq * ratio;
                    if (!Number.isFinite(noteBase) || noteBase <= 0) continue;
                    const estimate = Math.log(hz / noteBase) / logBase;
                    if (!Number.isFinite(estimate)) continue;
                    const nearest = Math.max(0, Math.round(estimate));
                    // Iterate over fixed offsets, even when the octave exceeds safe integer precision.
                    for (const offset of [-1, 0, 1]) {
                        const o = nearest + offset;
                        if (o < 0) continue;
                        const freq = noteBase * Math.pow(powerBase, o);
                        if (!Number.isFinite(freq) || freq <= 0) continue;
                        const centsDiff = 1200 * (Math.log(hz / freq) / logBase);
                        if (Math.abs(centsDiff) < Math.abs(bestCents)) {
                            bestCents = centsDiff;
                            bestNote = t.noteLabels[i];
                            bestOctave = o + ratioTableOctaveShift(t.noteLabels[i], ratio);
                        }
                    }
                }
            }

            if (Number.isFinite(bestCents)) {
                if (Math.abs(bestCents) < 0.5) {
                    bestCents = 0;
                }

                // Just intonation and Pythagorean label their sharps "C#". Spell them "C♯", as the
                // equal-temperament path does, so Lilypond export doesn't write "c#'".
                bestNote = bestNote
                    .replace(/^([A-G])#/, "$1" + SHARP)
                    .replace(/^([A-G])b/, "$1" + FLAT);

                return [bestNote, bestOctave, Math.round(bestCents * 10) / 10];
            }
        }
    }

    // 1200 cents = one octave (constant for all temperaments)
    const centsPerStep = 1200 / currentEDO;

    // Calculate the pitch and octave based on frequency, rounding to
    // the nearest cent.
    const steps = currentEDO * (Math.log(hz / A0) / logBase);
    const roundedSteps = Math.round(steps);
    let cents = (steps - roundedSteps) * centsPerStep;
    if (cents > centsPerStep / 2) {
        cents -= centsPerStep;
    } else if (cents <= -centsPerStep / 2) {
        cents += centsPerStep;
    }
    if (Math.abs(cents) < 0.5) {
        cents = 0;
    }

    const stepIndex = ((roundedSteps % currentEDO) + currentEDO) % currentEDO;

    if (currentEDO !== 12) {
        const tableIndex = (stepIndex + aIndex) % currentEDO;
        const pitchName = names[tableIndex];
        const octaveNumber = Math.floor((roundedSteps + aIndex) / currentEDO);
        return [pitchName, octaveNumber, cents];
    }

    const pitchName = PITCHES[(stepIndex + aIndex) % 12];
    const octaveNumber = Math.floor((roundedSteps + aIndex) / 12);

    return [pitchName, octaveNumber, cents];
};

/**
 * Convert a numeric representation to a pitch with sharps.
 * @function
 * @param {number} i - The numeric representation of the pitch.
 * @returns {Array} An array containing the pitch and octave.
 */
var numberToPitchSharp = (i, temperament) => {
    const currentEDO = getCurrentEDO(temperament);
    const temperamentData = getTemperament(temperament);
    if (
        temperamentData &&
        !isTrueEDO(temperament) &&
        temperamentData.noteLabels &&
        temperamentData.ratios
    ) {
        const noteLabels = temperamentData.noteLabels;
        const aIndex = noteLabels.indexOf("A");
        const stepsFromC = Math.round(i + (aIndex !== -1 ? aIndex : 0));
        const noteIndex =
            ((stepsFromC % noteLabels.length) + noteLabels.length) % noteLabels.length;
        return [noteLabels[noteIndex], Math.floor(stepsFromC / noteLabels.length)];
    }

    if (currentEDO === 12) {
        const aIndex = 9;
        const octave = Math.floor((i + aIndex) / 12);
        const nameIndex = Math.round((((i + aIndex) % 12) + 12) % 12) % 12;
        return [PITCHES2[nameIndex], octave];
    }
    const edoNames = generateNoteNames(currentEDO);
    let aIndex = edoNames.indexOf("A");
    if (aIndex === -1) {
        aIndex = Math.round((9 / 12) * currentEDO);
    }
    const octave = Math.floor((i + aIndex) / currentEDO);
    const nameIndex =
        Math.round((((i + aIndex) % currentEDO) + currentEDO) % currentEDO) % currentEDO;
    const noteName = edoNames[nameIndex];
    return [noteName, octave + (noteName === "C" + FLAT ? 1 : 0)];
};

/**
 * Convert a note and octave to a numeric representation.
 * @function
 * @param {string} notename - The note name (e.g., C, D, E, etc.).
 * @param {number} octave - The octave number.
 * @param {string} temperament - The temperament used for pitch calculation.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     temperament's EDO is used (legacy behavior).
 * @returns {number} The numeric representation of the note.
 * @example
 * getNumber("C", 4, "equal")     // 12-EDO: 37
 * getNumber("C", 4, "equal", 19) // 19-EDO: 57
 * getNumber("C", 4, "equal", 31) // 31-EDO: 93
 * getNumber("A", 4, "equal")     // 12-EDO: 69 (MIDI A4)
 */
var getNumber = (notename, octave, temperament, edo) => {
    // Converts a note, e.g., C, and octave to a number
    let currentEDO = edo;
    if (!currentEDO) {
        currentEDO = getCurrentEDO(temperament);
    }
    let num;
    if (octave < 0) {
        num = -currentEDO;
    } else if (octave > 10) {
        num = 9 * currentEDO;
    } else {
        num = currentEDO * (octave - 1);
    }

    notename = stripMicrotonalPrefix(String(notename));
    const letter = notename.substring(0, 1).toUpperCase();
    if (letter in NOTESTEP) {
        num += Math.round((NOTESTEP[letter] / 12) * currentEDO);
        if (notename.length > 1) {
            const delta = notename.substring(1);
            if (/^[#b♯♭𝄪𝄫x*♮]+$/u.test(delta)) {
                for (const char of delta) {
                    num += char === "*" ? 2 : ACCIDENTAL_SEMITONE_MAP[char] || 0;
                }
            }
        }
    }

    return num;
};

/**
 * Parses a pitch string into its note name and octave components.
 * Handles single and double accidentals (#, b, ♯, ♭, x, 𝄪, 𝄫).
 * @param {string} str - The pitch string (e.g. "C4", "A#10", "F𝄪5").
 * @returns {Array} An array containing [normalizedNoteName, octave].
 */
function _parse_pitch_string(str) {
    if (typeof str === "number" && str > 0) {
        return [str, 4];
    }
    if (typeof str !== "string") {
        return ["", 4];
    }

    const trimmed = str.trim();
    const match = trimmed.match(/^([A-Ga-g])([#b♭♯𝄪𝄫x]*)(-?\d+)?$/u);
    if (!match) {
        // Fallback: unrecognized format – normalize accidentals and default octave to 4
        return [trimmed.replace(/#/g, SHARP).replace(/b/g, FLAT), 4];
    }

    const baseLetter = match[1].toUpperCase();
    const accidentalStr = match[2];
    const octave = match[3] !== undefined ? parseInt(match[3], 10) : 4;

    let semitoneOffset = 0;
    for (const char of accidentalStr) {
        semitoneOffset += ACCIDENTAL_SEMITONE_MAP[char] || 0;
    }

    let accidental = "";
    if (semitoneOffset === 1) {
        accidental = SHARP;
    } else if (semitoneOffset === -1) {
        accidental = FLAT;
    } else if (semitoneOffset === 2) {
        accidental = DOUBLESHARP;
    } else if (semitoneOffset === -2) {
        accidental = DOUBLEFLAT;
    } else if (semitoneOffset !== 0) {
        accidental = (semitoneOffset > 0 ? SHARP : FLAT).repeat(Math.abs(semitoneOffset));
    }

    return [baseLetter + accidental, octave];
}

/**
 * Calculates a pitch number from a note name and octave.
 * @param {string} noteName - The name of the note (e.g. "C", "C#").
 * @param {number} octave - The octave number.
 * @param {number} applyOffset - The offset to apply.
 * @param {string} temperament - The temperament to use (default "equal").
 * @returns {number|string} The calculated pitch number or INVALIDPITCH if calculation fails.
 */
function _calculate_pitch_number(noteName, octave, applyOffset = 0, temperament) {
    if (typeof noteName !== "string") {
        return INVALIDPITCH;
    }
    const currentEDO = getCurrentEDO(temperament);

    let name = noteName
        .replaceAll("x", DOUBLESHARP)
        .replaceAll("*", DOUBLESHARP)
        .replaceAll("#", SHARP)
        .replaceAll("b", FLAT);

    // The pitch parser also accepts solfege names. Normalize repeated
    // accidentals and resolve those names before looking up western notes.
    // Without this, values such as sol##4 reach the western-note tables as
    // an unknown literal string and are reported as invalid pitches.
    if (name.endsWith(SHARP + SHARP)) {
        name = name.slice(0, -2) + DOUBLESHARP;
    } else if (name.endsWith(FLAT + FLAT)) {
        name = name.slice(0, -2) + DOUBLEFLAT;
    }
    const fixedSolfege = FIXEDSOLFEGE1[name.toLowerCase()];
    if (fixedSolfege !== undefined) {
        if (name.toLowerCase() === "do" + DOUBLEFLAT) {
            octave -= 1;
        } else if (name.toLowerCase() === "ti" + DOUBLESHARP) {
            octave += 1;
        }
        name = fixedSolfege;
    }

    // Non-equal temperaments: look up directly against the temperament's own noteLabels.
    // Do NOT use generateNoteNames() which produces EDO-specific names.
    const t = temperament ? getTemperament(temperament) : null;
    if (t && !isTrueEDO(temperament) && t.noteLabels && t.ratios) {
        const noteIdx = t.noteLabels.indexOf(name);
        if (noteIdx !== -1) {
            const aIdx = t.noteLabels.indexOf("A");
            const offset = aIdx !== -1 ? aIdx : 0;
            const result =
                (parseInt(octave, 10) + 1) * t.ratios.length + noteIdx - offset - applyOffset;
            return result;
        }
        return INVALIDPITCH;
    }

    // For non-12 EDO: normalize double accidentals to repeated single characters
    // to match the EDO name table (generateNoteNames uses SHARP/FLAT repeated).
    // Must happen before EQUIVALENT lookups so the EDO table match is tried first.
    if (currentEDO !== 12) {
        name = name.replaceAll(DOUBLESHARP, SHARP + SHARP).replaceAll(DOUBLEFLAT, FLAT + FLAT);
    }

    // For non-12 EDO: look up directly in the EDO-specific name table first.
    // Do NOT use EQUIVALENTNATURALS which maps to 12-EDO enharmonic equivalents.
    if (currentEDO !== 12) {
        const edoNames = generateNoteNames(currentEDO);
        let edoIndex = edoNames.indexOf(name);
        if (edoIndex === -1) {
            // Try EQUIVALENTSHARPS / EQUIVALENTFLATS for single-accidental aliases
            if (EQUIVALENTSHARPS[name]) {
                edoIndex = edoNames.indexOf(EQUIVALENTSHARPS[name]);
            } else if (EQUIVALENTFLATS[name]) {
                edoIndex = edoNames.indexOf(EQUIVALENTFLATS[name]);
            }
        }
        if (edoIndex !== -1) {
            const aIndex = edoNames.indexOf("A");
            const offset = aIndex !== -1 ? aIndex : Math.round((9 / 12) * currentEDO);
            return (parseInt(octave, 10) + 1) * currentEDO + edoIndex - offset - applyOffset;
        }
        // Name not found in EDO table — return INVALIDPITCH rather than
        // falling back to 12-EDO arrays which would give wrong results.
        console.debug(
            "WARNING: _calculate_pitch_number: [" +
                name +
                '] (from input "' +
                noteName +
                '") not found in generateNoteNames(' +
                currentEDO +
                ")"
        );
        return INVALIDPITCH;
    }

    // 12-EDO path: use EQUIVALENT lookups then NOTESSHARP / NOTESFLAT.
    // The lookups only rename the note, so an accidental that crosses the B/C boundary
    // (B♯4 is C5, C♭4 is B3) has to move the octave too, as pitchToNumber does.
    let octaveShift = 0;
    const letterIndex = NOTESSHARP.indexOf(name.charAt(0));
    if (letterIndex !== -1) {
        let semitones = letterIndex;
        for (const char of name.slice(1)) {
            semitones += ACCIDENTAL_SEMITONE_MAP[char] || 0;
        }
        octaveShift = Math.floor(semitones / 12);
    }

    if (EQUIVALENTSHARPS[name]) {
        name = EQUIVALENTSHARPS[name];
    } else if (EQUIVALENTFLATS[name]) {
        name = EQUIVALENTFLATS[name];
    } else if (EQUIVALENTNATURALS[name]) {
        name = EQUIVALENTNATURALS[name];
    }

    let pitchIndex = NOTESSHARP.indexOf(name);
    if (pitchIndex === -1) {
        pitchIndex = NOTESFLAT.indexOf(name);
    }

    if (pitchIndex === -1) {
        return INVALIDPITCH;
    }

    return (parseInt(octave, 10) + 1 + octaveShift) * currentEDO + pitchIndex - applyOffset;
}

/**
 * Parse a note string into note name and octave.
 * This function correctly handles multi-digit octaves by using regex.
 * @function
 * @param {string} note - The note string (e.g., "C4", "C#10", "Db-1").
 * @returns {Array} An array containing [noteName, octave].
 */
var parseNoteString = note => {
    if (typeof note !== "string") return ["", NaN];

    // Regex to match note name and octave:
    // 1. Optional microtonal prefixes (^ or v)
    // 2. Base note name (Western, Solfege, Carnatic)
    // 3. Optional accidentals
    // 4. Octave (one or more digits, optional negative sign)
    const match = note.match(
        /^([\^v]*(?:[a-g]|do|re|mi|fa|sol|la|ti|si|ut|sa|ga|ma|pa|dha|ni)(?:[#b♯♭𝄪𝄫x♮]*))(-?\d+)$/iu
    );

    if (match) {
        return [match[1], Number(match[2])];
    }

    // If completely unparseable, return the whole string as the note with NaN octave.
    // This is safer than silently chopping off the last character.
    return [note, NaN];
};

/**
 * Convert a note string to pitch and octave.
 * @function
 * @param {string} note - The note string.
 * @returns {Array} An array containing pitch and octave.
 */
var noteToPitchOctave = note => {
    return parseNoteString(note);
};

/**
 * Convert a number to a note with octave.
 * @function
 * @param {number} value - The number representing the note.
 * @param {number} delta - The delta to adjust the value.
 * @returns {Array} An array containing the note and octave.
 */
var getNumNote = (value, delta, temperament) => {
    // Converts from number to note.
    // Respects the active temperament octave size so that non-12-EDO
    // tuning systems wrap correctly instead of always assuming 12 semitones.
    let num = value + delta;

    const octaveSize =
        temperament && TEMPERAMENT[temperament] && TEMPERAMENT[temperament]["pitchNumber"]
            ? TEMPERAMENT[temperament]["pitchNumber"]
            : 12;

    let octave = Math.floor(num / octaveSize);
    num = ((num % octaveSize) + octaveSize) % octaveSize;

    const tableIndex = Math.round((num / octaveSize) * 12) % 12;
    const note = NOTESTABLE[tableIndex];

    if (note === "ti") {
        octave -= 1;
    }

    return [note, octave + 1];
};

/**
 * Calculate the octave based on the current octave, argument, last note played, and current note.
 * @function
 * @param {number} currentOctave - The current octave.
 * @param {(number|string)} arg - The argument for octave calculation.
 * @param {Array} lastNotePlayed - The last note played.
 * @param {string} currentNote - The current note.
 * @returns {number} The calculated octave.
 */
var calcOctave = (currentOctave, arg, lastNotePlayed, currentNote, temperament) => {
    // Calculate the octave based on the current Octave and the arg,
    // which can be a number, a 'number' as a string, 'current',
    // 'previous', or 'next'.

    const currentEDO = getCurrentEDO(temperament);

    // The relative octave for tritones are arbitrated as being in the
    // current octave, so we need to determine the number of half
    // steps between lastNotePlayed and currentNote.
    let note, changedCurrent;

    if (SOLFEGENAMES1.includes(currentNote)) {
        note = FIXEDSOLFEGE1[currentNote];
    } else {
        note = currentNote;
    }

    const stepCurrentNote = getNumber(note, currentOctave, temperament);
    const stepUpCurrentNote = getNumber(note, currentOctave + 1, temperament);
    const stepDownCurrentNote = getNumber(note, currentOctave - 1, temperament);

    if (lastNotePlayed !== null) {
        lastNotePlayed = noteToObj(lastNotePlayed[0])[0];
    } else {
        lastNotePlayed = "G";
    }

    const stepLastNotePlayed = getNumber(lastNotePlayed, currentOctave, temperament);

    const halfSteps = Math.abs(stepLastNotePlayed - stepCurrentNote);
    const halfStepsUp = Math.abs(stepLastNotePlayed - stepUpCurrentNote);
    const halfStepsDown = Math.abs(stepLastNotePlayed - stepDownCurrentNote);

    const octaveThreshold = Math.round(currentEDO / 4);

    if (halfSteps <= octaveThreshold || isNaN(halfSteps)) {
        changedCurrent = currentOctave;
    } else if (halfStepsDown <= halfStepsUp) {
        changedCurrent = Math.max(currentOctave - 1, 1);
    } else if (halfStepsUp < halfStepsDown) {
        changedCurrent = Math.min(currentOctave + 1, 9);
    } else {
        changedCurrent = currentOctave;
    }

    switch (arg) {
        case _("current"):
        case "current":
            return changedCurrent;
        case _("next"):
        case "next":
            return Math.min(changedCurrent + 1, 9);
        case _("previous"):
        case "previous":
            return Math.max(changedCurrent - 1, 1);
        default: {
            const num =
                typeof arg === "number"
                    ? arg
                    : typeof arg === "string" && arg.trim() !== ""
                      ? Number(arg)
                      : NaN;
            return num === 0 ? 0 : clampNumber(Math.floor(num), 1, 9, changedCurrent);
        }
    }
};

/**
 * Calculate the octave value based on the argument for intervals.
 * @function
 * @param {(number|string)} arg - The argument for interval octave calculation.
 * @returns {number} The calculated octave value.
 */
var calcOctaveInterval = arg => {
    // Used by intervals to determine octave to use in an interval.
    let value = 0;
    switch (arg) {
        case 1:
        case _("next"):
        case "next":
            value = 1;
            break;
        case -1:
        case _("previous"):
        case "previous":
            value = -1;
            break;
        case _("current"):
        case "current":
        case 0:
            value = 0;
            break;
        case 2:
            value = 2;
            break;
        case -2:
            value = -2;
            break;
        default: {
            // A number passed as a string (e.g. "1", "-1", "2") from a block input
            // should resolve to its numeric interval octave if within [-2, 2].
            const parsed = typeof arg === "string" && arg.trim() !== "" ? Number(arg) : NaN;
            if (Number.isInteger(parsed) && parsed >= -2 && parsed <= 2) {
                value = parsed;
                break;
            }
            console.debug("Interval octave must be between -2 and 2.");
            value = 0;
            break;
        }
    }

    return value;
};

var MusicUtilsPitch = {
    stripMicrotonalPrefix,
    normalizeNoteAccidentals,
    noteToObj,
    frequencyToPitch,
    numberToPitchSharp,
    getNumber,
    _parse_pitch_string,
    _calculate_pitch_number,
    parseNoteString,
    noteToPitchOctave,
    getNumNote,
    calcOctave,
    calcOctaveInterval,
    ratioTableOctaveShift
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicUtilsPitch;
}

if (typeof window !== "undefined") {
    window.MusicUtilsPitch = MusicUtilsPitch;
}
