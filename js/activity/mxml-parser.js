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

/* global _, DOMParser, DRUM_MIDI_MAP, GCD, REVERSE_DRUM_MIDI_MAP, MIDI_INSTRUMENTS, VOICENAMES, LETTER_SEMITONES */

/* exported setupActivityMxmlParser */

// PR 3 of 4 for MusicXML import: repeats, ties, and drum/unpitched parts.
// Wiring this into the app's Load menu is PR 4.
//
// Slurs (<slur type="start"/> .. <slur type="stop"/>) become a Music Blocks
// "newslur" clamp (the Slur block in the Ornament palette) around the notes
// they cover, the shape js/mxml.js writes back out on export. See
// _applySlurs for what is and is not imported.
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
const _MAX_MXML_BLOCKS_AFTER_ENDING_EXPANSION = 20000;

// The fewest blocks a note or rest is imported as, for estimating a score's size.
const _MIN_BLOCKS_PER_NOTE = 7;

// The tempo Music Blocks plays at until a block changes it.
const _DEFAULT_TEMPO_BPM = 90;

class MxmlEndingExpansionError extends Error {}

// The sustain an imported slur adds to each note, as the denominator of the
// "divide 1 16" value block of the palette's "newslur" block
// (js/blocks/OrnamentBlocks.js): 1/16 of a whole note.
const _IMPORTED_SLUR_DENOMINATOR = 16;

// The blocks one imported slur adds: the clamp, its divide value (with its two
// numbers), the vspace its notes hang from, and the hidden spacer.
const _SLUR_BLOCK_COUNT = 6;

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

// The step letters in order, for moving a spelled pitch by a <transpose> interval.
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
    if (interval !== null && Object.hasOwn(LETTER_SEMITONES, step)) {
        // Move the letter by the diatonic steps, then make up the semitones
        // with the accidental, so D written for a B-flat clarinet reads C
        // and C reads B-flat, not A-sharp.
        const semitones =
            octave * 12 + LETTER_SEMITONES[step] + normalizedAlter + interval.chromatic;
        const steps = octave * 7 + _MXML_STEPS.indexOf(step) + interval.diatonic;
        step = _MXML_STEPS[((steps % 7) + 7) % 7];
        octave = Math.floor(steps / 7);
        normalizedAlter = semitones - (octave * 12 + LETTER_SEMITONES[step]);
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

// The volume of the first supported dynamic marking on a note, or null.
function _noteDynamicVolume(noteEl) {
    for (const dynamicsEl of noteEl.querySelectorAll(":scope > notations > dynamics")) {
        const volume = _dynamicVolume(dynamicsEl);
        if (volume !== null) return volume;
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
 * Compare beat positions while allowing arithmetic round-off, without treating
 * a genuinely small positive duration as beat zero.
 */
function _compareTempoOffsets(a, b) {
    if (a === b) return 0;
    const difference = a - b;
    const tolerance = Number.EPSILON * 8 * Math.max(Math.abs(a), Math.abs(b));
    return Number.isFinite(difference) && Math.abs(difference) <= tolerance ? 0 : difference;
}

// Subtract before converting back to beats. A negative playback offset and a
// backup can both cancel most of the cursor, magnifying conversion round-off.
function _subtractTempoDuration(offset, offsetError, duration, divisions) {
    const units = offset * divisions;
    if (!Number.isFinite(units)) return offset - duration / divisions;
    if (offsetError === 0 && offset === duration / divisions) return 0;
    if (offsetError === 0 && Number.isSafeInteger(units) && Number.isSafeInteger(duration)) {
        return (units - duration) / divisions;
    }
    if (_compareTempoOffsets(units, duration) === 0) return 0;

    // Find the smallest decimal scale that represents both operands as safe
    // integers. Only the accumulated cursor can carry arithmetic round-off.
    for (let scale = 1; Number.isFinite(scale); scale *= 10) {
        const scaled = units * scale;
        const cursor = Math.round(scaled);
        const length = Math.round(duration * scale);
        if (!Number.isSafeInteger(cursor) || !Number.isSafeInteger(length)) break;
        // Compare against the compensated beat position. Rounding a recurring
        // fraction to a nearby decimal can move the tempo past a note boundary.
        const error = cursor / scale / divisions - offset + offsetError;
        // Stop before scaling loses half a unit: reconstructing the cursor
        // can hide rounding that becomes significant after subtraction.
        if (
            length / scale === duration &&
            Math.abs(error) <= (Number.EPSILON / 2) * Math.abs(offset) &&
            Number.EPSILON * Math.abs(scaled) < 0.5
        ) {
            const result = (cursor - length) / scale / divisions;
            const direct = offset - duration / divisions;
            return result > 0 &&
                direct > 0 &&
                Math.abs(result - direct) <= Number.EPSILON * 8 * Math.abs(offset)
                ? Math.min(result, direct)
                : result;
        }
    }
    const beats = duration / divisions;
    const difference = offset - beats;
    // Recover the rounding error of duration / divisions with an error-free
    // product (Dekker splitting). Compensating only the cursor can amplify
    // the division error when most of the two beat positions cancel.
    const splitBeats = 134217729 * beats;
    const splitDivisions = 134217729 * divisions;
    if (Number.isFinite(splitBeats) && Number.isFinite(splitDivisions)) {
        const beatsHigh = splitBeats - (splitBeats - beats);
        const beatsLow = beats - beatsHigh;
        const divisionsHigh = splitDivisions - (splitDivisions - divisions);
        const divisionsLow = divisions - divisionsHigh;
        const product = beats * divisions;
        const productError =
            beatsHigh * divisionsHigh -
            product +
            beatsHigh * divisionsLow +
            beatsLow * divisionsHigh +
            beatsLow * divisionsLow;
        const divisionError = (duration - product - productError) / divisions;
        if (Number.isFinite(divisionError)) {
            const result = difference - (offsetError + divisionError);
            return result > 0 &&
                difference > 0 &&
                Math.abs(result - difference) <= Number.EPSILON * 8 * Math.abs(offset)
                ? Math.min(result, difference)
                : result;
        }
    }
    const uncertainty = (Number.EPSILON * Math.abs(beats)) / 2;
    return Math.abs(offsetError) <= uncertainty ? difference : difference - offsetError;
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
            let offsetError = 0;
            const advanceOffset = beats => {
                const adjusted = beats - offsetError;
                const next = offset + adjusted;
                offsetError = next - offset - adjusted;
                offset = next;
            };
            for (const child of measureEl.children) {
                if (child.tagName === "attributes") {
                    const divisionsText = _text(child, "divisions");
                    if (divisionsText !== null) divisions = Number(divisionsText);
                    continue;
                }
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
                        let playbackOffset = offset;
                        if (Number.isFinite(soundOffset) && divisions > 0) {
                            playbackOffset =
                                soundOffset < 0
                                    ? _subtractTempoDuration(
                                          offset,
                                          offsetError,
                                          -soundOffset,
                                          divisions
                                      )
                                    : offset + soundOffset / divisions;
                        }
                        changes.push({ measureIndex, offset: playbackOffset, tempoBpm });
                    }
                    continue;
                }

                if (child.tagName === "forward" || child.tagName === "backup") {
                    const length = Number(_text(child, "duration"));
                    if (Number.isFinite(length) && length > 0 && divisions > 0) {
                        const beats = length / divisions;
                        if (child.tagName === "backup") {
                            // Fractional beats can leave a rounding residue at measure start.
                            const units = offset * divisions;
                            const exactUnits =
                                offsetError === 0 &&
                                Number.isSafeInteger(units) &&
                                Number.isSafeInteger(length);
                            if (
                                exactUnits
                                    ? units <= length
                                    : _compareTempoOffsets(offset, beats) <= 0
                            ) {
                                offset = 0;
                                offsetError = 0;
                            } else {
                                offset = _subtractTempoDuration(
                                    offset,
                                    offsetError,
                                    length,
                                    divisions
                                );
                                offsetError = 0;
                            }
                        } else {
                            advanceOffset(beats);
                        }
                    }
                    continue;
                }

                if (
                    child.tagName === "note" &&
                    child.querySelector(":scope > chord, :scope > grace") === null
                ) {
                    const [numerator, denominator] = _noteDuration(child, divisions);
                    advanceOffset((numerator * 4) / denominator);
                }
            }
        });
    });

    return changes
        .sort((a, b) => a.measureIndex - b.measureIndex || _compareTempoOffsets(a.offset, b.offset))
        .filter(
            (change, index) =>
                index === 0 ||
                change.measureIndex !== changes[index - 1].measureIndex ||
                _compareTempoOffsets(change.offset, changes[index - 1].offset) !== 0 ||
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
 * @param {boolean} accent - whether to wrap the note in a set relative volume
 *     clamp, the block Save as MusicXML writes an <accent> for, at its palette 25
 * @returns {Array} the pushed block literals
 */
function _createNoteBlocks(
    blockId,
    duration,
    content,
    prevId,
    lyrics = [],
    staccato = false,
    accent = false
) {
    if (staccato) {
        const noteBlockId = blockId + 5;
        const noteBlocks = _createNoteBlocks(
            noteBlockId,
            duration,
            content,
            blockId + 4,
            lyrics,
            false,
            accent
        );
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

    if (accent) {
        const noteBlockId = blockId + 2;
        const noteBlocks = _createNoteBlocks(noteBlockId, duration, content, blockId, lyrics);
        const hiddenId = noteBlockId + noteBlocks.length;
        noteBlocks[noteBlocks.length - 1][4][1] = null;
        return [
            [blockId, "articulation", 0, 0, [prevId, blockId + 1, noteBlockId, hiddenId]],
            [blockId + 1, ["number", { value: 25 }], 0, 0, [blockId]],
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
 * Builds a set-synth-volume block for the imported voice's instrument.
 * @param {number} blockId - this volume block's starting id
 * @param {number} volume - volume in Music Blocks' 0..100 range
 * @param {number} prevId - the previous flow block's id
 * @param {string} instrumentName - resolved instrument for the part
 * @returns {Array} the block literals
 */
function _createVolumeBlocks(blockId, volume, prevId, instrumentName) {
    return [
        [blockId, "setsynthvolume", 0, 0, [prevId, blockId + 1, blockId + 2, null]],
        [blockId + 1, ["voicename", { value: instrumentName }], 0, 0, [blockId]],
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
    if (note[1] === "articulation") {
        note = byId.get(note[4][2]);
    }
    const divide = byId.get(note[4][1]);
    byId.get(divide[4][1])[1][1].value = duration[0];
    byId.get(divide[4][2])[1][1].value = duration[1];
}

/**
 * The time signature in force at the start of the first part, from its first
 * <attributes><time>, defaulting to 4/4 when absent.
 * @param {Element} partEl - a MusicXML <part> element
 * @returns {{beats: number, beatType: number}}
 */
function _initialTimeSignature(partEl) {
    const timeEl = partEl.querySelector("measure attributes time");
    if (!timeEl) return { beats: 4, beatType: 4 };
    // <beats> can be additive: the MusicXML spec writes a 3+2/8 bar as one
    // <beats>3+2</beats>/<beat-type>8</beat-type> pair, and it holds the sum.
    // Number("3+2") is NaN, and the meter block was handed that as its beat
    // count.
    // An empty part ("3+", "3++2", or an empty <beats>) is malformed, not
    // zero, so it falls back to 4 with the rest.
    const beats = (_text(timeEl, "beats") ?? "4")
        .split("+")
        .reduce((total, part) => total + (part.trim() === "" ? NaN : Number(part)), 0);
    const beatType = Number(_text(timeEl, "beat-type") ?? "4");
    return {
        beats: Number.isFinite(beats) && beats > 0 ? beats : 4,
        beatType: Number.isFinite(beatType) && beatType > 0 ? beatType : 4
    };
}

/**
 * The length of the pickup a part starts with: a first measure shorter than the
 * time signature, with more measures after it. Save as MusicXML writes a pickup
 * block this way, as an implicit first measure. A short first measure counts even
 * without implicit="yes", which some scores leave out. The measure is read the way
 * _processPart reads it: notes that aren't chord tones or grace notes, and
 * <forward> gaps, up to the first <backup>.
 * @param {Element} partEl - a MusicXML <part> element
 * @param {{beats: number, beatType: number}} timeSignature
 * @returns {[number, number]|null} its length in whole notes, or null when the
 *     part has no pickup
 */
function _pickupLength(partEl, timeSignature) {
    const measures = partEl.querySelectorAll(":scope > measure");
    if (measures.length < 2) return null;

    let divisions = 1;
    let length = null;
    for (const child of measures[0].children) {
        if (child.tagName === "backup") break;
        let duration = null;
        if (child.tagName === "attributes") {
            const divisionsText = _text(child, "divisions");
            if (divisionsText !== null) divisions = Number(divisionsText);
        } else if (child.tagName === "forward") {
            const durationText = _text(child, "duration");
            const forwardLength = durationText?.trim() ? Number(durationText) : NaN;
            if (Number.isFinite(forwardLength) && forwardLength > 0 && divisions > 0) {
                duration = [forwardLength, divisions * 4];
            }
        } else if (
            child.tagName === "note" &&
            child.querySelector(":scope > chord, :scope > grace") === null
        ) {
            duration = _noteDuration(child, divisions);
        }
        if (duration !== null) {
            length = length === null ? duration : _addFractions(length, duration);
        }
    }

    if (length === null) return null;
    const [numerator, denominator] = length;
    if (numerator * timeSignature.beatType >= timeSignature.beats * denominator) return null;
    // A <duration> can be a decimal, and the Pickup block takes a whole number over another.
    return _toIntegerFraction(length);
}

/**
 * Resolves the instrument of the first playable pitch in the imported stream.
 * @param {Document} doc - MusicXML document
 * @param {Element} partEl - MusicXML part
 * @returns {string} resolved Music Blocks instrument name
 */
function _pitchedInstrumentName(doc, partEl) {
    const partId = partEl.getAttribute("id");

    const scorePart = Array.from(doc.querySelectorAll("part-list > score-part")).find(
        part => part.getAttribute("id") === partId
    );

    if (!scorePart) return "electronic synth";

    // Follow the same first-voice boundary as _processPart.
    let firstPitchedNote = null;
    outer: for (const measure of partEl.querySelectorAll(":scope > measure")) {
        for (const note of measure.children) {
            if (note.tagName === "backup") break;
            if (note.tagName !== "note") continue;
            if (
                note.querySelector(":scope > pitch") !== null &&
                note.querySelector(":scope > cue, :scope > grace, :scope > chord") === null
            ) {
                firstPitchedNote = note;
                break outer;
            }
        }
    }

    if (!firstPitchedNote) return "electronic synth";

    const referencedId = firstPitchedNote.querySelector(":scope > instrument")?.getAttribute("id");

    const scoreInstruments = Array.from(scorePart.querySelectorAll(":scope > score-instrument"));

    const scoreInstrument = referencedId
        ? scoreInstruments.find(instrument => instrument.getAttribute("id") === referencedId)
        : scoreInstruments[0];

    const name = scoreInstrument
        ?.querySelector(":scope > instrument-name")
        ?.textContent?.trim()
        .toLowerCase();

    // Prefer a recognized Music Blocks instrument name.
    if (name) {
        const knownVoice =
            typeof VOICENAMES !== "undefined" && VOICENAMES.some(voice => voice[1] === name);

        const knownMidiVoice =
            typeof MIDI_INSTRUMENTS !== "undefined" &&
            name !== "default" &&
            Object.hasOwn(MIDI_INSTRUMENTS, name);

        if (knownVoice || knownMidiVoice) return name;
    }

    // If the name is unknown, try the corresponding MIDI program.
    const instrumentId = referencedId ?? scoreInstrument?.getAttribute("id");

    const midiInstruments = Array.from(scorePart.querySelectorAll(":scope > midi-instrument"));

    const midiInstrument = instrumentId
        ? midiInstruments.find(instrument => instrument.getAttribute("id") === instrumentId)
        : midiInstruments[0];

    const programText = midiInstrument?.querySelector(":scope > midi-program")?.textContent?.trim();

    const program = programText ? Number(programText) : NaN;

    if (
        typeof MIDI_INSTRUMENTS !== "undefined" &&
        Number.isInteger(program) &&
        program >= 1 &&
        program <= 128
    ) {
        const matchedVoice = Object.entries(MIDI_INSTRUMENTS).find(
            ([voice, number]) => voice !== "default" && number === program - 1
        );

        if (matchedVoice) return matchedVoice[0];
    }

    return "electronic synth";
}

/**
 * Builds the start/turtlename/meter/setkey2/[pickup]/[tempo]/settimbre preamble for one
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
 * @param {string} instrumentName - resolved instrument for the part
 * @param {[number, number]|null} [pickup] - the pickup's length in whole notes,
 *     or null to omit the pickup block
 * @returns {{preamble: Array, settimbreId: number, nextBlockId: number}}
 */
function _buildPreamble(
    startId,
    title,
    voiceLabel,
    timeSignature,
    keySignature,
    tempoBpm,
    instrumentName,
    pickup = null
) {
    const startSeg = startId; // start, print, text, setturtlename2, text -- 5 blocks
    const meterSeg = startSeg + 5; // meter, number, divide, number, number, vspace -- 6 blocks
    const keySeg = meterSeg + 6; // setkey2, notename, modename -- 3 blocks
    const pickupSeg = keySeg + 3; // pickup, divide, number, number, vspace -- 5 blocks, optional
    const tempoSeg = pickupSeg + (pickup !== null ? 5 : 0); // setbpm3, number, divide, number, number, vspace -- 6 blocks, optional
    const timbreSeg = tempoSeg + (tempoBpm !== null ? 6 : 0); // settimbre, voicename, hidden -- 3 blocks
    const nextBlockId = timbreSeg + 3;
    const afterPickupSeg = tempoBpm !== null ? tempoSeg : timbreSeg;
    const afterKeySeg = pickup !== null ? pickupSeg : afterPickupSeg;
    const beforeTempoSeg = pickup !== null ? pickupSeg + 4 : keySeg;
    const beforeTimbreSeg = tempoBpm !== null ? tempoSeg + 5 : beforeTempoSeg;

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
        [timbreSeg + 1, ["voicename", { value: instrumentName }], 0, 0, [timbreSeg]],
        [timbreSeg + 2, "hidden", 0, 0, [timbreSeg, null]]
    ];

    if (tempoBpm !== null) {
        // A MusicXML tempo counts quarter notes per minute, while this block counts
        // beats of the time signature's note value (see MeterActions.setBPM) --
        // same conversion js/midi.js's finalizeTracks() uses for its setbpm3 block.
        const bpmValue = (tempoBpm * timeSignature.beatType) / 4;
        preamble.push(
            [
                tempoSeg,
                ["setbpm3"],
                0,
                0,
                [beforeTempoSeg, tempoSeg + 1, tempoSeg + 2, tempoSeg + 5]
            ],
            [tempoSeg + 1, ["number", { value: bpmValue }], 0, 0, [tempoSeg]],
            [tempoSeg + 2, "divide", 0, 0, [tempoSeg, tempoSeg + 3, tempoSeg + 4]],
            [tempoSeg + 3, ["number", { value: 1 }], 0, 0, [tempoSeg + 2]],
            [tempoSeg + 4, ["number", { value: timeSignature.beatType }], 0, 0, [tempoSeg + 2]],
            [tempoSeg + 5, "vspace", 0, 0, [tempoSeg, timbreSeg]]
        );
    }

    if (pickup !== null) {
        preamble.push(
            [pickupSeg, "pickup", 0, 0, [keySeg, pickupSeg + 1, pickupSeg + 4]],
            [pickupSeg + 1, "divide", 0, 0, [pickupSeg, pickupSeg + 2, pickupSeg + 3]],
            [pickupSeg + 2, ["number", { value: pickup[0] }], 0, 0, [pickupSeg + 1]],
            [pickupSeg + 3, ["number", { value: pickup[1] }], 0, 0, [pickupSeg + 1]],
            [pickupSeg + 4, "vspace", 0, 0, [pickupSeg, afterPickupSeg]]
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
 * Inner ranges close first, so an outer range can wrap the flow they built.
 * A first/second ending is flattened into its playable note sequence because
 * a Music Blocks repeat clamp has no conditional final-iteration branch.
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
 * @param {{beats: number, beatType: number}} timeSignature
 * @param {number} blockId - the next free block id
 * @param {number} [earlierSlurBlocks] - slur blocks earlier parts added to
 *     blockId; they are optional, so the expansion cap does not count them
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
    noteTempoBpms,
    noteKeys,
    timeSignature,
    blockId,
    earlierSlurBlocks = 0
) {
    let firstBlockId = noteStartIds[0];
    if (repeats.length === 0) return { blocks: [], nextBlockId: blockId, firstBlockId };

    // Repeat blocks created by an earlier iteration of this loop are added
    // here too (not just the original notes), since two adjacent ranges --
    // e.g. two sequential unpaired backward repeats -- need the second
    // range's "prev" to resolve to the first range's own repeat block.
    const byId = new Map(noteBlocks.map(block => [block[0], block]));
    const repeatBlocks = [];
    const flowStarts = noteStartIds.slice();
    const flowEnds = noteEndIds.slice();
    const resolvedRepeats = [];
    const setNext = (block, nextId) => {
        const connections = block[4];
        connections[connections.length - 1] = nextId;
    };

    const cloneNotes = (
        startIndex,
        endIndex,
        prevId,
        durationOverrides = [],
        unwrappedNoteIndices = []
    ) => {
        const firstId = noteStartIds[startIndex];
        const lastId = noteEndIds[endIndex];
        const notes = noteBlocks.filter(block => block[0] >= firstId && block[0] <= lastId);
        const nestedRepeats = resolvedRepeats.filter(
            repeat => repeat.startIndex >= startIndex && repeat.endIndex <= endIndex
        );
        const blockCount = nestedRepeats.reduce(
            (count, repeat) => count + repeat.blocks.length,
            notes.length
        );
        // The cap bounds how far endings are expanded. Slur blocks an earlier
        // part added are optional ornaments, so they never count toward it.
        if (blockId - earlierSlurBlocks + blockCount > _MAX_MXML_BLOCKS_AFTER_ENDING_EXPANSION) {
            throw new MxmlEndingExpansionError();
        }
        let sourceBlocks = [...notes, ...nestedRepeats.flatMap(repeat => repeat.blocks)].map(
            block => [
                block[0],
                Array.isArray(block[1]) ? [block[1][0], { ...block[1][1] }] : block[1],
                block[2],
                block[3],
                block[4].slice()
            ]
        );
        const cloneNoteStartIds = new Map(
            Array.from({ length: endIndex - startIndex + 1 }, (_, index) => [
                startIndex + index,
                flowStarts[startIndex + index]
            ])
        );
        const cloneNoteIds = new Map(
            Array.from({ length: endIndex - startIndex + 1 }, (_, index) => [
                startIndex + index,
                noteIds[startIndex + index]
            ])
        );
        const cloneNoteEndIds = new Map(
            Array.from({ length: endIndex - startIndex + 1 }, (_, index) => [
                startIndex + index,
                flowEnds[startIndex + index]
            ])
        );

        for (const index of unwrappedNoteIndices) {
            const sourceById = new Map(sourceBlocks.map(block => [block[0], block]));
            const wrapper = sourceById.get(noteIds[index]);
            if (!wrapper || wrapper[1] !== "newstaccato") continue;

            const divide = sourceById.get(wrapper[4][1]);
            const vspace = sourceById.get(wrapper[4][2]);
            const outerHidden = sourceById.get(wrapper[4][3]);
            const note = sourceById.get(vspace[4][1]);
            const innerHidden = sourceById.get(note[4][3]);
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
            if (cloneNoteEndIds.get(index) === outerHidden[0]) {
                cloneNoteEndIds.set(index, innerHidden[0]);
            }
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
        setNext(lastBlock, null);
        durationOverrides.forEach(({ index, duration }) => {
            if (index >= startIndex && index <= endIndex) {
                _setNoteDuration(blocks, idMap.get(cloneNoteIds.get(index)), duration);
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
        bodyTieDurations = []
    } of repeats) {
        const startBlock = byId.get(flowStarts[startIndex]);
        const endBlock = byId.get(flowEnds[endIndex]);
        const prevId = startBlock[4][0];
        const prevBlock = byId.get(prevId);
        const nextFlowId = endBlock[4].at(-1);
        const startTempoBpm = noteTempoBpms[startIndex];
        const startKey = noteKeys[startIndex];
        const needsKeyReset = noteKeys
            .slice(startIndex, endIndex + 1)
            .some(key => key.root !== startKey.root || key.mode !== startKey.mode);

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
            let previousEnd = endBlock;
            const copies = [];
            const clonePass = (
                cloneStartIndex,
                cloneEndIndex,
                durationOverrides = [],
                unwrappedNoteIndices = []
            ) => {
                let clonePrevId = previousEnd[0];
                let resetTempoBlocks = [];
                const resetKeyBlocks = needsKeyReset
                    ? _createMxmlKeyBlocks(blockId, startKey, clonePrevId)
                    : [];
                blockId += resetKeyBlocks.length;
                if (needsKeyReset) {
                    setNext(previousEnd, resetKeyBlocks[0][0]);
                    clonePrevId = resetKeyBlocks[0][0];
                }
                if (Number.isFinite(startTempoBpm)) {
                    resetTempoBlocks = _createTempoBlocks(
                        blockId,
                        startTempoBpm,
                        timeSignature,
                        clonePrevId
                    );
                    blockId += resetTempoBlocks.length;
                    if (needsKeyReset) resetKeyBlocks[0][4][3] = resetTempoBlocks[0][0];
                    else setNext(previousEnd, resetTempoBlocks[0][0]);
                    clonePrevId = resetTempoBlocks[5][0];
                }
                const copy = cloneNotes(
                    cloneStartIndex,
                    cloneEndIndex,
                    clonePrevId,
                    durationOverrides,
                    unwrappedNoteIndices
                );
                if (resetTempoBlocks.length === 0) {
                    if (needsKeyReset) resetKeyBlocks[0][4][3] = copy.firstId;
                    else setNext(previousEnd, copy.firstId);
                } else {
                    resetTempoBlocks[5][4][1] = copy.firstId;
                }
                copies.push(...resetKeyBlocks, ...resetTempoBlocks, ...copy.blocks);
                previousEnd = copy.blocks.find(block => block[0] === copy.lastId);
            };
            for (let pass = 2; pass < times; pass++) {
                clonePass(startIndex, endIndex);
            }
            if (firstEndingStartIndex > startIndex) {
                const unwrappedNoteIndices = bodyTieDurations
                    .filter(tie => !tie.bodyStaccato)
                    .map(tie => tie.index);
                clonePass(
                    startIndex,
                    firstEndingStartIndex - 1,
                    bodyTieDurations,
                    unwrappedNoteIndices
                );
            }
            const nextKey = noteKeys[endIndex + 1];
            if (nextKey && needsKeyReset) {
                const restore = _createMxmlKeyBlocks(blockId, nextKey, previousEnd[0], nextFlowId);
                blockId += restore.length;
                setNext(previousEnd, restore[0][0]);
                byId.get(nextFlowId)[4][0] = restore[0][0];
                copies.push(...restore);
                previousEnd = restore[0];
            } else {
                setNext(previousEnd, nextFlowId);
                byId.get(nextFlowId)[4][0] = previousEnd[0];
            }
            copies.forEach(block => byId.set(block[0], block));
            noteBlocks.push(...copies);
            flowEnds[endIndex] = previousEnd[0];
            resolvedRepeats.push({ startIndex, endIndex, blocks: copies });
            continue;
        }

        const repeatBlockOffset = repeatBlocks.length;
        const repeatId = blockId;
        const countId = blockId + 1;
        const resetKeyId = needsKeyReset ? blockId + 2 : null;
        const resetTempoId = Number.isFinite(startTempoBpm)
            ? blockId + 2 + (needsKeyReset ? 3 : 0)
            : null;
        blockId += 2 + (needsKeyReset ? 3 : 0) + (resetTempoId === null ? 0 : 6);

        const repeatBlock = [
            repeatId,
            "repeat",
            0,
            0,
            [prevId, countId, resetKeyId ?? resetTempoId ?? startBlock[0], nextFlowId]
        ];
        repeatBlocks.push(repeatBlock, [countId, ["number", { value: times }], 0, 0, [repeatId]]);
        byId.set(repeatId, repeatBlock);

        if (needsKeyReset)
            repeatBlocks.push(
                ..._createMxmlKeyBlocks(
                    resetKeyId,
                    startKey,
                    repeatId,
                    resetTempoId ?? startBlock[0]
                )
            );

        if (resetTempoId !== null) {
            repeatBlocks.push(
                ..._createTempoBlocks(
                    resetTempoId,
                    startTempoBpm,
                    timeSignature,
                    resetKeyId ?? repeatId,
                    startBlock[0]
                )
            );
        }

        if (startIndex === 0) {
            firstBlockId = repeatId;
        } else {
            // Redirect whichever of prevBlock's own connection slots
            // currently points at this range's start note -- not a
            // hardcoded index. prevBlock is a "hidden" spacer (2-element
            // connections, slot 1 is "next") for the common case, but when
            // this range immediately follows another repeat's range,
            // prevBlock is that *repeat* block instead (4-element
            // connections, slot 3 is its flow-next) -- a fixed [4][1] would
            // silently corrupt that repeat's count-argument slot instead.
            const prevSlot = prevBlock[4].indexOf(startBlock[0]);
            prevBlock[4][prevSlot] = repeatId;
        }
        startBlock[4][0] = resetTempoId === null ? (resetKeyId ?? repeatId) : resetTempoId + 5;
        setNext(endBlock, null);
        if (nextFlowId !== null) {
            byId.get(nextFlowId)[4][0] = repeatId;
        }
        flowStarts[startIndex] = repeatId;
        flowEnds[endIndex] = repeatId;
        const blocks = repeatBlocks.slice(repeatBlockOffset);
        blocks.forEach(block => byId.set(block[0], block));
        resolvedRepeats.push({ startIndex, endIndex, blocks });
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
                if (copy.tagName === "note") {
                    // A note with no (or a blank) <voice> was assigned this
                    // stream's voice above; write it down so later readers
                    // resolve it the same way. An existing element is reused,
                    // because readers take the first <voice> they find.
                    const voiceEl = copy.querySelector(":scope > voice");
                    if (voiceEl === null) {
                        const created = copy.ownerDocument.createElementNS(
                            copy.namespaceURI,
                            "voice"
                        );
                        created.textContent = voice;
                        copy.appendChild(created);
                    } else if (!voiceEl.textContent.trim()) {
                        voiceEl.textContent = voice;
                    }
                }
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
 * The slur markers on a note, plus those on the <chord/> notes that sound with
 * it (a slur is often written on only one note of a chord), each reported once.
 * A "continue" marker (a slur passing through a note) carries no information
 * the matching start and stop do not, so it is ignored.
 *
 * @param {Element} noteEl - a MusicXML <note> element that is not itself a chord member
 * @returns {Array<{type: "start"|"stop", number: string}>}
 */
function _slurMarks(noteEl) {
    const marks = [];
    const seen = new Set();
    for (let el = noteEl; el !== null; el = el.nextElementSibling) {
        if (
            el !== noteEl &&
            (el.tagName !== "note" || el.querySelector(":scope > chord") === null)
        ) {
            break;
        }
        for (const slurEl of el.querySelectorAll(":scope > notations > slur")) {
            const type = slurEl.getAttribute("type");
            if (type !== "start" && type !== "stop") continue;
            const raw = slurEl.getAttribute("number")?.trim();
            // "01", "+1" and "1" are the same number-level; anything else is kept as written.
            const number = !raw ? "1" : /^\+?\d+$/.test(raw) ? String(Number(raw)) : raw;
            const key = `${type}:${number}`;
            if (seen.has(key)) continue;
            seen.add(key);
            marks.push({ type, number });
        }
    }
    return marks;
}

/** The Music Blocks block name of a block literal. */
const _blockName = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

/**
 * Whether the flow from the block `fromId` reaches the block `toId` without
 * passing a repeat clamp or running out of chain. Called once per pair of
 * neighbouring notes, so a slur is checked from those results rather than by
 * walking its own notes again for every candidate span.
 */
function _flowReaches(byId, fromId, toId) {
    let current = byId.get(fromId);
    for (let steps = 0; current !== undefined && steps <= byId.size; steps++) {
        if (current[0] === toId) return true;
        if (_blockName(current) === "repeat") return false;
        const nextId = current[4][current[4].length - 1];
        current = nextId === null || nextId === undefined ? undefined : byId.get(nextId);
    }
    return false;
}

/**
 * Wraps each imported slur's notes in a "newslur" FlowClampBlock, rewiring the
 * note chain around them the way _applyRepeats does for a repeat.
 *
 * A slur covers its first through its last note, inclusive: that is what the
 * slur block does in Music Blocks, and what js/mxml.js writes on export (a
 * start on the clamp's first note, a stop on its last). Slurs are applied last,
 * to the chain _applyRepeats produced, and the following are left out rather
 * than imported wrongly:
 *
 * - a slur on a single note (LilyPond export drops those too);
 * - a slur that crosses a repeat boundary, since a clamp cannot straddle one;
 * - a slur inside a repeat with a first and second ending, which is flattened
 *   by cloning its notes, so the copies would not carry the slur;
 * - a slur whose notes are not all in one voice (a part with no <backup> keeps
 *   its voices in one stream);
 * - a slur touching a tied note that crosses a repeat barline or mixes voices.
 *
 * A slur that overlaps an earlier one (a note that ends one slur and starts
 * the next) starts after that earlier slur ends; one nested inside another is
 * covered by the outer slur.
 *
 * @param {Array<{startIndex: number, endIndex: number}>} slurRanges - note
 *     index ranges, as _processPart collected them
 * @param {Array} blocks - every note and repeat block literal (mutated in place)
 * @param {Array<number>} noteIds - each note's own wrapper block id
 * @param {Array<number>} noteEndIds - each note's trailing hidden spacer id
 * @param {Array<{startIndex: number, endIndex: number}>} skipRanges - note
 *     index ranges a slur must not touch
 * @param {Array<number>} voiceSwitches - the index of each note that starts a
 *     run in a different voice than the note before it; a slur may not span one
 * @param {number} blockLimit - the most blocks the part may reach; a slur that
 *     would pass it is left out
 * @param {number} earlierSlurBlocks - slur blocks earlier parts added to blockId;
 *     they are not counted against blockLimit
 * @param {number} blockId - the next free block id
 * @param {number} firstBlockId - the block the part's flow starts at
 * @returns {{blocks: Array, nextBlockId: number, firstBlockId: number}}
 */
function _applySlurs(
    slurRanges,
    blocks,
    noteIds,
    noteEndIds,
    skipRanges,
    voiceSwitches,
    blockLimit,
    earlierSlurBlocks,
    blockId,
    firstBlockId
) {
    if (slurRanges.length === 0) return { blocks: [], nextBlockId: blockId, firstBlockId };

    const byId = new Map(blocks.map(block => [block[0], block]));
    const slurBlocks = [];
    // Prefix counts, so each slur is checked against the skipped ranges and the
    // voice switches in constant time rather than by scanning them all.
    const noteCount = noteIds.length;
    const skipDelta = new Array(noteCount + 1).fill(0);
    for (const { startIndex, endIndex } of skipRanges) {
        if (startIndex > endIndex || startIndex >= noteCount) continue;
        skipDelta[Math.max(startIndex, 0)] += 1;
        skipDelta[Math.min(endIndex, noteCount - 1) + 1] -= 1;
    }
    const skippedBefore = [0];
    const switchBefore = [0];
    const brokenBefore = [0];
    const switchAt = new Set(voiceSwitches);
    let depth = 0;
    for (let i = 0; i < noteCount; i++) {
        depth += skipDelta[i];
        skippedBefore.push(skippedBefore[i] + (depth > 0 ? 1 : 0));
        switchBefore.push(switchBefore[i] + (switchAt.has(i) ? 1 : 0));
        // Whether note i flows straight on to note i + 1 (no repeat clamp, no
        // gap between them): a slur can only wrap notes joined this way.
        const broken = i + 1 < noteCount && !_flowReaches(byId, noteEndIds[i], noteIds[i + 1]);
        brokenBefore.push(brokenBefore[i] + (broken ? 1 : 0));
    }

    const ordered = [...slurRanges].sort(
        (a, b) => a.startIndex - b.startIndex || b.endIndex - a.endIndex
    );
    let lastEnd = -1;

    for (const range of ordered) {
        const { endIndex } = range;
        // Whether a slur can be imported at all is judged on its own range,
        // before any overlap with an earlier slur is trimmed off it.
        if (skippedBefore[endIndex + 1] - skippedBefore[range.startIndex] > 0) continue;
        // A note of another voice inside the span (one that starts a new voice
        // run after the slur's first note) means the span is not one line.
        if (switchBefore[endIndex + 1] - switchBefore[range.startIndex + 1] > 0) continue;
        if (brokenBefore[endIndex] - brokenBefore[range.startIndex] > 0) continue;

        const startIndex = Math.max(range.startIndex, lastEnd + 1);
        if (startIndex >= endIndex) continue;
        // Slur blocks of earlier parts are not charged to this part, the same
        // accounting the repeat-expansion cap uses in _applyRepeats.
        if (blockId - earlierSlurBlocks + _SLUR_BLOCK_COUNT > blockLimit) break;

        const head = byId.get(noteIds[startIndex]);
        const tail = byId.get(noteEndIds[endIndex]);
        if (head === undefined || tail === undefined) continue;

        const slurId = blockId;
        const prevId = head[4][0];
        const nextId = tail[4][1];
        // The same six blocks as the palette's "newslur" macro: the clamp, its
        // "divide 1 16" value, the vspace its notes hang from, and the hidden
        // spacer that carries the flow on.
        const slurBlocks6 = [
            [slurId, "newslur", 0, 0, [prevId, slurId + 1, slurId + 4, slurId + 5]],
            [slurId + 1, "divide", 0, 0, [slurId, slurId + 2, slurId + 3]],
            [slurId + 2, ["number", { value: 1 }], 0, 0, [slurId + 1]],
            [slurId + 3, ["number", { value: _IMPORTED_SLUR_DENOMINATOR }], 0, 0, [slurId + 1]],
            [slurId + 4, "vspace", 0, 0, [slurId, head[0]]],
            [slurId + 5, "hidden", 0, 0, [slurId, nextId]]
        ];

        const prevBlock = byId.get(prevId);
        if (prevBlock !== undefined) {
            const slot = prevBlock[4].indexOf(head[0]);
            if (slot !== -1) prevBlock[4][slot] = slurId;
        }
        const nextBlock = nextId === null ? undefined : byId.get(nextId);
        if (nextBlock !== undefined) {
            const slot = nextBlock[4].indexOf(tail[0]);
            if (slot !== -1) nextBlock[4][slot] = slurId + 5;
        }
        if (firstBlockId === head[0]) firstBlockId = slurId;
        head[4][0] = slurId + 4;
        tail[4][1] = null;

        slurBlocks.push(...slurBlocks6);
        slurBlocks6.forEach(block => byId.set(block[0], block));
        blockId += slurBlocks6.length;
        lastEnd = endIndex;
    }

    return { blocks: slurBlocks, nextBlockId: blockId, firstBlockId };
}

// The voice a part's directions are read for: the one its first note is in.
function _importedVoice(partEl) {
    for (const measureEl of partEl.querySelectorAll(":scope > measure")) {
        for (const child of measureEl.children) {
            if (child.tagName === "backup") break;
            if (child.tagName !== "note") continue;
            if (child.querySelector(":scope > chord, :scope > grace") !== null) continue;

            return _text(child, "voice")?.trim() || "1";
        }
    }
    return "1";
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
 * @param {string} instrumentName - resolved instrument for the part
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
    instrumentMap,
    instrumentName,
    earlierSlurBlocks = 0
) {
    const startingBlockId = blockId;
    const noteBlocks = [];
    const noteStartIds = [];
    const noteIds = [];
    const noteEndIds = [];
    const noteTempoBpms = [];
    const noteKeys = [];
    const repeats = [];
    const repeatStack = [{ startIndex: null, firstEndingStartIndex: null, bodyTieDurations: [] }];
    const openEndings = [];
    let firstEndingBodyTie = null;
    // The last note index any repeat range (explicit or implicit) has
    // already covered, so a second unpaired backward repeat starts right
    // after the first one instead of both claiming to start from 0 --
    // "A :| B :|" is two one-note repeats, not two overlapping ranges both
    // beginning at A.
    let lastRepeatEnd = -1;
    // Open slurs by <slur number>, to the index of the note each began on,
    // and the closed ranges _applySlurs wraps once the note chain is built.
    const openSlurs = new Map();
    const slurRanges = [];
    let divisions = 1;
    let interval = null;
    let prevId = chainPrevId;
    let producedNotes = false;
    let tieDuration = null;
    let tieContent = null;
    let tieLyrics = [];
    let tieStaccato = false;
    let tieAccent = false;
    let tieVoice = null;
    // Notes no slur may touch: a tied group is emitted as one block, so one
    // that crosses a repeat barline or mixes voices does not sit where its
    // slur markers were written.
    const unslurrableTies = [];
    let currentTempoBpm = initialTempoBpm;
    let nextTempoIndex = 0;
    let pendingVolumes = [];
    let currentKey = _keySignature(partEl);
    let pendingKey = null;
    let deferredKey = null;
    const importedVoice = _importedVoice(partEl);

    const emitNote = (duration, content, lyrics = [], staccato = false, accent = false) => {
        let startId = blockId;
        let previousVolumeBlock = null;
        let keyBlock = null;
        if (pendingKey !== null) {
            const keyBlocks = _createMxmlKeyBlocks(blockId, pendingKey, prevId);
            keyBlock = keyBlocks[0];
            noteBlocks.push(...keyBlocks);
            prevId = blockId;
            blockId += keyBlocks.length;
            pendingKey = null;
        }
        pendingVolumes.forEach(volume => {
            const volumeBlocks = _createVolumeBlocks(blockId, volume, prevId, instrumentName);
            noteBlocks.push(...volumeBlocks);
            if (previousVolumeBlock !== null) previousVolumeBlock[4][3] = blockId;
            previousVolumeBlock = volumeBlocks[0];
            prevId = blockId;
            blockId += volumeBlocks.length;
        });
        pendingVolumes = [];

        const blocks = _createNoteBlocks(
            blockId,
            duration,
            content,
            prevId,
            lyrics,
            staccato,
            accent
        );
        if (keyBlock !== null)
            keyBlock[4][3] = previousVolumeBlock === null ? blockId : startId + 3;
        if (previousVolumeBlock !== null) previousVolumeBlock[4][3] = blockId;
        noteBlocks.push(...blocks);
        noteStartIds.push(startId);
        noteIds.push(blockId);
        noteEndIds.push(blocks[blocks.length - 1][0]);
        noteTempoBpms.push(currentTempoBpm);
        noteKeys.push(currentKey);
        producedNotes = true;
        prevId = blocks[blocks.length - 1][0];
        blockId = prevId + 1;
    };

    const applyDeferredKey = () => {
        if (deferredKey !== null) {
            currentKey = deferredKey;
            pendingKey = deferredKey;
            deferredKey = null;
        }
    };

    // Slurs are matched per voice and number. A part with no <backup> keeps
    // every voice in one stream, so voices must not close each other's slurs,
    // and a slur may not cover a note of another voice: voiceSwitches holds the
    // index of each note that starts a run in a different voice.
    const voiceSwitches = [];
    let lastVoice = null;
    const trackVoice = (voice, index) => {
        if (lastVoice !== null && voice !== lastVoice) voiceSwitches.push(index);
        lastVoice = voice;
    };

    // A note can end one slur and begin the next, so stops are handled first.
    // A note that stops and starts the same number with nothing open is a
    // one-note slur: it is dropped, not left open for a later stray stop.
    const recordSlurs = (marks, index, voice) => {
        const spent = new Set();
        const startNumbers = new Set();
        for (const mark of marks) {
            if (mark.type === "start") startNumbers.add(mark.number);
        }
        for (const mark of marks) {
            if (mark.type !== "stop") continue;
            const key = `${voice}|${mark.number}`;
            const startIndex = openSlurs.get(key);
            if (startIndex === undefined) {
                if (startNumbers.has(mark.number)) spent.add(mark.number);
                continue;
            }
            openSlurs.delete(key);
            slurRanges.push({ startIndex, endIndex: index });
        }
        for (const mark of marks) {
            if (mark.type === "start" && !spent.has(mark.number)) {
                openSlurs.set(`${voice}|${mark.number}`, index);
            }
        }
    };

    const flushTie = () => {
        if (tieDuration !== null) {
            emitNote(tieDuration, tieContent, tieLyrics, tieStaccato, tieAccent);
            tieDuration = null;
            tieContent = null;
            tieLyrics = [];
            tieStaccato = false;
            tieAccent = false;
        }
        if (firstEndingBodyTie === null) applyDeferredKey();
    };

    const emitTempo = tempoBpm => {
        noteBlocks.push(..._createTempoBlocks(blockId, tempoBpm, timeSignature, prevId));
        prevId = blockId + 5;
        blockId += 6;
        currentTempoBpm = tempoBpm;
    };

    const emitDueTempoChanges = (measureIndex, offset) => {
        while (
            nextTempoIndex < tempoChanges.length &&
            (tempoChanges[nextTempoIndex].measureIndex < measureIndex ||
                (tempoChanges[nextTempoIndex].measureIndex === measureIndex &&
                    _compareTempoOffsets(tempoChanges[nextTempoIndex].offset, offset) <= 0))
        ) {
            const change = tempoChanges[nextTempoIndex++];
            const { tempoBpm } = change;
            if (change.measureIndex === 0 && change.offset === 0) continue;
            // The tempo last written isn't the one last played when alternate
            // endings change it, so one restored after a jump is always set.
            if (tempoBpm === currentTempoBpm && !change.restored) continue;
            flushTie();
            emitTempo(tempoBpm);
        }
    };

    for (const [measureIndex, measureEl] of partEl.querySelectorAll(":scope > measure").entries()) {
        let offset = 0;
        let offsetError = 0;
        const advanceOffset = beats => {
            const adjusted = beats - offsetError;
            const next = offset + adjusted;
            offsetError = next - offset - adjusted;
            offset = next;
        };
        for (const child of measureEl.children) {
            emitDueTempoChanges(measureIndex, offset);
            if (child.tagName === "backup") break;

            // A part can change instrument (and transposition) mid-piece, even
            // mid-measure: a <transpose> holds from where it is written until
            // the next one replaces it, so notes before it keep the old one.
            if (child.tagName === "attributes") {
                const divisionsText = _text(child, "divisions");
                if (divisionsText !== null) divisions = Number(divisionsText);
                const transposeEl = _staffOneTranspose(child);
                if (transposeEl !== null) interval = _transposeInterval(transposeEl);
                const key = _readKeySignature(child.querySelector(":scope > key"));
                const activeKey = deferredKey ?? currentKey;
                if (key && (key.root !== activeKey.root || key.mode !== activeKey.mode)) {
                    if (tieDuration !== null || firstEndingBodyTie !== null) deferredKey = key;
                    else {
                        currentKey = key;
                        pendingKey = key;
                    }
                }
                continue;
            }

            if (child.tagName === "direction") {
                const directionVoice = _text(child, "voice")?.trim();
                if (directionVoice && directionVoice !== importedVoice) continue;

                const volume = _directionDynamicVolume(child);
                if (volume !== null) {
                    // A tied note is emitted as one block. Keep it open so a
                    // dynamic between its start and stop cannot split it.
                    pendingVolumes.push(volume);
                }
                continue;
            }

            // <forward> moves this voice on by its <duration> with no note
            // written. Skipping it brought every later note in early.
            if (child.tagName === "forward") {
                const durationText = _text(child, "duration");
                const length = durationText?.trim() ? Number(durationText) : NaN;
                if (Number.isFinite(length) && length > 0 && divisions > 0) {
                    flushTie();
                    const forwardVoice = _text(child, "voice")?.trim();
                    if (forwardVoice) trackVoice(forwardVoice, noteIds.length);
                    emitNote([length, divisions * 4], null);
                    advanceOffset(length / divisions);
                }
                continue;
            }

            if (child.tagName === "barline") {
                const repeatEl = child.querySelector(":scope > repeat");
                const endingEl = child.querySelector(":scope > ending");
                const direction = repeatEl?.getAttribute("direction");
                if (direction === "forward") {
                    repeatStack.push({
                        startIndex: noteStartIds.length,
                        firstEndingStartIndex: null,
                        bodyTieDurations: []
                    });
                }
                // The open tie is not emitted yet, so it will be the next note.
                if ((direction === "forward" || direction === "backward") && tieDuration !== null) {
                    unslurrableTies.push(noteIds.length);
                }
                const repeat = repeatStack.at(-1);
                const endingType = endingEl?.getAttribute("type");
                const endingNumber = endingEl?.getAttribute("number")?.trim();
                if (endingType === "start") {
                    openEndings.push({ number: endingNumber, repeat });
                }
                if (endingType === "start" && endingNumber === "1") {
                    // A tie may legitimately continue from the repeat body
                    // into the first ending. Emit its body note now so it is
                    // part of the final-pass clone, then extend that note if
                    // the first ending supplies the matching tie stop.
                    if (tieDuration !== null) {
                        const index = noteStartIds.length;
                        const duration = tieDuration;
                        const content = tieContent;
                        const bodyStaccato = tieStaccato;
                        const staccato =
                            bodyStaccato ||
                            _firstEndingTieStopHasStaccato(
                                partEl,
                                measureEl,
                                child,
                                tieContent,
                                instrumentMap,
                                interval
                            );
                        emitNote(tieDuration, tieContent, tieLyrics, staccato, tieAccent);
                        firstEndingBodyTie = { index, duration, content, repeat, voice: tieVoice };
                        repeat.bodyTieDurations.push({ index, duration, bodyStaccato });
                        tieDuration = null;
                        tieContent = null;
                        tieLyrics = [];
                        tieStaccato = false;
                        tieAccent = false;
                    }
                    repeat.firstEndingStartIndex = noteStartIds.length;
                }
                if (direction === "backward") {
                    if (repeat.firstEndingStartIndex !== null && tieDuration !== null) {
                        flushTie();
                    }
                    const parsedTimes = Number(repeatEl.getAttribute("times"));
                    const times =
                        Number.isSafeInteger(parsedTimes) && parsedTimes > 0 ? parsedTimes : 2;
                    const startIndex = repeat.startIndex ?? lastRepeatEnd + 1;
                    const endIndex = noteStartIds.length - 1;
                    if (endIndex >= startIndex) {
                        repeats.push({
                            startIndex,
                            endIndex,
                            times,
                            firstEndingStartIndex: repeat.firstEndingStartIndex,
                            bodyTieDurations: repeat.bodyTieDurations
                        });
                        lastRepeatEnd = endIndex;
                    }
                    if (repeat.startIndex !== null) repeatStack.pop();
                    else {
                        repeat.firstEndingStartIndex = null;
                        repeat.bodyTieDurations = [];
                    }
                    if (firstEndingBodyTie?.repeat === repeat) {
                        applyDeferredKey();
                        firstEndingBodyTie = null;
                    }
                }
                if (endingType === "stop" || endingType === "discontinue") {
                    const endingIndex = openEndings.findLastIndex(
                        ending => ending.number === endingNumber
                    );
                    if (endingIndex !== -1) {
                        const [{ repeat: owner }] = openEndings.splice(endingIndex, 1);
                        if (
                            endingNumber === "1" &&
                            (direction !== "backward" || owner !== repeat)
                        ) {
                            owner.firstEndingStartIndex = null;
                            owner.bodyTieDurations = [];
                            if (firstEndingBodyTie?.repeat === owner) {
                                applyDeferredKey();
                                firstEndingBodyTie = null;
                            }
                        }
                    }
                }
                continue;
            }

            if (child.tagName !== "note") continue;
            if (child.querySelector(":scope > chord") !== null) continue;
            if (child.querySelector(":scope > grace") !== null) continue;

            const noteVolume = _noteDynamicVolume(child);

            const duration = _noteDuration(child, divisions);
            const lyrics = _lyricTexts(child);
            const hasStaccato =
                child.querySelector(":scope > notations > articulations > staccato") !== null;
            const slurMarks = _slurMarks(child);
            const noteVoice = _text(child, "voice")?.trim() || "1";
            // A cue note shows another part's line during this one's rest
            // and MusicXML says it isn't played, but it still fills the time.
            const content = _noteContent(child, instrumentMap, interval);
            const isAccented = note =>
                note.querySelector(":scope > notations > articulations > accent") !== null;
            // An accent on any note of a chord is for the whole chord. A rest has none.
            let hasAccent = content !== null && isAccented(child);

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
                    if (member !== null && isAccented(next)) hasAccent = true;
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

            if (firstEndingBodyTie !== null) {
                if (hasTieStop && _contentsEqual(content, firstEndingBodyTie.content)) {
                    const voice = child.querySelector(":scope > voice")?.textContent.trim() || "1";
                    if (voice !== firstEndingBodyTie.voice) {
                        unslurrableTies.push(firstEndingBodyTie.index);
                    }
                    const combinedDuration = _addFractions(firstEndingBodyTie.duration, duration);
                    recordSlurs(slurMarks, firstEndingBodyTie.index, noteVoice);
                    _setNoteDuration(
                        noteBlocks,
                        noteIds[firstEndingBodyTie.index],
                        combinedDuration
                    );
                    firstEndingBodyTie = hasTieStart
                        ? { ...firstEndingBodyTie, duration: combinedDuration }
                        : null;
                    if (!hasTieStart) applyDeferredKey();
                    advanceOffset((duration[0] * 4) / duration[1]);
                    continue;
                }
                firstEndingBodyTie = null;
                applyDeferredKey();
            }

            // Only a note that both has a tie stop and shares the open tie's
            // pitch genuinely continues the chain -- anything else (a rest,
            // a different pitch, a note with no tie tag at all) is unrelated
            // content that happened to arrive while a tie was open. Flushing
            // the accumulated tie first, then handling this note as its own
            // independent note/new-tie, keeps that content from being
            // silently folded into the open tie's duration.
            const continuesTie =
                tieDuration !== null && hasTieStop && _contentsEqual(content, tieContent);

            if (tieDuration !== null && !continuesTie) flushTie();

            if (noteVolume !== null) pendingVolumes.push(noteVolume);

            // The note about to be emitted (or, for a tie, the group it joins)
            // will be the next one in the chain.
            trackVoice(noteVoice, noteIds.length);
            recordSlurs(slurMarks, noteIds.length, noteVoice);

            if (continuesTie) {
                if (noteVoice !== tieVoice) unslurrableTies.push(noteIds.length);
                tieLyrics = _mergeLyrics(tieLyrics, lyrics);
                tieStaccato = tieStaccato || hasStaccato;
                const combined = _addFractions(tieDuration, duration);
                if (hasTieStart) {
                    tieDuration = combined;
                } else {
                    emitNote(combined, tieContent, tieLyrics, tieStaccato, tieAccent);
                    tieDuration = null;
                    tieContent = null;
                    applyDeferredKey();
                    tieLyrics = [];
                    tieStaccato = false;
                    tieAccent = false;
                }
            } else if (hasTieStart && !hasTieStop) {
                tieDuration = duration;
                tieContent = content;
                tieVoice = noteVoice;
                tieLyrics = lyrics;
                tieStaccato = hasStaccato;
                // Only the first note of a tie is struck, so an accent on a later one adds none.
                tieAccent = hasAccent;
            } else {
                emitNote(duration, content, lyrics, hasStaccato, hasAccent);
            }

            advanceOffset((duration[0] * 4) / duration[1]);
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
        return {
            noteBlocks: [],
            lastBlockId: startingBlockId,
            producedNotes,
            firstBlockId: null,
            slurBlockCount: 0
        };
    }

    noteBlocks[noteBlocks.length - 1][4][1] = null;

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
        noteTempoBpms,
        noteKeys,
        timeSignature,
        blockId,
        earlierSlurBlocks
    );

    const slurResult = _applySlurs(
        slurRanges,
        [...noteBlocks, ...repeatBlocks],
        noteIds,
        noteEndIds,
        [
            ...repeats.filter(repeat => repeat.firstEndingStartIndex !== null),
            ...unslurrableTies.map(index => ({ startIndex: index, endIndex: index }))
        ],
        voiceSwitches,
        // A part whose endings are expanded by cloning is held to one block
        // budget; a slur is left out rather than push it over the budget.
        repeats.some(repeat => repeat.firstEndingStartIndex !== null)
            ? _MAX_MXML_BLOCKS_AFTER_ENDING_EXPANSION
            : Infinity,
        earlierSlurBlocks,
        nextBlockId,
        firstBlockId
    );

    return {
        noteBlocks: [...noteBlocks, ...repeatBlocks, ...slurResult.blocks],
        lastBlockId: slurResult.nextBlockId,
        producedNotes,
        firstBlockId: slurResult.firstBlockId,
        slurBlockCount: slurResult.blocks.length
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
 * @param {string} instrumentName - resolved instrument for the part
 * @returns {{blocks: Array, nextBlockId: number}}
 */
function _buildPartBlocks(
    partEl,
    startId,
    title,
    voiceLabel,
    tempoBpm,
    tempoChanges,
    instrumentMap,
    instrumentName,
    earlierSlurBlocks = 0
) {
    const timeSignature = _initialTimeSignature(partEl);
    const keySignature = _keySignature(partEl);
    const { preamble, settimbreId, nextBlockId } = _buildPreamble(
        startId,
        title,
        voiceLabel,
        timeSignature,
        keySignature,
        tempoBpm,
        instrumentName,
        _pickupLength(partEl, timeSignature)
    );
    const { noteBlocks, producedNotes, lastBlockId, firstBlockId, slurBlockCount } = _processPart(
        partEl,
        nextBlockId,
        settimbreId,
        timeSignature,
        tempoBpm,
        tempoChanges,
        instrumentMap,
        instrumentName,
        earlierSlurBlocks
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

    return { blocks: [...preamble, ...noteBlocks], nextBlockId: lastBlockId, slurBlockCount };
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

// How far an element of a measure moves the position in it, in quarter notes.
function _positionChange(el, divisions) {
    if (el.tagName === "backup" || el.tagName === "forward") {
        const length = (Number(_text(el, "duration")) || 0) / divisions;
        return el.tagName === "backup" ? -length : length;
    }
    if (el.tagName !== "note") return 0;
    if (el.querySelector(":scope > chord, :scope > grace") !== null) return 0;
    const [numerator, denominator] = _noteDuration(el, divisions);
    return (numerator * 4) / denominator;
}

/**
 * Reads the navigation marks (D.C., D.S., Fine, To Coda and their targets) and
 * alternate endings of every measure. They apply to the whole score but are often
 * written in one part only, so the parts are read together. Only the playback
 * attributes of <sound> count; the printed words are free text in any language.
 * @param {Element[]} partEls
 * @returns {Array<object>} one entry per measure
 */
function _navigationMarks(partEls) {
    const marks = [];

    for (const partEl of partEls) {
        let divisions = 1;
        partEl.querySelectorAll(":scope > measure").forEach((measureEl, index) => {
            marks[index] ??= {
                segnos: [],
                codas: [],
                fine: null,
                toCoda: null,
                jump: null,
                // Counting one for the measure itself keeps empty ones from being free.
                size: 1,
                startsEnding: false,
                stopsEnding: false,
                startsRepeat: false,
                repeatsBack: false,
                skippedRepeatStart: null
            };
            const mark = marks[index];
            let offset = 0;

            for (const child of measureEl.children) {
                offset += _positionChange(child, divisions);
                if (child.tagName === "attributes") {
                    const value = Number(_text(child, "divisions"));
                    if (value > 0) divisions = value;
                } else if (child.tagName === "note") {
                    if (child.querySelector(":scope > chord") === null) mark.size++;
                } else if (child.tagName === "barline") {
                    const ending = child.querySelector(":scope > ending")?.getAttribute("type");
                    if (ending === "start") mark.startsEnding = true;
                    if (ending === "stop" || ending === "discontinue") mark.stopsEnding = true;
                    if (child.querySelector(':scope > repeat[direction="forward"]')) {
                        mark.startsRepeat = true;
                    }
                    if (child.querySelector(':scope > repeat[direction="backward"]')) {
                        mark.repeatsBack = true;
                    }
                } else if (child.tagName === "direction" || child.tagName === "sound") {
                    const soundEl =
                        child.tagName === "sound" ? child : child.querySelector(":scope > sound");
                    if (soundEl === null) continue;

                    // Fine and To Coda follow the last note to play, so one
                    // written ahead of a measure's notes leaves that measure out.
                    const soundOffset =
                        _text(soundEl, "offset") ??
                        child.querySelector(':scope > offset[sound="yes"]')?.textContent;
                    const position = offset + (Number(soundOffset) || 0) / divisions;
                    const includesMeasure = position > 1e-10;
                    const segno = soundEl.getAttribute("segno");
                    const coda = soundEl.getAttribute("coda");
                    const toCoda = soundEl.getAttribute("tocoda");
                    const dalSegno = soundEl.getAttribute("dalsegno");
                    if (segno !== null) mark.segnos.push(segno);
                    if (coda !== null) mark.codas.push(coda);
                    if ((soundEl.getAttribute("fine") ?? "no") !== "no") {
                        mark.fine = { includesMeasure };
                    }
                    if (toCoda !== null) mark.toCoda = { includesMeasure, id: toCoda };
                    if (dalSegno !== null) mark.jump = { segno: dalSegno };
                    else if (soundEl.getAttribute("dacapo") === "yes") mark.jump = { segno: null };
                }
            }
        });
    }

    // An ending is left out after a jump, where repeats aren't taken, when another
    // ending follows it, or when it is a first ending with no second one marked.
    // Its measures are marked with the one its repeat starts at.
    let endingStart = null;
    let afterEnding = false;
    let nextRepeatStart = 0;
    marks.forEach((mark, index) => {
        if (mark.startsRepeat) nextRepeatStart = index;
        const repeatStart = nextRepeatStart;
        if (mark.repeatsBack && !marks[index + 1]?.startsEnding) nextRepeatStart = index + 1;
        if (mark.startsEnding) endingStart = index;
        if (endingStart === null) {
            afterEnding = false;
            return;
        }
        if (!mark.stopsEnding && !mark.repeatsBack) return;
        if (mark.repeatsBack && (marks[index + 1]?.startsEnding || !afterEnding)) {
            for (let i = endingStart; i <= index; i++) marks[i].skippedRepeatStart = repeatStart;
        }
        endingStart = null;
        afterEnding = true;
    });

    return marks;
}

/**
 * Works out the order a score's measures are played in when it has a D.C. or D.S.
 * Each jump, and each To Coda, is followed once, so a malformed score still ends.
 * A jump whose segno is missing is ignored.
 * @param {Element[]} partEls
 * @returns {Array<{index: number, replayed: boolean, skippedRepeatStart: number|null}>|null}
 *     the measures in playing order, or null when they are played as written
 */
function _navigationOrder(partEls) {
    const marks = _navigationMarks(partEls);
    const order = [];
    const played = new Set();
    const followed = new Set();
    const writtenSize = marks.reduce((total, mark) => total + mark.size, 0);
    let addedSize = 0;

    // Some programs give a sign and the jump to it different ids. Fall back to the
    // nearest segno behind, or the next coda ahead that hasn't been played yet.
    const segnoIndex = (id, from) => {
        if (id === null) return 0;
        const before = marks.slice(0, from + 1);
        const exact = before.findLastIndex(mark => mark.segnos.includes(id));
        return exact !== -1 ? exact : before.findLastIndex(mark => mark.segnos.length > 0);
    };
    const codaIndex = (id, from) => {
        const isAhead = (mark, index) => index > from && mark.codas.length > 0;
        const exact = marks.findIndex(
            (mark, index) => isAhead(mark, index) && mark.codas.includes(id) && !played.has(index)
        );
        if (exact !== -1) return exact;
        const replayed = marks.findIndex(
            (mark, index) => isAhead(mark, index) && mark.codas.includes(id)
        );
        if (replayed !== -1) return replayed;
        const unplayed = marks.findIndex(
            (mark, index) => isAhead(mark, index) && !played.has(index)
        );
        return unplayed !== -1 ? unplayed : marks.findIndex(isAhead);
    };
    const followToCoda = (toCoda, from) => {
        if (toCoda === null || followed.has(toCoda)) return -1;
        const target = codaIndex(toCoda.id, from);
        if (target !== -1) followed.add(toCoda);
        return target;
    };

    let returning = false;
    let index = 0;
    while (index < marks.length) {
        const { fine, toCoda, jump, size, skippedRepeatStart } = marks[index];
        const replayed = played.has(index);
        if (replayed && skippedRepeatStart !== null) {
            index++;
            continue;
        }

        if (returning) {
            if (fine !== null && !fine.includesMeasure) break;
            if (toCoda !== null && !toCoda.includesMeasure) {
                const target = followToCoda(toCoda, index);
                if (target !== -1) {
                    index = target;
                    continue;
                }
            }
        }

        order.push({ index, replayed, skippedRepeatStart });
        played.add(index);
        if (replayed) {
            // One jump at most doubles the score. Only a longer chain of them
            // can grow it out of proportion.
            addedSize += size;
            if (
                addedSize > writtenSize &&
                addedSize * _MIN_BLOCKS_PER_NOTE > _MAX_MXML_BLOCKS_AFTER_ENDING_EXPANSION
            ) {
                throw new MxmlEndingExpansionError();
            }
        }

        if (returning) {
            if (fine !== null) break;
            const target = followToCoda(toCoda, index);
            if (target !== -1) {
                index = target;
                continue;
            }
        }
        if (jump !== null && !followed.has(jump)) {
            followed.add(jump);
            const target = segnoIndex(jump.segno, index);
            if (target !== -1) {
                returning = true;
                index = target;
                continue;
            }
        }
        index++;
    }

    return returning ? order : null;
}

/**
 * How long each measure lasts, in quarter notes, in the part where it is longest.
 * @param {Element[]} partEls
 * @returns {number[]}
 */
function _measureLengths(partEls) {
    const lengths = [];

    for (const partEl of partEls) {
        let divisions = 1;
        partEl.querySelectorAll(":scope > measure").forEach((measureEl, index) => {
            let offset = 0;
            lengths[index] ??= 0;
            for (const child of measureEl.children) {
                if (child.tagName === "attributes") {
                    const value = Number(_text(child, "divisions"));
                    if (value > 0) divisions = value;
                }
                offset += _positionChange(child, divisions);
                lengths[index] = Math.max(lengths[index], offset);
            }
        });
    }

    return lengths;
}

const _isJump = (order, position) =>
    position > 0 && order[position].index !== order[position - 1].index + 1;

/**
 * The measures ahead of one, the last played first. An ending that is left out of
 * the last pass of its repeat was played before the measures that pass repeats.
 * @param {Array<object>} order - from _navigationOrder
 * @param {number} index
 * @returns {Array<{index: number, skippedRepeatStart: number|null}>}
 */
function _lastPlayedBefore(order, index) {
    const repeatStarts = new Map(order.map(entry => [entry.index, entry.skippedRepeatStart]));
    const measures = [];
    for (let i = 0; i < index; i++) {
        const skippedRepeatStart = repeatStarts.get(i) ?? null;
        const start =
            skippedRepeatStart === null
                ? -1
                : measures.findIndex(measure => measure.index === skippedRepeatStart);
        measures.splice(start === -1 ? i : start, 0, { index: i, skippedRepeatStart });
    }
    return measures.reverse();
}

// The tempo in force the first time a measure is reached, or null when none is set.
function _tempoBefore(tempoChanges, order, index) {
    for (const measure of _lastPlayedBefore(order, index)) {
        // Each pass of a repeat starts at the tempo written ahead of it, if any, so
        // only without one does the tempo of an earlier ending carry on.
        const aheadOfRepeat = tempoChanges.findLast(
            change => change.measureIndex < (measure.skippedRepeatStart ?? 0)
        );
        const change =
            aheadOfRepeat ??
            tempoChanges.findLast(({ measureIndex }) => measureIndex === measure.index);
        if (change) return change.tempoBpm;
    }
    return null;
}

/**
 * Moves the score's tempo changes to where their measures are played, and after
 * each jump goes back to the tempo in force where it lands.
 * @param {Array<{measureIndex: number, offset: number, tempoBpm: number}>} tempoChanges
 * @param {Array<object>} order - from _navigationOrder
 * @returns {Array<{measureIndex: number, offset: number, tempoBpm: number}>}
 */
function _reorderTempoChanges(tempoChanges, order) {
    if (tempoChanges.length === 0) return tempoChanges;

    return order.flatMap(({ index }, position) => {
        const changes = tempoChanges
            .filter(change => change.measureIndex === index)
            .map(change => ({ ...change, measureIndex: position }));
        if (_isJump(order, position)) {
            changes.unshift({
                measureIndex: position,
                offset: 0,
                tempoBpm: _tempoBefore(tempoChanges, order, index) ?? _DEFAULT_TEMPO_BPM,
                restored: true
            });
        }
        return changes;
    });
}

// The last volume marked in a list of measures given last first, or null.
function _lastVolume(measures, importedVoice) {
    for (const measure of measures) {
        for (const child of [...(measure?.children ?? [])].reverse()) {
            let volume = null;
            if (child.tagName === "direction") {
                const directionVoice = _text(child, "voice")?.trim();
                if (directionVoice && directionVoice !== importedVoice) continue;
                volume = _directionDynamicVolume(child);
            } else if (
                child.tagName === "note" &&
                child.querySelector(":scope > chord, :scope > grace") === null
            ) {
                volume = _noteDynamicVolume(child);
            }
            if (volume !== null) return volume;
        }
    }
    return null;
}

/**
 * Copies a part's measures into playing order. Where the order jumps, the key,
 * transposition, divisions and volume in force at the target are written in again,
 * since the measures now ahead of it can have changed them.
 * @param {Element} partEl - a <part> element, or one voice of it
 * @param {Array<object>} order - from _navigationOrder
 * @param {number[]} measureLengths - from _measureLengths
 * @returns {Element}
 */
function _reorderMeasures(partEl, order, measureLengths) {
    const measures = [...partEl.querySelectorAll(":scope > measure")];
    const importedVoice = _importedVoice(partEl);
    const part = partEl.cloneNode(false);
    const create = (tag, children = []) => {
        const el = partEl.ownerDocument.createElementNS(partEl.namespaceURI, tag);
        el.append(...children);
        return el;
    };
    const attributes = measures.map(measure => [
        ...measure.querySelectorAll(":scope > attributes")
    ]);
    const createDefaults = {
        divisions: () => create("divisions", ["1"]),
        key: () => create("key", [create("fifths", ["0"])]),
        transpose: () =>
            create("transpose", [create("diatonic", ["0"]), create("chromatic", ["0"])])
    };

    const attributesBefore = index => {
        const restored = create("attributes");
        for (const [tag, createDefault] of Object.entries(createDefaults)) {
            const holds = el =>
                tag === "transpose"
                    ? _staffOneTranspose(el) !== null
                    : el.querySelector(`:scope > ${tag}`) !== null;
            if (!attributes.flat().some(holds)) continue;
            const inForce = attributes.slice(0, index).flat().findLast(holds);
            if (inForce) {
                for (const el of inForce.querySelectorAll(`:scope > ${tag}`)) {
                    restored.appendChild(el.cloneNode(true));
                }
            } else {
                restored.appendChild(createDefault());
            }
        }
        return restored;
    };

    const hasDynamics = _lastVolume(measures, importedVoice) !== null;

    // A part can have fewer measures than the others. It rests through the ones it
    // lacks, so that it is still in time with them after a jump.
    const lastDivisions = Number(
        [...partEl.querySelectorAll(":scope > measure > attributes > divisions")].at(-1)
            ?.textContent
    );
    const createRest = index => {
        const duration = measureLengths[index] * (lastDivisions > 0 ? lastDivisions : 1);
        return create("measure", [create("forward", [create("duration", [String(duration)])])]);
    };

    // A repeat can't reach across a jump, over the measures replayed in between, so
    // signs are paired within each run of measures played for the first time.
    let openRepeats = [];
    let runStart = null;
    let runHasRepeat = true;
    const pairRepeats = (measure, position) => {
        const jumped = _isJump(order, position);
        if (jumped || order[position - 1]?.replayed) {
            openRepeats.forEach(el => el.remove());
            openRepeats = [];
            runStart = jumped ? measure : null;
            runHasRepeat = false;
        }
        for (const el of measure.querySelectorAll(":scope > barline > repeat")) {
            if (el.getAttribute("direction") === "forward") openRepeats.push(el);
            else if (openRepeats.length > 0) openRepeats.pop();
            else if (!runHasRepeat) {
                // With no start marked, a repeat in the coda goes back to the coda.
                // One that only follows replayed measures started before the jump.
                if (runStart === null) {
                    el.remove();
                    continue;
                }
                const repeat = create("repeat");
                repeat.setAttribute("direction", "forward");
                runStart.prepend(create("barline", [repeat]));
            }
            runHasRepeat = true;
        }
    };

    order.forEach(({ index, replayed }, position) => {
        const measure = measures[index]?.cloneNode(true) ?? createRest(index);
        part.appendChild(measure);

        // Repeats aren't taken again after a jump.
        if (replayed) {
            measure
                .querySelectorAll(":scope > barline > repeat, :scope > barline > ending")
                .forEach(el => el.remove());
        }
        pairRepeats(measure, position);
        if (!_isJump(order, position)) return;

        const restored = [attributesBefore(index)];
        if (hasDynamics) {
            const before = _lastPlayedBefore(order, index).map(entry => measures[entry.index]);
            const volume = _lastVolume(before, importedVoice) ?? _MXML_DYNAMIC_VOLUMES.mp;
            const marking = Object.keys(_MXML_DYNAMIC_VOLUMES).find(
                name => _MXML_DYNAMIC_VOLUMES[name] === volume
            );
            restored.push(
                create("direction", [
                    create("direction-type", [create("dynamics", [create(marking)])])
                ])
            );
        }
        measure.prepend(...restored);
    });

    return part;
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
        const instrumentMap = _buildInstrumentMap(doc);

        let blockId = 0;
        const allBlocks = [];
        let voiceIndex = 0;
        let slurBlocksSoFar = 0;
        try {
            const order = _navigationOrder(partEls);
            const measureLengths = order === null ? null : _measureLengths(partEls);
            const writtenTempoChanges = _tempoChanges(partEls);
            const tempoChanges =
                order === null
                    ? writtenTempoChanges
                    : _reorderTempoChanges(writtenTempoChanges, order);
            const tempoBpm = _initialTempo(tempoChanges);

            for (const partEl of partEls) {
                for (const writtenPart of _splitPartVoices(partEl)) {
                    const voicePart =
                        order === null
                            ? writtenPart
                            : _reorderMeasures(writtenPart, order, measureLengths);
                    const instrumentName = _pitchedInstrumentName(doc, voicePart);
                    const { blocks, nextBlockId, slurBlockCount } = _buildPartBlocks(
                        voicePart,
                        blockId,
                        title,
                        `Voice ${++voiceIndex}`,
                        tempoBpm,
                        tempoChanges,
                        instrumentMap,
                        instrumentName,
                        slurBlocksSoFar
                    );
                    // One argument per block would pass the engine's argument
                    // limit for a very large part.
                    for (const block of blocks) allBlocks.push(block);
                    blockId = nextBlockId;
                    slurBlocksSoFar += slurBlockCount;
                }
            }
        } catch (error) {
            if (!(error instanceof MxmlEndingExpansionError)) throw error;
            this.errorMsg(
                "Could not import the MusicXML file because its repeat endings expand to too many blocks."
            );
            return null;
        }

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
