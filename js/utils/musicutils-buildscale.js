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

   globalActivity
 */

/*
   exported

   getNonEDOFrequency, _notePitchClass, buildScale, _getStepSize, getModeLength,
   scaleDegreeToPitchMapping, nthDegreeToPitch, getInterval, pitchToFrequency,
   noteToFrequency, computeTargetPitchFrequency, getSolfege,
   MusicUtilsBuildScale
 */

// var, not const or let: a hoisted var in musicutils.js cannot redeclare a top-level const or let.

if (typeof module !== "undefined" && module.exports) {
    var MusicUtilsConstants =
        (typeof window !== "undefined" && window.MusicUtilsConstants) ||
        (typeof require !== "undefined" ? require("./musicutils-constants") : {});
    var {
        FLAT,
        DOUBLEFLAT,
        NOTESFLAT,
        SHARPPREFERENCE,
        NOTESSHARP,
        FLATPREFERENCE,
        CONVERT_UP,
        CONVERT_DOWN,
        SHARP,
        CONVERT_DOUBLE_DOWN,
        CONVERT_DOUBLE_UP,
        BTOFLAT,
        STOSHARP,
        DOUBLESHARP,
        EQUIVALENTFLATS,
        EQUIVALENTSHARPS,
        EQUIVALENTNATURALS,
        PITCHES,
        PITCHES2,
        NATURAL,
        SOLFEGENAMES,
        FIXEDSOLFEGE,
        A0,
        CHROMATIC_SOLFEGE,
        EXTRATRANSPOSITIONS
    } = MusicUtilsConstants;
    var MusicUtilsI18n =
        (typeof window !== "undefined" && window.MusicUtilsI18n) ||
        (typeof require !== "undefined" ? require("./musicutils-i18n") : {});
    var { SOLFEGECONVERSIONTABLE } = MusicUtilsI18n;
    var MusicUtilsTemperament =
        (typeof window !== "undefined" && window.MusicUtilsTemperament) ||
        (typeof require !== "undefined" ? require("./musicutils-temperament") : {});
    var {
        TEMPERAMENT,
        isEquallyTempered,
        getCurrentEDO,
        normalizeEDO,
        generateNoteNames,
        getEdoNoteNamePosition,
        getTemperament,
        getEffectiveOctaveRatio
    } = MusicUtilsTemperament;
    var MusicUtilsPitch =
        (typeof window !== "undefined" && window.MusicUtilsPitch) ||
        (typeof require !== "undefined" ? require("./musicutils-pitch") : {});
    var { noteToPitchOctave } = MusicUtilsPitch;
    var MusicUtilsPitchScale =
        (typeof window !== "undefined" && window.MusicUtilsPitchScale) ||
        (typeof require !== "undefined" ? require("./musicutils-pitchscale") : {});
    var { keySignatureToMode, pitchToNumber, getScaleAndHalfSteps } = MusicUtilsPitchScale;
    var MusicUtilsSolfege =
        (typeof window !== "undefined" && window.MusicUtilsSolfege) ||
        (typeof require !== "undefined" ? require("./musicutils-solfege") : {});
    var { noteIsSolfege } = MusicUtilsSolfege;
    var MusicUtilsModeCore =
        (typeof window !== "undefined" && window.MusicUtilsModeCore) ||
        (typeof require !== "undefined" ? require("./musicutils-modecore") : {});
    var { getModePattern, modeMapper, MOVABLE_TONIC_DEGREE } = MusicUtilsModeCore;
    var UtilsLogic =
        (typeof window !== "undefined" && window.UtilsLogic) ||
        (typeof require !== "undefined" ? require("./utils-logic") : {});
    var { last } = UtilsLogic;
}

/**
 * Compute the frequency and pitch info for a note degree under a non-EDO
 * temperament (ratio-based: just intonation, meantone, etc.). Returns null
 * when the temperament is equally tempered or has no note labels.
 * @function
 * @param {number} note - degree index (0 = root, n = octave)
 * @param {number} baseOctave - starting octave
 * @param {string} temperamentKey - key in TEMPERAMENT
 * @param {string} keySignature - key signature for pitch spelling
 * @returns {{ freq: number, noteName: string, octave: number } | null}
 */
var getNonEDOFrequency = (note, baseOctave, temperamentKey, keySignature) => {
    const t = TEMPERAMENT[temperamentKey];
    const labels =
        t && Array.isArray(t.noteLabels) && !isEquallyTempered(temperamentKey)
            ? t.noteLabels
            : null;
    if (!labels || !labels[note % labels.length]) {
        return null;
    }
    const idx = note % labels.length;
    const octave = baseOctave + Math.floor(note / labels.length);
    const freq = pitchToFrequency(labels[idx], octave, 0, keySignature, temperamentKey);
    return { freq, noteName: labels[idx], octave };
};

/**
 * The 12-EDO pitch class a note name sounds as, whatever its spelling: G♯, A♭ and G# are
 * all 8; F𝄪, Fx, F## and G are all 7. ASCII #, b and x are read as ♯, ♭ and 𝄪, so
 * ## and bb are double accidentals too.
 * @function
 * @param {string} name - A note name such as "G♯" or "B𝄫".
 * @returns {number} 0 to 11, or NaN for a name it cannot read.
 */
var _notePitchClass = name => {
    if (typeof name !== "string") {
        return NaN;
    }
    let semitones = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[name[0]];
    for (const symbol of name.slice(1)) {
        semitones += {
            [DOUBLEFLAT]: -2,
            [FLAT]: -1,
            "b": -1,
            [SHARP]: 1,
            "#": 1,
            [DOUBLESHARP]: 2,
            "x": 2
        }[symbol];
    }
    return ((semitones % 12) + 12) % 12;
};

/**
 * Build the scale based on the given key signature.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     current temperament's EDO is used (legacy behavior).
 * @returns {Array} An array containing the scale and the corresponding intervals.
 */
/**
 * The scale of `keySignature` in an EDO whose note names are not spread evenly, found by
 * looking up each note of the 12-EDO spelling in that EDO's name table. Null when a note
 * is missing from the table or the steps don't add up to one octave.
 * @param {string} keySignature - The key signature.
 * @param {Array<string>} edoNames - generateNoteNames(edo).
 * @param {number} idx - Index of the tonic in `edoNames`.
 * @returns {Array|null} [scale, steps], as buildScale returns them.
 */
var _respellInEdo = (keySignature, edoNames, idx) => {
    // The EDO tables stack single accidentals (C♯♯), where 12 EDO writes C𝄪.
    const stacked = name =>
        name.replaceAll(DOUBLESHARP, SHARP + SHARP).replaceAll(DOUBLEFLAT, FLAT + FLAT);
    const spelled = buildScale(keySignature, 12)[0].map(stacked);
    // The 21-note table has no C♭ or F♭ and names that slot B♯ or E♯, as buildScale does
    // for a C♭ tonic. Without this, every key with a C♭ or F♭ in it fell back to the
    // stretched pattern: G♭ major played G♭ A B C under 1/4-comma meantone. Other tables
    // without them place B♯ and E♯ elsewhere, so they are left alone.
    const slotOf = name =>
        edoNames.length !== 21 || edoNames.includes(name)
            ? name
            : ({ ["C" + FLAT]: "B" + SHARP, ["F" + FLAT]: "E" + SHARP }[name] ?? name);
    const scale = [edoNames[idx]];
    const steps = [];
    let pos = idx;
    for (let i = 1; i < spelled.length; i++) {
        let next = -1;
        for (let j = 1; j <= edoNames.length; j++) {
            if (edoNames[(pos + j) % edoNames.length] === slotOf(spelled[i])) {
                next = j;
                break;
            }
        }
        if (next === -1) {
            return null;
        }
        steps.push(next);
        pos = (pos + next) % edoNames.length;
        scale.push(edoNames[pos]);
    }
    return steps.reduce((a, b) => a + b, 0) === edoNames.length ? [scale, steps] : null;
};

/**
 * Whether stretching the major pattern over `edoNames` from C lands on C D E F G A B.
 * @param {Array<string>} edoNames - generateNoteNames(edo).
 * @param {number} edo - The EDO.
 * @returns {boolean}
 */
var _stretchHitsNaturals = (edoNames, edo) => {
    let pos = edoNames.indexOf("C");
    if (pos === -1) {
        return true;
    }
    const letters = ["C"];
    for (const step of getModePattern("major", edo).slice(0, -1)) {
        pos = (pos + step) % edoNames.length;
        letters.push(edoNames[pos]);
    }
    return letters.join("") === "CDEFGAB";
};

/**
 * Whether `edoNames` places sharps and flats as meantone does: X♯ one chromatic semitone
 * (C→D minus E→F) above X, and X♭ the same below it. True of 12 and 19 EDO; not of the
 * 17-, 21- and 31-EDO tables, whose ♯ and ♭ are one step.
 * @param {Array<string>} edoNames - generateNoteNames(edo).
 * @returns {boolean}
 */
var _namesAreMeantone = edoNames => {
    const n = edoNames.length;
    const at = name => edoNames.indexOf(name);
    if (["C", "D", "E", "F"].some(name => at(name) === -1)) {
        return false;
    }
    const chromatic = at("D") - at("C") - (at("F") - at("E"));
    if (chromatic < 1) {
        return false;
    }
    return ["C", "D", "E", "F", "G", "A", "B"].every(letter => {
        const base = at(letter);
        const sharp = at(letter + SHARP);
        const flat = at(letter + FLAT);
        return (
            base !== -1 &&
            (sharp === -1 || sharp === (base + chromatic) % n) &&
            (flat === -1 || flat === (base - chromatic + n) % n)
        );
    });
};

var buildScale = (keySignature, edo) => {
    // Determine active EDO: only an omitted parameter falls back to the
    // global temperament state, so existing callers keep working
    // unchanged. An explicitly passed value — including a falsy one
    // such as 0 or NaN — is a provided-but-invalid EDO, not an omitted
    // one: it must fall back to the documented 12, never silently pick
    // up the ambient temperament (e.g. equal19) instead.
    let currentEDO = edo;
    if (currentEDO === undefined) {
        currentEDO = 12;
        if (typeof globalActivity !== "undefined" && globalActivity?.logo?.synth?.inTemperament) {
            currentEDO = getCurrentEDO(globalActivity.logo.synth.inTemperament);
        }
    }
    // Normalise the resolved value so the name table and the step
    // pattern always agree: a truthy but invalid EDO (Infinity, 257,
    // 12.5, ...) previously let generateNoteNames fall back to the
    // 12-EDO names while getModePattern still scaled the steps for
    // the bad EDO, producing undefined notes and NaN steps.
    currentEDO = normalizeEDO(currentEDO);

    if (currentEDO === 12) {
        // FIX ME: temporary hard-coded fix to avoid errors in pitch preview
        if (keySignature === "C♭ major") {
            const scale = [
                "C" + FLAT,
                "D" + FLAT,
                "E" + FLAT,
                "F" + FLAT,
                "G" + FLAT,
                "A" + FLAT,
                "B" + FLAT,
                "C" + FLAT
            ];
            return [scale, [2, 2, 1, 2, 2, 2, 1]];
        } else if (keySignature === "F♭ major") {
            const scale = [
                "F" + FLAT,
                "G" + FLAT,
                "A" + FLAT,
                "B" + DOUBLEFLAT,
                "C" + FLAT,
                "D" + FLAT,
                "E" + FLAT,
                "F" + FLAT
            ];
            return [scale, [2, 2, 1, 2, 2, 2, 1]];
        }
    }

    let obj = keySignatureToMode(keySignature);
    let myKeySignature = obj[0];

    // For non-12 EDO: convert 12-EDO semitone intervals to EDO step counts
    // using cumulative positions to preserve the total interval sum.
    if (currentEDO !== 12) {
        const edoNames = generateNoteNames(currentEDO);
        // Try the tonic as written first: keySignatureToMode folds a double accidental to
        // its 12-EDO enharmonic (C𝄪 to D), but 31 EDO has a C♯♯ step of its own. The
        // name tables write double accidentals as two signs.
        const words = typeof keySignature === "string" ? keySignature.trim().split(/\s+/) : [];
        // "C𝄪m" is C𝄪 minor: drop the shorthand m, as keySignatureToMode does.
        const tonicWord =
            words.length === 1 && /m$/.test(words[0]) ? words[0].slice(0, -1) : words[0];
        const writtenTonic = (tonicWord || "")
            .replace(/^([a-g])/, letter => letter.toUpperCase())
            .replace(/𝄪|x|##/g, SHARP + SHARP)
            .replace(/𝄫|bb/g, FLAT + FLAT);
        let idx = /^[A-G](♯♯|♭♭)$/u.test(writtenTonic) ? edoNames.indexOf(writtenTonic) : -1;
        if (idx === -1) {
            idx = edoNames.indexOf(myKeySignature);
        }
        if (
            idx === -1 &&
            typeof EXTRATRANSPOSITIONS !== "undefined" &&
            myKeySignature in EXTRATRANSPOSITIONS
        ) {
            // Outside 12-EDO, C♭ and F♭ are not enharmonic with B and E.
            // Use the sharp-side name when the table has it. Where the table
            // has no C♭ or F♭, that name occupies the same slot.
            const sharpSide = {
                ["C" + FLAT]: "B" + SHARP,
                ["F" + FLAT]: "E" + SHARP
            }[myKeySignature];
            idx = sharpSide ? edoNames.indexOf(sharpSide) : -1;
            if (idx === -1) {
                const normalized = EXTRATRANSPOSITIONS[myKeySignature][0];
                idx = edoNames.indexOf(normalized);
            }
        }
        if (idx === -1) {
            idx = 0;
        }

        // For "custom" mode in non-12 EDO, getModePattern returns the current
        // custom pattern when its steps fit the EDO, and otherwise one step per
        // pitch class, so no pitch class is left unreachable.
        const edoHalfSteps = getModePattern(obj[1], currentEDO);

        const startNote = edoNames[idx];
        const scale = [startNote];
        let ii = idx;
        for (let i = 0; i < edoHalfSteps.length; i++) {
            ii = (ii + edoHalfSteps[i] + edoNames.length) % edoNames.length;
            scale.push(edoNames[ii]);
        }

        // Stretching the 12-EDO pattern rounds each degree on its own, and that can land on
        // the wrong name. In 21 EDO (the pitch count of 1/4-comma meantone) C major came out
        // C D E♭ E♯ G♭ A B, and meantone looks those names up in its own labels, so that is
        // what played. In 19 EDO the tritone is 9.5 steps and rounds up to the diminished
        // fifth, so every lydian scale played G♭ for F♯, 63 cents sharp. Where the stretched
        // major scale on C misses the naturals, spell every mode as 12 EDO does and find those
        // names here (C major pentatonic played C D E♭ G♭ A under 1/4-comma meantone). Where
        // the table spells sharps and flats as meantone does, only seven-note modes need it.
        // A custom mode is written in this EDO's own steps, so it is never respelled.
        if (
            obj[1] !== "custom" &&
            (!_stretchHitsNaturals(edoNames, currentEDO) ||
                (edoHalfSteps.length === 7 && _namesAreMeantone(edoNames)))
        ) {
            const respelled = _respellInEdo(keySignature, edoNames, idx);
            if (respelled !== null && respelled[1].length === edoHalfSteps.length) {
                return respelled;
            }
        }
        return [scale, edoHalfSteps];
    }

    const halfSteps = getModePattern(obj[1], currentEDO);

    // SHARPPREFERENCE and FLATPREFERENCE are keyed only on "<key> major" and
    // "<key> minor", but keySignatureToMode() returns the raw mode name --
    // "natural minor", "aeolian", "lydian", "dorian" and so on. Map the mode
    // onto its major/minor equivalent first, exactly as getSharpFlatPreference()
    // does, otherwise the lookup misses for every mode the pie menu offers and
    // the scale falls through to the wrong spelling.
    const preferenceMode = modeMapper(obj[0], obj[1]);
    const preferenceKey = preferenceMode[0] + " " + preferenceMode[1];

    let thisScale;
    if (NOTESFLAT.includes(myKeySignature)) {
        if (SHARPPREFERENCE.includes(preferenceKey)) {
            thisScale = NOTESSHARP;
        } else {
            thisScale = NOTESFLAT;
        }
    } else {
        if (FLATPREFERENCE.includes(preferenceKey)) {
            thisScale = NOTESFLAT;
        } else {
            thisScale = NOTESSHARP;
        }
    }

    let idx = thisScale.indexOf(myKeySignature);
    if (idx === -1) {
        // E♯ is in neither list: start the steps from the pitch it sounds as (F), not C.
        const pitchClass = _notePitchClass(myKeySignature);
        idx = Number.isFinite(pitchClass) ? pitchClass : 0;
    }

    const scale = [myKeySignature];
    let ii = idx;
    for (let i = 0; i < halfSteps.length; i++) {
        ii += halfSteps[i];
        scale.push(thisScale[ii % thisScale.length]);
    }

    // The octave was looked up in thisScale, which need not hold the tonic: G♭ phrygian is
    // spelled from NOTESSHARP (modeMapper maps it to D major) and ended on F♯; E♯ ended on F.
    // Name it before the letter checks below, so they see the tonic's letter: E♯ chinese
    // would otherwise end E E♯ instead of D𝄪 E♯.
    if ((ii - idx) % thisScale.length === 0) {
        scale[scale.length - 1] = myKeySignature;
    }

    // Make sure there are no repeated letter names for seven step scales
    if (scale.length < 9) {
        for (let i = 0; i < scale.length - 1; i++) {
            if (i === 0) {
                if (scale[i][0] === scale[i + 1][0]) {
                    if (scale[i + 1] in CONVERT_UP) {
                        scale[i + 1] = CONVERT_UP[scale[i + 1]];
                    }
                }
            } else {
                // Do we go up or down?
                if (thisScale === NOTESSHARP) {
                    if (scale[i][0] === scale[i + 1][0]) {
                        // We need to go down.
                        if (scale[i] in CONVERT_DOWN) {
                            scale[i] = CONVERT_DOWN[scale[i]];
                        }
                    }
                } else {
                    if (scale[i - 1][0] === scale[i][0]) {
                        // We need to go up.
                        if (scale[i] in CONVERT_UP) {
                            scale[i] = CONVERT_UP[scale[i]];
                        }
                    }
                }
            }
        }
        // Final check -- we may need to use double sharps or double flats.
        if (myKeySignature.length === 2 && myKeySignature[1] === SHARP) {
            // Stop at index 2 so the tonic (index 0) keeps the key's own name:
            // C♯ fibonacci used to come back starting on B𝄪.
            for (let i = scale.length - 1; i > 1; i--) {
                if (scale[i][0] === scale[i - 1][0]) {
                    if (scale[i - 1] in CONVERT_DOWN) {
                        scale[i - 1] = CONVERT_DOWN[scale[i - 1]];
                    } else if (scale[i - 1] in CONVERT_DOUBLE_DOWN) {
                        scale[i - 1] = CONVERT_DOUBLE_DOWN[scale[i - 1]];
                    }
                }
            }
        } else if (myKeySignature.length === 2 && myKeySignature[1] === FLAT) {
            for (let i = 0; i < scale.length - 2; i++) {
                if (scale[i][0] === scale[i + 1][0]) {
                    if (scale[i + 1] in CONVERT_UP) {
                        scale[i + 1] = CONVERT_UP[scale[i + 1]];
                    } else if (scale[i + 1] in CONVERT_DOUBLE_UP) {
                        scale[i + 1] = CONVERT_DOUBLE_UP[scale[i + 1]];
                    }
                }
            }
        }

        // A five-note mode has no major/minor row in the preference tables, so its
        // accidentals came from the tonic alone: D chinese was D G♭ A♭ A D♭.
        const fiveNoteDegrees = {
            "major pentatonic": [0, 1, 2, 4, 5],
            "minor pentatonic": [0, 2, 3, 4, 6],
            "minyo": [0, 2, 3, 4, 6],
            "chinese": [0, 2, 3, 4, 6],
            "egyptian": [0, 1, 3, 4, 6],
            "hirajoshi": [0, 1, 3, 4, 6],
            "in": [0, 1, 3, 4, 5],
            "alt pentatonic": [0, 1, 3, 4, 5]
        };

        // A scale that needs both sharps and flats (harmonic or melodic minor,
        // for example) can still repeat a letter here: A harmonic minor came
        // out as A B C D E F A♭. Spell such a scale with one letter per degree.
        // A blues scale repeats a letter on purpose: its blue note is the
        // flattened neighbour of a scale note (A C D E♭ E G), which the passes
        // above respelled as F♭. Give each of its notes the degree it belongs to.
        let letterDegrees = null;
        if (halfSteps.length === 7 && new Set(scale.slice(0, 7).map(note => note[0])).size < 7) {
            letterDegrees = [0, 1, 2, 3, 4, 5, 6];
        } else if (obj[1] === "minor blues" && halfSteps.length === 6) {
            letterDegrees = [0, 2, 3, 4, 4, 6];
        } else if (obj[1] === "major blues" && halfSteps.length === 6) {
            letterDegrees = [0, 1, 2, 2, 4, 5];
        } else if (obj[1] === "augmented" && halfSteps.length === 6) {
            // C E♭ E G A♭ B: the minor and major third share the letter E.
            letterDegrees = [0, 2, 2, 4, 5, 6];
        } else if (obj[1] === "prometheus" && halfSteps.length === 6) {
            // C D E F♯ A B♭: no fifth, so the sixth note takes the A.
            letterDegrees = [0, 1, 2, 3, 5, 6];
        } else if (halfSteps.length === 5 && Array.isArray(fiveNoteDegrees[obj[1]])) {
            letterDegrees = fiveNoteDegrees[obj[1]];
        }
        if (letterDegrees !== null) {
            const letters = "CDEFGAB";
            const naturalPitches = [0, 2, 4, 5, 7, 9, 11];
            const accidentalNames = {
                "-2": DOUBLEFLAT,
                "-1": FLAT,
                "0": "",
                "1": SHARP,
                "2": DOUBLESHARP
            };

            // An unrecognised tonic makes the pitch NaN, which no accidental
            // matches below, so the scale is left as it was.
            const tonicLetter = letters.indexOf(myKeySignature[0]);
            let pitch = _notePitchClass(myKeySignature);

            let spellable = true;
            const letterScale = [myKeySignature];
            for (let i = 1; spellable && i < letterDegrees.length; i++) {
                pitch += halfSteps[i - 1];
                const letter = (tonicLetter + letterDegrees[i]) % 7;
                // How far the pitch is from the natural letter, in -6..5 semitones.
                const offset = ((((pitch - naturalPitches[letter]) % 12) + 18) % 12) - 6;
                if (!(offset in accidentalNames)) {
                    spellable = false;
                    break;
                }
                letterScale.push(letters[letter] + accidentalNames[offset]);
            }

            if (spellable) {
                // The last step is the tonic only when the steps close the octave.
                letterScale.push(
                    (ii - idx) % thisScale.length === 0 ? myKeySignature : scale[scale.length - 1]
                );
                return [letterScale, halfSteps];
            }
        }
    }

    // The repair passes above can rename the octave again: a one-step custom mode
    // (MUSICALMODES.custom = [12]) came back as C♯ D♭. Name it once more, after them.
    if ((ii - idx) % thisScale.length === 0) {
        scale[scale.length - 1] = myKeySignature;
    }

    return [scale, halfSteps];
};

/**
 * Get the step size (number of half-steps) to the next note in the given key signature.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {string} pitch - The pitch (note name).
 * @param {string} direction - The direction of the step ("up" or "down").
 * @param {number} transposition - The transposition value.
 * @param {string} temperament - The temperament used for pitch calculation.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     temperament's own EDO is used (legacy behavior).
 * @returns {number} The step size in half-steps.
 * @example
 * // 12-EDO: C major scale steps
 * _getStepSize("C major", "C", "up", 0, "equal")     // 2 (C→D)
 * _getStepSize("C major", "E", "up", 0, "equal")     // 1 (E→F)
 * // 19-EDO: C major scale steps (wider intervals)
 * _getStepSize("C major", "C", "up", 0, "equal", 19) // 3 (C→D)
 * _getStepSize("C major", "E", "up", 0, "equal", 19) // 2 (E→F)
 * // 31-EDO: C major scale steps
 * _getStepSize("C major", "C", "up", 0, "equal", 31) // 5 (C→D)
 * _getStepSize("C major", "E", "up", 0, "equal", 31) // 3 (E→F)
 */
var _getStepSize = (keySignature, pitch, direction, transposition, temperament, edo) => {
    // Returns how many half-steps to the next note in this key.
    if (temperament === undefined) {
        temperament = "equal";
    }
    // As in buildScale: only an omitted EDO takes the temperament's
    // EDO; an explicitly passed invalid value normalises to 12, so
    // the 12-EDO checks below agree with the scale buildScale returns.
    let currentEDO = edo;
    if (currentEDO === undefined) {
        currentEDO = getCurrentEDO(temperament);
    } else {
        currentEDO = normalizeEDO(currentEDO);
    }

    let thisPitch = pitch;
    // Thread the EDO into the scale builder so the scale/step data always
    // matches the temperament being measured instead of the global
    // temperament state (12-EDO stays byte-for-byte identical).
    const obj = buildScale(keySignature, currentEDO);
    const scale = obj[0];
    const halfSteps = obj[1];

    const keyTonic = keySignature ? keySignatureToMode(keySignature)[0] : null;
    if (currentEDO !== 12 && keyTonic) {
        if (
            (thisPitch === "C" + FLAT || thisPitch === "Cb") &&
            keyTonic === "C" + FLAT &&
            scale[0] === "B" + SHARP
        ) {
            thisPitch = "B" + SHARP;
        } else if (
            (thisPitch === "F" + FLAT || thisPitch === "Fb") &&
            keyTonic === "F" + FLAT &&
            scale[0] === "E" + SHARP
        ) {
            thisPitch = "E" + SHARP;
        }
    }

    if (thisPitch in BTOFLAT) {
        thisPitch = BTOFLAT[thisPitch];
    } else if (thisPitch in STOSHARP) {
        thisPitch = STOSHARP[thisPitch];
    }

    /**
     * Check if two pitches are logically equivalent.
     * @function
     * @param {string} s1 - The first pitch.
     * @param {string} s2 - The second pitch.
     * @returns {boolean} True if the pitches are logically equivalent, otherwise false.
     */
    const logicalEquals = (s1, s2) => {
        if (s1 === s2) {
            return true;
        }
        // In 12-EDO two names are the same note when they sound the same, so a
        // scale that spells a note G♯ still matches the A♭ in PITCHES.
        if (currentEDO === 12) {
            const pc1 = _notePitchClass(s1);
            const pc2 = _notePitchClass(s2);
            if (!Number.isNaN(pc1) && !Number.isNaN(pc2)) {
                return pc1 === pc2;
            }
        }
        if (
            keyTonic === "C" + FLAT &&
            scale[0] === "B" + SHARP &&
            ((s1 === "C" + FLAT && s2 === "B" + SHARP) || (s1 === "B" + SHARP && s2 === "C" + FLAT))
        ) {
            return true;
        }
        if (
            keyTonic === "F" + FLAT &&
            scale[0] === "E" + SHARP &&
            ((s1 === "F" + FLAT && s2 === "E" + SHARP) || (s1 === "E" + SHARP && s2 === "F" + FLAT))
        ) {
            return true;
        }
        if (
            (s1 === "E" + SHARP && s2 === "F") ||
            (s1 === "F" && s2 === "E" + SHARP) ||
            (s1 === "E" && s2 === "F" + FLAT) ||
            (s1 === "F" + FLAT && s2 === "E") ||
            (s1 === "B" + SHARP && s2 === "C") ||
            (s1 === "C" && s2 === "B" + SHARP) ||
            (s1 === "B" && s2 === "C" + FLAT) ||
            (s1 === "C" + FLAT && s2 === "B") ||
            (s1 === "B" + DOUBLEFLAT && s2 === "A") ||
            (s1 === "A" && s2 === "B" + DOUBLEFLAT) ||
            (s1 === "F" + DOUBLESHARP && s2 === "G") ||
            (s1 === "G" && s2 === "F" + DOUBLESHARP)
        ) {
            const pos1 = getEdoNoteNamePosition(s1, currentEDO);
            const pos2 = getEdoNoteNamePosition(s2, currentEDO);
            return pos1 !== -1 && pos2 !== -1 && pos1 === pos2;
        }
        return false;
    };

    let ii = scale.findIndex(scale => logicalEquals(scale, pitch));
    if (ii !== -1) {
        if (direction === "up") {
            return halfSteps[ii];
        } else {
            if (ii > 0) {
                return -halfSteps[ii - 1];
            } else {
                return -last(halfSteps);
            }
        }
    }

    if (currentEDO === 12 && ii === -1) {
        if (thisPitch in EQUIVALENTFLATS) {
            ii = scale.indexOf(EQUIVALENTFLATS[thisPitch]);
        }
    }

    if (currentEDO === 12 && ii === -1) {
        if (thisPitch in EQUIVALENTSHARPS) {
            ii = scale.indexOf(EQUIVALENTSHARPS[thisPitch]);
        }
    }

    if (currentEDO === 12 && ii === -1) {
        if (thisPitch in EQUIVALENTNATURALS) {
            ii = scale.indexOf(EQUIVALENTNATURALS[thisPitch]);
        }
    }

    if (ii !== -1) {
        if (direction === "up") {
            return halfSteps[ii];
        } else {
            if (ii > 0) {
                return -halfSteps[ii - 1];
            } else {
                return -last(halfSteps);
            }
        }
    }

    // Pitch is not in the consonant scale of this key, so we need to
    // shift up or down to the next note in the key.
    let offset = 0;
    if (currentEDO === 12) {
        // Walk from the PITCHES name that sounds the same when this name isn't listed
        // (F𝄪, Fx, A♭♭, E♯, ...).
        if (!PITCHES.includes(thisPitch) && !PITCHES2.includes(thisPitch)) {
            const pitchClass = _notePitchClass(thisPitch);
            if (!Number.isNaN(pitchClass)) {
                thisPitch = PITCHES[pitchClass];
            }
        }
        let startIndex = PITCHES.indexOf(thisPitch);
        if (startIndex !== -1) {
            // Convert starting 12-EDO index to approximate EDO step position
            let edoStep = Math.round((startIndex * currentEDO) / PITCHES.length);
            let guard = 0;
            while (!scale.some(s => logicalEquals(s, thisPitch))) {
                if (guard++ > currentEDO + 12) {
                    break;
                }
                if (direction === "up") {
                    edoStep += 1;
                    offset += 1;
                } else {
                    edoStep -= 1;
                    offset -= 1;
                }
                const posInOctave = ((edoStep % currentEDO) + currentEDO) % currentEDO;
                const nameIndex =
                    Math.round((posInOctave * PITCHES.length) / currentEDO) % PITCHES.length;
                thisPitch = PITCHES[nameIndex];
            }

            return offset;
        }

        startIndex = PITCHES2.indexOf(thisPitch);
        if (startIndex !== -1) {
            let edoStep = Math.round((startIndex * currentEDO) / PITCHES2.length);
            let guard = 0;
            while (!scale.some(s => logicalEquals(s, thisPitch))) {
                if (guard++ > currentEDO + 12) {
                    break;
                }
                if (direction === "up") {
                    edoStep += 1;
                    offset += 1;
                } else {
                    edoStep -= 1;
                    offset -= 1;
                }
                const posInOctave = ((edoStep % currentEDO) + currentEDO) % currentEDO;
                const nameIndex =
                    Math.round((posInOctave * PITCHES2.length) / currentEDO) % PITCHES2.length;
                thisPitch = PITCHES2[nameIndex];
            }

            return offset;
        }
    } else {
        // EDO-native fallback: walk the EDO's own note positions instead of
        // the hardcoded 12-EDO PITCHES/PITCHES2 tables.
        const edoNames = generateNoteNames(currentEDO);
        let edoIndex = getEdoNoteNamePosition(thisPitch, currentEDO);
        if (edoIndex !== -1) {
            let guard = 0;
            while (!scale.some(s => logicalEquals(s, thisPitch))) {
                if (guard++ > currentEDO + 12) {
                    break;
                }
                if (direction === "up") {
                    edoIndex += 1;
                    offset += 1;
                } else {
                    edoIndex -= 1;
                    offset -= 1;
                }
                const posInOctave = ((edoIndex % currentEDO) + currentEDO) % currentEDO;
                thisPitch = edoNames[posInOctave];
            }

            return offset;
        }
    }

    // Should never get here, but just in case.

    console.debug(thisPitch + " not found");
    return 0;
};

/**
 * Get the length of the mode (number of notes) for the given key signature.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     global temperament state is used (legacy behavior).
 * @returns {number} The length of the mode.
 * @example
 * getModeLength("C major")          // 7 (always 7 for major)
 * getModeLength("C major", 19)      // 7 (same mode, different EDO)
 * getModeLength("C major", 31)      // 7
 * getModeLength("C chromatic")      // 12 (chromatic scale)
 * getModeLength("C chromatic", 19)  // 19 (19-note chromatic)
 */
var getModeLength = (keySignature, edo) => {
    return buildScale(keySignature, edo)[1].length;
};

/**
 * Map scale degree to pitch or vice versa for a chosen mode.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {number} scaleDegree - The scale degree.
 * @param {boolean} movable - Indicates if movable do is present.
 * @param {string} pitch - The pitch (note name).
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     global temperament state is used (legacy behavior).
 * @returns {string|Array} The pitch corresponding to the scale degree or vice versa.
 * @example
 * // 12-EDO: degree → pitch
 * scaleDegreeToPitchMapping("C major", 3, true, null)     // "E"
 * // 19-EDO: degree → pitch (same note names, different frequencies)
 * scaleDegreeToPitchMapping("C major", 3, true, null, 19) // "E"
 * // 31-EDO: degree → pitch
 * scaleDegreeToPitchMapping("C major", 5, true, null, 31) // "G"
 */
var scaleDegreeToPitchMapping = (keySignature, scaleDegree, movable, pitch, edo) => {
    if (pitch === null) {
        scaleDegree -= 1;
    }
    // Subtract one to make it zero-based as we're working with arrays

    // Info variables according to chosen mode
    const chosenMode = keySignatureToMode(keySignature);
    const obj1 = buildScale(keySignature, edo);
    const chosenModeScale = obj1[0];
    const chosenModePattern = obj1[1];

    // Pitch numbers of the chosen mode
    const semitones = [0];

    // Scale degrees defined for chosen mode;
    // Rest would require arbitration
    const definedScaleDegree = [];

    // Final 7 note scale combining chosen mode and arbitration
    let finalScale = [];
    const sd = [];

    const getScaleDegreeAccidental = (scaleNote, pitchNote) => {
        if (scaleNote === pitchNote) {
            return NATURAL;
        }
        // Count every symbol: the EDO tables stack them (C♯♯ is two sharps).
        const countOf = (note, symbol) => note.split(symbol).length - 1;
        const getOffset = note =>
            2 * countOf(note, DOUBLESHARP) +
            countOf(note, SHARP) -
            2 * countOf(note, DOUBLEFLAT) -
            countOf(note, FLAT);
        if (
            pitchNote.length > 1 &&
            !pitchNote.includes(DOUBLESHARP) &&
            !pitchNote.includes(SHARP) &&
            !pitchNote.includes(DOUBLEFLAT) &&
            !pitchNote.includes(FLAT) &&
            !pitchNote.includes(NATURAL)
        ) {
            return null;
        }
        const diff = getOffset(pitchNote) - getOffset(scaleNote);
        if (diff === 0) {
            return NATURAL;
        }
        if (diff === 1) {
            return SHARP;
        }
        if (diff === -1) {
            return FLAT;
        }
        if (diff === 2) {
            return DOUBLESHARP;
        }
        if (diff === -2) {
            return DOUBLEFLAT;
        }
        return null;
    };

    // if movable do is present just return the major/perfect tones
    if (movable) {
        finalScale = buildScale(chosenMode[0] + " major", edo)[0];

        if (pitch === null) {
            return finalScale[scaleDegree];
        }
        if (scaleDegree === null) {
            for (const i in finalScale) {
                if (finalScale[i][0] === pitch[0]) {
                    sd.push(String(Number(i) + 1));
                    const accidental = getScaleDegreeAccidental(finalScale[i], pitch);
                    if (accidental) {
                        sd.push(accidental);
                    }
                }
            }
            return sd;
        }
    } else {
        // For 7 note systems scale degrees have a one-one relation
        if (chosenModePattern.length === 7) {
            if (pitch === null) {
                return chosenModeScale[scaleDegree];
            }
            if (scaleDegree === null) {
                for (const i in chosenModeScale) {
                    if (chosenModeScale[i][0] === pitch[0]) {
                        sd.push(String(Number(i) + 1));
                        const accidental = getScaleDegreeAccidental(chosenModeScale[i], pitch);
                        if (accidental) {
                            sd.push(accidental);
                        }
                    }
                }
                return sd;
            }
        } else if (chosenModePattern.length < 7) {
            // Major scale of the choosen key is used as fallback
            const majorScale = buildScale(chosenMode[0] + " major", edo)[0];

            // according to the choosenModePattern, calculate defined scale degrees
            for (let i = 0; i < chosenModePattern.length; i++) {
                switch (semitones[i]) {
                    case 0:
                        definedScaleDegree.push(1);
                        break;
                    case 1:
                    case 2:
                        definedScaleDegree.push(2);
                        break;
                    case 3:
                    case 4:
                        definedScaleDegree.push(3);
                        break;
                    case 5:
                        definedScaleDegree.push(4);
                        break;
                    case 6:
                        if (definedScaleDegree[definedScaleDegree.length - 1] !== 4) {
                            definedScaleDegree.push(4);
                        } else if (semitones[i] + chosenModePattern[i] !== 7) {
                            definedScaleDegree.push(5);
                        } else {
                            // Keep indices aligned with chosenModeScale
                            definedScaleDegree.push(null);
                        }
                        break;
                    case 7:
                        definedScaleDegree.push(5);
                        break;
                    case 8:
                    case 9:
                        definedScaleDegree.push(6);
                        break;
                    case 10:
                    case 11:
                        definedScaleDegree.push(7);
                        break;
                    default:
                        continue;
                }

                semitones.push(semitones[i] + chosenModePattern[i]);
            }

            // For scale degrees which are defined --> Use choosen Mode's notes
            // For scale degrees which are undefined --> Use fallback notes
            for (let i = 0; i < 7; i++) {
                const k = definedScaleDegree.indexOf(i + 1);
                if (k !== -1) {
                    finalScale.push(chosenModeScale[k]);
                } else {
                    finalScale.push(majorScale[i]);
                }
            }

            if (pitch === null) {
                return finalScale[scaleDegree];
            }
            if (scaleDegree === null) {
                for (const i in finalScale) {
                    if (finalScale[i][0] === pitch[0]) {
                        sd.push(String(Number(i) + 1));
                        const accidental = getScaleDegreeAccidental(finalScale[i], pitch);
                        if (accidental) {
                            sd.push(accidental);
                        }
                    }
                }
                return sd;
            }
        } else {
            // For scales with greater than 7 notes
            // All scales degrees are defined, just prefer the perfect/major ones

            for (let i = 0; i < chosenModePattern.length; i++) {
                semitones.push(semitones[i] + chosenModePattern[i]);
            }

            for (let i = 0; i < semitones.length; i++) {
                switch (semitones[i]) {
                    case 0:
                        finalScale.push(chosenModeScale[i]);
                        break;
                    case 1:
                        if (semitones[i + 1] === 2) {
                            finalScale.push(chosenModeScale[i + 1]);
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 2:
                        if (semitones[i - 1] === 1) {
                            continue;
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 3:
                        if (semitones[i + 1] === 4) {
                            finalScale.push(chosenModeScale[i + 1]);
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 4:
                        if (semitones[i - 1] === 3) {
                            continue;
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 5:
                        finalScale.push(chosenModeScale[i]);
                        break;
                    case 6:
                        if (
                            (semitones[i - 1] === 5 && semitones[i + 1] !== 7) ||
                            (semitones[i - 1] !== 5 && semitones[i + 1] === 7)
                        ) {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 7:
                        finalScale.push(chosenModeScale[i]);
                        break;
                    case 8:
                        if (semitones[i + 1] === 9) {
                            finalScale.push(chosenModeScale[i + 1]);
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 9:
                        if (semitones[i - 1] === 8) {
                            continue;
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 10:
                        if (semitones[i + 1] === 11) {
                            finalScale.push(chosenModeScale[i + 1]);
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    case 11:
                        if (semitones[i - 1] === 10) {
                            continue;
                        } else {
                            finalScale.push(chosenModeScale[i]);
                        }
                        break;
                    default:
                        // console.debug("No case for " + semitones[i]);
                        break;
                }
            }

            if (pitch === null) {
                return finalScale[scaleDegree];
            }
            if (scaleDegree === null) {
                for (const i in finalScale) {
                    if (finalScale[i][0] === pitch[0]) {
                        sd.push(String(Number(i) + 1));
                        const accidental = getScaleDegreeAccidental(finalScale[i], pitch);
                        if (accidental) {
                            sd.push(accidental);
                        }
                    }
                }
                return sd;
            }
        }
    }
};

/**
 * Get the note corresponding to the nth scale degree in the given key signature.
 * Used for movable solfege.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {number} scaleDegree - The scale degree.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     global temperament state is used (legacy behavior).
 * @returns {string} The note corresponding to the scale degree in the current key signature.
 * @example
 * // 12-EDO: C major scale degrees
 * nthDegreeToPitch("C major", 1)     // ["C", 0]
 * nthDegreeToPitch("C major", 4)     // ["F", 0]
 * // 19-EDO: same scale degrees, 19-EDO frequencies
 * nthDegreeToPitch("C major", 1, 19) // ["C", 0]
 * nthDegreeToPitch("C major", 4, 19) // ["F", 0]
 * // 31-EDO
 * nthDegreeToPitch("C major", 5, 31) // ["G", 0]
 */
var nthDegreeToPitch = (keySignature, scaleDegree, edo) => {
    // Returns note corresponding to scale degree in current key
    // signature. Used for movable solfege.
    const scale = buildScale(keySignature, edo)[0];
    const modeLength = scale.length - 1;

    // Scale degree is specified as do === 1, re === 2, etc., so we need
    // to subtract 1 to make it zero-based.
    scaleDegree = Math.floor(Number(scaleDegree));
    const degree = scaleDegree - 1;

    const octaveOffset = Math.floor(degree / modeLength);
    const index = ((degree % modeLength) + modeLength) % modeLength;

    return [scale[index], octaveOffset];
};

/**
 * Get the relative interval (steps within the current key and mode) based on the
 * position (pitch) in the scale.
 * @function
 * @param {number} interval - The interval value.
 * @param {string} keySignature - The key signature.
 * @param {string} pitch - The pitch (note name).
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     global temperament state is used (legacy behavior).
 * @returns {number} The relative interval value.
 * @example
 * // 12-EDO: interval from E in C major = 4 semitones (E→G#)
 * getInterval(2, "C major", "E")     // 3 (E→F, 1 scale step)
 * // 19-EDO: same scale step, different EDO spacing
 * getInterval(2, "C major", "E", 19) // 2 (E→F in 19-EDO)
 * // 31-EDO
 * getInterval(2, "C major", "E", 31) // 3 (E→F in 31-EDO)
 */
var getInterval = (interval, keySignature, pitch, edo) => {
    // Step size interval based on the position (pitch) in the scale
    const obj = buildScale(keySignature, edo);
    const scale = obj[0];
    const halfSteps = obj[1];

    // In 12-EDO, find a pitch by how it sounds, so a scale that spells a note
    // G♯ still matches the A♭ in PITCHES. Other EDOs keep matching by name. The
    // EDO is worked out as buildScale() does, not from the steps it returns:
    // only an omitted EDO takes the ambient temperament; an explicitly
    // passed invalid value normalises to 12.
    let currentEDO = edo;
    if (currentEDO === undefined) {
        currentEDO = 12;
        if (typeof globalActivity !== "undefined" && globalActivity?.logo?.synth?.inTemperament) {
            currentEDO = getCurrentEDO(globalActivity.logo.synth.inTemperament);
        }
    } else {
        currentEDO = normalizeEDO(currentEDO);
    }
    const is12EDO = currentEDO === 12;

    const keyTonic = keySignature ? keySignatureToMode(keySignature)[0] : null;
    if (currentEDO !== 12 && keyTonic) {
        if (
            (pitch === "C" + FLAT || pitch === "Cb") &&
            keyTonic === "C" + FLAT &&
            scale[0] === "B" + SHARP
        ) {
            pitch = "B" + SHARP;
        } else if (
            (pitch === "F" + FLAT || pitch === "Fb") &&
            keyTonic === "F" + FLAT &&
            scale[0] === "E" + SHARP
        ) {
            pitch = "E" + SHARP;
        }
    }
    const indexInScale = name => {
        const pitchClass = is12EDO ? _notePitchClass(name) : NaN;
        if (Number.isNaN(pitchClass)) {
            // The EDO tables write C♯♯ where 12 EDO writes C𝄪.
            return scale.indexOf(
                name.replaceAll(DOUBLESHARP, SHARP + SHARP).replaceAll(DOUBLEFLAT, FLAT + FLAT)
            );
        }
        return scale.findIndex(note => _notePitchClass(note) === pitchClass);
    };
    // Offet is used in the case that the pitch is not in the current scale.
    // let offset = 0;

    if (SOLFEGENAMES.includes(pitch)) {
        pitch = FIXEDSOLFEGE[pitch];
    }

    // Read ASCII accidentals ("Bb", "F#") as ♭ and ♯ first, so those pitches go
    // through the same search, including the step to a nearby note in the scale.
    if (pitch in BTOFLAT) {
        pitch = BTOFLAT[pitch];
    } else if (pitch in STOSHARP) {
        pitch = STOSHARP[pitch];
    }

    // A name that PITCHES and PITCHES2 don't list (F𝄪, Fx, A♭♭, E♯, ...) is replaced by the
    // PITCHES name that sounds the same, so a pitch outside the scale can still step to it.
    if (is12EDO && !PITCHES.includes(pitch) && !PITCHES2.includes(pitch)) {
        const pitchClass = _notePitchClass(pitch);
        if (!Number.isNaN(pitchClass)) {
            pitch = PITCHES[pitchClass];
        }
    }

    let ii;
    if (indexInScale(pitch) !== -1) {
        ii = indexInScale(pitch);
    } else {
        ii = indexInScale(pitch);
        if (ii === -1) {
            if (pitch in EQUIVALENTFLATS) {
                ii = indexInScale(EQUIVALENTFLATS[pitch]);
            }
        }

        if (ii === -1) {
            if (pitch in EQUIVALENTSHARPS) {
                ii = indexInScale(EQUIVALENTSHARPS[pitch]);
            }
        }

        if (ii === -1) {
            if (pitch in EQUIVALENTNATURALS) {
                ii = indexInScale(EQUIVALENTNATURALS[pitch]);
            }
        }

        let counter = 0;
        if (ii === -1) {
            // Pitch is not in the consonant scale of this key, so we need to
            // shift up or down for a close match, step up or down, and then
            // compensate for the shift.
            if (PITCHES.includes(pitch)) {
                while (indexInScale(pitch) === -1) {
                    counter += 1;
                    if (counter > 24) {
                        break;
                    }
                    let i = PITCHES.indexOf(pitch);
                    if (interval > 0) {
                        i += 1;
                        pitch = PITCHES[i % PITCHES.length];
                        // offset -= 1;
                    } else {
                        i -= 1;
                        if (i < 0) {
                            i += PITCHES.length;
                        }
                        pitch = PITCHES[i];
                        // offset += 1;
                    }
                }

                ii = indexInScale(pitch);
            } else {
                if (PITCHES2.includes(pitch)) {
                    while (indexInScale(pitch) === -1) {
                        counter += 1;
                        if (counter > 24) {
                            break;
                        }
                        let i = PITCHES2.indexOf(pitch);
                        if (interval > 0) {
                            i += 1;
                            pitch = PITCHES2[i % PITCHES2.length];
                            // offset -= 1;
                        } else {
                            i -= 1;
                            if (i < 0) {
                                i += PITCHES2.length;
                            }
                            pitch = PITCHES2[i];
                            // offset += 1;
                        }
                    }

                    ii = indexInScale(pitch);
                } else {
                    // Should never happen.

                    console.debug(pitch + " not found");
                    return 0;
                }
            }
        }
    }

    // What do we do with the offset? Is it ignored? Or does it count
    // as one step in the interval?

    let j = 0;
    if (interval === 0) {
        return 0;
    } else if (interval > 0) {
        for (let k = 0; k < interval; k++) {
            j += halfSteps[(ii + k) % halfSteps.length];
        }
        return j;
    } else {
        for (let k = 0; k > interval; k--) {
            let z = (ii + k - 1) % halfSteps.length;
            while (z < 0) {
                z += halfSteps.length;
            }
            j -= halfSteps[z];
        }
        return j;
    }
};

/**
 * Calculate the frequency based on pitch, octave, cents, and key signature.
 * @function
 * @param {string} pitch - The pitch of the note.
 * @param {number} octave - The octave of the note.
 * @param {number} cents - The cents to adjust the frequency.
 * @param {string} keySignature - The key signature.
 * @param {string} [temperament="equal"] - The temperament to use.
 * @returns {number} The calculated frequency.
 */
var pitchToFrequency = (pitch, octave, cents, keySignature, temperament) => {
    const currentEDO = getCurrentEDO(temperament);
    const t = getTemperament(temperament);
    const powerBase =
        typeof getEffectiveOctaveRatio === "function"
            ? getEffectiveOctaveRatio(t || temperament)
            : t && Number.isFinite(Number(t.octaveRatio))
              ? Number(t.octaveRatio)
              : 2;

    if (t && !t.isEDO && t.noteLabels && t.ratios) {
        let noteIdx = t.noteLabels.indexOf(pitch);
        if (noteIdx === -1) {
            // The labels are not spelled like the notes that reach here: Just Intonation and
            // Pythagorean write sharps as "C#" and have no flats, while notes arrive as "C♯"
            // and "D♭". Match the same spelling in either notation first (the meantones label
            // C♯ and D♭ as different pitches), then, in a 12-note table, the one label that
            // sounds the same, which is how the synth resolves a D♭ there. Without this the
            // note fell through to the 12-EDO formula below.
            const pitchClass = _notePitchClass(pitch);
            noteIdx = t.noteLabels.findIndex(
                label => label[0] === pitch[0] && _notePitchClass(label) === pitchClass
            );
            if (noteIdx === -1 && t.noteLabels.length === 12) {
                noteIdx = t.noteLabels.findIndex(label => _notePitchClass(label) === pitchClass);
                // A spelling that crosses C lands in the next or previous octave of the table:
                // B♯4 is C5 and C♭4 is B3.
                const letter = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[pitch[0]];
                if (noteIdx !== -1 && letter !== undefined) {
                    octave += Math.floor((letter + ((pitchClass - letter + 18) % 12) - 6) / 12);
                }
            }
        }
        if (noteIdx !== -1) {
            const aIdx = t.noteLabels.indexOf("A");
            const baseRefFreq = A0 / t.ratios[aIdx];
            let freq = baseRefFreq * t.ratios[noteIdx] * Math.pow(powerBase, octave);
            if (cents !== 0) {
                freq *= Math.pow(powerBase, cents / 1200);
            }
            return freq;
        }
    } else if (t && !t.isEDO) {
        // Editor-saved / numeric-entry custom tables store `[ratio, label, refOctave]`
        // keyed by pitch index rather than `noteLabels` and `ratios` arrays.
        const entries = Object.keys(t)
            .filter(key => /^\d+$/.test(key) && Array.isArray(t[key]))
            .sort((a, b) => Number(a) - Number(b))
            .map(key => t[key])
            .filter(
                entry =>
                    typeof entry[0] === "number" &&
                    Number.isFinite(entry[0]) &&
                    entry[0] > 0 &&
                    typeof entry[1] === "string"
            );
        if (entries.length > 0) {
            const stripCents = name => name.replace(/\(.*\)/, "").trim();
            const cleanPitch = stripCents(pitch);
            const pitchClass = _notePitchClass(cleanPitch);
            let resolvedOctave = octave;
            let matched = entries.find(
                entry =>
                    stripCents(entry[1])[0] === cleanPitch[0] &&
                    _notePitchClass(stripCents(entry[1])) === pitchClass
            );
            if (!matched && !Number.isNaN(pitchClass)) {
                matched = entries.find(
                    entry => _notePitchClass(stripCents(entry[1])) === pitchClass
                );
                const letter = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[cleanPitch[0]];
                if (matched && entries.length === 12 && letter !== undefined) {
                    resolvedOctave += Math.floor(
                        (letter + ((pitchClass - letter + 18) % 12) - 6) / 12
                    );
                }
            }
            if (matched) {
                const refEntry = entries[0];
                const refName = stripCents(refEntry[1]);
                const refOctave = typeof refEntry[2] === "number" ? refEntry[2] : 4;
                const refBaseFreq = pitchToFrequency(refName, refOctave, 0, keySignature, "equal");
                const entryOctave = typeof matched[2] === "number" ? matched[2] : refOctave;
                let freq =
                    refBaseFreq *
                    (matched[0] / refEntry[0]) *
                    Math.pow(powerBase, resolvedOctave - entryOctave);
                if (cents !== 0) {
                    freq *= Math.pow(powerBase, cents / 1200);
                }
                return freq;
            }
        }
    }

    const pitchNumber = pitchToNumber(pitch, octave, keySignature, temperament);

    // Unified stretched-octave powerBase and engine getOctaveRatio: generalizes base 2 to dynamic powerBase.
    // Frequency = A0 * powerBase^(pitchNumber / currentEDO)
    // With cents offset: Frequency = A0 * powerBase^(pitchNumber / currentEDO + cents / 1200),
    // computed in hundredths of a step. A cent is 1/1200 of the octave in every temperament
    // (it is what frequencyToPitch returns and what the ratio tables above add), so it is
    // 12 / currentEDO hundredths of a step. Taking the cents as hundredths of a step played
    // them at 12 / currentEDO of their size outside 12 EDO.
    // Example (base 2): 19-EDO, A4 (pitchNumber=76), 0 cents → 27.5 * 2^(76/19) = 440 Hz
    // Example (base 2): 19-EDO, A4 + 50 cents → 440 * 2^(50/1200) ≈ 452.9 Hz
    // Example (stretched): powerBase=2.01, scales exactly with the stretched interval space.
    if (cents === 0) {
        return A0 * Math.pow(powerBase, 1 / currentEDO) ** pitchNumber;
    } else {
        const stepHundredths = currentEDO === 12 ? cents : (cents * currentEDO) / 12;
        return (
            A0 * Math.pow(powerBase, 1 / (currentEDO * 100)) ** (pitchNumber * 100 + stepHundredths)
        );
    }
};

/**
 * Convert a note string to frequency based on the key signature.
 * @function
 * @param {string} note - The note string.
 * @param {string} keySignature - The key signature.
 * @returns {number} The calculated frequency.
 */
var noteToFrequency = (note, keySignature, temperament) => {
    const obj = noteToPitchOctave(note);
    return pitchToFrequency(obj[0], obj[1], 0, keySignature, temperament);
};

/**
 * Compute the equal-temperament frequency of a target pitch string used by
 * the sampler tuner.
 *
 * Accepts notes in the form `<letter><accidental?><octave>` where the
 * accidental is one of `#`, `b`, `##`, `bb`, `♯`, `♭`, `𝄪`, `𝄫`, `x`, or `*`,
 * and the octave is a (signed) integer. Examples: `"C4"`, `"Bb4"`,
 * `"C##5"`, `"D𝄫3"`.
 *
 * @function
 * @param {string} noteWithOctave - The target pitch including its octave.
 * @param {string} [temperament="equal"] - The temperament to use.
 * @returns {number} Frequency in Hz, or `NaN` if the input cannot be parsed.
 */
var computeTargetPitchFrequency = (noteWithOctave, temperament) => {
    if (typeof noteWithOctave !== "string" || noteWithOctave.length < 2) {
        return NaN;
    }
    const match = noteWithOctave.match(
        /^((?:[a-g]|do|re|mi|fa|sol|la|ti|si|ut|sa|ga|ma|pa|dha|ni)(?:##|bb|[#b♯♭𝄪𝄫x*♮])?)(-?\d+)$/iu
    );
    if (!match) {
        return NaN;
    }
    const pitch = match[1].replace(/♮/gu, "");
    const octave = parseInt(match[2], 10);
    const freq = pitchToFrequency(pitch, octave, 0, "C major", temperament || "equal");
    return typeof freq === "number" && isFinite(freq) && freq > 0 ? freq : NaN;
};

/**
 * Convert a note to its solfege representation.
 * @function
 * @param {string} note - The note to convert.
 * @param {string} keySignature - The key signature.
 * @param {boolean} movable - Indicates if movable do is present.
 * @param {string} temperament - The temperament used for pitch calculation.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     temperament's EDO (and the global temperament state for the scale
 *     builder) is used (legacy behavior).
 * @returns {string} The solfege representation.
 * @example
 * // 12-EDO: C major
 * getSolfege("E", "C major", true, "equal")     // "mi"
 * // 19-EDO: same solfege names, different frequencies
 * getSolfege("E", "C major", true, "equal", 19) // "mi"
 * // 31-EDO
 * getSolfege("G", "C major", true, "equal", 31) // "sol"
 */
var getSolfege = (note, keySignature, movable, temperament, edo) => {
    if (typeof note === "string" && note.length > 0) {
        const cap = note.charAt(0).toUpperCase() + note.slice(1);
        const normalized = cap.replaceAll("#", SHARP).replaceAll("b", FLAT);
        if (SOLFEGECONVERSIONTABLE[normalized] !== undefined) {
            note = normalized;
        }
    }

    if (noteIsSolfege(note)) {
        return note;
    }

    if (movable && keySignature) {
        // Normalise before any chromatic math: buildScale already
        // falls back to a 12-EDO scale for a bad EDO, but an
        // unnormalised Infinity here made the chromatic modulo below
        // produce NaN and then throw on the missing solfege entry.
        // Only an omitted EDO takes the temperament's EDO; an
        // explicitly passed invalid value (0, NaN, Infinity, ...) is
        // the documented 12 fallback, not the ambient temperament.
        let currentEDO = edo;
        if (currentEDO === undefined) {
            currentEDO = getCurrentEDO(temperament);
        } else {
            currentEDO = normalizeEDO(currentEDO);
        }
        const scaleResult = buildScale(keySignature, currentEDO);
        if (!scaleResult) return SOLFEGECONVERSIONTABLE[note];

        const scale = scaleResult[0];
        let index = scale.indexOf(note);

        // 2) in 12-EDO, an enharmonic spelling of a scale note (D♯ for E♭).
        // Not for modes with more than 7 notes (chromatic, octatonic): there a
        // match would map onto the 7 diatonic syllables and give a wrong pitch.
        if (index === -1 && currentEDO === 12 && scale.length - 1 <= 7) {
            const pitchClass = _notePitchClass(note);
            index = scale.slice(0, -1).findIndex(n => _notePitchClass(n) === pitchClass);
        }
        // Modes with fewer than 7 notes: use the same solfege that
        // getNoteFromSolfege resolves, so display and input agree.
        if (index !== -1 && currentEDO === 12 && scale.length - 1 < 7) {
            const halfSteps = scaleResult[1];
            let offset = 0;
            for (let i = 0; i < index; i++) {
                offset += halfSteps[i];
            }
            return getScaleAndHalfSteps(keySignature)[1][offset];
        }

        const mode = Array.isArray(keySignature)
            ? keySignature[1].toLowerCase()
            : keySignatureToMode(keySignature)[1];
        const tonicDegree = Object.prototype.hasOwnProperty.call(MOVABLE_TONIC_DEGREE, mode)
            ? MOVABLE_TONIC_DEGREE[mode]
            : 0;

        // diatonic note
        if (index !== -1 && index < SOLFEGENAMES.length) {
            return SOLFEGENAMES[(index + tonicDegree) % 7].toLowerCase();
        }

        // 4) chromatic fallback (interval based)
        const tonic = scale[0];
        // pitchToNumber measures in the temperament's EDO, so when an
        // explicitly invalid EDO fell back to 12 above while the
        // temperament still names a non-12 EDO (e.g. "equal19"), the
        // interval must still be measured in the resolved 12-EDO —
        // otherwise D-flat is counted as two steps above the tonic
        // instead of one and maps to the wrong syllable.
        const pitchTemperament =
            currentEDO === 12 && getCurrentEDO(temperament) !== 12 ? "equal" : temperament;
        const tonicPitch = pitchToNumber(tonic, 4, keySignature, pitchTemperament);
        const notePitch = pitchToNumber(note, 4, keySignature, pitchTemperament);

        // semitones from tonic (EDO-aware)
        let semitones = (((notePitch - tonicPitch) % currentEDO) + currentEDO) % currentEDO;

        if (tonicDegree > 0) {
            // Shift so the tonic lands on its syllable (e.g. la for minor);
            // the relative major is (12 - tonicSemitones) up in 12-EDO terms.
            const tonicSemitones = [0, 2, 4, 5, 7, 9, 11][tonicDegree];
            const relativeMajorSteps = Math.round(((12 - tonicSemitones) * currentEDO) / 12);
            semitones = (semitones + currentEDO - relativeMajorSteps) % currentEDO;
        }

        // Map EDO semitones to nearest 12-tone CHROMATIC_SOLFEGE index
        const chromaticSize = CHROMATIC_SOLFEGE.length;
        const solfegeIndex = Math.round((semitones * chromaticSize) / currentEDO) % chromaticSize;
        return CHROMATIC_SOLFEGE[solfegeIndex].toLowerCase();
    }

    // The table only spells single accidentals; a name it lacks (B𝄫) stays a name.
    return SOLFEGECONVERSIONTABLE[note] ?? note;
};

var MusicUtilsBuildScale = {
    _notePitchClass,
    _respellInEdo,
    _stretchHitsNaturals,
    _namesAreMeantone,
    getNonEDOFrequency,
    buildScale,
    _getStepSize,
    getModeLength,
    scaleDegreeToPitchMapping,
    nthDegreeToPitch,
    getInterval,
    pitchToFrequency,
    noteToFrequency,
    computeTargetPitchFrequency,
    getSolfege
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicUtilsBuildScale;
}

if (typeof window !== "undefined") {
    window.MusicUtilsBuildScale = MusicUtilsBuildScale;
}
