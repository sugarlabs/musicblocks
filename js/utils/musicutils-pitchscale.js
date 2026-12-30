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

   NOTESYMBOLS, keySignatureToMode, getScaleAndHalfSteps,
   getSharpFlatPreference, pitchToNumber, getNoteFromInterval, numberToPitch,
   getNoteFromSolfege, getNote, transposeInRatioTable, MusicUtilsPitchScale
 */

// var, not const or let: a hoisted var in musicutils.js cannot redeclare a top-level const or let.

if (typeof module !== "undefined" && module.exports) {
    var MusicUtilsConstants =
        (typeof window !== "undefined" && window.MusicUtilsConstants) ||
        (typeof require !== "undefined" ? require("./musicutils-constants") : {});
    var {
        MAQAMTABLE,
        BTOFLAT,
        STOSHARP,
        FLAT,
        SHARP,
        SOLFEGENAMES1,
        NOTESSHARP,
        NOTESFLAT,
        EXTRATRANSPOSITIONS,
        SOLFEGENAMES,
        SOLFMAPPER,
        SHARPPREFERENCE,
        FLATPREFERENCE,
        DOUBLEFLAT,
        DOUBLESHARP,
        PITCHES2,
        PITCHES,
        INTERVALVALUES,
        INTERVAL_ALIASES,
        SOLFNOTES,
        NOTESFLAT2,
        EQUIVALENTFLATS,
        EQUIVALENTSHARPS,
        EQUIVALENTNATURALS,
        FIXEDSOLFEGE,
        LETTER_SEMITONES
    } = MusicUtilsConstants;
    var MusicUtilsI18n =
        (typeof window !== "undefined" && window.MusicUtilsI18n) ||
        (typeof require !== "undefined" ? require("./musicutils-i18n") : {});
    var { FIXEDSOLFEGE1 } = MusicUtilsI18n;
    var MusicUtilsTemperament =
        (typeof window !== "undefined" && window.MusicUtilsTemperament) ||
        (typeof require !== "undefined" ? require("./musicutils-temperament") : {});
    var {
        generateNoteNames,
        getCurrentEDO,
        normalizeEDO,
        getEdoNoteNamePosition,
        isTrueEDO,
        isCustomTemperament,
        TEMPERAMENT,
        PreDefinedTemperaments,
        isEquallyTempered,
        getTemperament
    } = MusicUtilsTemperament;
    var MusicUtilsPitch =
        (typeof window !== "undefined" && window.MusicUtilsPitch) ||
        (typeof require !== "undefined" ? require("./musicutils-pitch") : {});
    var { parseNoteString, numberToPitchSharp, getNumber } = MusicUtilsPitch;
    var MusicUtilsSolfege =
        (typeof window !== "undefined" && window.MusicUtilsSolfege) ||
        (typeof require !== "undefined" ? require("./musicutils-solfege") : {});
    var { splitI18nSolfege } = MusicUtilsSolfege;
    var MusicUtilsModeCore =
        (typeof window !== "undefined" && window.MusicUtilsModeCore) ||
        (typeof require !== "undefined" ? require("./musicutils-modecore") : {});
    var {
        wholeNoteImg,
        halfNoteImg,
        quarterNoteImg,
        eighthNoteImg,
        sixteenthNoteImg,
        thirtysecondNoteImg,
        sixtyfourthNoteImg,
        MUSICALMODES,
        getModePattern,
        modeMapper,
        MOVABLE_TONIC_DEGREE,
        getArticulation,
        getCustomNote
    } = MusicUtilsModeCore;
    var UtilsLogic =
        (typeof window !== "undefined" && window.UtilsLogic) ||
        (typeof require !== "undefined" ? require("./utils-logic") : {});
    var { clampNumber } = UtilsLogic;
}

var NOTESYMBOLS = {
    1: wholeNoteImg,
    2: halfNoteImg,
    4: quarterNoteImg,
    8: eighthNoteImg,
    16: sixteenthNoteImg,
    32: thirtysecondNoteImg,
    64: sixtyfourthNoteImg
};

/**
 * Convert a key signature to mode, returning an array with the key and mode.
 * @function
 * @param {string} keySignature - The key signature string.
 * @returns {Array} An array containing the key and mode.
 */
/**
 * The tonic a Set Key block plays for a letter with a double accidental, which no key
 * signature uses: the same pitch named as a key in NOTESSHARP (for 𝄪) or NOTESFLAT (for 𝄫),
 * e.g. C𝄪 is D and F𝄫 is E♭. Null for anything else.
 * @param {string} name - A tonic such as "C𝄪", "Fbb" or "Gx".
 * @returns {string|null}
 */
var _enharmonicKeyForDoubleAccidental = name => {
    const match = /^([A-G])(𝄪|x|##|♯♯|𝄫|bb|♭♭)$/u.exec(name);
    if (match === null) {
        return null;
    }
    const sharp = ["𝄪", "x", "##", "♯♯"].includes(match[2]);
    const natural = LETTER_SEMITONES[match[1]];
    const pitchClass = (natural + (sharp ? 2 : -2) + 12) % 12;
    return (sharp ? NOTESSHARP : NOTESFLAT)[pitchClass];
};

var keySignatureToMode = keySignature => {
    // Convert from "A Minor" to "A" and "MINOR"
    if (typeof keySignature !== "string" || keySignature.trim() === "") {
        return ["C", "major"];
    }

    // Maqams have special names for certain keys.
    if (keySignature.toLowerCase() in MAQAMTABLE) {
        keySignature = MAQAMTABLE[keySignature.toLowerCase()];
    }

    let parts = keySignature.split(" ");

    // A special case to test: m used for minor.
    let minorMode = false;
    if (parts.length === 1 && parts[0][parts[0].length - 1] === "m") {
        minorMode = true;
        parts[0] = parts[0].slice(0, parts[0].length - 1);
    }

    let key;
    if (parts[0] in BTOFLAT) {
        key = BTOFLAT[parts[0]];
    } else if (parts[0] in STOSHARP) {
        key = STOSHARP[parts[0]];
    } else {
        key = parts[0];
    }

    if (key === "C" + FLAT) {
        parts = keySignature.split(" ");
        key = "C" + FLAT;
    } else if (key === "B" + SHARP) {
        parts = keySignature.split(" ");
        key = "B" + SHARP;
    } else if (key === "F" + FLAT) {
        parts = keySignature.split(" ");
        key = "F" + FLAT;
    } else if (key === "E" + SHARP) {
        // Like B♯, C♭ and F♭: not in NOTESSHARP or NOTESFLAT, so it fell through to the
        // "invalid key" branch below and E♯ major played C major.
        parts = keySignature.split(" ");
        key = "E" + SHARP;
    } else if (_enharmonicKeyForDoubleAccidental(key) !== null) {
        // C𝄪 major used to play C major too.
        key = _enharmonicKeyForDoubleAccidental(key);
    } else if (SOLFEGENAMES1.includes(key)) {
        // This conversion will be a bit iffy depending upon the current mode.

        key = getNote(key, 4, 0, "C Major", false)[0];
    } else if (!NOTESSHARP.includes(key) && !NOTESFLAT.includes(key)) {
        console.debug("Invalid key or missing name; reverting to C.");
        // Is is possible that the key was left out?
        keySignature = "C " + keySignature;
        parts = keySignature.split(" ");
        key = "C";
    }

    if (minorMode) {
        return [key, "natural minor"];
    }

    // Reassemble remaining parts to get mode name
    let mode = "";
    for (let i = 1; i < parts.length; i++) {
        if (parts[i] !== "") {
            if (mode === "") {
                mode = parts[i];
            } else {
                mode += " " + parts[i];
            }
        }
    }

    if (mode === "") {
        mode = "major";
    }

    // Resolve the mode name case-insensitively. Built-in modes are registered
    // lowercase, but user-defined modes keep their original casing (e.g.
    // "MyMode"), so lowercasing the incoming name would fail the lookup.
    let modeKey = mode;
    if (!(modeKey in MUSICALMODES)) {
        for (const m in MUSICALMODES) {
            if (m.toLowerCase() === mode.toLowerCase()) {
                modeKey = m;
                break;
            }
        }
    }

    if (modeKey in MUSICALMODES) {
        return [key, modeKey];
    } else {
        console.debug("Invalid mode name: " + mode + " reverting to major.");
        return [key, "major"];
    }
};

/**
 * Get the scale and solfege with half-steps for a given key signature.
 * @function
 * @param {string} keySignature - The key signature string.
 * @param {number} [edo] - Number of steps per octave (defaults to 12).
 * @returns {Array} An array containing the scale notes, solfege with half-steps, key signature, and mode.
 */
var getScaleAndHalfSteps = (keySignature, edo = 12) => {
    // Normalise before branching: getModePattern already falls back to
    // the 12-EDO pattern for a bad EDO, but the branch below keys off
    // the raw value, so Infinity or NaN returned the EDO name table
    // where the 12-EDO path returns solfege slots. After normalising,
    // a bad EDO takes exactly the 12-EDO path.
    edo = normalizeEDO(edo);
    // Determine scale and half-step pattern from key signature
    const obj = keySignatureToMode(keySignature);
    let myKeySignature = obj[0];
    const halfSteps = getModePattern(obj[1], edo);

    if (edo !== 12) {
        // EDO-native scale: 12-EDO solfege slots are a 12-EDO-only concept, so
        // the step pattern is returned in the solfege slot for non-12 EDO.
        const edoNames = generateNoteNames(edo);
        if (myKeySignature in EXTRATRANSPOSITIONS) {
            myKeySignature = EXTRATRANSPOSITIONS[myKeySignature][0];
        }
        return [edoNames, halfSteps, myKeySignature, obj[1]];
    }

    const solfege = [];

    if (halfSteps.length === 7) {
        for (let i = 0; i < halfSteps.length; i++) {
            // A degree that shares the pitch of the one before it, which an EDO with
            // fewer steps than degrees produces, gets no slot of its own: both names
            // stand for the same pitch, so the slot is counted from the steps.
            if (halfSteps[i] === 0 && i > 0) {
                continue;
            }
            solfege.push(SOLFEGENAMES[i]);
            for (let j = 1; j < halfSteps[i]; j++) {
                solfege.push("");
            }
        }
    } else if (halfSteps.length > 7) {
        // If there are more than 7 notes, we need to add accidentals.
        for (let i = 0; i < halfSteps.length && i < SOLFMAPPER.length; i++) {
            const mapped = SOLFMAPPER[i];
            if (!solfege.includes(mapped)) {
                solfege.push(mapped);
            } else {
                solfege.push(mapped + SHARP);
            }

            for (let j = 1; j < halfSteps[i]; j++) {
                solfege.push("");
            }
        }
    } else {
        // If there are fewer than 7 notes, choose a solfege based on the mode spacing.
        let n;
        let solf;
        for (let i = 0; i < halfSteps.length; i++) {
            if (solfege.length >= SOLFMAPPER.length) {
                break;
            }
            n = 0;
            solf = SOLFMAPPER[solfege.length];
            // Ensure there are no duplicates without indexing past SOLFMAPPER.
            while (solfege.includes(solf) && solfege.length + n + 1 < SOLFMAPPER.length) {
                n += 1;
                solf = SOLFMAPPER[solfege.length + n];
            }

            solfege.push(solf);

            for (let j = 1; j < halfSteps[i]; j++) {
                solfege.push("");
            }
        }
    }

    let thisScale = NOTESSHARP;
    if (NOTESFLAT.includes(myKeySignature)) {
        thisScale = NOTESFLAT;
    }

    if (myKeySignature in EXTRATRANSPOSITIONS) {
        myKeySignature = EXTRATRANSPOSITIONS[myKeySignature][0];
    }
    return [thisScale, solfege, myKeySignature, obj[1]];
};

/**
 * Get the preference for using sharp, flat, or natural based on the key signature.
 * @function
 * @param {string} keySignature - The key signature.
 * @returns {string} The preference for using sharp, flat, or natural.
 */
var getSharpFlatPreference = keySignature => {
    const obj = keySignatureToMode(keySignature);
    const obj2 = modeMapper(obj[0], obj[1]);
    const ks = obj2[0] + " " + obj2[1];

    if (SHARPPREFERENCE.includes(ks)) {
        return "sharp";
    } else if (FLATPREFERENCE.includes(ks)) {
        return "flat";
    } else {
        return "natural";
    }
};

/**
 * Where a letter with one sharp or flat sits in an EDO name table that leaves it out, for a
 * table that spaces sharps and flats as meantone does (X♯ one chromatic step above X, the
 * step being C→D minus E→F). 19 EDO writes E♯ and B♯ but not F♭ and C♭, which are the
 * same pitches there; the 12-EDO fallback played F♭ as E and C♭ as B instead.
 * @param {Array<string>} edoNames - generateNoteNames(edo).
 * @param {string} name - A letter with one ♯ or ♭, e.g. "F♭".
 * @returns {Array|null} [the table's name for that pitch, octave shift], or null.
 */
var _edoEnharmonicSlot = (edoNames, name) => {
    const match = /^([A-G])([♯♭])$/u.exec(name);
    if (match === null) {
        return null;
    }
    const n = edoNames.length;
    const at = letter => edoNames.indexOf(letter);
    const chromatic = at("D") - at("C") - (at("F") - at("E"));
    if (["C", "D", "E", "F"].some(letter => at(letter) === -1) || chromatic < 1) {
        return null;
    }
    const meantone = ["C", "D", "E", "F", "G", "A", "B"].every(letter => {
        const sharp = at(letter + SHARP);
        const flat = at(letter + FLAT);
        return (
            at(letter) !== -1 &&
            (sharp === -1 || sharp === (at(letter) + chromatic) % n) &&
            (flat === -1 || flat === (at(letter) - chromatic + n) % n)
        );
    });
    if (!meantone) {
        return null;
    }
    const position = at(match[1]) + (match[2] === SHARP ? chromatic : -chromatic);
    const octaveShift = Math.floor(position / n);
    return [edoNames[position - octaveShift * n], octaveShift];
};

/**
 * Convert a pitch, octave, and key signature to a numeric representation.
 * @function
 * @param {string} pitch - The pitch name (e.g., C, D, E).
 * @param {number} octave - The octave number.
 * @param {string} keySignature - The key signature.
 * @param {string} [temperament="equal"] - The temperament to use.
 * @returns {number} The numeric representation of the pitch.
 */
var pitchToNumber = (pitch, octave, keySignature, temperament) => {
    if (typeof pitch !== "string") {
        return 0;
    }
    const currentEDO = getCurrentEDO(temperament);
    // Calculate the pitch index based on pitch and octave.
    if (pitch.toUpperCase() === "R") {
        return 0;
    }
    const originalPitch = pitch;
    const temperamentData = getTemperament(temperament);
    if (
        temperamentData &&
        !isTrueEDO(temperament) &&
        temperamentData.noteLabels &&
        temperamentData.ratios
    ) {
        const normalizedPitch = originalPitch
            .replace(/^([a-g])/, letter => letter.toUpperCase())
            .replaceAll("#", SHARP)
            .replaceAll("b", FLAT);
        const noteIndex = temperamentData.noteLabels.indexOf(normalizedPitch);
        if (noteIndex !== -1) {
            const aIndex = temperamentData.noteLabels.indexOf("A");
            return (
                octave * temperamentData.ratios.length + noteIndex - (aIndex !== -1 ? aIndex : 0)
            );
        }
    }

    // Check for flat, sharp, double flat, or double sharp.
    let transposition = 0;
    if (pitch.length > 1) {
        const doubleFlat = pitch.endsWith("bb")
            ? "bb"
            : pitch.endsWith(FLAT + FLAT)
              ? FLAT + FLAT
              : pitch.endsWith(DOUBLEFLAT)
                ? DOUBLEFLAT
                : null;
        const doubleSharp = pitch.endsWith("##")
            ? "##"
            : pitch.endsWith(SHARP + SHARP)
              ? SHARP + SHARP
              : pitch.endsWith(DOUBLESHARP)
                ? DOUBLESHARP
                : null;

        if (doubleFlat) {
            pitch = pitch.slice(0, -doubleFlat.length);
            transposition -= 2;
        } else if (doubleSharp) {
            pitch = pitch.slice(0, -doubleSharp.length);
            transposition += 2;
        } else if (
            pitch.endsWith("#b") ||
            pitch.endsWith(SHARP + FLAT) ||
            pitch.endsWith("#" + FLAT) ||
            pitch.endsWith(SHARP + "b") ||
            pitch.endsWith("b#") ||
            pitch.endsWith(FLAT + SHARP) ||
            pitch.endsWith("b" + SHARP) ||
            pitch.endsWith(FLAT + "#")
        ) {
            // Mixed sharp+flat cancels out to a natural; this must be checked
            // before the single-accidental checks below, since a mixed suffix
            // also ends in "b" or "#" and would otherwise be caught by those
            // first, stripping only one character instead of both.
            pitch = pitch.slice(0, -2);
        } else {
            const lastOne = pitch.slice(-1);
            if (lastOne === "b" || lastOne === FLAT) {
                pitch = pitch.slice(0, -1);
                transposition -= 1;
            } else if (lastOne === "#" || lastOne === SHARP) {
                pitch = pitch.slice(0, -1);
                transposition += 1;
            } else if (lastOne === "x" || lastOne === "*") {
                pitch = pitch.slice(0, -1);
                transposition += 2;
            }
        }
    }

    // Outside 12 EDO a solfege name is not in the step-name table, and its place in a
    // 12-note octave (sol is 7) used to be counted as steps of the temperament: sol 4
    // was G♯4 in 19 EDO. Name it by the letter it stands for in the key, as 12 EDO
    // does below, keep its own accidental, and count that letter instead.
    if (currentEDO !== 12 && !/^[a-g]$/i.test(pitch)) {
        const obj = getScaleAndHalfSteps(keySignature);
        // A collapsed degree is not in the slot list under its own name, so ask
        // for its degree's position first and fall back to the list.
        const degree = SOLFEGENAMES.indexOf(pitch.toLowerCase());
        let index =
            degree === -1
                ? -1
                : getSolfegeSlot(keySignature, pitch.toLowerCase());
        if (index !== -1 && obj[0][index] === undefined) {
            index = obj[1].indexOf(pitch.toLowerCase());
        }
        if (index === -1) {
            index = obj[1].indexOf(pitch.toLowerCase());
        }
        if (index === -1 && pitch.toLowerCase() in FIXEDSOLFEGE1) {
            index = obj[0].indexOf(FIXEDSOLFEGE1[pitch.toLowerCase()]);
        }
        const letter = index !== -1 ? obj[0][index] : null;
        const net =
            letter === null
                ? null
                : transposition + (letter.length > 1 ? (letter[1] === FLAT ? -1 : 1) : 0);
        if (letter !== null && Math.abs(net) <= 2) {
            // The tables list positions from C, so a key that spells position 11 as C♭
            // (or 0 as B♯) means the letter of the next (or previous) octave.
            const octaveShift = Math.round(
                (index - PITCHES.indexOf("A") - pitchToNumber(letter, 0, "C major", "equal")) / 12
            );
            // One sign for the letter's accidental and the solfege's together (E♭ and ♭
            // make E𝄫): the step tables only know single symbols.
            const signs = { "-2": DOUBLEFLAT, "-1": FLAT, "0": "", "1": SHARP, "2": DOUBLESHARP };
            return pitchToNumber(
                letter[0] + signs[net],
                octave + octaveShift,
                keySignature,
                temperament
            );
        }
    }

    // For EDO > 12, use the EDO-specific name table for ALL pitches
    // (naturals and accidentals alike) so that the A reference is
    // consistent with the table's natural positions.
    if (
        currentEDO !== 12 &&
        !(temperamentData && temperamentData.noteLabels && !isTrueEDO(temperament))
    ) {
        const names = generateNoteNames(currentEDO);
        let aIndex = names.indexOf("A");
        if (aIndex === -1) {
            // For EDO < 10, A may not appear in the note name table.
            // Use its proportional position from 12-EDO (A is at index 9).
            aIndex = Math.round((9 / 12) * currentEDO);
        }
        // The generated 31-EDO table places C♭ one slot before C and B♯
        // one slot after B, so single accidentals follow a one-slot delta.
        const naturalPos = names.indexOf(pitch.toUpperCase());
        if (naturalPos !== -1) {
            const unwrappedPos = naturalPos + transposition;
            const octaveShift = Math.floor(unwrappedPos / currentEDO);
            const edoPos = ((unwrappedPos % currentEDO) + currentEDO) % currentEDO;
            return (octave + octaveShift) * currentEDO + edoPos - aIndex;
        }

        const normalizedPitch = originalPitch
            .replace(/^([a-g])/, (_, letter) => letter.toUpperCase())
            .replaceAll("#", SHARP)
            .replaceAll("b", FLAT);
        let edoPos = names.indexOf(normalizedPitch);
        if (edoPos === -1) {
            // Fallback: try the 12-EDO arrays with proportional mapping
            const fallbackPos = PITCHES2.indexOf(normalizedPitch);
            if (fallbackPos !== -1) {
                edoPos = Math.round((fallbackPos / 12) * currentEDO);
            } else {
                const sharpPos = PITCHES.indexOf(normalizedPitch);
                if (sharpPos !== -1) {
                    edoPos = Math.round((sharpPos / 12) * currentEDO);
                }
            }
        }
        if (edoPos !== -1) {
            return octave * currentEDO + edoPos - aIndex;
        }
    }

    // 12-EDO or fallback path: use PITCHES array with transposition.
    if (transposition !== 0) {
        const edoPos = getEdoNoteNamePosition(originalPitch, currentEDO);
        if (edoPos !== -1) {
            let octaveShift = 0;
            const letterPos = PITCHES.indexOf(pitch.toUpperCase());
            if (currentEDO === 12 && letterPos !== -1) {
                octaveShift = Math.floor((letterPos + transposition) / 12);
            }
            return (octave + octaveShift) * currentEDO + edoPos - PITCHES.indexOf("A");
        }
    }

    let pitchNumber = 0;
    if (PITCHES.includes(pitch.toUpperCase())) {
        pitchNumber = PITCHES.indexOf(pitch.toUpperCase());
    } else {
        // obj[1] is the solfege mapping for the current key/mode
        const obj = getScaleAndHalfSteps(keySignature);
        const slot = getSolfegeSlot(keySignature, pitch.toLowerCase());
        if (pitch.length > 0 && slot !== -1) {
            // A seven-degree mode answers every one of its names, including the
            // second name on a pitch two degrees share, which the list has no
            // room for.
            pitchNumber = slot;
        } else if (pitch.length > 0 && obj[1].includes(pitch.toLowerCase())) {
            pitchNumber = obj[1].indexOf(pitch.toLowerCase());
        } else {
            console.debug("pitch " + pitch + " not found in mode.");
            // Try an equivalent pitch.
            if (pitch.toLowerCase() in FIXEDSOLFEGE1) {
                const thisPitch = FIXEDSOLFEGE1[pitch.toLowerCase()];
                pitchNumber = obj[0].indexOf(thisPitch);
            } else {
                pitchNumber = 0;
            }
        }
    }
    // We start at A0.
    return octave * currentEDO + pitchNumber - PITCHES.indexOf("A") + transposition;
};

/**
 * Get the note based on a given pitch and interval.
 * @function
 * @param {string} pitch - The pitch, including the note name and octave (e.g., "C4").
 * @param {string} interval - An INTERVALVALUES key, e.g. "major 3" or "octave".
 * @param {string} [temperament="equal"] - The temperament to use for pitch calculations.
 * @returns {Array} An array containing the note and octave.
 */
var getNoteFromInterval = (pitch, interval, temperament) => {
    if (temperament === undefined) {
        temperament = "equal";
    }

    // Read another name for an interval as the "<quality> <number>" name it stands for.
    if (Object.prototype.hasOwnProperty.call(INTERVAL_ALIASES, interval)) {
        interval = INTERVAL_ALIASES[interval];
    }

    const pitch1 = pitch.substring(0, 1);
    const parsed = parseNoteString(pitch);
    const note1 = parsed[0];
    const octave1 = parsed[1];
    const number = pitchToNumber(note1, octave1, "C major", temperament);
    const pitches = ["C", "D", "E", "F", "G", "A", "B"];
    const priorAttrs = [DOUBLEFLAT, FLAT, "", SHARP, DOUBLESHARP];

    /**
     * Find the note that corresponds to a major interval.
     * @function
     * @param {string} interval - The interval for which the note needs to be determined (e.g., "major 3").
     * @returns {Array} An array containing the note and octave.
     */
    const findMajorInterval = interval => {
        //For eg. If you are asked to write a major 3rd then the
        //letters must be 3 apart.
        //Eg Ab - C or D - F. This is irrelevant of whether the first
        //note is a sharp or flat, eg G# - B.
        //Then need to work out if you need a sharp or flat on the
        //second note.
        //A Major 3rd is 4 semitones. So, Ab - C needs to be Ab - C; D
        //- F is D- F#; G# - B is G# - B#.
        //Same technique is used to code the findMajorInterval.
        const halfSteps = INTERVALVALUES[interval][0];
        // const direction = INTERVALVALUES[interval][1];

        let note = numberToPitch(number + halfSteps, temperament);
        const num = interval.split(" ");
        const pitchIndex = pitches.indexOf(pitch1);
        let index = pitchIndex + Number(num[num.length - 1]) - 1;
        let octave = octave1;
        if (index > 6) {
            index = index - 7;
            octave = octave1 + 1;
        }
        const id = pitches[index];
        if (note[0].substring(0, 1) === id) {
            return [note[0], octave];
        } else if (note[0].substring(0, 1) !== id) {
            note = numberToPitchSharp(number + halfSteps, temperament);
            if (note[0] === id) {
                return [note[0], octave];
            } else {
                const steps = getNumber(id, octave) - getNumber(note1, octave1);
                const naturalIndex = priorAttrs.indexOf("");
                const attr = priorAttrs[naturalIndex + halfSteps - steps];
                note = id + attr + "";
                return [note, octave];
            }
        }
    };

    /**
     * Find notes for intervals other than major intervals.
     * @function
     * @param {string} interval - The interval for which the note needs to be determined.
     * @returns {Array} An array containing the note and octave.
     */
    const findOtherIntervals = interval => {
        const num = interval.split(" ");
        let majorNote;
        let accidental;
        let index1;

        if (
            interval === "minor 2" ||
            interval === "minor 3" ||
            interval === "minor 6" ||
            interval === "minor 7"
        ) {
            //Major intervals lowered by a half step become minor.
            majorNote = findMajorInterval("major " + num[num.length - 1]);
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 0) {
                accidental = priorAttrs[index1] + FLAT;
            } else {
                accidental = priorAttrs[index1 - 1];
            }
        }

        // Diminished intervals for perfect intervals (lowered by half step)
        else if (interval === "down 4" || interval === "down 5" || interval === "down 8") {
            // Mapping to the corresponding perfect interval
            if (interval === "down 4") {
                majorNote = findMajorInterval("perfect 4");
            } else if (interval === "down 5") {
                majorNote = findMajorInterval("perfect 5");
            } else if (interval === "down 8") {
                majorNote = findMajorInterval("perfect 8");
            }

            // Lowering by one half step
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 0) {
                accidental = priorAttrs[index1] + FLAT;
            } else {
                accidental = priorAttrs[index1 - 1];
            }
        }

        // Special case: doubly diminished 5th (very diminished)
        else if (interval === "down-diminished 5") {
            majorNote = findMajorInterval("perfect 5");
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);

            // Lowering by Two half steps for "very diminished"
            if (index1 <= 1) {
                // If already at flat or double flat, add another flat
                accidental = priorAttrs[0] + FLAT;
            } else {
                // Go down two accidentals in the array
                accidental = priorAttrs[index1 - 2];
            }
        }

        // A diminished 2nd sounds the same as the unison but is a second, so it
        // takes the next letter name spelled at the root's pitch: C to D𝄫, E to F♭,
        // E𝄪 to F♯. Work this out from pitch numbers in a fixed reference octave
        // (since getNumber clamps octaves outside 0..10) rather than from the major
        // 2nd, which can need more accidentals than priorAttrs holds (F𝄪♯ from E𝄪).
        else if (interval === "diminished 2") {
            const letter = pitches[(pitches.indexOf(pitch1.toUpperCase()) + 1) % 7];
            const octave = letter === "C" ? octave1 + 1 : octave1;
            const normalizedRoot = note1
                .replaceAll(SHARP + SHARP, DOUBLESHARP)
                .replaceAll(FLAT + FLAT, DOUBLEFLAT);
            const refOctave = 4;
            const nextRefOctave = letter === "C" ? refOctave + 1 : refOctave;
            const offset =
                getNumber(normalizedRoot, refOctave, "equal") -
                getNumber(letter, nextRefOctave, "equal");
            const naturalIndex = priorAttrs.indexOf("");
            if (offset < -2) {
                accidental = DOUBLEFLAT + FLAT.repeat(-offset - 2);
            } else if (offset > 2) {
                accidental = DOUBLESHARP + SHARP.repeat(offset - 2);
            } else {
                accidental = priorAttrs[naturalIndex + offset];
            }
            majorNote = [letter, octave];
        }

        // Handle standard diminished intervals not covered by microtonal cases
        else if (interval.startsWith("diminished ")) {
            const intervalNum = interval.split(" ")[1];
            const perfectBased = ["4", "5", "8"].includes(intervalNum);

            majorNote = findMajorInterval((perfectBased ? "perfect " : "major ") + intervalNum);
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);

            // A diminished interval is a half step below the perfect one, but a
            // whole step below the major one, because the minor sits between them.
            const steps = perfectBased ? 1 : 2;
            if (index1 - steps < 0) {
                accidental = priorAttrs[0] + FLAT.repeat(steps - index1);
            } else {
                accidental = priorAttrs[index1 - steps];
            }
        }

        // Augmented intervals for perfect intervals (raised by half step)
        else if (interval === "up 4" || interval === "up 5" || interval === "up-augmented 4") {
            // Mapping to the corresponding perfect interval
            if (interval === "up 4" || interval === "up-augmented 4") {
                majorNote = findMajorInterval("perfect 4");
            } else if (interval === "up 5") {
                majorNote = findMajorInterval("perfect 5");
            }

            // Raise by one half step
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 4) {
                accidental = priorAttrs[index1] + SHARP;
            } else {
                accidental = priorAttrs[index1 + 1];
            }
        }

        // Special case: augmented unison
        else if (interval === "augmented 1") {
            majorNote = findMajorInterval("perfect 1");
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 4) {
                accidental = priorAttrs[index1] + SHARP;
            } else {
                accidental = priorAttrs[index1 + 1];
            }
        }

        // Standard augmented intervals
        else if (
            interval === "augmented 2" ||
            interval === "augmented 3" ||
            interval === "augmented 4" ||
            interval === "augmented 5" ||
            interval === "augmented 6" ||
            interval === "augmented 7" ||
            interval === "augmented 8"
        ) {
            const intervalNum = interval.split(" ")[1];
            if (["1", "4", "5", "8"].includes(intervalNum)) {
                // Perfect-based augmented intervals
                majorNote = findMajorInterval("perfect " + intervalNum);
            } else {
                // Major-based augmented intervals
                majorNote = findMajorInterval("major " + intervalNum);
            }
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 4) {
                accidental = priorAttrs[index1] + SHARP;
            } else {
                accidental = priorAttrs[index1 + 1];
            }
        }

        // Handle "up-major" intervals (raised major)
        else if (
            interval === "up-major 2" ||
            interval === "up-major 3" ||
            interval === "up-major 6" ||
            interval === "up-major 7"
        ) {
            let intervalNum;
            intervalNum = interval.split(" ")[1];
            majorNote = findMajorInterval("major " + intervalNum);
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 4) {
                accidental = priorAttrs[index1] + SHARP;
            } else {
                accidental = priorAttrs[index1 + 1];
            }
        }

        // Handle "down-minor" intervals (lowered minor - like diminished)
        else if (
            interval === "down-minor 3" ||
            interval === "down-minor 6" ||
            interval === "down-minor 7"
        ) {
            const intervalNum = interval.split(" ")[1];
            majorNote = findMajorInterval("major " + intervalNum);
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);

            // Lower by an additional half step (total of two half steps below major)
            if (index1 <= 1) {
                accidental = priorAttrs[0] + FLAT;
            } else {
                accidental = priorAttrs[index1 - 2]; // Go down two accidentals
            }
        }

        // Handle neutral/mid intervals (between major and minor)
        else if (
            interval === "mid 2" ||
            interval === "mid 3" ||
            interval === "mid 6" ||
            interval === "mid 7"
        ) {
            const intervalNum = interval.split(" ")[1];
            majorNote = findMajorInterval("major " + intervalNum);
            accidental = majorNote[0].substring(1, majorNote[0].length);
            index1 = priorAttrs.indexOf(accidental);
            if (index1 === 0) {
                accidental = priorAttrs[index1] + FLAT;
            } else {
                accidental = priorAttrs[index1 - 1];
            }
        }

        return [majorNote[0].substring(0, 1) + accidental + "", majorNote[1]];
    };

    if (
        interval === "major 2" ||
        interval === "major 3" ||
        interval === "major 6" ||
        interval === "major 7" ||
        interval === "perfect 4" ||
        interval === "perfect 5" ||
        interval === "perfect 8" ||
        interval === "perfect 1"
    ) {
        return findMajorInterval(interval);
    } else {
        return findOtherIntervals(interval);
    }
};

/**
 * Names a step of an equally tempered custom temperament the way getNote
 * spells it: with the EDO's own names, counted from the starting pitch.
 * The name stored on each step is the nearest 12-EDO pitch, which getNote
 * reads as a different step outside 12 (in 10 steps, step 3 is stored as E
 * and E is step 4), so Pitch Number played the wrong step or nothing.
 * @param {string} temperament - A custom temperament.
 * @param {number} steps - Its steps per octave.
 * @param {string} [startPitch] - Its starting pitch, e.g. "C4".
 * @param {number} pitchNumber - Steps above the starting pitch.
 * @returns {Array|null} [name, octave], or null to use the stored names.
 */
const equalCustomPitch = (temperament, steps, startPitch, pitchNumber) => {
    steps = Number(steps);
    if (
        !Number.isInteger(steps) ||
        steps < 1 ||
        steps === 12 ||
        !Number.isInteger(pitchNumber) ||
        !isEquallyTempered(temperament)
    ) {
        return null;
    }
    const names = generateNoteNames(steps);
    const spell = name =>
        typeof name === "string"
            ? name.charAt(0).toUpperCase() +
              name.slice(1).replaceAll("#", SHARP).replaceAll("b", FLAT)
            : name;
    let start = typeof startPitch === "string" ? parseNoteString(startPitch) : null;
    if (start === null || !Number.isFinite(start[1]) || names.indexOf(spell(start[0])) === -1) {
        const first = TEMPERAMENT[temperament]["0"];
        start = Array.isArray(first) ? [first[1], Number(first[2])] : null;
    }
    if (start === null || !Number.isFinite(start[1]) || names.indexOf(spell(start[0])) === -1) {
        return null;
    }
    const position = start[1] * steps + names.indexOf(spell(start[0])) + pitchNumber;
    const index = ((position % steps) + steps) % steps;
    return [names[index], (position - index) / steps];
};

/**
 * Convert a pitch number to a pitch name (note and octave).
 * @function
 * @param {number} i - The pitch number.
 * @param {string} [temperament="equal"] - The temperament to use (default is "equal").
 * @param {string} [startPitch="A"] - The starting pitch name (default is "A").
 * @param {number} [offset=0] - The offset value (default is 0).
 * @returns {Array} An array containing the note and octave.
 */
var numberToPitch = (i, temperament, startPitch, offset, activity) => {
    // Calculate the pitch and octave based on index.
    // We start at A0.
    // A non-finite pitch number has no pitch: return the A0 default (the
    // fallback #9126 specified for this hang class) instead of letting
    // -Infinity spin the normalisation below forever or NaN/Infinity
    // fall through to an undefined note name.
    if (!Number.isFinite(i)) {
        return ["A", 0];
    }
    if (temperament === undefined) {
        temperament = "equal";
    }
    const currentEDO = getCurrentEDO(temperament);

    let n = 0;
    let pitchNumber;
    if (i < 0) {
        // Bump up by whole octaves in one step, the way numberToPitchSharp
        // converts with modulo arithmetic: adding one octave per loop
        // iteration needs ~10^306 iterations for a finite input like
        // -1e308, which freezes the main thread just the same.
        // A negative input always needs at least one octave bump: for a
        // subnormal like -Number.MIN_VALUE, -i / currentEDO underflows to
        // 0, so Math.ceil alone gives n = 0 and the rounded-up remainder
        // then lands one octave too high (["A", 1] instead of ["A", 0]).
        n = Math.max(1, Math.ceil(-i / currentEDO)); // Count octave bump ups.
        // Normalise with remainder arithmetic instead of i += n * currentEDO:
        // the remainder is exact, while the addition rounds the adjusted
        // value at that magnitude (returning the wrong note for -1e308) and
        // overflows to Infinity for -Number.MAX_VALUE (returning an
        // undefined note). The octave count n is applied separately below.
        // Keep the sub-octave remainder as-is: a second modulo would turn a
        // remainder that rounds up to exactly currentEDO (e.g. for
        // -Number.EPSILON) into 0 and shift the octave by one.
        i %= currentEDO;
        if (i < 0) {
            i += currentEDO;
        }

        if (isTrueEDO(temperament)) {
            if (currentEDO === 12) {
                const nameIndex = Math.round(((i % currentEDO) / currentEDO) * 12);
                return [
                    PITCHES[(nameIndex + PITCHES.indexOf("A")) % 12],
                    Math.floor((i + PITCHES.indexOf("A")) / currentEDO) - n
                ];
            } else {
                const edoNames = generateNoteNames(currentEDO);
                let aIndex = edoNames.indexOf("A");
                if (aIndex === -1) {
                    aIndex = Math.round((9 / 12) * currentEDO);
                }
                const nameIndex = (((i + aIndex) % currentEDO) + currentEDO) % currentEDO;
                const noteName = edoNames[nameIndex];
                const noteOctave = Math.floor((i + aIndex) / currentEDO) - n;
                return [noteName, noteOctave + (noteName === "C" + FLAT ? 1 : 0)];
            }
        } else {
            pitchNumber = Math.floor(i - offset);
        }
    } else {
        if (isTrueEDO(temperament)) {
            if (currentEDO === 12) {
                const nameIndex = Math.round(((i % currentEDO) / currentEDO) * 12);
                return [
                    PITCHES[(nameIndex + PITCHES.indexOf("A")) % 12],
                    Math.floor((i + PITCHES.indexOf("A")) / currentEDO)
                ];
            } else {
                const edoNames = generateNoteNames(currentEDO);
                let aIndex = edoNames.indexOf("A");
                if (aIndex === -1) {
                    aIndex = Math.round((9 / 12) * currentEDO);
                }
                const nameIndex = (((i + aIndex) % currentEDO) + currentEDO) % currentEDO;
                const noteName = edoNames[nameIndex];
                const noteOctave = Math.floor((i + aIndex) / currentEDO);
                return [noteName, noteOctave + (noteName === "C" + FLAT ? 1 : 0)];
            }
        } else {
            pitchNumber = Math.floor(i - offset);
        }
    }

    let interval;
    if (isCustomTemperament(temperament)) {
        // The index may be outside of the octave.
        // Ensure the temperament exists in TEMPERAMENT before accessing it
        if (!TEMPERAMENT[temperament] || !TEMPERAMENT[temperament]["pitchNumber"]) {
            // Fallback to equal temperament if custom temperament is not found
            if (activity && activity.errorMsg) {
                activity.errorMsg(
                    _("Invalid temperament. Falling back to equal temperament."),
                    3000
                );
            }
            temperament = "equal";
        }
        const octaveLength = TEMPERAMENT[temperament]["pitchNumber"];
        // A pitch number below the starting pitch counts down from the top of
        // the octave below; % alone gave a negative step that isn't in the table.
        const pitchIdx = ((pitchNumber % octaveLength) + octaveLength) % octaveLength;
        const octaveFactor = Math.floor(pitchNumber / octaveLength);
        const edoPitch = equalCustomPitch(temperament, octaveLength, startPitch, pitchNumber);
        if (edoPitch !== null) {
            return edoPitch;
        }

        pitchNumber = pitchIdx + "";
        if (TEMPERAMENT[temperament][pitchNumber] === undefined) {
            // If custom temperament is not defined, then it will
            // store equal temperament notes.
            for (let j = 0; j < octaveLength; j++) {
                const number = "" + j;
                const intervalIndex = Math.round((j * 12) / octaveLength) % 12;
                interval = TEMPERAMENT["equal"]["interval"][intervalIndex];
                TEMPERAMENT[temperament][number] = [
                    Math.pow(2, j / octaveLength),
                    getNoteFromInterval(startPitch, interval)[0],
                    getNoteFromInterval(startPitch, interval)[1]
                ];
            }

            return [
                TEMPERAMENT[temperament][pitchNumber][1],
                TEMPERAMENT[temperament][pitchNumber][2]
            ];
        } else {
            // Add in octave factor from above.
            const o = Number(TEMPERAMENT[temperament][pitchNumber][2]) + octaveFactor;
            return [TEMPERAMENT[temperament][pitchNumber][1], o];
        }
    } else {
        const temperamentPitchNumber = TEMPERAMENT[temperament]["pitchNumber"] || 12;
        const t = TEMPERAMENT[temperament];
        const noteNames =
            t && t.noteLabels ? t.noteLabels : generateNoteNames(temperamentPitchNumber);

        // Determine the starting note's position in the EDO name table.
        let startPos = 0;
        let baseOctave = 4;
        if (startPitch) {
            const octMatch = startPitch.match(/(-?\d+)$/);
            if (octMatch) {
                baseOctave = parseInt(octMatch[1], 10);
                startPitch = startPitch.slice(0, -octMatch[1].length);
            }
            const normalized = startPitch.replace(/#/g, SHARP).replace(/b/g, FLAT);
            // Just intonation and Pythagorean write their sharps as "C#".
            const pos = noteNames.findIndex(name => name.replace(/#/g, SHARP) === normalized);
            if (pos !== -1) {
                startPos = pos;
            }
        }

        const idx =
            ((pitchNumber % temperamentPitchNumber) + temperamentPitchNumber) %
            temperamentPitchNumber;
        const octaveOffset = Math.floor(pitchNumber / temperamentPitchNumber);
        const noteName =
            noteNames[
                (((startPos + idx) % temperamentPitchNumber) + temperamentPitchNumber) %
                    temperamentPitchNumber
            ];
        return [noteName, baseOctave + octaveOffset];
    }
};

/**
 * Resolve a solfege note argument (e.g. "do", "re♯") to a note name for the
 * given key signature and octave length. Shared by the 12-EDO and microtonal
 * EDO paths in getNote().
 * @function
 * @param {string} noteArg - The note argument (expected to be solfege).
 * @param {string} keySignature - The key signature (e.g. "C major").
 * @param {boolean} movable - Whether movable-do solfege is in effect.
 * @param {number} octaveLength - The number of steps in the octave.
 * @param {number} octave - The current octave (adjusted in the return value).
 * @param {number} transpositionFloor - The current transposition floor (adjusted in the return value).
 * @returns {Array|null} [note, octave, transpositionFloor] on success, or null
 *   if noteArg is not a resolvable solfege name.
 */
var getNoteFromSolfege = (
    noteArg,
    keySignature,
    movable,
    octaveLength,
    octave,
    transpositionFloor
) => {
    if (typeof noteArg !== "string" || noteArg.length === 0) {
        return null;
    }
    const normalizedNoteArg = noteArg.replace(/##$/g, DOUBLESHARP).replace(/bb$/g, DOUBLEFLAT);
    const doubleSharp = normalizedNoteArg.endsWith(DOUBLESHARP);
    const doubleFlat = normalizedNoteArg.endsWith(DOUBLEFLAT);
    const accidentalLength = doubleSharp || doubleFlat ? DOUBLESHARP.length : 0;
    const solfegeRoot = accidentalLength
        ? normalizedNoteArg.slice(0, -accidentalLength)
        : normalizedNoteArg;
    const sharpFlat =
        doubleSharp || doubleFlat || ["#", SHARP, FLAT, "b"].includes(normalizedNoteArg.slice(-1));

    if (!keySignature) {
        keySignature = "C major";
    }

    let obj;

    if (movable) {
        obj = getScaleAndHalfSteps(keySignature);
    } else {
        obj = getScaleAndHalfSteps("C major");
    }

    let thisScale = obj[0];
    const halfSteps = obj[1];
    const myKeySignature = obj[2];
    const mode = obj[3];
    let offset;
    if (movable) {
        // Ensure it is a valid key signature.
        offset = thisScale.indexOf(myKeySignature);
        if (offset === -1) {
            console.debug(
                "WARNING: Key " +
                    myKeySignature +
                    " not found in " +
                    thisScale +
                    ". Using default of C"
            );
            offset = 0;
            thisScale = NOTESSHARP;
        }

        // We need to set the octave relative to the tonic.
        // Starting from C_4 (note_octave)
        // All keys C# -- F# would remain in octave four
        // All keys Gb -- B would be in octave three (since
        // going down is closer than going up)
        if (offset > 5) {
            transpositionFloor -= octaveLength; // go down one octave
        }
    } else {
        offset = 0;
    }

    // The key's offset, before the syllable's own accidental is added to it.
    const keyOffset = offset;
    if (sharpFlat) {
        if (doubleSharp) {
            offset += 2;
        } else if (doubleFlat) {
            offset -= 2;
        } else if (normalizedNoteArg.slice(-1) === "#") {
            offset += 1;
        } else if (normalizedNoteArg.slice(-1) === SHARP) {
            offset += 1;
        } else if (normalizedNoteArg.slice(-1) === FLAT) {
            offset -= 1;
        } else if (normalizedNoteArg.slice(-1) === "b") {
            offset -= 1;
        }
    }

    let solfegePart;
    if (halfSteps.includes(solfegeRoot.slice(0, 1).toLowerCase())) {
        solfegePart = solfegeRoot.slice(0, 1).toLowerCase();
    } else if (halfSteps.includes(solfegeRoot.slice(0, 2).toLowerCase())) {
        solfegePart = solfegeRoot.slice(0, 2).toLowerCase();
    } else if (halfSteps.includes(solfegeRoot.slice(0, 3).toLowerCase())) {
        solfegePart = solfegeRoot.slice(0, 3).toLowerCase();
    } else {
        // The note should already be translated, but just in case...
        // Reverse any i18n
        // solfnotes_ is used in the interface for i18n
        const i18nObj = splitI18nSolfege(noteArg);
        if (SOLFNOTES.includes(i18nObj[0])) {
            solfegePart = i18nObj[0];
        } else {
            solfegePart = noteArg.slice(0, 2).toLowerCase();
        }
    }

    if (movable && Object.prototype.hasOwnProperty.call(MOVABLE_TONIC_DEGREE, mode)) {
        // Rotate so the tonic takes its syllable (e.g. la in minor).
        const tonicDegree = MOVABLE_TONIC_DEGREE[mode];
        const i = SOLFEGENAMES.indexOf(solfegePart);
        if (i >= tonicDegree) {
            transpositionFloor += octaveLength;
        }

        if (mode === "dorian") {
            transpositionFloor -= octaveLength;
        }

        solfegePart = SOLFEGENAMES[(i + 7 - tonicDegree) % 7];
    }

    let index;
    if (halfSteps.includes(solfegePart)) {
        index = halfSteps.indexOf(solfegePart) + offset;
        if (index >= thisScale.length) {
            index -= thisScale.length;
            octave += 1;
        } else if (index < 0) {
            index += thisScale.length;
            octave -= 1;
        }

        let note = thisScale[index];
        const degreeName =
            octaveLength !== 12 && movable
                ? _movableDegreeName(keySignature, octaveLength, solfegePart, offset - keyOffset)
                : null;
        if (degreeName !== null) {
            // getScaleAndHalfSteps() hands every natural tonic the flat list, so ti in
            // G major came out G♭. 12 EDO respells it by the key later; outside 12 EDO
            // G♭ and F♯ are different pitches, so take the degree from the scale this EDO
            // builds for the key, the one Scalar Step walks. Its octave is the one that
            // puts its letter nearest the 12-EDO note: C♭ for a B goes up one, B♯ for a
            // C down one, and a 5-EDO scale that runs out of letters carries on above.
            const letterPosition = (name, oct) => 7 * oct + "CDEFGAB".indexOf(name[0]);
            octave += Math.round(
                (letterPosition(note, octave) - letterPosition(degreeName, octave)) / 7
            );
            note = degreeName;
        } else if (octaveLength !== 12 && sharpFlat) {
            // In non-12 EDO temperaments, enharmonic spellings are distinct
            // pitches, so the resolved note must honor the input's accidental.
            // Use the already-parsed doubleSharp/normalizedNoteArg values rather
            // than re-checking the raw noteArg, so ASCII ("##") and Unicode
            // (DOUBLESHARP) double-sharp spellings resolve the same way.
            if (
                doubleSharp ||
                normalizedNoteArg.slice(-1) === "#" ||
                normalizedNoteArg.slice(-1) === SHARP
            ) {
                note = NOTESSHARP[index];
            } else {
                note = NOTESFLAT[index];
            }
        }

        if (octaveLength === 12 && note in EXTRATRANSPOSITIONS) {
            octave += EXTRATRANSPOSITIONS[note][1];
            note = EXTRATRANSPOSITIONS[note][0];
        }

        return [note, octave, transpositionFloor];
    }

    return null;
};

/**
 * The name movable Do gives a syllable outside 12 EDO: the degree of the scale the
 * temperament builds for the key, moved by the syllable's own accidental. ti♯ in G
 * major is F𝄪, which 19 EDO plays as G♭, not the G the 12-EDO lists give.
 * @param {string} keySignature - The key, e.g. "G major".
 * @param {number} edo - Pitches per octave.
 * @param {string} syllable - The natural syllable, do to ti.
 * @param {number} accidental - Chromatic steps the syllable adds (♯ +1, 𝄫 -2, …).
 * @returns {string|null} The note name, or null when the scale isn't seven notes
 *     or the temperament has no name for the altered degree.
 */
const _movableDegreeName = (keySignature, edo, syllable, accidental) => {
    const buildScaleFn =
        typeof buildScale === "function"
            ? buildScale
            : typeof require !== "undefined"
              ? require("./musicutils-buildscale").buildScale
              : null;
    const scale = buildScaleFn ? buildScaleFn(keySignature, edo)[0] : [];
    const degree = SOLFEGENAMES.indexOf(syllable);
    // Any seven-note scale names its degrees, even when an EDO without double
    // sharps spells one with a letter twice: E♯ major in 19 EDO is E♯ G♭ A♭ A♯ B♯
    // D♭ E♭ (F𝄪 is G♭ there), and the 12-EDO fallback, F G A A♯ C D E, is
    // another set of pitches.
    if (scale.length !== 8 || degree === -1) {
        return null;
    }

    const name = scale[degree];
    let alteration = accidental;
    for (const sign of name.slice(1)) {
        alteration += { [SHARP]: 1, [FLAT]: -1, [DOUBLESHARP]: 2, [DOUBLEFLAT]: -2 }[sign] || 0;
    }

    if (Math.abs(alteration) > 2) {
        return null;
    }

    // The name as the temperament's own table spells it: 31 EDO writes a double
    // sharp as ♯♯. 19 EDO has no double sharps, so F𝄪 is the step a sharp is
    // above F♯ again: G♭ there.
    const names = generateNoteNames(edo);
    const letter = name[0];
    const sign = alteration > 0 ? SHARP : FLAT;
    const spellings =
        alteration === 0
            ? [""]
            : Math.abs(alteration) === 1
              ? [sign]
              : [alteration > 0 ? DOUBLESHARP : DOUBLEFLAT, sign + sign];
    for (const accidentals of spellings) {
        if (names.includes(letter + accidentals)) {
            return letter + accidentals;
        }
    }

    // 19 EDO writes E♯ and B♯ but not F♭ and C♭, the same pitches there: do♭ in C
    // major is B♯, as the note C♭ is, not the 12-EDO B a step below it.
    if (Math.abs(alteration) === 1) {
        const slot = _edoEnharmonicSlot(names, letter + sign);
        return slot === null ? null : slot[0];
    }

    const natural = names.indexOf(letter);
    const single = names.indexOf(letter + sign);
    if (Math.abs(alteration) === 2 && natural !== -1 && single !== -1) {
        const n = names.length;
        return names[(((2 * single - natural) % n) + n) % n];
    }

    return null;
};

/**
 * Whether a temperament is a table of ratios whose pitches are not evenly spaced and
 * not twelve to the octave, so semitones can't be counted as steps of the table.
 * @param {string} temperament
 * @returns {Object|null} The temperament, or null.
 */
const _unevenRatioTable = temperament => {
    const t = getTemperament(temperament);
    if (
        t &&
        t.isEDO === false &&
        t.pitchNumber !== 12 &&
        Array.isArray(t.noteLabels) &&
        Array.isArray(t.ratios) &&
        t.noteLabels.length === t.pitchNumber &&
        t.ratios.length === t.pitchNumber
    ) {
        return t;
    }
    return null;
};

/**
 * The pitch nearest to a note moved by semitones, in a ratio temperament whose pitches
 * are not evenly spaced (1/3- and 1/4-comma meantone). An octave is 1200 cents there as
 * anywhere and a semitone 100 of them, so this is what rounding semitones * edo / 12 to
 * steps does in an EDO. Counting steps of an uneven table instead lands on the wrong
 * pitch: in 1/4-comma meantone, C up a fifth was G♭ and up a major third E♭.
 * @param {string} temperament
 * @param {string} note - A note name.
 * @param {number} octave - The octave of the note.
 * @param {number} semitones - Semitones to move by.
 * @returns {Array|null} [note, octave], or null when the temperament is not one of these
 * or the note is not in its table.
 */
var transposeInRatioTable = (temperament, note, octave, semitones) => {
    const t = _unevenRatioTable(temperament);
    const index = t === null ? -1 : t.noteLabels.indexOf(note);
    if (index === -1) {
        return null;
    }

    const centsOf = i => 1200 * Math.log2(t.ratios[i]);
    // Whole octaves only change the octave, so the search stays within one either way.
    const target = centsOf(index) + 100 * (semitones % 12);
    const targetOctave = octave + Math.trunc(semitones / 12);
    let nearest = null;
    let nearestDistance = Infinity;
    for (let o = -2; o <= 2; o++) {
        for (let i = 0; i < t.noteLabels.length; i++) {
            const distance = Math.abs(1200 * o + centsOf(i) - target);
            // Of two pitches within a cent of each other take the higher one, as
            // Math.round does with half a step in an EDO: 6 semitones are 9.5 steps of
            // 1/3-comma meantone, whose table is up to 0.6 cents off 19 EDO.
            if (distance <= nearestDistance + 1) {
                nearestDistance = distance;
                nearest = [t.noteLabels[i], Math.min(10, Math.max(1, targetOctave + o))];
            }
        }
    }
    return nearest;
};

/**
 * Get the note based on various parameters.
 * @function
 * @param {string|number} noteArg - The note name or pitch number.
 * @param {number} octave - The octave value.
 * @param {number} transposition - The transposition value (semitones, or EDO steps if isAlreadyEdoSteps is true).
 * @param {string} keySignature - The key signature (default is "C major").
 * @param {boolean} movable - Whether the key signature is movable (default is false).
 * @param {string} direction - The direction of the note (unused parameter).
 * @param {string} errorMsg - The error message (unused parameter).
 * @param {string} [temperament="equal"] - The temperament to use (default is "equal").
 * @param {boolean} [isAlreadyEdoSteps=false] - If true, transposition is already in EDO steps; skip semitone-to-EDO conversion.
 * @param {boolean} [clampIndex=false] - If true, clamp pitch index to 0..edo-1 instead of wrapping across octaves.
 * @returns {Array} An array containing the note, octave, and cents
 */
function getNote(
    noteArg,
    octave,
    transposition,
    keySignature,
    movable,
    direction,
    errorMsg,
    temperament,
    isAlreadyEdoSteps,
    clampIndex
) {
    if (typeof noteArg === "number") {
        noteArg = noteArg.toString();
    }
    const asWritten = [noteArg, octave, transposition, keySignature, movable, direction];
    if (temperament === undefined) {
        temperament = "equal";
    }

    const octaveLength =
        TEMPERAMENT[temperament] && typeof TEMPERAMENT[temperament].pitchNumber === "number"
            ? TEMPERAMENT[temperament].pitchNumber
            : 12;

    let rememberFlat = false;
    let rememberSharp = false;
    let numericPitchInput = false;
    let transpositionFloor = 0;
    let transpositionCents = 0;

    if (transposition === undefined) {
        transposition = 0;
    }

    // transposition = Math.round(transposition);
    if (transposition < 0) {
        transposition = -transposition;
        transpositionFloor = Math.floor(transposition);
        transpositionCents = transposition - transpositionFloor;
        transpositionFloor = -transpositionFloor;
        transpositionCents = -transpositionCents * 100;
        transposition = -transposition;
    } else {
        transpositionFloor = Math.floor(transposition);
        transpositionCents = (transposition - transpositionFloor) * 100;
    }

    // Scale transposition from semitones to EDO steps.
    // Use the original transposition value (not the already-floored transpositionFloor)
    // to preserve fractional precision during conversion.
    // Skip this conversion if transposition is already in EDO steps (non-equal temperaments).
    if (octaveLength !== 12 && !isAlreadyEdoSteps) {
        transpositionFloor = Math.round((transposition * octaveLength) / 12);
    }

    // Whole semitones of the transposition (transpositionFloor is in steps by now).
    const wholeSemitones =
        transposition < 0 ? -Math.floor(-transposition) : Math.floor(transposition);
    if (transposition !== 0 && !isAlreadyEdoSteps && _unevenRatioTable(temperament) !== null) {
        // Resolve the note itself, then move it by the whole semitones to the table's
        // nearest pitch; the fraction stays cents, as everywhere else.
        const base = getNote(
            noteArg,
            octave,
            0,
            keySignature,
            movable,
            direction,
            errorMsg,
            temperament,
            false,
            clampIndex
        );
        const moved = transposeInRatioTable(temperament, base[0], base[1], wholeSemitones);
        if (moved !== null) {
            return [moved[0], moved[1], transpositionCents === 0 ? 0 : transpositionCents];
        }
    }

    if (typeof noteArg !== "number") {
        // Could be mi#<sub>4</sub> (from matrix) or mi# (from note).
        if (noteArg.slice(-1) === ">") {
            // Read octave and solfege from HTML
            octave = parseInt(
                noteArg.slice(noteArg.indexOf(">") + 1, noteArg.indexOf("/") - 1),
                10
            );
            const noteEnd = noteArg.indexOf("<");
            noteArg = noteEnd === -1 ? "" : noteArg.slice(0, noteEnd);
        }
        if (
            noteArg.toLowerCase().slice(0, 4) === "rest" ||
            noteArg.toLowerCase().slice(0, 4) === "r"
        ) {
            return ["R", "", 0];
        }
        // Could be a number as a string (with or without an accidental.
        let noteAsNumber = noteArg;
        if (["#", SHARP, FLAT, "b"].includes(noteArg.slice(-1))) {
            noteAsNumber = noteArg.slice(0, noteArg.length - 1);
        }
        if (!isNaN(noteAsNumber)) {
            if (["#", SHARP].includes(noteArg.slice(-1))) {
                transpositionFloor += Math.round(octaveLength / 12);
            } else if (["b", FLAT].includes(noteArg.slice(-1))) {
                transpositionFloor -= Math.round(octaveLength / 12);
            }
            noteArg = Number(noteAsNumber);
        }
    }

    octave = Math.round(octave);

    if (typeof noteArg === "number") {
        numericPitchInput = true;
        // Assume it is a pitch number.
        if (!keySignature) {
            keySignature = "C major";
        }
        let kOffset = 0;
        if (movable) {
            kOffset = PITCHES.indexOf(keySignature.split(" ")[0]);
            if (kOffset === -1) {
                kOffset = PITCHES2.indexOf(keySignature.split(" ")[0]);
            }
            if (kOffset === -1) {
                kOffset = 0;

                console.log("Cannot find " + keySignature.split(" ")[0] + ". Reverting to C");
            }
        }
        // Apply the key offset before normalizing the pitch index.
        // For example, with kOffset = 0, noteArg = -1 gives pitchValue = -1
        // and maps to "B" in the previous octave, while noteArg = 13
        // maps to "D♭" in the next octave.
        const pitchValue = noteArg + kOffset;
        const pitchIndex = ((pitchValue % octaveLength) + octaveLength) % octaveLength;

        octave += Math.floor(pitchValue / octaveLength);
        if (octaveLength === 12) {
            if (getSharpFlatPreference(keySignature) === "sharp") {
                noteArg = PITCHES2[pitchIndex];
            } else {
                noteArg = PITCHES[pitchIndex];
            }
        } else {
            const edoNames = generateNoteNames(octaveLength);
            noteArg = edoNames[pitchIndex];
        }
    }

    let note;
    let articulation;

    if (
        Object.prototype.hasOwnProperty.call(PreDefinedTemperaments, temperament) ||
        (isCustomTemperament(temperament) && isEquallyTempered(temperament))
    ) {
        // Check for double flat or double sharp. Since bb and x behave
        // funny with string operations, we jump through some hoops.
        articulation = getArticulation(noteArg);
        noteArg = noteArg.replace(articulation, "");

        switch (articulation) {
            case "bb":
            case "♭♭":
            case DOUBLEFLAT:
                noteArg += "b";
                rememberFlat = true;
                transpositionFloor -= 1;
                break;
            case "b":
            case FLAT:
                noteArg += "b";
                rememberFlat = true;
                break;
            case "##":
            case "♯♯":
            case "*":
            case "x":
            case DOUBLESHARP:
                noteArg += "#";
                rememberSharp = true;
                transpositionFloor += 1;
                break;
            case "#":
            case SHARP:
                noteArg += "#";
                rememberSharp = true;
                break;
            case "b#":
            case "#b":
            case FLAT + SHARP:
            case SHARP + FLAT:
            default:
                noteArg += articulation;
                break;
        }

        // Already a note? No need to convert from solfege.
        if (rememberSharp) {
            if (noteArg in STOSHARP) {
                noteArg = STOSHARP[noteArg];
            }
        } else if (noteArg in BTOFLAT) {
            noteArg = BTOFLAT[noteArg];
        } else if (noteArg in STOSHARP) {
            noteArg = STOSHARP[noteArg];
        }

        if (octaveLength !== 12) {
            // For microtonal EDOs, check the EDO-specific name table first.
            // This ensures EDO-native entries (e.g. B♯ in 19-EDO at position 18)
            // are resolved without going through 12-EDO EXTRATRANSPOSITIONS, which
            // would prematurely convert them to enharmonic equivalents and corrupt
            // the octave calculation.
            const edoNames = generateNoteNames(octaveLength);
            let normalizedName = noteArg.replaceAll("#", SHARP).replaceAll("b", FLAT);
            // Fixed Do with an accidental names a letter: mi♯ is E♯. Resolving it in
            // 12-EDO semitones instead gave F, a different pitch in 19 and 31 EDO.
            const solfegeLetter = /^(do|re|mi|fa|sol|la|ti|si)([♯♭])$/u.exec(normalizedName);
            if (!movable && solfegeLetter !== null) {
                normalizedName =
                    { do: "C", re: "D", mi: "E", fa: "F", sol: "G", la: "A", ti: "B", si: "B" }[
                        solfegeLetter[1]
                    ] + solfegeLetter[2];
            }
            const edoIdx = edoNames.indexOf(normalizedName);
            const keyTonic = keySignature ? keySignatureToMode(keySignature)[0] : null;
            const enharmonicSlot =
                edoIdx === -1 ? _edoEnharmonicSlot(edoNames, normalizedName) : null;
            if (edoIdx !== -1) {
                note = edoNames[edoIdx];
            } else if (enharmonicSlot !== null) {
                note = enharmonicSlot[0];
                octave += enharmonicSlot[1];
            } else if (
                normalizedName === "C" + FLAT &&
                keyTonic === "C" + FLAT &&
                edoNames.includes("B" + SHARP)
            ) {
                note = "B" + SHARP;
                octave -= 1;
            } else if (
                normalizedName === "F" + FLAT &&
                keyTonic === "F" + FLAT &&
                edoNames.includes("E" + SHARP)
            ) {
                note = "E" + SHARP;
            } else if (noteArg in EXTRATRANSPOSITIONS) {
                octave += EXTRATRANSPOSITIONS[noteArg][1];
                note = EXTRATRANSPOSITIONS[noteArg][0];
            } else if (NOTESSHARP.includes(noteArg.toUpperCase())) {
                note = noteArg.toUpperCase();
            } else if (NOTESFLAT.includes(noteArg)) {
                note = noteArg;
            } else if (NOTESFLAT2.includes(noteArg)) {
                note = NOTESFLAT[NOTESFLAT2.indexOf(noteArg)];
            } else {
                // Fall back to solfege resolution so microtonal EDOs accept
                // solfege names (e.g. "do", "re♯") just like 12-EDO does.
                const solfegeNote = getNoteFromSolfege(
                    noteArg,
                    keySignature,
                    movable,
                    octaveLength,
                    octave,
                    transpositionFloor
                );
                if (solfegeNote !== null && edoNames.includes(solfegeNote[0])) {
                    note = solfegeNote[0];
                    octave = solfegeNote[1];
                    transpositionFloor = solfegeNote[2];
                } else if (errorMsg !== undefined) {
                    console.debug(
                        "WARNING: EDO note [" +
                            noteArg +
                            "] (normalized: " +
                            normalizedName +
                            ") not found in generateNoteNames(" +
                            octaveLength +
                            ")"
                    );
                    errorMsg(INVALIDPITCH, null);
                    return ["R", "", 0];
                } else {
                    return ["R", "", 0];
                }
            }
        } else if (noteArg in EXTRATRANSPOSITIONS) {
            octave += EXTRATRANSPOSITIONS[noteArg][1];
            note = EXTRATRANSPOSITIONS[noteArg][0];
        } else if (NOTESSHARP.includes(noteArg.toUpperCase())) {
            note = noteArg.toUpperCase();
        } else if (NOTESFLAT.includes(noteArg)) {
            note = noteArg;
        } else if (NOTESFLAT2.includes(noteArg)) {
            // Convert to uppercase, e.g., d♭ -> D♭.
            note = NOTESFLAT[NOTESFLAT2.indexOf(noteArg)];
        } else {
            const solfegeNote = getNoteFromSolfege(
                noteArg,
                keySignature,
                movable,
                octaveLength,
                octave,
                transpositionFloor
            );
            if (solfegeNote === null) {
                console.debug(
                    "WARNING: Note [" + noteArg + "] not found in the scale. Returning REST"
                );
                if (errorMsg !== undefined) {
                    errorMsg(INVALIDPITCH, null);
                }

                return ["R", "", 0];
            }

            note = solfegeNote[0];
            octave = solfegeNote[1];
            transpositionFloor = solfegeNote[2];
        }

        if (octaveLength === 31 && !numericPitchInput && note === "C" + FLAT) {
            octave -= 1;
        }

        if (transpositionFloor && transpositionFloor !== 0) {
            let deltaOctave, deltaNote;
            if (transpositionFloor < 0) {
                deltaOctave = -Math.floor(-transpositionFloor / octaveLength);
                deltaNote = -(-transpositionFloor % octaveLength);
            } else {
                deltaOctave = Math.floor(transpositionFloor / octaveLength);
                deltaNote = transpositionFloor % octaveLength;
            }

            octave += deltaOctave;

            if (deltaNote !== 0) {
                const foundIdx = getEdoNoteNamePosition(note, octaveLength);
                if (foundIdx !== -1) {
                    let i = foundIdx + deltaNote;
                    const nameTableLength = generateNoteNames(octaveLength).length;
                    if (clampIndex) {
                        // Clamp to valid range instead of wrapping across octaves.
                        if (i < 0 || i >= nameTableLength) {
                            i = Math.max(0, Math.min(i, nameTableLength - 1));
                        }
                    } else {
                        if (i < 0) {
                            i += nameTableLength;
                            octave -= 1;
                        } else if (i >= nameTableLength) {
                            i -= nameTableLength;
                            octave += 1;
                        }
                    }
                    note = generateNoteNames(octaveLength)[i];
                } else {
                    console.debug("note not found in EDO table? " + note);
                }
            }
        }

        if (note === "C" + FLAT && (numericPitchInput || octaveLength === 31)) {
            octave += 1;
        }

        // Try to find a note in the current keySignature
        // When converting through EQUIVALENTNATURALS, B↔C crosses an SPN
        // octave boundary (B♯4 = C5, C♭4 = B3). Adjust the octave so the
        // note letter's SPN position matches the actual pitch register.
        switch (getSharpFlatPreference(keySignature)) {
            case "flat":
                if (octaveLength === 12 && note in EQUIVALENTFLATS) {
                    note = EQUIVALENTFLATS[note];
                }
                break;
            case "sharp":
                if (octaveLength === 12 && note in EQUIVALENTSHARPS) {
                    note = EQUIVALENTSHARPS[note];
                }
                break;
            case "natural":
                if (octaveLength === 12 && note in EQUIVALENTNATURALS) {
                    const origLetter = note.charAt(0);
                    note = EQUIVALENTNATURALS[note];
                    const newLetter = note.charAt(0);
                    if (origLetter === "B" && newLetter === "C") {
                        octave += 1;
                    } else if (origLetter === "C" && newLetter === "B") {
                        octave -= 1;
                    }
                }
                break;
            default:
                break;
        }

        // Consider the note direction (in the case of intervals)
        if (direction !== undefined) {
            switch (direction) {
                case -1:
                    if (octaveLength === 12 && note in EQUIVALENTFLATS) {
                        note = EQUIVALENTFLATS[note];
                    }
                    break;
                case 1:
                    if (octaveLength === 12 && note in EQUIVALENTSHARPS) {
                        note = EQUIVALENTSHARPS[note];
                    }
                    break;
                default:
                    break;
            }
        }

        // Preserve input accidental style only when no transposition was applied.
        // When transpositionFloor is non-zero, EQUIVALENTSHARPS/EQUIVALENTFLATS could
        // undo the pitch change (e.g. E♭→D♯ changes the actual pitch in microtonal
        // temperaments where they are not enharmonically equivalent).
        if (transpositionFloor === 0) {
            if (rememberSharp) {
                if (octaveLength === 12 && note in EQUIVALENTSHARPS) {
                    note = EQUIVALENTSHARPS[note];
                }
            } else if (rememberFlat) {
                if (octaveLength === 12 && note in EQUIVALENTFLATS) {
                    note = EQUIVALENTFLATS[note];
                }
            }
        }
    } else if (isCustomTemperament(temperament)) {
        note = getCustomNote(noteArg);
        const cleanNote = typeof note === "string" ? note.replace(/\(.*?\)/g, "") : note;
        let pitchNumber = null;
        let fromOctave = null;
        // Ensure the temperament exists before accessing it
        if (TEMPERAMENT[temperament]) {
            for (const number in TEMPERAMENT[temperament]) {
                if (number !== "pitchNumber" && number !== "interval") {
                    const ele = TEMPERAMENT[temperament][number];
                    if (!ele) continue;
                    const n3 = ele[3];
                    const n1 = ele[1];
                    const cleanN3 = typeof n3 === "string" ? n3.replace(/\(.*?\)/g, "") : n3;
                    const cleanN1 = typeof n1 === "string" ? n1.replace(/\(.*?\)/g, "") : n1;
                    if (
                        note === n3 ||
                        (cleanNote && cleanNote === cleanN3) ||
                        (cleanNote && cleanNote === n3) ||
                        note === n1 ||
                        (cleanNote && cleanNote === cleanN1) ||
                        (cleanNote && cleanNote === n1)
                    ) {
                        if (typeof number === "string") {
                            pitchNumber = Number(number);
                        } else {
                            pitchNumber = number;
                        }
                        fromOctave = Number(ele[2]);
                        break;
                    }
                }
            }
        }

        if (pitchNumber === null || pitchNumber === "null") {
            return getNote(
                noteArg,
                octave,
                transpositionFloor,
                keySignature,
                movable,
                direction,
                errorMsg
                // No temperament arg is passed so the note will not
                // be processed as a custom temperament.
            );
        }

        let inOctave = octave;
        // octaveLength already defined at top of function
        let deltaOctave, deltaNote;
        if (transpositionFloor !== 0) {
            if (transpositionFloor < 0) {
                deltaOctave = -Math.floor(-transpositionFloor / octaveLength);
                deltaNote = -(-transpositionFloor % octaveLength);
            } else {
                deltaOctave = Math.floor(transpositionFloor / octaveLength);
                deltaNote = transpositionFloor % octaveLength;
            }

            inOctave += deltaOctave;
            pitchNumber += deltaNote;
        }

        if (pitchNumber < 0) {
            pitchNumber = pitchNumber + octaveLength;
            inOctave = inOctave - 1;
        } else if (pitchNumber >= octaveLength) {
            pitchNumber = pitchNumber - octaveLength;
            inOctave = inOctave + 1;
        }
        pitchNumber = pitchNumber + "";
        const target = TEMPERAMENT[temperament][pitchNumber];
        if (target.length > 3) {
            note = target[3];
        } else {
            note = target[1];
        }
        // Each step is stored with the octave of its own name, and a step's
        // frequency is worked out from that octave (Synth.getCustomFrequency),
        // so moving to a step whose name is in another octave moves the
        // octave with it: in a temperament that starts on A4, three steps up
        // from A4 is C5, not C4.
        const toOctave = Number(target[2]);
        if (Number.isFinite(fromOctave) && Number.isFinite(toOctave)) {
            inOctave += toOctave - fromOctave;
        }
        octave = inOctave;
    } else {
        // Return E# as E#, Fb as Fb etc. for different temperament systems.
        articulation = getArticulation(noteArg);
        noteArg = noteArg.replace(articulation, "");

        if (SOLFEGENAMES.includes(noteArg)) {
            noteArg = FIXEDSOLFEGE[noteArg];
        }

        switch (articulation) {
            case "bb":
            case DOUBLEFLAT:
                noteArg += "𝄫";
                break;
            case "b":
            case FLAT:
                noteArg += "b";
                break;
            case "##":
            case "*":
            case "x":
            case DOUBLESHARP:
                noteArg += "𝄪";
                break;
            case "#":
            case SHARP:
                noteArg += "#";
                break;
            case "b#":
            case "#b":
            case FLAT + SHARP:
            case SHARP + FLAT:
            default:
                noteArg += articulation;
                break;
        }

        note = noteArg;

        let deltaOctave, deltaNote;
        if (transpositionFloor && transpositionFloor !== 0) {
            if (transpositionFloor < 0) {
                deltaOctave = -Math.floor(-transpositionFloor / octaveLength);
                deltaNote = -(-transpositionFloor % octaveLength);
            } else {
                deltaOctave = Math.floor(transpositionFloor / octaveLength);
                deltaNote = transpositionFloor % octaveLength;
            }

            octave += deltaOctave;

            let pitch, note1, octave1;
            if (deltaNote > 0) {
                pitch = note + "" + octave;
                for (const interval in INTERVALVALUES) {
                    if (deltaNote === INTERVALVALUES[interval][0]) {
                        note1 = getNoteFromInterval(pitch, interval);
                        break;
                    }
                }
            } else if (deltaNote < 0) {
                octave1 = octave - 1;
                pitch = note + "" + octave1;
                for (const interval in INTERVALVALUES) {
                    if (octaveLength + deltaNote === INTERVALVALUES[interval][0]) {
                        note1 = getNoteFromInterval(pitch, interval);
                        break;
                    }
                }
            } else if (deltaNote === 0) {
                pitch = note + "" + octave;
                note1 = getNoteFromInterval(pitch, "perfect 1");
            }
            note = note1[0];
            octave = note1[1];
        }
    }

    // A 12-step custom temperament names its black keys as flats, but there a
    // sharp is the same step and plays it (Synth.getCustomFrequency), so spell
    // the note as 12 EDO does: F♯ a step above E in G major, not G♭.
    if (
        octaveLength === 12 &&
        isCustomTemperament(temperament) &&
        typeof note === "string" &&
        note in EQUIVALENTSHARPS
    ) {
        const spelled = getNote(...asWritten, null);
        if (spelled[0] === EQUIVALENTSHARPS[note] && spelled[1] === octave) {
            note = spelled[0];
        }
    }

    return [note, clampNumber(octave, 0, 10, octave), transpositionCents];
}

/**
 * The solfege slot a name stands for in a key and mode.
 *
 * An EDO with fewer steps than the mode has degrees puts two degrees on one
 * pitch, and the slot list holds one name per pitch, so the second name on a
 * shared pitch is not in it and an index lookup misses it. The slot of a name is
 * the position of its degree in the octave, counted from the step pattern, so
 * both names on one pitch answer with the same slot.
 * @function
 * @param {string} keySignature - The key signature string.
 * @param {string} name - A solfege name, in lower case.
 * @param {number} [edo] - Number of steps per octave (defaults to 12).
 * @returns {number} The slot, or -1 when the name is not a degree of the mode.
 */
var getSolfegeSlot = (keySignature, name, edo = 12) => {
    const obj = keySignatureToMode(keySignature);
    const halfSteps = getModePattern(obj[1], normalizeEDO(edo));
    // Only a seven-degree mode names its degrees do re mi fa sol la ti. A mode
    // with another number of degrees picks its names from its own spacing, so a
    // solfege name is not one of its degrees and this answers -1 for it.
    if (halfSteps.length !== 7) {
        return -1;
    }
    const degree = SOLFEGENAMES.indexOf(name);
    if (degree === -1) {
        return -1;
    }
    let slot = 0;
    for (let i = 0; i < degree; i++) {
        slot += halfSteps[i];
    }
    return slot;
};

var MusicUtilsPitchScale = {
    _enharmonicKeyForDoubleAccidental,
    NOTESYMBOLS,
    keySignatureToMode,
    getScaleAndHalfSteps,
    getSolfegeSlot,
    getSharpFlatPreference,
    pitchToNumber,
    getNoteFromInterval,
    numberToPitch,
    getNoteFromSolfege,
    getNote,
    transposeInRatioTable,
    _edoEnharmonicSlot
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicUtilsPitchScale;
}

if (typeof window !== "undefined") {
    window.MusicUtilsPitchScale = MusicUtilsPitchScale;
}
