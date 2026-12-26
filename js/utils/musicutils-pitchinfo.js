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

   globalActivity, INVALIDPITCH
 */

/*
   exported

   getStepSizeUp, getStepSizeDown, getPitchInfo, MusicUtilsPitchInfo
 */

// var, not const or let: a hoisted var in musicutils.js cannot redeclare a top-level const or let.

if (typeof module !== "undefined" && module.exports) {
    var MusicUtilsConstants =
        (typeof window !== "undefined" && window.MusicUtilsConstants) ||
        (typeof require !== "undefined" ? require("./musicutils-constants") : {});
    var {
        SHARP,
        FLAT,
        DOUBLESHARP,
        NOTESSHARP,
        DOUBLEFLAT,
        NOTESFLAT,
        EQUIVALENTFLATS,
        EQUIVALENTSHARPS,
        SOLFEGENAMES,
        YSTAFFNOTEHEIGHT,
        YSTAFFOCTAVEHEIGHT
    } = MusicUtilsConstants;
    var MusicUtilsI18n =
        (typeof window !== "undefined" && window.MusicUtilsI18n) ||
        (typeof require !== "undefined" ? require("./musicutils-i18n") : {});
    var { SOLFEGECONVERSIONTABLE } = MusicUtilsI18n;
    var MusicUtilsTemperament =
        (typeof window !== "undefined" && window.MusicUtilsTemperament) ||
        (typeof require !== "undefined" ? require("./musicutils-temperament") : {});
    var { getCurrentEDO, generateNoteNames, getTemperament, isTrueEDO, isCustomTemperament } =
        MusicUtilsTemperament;
    var MusicUtilsPitch =
        (typeof window !== "undefined" && window.MusicUtilsPitch) ||
        (typeof require !== "undefined" ? require("./musicutils-pitch") : {});
    var { _parse_pitch_string, _calculate_pitch_number, frequencyToPitch, ratioTableOctaveShift } =
        MusicUtilsPitch;
    var MusicUtilsPitchScale =
        (typeof window !== "undefined" && window.MusicUtilsPitchScale) ||
        (typeof require !== "undefined" ? require("./musicutils-pitchscale") : {});
    var { pitchToNumber } = MusicUtilsPitchScale;
    var MusicUtilsBuildScale =
        (typeof window !== "undefined" && window.MusicUtilsBuildScale) ||
        (typeof require !== "undefined" ? require("./musicutils-buildscale") : {});
    var {
        _getStepSize,
        _notePitchClass,
        buildScale,
        scaleDegreeToPitchMapping,
        computeTargetPitchFrequency
    } = MusicUtilsBuildScale;
}

if (typeof window !== "undefined") {
    window.computeTargetPitchFrequency = computeTargetPitchFrequency;
}

/**
 * Get the step size (number of half-steps) to the next note in the upward direction.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {string} pitch - The pitch (note name).
 * @param {number} transposition - The transposition value.
 * @param {string} temperament - The temperament used for pitch calculation.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     temperament's own EDO is used (legacy behavior).
 * @returns {number} The step size in half-steps.
 */
var getStepSizeUp = (keySignature, pitch, transposition, temperament, edo) => {
    return _getStepSize(keySignature, pitch, "up", transposition, temperament, edo);
};

/**
 * Get the step size (number of half-steps) to the next note in the downward direction.
 * @function
 * @param {string} keySignature - The key signature.
 * @param {string} pitch - The pitch (note name).
 * @param {number} transposition - The transposition value.
 * @param {string} temperament - The temperament used for pitch calculation.
 * @param {number} [edo] - Number of steps per octave. When omitted, the
 *     temperament's own EDO is used (legacy behavior).
 * @returns {number} The step size in half-steps.
 */
var getStepSizeDown = (keySignature, pitch, transposition, temperament, edo) => {
    return _getStepSize(keySignature, pitch, "down", transposition, temperament, edo);
};

/**
 * Get pitch information based on the note or pitch provided.
 * @function
 * @param {string|number|Object} activity - Activity object or note/pitch (1-arg case).
 * @param {string} [type] - The type of pitch info to return (4-arg case).
 * @param {string|number} [currentNote] - The current note (4-arg case).
 * @param {Object} [tur] - The turtle object (4-arg case).
 * @returns {Object|string} If called with one argument, returns { name, octave, pitchNumber }. Otherwise returns legacy values.
 */
var getPitchInfo = function (activity, type, currentNote, tur) {
    // Determine temperament
    let temperament = "equal";
    if (arguments.length === 1) {
        // 1-arg case: try to get from global activity
        if (typeof globalActivity !== "undefined" && globalActivity?.logo?.synth?.inTemperament) {
            temperament = globalActivity.logo.synth.inTemperament;
        }
    } else if (arguments.length === 4 && activity?.logo?.synth?.inTemperament) {
        // 4-arg case: get from activity
        temperament = activity.logo.synth.inTemperament;
    }

    if (arguments.length === 1) {
        const noteOrPitch = activity;
        let name, octave, pitchNumber;

        if (typeof noteOrPitch === "number") {
            if (!Number.isInteger(noteOrPitch) || noteOrPitch < 0) {
                return { name: null, octave: null, pitchNumber: INVALIDPITCH };
            }
            const currentEDO = getCurrentEDO(temperament);
            pitchNumber = noteOrPitch;
            octave = Math.floor(pitchNumber / currentEDO) - 1;
            const edoNames = generateNoteNames(currentEDO);
            name = edoNames[pitchNumber % currentEDO];
        } else if (typeof noteOrPitch === "string") {
            [name, octave] = _parse_pitch_string(noteOrPitch);
            pitchNumber = _calculate_pitch_number(name, octave, 0, temperament);
        } else {
            return INVALIDPITCH;
        }

        if (pitchNumber === INVALIDPITCH || typeof name !== "string") {
            return { name: null, octave: null, pitchNumber: INVALIDPITCH };
        }

        return {
            name: name.replaceAll(SHARP, "#").replaceAll(FLAT, "b"),
            octave: parseInt(octave, 10),
            pitchNumber: pitchNumber
        };
    }

    // Legacy behavior for 4 arguments
    let pitch;
    let octave;
    let obj;
    let cents;
    if (Number(currentNote)) {
        // If it is a frequency, convert it to a pitch/octave.
        obj = frequencyToPitch(currentNote);
        pitch = obj[0];
        octave = obj[1];
        cents = obj[2];
    } else {
        // Turn the note into pitch and octave.
        [pitch, octave] = _parse_pitch_string(currentNote);
    }
    // Remap double sharps/double flats. B𝄪 and C𝄫 cross the B/C boundary, so the octave
    // moves with the name (B𝄪4 is C♯5, C𝄫4 is B♭3).
    if (getCurrentEDO(temperament) !== 12) {
        // Outside 12 EDO a double sharp is a step of its own (31 EDO has C♯♯ between C♯
        // and D♭♭), which the name tables write as two signs. The 12-EDO enharmonic
        // turned C♯♯ into D.
        pitch = pitch.replace(DOUBLESHARP, SHARP + SHARP).replace(DOUBLEFLAT, FLAT + FLAT);
        // 19 EDO has no name for it, so take the name two steps from the letter (C♯♯ is D♭).
        const names =
            getTemperament(temperament)?.noteLabels ??
            generateNoteNames(getCurrentEDO(temperament));
        const letter = names.indexOf(pitch[0]);
        const doubled = [SHARP + SHARP, FLAT + FLAT].includes(pitch.slice(1));
        if (doubled && letter !== -1 && !names.includes(pitch)) {
            const position = letter + (pitch[1] === SHARP ? 2 : -2);
            const octaveShift = Math.floor(position / names.length);
            pitch = names[position - octaveShift * names.length];
            octave = Number(octave) + octaveShift;
        }
    } else if (pitch.includes(DOUBLESHARP)) {
        pitch = pitch.replace(DOUBLESHARP, "");
        if (pitch === "B") {
            pitch = "C" + SHARP;
            octave = Number(octave) + 1;
        } else {
            pitch = NOTESSHARP[NOTESSHARP.indexOf(pitch) + 2];
        }
    } else if (pitch.includes(DOUBLEFLAT)) {
        pitch = pitch.replace(DOUBLEFLAT, "");
        if (pitch === "C") {
            pitch = "B" + FLAT;
            octave = Number(octave) - 1;
        } else {
            pitch = NOTESFLAT[NOTESFLAT.indexOf(pitch) - 2];
        }
    }
    // Map the pitch to the current scale: an off-scale spelling whose enharmonic is in the
    // scale takes that spelling (A♯ is B♭ in F major). One whose enharmonic is off the scale
    // too keeps the spelling it was given; swapping it anyway turned E♭ in F major into D♯.
    pitch = pitch.replaceAll("#", SHARP).replaceAll("b", FLAT);
    const playedPitch = pitch;
    if (getCurrentEDO(temperament) === 12) {
        const scale = buildScale(tur.singer.keySignature)[0];
        if (!scale.includes(pitch)) {
            const enharmonic =
                pitch in EQUIVALENTFLATS ? EQUIVALENTFLATS[pitch] : EQUIVALENTSHARPS[pitch];
            if (enharmonic !== undefined && scale.includes(enharmonic)) {
                pitch = enharmonic;
            }
        }
    }
    // The degree of a note goes by how it sounds: F is the E♯ of C♯ major pentatonic, B the
    // C♭ of D♭ minor pentatonic. Other EDOs match by name.
    const getScaleIndex = () => {
        const scale = buildScale(tur.singer.keySignature)[0];
        const index = scale.indexOf(pitch);
        if (index !== -1 || getCurrentEDO(temperament) !== 12) {
            return index;
        }
        const pitchClass = _notePitchClass(pitch);
        return scale.findIndex(note => _notePitchClass(note) === pitchClass);
    };
    // The note as the scale spells it. Modes with more than seven notes have no letter per
    // degree to respell to.
    const getScalePitch = () => {
        const scale = buildScale(tur.singer.keySignature)[0];
        const index = getScaleIndex();
        return index !== -1 && scale.length <= 8 ? scale[index] : pitch;
    };

    // A temperament with a table of notes (just intonation, the meantones) plays pitch
    // number n as the nth note of its table above the starting pitch, whatever the offset
    // (numberToPitch), so its pitch numbers and pitch classes count along that table.
    const table = (() => {
        const t = getTemperament(temperament);
        if (!t || !t.noteLabels || isTrueEDO(temperament) || isCustomTemperament(temperament)) {
            return null;
        }
        const written = name => name.charAt(0) + name.slice(1).replace(/#/g, SHARP);
        const labels = t.noteLabels.map(written);
        let index = labels.indexOf(playedPitch);
        let tableOctave = Number(octave);
        if (index !== -1 && Array.isArray(t.ratios)) {
            // numberToPitch writes a C♭ at the top of a row in the octave above the row.
            tableOctave -= ratioTableOctaveShift(labels[index], t.ratios[index]);
        }
        if (index === -1 && labels.length === 12) {
            // Tables with only sharps play B♭ as A♯, and C♭ as the B of the octave below.
            const pitchClass = _notePitchClass(playedPitch);
            index = labels.findIndex(label => _notePitchClass(label) === pitchClass);
            tableOctave += { ["C" + FLAT]: -1, ["B" + SHARP]: 1 }[playedPitch] ?? 0;
        }
        if (index === -1) {
            return null;
        }
        const start = String(activity?.logo?.synth?.startingPitch || "C4");
        const startOctave = start.match(/(-?\d+)$/);
        const startName = startOctave ? start.slice(0, -startOctave[1].length) : start;
        return {
            steps: labels.length,
            index,
            octave: tableOctave,
            c: Math.max(labels.indexOf("C"), 0),
            start: Math.max(labels.indexOf(written(startName).replace(/b/g, FLAT)), 0),
            startOctave: startOctave ? Number(startOctave[1]) : 4
        };
    })();

    try {
        switch (type) {
            case "alphabet":
                return pitch;
            case "alphabet class":
            case "letter class":
                return pitch[0];
            case "solfege syllable":
            case "solfege class": {
                let syllable;
                if (tur.singer.movable === false) {
                    syllable = SOLFEGECONVERSIONTABLE[pitch];
                    // The table has no E♯, F♭ or C♯♯ (31 EDO), so build those from the letter.
                    if (
                        syllable === undefined &&
                        "CDEFGAB".includes(pitch[0]) &&
                        [SHARP, FLAT, SHARP + SHARP, FLAT + FLAT].includes(pitch.slice(1))
                    ) {
                        syllable = SOLFEGECONVERSIONTABLE[pitch[0]] + pitch.slice(1);
                    }
                } else {
                    const index = getScaleIndex();
                    if (index !== -1 && index < SOLFEGENAMES.length) {
                        syllable = SOLFEGENAMES[index];
                    } else {
                        // A note outside the key, or past the seventh note of a longer scale,
                        // takes its scale degree plus the accidental. Modes without that
                        // letter fall back to the major scale of the tonic.
                        let degree = scaleDegreeToPitchMapping(
                            tur.singer.keySignature,
                            null,
                            false,
                            getScalePitch()
                        );
                        if (degree.length === 0) {
                            degree = scaleDegreeToPitchMapping(
                                tur.singer.keySignature,
                                null,
                                true,
                                getScalePitch()
                            );
                        }
                        if (degree.length > 0) {
                            const accidental = [SHARP, FLAT, DOUBLESHARP, DOUBLEFLAT].includes(
                                degree[1]
                            )
                                ? degree[1]
                                : "";
                            syllable = SOLFEGENAMES[degree[0] - 1] + accidental;
                        }
                    }
                }
                if (syllable !== undefined && type === "solfege class") {
                    // Remove sharps and flats.
                    return syllable
                        .replace(DOUBLESHARP, "")
                        .replace(DOUBLEFLAT, "")
                        .replaceAll(SHARP, "")
                        .replaceAll(FLAT, "");
                }
                return syllable;
            }
            case "pitch class": {
                // Steps above the C of the note's octave, counted in the temperament the
                // note plays in. Measuring in 12-EDO and reducing by the temperament's
                // step count mixed the two: in 19 EDO, C was 17 and E was 2.
                const steps = table ? table.steps : getCurrentEDO(temperament);
                const fromC = table
                    ? table.index - table.c
                    : pitchToNumber(pitch, octave, tur.singer.keySignature, temperament) -
                      pitchToNumber("C", octave, "C major", temperament);
                return ((fromC % steps) + steps) % steps;
            }
            case "scalar class":
                return scaleDegreeToPitchMapping(
                    tur.singer.keySignature,
                    null,
                    tur.singer.movable,
                    getScalePitch()
                )[0];
            case "scale degree":
                obj = scaleDegreeToPitchMapping(
                    tur.singer.keySignature,
                    null,
                    tur.singer.movable,
                    getScalePitch()
                );
                return (obj[0] ?? "") + (obj[1] ?? "");
            case "nth degree":
                return getScaleIndex();
            case "staff y": {
                // B♯ and C♭ sit where they sound, on the C above and the B below.
                let letter = pitch[0];
                let staffOctave = Number(octave);
                if (pitch === "B" + SHARP) {
                    letter = "C";
                    staffOctave += 1;
                } else if (pitch === "C" + FLAT) {
                    letter = "B";
                    staffOctave -= 1;
                }
                // These numbers are in relation to the staff artwork.
                return (
                    ["C", "D", "E", "F", "G", "A", "B"].indexOf(letter) * YSTAFFNOTEHEIGHT +
                    (staffOctave - 4) * YSTAFFOCTAVEHEIGHT
                );
            }
            case "pitch number":
                // The number Pitch Number plays this note at, so that the two agree: C4 is
                // 0 with the default offset. _calculate_pitch_number counts C4 as 60, which
                // made it 21 here.
                if (!isCustomTemperament(temperament) && !/^[A-G][♯♭]*$/.test(pitch)) {
                    return INVALIDPITCH;
                }
                if (table) {
                    // Like numberToPitch, the octave changes at C, not at the starting pitch.
                    return (
                        (table.octave - table.startOctave) * table.steps + table.index - table.start
                    );
                }
                return (
                    pitchToNumber(pitch, octave, tur.singer.keySignature, temperament) -
                    (tur?.singer?.pitchNumberOffset || 0)
                );
            case "pitch in hertz":
                // This function ignores cents.
                return activity.logo.synth._getFrequency(
                    pitch + octave,
                    activity.logo.synth.changeInTemperament
                );
            case "pitch to color":
                // By sound, so E♯, F♭ and C♭ take the colors of F, E and B.
                return (_notePitchClass(pitch) || 0) * 8.33;
            case "pitch to shade":
                // B♯ and C♭ sound in the next and previous octave (B♯4 is C5, C♭4 is B3).
                if (pitch === "B" + SHARP) {
                    return (Number(octave) + 1) * 12.5;
                } else if (pitch === "C" + FLAT) {
                    return (Number(octave) - 1) * 12.5;
                }
                return octave * 12.5;
            default:
                return "__INVALID_INPUT__";
        }
    } catch {
        console.debug("Waiting for note to play");
    }
};

var MusicUtilsPitchInfo = {
    getStepSizeUp,
    getStepSizeDown,
    getPitchInfo
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicUtilsPitchInfo;
}

if (typeof window !== "undefined") {
    window.MusicUtilsPitchInfo = MusicUtilsPitchInfo;
}
