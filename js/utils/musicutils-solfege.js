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

   _
 */

/*
   exported

   noteIsSolfege, splitSolfege, getI18nSolfNotes, splitI18nSolfege,
   i18nSolfege, splitScaleDegree, convertFromSolfege,
   convertFromSolfegeWithOctave, MusicUtilsSolfege
 */

// var, not const or let: a hoisted var in musicutils.js cannot redeclare a top-level const or let.

if (typeof module !== "undefined" && module.exports) {
    var MusicUtilsConstants =
        (typeof window !== "undefined" && window.MusicUtilsConstants) ||
        (typeof require !== "undefined" ? require("./musicutils-constants") : {});
    var { SHARP, FLAT, DOUBLESHARP, DOUBLEFLAT, SOLFNOTES, NATURAL, EQUIVALENTNATURALS } =
        MusicUtilsConstants;
    var MusicUtilsI18n =
        (typeof window !== "undefined" && window.MusicUtilsI18n) ||
        (typeof require !== "undefined" ? require("./musicutils-i18n") : {});
    var { SOLFEGECONVERSIONTABLE, FIXEDSOLFEGE1 } = MusicUtilsI18n;
}

/**
 * Check if a note string is in solfege.
 * @function
 * @param {string} note - The note string.
 * @returns {boolean} True if the note is in solfege, false otherwise.
 */
var noteIsSolfege = note => {
    // A Hertz value such as 440, or a missing note, is not a solfege name.
    if (typeof note !== "string") {
        return false;
    }
    if (SOLFEGECONVERSIONTABLE[note] !== undefined) {
        return false;
    }
    // Check normalized version (ASCII to Unicode)
    const altNote = note.replace("#", SHARP).replace("b", FLAT);
    if (SOLFEGECONVERSIONTABLE[altNote] !== undefined) {
        return false;
    }
    // The table only spells single accidentals, but scales outside 12 EDO name notes such as
    // E♭♭ (31 EDO) and D♯♯ (21 EDO), and 12-EDO scales use B𝄫 and C𝄪. A letter followed only
    // by accidentals is a note name, not a syllable: getSolfege used to hand these back
    // unchanged, so movable Do showed "B𝄫" where it should say fa.
    // The letter may be lowercase too, with or without accidentals ("c", "c#", "eb"); no solfege
    // syllable has this shape.
    if (/^[A-Ga-g](?:♯|♭|𝄪|𝄫|#|b|x)*$/u.test(note)) {
        return false;
    }
    return true;
};

/**
 * Split a solfege value into pitch and attributes.
 * @function
 * @param {string} value - The solfege value.
 * @returns {Array} An array containing pitch and attributes.
 */
var splitSolfege = value => {
    // Separate the pitch from any attributes, e.g., # or b
    if (value !== null && typeof value === "string" && value.length > 0) {
        let note, attr;
        if (SOLFNOTES.includes(value)) {
            note = value;
            attr = "";
        } else if (value.slice(0, 3) === "sol") {
            note = "sol";
            attr = value.slice(3, 5);
        } else {
            note = value.slice(0, 2);
            attr = value.slice(2, 4);
        }

        return [note, attr];
    }

    return ["sol", ""];
};

var getI18nSolfNotes = () => {
    //.TRANS: the note names must be separated by single spaces
    const solfnotes = _("ti la sol fa mi re do");
    if (typeof solfnotes !== "string") {
        return SOLFNOTES;
    }

    const translated = solfnotes.trim().split(/\s+/);
    if (translated.length !== SOLFNOTES.length || translated.some(note => note.length === 0)) {
        return SOLFNOTES;
    }

    return translated;
};

var splitI18nSolfege = value => {
    if (value !== null && typeof value === "string") {
        const solfnotes = getI18nSolfNotes();
        const lowerValue = value.toLowerCase();
        const matches = solfnotes
            .map((note, i) => ({ note, i }))
            .sort((a, b) => b.note.length - a.note.length);

        for (const match of matches) {
            const lowerNote = match.note.toLowerCase();
            if (lowerValue === lowerNote || lowerValue.startsWith(lowerNote)) {
                return [SOLFNOTES[match.i], value.slice(match.note.length)];
            }
        }
    }

    return splitSolfege(value);
};

/**
 * Internationalize a solfege note using i18n.
 * @function
 * @param {string} note - The solfege note.
 * @returns {string} The internationalized solfege note.
 */
var i18nSolfege = note => {
    // solfnotes_ is used in the interface for i18n
    const solfnotes_ = getI18nSolfNotes();
    const sourceObj = splitSolfege(note);
    const obj = splitI18nSolfege(note);

    if (!SOLFNOTES.includes(sourceObj[0]) && SOLFNOTES.includes(obj[0])) {
        return obj[0] + obj[1];
    }

    const i = SOLFNOTES.indexOf(obj[0]);
    if (i !== -1) {
        return solfnotes_[i] + obj[1];
    } else {
        // Check if the note is in a different language.
        const i = Object.values(solfnotes_).indexOf(obj[0]);
        if (i !== -1) {
            return SOLFNOTES[i] + obj[1];
        }
    }
    // Wasn't solfege so it doesn't need translation.
    return note;
};

/**
 * Split a scale degree value into note and attributes.
 * @function
 * @param {string} value - The scale degree value.
 * @returns {Array} An array containing note and attributes.
 */
var splitScaleDegree = value => {
    if (value === null || value === undefined || value === "") {
        return [5, NATURAL];
    }

    const str = String(value);
    const note = str.slice(0, 1);
    const attr = str.slice(1);
    return [note, attr];
};

function _normalizeSolfegeAccidentals(note) {
    return note
        .replace(/##|♯♯/g, DOUBLESHARP)
        .replace(/bb|♭♭/g, DOUBLEFLAT)
        .replace(/#/g, SHARP)
        .replace(/b/g, FLAT);
}

/**
 * Convert a solfege note to a common letter class.
 * @function
 * @param {string} note - The solfege note.
 * @returns {string} The converted note.
 */
var convertFromSolfege = note => {
    if (typeof note === "string") {
        const unicodeNote = _normalizeSolfegeAccidentals(note);
        if (Object.prototype.hasOwnProperty.call(FIXEDSOLFEGE1, unicodeNote)) {
            note = FIXEDSOLFEGE1[unicodeNote];
        } else if (Object.prototype.hasOwnProperty.call(EQUIVALENTNATURALS, unicodeNote)) {
            note = EQUIVALENTNATURALS[unicodeNote];
        }
    }
    // Convert to common letter class
    if (Object.prototype.hasOwnProperty.call(FIXEDSOLFEGE1, note)) {
        note = FIXEDSOLFEGE1[note];
    }
    if (Object.prototype.hasOwnProperty.call(EQUIVALENTNATURALS, note)) {
        note = EQUIVALENTNATURALS[note];
    }
    return note;
};

/**
 * Convert a solfege or note name to its canonical letter class and adjust
 * the paired SPN octave when enharmonic wrapping crosses the B/C boundary
 * (e.g. B♯4 -> ["C", 5], C♭4 -> ["B", 3], ti##4 -> ["C♯", 5], do𝄫4 -> ["B♭", 3]).
 * @function
 * @param {string} note - The solfege or note name.
 * @param {number} octave - The SPN octave paired with the note.
 * @returns {[string, number]} The converted note name and adjusted octave.
 */
var convertFromSolfegeWithOctave = (note, octave) => {
    const converter =
        typeof globalThis !== "undefined" && typeof globalThis.convertFromSolfege === "function"
            ? globalThis.convertFromSolfege
            : convertFromSolfege;
    const converted = converter(note);
    if (typeof note !== "string") {
        return [converted, octave];
    }
    const numOctave =
        typeof octave === "number"
            ? octave
            : typeof octave === "string" && octave.trim() !== ""
              ? Number(octave)
              : NaN;
    if (!Number.isFinite(numOctave)) {
        return [converted, octave];
    }
    const normalized = _normalizeSolfegeAccidentals(note.trim());
    const baseLetter = /^do(?:♯|♭|𝄪|𝄫)*$/u.test(normalized)
        ? "C"
        : /^ti(?:♯|♭|𝄪|𝄫)*$/u.test(normalized)
          ? "B"
          : normalized.charAt(0);
    const convertedLetter = typeof converted === "string" ? converted.charAt(0) : "";
    if (baseLetter === "B" && convertedLetter === "C") {
        return [converted, numOctave + 1];
    }
    if (baseLetter === "C" && convertedLetter === "B") {
        return [converted, numOctave - 1];
    }
    return [converted, octave];
};

var MusicUtilsSolfege = {
    noteIsSolfege,
    splitSolfege,
    getI18nSolfNotes,
    splitI18nSolfege,
    i18nSolfege,
    splitScaleDegree,
    convertFromSolfege,
    convertFromSolfegeWithOctave
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicUtilsSolfege;
}

if (typeof window !== "undefined") {
    window.MusicUtilsSolfege = MusicUtilsSolfege;
}
