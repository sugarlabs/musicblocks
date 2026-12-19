// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _, DOMParser, DRUM_MIDI_MAP, GCD, REVERSE_DRUM_MIDI_MAP */

/* exported setupActivityMxmlParser */

// PR 3 of 4 for MusicXML import: repeats, ties, and drum/unpitched parts. Slurs
// are intentionally not imported -- they're purely expressive in MusicXML (no
// pitch/duration/timing effect) and Music Blocks has no block that represents
// one; writing something half-equivalent would be worse than writing nothing.
// Wiring this into the app's Load menu is PR 4.
//
// Lyrics are imported the way Music Blocks already writes them: a print block
// nested inside the note (see issue #948), which LilyPond export reads as a
// lyric. Each MusicXML verse becomes its own print, so the verses stay
// separately editable, and <syllabic> becomes the trailing hyphen a singer
// reads between syllables of the same word.

// Maps a MusicXML <alter> value to the Music Blocks Unicode accidental suffix
// appended to the bare step letter. Double sharp/flat use the standard MB symbols.
const _MXML_ALTER_SUFFIX = {
    "-2": "𝄫",
    "-1": "♭",
    "0": "",
    "1": "♯",
    "2": "𝄪"
};

// Maps a MusicXML <type> element (note-value name) to its denominator as a Music
// Blocks fraction, e.g. "quarter" -> 4 (a quarter note is 1/4).
const _MXML_TYPE_DENOMINATOR = {
    "whole": 1,
    "half": 2,
    "quarter": 4,
    "eighth": 8,
    "16th": 16,
    "32nd": 32,
    "64th": 64,
    "128th": 128,
    "256th": 256
};

// MusicXML leaves dynamic playback levels to the application. Keep mp at the
// Music Blocks default synth volume and space the other common markings around it.
const _MXML_DYNAMIC_VOLUMES = {
    pp: 20,
    p: 35,
    mp: 50,
    mf: 65,
    f: 80,
    ff: 100
};

// Alternate endings are expanded into individual blocks because a Music
// Blocks repeat clamp has no final-pass branch. Keep that expansion bounded;
// larger repeat counts retain the existing repeat-clamp representation.
const _MAX_FLATTENED_ENDING_REPETITIONS = 16;

const _text = (parent, tag) => parent.querySelector(`:scope > ${tag}`)?.textContent ?? null;

const _isUsableFraction = fraction => {
    if (!Array.isArray(fraction) || fraction.length !== 2) {
        return false;
    }

    const [numerator, denominator] = fraction;
    const value = numerator / denominator;

    return (
        Number.isFinite(numerator) &&
        Number.isFinite(denominator) &&
        numerator > 0 &&
        denominator > 0 &&
        Number.isFinite(value) &&
        value > 0
    );
};

const _decimalToFraction = value => {
    if (!Number.isFinite(value) || value <= 0) {
        return null;
    }

    if (Number.isInteger(value)) {
        return [value, 1];
    }

    const [mantissa, exponentText] = value.toString().toLowerCase().split("e");
    const exponent = Number(exponentText ?? 0);
    const decimalPlaces = (mantissa.split(".")[1] ?? "").length;
    const scale = 10 ** Math.max(0, decimalPlaces - exponent);

    if (!Number.isFinite(scale) || scale <= 0) {
        return null;
    }

    const numerator = Math.round(value * scale);

    if (!Number.isFinite(numerator) || numerator <= 0) {
        return null;
    }

    const divisor = GCD(numerator, scale);

    if (!Number.isFinite(divisor) || divisor <= 0) {
        return null;
    }

    const result = [numerator / divisor, scale / divisor];

    return _isUsableFraction(result) ? result : null;
};

const _toIntegerFraction = ([numerator, denominator]) => {
    const numeratorFraction = _decimalToFraction(numerator);
    const denominatorFraction = _decimalToFraction(denominator);

    if (numeratorFraction === null || denominatorFraction === null) {
        return null;
    }

    const [numeratorValue, numeratorScale] = numeratorFraction;
    const [denominatorValue, denominatorScale] = denominatorFraction;

    const top = numeratorValue * denominatorScale;
    const bottom = numeratorScale * denominatorValue;

    if (!_isUsableFraction([top, bottom])) {
        return null;
    }

    const divisor = GCD(top, bottom);

    if (!Number.isFinite(divisor) || divisor <= 0) {
        return null;
    }

    const result = [top / divisor, bottom / divisor];

    return result.every(Number.isInteger) && _isUsableFraction(result) ? result : null;
};

const _addFractionsWithoutCrossMultiplication = ([n1, d1], [n2, d2]) => {
    const left = [n1, d1];
    const right = [n2, d2];

    if (!_isUsableFraction(left) || !_isUsableFraction(right)) {
        return [1, 4];
    }

    // Keep the smaller denominator and scale the other numerator down toward it.
    // This avoids multiplying the two denominators together.
    const useFirstDenominator = d1 <= d2;
    const denominator = useFirstDenominator ? d1 : d2;
    const numerator = useFirstDenominator ? n1 + n2 * (d1 / d2) : n1 * (d2 / d1) + n2;

    const value = n1 / d1 + n2 / d2;
    const directResult = [numerator, denominator];

    if (
        _isUsableFraction(directResult) &&
        Number.isFinite(value) &&
        numerator / denominator === value
    ) {
        return directResult;
    }

    // If retaining either original scale would overflow, preserve the numeric
    // duration using the largest denominator that still keeps the pair finite.

    if (!Number.isFinite(value) || value <= 0) {
        return [1, 4];
    }

    // Exact fraction scaling is no longer safe here.
    // Preserve the finite numeric duration instead.
    return [value, 1];
};

// Keep tie durations reduced as they accumulate. Multiplying denominators on
// every note can overflow before the resulting divide block is ever evaluated.
const _addFractions = ([n1, d1], [n2, d2]) => {
    const left = [n1, d1];
    const right = [n2, d2];

    if (!_isUsableFraction(left) || !_isUsableFraction(right)) {
        return [1, 4];
    }

    // Convert decimal MusicXML components into integer fractions when the
    // conversion stays finite. Otherwise use the safe numeric fallback below.
    if (![n1, d1, n2, d2].every(Number.isInteger)) {
        const integerLeft = _toIntegerFraction(left);
        const integerRight = _toIntegerFraction(right);

        if (integerLeft !== null && integerRight !== null) {
            return _addFractions(integerLeft, integerRight);
        }

        return _addFractionsWithoutCrossMultiplication(left, right);
    }

    // Reduce both fractions before any cross-multiplication. This keeps very
    // large but reducible operands from overflowing during the addition itself.
    const firstDivisor = GCD(n1, d1);
    const secondDivisor = GCD(n2, d2);

    if (
        !Number.isFinite(firstDivisor) ||
        firstDivisor <= 0 ||
        !Number.isFinite(secondDivisor) ||
        secondDivisor <= 0
    ) {
        return _addFractionsWithoutCrossMultiplication(left, right);
    }

    n1 /= firstDivisor;
    d1 /= firstDivisor;
    n2 /= secondDivisor;
    d2 /= secondDivisor;

    const common = GCD(d1, d2);

    if (!Number.isFinite(common) || common <= 0) {
        return _addFractionsWithoutCrossMultiplication(left, right);
    }

    const numerator = n1 * (d2 / common) + n2 * (d1 / common);
    const denominator = (d1 / common) * d2;

    if (!_isUsableFraction([numerator, denominator])) {
        return _addFractionsWithoutCrossMultiplication(left, right);
    }

    const divisor = GCD(numerator, denominator);

    if (!Number.isFinite(divisor) || divisor <= 0) {
        return _addFractionsWithoutCrossMultiplication(left, right);
    }

    const result = [numerator / divisor, denominator / divisor];

    return _isUsableFraction(result)
        ? result
        : _addFractionsWithoutCrossMultiplication(left, right);
};

// Whether two note "content" values (pitch/drum/rest, as built in
// _processPart) are the same. A real tie is always same-pitch; used to
// decide whether a <tie type="stop"/> note genuinely continues the open
// chain, or just happens to carry a tie tag that doesn't actually apply to it.
// A chord is compared as a set: MusicXML doesn't fix the order its <chord/>
// notes are written in, so C-E tied to E-C is still the same chord.
const _contentsEqual = (a, b) => {
    if (a === null || b === null) return a === b;
    if (a.type !== b.type) return false;
    const membersOf = c => [c, ...(c.chord ?? [])].map(m => `${m.name}/${m.octave ?? ""}`).sort();
    return membersOf(a).join(" ") === membersOf(b).join(" ");
};

const _noteContent = (noteEl, instrumentMap, interval = null) => {
    const unpitchedEl = noteEl.querySelector(":scope > unpitched");
    const pitchEl = noteEl.querySelector(":scope > pitch");
    const isRest =
        noteEl.querySelector(":scope > rest") !== null ||
        noteEl.querySelector(":scope > cue") !== null ||
        (pitchEl === null && unpitchedEl === null);

    if (isRest) return null;
    if (unpitchedEl !== null) return { type: "drum", name: _drumName(noteEl, instrumentMap) };
    return { type: "pitch", ..._pitchToNoteName(pitchEl, interval) };
};

function _firstEndingTieStopHasStaccato(
    partEl,
    measureEl,
    barlineEl,
    content,
    instrumentMap,
    interval = null
) {
    const measures = Array.from(partEl.querySelectorAll(":scope > measure"));
    const measureIndex = measures.indexOf(measureEl);
    for (let index = measureIndex; index < measures.length; index++) {
        const children = measures[index].children;
        const start = index === measureIndex ? Array.from(children).indexOf(barlineEl) + 1 : 0;
        for (let childIndex = start; childIndex < children.length; childIndex++) {
            const child = children[childIndex];
            if (child.tagName === "barline") {
                const endingType = child.querySelector(":scope > ending")?.getAttribute("type");
                const repeatDirection = child
                    .querySelector(":scope > repeat")
                    ?.getAttribute("direction");
                if (
                    endingType === "stop" ||
                    endingType === "discontinue" ||
                    repeatDirection === "backward"
                ) {
                    return false;
                }
                continue;
            }
            if (
                child.tagName !== "note" ||
                child.querySelector(":scope > chord, :scope > grace") !== null
            ) {
                continue;
            }

            const hasTieStop = child.querySelector(':scope > tie[type="stop"]') !== null;
            return (
                hasTieStop &&
                _contentsEqual(_noteContent(child, instrumentMap, interval), content) &&
                child.querySelector(":scope > notations > articulations > staccato") !== null
            );
        }
    }
    return false;
}

// A note's <time-modification> as [actual-notes, normal-notes], the ratio a
// tuplet is played at, or 1:1 for a note that is not in one. Anything missing or
// not a positive number is read as 1:1, so a malformed tuplet keeps its written
// length rather than becoming zero or NaN.
const _timeModification = noteEl => {
    const el = noteEl.querySelector(":scope > time-modification");
    if (el === null) return [1, 1];
    const actual = Number(_text(el, "actual-notes"));
    const normal = Number(_text(el, "normal-notes"));

    if (!Number.isFinite(actual) || !Number.isFinite(normal) || actual <= 0 || normal <= 0) {
        return [1, 1];
    }

    return [actual, normal];
};

/**
 * A note's length as a Music Blocks [numerator, denominator] fraction.
 *
 * Prefers <type> (+ a <dot/> count), the semantic note-value name real-world
 * MusicXML files carry, since it reads directly as a fraction with no rounding.
 * Falls back to <duration>/divisions (quarter-note-relative) when <type> is
 * absent, which is what this project's own exporter (js/mxml.js) relies on --
 * necessary for round-tripping a file this project wrote itself.
 *
 * A note with d dots lasts (2^(d+1) - 1) / (denominator * 2^d) of a whole note,
 * the same closed-form multiplier js/mxml.js's own exporter comments reference.
 *
 * @param {Element} noteEl - a MusicXML <note> element
 * @param {number} divisions - <divisions> in force for this note (divisions
 *     per quarter note)
 * @returns {[number, number]} [numerator, denominator]
 */
function _noteDuration(noteEl, divisions) {
    const typeName = _text(noteEl, "type");
    const durationText = _text(noteEl, "duration");
    const hasValidDivisions = Number.isFinite(divisions) && divisions > 0;
    // A whole-measure rest lasts the measure whatever <type> it is drawn
    // with: PhotoScore writes a 3/4 bar's rest as <type>whole</type> over a
    // three-beat <duration> (musescore.org/en/node/51611, the same bug in
    // MuseScore's importer), and reading the type made every bar after it a
    // beat late. Its <duration> is the length that counts.
    // An empty or non-numeric <duration> says nothing, so it doesn't outrank
    // <type> (Number("") is 0, not "missing").
    // A cue note is imported as a rest that holds its place in time, and
    // <duration> is what advances the position; its <type> only says how the
    // small cue is drawn.
    const measureRestLength = durationText?.trim() ? Number(durationText) : NaN;
    const isMeasureRest = noteEl.querySelector(":scope > rest")?.getAttribute("measure") === "yes";
    const isCue = noteEl.querySelector(":scope > cue") !== null;
    const durationWins =
        (isMeasureRest || isCue) &&
        Number.isFinite(measureRestLength) &&
        measureRestLength > 0 &&
        hasValidDivisions;

    if (!durationWins && typeName !== null && typeName in _MXML_TYPE_DENOMINATOR) {
        const dots = noteEl.querySelectorAll(":scope > dot").length;
        const denominator = _MXML_TYPE_DENOMINATOR[typeName];
        // <type> is the note as written, so a tuplet note has to be shortened by
        // its ratio. <duration> below needs no such adjustment, having it already.
        const [actual, normal] = _timeModification(noteEl);
        const computedDuration = [(2 ** (dots + 1) - 1) * normal, denominator * 2 ** dots * actual];

        if (_isUsableFraction(computedDuration)) {
            return computedDuration;
        }
    }

    if (durationText !== null && hasValidDivisions) {
        // duration is in divisions; a quarter note is `divisions` divisions long.
        const duration = Number(durationText);

        if (durationText.trim() !== "" && Number.isFinite(duration) && duration > 0) {
            const computedDuration = [duration, divisions * 4];

            if (_isUsableFraction(computedDuration)) {
                return computedDuration;
            }
        }
    }

    // Fall back rather than producing a zero, negative, underflowed, or
    // non-finite-length block.
    return [1, 4];
}

// Semitones above C of each step letter, for moving a spelled pitch by a
// <transpose> interval.
const _MXML_STEP_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const _MXML_STEPS = "CDEFGAB";

/**
 * The interval a part's <transpose> puts between its written and sounding
 * pitch, or null for none. A B-flat clarinet is written a major second above
 * where it sounds (<diatonic>-1</diatonic><chromatic>-2</chromatic>), and
 * Music Blocks plays what it reads, so the importer has to move the notes
 * itself. <octave-change> folds into both counts; <diatonic> is optional, and
 * without it the nearest number of steps for <chromatic> stands in.
 * @param {Element|null} transposeEl - a MusicXML <transpose> element
 * @returns {{diatonic: number, chromatic: number}|null}
 */
function _transposeInterval(transposeEl) {
    if (transposeEl === null) return null;
    const chromatic = Number(_text(transposeEl, "chromatic"));
    if (!Number.isFinite(chromatic)) return null;
    const diatonicText = _text(transposeEl, "diatonic");
    const diatonic = Number.isInteger(Number(diatonicText ?? "x"))
        ? Number(diatonicText)
        : Math.round((chromatic * 7) / 12);
    const octaveChange = Number(_text(transposeEl, "octave-change") ?? "0");
    const octaves = Number.isInteger(octaveChange) ? octaveChange : 0;
    if (diatonic === 0 && chromatic === 0 && octaves === 0) return null;
    return { diatonic: diatonic + 7 * octaves, chromatic: chromatic + 12 * octaves };
}

/**
 * The <transpose> in force for staff 1 of a measure's <attributes>, the only
 * staff this importer reads (it stops at the first <backup>).
 * @param {Element} attributesEl - a MusicXML <attributes> element
 * @returns {Element|null}
 */
function _staffOneTranspose(attributesEl) {
    for (const el of attributesEl.querySelectorAll(":scope > transpose")) {
        const number = el.getAttribute("number");
        if (number === null || number === "1") return el;
    }
    return null;
}

/**
 * A <pitch> element's step+alter as a Music Blocks note name, and its octave,
 * moved from written to sounding pitch when the part transposes.
 * @param {Element} pitchEl - a MusicXML <pitch> element
 * @param {{diatonic: number, chromatic: number}|null} [interval] - from
 *     _transposeInterval
 * @returns {{name: string, octave: number}}
 */
function _pitchToNoteName(pitchEl, interval = null) {
    let step = _text(pitchEl, "step") ?? "C";
    const alter = _text(pitchEl, "alter") ?? "0";
    let octave = Number(_text(pitchEl, "octave") ?? "4");
    // MusicXML defines <alter> as a decimal value, so equivalent integer
    // spellings such as "1.0" and "+1" must produce the same accidental.
    let normalizedAlter = Number(alter);
    if (interval !== null && step in _MXML_STEP_SEMITONES) {
        // Move the letter by the diatonic steps, then make up the semitones
        // with the accidental, so D written for a B-flat clarinet reads C
        // and C reads B-flat, not A-sharp.
        const semitones =
            octave * 12 + _MXML_STEP_SEMITONES[step] + normalizedAlter + interval.chromatic;
        const steps = octave * 7 + _MXML_STEPS.indexOf(step) + interval.diatonic;
        step = _MXML_STEPS[((steps % 7) + 7) % 7];
        octave = Math.floor(steps / 7);
        normalizedAlter = semitones - (octave * 12 + _MXML_STEP_SEMITONES[step]);
    }
    const suffix =
        Number.isInteger(normalizedAlter) && normalizedAlter in _MXML_ALTER_SUFFIX
            ? _MXML_ALTER_SUFFIX[normalizedAlter]
            : "";
    return { name: step + suffix, octave };
}

// General MIDI kit pieces that REVERSE_DRUM_MIDI_MAP leaves out, each paired
// with the nearest Music Blocks drum so a standard kit part doesn't send
// them all to the kick.
const _MXML_GM_DRUM_FALLBACK = {
    35: "kick drum", // Acoustic Bass Drum
    44: "hi hat", // Pedal Hi-Hat
    46: "hi hat", // Open Hi-Hat
    45: "tom tom", // Low Tom
    48: "tom tom", // Hi-Mid Tom
    51: "ride bell", // Ride Cymbal 1
    57: "crash", // Crash Cymbal 2
    59: "ride bell" // Ride Cymbal 2
};

// "Hi-Hat", "hi hat" and "HiHat" all name the same drum.
const _drumKey = name => name.toLowerCase().replace(/[^a-z]/g, "");

/**
 * Builds a lookup map from score-instrument and midi-instrument ids to the
 * resolved Music Blocks drum name.
 *
 * js/mxml.js writes <instrument-name> as the drum name itself ("snare drum"),
 * but other programs write their own names: the MusicXML tutorial's drum kit
 * has "Snare Drum", "Kick Drum", "Crash Cymbal", "Hi-Hat Closed" and
 * "Cowbell". Singer.DrumActions.GetDrumname matches names exactly and plays
 * anything else as the default drum, so that kit came in as five kick drums.
 * So: a name that is a Music Blocks drum up to case and punctuation is used;
 * otherwise the <midi-unpitched> key on the matching <midi-instrument>
 * (1-based, so GM key + 1, as js/mxml.js writes it) picks the drum through
 * the reverse map js/midi.js's importer uses, with the name settling a key
 * two drums share (56 is both "japanese drum" and "cow bell"). Falls back to
 * "kick drum" when nothing resolves, as js/midi.js does.
 *
 * Caching these resolutions in a Map before walking parts avoids calling
 * querySelectorAll and performing repeat name/GM lookups for every drum note.
 *
 * @param {Document} doc - the whole document
 * @returns {Map<string, string>}
 */
function _buildInstrumentMap(doc) {
    const scoreInstruments = new Map();
    for (const el of doc.querySelectorAll("score-instrument")) {
        const id = el.getAttribute("id");
        if (id && !scoreInstruments.has(id)) {
            scoreInstruments.set(id, el);
        }
    }

    const midiInstruments = new Map();
    for (const el of doc.querySelectorAll("midi-instrument")) {
        const id = el.getAttribute("id");
        if (id && !midiInstruments.has(id)) {
            midiInstruments.set(id, el);
        }
    }

    const drums = typeof DRUM_MIDI_MAP !== "undefined" ? Object.keys(DRUM_MIDI_MAP) : [];
    const allIds = new Set([...scoreInstruments.keys(), ...midiInstruments.keys()]);
    const map = new Map();

    for (const id of allIds) {
        const scoreInstrument = scoreInstruments.get(id);
        const name = scoreInstrument ? _text(scoreInstrument, "instrument-name")?.trim() : null;
        const key = name ? _drumKey(name) : "";
        const named = drums.find(drum => _drumKey(drum) === key);
        if (named) {
            map.set(id, named);
            continue;
        }

        const midiInstrument = midiInstruments.get(id);
        const gmKey = midiInstrument ? Number(_text(midiInstrument, "midi-unpitched")) - 1 : NaN;
        if (Number.isInteger(gmKey)) {
            const candidates =
                typeof REVERSE_DRUM_MIDI_MAP !== "undefined"
                    ? (REVERSE_DRUM_MIDI_MAP[gmKey] ?? [])
                    : [];
            const mapped =
                candidates.find(drum => _drumKey(drum) === key) ??
                candidates[0] ??
                _MXML_GM_DRUM_FALLBACK[gmKey];
            if (mapped) {
                map.set(id, mapped);
                continue;
            }
        }

        map.set(id, name || "kick drum");
    }

    return map;
}

/**
 * The Music Blocks drum name for an unpitched <note>, from the instrument its
 * <instrument id> references in <part-list>.
 *
 * Falls back to "kick drum" when the note has no <instrument> reference or its
 * id does not resolve, the same default js/midi.js's own importer uses.
 *
 * @param {Element} noteEl - a MusicXML <note> element with an <unpitched> child
 * @param {Map<string, string>} instrumentMap - lookup map from instrument id to drum name
 * @returns {string}
 */
function _drumName(noteEl, instrumentMap) {
    const instrumentId = noteEl.querySelector(":scope > instrument")?.getAttribute("id");
    if (!instrumentId) return "kick drum";
    return instrumentMap.get(instrumentId) ?? "kick drum";
}

// Inverse of js/mxml.js's _MAJOR_FIFTHS: a <fifths> count -> the major-key tonic
// (ASCII sharp/flat) that carries it. Only the -7..7 range js/mxml.js's own range
// check allows through for a *major* key; see _keySignature for how a non-major
// mode's fifths count is converted back to this range before the lookup.
const _MXML_FIFTHS_TO_MAJOR_TONIC = {
    "-7": "Cb",
    "-6": "Gb",
    "-5": "Db",
    "-4": "Ab",
    "-3": "Eb",
    "-2": "Bb",
    "-1": "F",
    "0": "C",
    "1": "G",
    "2": "D",
    "3": "A",
    "4": "E",
    "5": "B",
    "6": "F#",
    "7": "C#",
    // No file writes a major key this far round the circle of fifths, but a
    // minor (or other non-major) mode can land a majorTonicFifths value out
    // here: G# minor is <fifths>5</fifths>, A# minor is <fifths>7</fifths>,
    // Fb lydian is <fifths>-7</fifths> -- all ordinary, in range, real values.
    // Mirrors js/mxml.js's own _MAJOR_FIFTHS, which carries these same four
    // entries for the same reason (see its comment there).
    "8": "G#",
    "9": "D#",
    "10": "A#",
    "-8": "Fb"
};

// How far each mode's key signature sits from the major key on the same tonic.
// Restricted to the modes MusicXML's own <mode> element actually defines (the
// diatonic church modes plus the major/minor and ionian/aeolian aliases) -- not
// js/mxml.js's export-only pentatonic/blues aliases, which <mode> was never
// meant to carry and no notation program would write there.
const _MXML_MODE_FIFTHS_OFFSET = {
    major: 0,
    ionian: 0,
    lydian: 1,
    mixolydian: -1,
    dorian: -2,
    minor: -3,
    aeolian: -3,
    phrygian: -4,
    locrian: -5
};

// Maps a MusicXML <mode> value to the Music Blocks mode name in MUSICALMODES.
const _MXML_MODE_NAME = {
    major: "major",
    ionian: "major",
    lydian: "lydian",
    mixolydian: "mixolydian",
    dorian: "dorian",
    minor: "minor",
    aeolian: "minor",
    phrygian: "phrygian",
    locrian: "locrian"
};

const _MXML_ASCII_ACCIDENTAL_SUFFIX = { "#": "♯", "b": "♭", "": "" };

const _MXML_BEAT_UNIT_QUARTERS = {
    "maxima": 32,
    "long": 16,
    "breve": 8,
    "whole": 4,
    "half": 2,
    "quarter": 1,
    "eighth": 1 / 2,
    "16th": 1 / 4,
    "32nd": 1 / 8,
    "64th": 1 / 16,
    "128th": 1 / 32,
    "256th": 1 / 64,
    "512th": 1 / 128,
    "1024th": 1 / 256
};

/**
 * Converts a regular MusicXML <metronome> mark to quarter notes per minute.
 * @param {Element|null} metronomeEl - a MusicXML <metronome> element
 * @returns {number|null}
 */
function _metronomeTempo(metronomeEl) {
    if (metronomeEl === null) return null;

    const beatUnitDuration = beatUnitEl => {
        const quarters = _MXML_BEAT_UNIT_QUARTERS[_text(beatUnitEl, "beat-unit")?.trim()];
        if (quarters === undefined) return null;

        const dots = beatUnitEl.querySelectorAll(":scope > beat-unit-dot").length;
        return quarters * (2 - 1 / 2 ** dots);
    };

    let quarters = beatUnitDuration(metronomeEl);
    if (quarters === null) return null;
    for (const tiedBeatUnit of metronomeEl.querySelectorAll(":scope > beat-unit-tied")) {
        const tiedDuration = beatUnitDuration(tiedBeatUnit);
        if (tiedDuration === null) return null;
        quarters += tiedDuration;
    }

    const perMinute = Number(_text(metronomeEl, "per-minute"));
    if (!Number.isFinite(perMinute) || perMinute <= 0) return null;

    const tempo = perMinute * quarters;
    return Number.isFinite(tempo) && tempo > 0 ? tempo : null;
}

/**
 * Returns the Music Blocks volume for a supported MusicXML <dynamics>
 * element, or null when there is no supported marking.
 * @param {Element|null} dynamicsEl - a MusicXML <dynamics> element
 * @returns {number|null}
 */
function _dynamicVolume(dynamicsEl) {
    if (dynamicsEl === null) return null;

    for (const marking of dynamicsEl.children) {
        const volume = _MXML_DYNAMIC_VOLUMES[marking.tagName];
        if (volume !== undefined) return volume;
    }

    return null;
}

/**
 * Returns the volume for a supported dynamic marking in a MusicXML
 * <direction>, or null when there is no supported marking.
 * @param {Element} directionEl - a MusicXML <direction> element
 * @returns {number|null}
 */
function _directionDynamicVolume(directionEl) {
    // Positioning an offset direction requires timeline-aware placement. Until
    // that is supported, skip it rather than attaching it to the next note.
    if (directionEl.querySelector(":scope > offset") !== null) return null;

    return _dynamicVolume(directionEl.querySelector(":scope > direction-type > dynamics"));
}

/**
 * A part's key signature as a Music Blocks {root, mode} pair, from its first
 * <attributes><key><fifths> (+ optional <mode>), defaulting to C major when
 * absent, unparseable, or outside the range a reasonable key signature covers.
 *
 * <fifths> alone only pins down the major key it belongs to; <mode> (when
 * present) says which of that major key's relative modes the music is
 * actually in, found by reversing js/mxml.js's own _keyFifths formula:
 * fifths = majorTonicFifths + modeOffset, so majorTonicFifths = fifths - modeOffset.
 *
 * @param {Element} partEl - a MusicXML <part> element
 * @returns {{root: string, mode: string}}
 */
function _keySignature(partEl) {
    const keyEl = partEl.querySelector(":scope > measure:first-child > attributes > key");
    return _readKeySignature(keyEl) ?? { root: "C", mode: "major" };
}

function _readKeySignature(keyEl) {
    const fifthsText = keyEl && _text(keyEl, "fifths");
    if (fifthsText === null || fifthsText === undefined || fifthsText.trim() === "") return null;

    // A transposing part writes its key signature at written pitch too (D major
    // for a B-flat clarinet playing in C). An interval of d steps and c
    // semitones moves a key 7c - 12d places round the circle of fifths.
    // The <transpose> in force can sit in an earlier <attributes> than the
    // key's own, so take the last one up to and including the key's.
    let transposeEl = null;
    const partEl = keyEl.closest("part");
    for (const attributesEl of partEl ? partEl.querySelectorAll("measure > attributes") : []) {
        transposeEl = _staffOneTranspose(attributesEl) ?? transposeEl;
        if (attributesEl === keyEl.parentElement) break;
    }
    const interval = _transposeInterval(transposeEl);
    const fifths =
        Number(fifthsText) + (interval ? 7 * interval.chromatic - 12 * interval.diatonic : 0);
    const modeText = (_text(keyEl, "mode") ?? "major").toLowerCase();
    const offset = _MXML_MODE_FIFTHS_OFFSET[modeText] ?? 0;
    const majorTonicFifths = fifths - offset;

    const tonicAscii = _MXML_FIFTHS_TO_MAJOR_TONIC[String(majorTonicFifths)];
    if (tonicAscii === undefined) return null;

    const root = tonicAscii[0] + (_MXML_ASCII_ACCIDENTAL_SUFFIX[tonicAscii[1] ?? ""] ?? "");
    const mode = _MXML_MODE_NAME[modeText] ?? "major";
    return { root, mode };
}

function _createMxmlKeyBlocks(id, key, prevId, nextId = id + 3) {
    return [
        [id, "setkey2", 0, 0, [prevId, id + 1, id + 2, nextId]],
        [id + 1, ["notename", { value: key.root }], 0, 0, [id]],
        [id + 2, ["modename", { value: key.mode }], 0, 0, [id]]
    ];
}

/**
 * The score-wide tempo that appears at the very beginning, before any musical
 * time has elapsed. Later tempos belong in the note flow.
 * @param {Array<{measureIndex: number, offset: number, tempoBpm: number}>} tempoChanges
 * @returns {number|null}
 */
function _initialTempo(tempoChanges) {
    const initialChanges = tempoChanges.filter(
        change => change.measureIndex === 0 && change.offset === 0
    );
    return initialChanges.length > 0 ? initialChanges[initialChanges.length - 1].tempoBpm : null;
}

/**
 * Collects valid MusicXML tempo directions into a score-wide timeline. Offsets
 * are measured in quarter notes, so the same change can be placed correctly in
 * every part even when their <divisions> values differ.
 * @param {NodeListOf<Element>} partEls
 * @returns {Array<{measureIndex: number, offset: number, tempoBpm: number}>}
 */
function _tempoChanges(partEls) {
    const changes = [];

    partEls.forEach(partEl => {
        let divisions = 1;
        partEl.querySelectorAll(":scope > measure").forEach((measureEl, measureIndex) => {
            let offset = 0;
            let pastFirstVoice = false;
            for (const child of measureEl.children) {
                if (child.tagName === "backup") pastFirstVoice = true;
                if (child.tagName === "attributes") {
                    const divisionsText = _text(child, "divisions");
                    if (divisionsText !== null) divisions = Number(divisionsText);
                    continue;
                }
                if (pastFirstVoice) continue;
                if (child.tagName === "direction" || child.tagName === "sound") {
                    const soundEl =
                        child.tagName === "sound"
                            ? child
                            : child.querySelector(":scope > sound[tempo]");
                    const soundTempo = Number(soundEl?.getAttribute("tempo"));
                    const hasSoundTempo = Number.isFinite(soundTempo) && soundTempo > 0;
                    const metronomeTempo =
                        child.tagName === "direction"
                            ? _metronomeTempo(
                                  child.querySelector(":scope > direction-type > metronome")
                              )
                            : null;
                    const tempoBpm = hasSoundTempo ? soundTempo : metronomeTempo;
                    const directionOffset =
                        child.tagName === "direction"
                            ? child.querySelector(':scope > offset[sound="yes"]')
                            : null;
                    const soundOffset = Number(
                        (soundEl ? _text(soundEl, "offset") : null) ?? directionOffset?.textContent
                    );
                    if (Number.isFinite(tempoBpm) && tempoBpm > 0) {
                        changes.push({
                            measureIndex,
                            offset:
                                Number.isFinite(soundOffset) && divisions > 0
                                    ? offset + soundOffset / divisions
                                    : offset,
                            tempoBpm
                        });
                    }
                    continue;
                }

                if (child.tagName === "forward") {
                    const length = Number(_text(child, "duration"));
                    if (Number.isFinite(length) && length > 0 && divisions > 0) {
                        offset += length / divisions;
                    }
                    continue;
                }

                if (
                    child.tagName === "note" &&
                    child.querySelector(":scope > chord, :scope > grace") === null
                ) {
                    const [numerator, denominator] = _noteDuration(child, divisions);
                    offset += (numerator * 4) / denominator;
                }
            }
        });
    });

    return changes
        .sort((a, b) => a.measureIndex - b.measureIndex || a.offset - b.offset)
        .filter(
            (change, index) =>
                index === 0 ||
                change.measureIndex !== changes[index - 1].measureIndex ||
                change.offset !== changes[index - 1].offset ||
                change.tempoBpm !== changes[index - 1].tempoBpm
        );
}

// <syllabic> values that mean "this word continues on the next note". Music
// Blocks' lyric convention writes the break as a trailing hyphen -- the shape
// a singer reads -- so begin/middle syllables get one and end/single don't.
const _MXML_SYLLABIC_HYPHEN = new Set(["begin", "middle"]);

// An empty <elision/> leaves the symbol to the application (MusicXML 4.0).
// The undertie is the usual one, and it keeps the two syllables apart instead
// of joining them into what reads as a single word.
const _MXML_DEFAULT_ELISION = "‿";

// An <elision> counts as empty when it has no text, or only the indentation a
// pretty-printed file puts between its tags (spaces around a line break). A
// space on its own is a symbol the score chose, so it stays.
const _MXML_EMPTY_ELISION = /^([\t ]*[\n\r][\t\n\r ]*)?$/;

// Verse numbers are strings in MusicXML ("1", "2", ...), so order them
// numerically: a score with ten verses reads 1, 2, 10, not 1, 10, 2.
const _byVerseNumber = (a, b) => a.number.localeCompare(b.number, undefined, { numeric: true });

/**
 * A note's <lyric> lines, one per verse, in verse-number order.
 *
 * A <lyric> carries one syllable; <syllabic> says whether that syllable
 * begins, continues, or ends a word (or stands alone). An <elision> joins
 * another syllable onto the same note, and each elided syllable may carry its
 * own <syllabic>, so the last one decides whether the word goes on to the next
 * note. An empty <text> is a melisma continuation (<extend/>) or an empty
 * verse slot, so it adds no line rather than a blank print. A <lyric> with no
 * number is verse 1, MusicXML's own default.
 *
 * @param {Element} noteEl - a MusicXML <note> element
 * @returns {Array<{number: string, text: string}>}
 */
function _lyricTexts(noteEl) {
    const lines = [];
    for (const lyricEl of noteEl.querySelectorAll(":scope > lyric")) {
        const parts = Array.from(lyricEl.querySelectorAll(":scope > text, :scope > elision"));
        if (!parts.some(el => el.localName === "text" && el.textContent.trim() !== "")) continue;
        const raw = parts
            .map(el =>
                el.localName === "elision" && _MXML_EMPTY_ELISION.test(el.textContent)
                    ? _MXML_DEFAULT_ELISION
                    : el.textContent
            )
            .join("")
            .trim();
        const syllabics = lyricEl.querySelectorAll(":scope > syllabic");
        const syllabic = (syllabics[syllabics.length - 1]?.textContent ?? "").trim();
        const text = _MXML_SYLLABIC_HYPHEN.has(syllabic) && !raw.endsWith("-") ? `${raw}-` : raw;
        lines.push({ number: lyricEl.getAttribute("number") ?? "1", text });
    }
    return lines.sort(_byVerseNumber);
}

/**
 * Combines the lyric lines a tie's notes carry, keeping the first non-empty
 * text for each verse. A tie's lyric normally sits on its first note, and a
 * continuation's <lyric> (when present at all) repeats or extends it, so the
 * first text is the one the merged note should keep.
 *
 * @param {Array<{number: string, text: string}>} existing
 * @param {Array<{number: string, text: string}>} incoming
 * @returns {Array<{number: string, text: string}>}
 */
function _mergeLyrics(existing, incoming) {
    const byVerse = new Map(existing.map(line => [line.number, line]));
    for (const line of incoming) {
        if (!byVerse.has(line.number)) byVerse.set(line.number, line);
    }
    return [...byVerse.values()].sort(_byVerseNumber);
}

/**
 * Builds the block literals for one note, drum hit or rest, in the same shape
 * js/activity/abc-parser.js's _createPitchBlocks uses: a newnote wrapper
 * (divide/number/number for the fraction, vspace), then the note's content,
 * then a trailing hidden spacer.
 *
 * The content is pitch/notename/number for a pitched note, playdrum/drumname
 * for a drum hit -- js/blocks/DrumBlocks.js's PlayDrumBlock help string says
 * directly "You can use multiple Drum blocks within a Note block", and
 * js/midi.js's own importer nests playdrum inside newnote's clamp the same
 * way (patching the drum block's prev to the newnote's vspace) -- or just
 * rest2 for a rest.
 *
 * A lyric is a print nested inside the note, between its vspace and its
 * content -- Music Blocks' own lyric convention (see issue #948), which
 * LilyPond export also reads as a lyric. One print per verse keeps each verse
 * separately editable.
 *
 * @param {number} blockId - this note's own starting block id
 * @param {[number, number]} duration - [numerator, denominator]
 * @param {{type: "pitch", name: string, octave: number}
 *     | {type: "drum", name: string} | null} content - null for a rest
 * @param {number} prevId - the previous block's id, for this note's top connection
 * @param {Array<{number: string, text: string}>} lyrics - this note's verses
 * @param {boolean} staccato - whether to wrap the note in newstaccato
 * @returns {Array} the pushed block literals
 */
function _createNoteBlocks(blockId, duration, content, prevId, lyrics = [], staccato = false) {
    if (staccato) {
        const noteBlockId = blockId + 5;
        const noteBlocks = _createNoteBlocks(noteBlockId, duration, content, blockId + 4, lyrics);
        const hiddenId = noteBlockId + noteBlocks.length;
        noteBlocks[noteBlocks.length - 1][4][1] = null;
        return [
            [blockId, "newstaccato", 0, 0, [prevId, blockId + 1, blockId + 4, hiddenId]],
            [blockId + 1, "divide", 0, 0, [blockId, blockId + 2, blockId + 3]],
            [blockId + 2, ["number", { value: 1 }], 0, 0, [blockId + 1]],
            [blockId + 3, ["number", { value: 32 }], 0, 0, [blockId + 1]],
            [blockId + 4, "vspace", 0, 0, [blockId, noteBlockId]],
            ...noteBlocks,
            [hiddenId, "hidden", 0, 0, [blockId, hiddenId + 1]]
        ];
    }

    // A chord is the note itself plus content.chord, each its own pitch (or
    // playdrum) block chained inside the newnote's clamp, after any lyrics.
    const members = content === null ? [] : [content, ...(content.chord ?? [])];
    const perMember = content !== null && content.type === "pitch" ? 3 : 2;
    const contentBlockCount = content === null ? 1 : perMember * members.length;
    const contentStartId = blockId + 5 + lyrics.length * 2;
    const contentPrevId = lyrics.length === 0 ? blockId + 4 : contentStartId - 2;
    const hiddenId = contentStartId + contentBlockCount;
    const blocks = [
        [
            blockId,
            ["newnote", { collapsed: true }],
            0,
            0,
            [prevId, blockId + 1, blockId + 4, hiddenId]
        ],
        [blockId + 1, "divide", 0, 0, [blockId, blockId + 2, blockId + 3]],
        [blockId + 2, ["number", { value: duration[0] }], 0, 0, [blockId + 1]],
        [blockId + 3, ["number", { value: duration[1] }], 0, 0, [blockId + 1]],
        [blockId + 4, "vspace", 0, 0, [blockId, lyrics.length === 0 ? contentStartId : blockId + 5]]
    ];

    lyrics.forEach((line, index) => {
        const printId = blockId + 5 + index * 2;
        const prevBlockId = index === 0 ? blockId + 4 : printId - 2;
        const nextBlockId = index === lyrics.length - 1 ? contentStartId : printId + 2;
        blocks.push(
            [printId, "print", 0, 0, [prevBlockId, printId + 1, nextBlockId]],
            [printId + 1, ["text", { value: line.text }], 0, 0, [printId]]
        );
    });

    if (content === null) {
        blocks.push([contentStartId, "rest2", 0, 0, [contentPrevId, null]]);
    } else {
        members.forEach((member, i) => {
            const id = contentStartId + perMember * i;
            const prev = i === 0 ? contentPrevId : id - perMember;
            const next = i === members.length - 1 ? null : id + perMember;
            if (content.type === "pitch") {
                blocks.push(
                    [id, "pitch", 0, 0, [prev, id + 1, id + 2, next]],
                    [id + 1, ["notename", { value: member.name }], 0, 0, [id]],
                    [id + 2, ["number", { value: member.octave }], 0, 0, [id]]
                );
            } else {
                blocks.push(
                    [id, "playdrum", 0, 0, [prev, id + 1, next]],
                    [id + 1, ["drumname", { value: member.name }], 0, 0, [id]]
                );
            }
        });
    }

    blocks.push([hiddenId, "hidden", 0, 0, [blockId, hiddenId + 1]]);
    return blocks;
}

/** Builds one setbpm3 flow segment and its argument blocks. */
function _createTempoBlocks(blockId, tempoBpm, timeSignature, prevId, nextFlowId = blockId + 6) {
    const bpmValue = (tempoBpm * timeSignature.beatType) / 4;
    return [
        [blockId, ["setbpm3"], 0, 0, [prevId, blockId + 1, blockId + 2, blockId + 5]],
        [blockId + 1, ["number", { value: bpmValue }], 0, 0, [blockId]],
        [blockId + 2, "divide", 0, 0, [blockId, blockId + 3, blockId + 4]],
        [blockId + 3, ["number", { value: 1 }], 0, 0, [blockId + 2]],
        [blockId + 4, ["number", { value: timeSignature.beatType }], 0, 0, [blockId + 2]],
        [blockId + 5, "vspace", 0, 0, [blockId, nextFlowId]]
    ];
}

/**
 * Builds a set-synth-volume block for the imported voice's guitar timbre.
 * @param {number} blockId - this volume block's starting id
 * @param {number} volume - volume in Music Blocks' 0..100 range
 * @param {number} prevId - the previous flow block's id
 * @returns {Array} the block literals
 */
function _createVolumeBlocks(blockId, volume, prevId) {
    return [
        [blockId, "setsynthvolume", 0, 0, [prevId, blockId + 1, blockId + 2, null]],
        [blockId + 1, ["voicename", { value: "guitar" }], 0, 0, [blockId]],
        [blockId + 2, ["number", { value: volume }], 0, 0, [blockId]]
    ];
}

/**
 * Replaces a generated note block's duration fraction.
 *
 * @param {Array} blocks - the block literals that contain the note
 * @param {number} noteId - the newnote block id
 * @param {[number, number]} duration - replacement [numerator, denominator]
 * @returns {void}
 */
function _setNoteDuration(blocks, noteId, duration) {
    const byId = new Map(blocks.map(block => [block[0], block]));
    let note = byId.get(noteId);
    if (note[1] === "newstaccato") {
        note = byId.get(byId.get(note[4][2])[4][1]);
    }
    const divide = byId.get(note[4][1]);
    byId.get(divide[4][1])[1][1].value = duration[0];
    byId.get(divide[4][2])[1][1].value = duration[1];
}

function _parseTimeBeats(beatsText) {
    if (beatsText === null || beatsText === undefined) return null;
    // Additive meters like 3+2/8 split the measure into integer groups. Reject
    // decimals or totals outside 1-16 because MeterActions.setMeter falls back
    // to 4/4 for anything else at runtime.
    const beats = beatsText.split("+").reduce((total, part) => {
        const value = Number(part);
        return part.trim() === "" || !Number.isInteger(value) || value < 1 ? NaN : total + value;
    }, 0);
    return Number.isInteger(beats) && beats >= 1 && beats <= 16 ? beats : null;
}

function _parseTimeBeatType(beatTypeText) {
    if (beatTypeText === null || beatTypeText === undefined || beatTypeText.trim() === "") {
        return null;
    }
    const beatType = Number(beatTypeText);
    return Number.isSafeInteger(beatType) && beatType >= 1 ? beatType : null;
}

function _directTimeFields(timeEl) {
    return Array.from(timeEl.children).filter(
        child => child.tagName === "beats" || child.tagName === "beat-type"
    );
}

function _readTimeSignature(timeEl) {
    if (!timeEl) return null;
    const fields = _directTimeFields(timeEl);
    if (fields.length === 0 || fields.length % 2 !== 0) return null;

    // A composite <time> can list several beats/beat-type pairs (such as
    // 2/4 + 3/8); scale all pairs to a common denominator so playback keeps
    // the full bar length.
    const pairs = [];
    for (let i = 0; i < fields.length; i += 2) {
        if (fields[i].tagName !== "beats" || fields[i + 1].tagName !== "beat-type") {
            return null;
        }
        const beats = _parseTimeBeats(fields[i].textContent);
        const beatType = _parseTimeBeatType(fields[i + 1].textContent);
        if (beats === null || beatType === null) return null;
        pairs.push({ beats, beatType });
    }

    let commonBeatType = pairs[0].beatType;
    for (let i = 1; i < pairs.length; i++) {
        const common = GCD(commonBeatType, pairs[i].beatType);
        if (!Number.isFinite(common) || common <= 0) return null;
        const nextBeatType = (commonBeatType / common) * pairs[i].beatType;
        if (!Number.isSafeInteger(nextBeatType)) return null;
        commonBeatType = nextBeatType;
    }

    let totalBeats = 0;
    for (const pair of pairs) {
        totalBeats += pair.beats * (commonBeatType / pair.beatType);
        if (!Number.isSafeInteger(totalBeats)) return null;
    }
    if (totalBeats > 16) {
        const divisor = GCD(totalBeats, commonBeatType);
        if (!Number.isFinite(divisor) || divisor <= 0) return null;
        totalBeats /= divisor;
        commonBeatType /= divisor;
    }
    if (!Number.isInteger(totalBeats) || totalBeats < 1 || totalBeats > 16) {
        return null;
    }
    return { beats: totalBeats, beatType: commonBeatType };
}

function _sameTimeSignature(a, b) {
    return a.beats === b.beats && a.beatType === b.beatType;
}

function _createMxmlMeterBlocks(blockId, timeSignature, prevId, nextFlowId = blockId + 6) {
    return [
        [blockId, "meter", 0, 0, [prevId, blockId + 1, blockId + 2, blockId + 5]],
        [blockId + 1, ["number", { value: timeSignature.beats }], 0, 0, [blockId]],
        [blockId + 2, "divide", 0, 0, [blockId, blockId + 3, blockId + 4]],
        [blockId + 3, ["number", { value: 1 }], 0, 0, [blockId + 2]],
        [blockId + 4, ["number", { value: timeSignature.beatType }], 0, 0, [blockId + 2]],
        [blockId + 5, "vspace", 0, 0, [blockId, nextFlowId]]
    ];
}

/**
 * The time signature in force at the start of a part, from any
 * <attributes><time> in its first measure before the first note, forward, or
 * backup, defaulting to 4/4 when absent.
 * @param {Element} partEl - a MusicXML <part> element
 * @returns {{beats: number, beatType: number}}
 */
function _initialTimeSignature(partEl) {
    const firstMeasure = partEl.querySelector(":scope > measure:first-child");
    let timeEl = null;
    if (firstMeasure) {
        for (const child of firstMeasure.children) {
            if (
                child.tagName === "note" ||
                child.tagName === "forward" ||
                child.tagName === "backup"
            ) {
                break;
            }
            if (child.tagName === "attributes") {
                timeEl = child.querySelector(":scope > time") ?? timeEl;
            }
        }
    }
    if (!timeEl) return { beats: 4, beatType: 4 };
    const parsed = _readTimeSignature(timeEl);
    if (parsed !== null) return parsed;

    const fields = _directTimeFields(timeEl);
    const beatFields = fields.filter(child => child.tagName === "beats");
    const beatTypeFields = fields.filter(child => child.tagName === "beat-type");
    if (beatFields.length <= 1 && beatTypeFields.length <= 1) {
        return {
            beats: _parseTimeBeats(beatFields[0]?.textContent ?? null) ?? 4,
            beatType: _parseTimeBeatType(beatTypeFields[0]?.textContent ?? null) ?? 4
        };
    }
    return { beats: 4, beatType: 4 };
}

/**
 * Builds the start/turtlename/meter/setkey2/[tempo]/settimbre preamble for one
 * part, in the same spirit js/activity/abc-parser.js's _buildStartBlock uses --
 * but computed from named segment-start ids rather than literal numbers or
 * array-position arithmetic (preamble.length - N once silently pointed at the
 * wrong block when the preamble's shape changed; naming each segment's start
 * makes that class of bug impossible to reintroduce by construction).
 *
 * @param {number} startId - the first free block id
 * @param {string} title - the score's title, from <work-title> or <movement-title>
 * @param {string} voiceLabel - this part's turtle name, e.g. "Voice 1"
 * @param {{beats: number, beatType: number}} timeSignature
 * @param {{root: string, mode: string}} keySignature
 * @param {number|null} tempoBpm - quarter notes per minute, or null to omit
 *     the tempo block entirely (MusicXML tempo is optional)
 * @returns {{preamble: Array, settimbreId: number, nextBlockId: number}}
 */
function _buildPreamble(startId, title, voiceLabel, timeSignature, keySignature, tempoBpm) {
    const startSeg = startId; // start, print, text, setturtlename2, text -- 5 blocks
    const meterSeg = startSeg + 5; // meter, number, divide, number, number, vspace -- 6 blocks
    const keySeg = meterSeg + 6; // setkey2, notename, modename -- 3 blocks
    const tempoSeg = keySeg + 3; // setbpm3, number, divide, number, number, vspace -- 6 blocks, optional
    const timbreSeg = tempoSeg + (tempoBpm !== null ? 6 : 0); // settimbre, voicename, hidden -- 3 blocks
    const nextBlockId = timbreSeg + 3;
    const afterKeySeg = tempoBpm !== null ? tempoSeg : timbreSeg;
    const beforeTimbreSeg = tempoBpm !== null ? tempoSeg + 5 : keySeg;

    const preamble = [
        [startSeg, ["start", { collapsed: false }], 100, 100, [null, startSeg + 1, null]],
        [startSeg + 1, "print", 0, 0, [startSeg, startSeg + 2, startSeg + 3]],
        [startSeg + 2, ["text", { value: title }], 0, 0, [startSeg + 1]],
        [startSeg + 3, "setturtlename2", 0, 0, [startSeg + 1, startSeg + 4, meterSeg]],
        [startSeg + 4, ["text", { value: voiceLabel }], 0, 0, [startSeg + 3]],

        [meterSeg, "meter", 0, 0, [startSeg + 3, meterSeg + 1, meterSeg + 2, meterSeg + 5]],
        [meterSeg + 1, ["number", { value: timeSignature.beats }], 0, 0, [meterSeg]],
        [meterSeg + 2, "divide", 0, 0, [meterSeg, meterSeg + 3, meterSeg + 4]],
        [meterSeg + 3, ["number", { value: 1 }], 0, 0, [meterSeg + 2]],
        [meterSeg + 4, ["number", { value: timeSignature.beatType }], 0, 0, [meterSeg + 2]],
        [meterSeg + 5, "vspace", 0, 0, [meterSeg, keySeg]],

        [keySeg, "setkey2", 0, 0, [meterSeg + 5, keySeg + 1, keySeg + 2, afterKeySeg]],
        [keySeg + 1, ["notename", { value: keySignature.root }], 0, 0, [keySeg]],
        [keySeg + 2, ["modename", { value: keySignature.mode }], 0, 0, [keySeg]],

        // Connection to the first note/rest is resolved by the caller, once it
        // knows whether the part produced any note blocks at all.
        [timbreSeg, "settimbre", 0, 0, [beforeTimbreSeg, timbreSeg + 1, null, timbreSeg + 2]],
        [timbreSeg + 1, ["voicename", { value: "guitar" }], 0, 0, [timbreSeg]],
        [timbreSeg + 2, "hidden", 0, 0, [timbreSeg, null]]
    ];

    if (tempoBpm !== null) {
        // A MusicXML tempo counts quarter notes per minute, while this block counts
        // beats of the time signature's note value (see MeterActions.setBPM) --
        // same conversion js/midi.js's finalizeTracks() uses for its setbpm3 block.
        const bpmValue = (tempoBpm * timeSignature.beatType) / 4;
        preamble.push(
            [tempoSeg, ["setbpm3"], 0, 0, [keySeg, tempoSeg + 1, tempoSeg + 2, tempoSeg + 5]],
            [tempoSeg + 1, ["number", { value: bpmValue }], 0, 0, [tempoSeg]],
            [tempoSeg + 2, "divide", 0, 0, [tempoSeg, tempoSeg + 3, tempoSeg + 4]],
            [tempoSeg + 3, ["number", { value: 1 }], 0, 0, [tempoSeg + 2]],
            [tempoSeg + 4, ["number", { value: timeSignature.beatType }], 0, 0, [tempoSeg + 2]],
            [tempoSeg + 5, "vspace", 0, 0, [tempoSeg, timbreSeg]]
        );
    }

    return { preamble, settimbreId: timbreSeg, nextBlockId };
}

/**
 * Wraps each repeat range in a "repeat" FlowClampBlock, rewiring the flat note
 * chain -- the same kind of rewiring js/activity/abc-parser.js's
 * _processRepeatFromStart/_processRepeatMid do for ABC's per-line nameddo
 * chain, simplified here since this file builds one flat newnote chain per
 * part rather than a chain of per-line action blocks.
 *
 * Deliberately simple: ranges are assumed non-overlapping and non-nested (a
 * second forward repeat seen before a backward one just moves the pending
 * start forward, rather than stacking). A simple first/second ending is
 * flattened into its playable note sequence because a Music Blocks repeat
 * clamp has no conditional final-iteration branch.
 *
 * @param {Array<{startIndex: number, endIndex: number, times: number,
 *     firstEndingStartIndex: number|null,
 *     bodyTieDurations: Array<{index: number, duration: [number, number], bodyStaccato: boolean}>}>} repeats
 * @param {Array} noteBlocks - every note/rest/drum block literal for this
 *     part, already with the final note's trailing connection nulled
 *     (mutated in place: connections are redirected around each range)
 * @param {Array<number>} noteStartIds - each note's own wrapper block id, in
 *     the order notes were emitted
 * @param {Array<number>} noteEndIds - each note's own trailing hidden
 *     spacer's id, parallel to noteStartIds
 * @param {Array<number|null>} noteTempoBpms - active tempo at each note start
 * @param {Array<{beats: number, beatType: number}>} noteMeters - active meter at each note start
 * @param {number} blockId - the next free block id
 * @returns {{blocks: Array, nextBlockId: number, firstBlockId: number}}
 *     firstBlockId is noteStartIds[0] unless a repeat covers index 0, in
 *     which case it's that repeat block's own id -- the caller's settimbre
 *     link must point to whichever one actually starts the flow now.
 */
function _applyRepeats(
    repeats,
    noteBlocks,
    noteStartIds,
    noteIds,
    noteEndIds,
    noteBlockMaxIds,
    noteTempoBpms,
    noteKeys,
    noteMeters,
    noteEndMeters,
    initialFlowId,
    blockId
) {
    let firstBlockId = initialFlowId;
    if (repeats.length === 0) return { blocks: [], nextBlockId: blockId, firstBlockId };

    // Repeat blocks created by an earlier iteration of this loop are added
    // here too (not just the original notes), since two adjacent ranges --
    // e.g. two sequential unpaired backward repeats -- need the second
    // range's "prev" to resolve to the first range's own repeat block.
    const byId = new Map(noteBlocks.map(block => [block[0], block]));
    const repeatBlocks = [];

    const cloneNotes = (
        startIndex,
        endIndex,
        prevId,
        durationOverrides = [],
        unwrappedNoteIndices = [],
        unwrapBodyTies = [],
        closeBodyTies = [],
        entryOverrideId = null
    ) => {
        const firstId = noteStartIds[startIndex];
        let lastId = noteBlockMaxIds[endIndex];
        for (let i = startIndex; i < endIndex; i++) {
            if (noteBlockMaxIds[i] > lastId) lastId = noteBlockMaxIds[i];
        }
        let sourceBlocks = noteBlocks
            .filter(block => block[0] >= firstId && block[0] <= lastId)
            .map(block => [
                block[0],
                Array.isArray(block[1]) ? [block[1][0], { ...block[1][1] }] : block[1],
                block[2],
                block[3],
                block[4].slice()
            ]);
        const cloneNoteStartIds = new Map(
            Array.from({ length: endIndex - startIndex + 1 }, (_, index) => [
                startIndex + index,
                noteStartIds[startIndex + index]
            ])
        );
        if (entryOverrideId !== null) {
            cloneNoteStartIds.set(startIndex, entryOverrideId);
        }
        const cloneNoteIds = new Map(
            Array.from({ length: endIndex - startIndex + 1 }, (_, index) => [
                startIndex + index,
                noteIds[startIndex + index]
            ])
        );
        const cloneNoteEndIds = new Map(
            Array.from({ length: endIndex - startIndex + 1 }, (_, index) => [
                startIndex + index,
                noteEndIds[startIndex + index]
            ])
        );

        let nextSyntheticId = -1;
        for (const cont of closeBodyTies) {
            if (cont.index < startIndex || cont.index > endIndex) continue;
            const sourceById = new Map(sourceBlocks.map(block => [block[0], block]));
            const lastSegNote = sourceById.get(cont.lastSegNoteId);
            const lastSegHidden = sourceById.get(cont.lastSegHiddenId);
            const tieBlock = sourceById.get(cont.tieId);
            if (!lastSegNote || !lastSegHidden || !tieBlock) continue;

            lastSegNote[1] = ["newnote", { collapsed: true }];
            lastSegHidden[4][1] = null;

            const tieOuterHiddenId = nextSyntheticId--;
            tieBlock[4][2] = tieOuterHiddenId;
            sourceBlocks.push([tieOuterHiddenId, "hidden", 0, 0, [tieBlock[0], null]]);

            if (cont.staccatoBlockId !== null) {
                const staccBlock = sourceById.get(cont.staccatoBlockId);
                if (staccBlock) {
                    const staccOuterHiddenId = nextSyntheticId--;
                    staccBlock[4][3] = staccOuterHiddenId;
                    sourceBlocks.push([staccOuterHiddenId, "hidden", 0, 0, [staccBlock[0], null]]);
                    cloneNoteEndIds.set(cont.index, staccOuterHiddenId);
                    continue;
                }
            }
            cloneNoteEndIds.set(cont.index, tieOuterHiddenId);
        }

        // When cloning only the repeat body into a second ending, unwrap any
        // pass-1 tie wrapper that connected that body note across a meter
        // or tempo change in the skipped first ending.
        for (const wrap of unwrapBodyTies) {
            if (wrap.index < startIndex || wrap.index > endIndex) continue;
            const sourceById = new Map(sourceBlocks.map(block => [block[0], block]));
            const innerNote = sourceById.get(wrap.bodyInnerNoteId);
            if (!innerNote) continue;
            innerNote[4][0] = wrap.prevIdBeforeWrap;
            const innerHidden = sourceById.get(innerNote[4][3]);
            if (innerHidden) {
                innerHidden[4][1] = null;
            }
            const prevBlock = sourceById.get(wrap.prevIdBeforeWrap);
            if (prevBlock) {
                prevBlock[4] = prevBlock[4].map(id =>
                    id === wrap.tieId ? wrap.bodyInnerNoteId : id
                );
            }
        }

        for (const index of unwrappedNoteIndices) {
            const sourceById = new Map(sourceBlocks.map(block => [block[0], block]));
            const wrapper = sourceById.get(noteIds[index]);
            if (!wrapper || wrapper[1] !== "newstaccato") continue;

            const divide = sourceById.get(wrapper[4][1]);
            const vspace = sourceById.get(wrapper[4][2]);
            const outerHidden = sourceById.get(wrapper[4][3]);
            const note = sourceById.get(vspace[4][1]);
            const innerHidden = sourceById.get(note[1] === "tie" ? note[4][2] : note[4][3]);
            const previous = sourceById.get(wrapper[4][0]);
            const next = sourceById.get(outerHidden[4][1]);

            if (previous) {
                previous[4] = previous[4].map(id => (id === wrapper[0] ? note[0] : id));
            }
            if (next) {
                next[4] = next[4].map(id => (id === outerHidden[0] ? innerHidden[0] : id));
            }
            note[4][0] = wrapper[4][0];
            innerHidden[4][1] = outerHidden[4][1];

            const removedIds = new Set([
                wrapper[0],
                divide[0],
                divide[4][1],
                divide[4][2],
                vspace[0],
                outerHidden[0]
            ]);
            sourceBlocks = sourceBlocks.filter(block => !removedIds.has(block[0]));
            cloneNoteIds.set(index, note[0]);
            if (cloneNoteStartIds.get(index) === wrapper[0]) {
                cloneNoteStartIds.set(index, note[0]);
            }
            cloneNoteEndIds.set(index, innerHidden[0]);
        }

        const idMap = new Map(sourceBlocks.map((block, index) => [block[0], blockId + index]));
        const blocks = sourceBlocks.map(block => [
            idMap.get(block[0]),
            block[1],
            block[2],
            block[3],
            block[4].map(connection => idMap.get(connection) ?? connection)
        ]);
        const firstBlock = blocks.find(
            block => block[0] === idMap.get(cloneNoteStartIds.get(startIndex))
        );
        const lastBlock = blocks.find(
            block => block[0] === idMap.get(cloneNoteEndIds.get(endIndex))
        );
        firstBlock[4][0] = prevId;
        lastBlock[4][1] = null;
        durationOverrides.forEach(({ index, noteId, duration }) => {
            if (index >= startIndex && index <= endIndex) {
                _setNoteDuration(blocks, idMap.get(noteId ?? cloneNoteIds.get(index)), duration);
            }
        });
        blockId += blocks.length;
        return { blocks, firstId: firstBlock[0], lastId: lastBlock[0] };
    };

    for (const {
        startIndex,
        endIndex,
        times,
        firstEndingStartIndex = null,
        bodyTieDurations = [],
        bodyCrossMeterTies = [],
        bodySplitContinuations = []
    } of repeats) {
        const startBodyWrap = bodyCrossMeterTies.find(
            wrap => wrap.index === startIndex && noteStartIds[startIndex] === wrap.bodyInnerNoteId
        );
        const startNote = byId.get(startBodyWrap ? startBodyWrap.tieId : noteStartIds[startIndex]);
        const endHidden = byId.get(noteEndIds[endIndex]);
        const prevId = startNote[4][0];
        const prevBlock = byId.get(prevId);
        const nextFlowId = endHidden[4][1];
        const startTempoBpm = noteTempoBpms[startIndex];
        const startKey = noteKeys[startIndex];
        const startMeter = noteMeters[startIndex];
        const needsKeyReset = noteKeys
            .slice(startIndex, endIndex + 1)
            .some(key => key.root !== startKey.root || key.mode !== startKey.mode);
        const hasMeterChangeInRange = noteMeters
            .slice(startIndex, endIndex + 1)
            .some(
                (meter, offset) =>
                    !_sameTimeSignature(meter, startMeter) ||
                    !_sameTimeSignature(noteEndMeters[startIndex + offset], startMeter)
            );
        const needsMeterReset = hasMeterChangeInRange && startNote[1] !== "meter";

        if (
            firstEndingStartIndex !== null &&
            firstEndingStartIndex >= startIndex &&
            nextFlowId !== null &&
            Number.isSafeInteger(times) &&
            times >= 2 &&
            times <= _MAX_FLATTENED_ENDING_REPETITIONS
        ) {
            // The original flow already plays the first ending once. Replay
            // its body and first ending for every extra non-final pass, then
            // replay only the body before falling through to the second ending.
            let previousEnd = endHidden;
            const copies = [];
            const clonePass = (
                cloneStartIndex,
                cloneEndIndex,
                durationOverrides = [],
                unwrappedNoteIndices = [],
                unwrapBodyTies = [],
                closeBodyTies = [],
                entryOverrideId = null
            ) => {
                let clonePrevId = previousEnd[0];
                let setPrevNext = nextId => {
                    previousEnd[4][1] = nextId;
                };
                const resetMeterBlocks = needsMeterReset
                    ? _createMxmlMeterBlocks(blockId, startMeter, clonePrevId)
                    : [];
                blockId += resetMeterBlocks.length;
                if (resetMeterBlocks.length > 0) {
                    setPrevNext(resetMeterBlocks[0][0]);
                    clonePrevId = resetMeterBlocks[5][0];
                    setPrevNext = nextId => {
                        resetMeterBlocks[5][4][1] = nextId;
                    };
                }
                const resetKeyBlocks = needsKeyReset
                    ? _createMxmlKeyBlocks(blockId, startKey, clonePrevId)
                    : [];
                blockId += resetKeyBlocks.length;
                if (resetKeyBlocks.length > 0) {
                    setPrevNext(resetKeyBlocks[0][0]);
                    clonePrevId = resetKeyBlocks[0][0];
                    setPrevNext = nextId => {
                        resetKeyBlocks[0][4][3] = nextId;
                    };
                }
                const resetTempoBlocks = Number.isFinite(startTempoBpm)
                    ? _createTempoBlocks(blockId, startTempoBpm, startMeter, clonePrevId)
                    : [];
                blockId += resetTempoBlocks.length;
                if (resetTempoBlocks.length > 0) {
                    setPrevNext(resetTempoBlocks[0][0]);
                    clonePrevId = resetTempoBlocks[5][0];
                    setPrevNext = nextId => {
                        resetTempoBlocks[5][4][1] = nextId;
                    };
                }
                const copy = cloneNotes(
                    cloneStartIndex,
                    cloneEndIndex,
                    clonePrevId,
                    durationOverrides,
                    unwrappedNoteIndices,
                    unwrapBodyTies,
                    closeBodyTies,
                    entryOverrideId
                );
                setPrevNext(copy.firstId);
                copies.push(
                    ...resetMeterBlocks,
                    ...resetKeyBlocks,
                    ...resetTempoBlocks,
                    ...copy.blocks
                );
                previousEnd = copy.blocks.find(block => block[0] === copy.lastId);
            };
            for (let pass = 2; pass < times; pass++) {
                clonePass(
                    startIndex,
                    endIndex,
                    [],
                    [],
                    [],
                    [],
                    startBodyWrap ? startBodyWrap.tieId : null
                );
            }
            if (firstEndingStartIndex > startIndex) {
                const unwrappedNoteIndices = bodyTieDurations
                    .filter(tie => !tie.bodyStaccato)
                    .map(tie => tie.index);
                clonePass(
                    startIndex,
                    firstEndingStartIndex - 1,
                    bodyTieDurations,
                    unwrappedNoteIndices,
                    bodyCrossMeterTies,
                    bodySplitContinuations
                );
            }
            const nextMeter = noteMeters[endIndex + 1];
            const passEndMeter =
                noteEndMeters[
                    firstEndingStartIndex > startIndex ? firstEndingStartIndex - 1 : endIndex
                ];
            const restoreMeterBlocks =
                nextMeter &&
                hasMeterChangeInRange &&
                byId.get(nextFlowId)[1] !== "meter" &&
                !_sameTimeSignature(passEndMeter, nextMeter)
                    ? _createMxmlMeterBlocks(blockId, nextMeter, previousEnd[0])
                    : [];
            blockId += restoreMeterBlocks.length;
            const restorePrevId =
                restoreMeterBlocks.length > 0 ? restoreMeterBlocks[5][0] : previousEnd[0];
            const nextKey = noteKeys[endIndex + 1];
            const restoreKeyBlocks =
                nextKey && needsKeyReset
                    ? _createMxmlKeyBlocks(blockId, nextKey, restorePrevId, nextFlowId)
                    : [];
            blockId += restoreKeyBlocks.length;
            if (restoreMeterBlocks.length > 0) {
                restoreMeterBlocks[5][4][1] = restoreKeyBlocks[0]?.[0] ?? nextFlowId;
            }
            const firstRestoreId =
                restoreMeterBlocks[0]?.[0] ?? restoreKeyBlocks[0]?.[0] ?? nextFlowId;
            const lastRestoreId =
                restoreKeyBlocks[0]?.[0] ?? restoreMeterBlocks[5]?.[0] ?? previousEnd[0];
            previousEnd[4][1] = firstRestoreId;
            byId.get(nextFlowId)[4][0] = lastRestoreId;
            copies.push(...restoreMeterBlocks, ...restoreKeyBlocks);
            copies.forEach(block => byId.set(block[0], block));
            noteBlocks.push(...copies);
            continue;
        }

        const repeatId = blockId;
        const countId = blockId + 1;
        let nextId = blockId + 2;
        const resetMeterId = needsMeterReset ? nextId : null;
        if (resetMeterId !== null) nextId += 6;
        const resetKeyId = needsKeyReset ? nextId : null;
        if (resetKeyId !== null) nextId += 3;
        const resetTempoId = Number.isFinite(startTempoBpm) ? nextId : null;
        if (resetTempoId !== null) nextId += 6;
        blockId = nextId;

        const repeatBlock = [
            repeatId,
            "repeat",
            0,
            0,
            [
                prevId,
                countId,
                resetMeterId ?? resetKeyId ?? resetTempoId ?? startNote[0],
                nextFlowId
            ]
        ];
        repeatBlocks.push(repeatBlock, [countId, ["number", { value: times }], 0, 0, [repeatId]]);
        byId.set(repeatId, repeatBlock);

        let insidePrevId = repeatId;
        if (resetMeterId !== null) {
            repeatBlocks.push(
                ..._createMxmlMeterBlocks(
                    resetMeterId,
                    startMeter,
                    insidePrevId,
                    resetKeyId ?? resetTempoId ?? startNote[0]
                )
            );
            insidePrevId = resetMeterId + 5;
        }
        if (resetKeyId !== null) {
            repeatBlocks.push(
                ..._createMxmlKeyBlocks(
                    resetKeyId,
                    startKey,
                    insidePrevId,
                    resetTempoId ?? startNote[0]
                )
            );
            insidePrevId = resetKeyId;
        }
        if (resetTempoId !== null) {
            repeatBlocks.push(
                ..._createTempoBlocks(
                    resetTempoId,
                    startTempoBpm,
                    startMeter,
                    insidePrevId,
                    startNote[0]
                )
            );
            insidePrevId = resetTempoId + 5;
        }

        if (prevBlock === undefined) {
            if (startNote[0] === firstBlockId) firstBlockId = repeatId;
        } else {
            // Redirect whichever of prevBlock's own connection slots
            // currently points at this range's start block -- not a
            // hardcoded index. prevBlock can be a "hidden"/"vspace" spacer
            // or a preceding "repeat" block whose slot 3 is flow-next.
            const prevSlot = prevBlock[4].indexOf(startNote[0]);
            prevBlock[4][prevSlot] = repeatId;
        }
        startNote[4][0] = insidePrevId;
        endHidden[4][1] = null;
        if (nextFlowId !== null) {
            byId.get(nextFlowId)[4][0] = repeatId;
        }
    }

    return { blocks: repeatBlocks, nextBlockId: blockId, firstBlockId };
}

/**
 * Separates a part with <backup> into one timed stream per voice. Each stream
 * keeps the original measure attributes and barlines; gaps become <forward>
 * elements so _processPart can make rests without changing its note builder.
 * @param {Element} partEl - a MusicXML <part> element
 * @returns {Element[]} one part per voice, or the original part if unsplit
 */
function _splitPartVoices(partEl) {
    const measures = [...partEl.querySelectorAll(":scope > measure")];
    if (!measures.some(measure => measure.querySelector(":scope > backup"))) return [partEl];

    const appendForward = (measure, duration) => {
        if (duration <= 0) return;
        const forward = measure.ownerDocument.createElementNS(measure.namespaceURI, "forward");
        const length = measure.ownerDocument.createElementNS(measure.namespaceURI, "duration");
        length.textContent = String(duration);
        forward.appendChild(length);
        measure.appendChild(forward);
    };

    const voices = new Set();
    let divisions = 1;
    const timelines = measures.map(measure => {
        const events = new Map();
        const attributes = [];
        const sectionVoices = [];
        let sectionIndex = 0;
        for (const child of measure.children) {
            if (child.tagName === "backup") {
                sectionIndex++;
            } else if (child.tagName === "note" && !sectionVoices[sectionIndex]) {
                sectionVoices[sectionIndex] =
                    _text(child, "voice")?.trim() || String(sectionIndex + 1);
            }
        }
        let cursor = 0;
        let measureLength = 0;
        let implicitVoice = 1;
        let lastNoteStart = 0;

        let order = 0;
        for (const child of measure.children) {
            const eventOrder = order++;
            if (child.tagName === "backup") {
                cursor -= (Number(_text(child, "duration")) || 0) / divisions;
                implicitVoice++;
                lastNoteStart = cursor;
            } else if (child.tagName === "attributes") {
                const divisionsText = _text(child, "divisions");
                if (Number(divisionsText) > 0) divisions = Number(divisionsText);
                attributes.push({ note: child, position: cursor, order: eventOrder });
            } else if (child.tagName === "forward") {
                cursor += (Number(_text(child, "duration")) || 0) / divisions;
                measureLength = Math.max(measureLength, cursor);
            } else if (child.tagName === "direction") {
                const voice =
                    _text(child, "voice")?.trim() ||
                    sectionVoices[implicitVoice - 1] ||
                    String(implicitVoice);
                if (!events.has(voice)) events.set(voice, []);
                events.get(voice).push({
                    note: child,
                    position: cursor,
                    duration: 0,
                    chord: false,
                    order: eventOrder
                });
            } else if (child.tagName === "note") {
                const voice =
                    _text(child, "voice")?.trim() ||
                    sectionVoices[implicitVoice - 1] ||
                    String(implicitVoice);
                const chord = child.querySelector(":scope > chord") !== null;
                const grace = child.querySelector(":scope > grace") !== null;
                const position = chord ? lastNoteStart : cursor;
                const durationText = _text(child, "duration");
                const fraction = _noteDuration(child, divisions);
                const writtenDuration = Number(durationText);
                const duration = grace
                    ? 0
                    : Number.isFinite(writtenDuration) && writtenDuration > 0
                      ? writtenDuration / divisions
                      : (fraction[0] / fraction[1]) * 4;
                voices.add(voice);
                if (!events.has(voice)) events.set(voice, []);
                events
                    .get(voice)
                    .push({ note: child, position, duration, chord, divisions, order: eventOrder });
                if (!chord) {
                    lastNoteStart = position;
                    cursor += duration;
                    measureLength = Math.max(measureLength, cursor);
                }
            }
        }

        return { measure, events, attributes, measureLength };
    });

    if (voices.size === 0) return [partEl];

    return [...voices].map(voice => {
        const part = partEl.cloneNode(false);
        let voiceDivisions = 1;
        for (const { measure, events, attributes, measureLength } of timelines) {
            const voiceMeasure = measure.cloneNode(false);

            const barlines = [...measure.querySelectorAll(":scope > barline")];
            for (const barline of barlines) {
                if (
                    barline.getAttribute("location") === "left" ||
                    barline.querySelector(':scope > repeat[direction="forward"]')
                ) {
                    voiceMeasure.appendChild(barline.cloneNode(true));
                }
            }

            let position = 0;
            const voiceEvents = [...attributes, ...(events.get(voice) || [])].sort(
                (a, b) => a.position - b.position || a.order - b.order
            );
            for (const event of voiceEvents) {
                if (event.position - position > 1e-10) {
                    appendForward(voiceMeasure, (event.position - position) * voiceDivisions);
                    position = event.position;
                }
                const copy = event.note.cloneNode(true);
                if (copy.tagName === "attributes") {
                    const value = Number(_text(copy, "divisions"));
                    if (value > 0) voiceDivisions = value;
                } else if (copy.tagName === "note" && event.divisions !== voiceDivisions) {
                    // Shared attributes may sort ahead of a note from another voice.
                    // Express its source duration in the units active in this stream.
                    const length = copy.querySelector(":scope > duration");
                    if (length) {
                        length.textContent = String(
                            (Number(length.textContent) * voiceDivisions) / event.divisions
                        );
                    }
                }
                voiceMeasure.appendChild(copy);
                if (event.note.tagName === "note" && !event.chord) {
                    position = Math.max(position, event.position + event.duration);
                }
            }
            if (measureLength - position > 1e-10) {
                appendForward(voiceMeasure, (measureLength - position) * voiceDivisions);
            }

            for (const barline of barlines) {
                if (
                    barline.getAttribute("location") !== "left" &&
                    !barline.querySelector(':scope > repeat[direction="forward"]')
                ) {
                    voiceMeasure.appendChild(barline.cloneNode(true));
                }
            }
            part.appendChild(voiceMeasure);
        }
        return part;
    });
}

/**
 * Walks one voice's <measure> elements in document order, building a
 * note/rest/drum block chain. <chord/>-marked notes join the note they sound
 * with, one
 * pitch or playdrum block each inside its clamp, the same shape js/midi.js and
 * the ABC importer give a chord. A grace note (<grace/>, a <type> but no
 * <duration>) is skipped outright: it doesn't take up measure time, and
 * importing it as a full-length note would make every later note start late.
 *
 * Tied notes (<tie type="start"/> .. <tie type="stop"/>, possibly spanning
 * more than two notes) are merged into one note block with their durations
 * summed, rather than built as separate notes wrapped in a "tie" clamp block
 * (js/blocks/RhythmBlocks.js's TieBlock) -- musically equivalent for the
 * common case of a sustained same-pitch note, and avoids needing a second,
 * less-precedented block-wrapping mechanism alongside repeat's.
 *
 * Lyrics (<lyric>/<syllabic>/<text>) are carried through as nested print
 * blocks on the note that holds them; a tie keeps the first verse text it
 * sees, since a tied note is sung as one syllable.
 *
 * @param {Element} partEl - a MusicXML <part> element
 * @param {number} blockId - the next free block id (the preamble's last id + 1)
 * @param {number} chainPrevId - the block id the first note should connect from
 * @param {{beats: number, beatType: number}} timeSignature
 * @param {number|null} initialTempoBpm
 * @param {Array<{measureIndex: number, offset: number, tempoBpm: number}>} tempoChanges
 * @param {Map<string, string>} instrumentMap - lookup map for drum names
 * @returns {{noteBlocks: Array, lastBlockId: number, producedNotes: boolean,
 *     firstBlockId: number}}
 */
function _processPart(
    partEl,
    blockId,
    chainPrevId,
    timeSignature,
    initialTempoBpm,
    tempoChanges,
    instrumentMap
) {
    const startingBlockId = blockId;
    const noteBlocks = [];
    const byId = new Map();
    const pushBlocks = (...blocks) => {
        for (const block of blocks) {
            noteBlocks.push(block);
            byId.set(block[0], block);
        }
    };
    const noteStartIds = [];
    const noteIds = [];
    const noteEndIds = [];
    const noteBlockMaxIds = [];
    const noteTempoBpms = [];
    const noteKeys = [];
    const noteMeters = [];
    const noteEndMeters = [];
    const repeats = [];
    let repeatPendingStart = null;
    let firstEndingStartIndex = null;
    let firstEndingBodyTie = null;
    let endingTieContinuation = null;
    let bodyTieDurations = [];
    let bodyCrossMeterTies = [];
    let bodySplitContinuations = [];
    // The last note index any repeat range (explicit or implicit) has
    // already covered, so a second unpaired backward repeat starts right
    // after the first one instead of both claiming to start from 0 --
    // "A :| B :|" is two one-note repeats, not two overlapping ranges both
    // beginning at A.
    let lastRepeatEnd = -1;
    let divisions = 1;
    let interval = null;
    let prevId = chainPrevId;
    let firstFlowId = null;
    let producedNotes = false;
    let openTie = null;
    let currentTempoBpm = initialTempoBpm;
    let nextTempoIndex = 0;
    let pendingVolumes = [];
    let currentKey = _keySignature(partEl);
    let pendingKey = null;
    let deferredKey = null;
    let currentTimeSignature = timeSignature;
    let emittedMeter = timeSignature;
    let pendingMeter = null;
    let deferredMeter = null;
    let importedVoice = "1";
    let seenFirstMeasureEvent = false;
    const processedAttributes = new Set();

    outer: for (const measureEl of partEl.querySelectorAll(":scope > measure")) {
        for (const child of measureEl.children) {
            if (child.tagName === "backup") break;
            if (child.tagName !== "note") continue;
            if (child.querySelector(":scope > chord, :scope > grace") !== null) continue;

            importedVoice = _text(child, "voice")?.trim() || "1";
            break outer;
        }
    }

    const linkPrevToNext = nextId => {
        const prevBlock = byId.get(prevId);
        if (prevBlock) {
            if (prevBlock[1] === "vspace" || prevBlock[1] === "hidden") {
                prevBlock[4][1] = nextId;
            } else {
                prevBlock[4][3] = nextId;
            }
        }
        if (firstFlowId === null) firstFlowId = nextId;
    };

    const emitPendingMeter = () => {
        if (pendingMeter === null) return null;
        if (_sameTimeSignature(pendingMeter, emittedMeter)) {
            pendingMeter = null;
            return null;
        }
        linkPrevToNext(blockId);
        const meterBlocks = _createMxmlMeterBlocks(blockId, pendingMeter, prevId);
        pushBlocks(...meterBlocks);
        emittedMeter = pendingMeter;
        pendingMeter = null;
        prevId = meterBlocks[5][0];
        blockId += meterBlocks.length;
        return meterBlocks;
    };

    const emitNotePrefix = () => {
        emitPendingMeter();
        if (pendingKey !== null) {
            linkPrevToNext(blockId);
            const keyBlocks = _createMxmlKeyBlocks(blockId, pendingKey, prevId);
            pushBlocks(...keyBlocks);
            prevId = blockId;
            blockId += keyBlocks.length;
            pendingKey = null;
        }
        pendingVolumes.forEach(volume => {
            linkPrevToNext(blockId);
            const volumeBlocks = _createVolumeBlocks(blockId, volume, prevId);
            pushBlocks(...volumeBlocks);
            prevId = blockId;
            blockId += volumeBlocks.length;
        });
        pendingVolumes = [];
    };

    const emitNote = (duration, content, lyrics = [], staccato = false) => {
        const startId = blockId;
        emitNotePrefix();
        linkPrevToNext(blockId);
        const mainBlockId = blockId;
        const blocks = _createNoteBlocks(blockId, duration, content, prevId, lyrics, staccato);
        pushBlocks(...blocks);
        const endId = blocks[blocks.length - 1][0];
        noteStartIds.push(startId);
        noteIds.push(mainBlockId);
        noteEndIds.push(endId);
        noteBlockMaxIds.push(endId);
        noteTempoBpms.push(currentTempoBpm);
        noteKeys.push(currentKey);
        noteMeters.push(currentTimeSignature);
        noteEndMeters.push(currentTimeSignature);
        producedNotes = true;
        prevId = endId;
        blockId = prevId + 1;
    };

    const appendTieSegmentControls = (innerPrevId, meterChange, tempoChange) => {
        let prevInnerId = innerPrevId;
        let firstControlId = null;
        if (meterChange !== null) {
            const meterBlocks = _createMxmlMeterBlocks(blockId, meterChange, prevInnerId);
            byId.get(prevInnerId)[4][1] = meterBlocks[0][0];
            pushBlocks(...meterBlocks);
            currentTimeSignature = meterChange;
            emittedMeter = meterChange;
            firstControlId = meterBlocks[0][0];
            prevInnerId = meterBlocks[5][0];
            blockId += meterBlocks.length;
        }
        if (tempoChange !== null && tempoChange !== currentTempoBpm) {
            const tempoBlocks = _createTempoBlocks(
                blockId,
                tempoChange,
                currentTimeSignature,
                prevInnerId
            );
            byId.get(prevInnerId)[4][1] = tempoBlocks[0][0];
            pushBlocks(...tempoBlocks);
            currentTempoBpm = tempoChange;
            if (firstControlId === null) firstControlId = tempoBlocks[0][0];
            prevInnerId = tempoBlocks[5][0];
            blockId += tempoBlocks.length;
        }
        return { innerPrevId: prevInnerId, firstControlId };
    };

    const emitTieOuterHiddens = (
        tieBlock,
        staccatoBlockId = null,
        existingStaccatoOuterHiddenId = null
    ) => {
        const hasStaccatoWrap = staccatoBlockId !== null || existingStaccatoOuterHiddenId !== null;
        const tieOuterHiddenId = blockId;
        tieBlock[4][2] = tieOuterHiddenId;
        pushBlocks([
            tieOuterHiddenId,
            "hidden",
            0,
            0,
            [tieBlock[0], hasStaccatoWrap ? null : tieOuterHiddenId + 1]
        ]);
        blockId += 1;
        if (existingStaccatoOuterHiddenId !== null) {
            byId.get(existingStaccatoOuterHiddenId)[4][1] = blockId;
            return { tieOuterHiddenId, endId: existingStaccatoOuterHiddenId };
        }
        if (staccatoBlockId !== null) {
            const staccatoOuterHiddenId = blockId;
            byId.get(staccatoBlockId)[4][3] = staccatoOuterHiddenId;
            pushBlocks([
                staccatoOuterHiddenId,
                "hidden",
                0,
                0,
                [staccatoBlockId, staccatoOuterHiddenId + 1]
            ]);
            blockId += 1;
            return { tieOuterHiddenId, endId: staccatoOuterHiddenId };
        }
        return { tieOuterHiddenId, endId: tieOuterHiddenId };
    };

    // Split a tied pitch or chord across meter or tempo changes inside one tie
    // clamp so each control executes at its exact barline without re-triggering audio.
    const emitTiedSequence = (tie, { leaveOpenForEnding = false } = {}) => {
        const startId = blockId;
        const entryMeter = currentTimeSignature;
        const entryTempoBpm = currentTempoBpm;
        emitNotePrefix();
        const outerMeter = currentTimeSignature;

        const mainBlockId = blockId;
        if (tie.staccato) {
            // Placeholder replaced once all inner segments and tie outer hidden are built.
            pushBlocks(
                [blockId, "newstaccato", 0, 0, [prevId, blockId + 1, blockId + 4, null]],
                [blockId + 1, "divide", 0, 0, [blockId, blockId + 2, blockId + 3]],
                [blockId + 2, ["number", { value: 1 }], 0, 0, [blockId + 1]],
                [blockId + 3, ["number", { value: 32 }], 0, 0, [blockId + 1]],
                [blockId + 4, "vspace", 0, 0, [blockId, blockId + 5]]
            );
            linkPrevToNext(mainBlockId);
            prevId = blockId + 4;
            blockId += 5;
        } else {
            linkPrevToNext(mainBlockId);
        }

        const tieId = blockId;
        const tieBlock = [tieId, "tie", 0, 0, [prevId, tieId + 1, null]];
        pushBlocks(tieBlock);
        blockId += 1;
        let innerPrevId = tieId;
        let lastSegNoteId = null;

        for (let i = 0; i < tie.segments.length; i++) {
            const segment = tie.segments[i];
            if (i > 0) {
                ({ innerPrevId } = appendTieSegmentControls(
                    innerPrevId,
                    segment.meterChange,
                    segment.tempoChange
                ));
            }
            const segBlocks = _createNoteBlocks(
                blockId,
                segment.duration,
                tie.content,
                innerPrevId,
                i === 0 ? tie.lyrics : [],
                false
            );
            lastSegNoteId = segBlocks[0][0];
            if (i > 0 && i < tie.segments.length - 1) {
                segBlocks[0][1] = ["newnote", { collapsed: true, abcTempoContinuation: true }];
            }
            pushBlocks(...segBlocks);
            innerPrevId = segBlocks[segBlocks.length - 1][0];
            blockId = innerPrevId + 1;
        }

        byId.get(innerPrevId)[4][1] = null;

        const endId = leaveOpenForEnding
            ? innerPrevId
            : emitTieOuterHiddens(tieBlock, tie.staccato ? mainBlockId : null).endId;

        noteStartIds.push(startId);
        noteIds.push(mainBlockId);
        noteEndIds.push(endId);
        noteBlockMaxIds.push(endId);
        noteTempoBpms.push(entryTempoBpm);
        noteKeys.push(currentKey);
        noteMeters.push(outerMeter ?? entryMeter);
        noteEndMeters.push(currentTimeSignature);
        producedNotes = true;
        prevId = endId;

        return {
            index: noteStartIds.length - 1,
            tieBlock,
            mainBlockId,
            lastSegNoteId,
            lastSegHiddenId: innerPrevId
        };
    };

    const closeEndingTieContinuation = () => {
        if (endingTieContinuation === null) return;
        const cont = endingTieContinuation;
        endingTieContinuation = null;
        if (cont.segments && cont.segments.length > 0) {
            for (const segment of cont.segments) {
                ({ innerPrevId: cont.innerPrevId } = appendTieSegmentControls(
                    cont.innerPrevId,
                    segment.meterChange,
                    segment.tempoChange
                ));
                const segBlocks = _createNoteBlocks(
                    blockId,
                    segment.duration,
                    cont.content,
                    cont.innerPrevId,
                    [],
                    false
                );
                if (cont.prevSegBlock) {
                    cont.prevSegBlock[1] = [
                        "newnote",
                        { collapsed: true, abcTempoContinuation: true }
                    ];
                }
                pushBlocks(...segBlocks);
                cont.prevSegBlock = segBlocks[0];
                cont.innerPrevId = segBlocks[segBlocks.length - 1][0];
                blockId = cont.innerPrevId + 1;
            }
        }
        byId.get(cont.innerPrevId)[4][1] = null;
        const { tieOuterHiddenId, endId } = emitTieOuterHiddens(
            cont.tieBlock,
            cont.staccatoBlockId ?? null,
            cont.staccatoOuterHiddenId ?? null
        );
        if (cont.inStaccato && cont.staccatoOuterHiddenId !== null) {
            noteEndMeters[cont.entryIndex] = currentTimeSignature;
            noteBlockMaxIds[cont.entryIndex] = tieOuterHiddenId;
            prevId = cont.staccatoOuterHiddenId;
        } else {
            noteEndIds[cont.entryIndex] = endId;
            noteBlockMaxIds[cont.entryIndex] = endId;
            noteEndMeters[cont.entryIndex] = currentTimeSignature;
            prevId = endId;
        }
        if (
            cont.pendingMeter !== null &&
            !_sameTimeSignature(cont.pendingMeter, currentTimeSignature)
        ) {
            currentTimeSignature = cont.pendingMeter;
            pendingMeter = cont.pendingMeter;
        }
        if (cont.pendingTempo !== null && cont.pendingTempo !== currentTempoBpm) {
            emitPendingMeter();
            emitTempo(cont.pendingTempo);
        }
    };

    const applyDeferredKey = () => {
        if (deferredKey !== null) {
            currentKey = deferredKey;
            pendingKey = deferredKey;
            deferredKey = null;
        }
    };

    const applyDeferredMeter = () => {
        if (deferredMeter !== null) {
            if (!_sameTimeSignature(deferredMeter, currentTimeSignature)) {
                currentTimeSignature = deferredMeter;
                pendingMeter = deferredMeter;
            }
            deferredMeter = null;
        }
    };

    const applyControlForSegment = segment => {
        if (segment.meterChange !== null) {
            currentTimeSignature = segment.meterChange;
            pendingMeter = segment.meterChange;
        }
        if (segment.tempoChange !== null && segment.tempoChange !== currentTempoBpm) {
            emitPendingMeter();
            emitTempo(segment.tempoChange);
        }
    };

    const emitTieResult = tie => {
        if (tie.segments.length === 1) {
            emitNote(tie.segments[0].duration, tie.content, tie.lyrics, tie.staccato);
        } else if (tie.content === null) {
            tie.segments.forEach((segment, index) => {
                applyControlForSegment(segment);
                emitNote(segment.duration, null, index === 0 ? tie.lyrics : []);
            });
        } else {
            emitTiedSequence(tie);
        }
    };

    const emitTempo = tempoBpm => {
        linkPrevToNext(blockId);
        pushBlocks(..._createTempoBlocks(blockId, tempoBpm, currentTimeSignature, prevId));
        prevId = blockId + 5;
        blockId += 6;
        currentTempoBpm = tempoBpm;
    };

    const applyAttributeTimeSignature = meter => {
        if (endingTieContinuation !== null) {
            endingTieContinuation.pendingMeter = _sameTimeSignature(
                meter,
                endingTieContinuation.activeMeter
            )
                ? null
                : meter;
        } else if (openTie !== null) {
            const activeSegMeter = openTie.segments[openTie.segments.length - 1].meter;
            openTie.pendingMeter = _sameTimeSignature(meter, activeSegMeter) ? null : meter;
        } else if (firstEndingBodyTie !== null) {
            firstEndingBodyTie.pendingMeter = _sameTimeSignature(meter, currentTimeSignature)
                ? null
                : meter;
        } else if (!_sameTimeSignature(meter, currentTimeSignature)) {
            currentTimeSignature = meter;
            pendingMeter = meter;
        }
    };

    const closeFirstEndingBodyTie = () => {
        if (firstEndingBodyTie === null) return;
        const bodyTie = firstEndingBodyTie;
        firstEndingBodyTie = null;
        if (bodyTie.tieBlock !== null) {
            const { endId } = emitTieOuterHiddens(bodyTie.tieBlock, bodyTie.staccatoBlockId);
            noteEndIds[bodyTie.index] = endId;
            noteBlockMaxIds[bodyTie.index] = endId;
            prevId = endId;
        }
        if (bodyTie.pendingMeter !== null) {
            applyAttributeTimeSignature(bodyTie.pendingMeter);
        }
        applyDeferredKey();
        applyDeferredMeter();
        if (bodyTie.pendingTempo !== null && bodyTie.pendingTempo !== currentTempoBpm) {
            emitPendingMeter();
            emitTempo(bodyTie.pendingTempo);
        }
    };

    const flushTie = () => {
        if (endingTieContinuation !== null) {
            closeEndingTieContinuation();
            if (firstEndingBodyTie === null) {
                applyDeferredKey();
                applyDeferredMeter();
            }
            return;
        }
        if (firstEndingBodyTie !== null) {
            closeFirstEndingBodyTie();
            return;
        }
        if (openTie !== null) {
            const tie = openTie;
            const trailingMeter = tie.pendingMeter;
            const trailingTempo = tie.pendingTempo;
            tie.pendingMeter = null;
            tie.pendingTempo = null;
            openTie = null;
            emitTieResult(tie);
            if (
                trailingMeter !== null &&
                !_sameTimeSignature(trailingMeter, currentTimeSignature)
            ) {
                currentTimeSignature = trailingMeter;
                pendingMeter = trailingMeter;
            }
            if (trailingTempo !== null && trailingTempo !== currentTempoBpm) {
                emitPendingMeter();
                emitTempo(trailingTempo);
            }
        }
        applyDeferredKey();
        applyDeferredMeter();
    };

    const emitDueTempoChanges = (measureIndex, offset) => {
        while (
            nextTempoIndex < tempoChanges.length &&
            (tempoChanges[nextTempoIndex].measureIndex < measureIndex ||
                (tempoChanges[nextTempoIndex].measureIndex === measureIndex &&
                    tempoChanges[nextTempoIndex].offset <= offset))
        ) {
            const change = tempoChanges[nextTempoIndex++];
            const { tempoBpm } = change;
            if (change.measureIndex === 0 && change.offset === 0) continue;
            if (endingTieContinuation !== null) {
                endingTieContinuation.pendingTempo =
                    tempoBpm === endingTieContinuation.activeTempo ? null : tempoBpm;
                continue;
            }
            if (firstEndingBodyTie !== null) {
                firstEndingBodyTie.pendingTempo =
                    tempoBpm === firstEndingBodyTie.activeTempo ? null : tempoBpm;
                continue;
            }
            if (openTie !== null) {
                openTie.pendingTempo = tempoBpm === openTie.activeTempo ? null : tempoBpm;
                continue;
            }
            if (tempoBpm === currentTempoBpm) continue;
            emitPendingMeter();
            emitTempo(tempoBpm);
        }
    };

    const processAttributes = (attrEl, isPreNoteInitialMeasure) => {
        const divisionsText = _text(attrEl, "divisions");
        if (divisionsText !== null) divisions = Number(divisionsText);
        const transposeEl = _staffOneTranspose(attrEl);
        if (transposeEl !== null) interval = _transposeInterval(transposeEl);
        const key = _readKeySignature(attrEl.querySelector(":scope > key"));
        const activeKey = deferredKey ?? currentKey;
        if (key && (key.root !== activeKey.root || key.mode !== activeKey.mode)) {
            if (openTie !== null || firstEndingBodyTie !== null || endingTieContinuation !== null) {
                deferredKey = key;
            } else {
                currentKey = key;
                pendingKey = key;
            }
        }
        if (!isPreNoteInitialMeasure) {
            const meter = _readTimeSignature(attrEl.querySelector(":scope > time"));
            if (meter) applyAttributeTimeSignature(meter);
        }
    };

    for (const [measureIndex, measureEl] of partEl.querySelectorAll(":scope > measure").entries()) {
        let offset = 0;
        const children = Array.from(measureEl.children);
        let scannedAttributesUntil = 0;
        for (let childIndex = 0; childIndex < children.length; childIndex++) {
            const child = children[childIndex];
            if (child.tagName === "backup") {
                if (measureIndex === 0) seenFirstMeasureEvent = true;
                break;
            }

            // A part can change instrument (and transposition) mid-piece, even
            // mid-measure: a <transpose> holds from where it is written until
            // the next one replaces it, so notes before it keep the old one.
            if (child.tagName === "attributes") {
                if (!processedAttributes.has(child)) {
                    processedAttributes.add(child);
                    processAttributes(child, measureIndex === 0 && !seenFirstMeasureEvent);
                }
                scannedAttributesUntil = Math.max(scannedAttributesUntil, childIndex + 1);
                continue;
            }

            if (child.tagName === "barline") {
                const repeatEl = child.querySelector(":scope > repeat");
                const endingEl = child.querySelector(":scope > ending");
                const direction = repeatEl?.getAttribute("direction");
                const endingType = endingEl?.getAttribute("type");
                const isClosingBarline =
                    direction === "backward" ||
                    endingType === "stop" ||
                    endingType === "discontinue";
                // Closing barlines emit due tempos before sealing the section;
                // opening barlines defer tempo dispatch so same-offset attributes
                // right after the barline apply first.
                if (isClosingBarline) {
                    emitDueTempoChanges(measureIndex, offset);
                }
                const startsFirstEnding =
                    endingType === "start" && endingEl.getAttribute("number")?.trim() === "1";
                if (startsFirstEnding) {
                    // A tie may continue from the repeat body into the first
                    // ending. Emit the body tie in the final-pass range first
                    // so pass 1 and pass 2 both start from the body rhythm.
                    if (openTie !== null) {
                        const lastBodySeg = openTie.segments[openTie.segments.length - 1];
                        const duration = lastBodySeg.duration;
                        const content = openTie.content;
                        const bodyStaccato = openTie.staccato;
                        const staccato =
                            bodyStaccato ||
                            _firstEndingTieStopHasStaccato(
                                partEl,
                                measureEl,
                                child,
                                content,
                                instrumentMap,
                                interval
                            );
                        const bodyPendingMeter = openTie.pendingMeter;
                        const bodyPendingTempo = openTie.pendingTempo;
                        if (openTie.segments.length > 1 && content !== null) {
                            const emitted = emitTiedSequence(
                                { ...openTie, staccato },
                                { leaveOpenForEnding: true }
                            );
                            firstEndingBodyTie = {
                                index: emitted.index,
                                duration,
                                content,
                                staccato,
                                bodyStaccato,
                                tieBlock: emitted.tieBlock,
                                staccatoBlockId: staccato ? emitted.mainBlockId : null,
                                lastSegNoteId: emitted.lastSegNoteId,
                                lastSegHiddenId: emitted.lastSegHiddenId,
                                activeTempo: currentTempoBpm,
                                pendingMeter: bodyPendingMeter,
                                pendingTempo: bodyPendingTempo
                            };
                            bodyTieDurations.push({
                                index: emitted.index,
                                noteId: emitted.lastSegNoteId,
                                duration,
                                bodyStaccato
                            });
                        } else {
                            if (openTie.segments.length > 1) {
                                openTie.segments.slice(0, -1).forEach((segment, segIndex) => {
                                    applyControlForSegment(segment);
                                    emitNote(
                                        segment.duration,
                                        null,
                                        segIndex === 0 ? openTie.lyrics : []
                                    );
                                });
                                openTie.lyrics = [];
                                applyControlForSegment(lastBodySeg);
                            }
                            const index = noteStartIds.length;
                            emitNote(duration, content, openTie.lyrics, staccato);
                            firstEndingBodyTie = {
                                index,
                                duration,
                                content,
                                staccato,
                                bodyStaccato,
                                tieBlock: null,
                                staccatoBlockId: staccato ? noteIds[index] : null,
                                lastSegNoteId: null,
                                lastSegHiddenId: null,
                                activeTempo: currentTempoBpm,
                                pendingMeter: bodyPendingMeter,
                                pendingTempo: bodyPendingTempo
                            };
                            bodyTieDurations.push({ index, duration, bodyStaccato });
                        }
                        openTie = null;
                    }
                    firstEndingStartIndex = noteStartIds.length;
                }
                if (direction === "forward") {
                    repeatPendingStart = noteStartIds.length;
                } else if (direction === "backward") {
                    if (endingTieContinuation !== null) {
                        closeEndingTieContinuation();
                    }
                    closeFirstEndingBodyTie();
                    if (firstEndingStartIndex !== null && openTie !== null) {
                        flushTie();
                    }
                    const parsedTimes = Number(repeatEl.getAttribute("times"));
                    const times =
                        Number.isSafeInteger(parsedTimes) && parsedTimes > 0 ? parsedTimes : 2;
                    const startIndex = repeatPendingStart ?? lastRepeatEnd + 1;
                    const endIndex = noteStartIds.length - 1;
                    if (endIndex >= startIndex) {
                        repeats.push({
                            startIndex,
                            endIndex,
                            times,
                            firstEndingStartIndex,
                            bodyTieDurations,
                            bodyCrossMeterTies,
                            bodySplitContinuations
                        });
                        lastRepeatEnd = endIndex;
                    }
                    repeatPendingStart = null;
                    firstEndingStartIndex = null;
                    bodyTieDurations = [];
                    bodyCrossMeterTies = [];
                    bodySplitContinuations = [];
                } else if (
                    firstEndingStartIndex !== null &&
                    (endingType === "stop" || endingType === "discontinue")
                ) {
                    if (endingTieContinuation !== null) {
                        closeEndingTieContinuation();
                    }
                    closeFirstEndingBodyTie();
                    // An ending can close without a backward repeat. Do not
                    // let that unrelated marker affect a later repeat.
                    firstEndingStartIndex = null;
                    bodyTieDurations = [];
                    bodyCrossMeterTies = [];
                    bodySplitContinuations = [];
                }
                continue;
            }

            // Before running due tempo changes on a non-timed element such as
            // <direction> or <sound>, scan each consecutive same-offset
            // <attributes> run once up to the next note, forward, backup, or
            // barline boundary.
            if (
                child.tagName !== "note" &&
                child.tagName !== "forward" &&
                childIndex >= scannedAttributesUntil
            ) {
                let ahead = childIndex + 1;
                for (; ahead < children.length; ahead++) {
                    const nextChild = children[ahead];
                    if (
                        nextChild.tagName === "note" ||
                        nextChild.tagName === "forward" ||
                        nextChild.tagName === "backup" ||
                        nextChild.tagName === "barline"
                    ) {
                        break;
                    }
                    if (nextChild.tagName === "attributes" && !processedAttributes.has(nextChild)) {
                        processedAttributes.add(nextChild);
                        processAttributes(nextChild, measureIndex === 0 && !seenFirstMeasureEvent);
                    }
                }
                scannedAttributesUntil = ahead;
            }

            emitDueTempoChanges(measureIndex, offset);

            if (child.tagName === "direction") {
                const directionVoice = _text(child, "voice")?.trim();
                if (directionVoice && directionVoice !== importedVoice) continue;

                const volume = _directionDynamicVolume(child);
                if (volume !== null) {
                    // Keep an open tie intact when a dynamic occurs mid-tie.
                    pendingVolumes.push(volume);
                }
                continue;
            }

            // <forward> moves this voice on by its <duration> with no note
            // written. Skipping it brought every later note in early.
            if (child.tagName === "forward") {
                if (measureIndex === 0) seenFirstMeasureEvent = true;
                const durationText = _text(child, "duration");
                const length = durationText?.trim() ? Number(durationText) : NaN;
                if (Number.isFinite(length) && length > 0 && divisions > 0) {
                    flushTie();
                    emitNote([length, divisions * 4], null);
                    offset += length / divisions;
                }
                continue;
            }

            if (child.tagName !== "note") continue;
            if (measureIndex === 0) seenFirstMeasureEvent = true;
            if (child.querySelector(":scope > chord") !== null) continue;
            if (child.querySelector(":scope > grace") !== null) continue;

            let noteVolume = null;
            for (const dynamicsEl of child.querySelectorAll(":scope > notations > dynamics")) {
                noteVolume = _dynamicVolume(dynamicsEl);
                if (noteVolume !== null) break;
            }

            const duration = _noteDuration(child, divisions);
            const lyrics = _lyricTexts(child);
            const hasStaccato =
                child.querySelector(":scope > notations > articulations > staccato") !== null;
            // A cue note shows another part's line during this one's rest
            // and MusicXML says it isn't played, but it still fills the time.
            const content = _noteContent(child, instrumentMap, interval);

            // The <chord/> notes that follow sound with this one (a triad, or a
            // kick and hi-hat on the same beat), so they join its content
            // rather than being dropped.
            if (content !== null) {
                content.chord = [];
                for (
                    let next = child.nextElementSibling;
                    next !== null &&
                    next.tagName === "note" &&
                    next.querySelector(":scope > chord") !== null;
                    next = next.nextElementSibling
                ) {
                    const nextPitch = next.querySelector(":scope > pitch");
                    const nextUnpitched = next.querySelector(":scope > unpitched");
                    const member =
                        content.type === "pitch" && nextPitch !== null
                            ? _pitchToNoteName(nextPitch, interval)
                            : content.type === "drum" && nextUnpitched !== null
                              ? { name: _drumName(next, instrumentMap) }
                              : null;
                    // Each sounding note on its own: the lead's content.chord
                    // already holds the members pushed so far, and comparing
                    // the whole chord against one note would keep a doubled C.
                    const sounding = [content, ...content.chord];
                    if (
                        member !== null &&
                        !sounding.some(m => m.name === member.name && m.octave === member.octave)
                    ) {
                        content.chord.push(member);
                    }
                }
            }

            let hasTieStart = false;
            let hasTieStop = false;
            for (const tieEl of child.querySelectorAll(":scope > tie")) {
                const type = tieEl.getAttribute("type");
                if (type === "start") hasTieStart = true;
                if (type === "stop") hasTieStop = true;
            }

            if (endingTieContinuation !== null) {
                if (hasTieStop && _contentsEqual(content, endingTieContinuation.content)) {
                    const segMeter = endingTieContinuation.pendingMeter;
                    const segTempo = endingTieContinuation.pendingTempo;
                    endingTieContinuation.pendingMeter = null;
                    endingTieContinuation.pendingTempo = null;
                    if (segMeter !== null || segTempo !== null) {
                        const nextMeter = segMeter ?? endingTieContinuation.activeMeter;
                        endingTieContinuation.segments.push({
                            duration,
                            meter: nextMeter,
                            meterChange: segMeter,
                            tempoChange: segTempo
                        });
                        endingTieContinuation.activeMeter = nextMeter;
                        if (segTempo !== null) endingTieContinuation.activeTempo = segTempo;
                    } else if (endingTieContinuation.segments.length > 0) {
                        const lastSeg =
                            endingTieContinuation.segments[
                                endingTieContinuation.segments.length - 1
                            ];
                        lastSeg.duration = _addFractions(lastSeg.duration, duration);
                    } else {
                        _setNoteDuration(
                            noteBlocks,
                            endingTieContinuation.prevSegBlock[0],
                            _addFractions(endingTieContinuation.lastSegDuration, duration)
                        );
                        endingTieContinuation.lastSegDuration = _addFractions(
                            endingTieContinuation.lastSegDuration,
                            duration
                        );
                    }
                    if (!hasTieStart) {
                        closeEndingTieContinuation();
                        applyDeferredKey();
                        applyDeferredMeter();
                    }
                    offset += (duration[0] * 4) / duration[1];
                    continue;
                }
                closeEndingTieContinuation();
                applyDeferredKey();
                applyDeferredMeter();
            }

            if (firstEndingBodyTie !== null) {
                if (hasTieStop && _contentsEqual(content, firstEndingBodyTie.content)) {
                    const bodyTie = firstEndingBodyTie;
                    const crossMeter =
                        bodyTie.pendingMeter !== null &&
                        !_sameTimeSignature(bodyTie.pendingMeter, currentTimeSignature);
                    const crossTempo =
                        bodyTie.pendingTempo !== null && bodyTie.pendingTempo !== currentTempoBpm;
                    const hasControlChange = crossMeter || crossTempo;
                    if (hasControlChange && bodyTie.content === null) {
                        firstEndingBodyTie = null;
                        if (crossMeter) {
                            currentTimeSignature = bodyTie.pendingMeter;
                            pendingMeter = bodyTie.pendingMeter;
                        }
                        if (crossTempo) {
                            emitPendingMeter();
                            emitTempo(bodyTie.pendingTempo);
                        }
                        emitNote(duration, null);
                        if (!hasTieStart) {
                            applyDeferredKey();
                            applyDeferredMeter();
                        }
                        offset += (duration[0] * 4) / duration[1];
                        continue;
                    }
                    if (hasControlChange && bodyTie.tieBlock !== null) {
                        const entryMeter = currentTimeSignature;
                        const entryTempo = currentTempoBpm;
                        const meterChange = crossMeter ? bodyTie.pendingMeter : null;
                        const tempoChange = crossTempo ? bodyTie.pendingTempo : null;
                        byId.get(bodyTie.lastSegNoteId)[1] = [
                            "newnote",
                            { collapsed: true, abcTempoContinuation: true }
                        ];
                        const { innerPrevId, firstControlId } = appendTieSegmentControls(
                            bodyTie.lastSegHiddenId,
                            meterChange,
                            tempoChange
                        );
                        const stopBlocks = _createNoteBlocks(
                            blockId,
                            duration,
                            content,
                            innerPrevId,
                            [],
                            false
                        );
                        pushBlocks(...stopBlocks);
                        const stopHidden = stopBlocks[stopBlocks.length - 1];
                        blockId = stopHidden[0] + 1;

                        bodySplitContinuations.push({
                            index: bodyTie.index,
                            tieId: bodyTie.tieBlock[0],
                            lastSegNoteId: bodyTie.lastSegNoteId,
                            lastSegHiddenId: bodyTie.lastSegHiddenId,
                            staccatoBlockId: bodyTie.staccatoBlockId,
                            bodyStaccato: bodyTie.bodyStaccato
                        });

                        noteStartIds.push(firstControlId ?? stopBlocks[0][0]);
                        noteIds.push(stopBlocks[0][0]);
                        const entryIndex = noteStartIds.length - 1;
                        noteTempoBpms.push(entryTempo);
                        noteKeys.push(currentKey);
                        noteMeters.push(entryMeter);
                        noteEndMeters.push(currentTimeSignature);
                        firstEndingBodyTie = null;

                        if (hasTieStart) {
                            noteEndIds.push(stopHidden[0]);
                            noteBlockMaxIds.push(stopHidden[0]);
                            endingTieContinuation = {
                                tieBlock: bodyTie.tieBlock,
                                innerPrevId: stopHidden[0],
                                prevSegBlock: stopBlocks[0],
                                lastSegDuration: duration,
                                content,
                                inStaccato: bodyTie.staccato,
                                staccatoBlockId: bodyTie.staccatoBlockId,
                                staccatoOuterHiddenId: null,
                                entryIndex,
                                segments: [],
                                activeMeter: currentTimeSignature,
                                activeTempo: currentTempoBpm,
                                pendingMeter: null,
                                pendingTempo: null
                            };
                        } else {
                            stopHidden[4][1] = null;
                            const { endId } = emitTieOuterHiddens(
                                bodyTie.tieBlock,
                                bodyTie.staccatoBlockId
                            );
                            noteEndIds.push(endId);
                            noteBlockMaxIds.push(endId);
                            prevId = endId;
                            applyDeferredKey();
                            applyDeferredMeter();
                        }
                        offset += (duration[0] * 4) / duration[1];
                        continue;
                    }
                    if (hasControlChange && prevId === noteEndIds[bodyTie.index]) {
                        const k = bodyTie.index;
                        const entryMeter = currentTimeSignature;
                        const entryTempo = currentTempoBpm;
                        const meterChange = crossMeter ? bodyTie.pendingMeter : null;
                        const tempoChange = crossTempo ? bodyTie.pendingTempo : null;
                        const inStaccato = bodyTie.staccato;
                        let bodyInnerNote;
                        let entryPrev;
                        let staccatoOuterHiddenId = null;
                        if (inStaccato) {
                            const staccatoBlock = byId.get(noteIds[k]);
                            entryPrev = byId.get(staccatoBlock[4][2]);
                            bodyInnerNote = byId.get(entryPrev[4][1]);
                            staccatoOuterHiddenId = noteEndIds[k];
                        } else {
                            bodyInnerNote = byId.get(noteIds[k]);
                            entryPrev = byId.get(bodyInnerNote[4][0]);
                        }
                        const bodyInnerHidden = byId.get(bodyInnerNote[4][3]);
                        const prevIdBeforeWrap = inStaccato ? entryPrev[0] : bodyInnerNote[4][0];
                        const tieId = blockId;
                        const tieBlock = [
                            tieId,
                            "tie",
                            0,
                            0,
                            [prevIdBeforeWrap, bodyInnerNote[0], null]
                        ];
                        pushBlocks(tieBlock);
                        blockId += 1;

                        if (entryPrev) {
                            entryPrev[4] = entryPrev[4].map(id =>
                                id === bodyInnerNote[0] ? tieId : id
                            );
                        } else if (firstFlowId === bodyInnerNote[0]) {
                            firstFlowId = tieId;
                        }
                        bodyInnerNote[4][0] = tieId;

                        bodyCrossMeterTies.push({
                            index: k,
                            tieId,
                            bodyInnerNoteId: bodyInnerNote[0],
                            prevIdBeforeWrap,
                            inStaccato
                        });

                        const { innerPrevId } = appendTieSegmentControls(
                            bodyInnerHidden[0],
                            meterChange,
                            tempoChange
                        );

                        const stopBlocks = _createNoteBlocks(
                            blockId,
                            duration,
                            content,
                            innerPrevId,
                            [],
                            false
                        );
                        pushBlocks(...stopBlocks);
                        const stopHidden = stopBlocks[stopBlocks.length - 1];
                        blockId = stopHidden[0] + 1;

                        if (inStaccato) {
                            noteStartIds.push(tieId);
                            noteIds.push(tieId);
                            noteEndIds.push(staccatoOuterHiddenId);
                            noteBlockMaxIds.push(blockId);
                        } else {
                            noteStartIds.push(tieId);
                            noteIds.push(tieId);
                            noteEndIds.push(blockId);
                            noteBlockMaxIds.push(blockId);
                        }
                        const entryIndex = noteStartIds.length - 1;
                        noteTempoBpms.push(entryTempo);
                        noteKeys.push(currentKey);
                        noteMeters.push(entryMeter);
                        noteEndMeters.push(currentTimeSignature);
                        firstEndingBodyTie = null;

                        if (hasTieStart) {
                            endingTieContinuation = {
                                tieBlock,
                                innerPrevId: stopHidden[0],
                                prevSegBlock: stopBlocks[0],
                                lastSegDuration: duration,
                                content,
                                inStaccato,
                                staccatoBlockId: null,
                                staccatoOuterHiddenId,
                                entryIndex,
                                segments: [],
                                activeMeter: currentTimeSignature,
                                activeTempo: currentTempoBpm,
                                pendingMeter: null,
                                pendingTempo: null
                            };
                        } else {
                            stopHidden[4][1] = null;
                            const { tieOuterHiddenId } = emitTieOuterHiddens(
                                tieBlock,
                                null,
                                staccatoOuterHiddenId
                            );
                            prevId = inStaccato ? staccatoOuterHiddenId : tieOuterHiddenId;
                            applyDeferredKey();
                            applyDeferredMeter();
                        }
                        offset += (duration[0] * 4) / duration[1];
                        continue;
                    }
                    const combinedDuration = _addFractions(bodyTie.duration, duration);
                    _setNoteDuration(
                        noteBlocks,
                        bodyTie.lastSegNoteId ?? noteIds[bodyTie.index],
                        combinedDuration
                    );
                    if (hasTieStart) {
                        firstEndingBodyTie = { ...bodyTie, duration: combinedDuration };
                    } else {
                        closeFirstEndingBodyTie();
                    }
                    offset += (duration[0] * 4) / duration[1];
                    continue;
                }
                closeFirstEndingBodyTie();
            }

            // Only a note that both has a tie stop and shares the open tie's
            // pitch genuinely continues the chain -- anything else (a rest,
            // a different pitch, a note with no tie tag at all) is unrelated
            // content that happened to arrive while a tie was open. Flushing
            // the accumulated tie first, then handling this note as its own
            // independent note/new-tie, keeps that content from being
            // silently folded into the open tie's duration.
            const continuesTie =
                openTie !== null && hasTieStop && _contentsEqual(content, openTie.content);

            if (openTie !== null && !continuesTie) flushTie();

            if (noteVolume !== null) pendingVolumes.push(noteVolume);

            if (continuesTie) {
                openTie.lyrics = _mergeLyrics(openTie.lyrics, lyrics);
                openTie.staccato = openTie.staccato || hasStaccato;
                const segMeter = openTie.pendingMeter;
                const segTempo = openTie.pendingTempo;
                openTie.pendingMeter = null;
                openTie.pendingTempo = null;
                if (segMeter !== null || segTempo !== null) {
                    const lastSegMeter = openTie.segments[openTie.segments.length - 1].meter;
                    openTie.segments.push({
                        duration,
                        meter: segMeter ?? lastSegMeter,
                        meterChange: segMeter,
                        tempoChange: segTempo
                    });
                    if (segTempo !== null) openTie.activeTempo = segTempo;
                } else {
                    const lastSegment = openTie.segments[openTie.segments.length - 1];
                    lastSegment.duration = _addFractions(lastSegment.duration, duration);
                }
                if (!hasTieStart) {
                    const completedTie = openTie;
                    openTie = null;
                    emitTieResult(completedTie);
                    applyDeferredKey();
                    applyDeferredMeter();
                }
            } else if (hasTieStart && !hasTieStop) {
                openTie = {
                    content,
                    segments: [
                        {
                            duration,
                            meter: currentTimeSignature,
                            meterChange: null,
                            tempoChange: null
                        }
                    ],
                    lyrics,
                    staccato: hasStaccato,
                    activeTempo: currentTempoBpm,
                    pendingMeter: null,
                    pendingTempo: null
                };
            } else {
                emitNote(duration, content, lyrics, hasStaccato);
            }

            offset += (duration[0] * 4) / duration[1];
        }
        emitDueTempoChanges(measureIndex, Infinity);
    }

    // A file that ends mid-tie (a <tie type="start"/> with no matching stop)
    // is malformed, but the accumulated duration is still real music: emit it
    // rather than silently dropping it.
    flushTie();

    if (!producedNotes) {
        // A part with no notes must not leave behind tempo-only blocks. They
        // have no flow from its preamble, and would consume ids needed by the
        // following part.
        return { noteBlocks: [], lastBlockId: startingBlockId, producedNotes, firstBlockId: null };
    }

    byId.get(prevId)[4][1] = null;

    const {
        blocks: repeatBlocks,
        nextBlockId,
        firstBlockId
    } = _applyRepeats(
        repeats,
        noteBlocks,
        noteStartIds,
        noteIds,
        noteEndIds,
        noteBlockMaxIds,
        noteTempoBpms,
        noteKeys,
        noteMeters,
        noteEndMeters,
        firstFlowId,
        blockId
    );

    return {
        noteBlocks: [...noteBlocks, ...repeatBlocks],
        lastBlockId: nextBlockId,
        producedNotes,
        firstBlockId
    };
}

/**
 * Builds one part's full preamble + note chain, and links them together.
 * @param {Element} partEl - a MusicXML <part> element
 * @param {number} startId - the first free block id
 * @param {string} title - the score's shared title
 * @param {string} voiceLabel - this part's turtle name, e.g. "Voice 1"
 * @param {number|null} tempoBpm - initial score-wide tempo, if present
 * @param {Array<{measureIndex: number, offset: number, tempoBpm: number}>} tempoChanges
 * @param {Map<string, string>} instrumentMap - lookup map for drum names
 * @returns {{blocks: Array, nextBlockId: number}}
 */
function _buildPartBlocks(
    partEl,
    startId,
    title,
    voiceLabel,
    tempoBpm,
    tempoChanges,
    instrumentMap
) {
    const timeSignature = _initialTimeSignature(partEl);
    const keySignature = _keySignature(partEl);
    const { preamble, settimbreId, nextBlockId } = _buildPreamble(
        startId,
        title,
        voiceLabel,
        timeSignature,
        keySignature,
        tempoBpm
    );
    const { noteBlocks, producedNotes, lastBlockId, firstBlockId } = _processPart(
        partEl,
        nextBlockId,
        settimbreId,
        timeSignature,
        tempoBpm,
        tempoChanges,
        instrumentMap
    );

    if (producedNotes) {
        // Link settimbre -> whatever actually starts the flow (forward), and
        // back-link that block's top dock -> settimbre, same as
        // abc-parser.js's _finalizeStaffBlocks. firstBlockId is the first
        // note's own id unless a repeat wraps starting at the very first
        // note, in which case it's that repeat block's id instead -- settimbre
        // must connect to whichever one actually comes first in the flow now.
        const settimbreBlock = preamble.find(block => block[0] === settimbreId);
        settimbreBlock[4][2] = firstBlockId;
        const firstBlock = noteBlocks.find(block => block[0] === firstBlockId);
        firstBlock[4][0] = settimbreId;
    }

    return { blocks: [...preamble, ...noteBlocks], nextBlockId: lastBlockId };
}

/**
 * Returns score parts in the partwise layout used by the importer. For a
 * timewise score, transposes each measure's part contents into per-part
 * measures while preserving the part-list order.
 * @param {Document} doc
 * @returns {Element[]}
 */
function _scoreParts(doc) {
    const partwiseScore = doc.querySelector("score-partwise");
    if (partwiseScore) {
        return Array.from(partwiseScore.querySelectorAll(":scope > part"));
    }

    const timewiseScore = doc.querySelector("score-timewise");
    if (!timewiseScore) return [];

    const measures = Array.from(timewiseScore.querySelectorAll(":scope > measure"));
    const partIds = new Set(
        Array.from(timewiseScore.querySelectorAll(":scope > part-list > score-part"))
            .map(part => part.getAttribute("id"))
            .filter(Boolean)
    );
    for (const measure of measures) {
        for (const part of measure.querySelectorAll(":scope > part")) {
            const id = part.getAttribute("id");
            if (id) partIds.add(id);
        }
    }

    const parts = new Map(
        Array.from(partIds, id => {
            const part = doc.createElementNS(timewiseScore.namespaceURI, "part");
            part.setAttribute("id", id);
            return [id, part];
        })
    );

    for (const measure of measures) {
        const measureParts = new Map(
            Array.from(measure.querySelectorAll(":scope > part"), part => [
                part.getAttribute("id"),
                part
            ])
        );
        for (const [id, part] of parts) {
            const normalizedMeasure = doc.createElementNS(timewiseScore.namespaceURI, "measure");
            for (const attribute of measure.attributes) {
                normalizedMeasure.setAttribute(attribute.name, attribute.value);
            }
            const sourcePart = measureParts.get(id);
            if (sourcePart) {
                for (const child of sourcePart.children) {
                    normalizedMeasure.appendChild(child.cloneNode(true));
                }
            }
            part.appendChild(normalizedMeasure);
        }
    }

    return Array.from(parts.values());
}

/**
 * Attaches parseMXML to the activity instance, mirroring how
 * js/activity/abc-parser.js attaches parseABC. See the file header for what
 * this PR covers and what's deferred to follow-ups.
 *
 * @param {object} activityInstance - The activity instance.
 */
const setupActivityMxmlParser = activityInstance => {
    activityInstance.parseMXML = async function (xmlText) {
        const doc = new DOMParser().parseFromString(xmlText, "application/xml");
        const parserError = doc.querySelector("parsererror");
        if (parserError) {
            this.errorMsg(`${_("Could not parse the MusicXML file:")} ${parserError.textContent}`);
            return null;
        }

        const partEls = _scoreParts(doc);
        if (partEls.length === 0) {
            this.errorMsg(_("Could not find a part to import in this MusicXML file."));
            return null;
        }

        const title =
            doc.querySelector("work > work-title")?.textContent ??
            doc.querySelector("movement-title")?.textContent ??
            "title";
        const tempoChanges = _tempoChanges(partEls);
        const tempoBpm = _initialTempo(tempoChanges);
        const instrumentMap = _buildInstrumentMap(doc);

        let blockId = 0;
        const allBlocks = [];
        let voiceIndex = 0;
        partEls.forEach(partEl => {
            for (const voicePart of _splitPartVoices(partEl)) {
                const { blocks, nextBlockId } = _buildPartBlocks(
                    voicePart,
                    blockId,
                    title,
                    `Voice ${++voiceIndex}`,
                    tempoBpm,
                    tempoChanges,
                    instrumentMap
                );
                allBlocks.push(...blocks);
                blockId = nextBlockId;
            }
        });

        // Blocks.loadNewBlocks() resolves every connection by adding it to the
        // array's own position (_makeNewBlockWithConnections: connections[c] +
        // blockOffset) -- it never reads a block's own [0] id back out of the
        // data. Every id-assigning function above keeps ids consecutive and
        // gapless, so sorting by id guarantees array position matches id for
        // every block, regardless of which order the pieces above were
        // assembled in (the tempo segment, when present, is appended after
        // settimbre/voicename/hidden despite having lower ids).
        allBlocks.sort((a, b) => a[0] - b[0]);

        // Returned so callers (js/project-manager.js) can tell this load's
        // "finishedLoading"/"loadFailed" pubsub events apart from any other
        // in-flight load -- loadNewBlocks() finishes asynchronously, so a
        // null return (the early-exit paths above) is the only way to tell
        // "never started a load" apart from "started one".
        return this.blocks.loadNewBlocks(allBlocks);
    };
};

// AMD module definition -- mirrors the pattern used in js/activity/abc-parser.js.
if (typeof define === "function" && define.amd) {
    define(function () {
        return { setupActivityMxmlParser };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { setupActivityMxmlParser };
}
