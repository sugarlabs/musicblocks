// Copyright (c) 2019-20 Marcus Chong
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global frequencyToPitch,getMidiDrum,MIDI_INSTRUMENTS,saveMxmlOutput:writable */
/* exported saveMxmlOutput */

// Indices into a notationStaging entry that this file cares about beyond the note-value
// (index 1) and dot-count (index 2) it already used. These mirror NOTATIONTUPLETVALUE and
// NOTATIONROUNDDOWN in js/logoconstants.js; they're duplicated here (rather than declared as
// globals) because mxml.js is loaded as a standalone module in tests, without those globals.
const MXML_TUPLETVALUE = 3;
const MXML_ROUNDDOWN = 4;
const MXML_DRUM = 7;
const MXML_VOICE = 8;
const MXML_TIED_DRUM_DURATION = 9;

// Iterative, and only defined for finite numbers: Infinity % b is NaN, which never reaches
// the b === 0 base case, so the recursive form ran until the stack overflowed.
const _gcd = (a, b) => {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) [a, b] = [b, a % b];
    return a;
};
const _lcm = (a, b) => (a * b) / _gcd(a, b);

// Tuplet durations can still land off an integer in extreme cases (e.g. a tuplet fine
// enough to need more resolution than DIVISIONS_PER_WHOLE_NOTE provides), so
// measure-overflow comparisons tolerate this much slop rather than misreading residual
// floating-point noise as the measure actually running out of room.
const DIVISIONS_EPSILON = 1e-6;

// Base resolution (divisions per whole note) when a voice has no tuplets, matching the
// value this file has always used. It's scaled up per voice -- see
// _resolveDivisionsPerWholeNote -- so that a voice containing tuplets gets an exact,
// integer <duration> for them instead of the nearest-integer approximation this
// constant alone could represent.
const DIVISIONS_PER_WHOLE_NOTE = 32;

// Largest grid _resolveDivisionsPerWholeNote will build. A staged duration that came out of
// floating-point arithmetic can carry a huge or fractional "tuplet" factor (Linus-and-Lucy
// stages 5153, 5159 and 6213; Bartok-fib-color 13.333...), and taking the LCM of those gave
// <duration> values up to 1e197 and, once, Infinity. Notes that would push the grid past this
// are written with a rounded duration instead.
const MAX_DIVISIONS_PER_WHOLE_NOTE = 2 ** 20;

// The <type> name MusicXML gives each note-value denominator.
const MXML_NOTE_TYPES = new Map([
    [1, "whole"],
    [2, "half"],
    [4, "quarter"],
    [8, "eighth"],
    [16, "16th"],
    [32, "32nd"],
    [64, "64th"],
    [128, "128th"],
    [256, "256th"]
]);

// The <mode> value MusicXML defines for each mode this exporter can name. Restricted to
// the ones the element actually carries, the same set js/activity/mxml-parser.js reads back;
// a mode outside it (pentatonic, blues, whole tone) is written without a <mode> at all.
const _MXML_MODE_NAMES = new Map([
    ["major", "major"],
    ["ionian", "major"],
    ["lydian", "lydian"],
    ["mixolydian", "mixolydian"],
    ["dorian", "dorian"],
    ["minor", "minor"],
    ["m", "minor"],
    ["aeolian", "minor"],
    ["natural minor", "minor"],
    ["phrygian", "phrygian"],
    ["locrian", "locrian"]
]);

const _keyMode = mode =>
    _MXML_MODE_NAMES.get(
        String(mode ?? "")
            .toLowerCase()
            .trim()
    ) ?? null;

// The <mode> element for a mode MusicXML can name, or nothing for one it cannot.
const _modeElement = mode => {
    const name = _keyMode(mode);
    return name === null ? "" : ` <mode>${name}</mode>`;
};

/**
 * Converts a LilyPond duration, the form notation.js stages pickups and tempo beats in
 * (convertFactor() in js/utils/musicutils.js), to a length in whole notes.
 * @param {string} duration - space-separated note values, each optionally dotted,
 *   e.g. "4", "8.", "2 8 16".
 * @returns {number} whole notes, or NaN if the duration isn't in that form.
 */
const _lilypondDurationToWholeNotes = duration => {
    let wholeNotes = 0;
    for (const token of String(duration).trim().split(/\s+/)) {
        const match = /^(\d+)(\.*)$/.exec(token);
        if (match === null || Number(match[1]) === 0) return NaN;
        wholeNotes += (1 / Number(match[1])) * (2 - 1 / Math.pow(2, match[2].length));
    }
    return wholeNotes;
};

/**
 * Reads a staged tempo beat as the note a metronome mark counts in. A single note value
 * keeps its dots. A tied beat such as "4 16" has no single note, so it is counted in the
 * note its length divides into, as the Lilypond export does: five sixteenths.
 * @param {string} beat - a Lilypond duration, e.g. "4", "8." or "4 16".
 * @returns {{unit: string, dots: number, count: number}|null} the beat unit, its dots and
 *   how many of it make one beat; null if no MusicXML note type fits.
 */
const _metronomeBeat = beat => {
    const tokens = String(beat).trim().split(/\s+/);
    if (tokens.length === 1) {
        const match = /^(\d+)(\.*)$/.exec(tokens[0]);
        const unit = match === null ? undefined : MXML_NOTE_TYPES.get(Number(match[1]));
        return unit === undefined ? null : { unit, dots: match[2].length, count: 1 };
    }
    const wholeNotes = _lilypondDurationToWholeNotes(beat);
    for (const [noteValue, unit] of MXML_NOTE_TYPES) {
        const count = wholeNotes * noteValue;
        if (Math.abs(count - Math.round(count)) < 1e-9) {
            return { unit, dots: 0, count: Math.round(count) };
        }
    }
    return null;
};

// How many arguments notation.js stages after each marker that takes any.
const MXML_MARKER_ARGUMENTS = new Map([
    ["key", 2],
    ["meter", 2],
    ["tempo", 2],
    ["pickup", 1],
    ["markup", 1],
    ["markdown", 1]
]);

/**
 * Lists the markers staged from `start` up to the next note. Each marker's arguments are
 * skipped, so an argument (such as print text reading "tie") is never taken for a marker.
 * @param {Array} notes - logo.notation.notationStaging[voice]
 * @param {number} start - index of the first entry after a note, or 0
 * @returns {string[]}
 */
const _markersUntilNextNote = (notes, start) => {
    const markers = [];
    let k = start;
    while (k < notes.length && !Array.isArray(notes[k])) {
        markers.push(notes[k]);
        k += 1 + (MXML_MARKER_ARGUMENTS.get(notes[k]) || 0);
    }
    return markers;
};

const _MXML_DOT_COUNTS = [0, 1, 2];

const _largestMxmlNoteShape = (targetDur, divisionsPerWholeNote) => {
    let best = null;
    for (const noteValue of MXML_NOTE_TYPES.keys()) {
        for (const dots of _MXML_DOT_COUNTS) {
            const shapeDur = (divisionsPerWholeNote / noteValue) * (2 - 1 / Math.pow(2, dots));
            if (
                Number.isInteger(shapeDur) &&
                shapeDur > 0 &&
                shapeDur <= targetDur + DIVISIONS_EPSILON &&
                (best === null || shapeDur > best.dur)
            ) {
                best = { noteValue, dots, dur: shapeDur };
            }
        }
    }
    return best;
};

const _buildPercussionTieSegments = (
    obj,
    timing,
    initialSpace,
    nextMeasureCap,
    divisionsPerWholeNote,
    flags
) => {
    const canSplit =
        flags.isPercussion &&
        Array.isArray(obj[MXML_TIED_DRUM_DURATION]) &&
        !flags.repeatPending &&
        timing.timeModification === null &&
        initialSpace > DIVISIONS_EPSILON &&
        initialSpace < timing.preciseDur - DIVISIONS_EPSILON;
    if (!canSplit) {
        return [
            {
                noteObj: obj,
                ...timing,
                tieStop: flags.tieStop,
                tieStart: flags.tieStart,
                slurStart: flags.slurStart,
                slurStop: flags.slurStop,
                attachedWords: flags.attachedWords
            }
        ];
    }

    const segments = [];
    let remaining = timing.dur;
    let space = Math.floor(initialSpace + DIVISIONS_EPSILON);
    const fullMeasure = Math.max(1, Math.floor(nextMeasureCap + DIVISIONS_EPSILON));

    while (remaining > 0) {
        const target = space > 0 ? Math.min(remaining, space) : Math.min(remaining, fullMeasure);
        const shape = _largestMxmlNoteShape(target, divisionsPerWholeNote);
        if (!shape || shape.dur <= 0) {
            return [
                {
                    noteObj: obj,
                    ...timing,
                    tieStop: flags.tieStop,
                    tieStart: flags.tieStart,
                    slurStart: flags.slurStart,
                    slurStop: flags.slurStop,
                    attachedWords: flags.attachedWords
                }
            ];
        }

        const isFirst = segments.length === 0;
        const nextRemaining = remaining - shape.dur;
        const isLast = nextRemaining === 0;
        const segObj = obj.slice();
        segObj[1] = shape.noteValue;
        segObj[2] = shape.dots;
        segments.push({
            noteObj: segObj,
            preciseDur: shape.dur,
            dur: shape.dur,
            timeModification: null,
            tieStop: isFirst ? flags.tieStop : true,
            tieStart: isLast ? flags.tieStart : true,
            slurStart: isFirst ? flags.slurStart : false,
            slurStop: isLast ? flags.slurStop : false,
            attachedWords: isFirst ? flags.attachedWords : []
        });

        remaining = nextRemaining;
        space = space - shape.dur;
        if (space <= 0) {
            space = fullMeasure;
        }
    }

    return segments;
};

const MXML_CLEFS = {
    treble: "<clef> <sign>G</sign> <line>2</line> </clef>",
    bass: "<clef> <sign>F</sign> <line>4</line> </clef>",
    bass_8: "<clef> <sign>F</sign> <line>4</line> <clef-octave-change>-1</clef-octave-change> </clef>"
};

/**
 * Picks the clef for a voice from the average octave of its pitches, the way lilypond.js does.
 * @param {Array} notes - logo.notation.notationStaging[voice]
 * @returns {string} the <clef> element
 */
const _clefFor = notes => {
    const octaves = notes
        .filter(Array.isArray)
        .flatMap(entry => entry[0])
        .filter(pitch => pitch !== "R")
        .map(pitch => {
            if (typeof pitch === "number") return frequencyToPitch(pitch)[1];
            const match = String(pitch).match(/-?\d+/);
            return match ? Number(match[0]) : 4;
        });
    if (octaves.length === 0) return MXML_CLEFS.treble;
    const average = Math.round(octaves.reduce((sum, octave) => sum + octave, 0) / octaves.length);
    if (average <= 2) return MXML_CLEFS.bass_8;
    return average === 3 ? MXML_CLEFS.bass : MXML_CLEFS.treble;
};

const MXML_VOICE_MARKERS = ["voice one", "voice two", "voice three", "voice four"];

/**
 * The number of staged entries a note or marker takes, its arguments included.
 * @param {Array|string} entry
 * @returns {number}
 */
const _entryLength = entry =>
    Array.isArray(entry) ? 1 : 1 + (MXML_MARKER_ARGUMENTS.get(entry) || 0);

// MusicXML 3.1 numbers overlapping slurs from 1 to 6.
const MXML_MAX_SLURS = 6;

/**
 * Whether each staged note is accented or played as a harmonic, and the slurs it starts and
 * ends. The staging is in the order the blocks ran, so the blocks around a note are read here,
 * before nested notes are taken apart into voices and their markers are moved. A slur starts
 * on the first note staged after "begin slur" and ends on the last one before "end slur", the
 * way lilypond.js writes it; a Slur block around nested notes stages "begin slur" ahead of
 * their voice marker. A slur with no notes is left out.
 *
 * Each slur is listed by its MusicXML number, which tells a slur from the ones it is inside:
 * 1 for a slur that is in no other, 2 for one inside that, and so on. The numbers stop at 6, so
 * a slur inside six others is left out.
 * @param {Array} notes - logo.notation.notationStaging[voice]
 * @returns {Map<Array, {accent: boolean, harmonic: boolean, slurStarts: number[],
 *   slurStops: number[]}>} keyed by staged note
 */
const _noteScopes = notes => {
    const scopes = new Map();
    // Whether each open slur has had a note yet, the outermost slur first.
    const openSlurs = [];
    let accents = 0,
        harmonics = 0,
        previous = null;
    for (let i = 0; i < notes.length; i += _entryLength(notes[i])) {
        const entry = notes[i];
        if (entry === "begin articulation") accents++;
        if (entry === "end articulation") accents = Math.max(0, accents - 1);
        if (entry === "begin harmonics") harmonics++;
        if (entry === "end harmonics") harmonics = Math.max(0, harmonics - 1);
        if (entry === "begin slur") openSlurs.push(false);
        if (entry === "end slur" && openSlurs.pop() && openSlurs.length < MXML_MAX_SLURS) {
            previous.slurStops.push(openSlurs.length + 1);
        }
        if (Array.isArray(entry)) {
            previous = {
                accent: accents > 0,
                harmonic: harmonics > 0,
                slurStarts: openSlurs
                    .slice(0, MXML_MAX_SLURS)
                    .flatMap((hasNote, k) => (hasNote ? [] : [k + 1])),
                slurStops: []
            };
            openSlurs.fill(true);
            scopes.set(entry, previous);
        }
    }
    return scopes;
};

// Markers that belong to the notes of one voice and move with them. Every other marker in a
// passage of nested notes (key, meter, tempo, dynamics...) stays in the main line of notes.
const MXML_VOICE_NOTE_MARKERS = ["tie", "begin slur", "end slur", "markup", "markdown"];

/**
 * Separates the voices of nested notes. notation.js stages each note played inside another
 * note after a "voice one" to "voice four" marker, and ends the passage with "one voice". Every
 * marker starts a voice at the beginning of the passage, the way lilypond.js writes each one as
 * a new simultaneous voice. The outer note is staged last and the music goes on from its end,
 * so it stays in the main line; the voices before it are returned to be written alongside it.
 * @param {Array} notes - logo.notation.notationStaging[voice]
 * @returns {{flow: Array, hasVoices: boolean}} the main line, where each passage's other
 *   voices are an object `{voices: Array[]}` just before the outer note.
 */
const _splitVoices = notes => {
    const flow = [];
    let hasVoices = false;
    let i = 0;
    while (i < notes.length) {
        if (!MXML_VOICE_MARKERS.includes(notes[i])) {
            const length = _entryLength(notes[i]);
            flow.push(...notes.slice(i, i + length));
            i += length;
            continue;
        }

        const voices = [];
        const shared = [];
        while (i < notes.length && notes[i] !== "one voice") {
            const entry = notes[i];
            if (MXML_VOICE_MARKERS.includes(entry)) {
                voices.push([]);
                i++;
                continue;
            }
            const length = _entryLength(entry);
            const target =
                Array.isArray(entry) || MXML_VOICE_NOTE_MARKERS.includes(entry)
                    ? voices[voices.length - 1]
                    : shared;
            target.push(...notes.slice(i, i + length));
            i += length;
        }
        i++;

        flow.push(...shared);
        const voicesWithNotes = voices.filter(voice => voice.some(Array.isArray));
        if (voicesWithNotes.length > 1) {
            flow.push({ voices: voicesWithNotes.slice(0, -1) });
            hasVoices = true;
        }
        if (voicesWithNotes.length > 0) flow.push(...voicesWithNotes[voicesWithNotes.length - 1]);
    }
    return { flow, hasVoices };
};

/**
 * Escapes free text for a <words> element. Characters that XML 1.0 doesn't allow, such as
 * control characters, are left out, since one of them makes the whole file unreadable.
 * @param {string|number} text
 * @returns {string}
 */
const _escapeWords = text =>
    String(text)
        .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

/**
 * Reduces a tuplet note's staging fields to a MusicXML actual-notes/normal-notes pair.
 * @param {[number, number]} tupletRatio - obj[MXML_TUPLETVALUE]: an
 *   [oddFactor, powerOfTwoFactor] factoring of the note's true note-value denominator.
 * @param {number} roundDown - obj[MXML_ROUNDDOWN]: the nearest power-of-two note value.
 * @returns {{actualNotes: number, normalNotes: number}}
 */
const _tupletNotesRatio = (tupletRatio, roundDown) => {
    const noteValue = tupletRatio[0] * tupletRatio[1];
    // Only a whole-number factoring is a tuplet MusicXML can write; anything else is
    // floating-point residue from the duration and is written as a plain, rounded note.
    if (
        !Number.isInteger(noteValue) ||
        noteValue <= 0 ||
        !Number.isInteger(roundDown) ||
        roundDown <= 0
    ) {
        return null;
    }
    const divisor = _gcd(noteValue, roundDown);
    return { actualNotes: noteValue / divisor, normalNotes: roundDown / divisor };
};

/**
 * Scans a voice's staged notes for tuplets and returns the smallest whole-number
 * multiple of DIVISIONS_PER_WHOLE_NOTE that every tuplet's actual-notes count divides
 * evenly -- so every tuplet note in the voice gets an exact <duration> instead of a
 * rounded approximation. Returns DIVISIONS_PER_WHOLE_NOTE unchanged when there are no
 * tuplets, so voices without tuplets are completely unaffected by this fix.
 * @param {Array} notes - logo.notation.notationStaging[voice]
 * @returns {number}
 */
const _resolveDivisionsPerWholeNote = notes => {
    let scaleFactor = 1;
    let perWholeNote = DIVISIONS_PER_WHOLE_NOTE;
    for (const entry of notes) {
        if (!Array.isArray(entry)) continue;

        if (Array.isArray(entry[MXML_TUPLETVALUE])) {
            const ratio = _tupletNotesRatio(entry[MXML_TUPLETVALUE], entry[MXML_ROUNDDOWN]);
            if (ratio !== null) {
                const next = _lcm(scaleFactor, ratio.actualNotes);
                if (perWholeNote * next <= MAX_DIVISIONS_PER_WHOLE_NOTE) scaleFactor = next;
            }
            continue;
        }

        // A note of 1/v carrying d dots is (D / v) * (2 - 2^-d) divisions, so the
        // grid has to be a multiple of v * 2^d for that to land on a whole number.
        // At the base of 32 a sixty-fourth note comes out as 0.5.
        const noteValue = Number(entry[1]);
        const dots = Number(entry[2]);
        if (Number.isInteger(noteValue) && noteValue > 0 && Number.isInteger(dots) && dots >= 0) {
            const next = _lcm(perWholeNote, noteValue * 2 ** dots);
            if (next * scaleFactor <= MAX_DIVISIONS_PER_WHOLE_NOTE) perWholeNote = next;
        }
    }
    return perWholeNote * scaleFactor;
};

/**
 * The length of a staged note on the grid of a voice.
 * @param {Array} obj - a staged note
 * @param {number} divisionsPerWholeNote - the voice's grid (see _resolveDivisionsPerWholeNote)
 * @returns {{preciseDur: number, dur: number, timeModification: ?Object}} the length the
 *   measure counts, the <duration> written, and the tuplet's <time-modification>, if any.
 */
const _noteLength = (obj, divisionsPerWholeNote) => {
    // obj[2] is the dot count; 2 - 1/2^dotCount is the same multiplier
    // durationToNoteValue() (musicutils.js) uses to derive it, so this stays
    // consistent with how the dot count was assigned in the first place.
    //
    // A tuplet note (e.g. from Simple/Advanced Tuplet) doesn't have a
    // power-of-two note value, so durationToNoteValue() can't express it as
    // obj[1]/obj[2] and instead returns the sentinel obj[1] = 1, obj[2] = 0,
    // carrying the note's real shape in obj[MXML_TUPLETVALUE] (an
    // [oddFactor, powerOfTwoFactor] factoring of its note-value denominator)
    // and obj[MXML_ROUNDDOWN] (the nearest power-of-two note value). Treating
    // the sentinel as a real note value previously collapsed every tuplet
    // note's duration to a full measure (32 divisions) and threw off measure
    // boundaries for the rest of the voice -- see issue #8559.
    const tupletRatio = obj[MXML_TUPLETVALUE];
    let preciseDur, dur, timeModification;

    const ratio = Array.isArray(tupletRatio)
        ? _tupletNotesRatio(tupletRatio, obj[MXML_ROUNDDOWN])
        : null;
    if (ratio === null && Array.isArray(tupletRatio)) {
        // Not a writable tuplet (see _tupletNotesRatio): give the note its
        // true length on the grid, rounded, without a <time-modification>.
        // A factor that isn't a positive finite number (NaN, 0) falls back to
        // the staged power-of-two note value, so no NaN reaches <duration>.
        const staged = tupletRatio[0] * tupletRatio[1];
        const roundDown = obj[MXML_ROUNDDOWN];
        const noteValue =
            Number.isFinite(staged) && staged > 0
                ? staged
                : Number.isFinite(roundDown) && roundDown > 0
                  ? roundDown
                  : 4;
        dur = Math.max(1, Math.round(divisionsPerWholeNote / noteValue));
        // Measures are filled by what is written, so count the rounded length.
        preciseDur = dur;
        timeModification = null;
    } else if (ratio !== null) {
        const { actualNotes, normalNotes } = ratio;
        // divisionsPerWholeNote was scaled (see _resolveDivisionsPerWholeNote)
        // to be an exact multiple of every tuplet's actualNotes count in this
        // voice, so this is already a whole number, not an approximation.
        preciseDur = (divisionsPerWholeNote / obj[MXML_ROUNDDOWN]) * (normalNotes / actualNotes);
        // Rounding only guards extreme cases (e.g. a tuplet fine enough that
        // divisionsPerWholeNote can't represent it exactly, or one left out of
        // the grid by MAX_DIVISIONS_PER_WHOLE_NOTE); it's a no-op otherwise.
        // When it does round, measures are filled by the written length.
        dur = Math.max(1, Math.round(preciseDur));
        preciseDur = dur;
        timeModification = { actualNotes, normalNotes };
    } else {
        preciseDur = (divisionsPerWholeNote / obj[1]) * (2 - 1 / Math.pow(2, obj[2]));
        // Whole unless the grid hit MAX_DIVISIONS_PER_WHOLE_NOTE; then the
        // rounded length is what is written, and what the measure counts.
        if (!Number.isInteger(preciseDur)) {
            preciseDur = Math.max(1, Math.round(preciseDur));
        }
        dur = preciseDur;
        timeModification = null;
    }
    return { preciseDur, dur, timeModification };
};

/**
 * The note values that make up a length, for the part of a note on one side of a barline,
 * which is written as tied notes. Longest first, and a value half the one before it becomes
 * a dot on that one, so three quarters of a whole note is a dotted half. The parts of a tuplet
 * keep its ratio, each taking normal/actual of its note value, and carry no dots, since a
 * tuplet note is written without them.
 * @param {number} length - in divisions
 * @param {number} divisionsPerWholeNote - the voice's grid
 * @param {?{actualNotes: number, normalNotes: number}} timeModification - the tuplet, if any
 * @returns {?Array<[number, number, number]>} [note value, dots, divisions] for each note, or
 *   null when no notes MusicXML has a type for add up to the length exactly.
 */
/**
 * The tuplet ratio that makes a note of the given size last exactly length divisions.
 * @param {number} length - the divisions the note must last
 * @param {number} size - the divisions the note lasts without a ratio
 * @returns {?{actualNotes: number, normalNotes: number}} null when either is not a whole
 *   number of divisions, or no ratio is needed
 */
const _exactRatio = (length, size) => {
    const divisions = Math.round(length);
    if (
        !Number.isInteger(size) ||
        Math.abs(length - divisions) > DIVISIONS_EPSILON ||
        divisions <= 0 ||
        divisions === size
    ) {
        return null;
    }
    const divisor = _gcd(size, divisions);
    return { actualNotes: size / divisor, normalNotes: divisions / divisor };
};

const _tiedNoteValues = (length, divisionsPerWholeNote, timeModification = null) => {
    const scale = timeModification
        ? timeModification.normalNotes / timeModification.actualNotes
        : 1;
    const values = [];
    // The shortest value the last note covers, counting its dots.
    let lastValue = null;
    let left = length;
    for (const noteValue of MXML_NOTE_TYPES.keys()) {
        const size = (divisionsPerWholeNote / noteValue) * scale;
        if (!Number.isInteger(size)) break;
        // Only whole notes can repeat; anything shorter fits at most once in what's left.
        while (left > size - DIVISIONS_EPSILON) {
            const last = values[values.length - 1];
            if (!timeModification && last && lastValue * 2 === noteValue) {
                last[1]++;
                last[2] += size;
            } else {
                values.push([noteValue, 0, size]);
            }
            lastValue = noteValue;
            left -= size;
        }
    }
    return values.length > 0 && Math.abs(left) < DIVISIONS_EPSILON ? values : null;
};

// A chord holding a natural and a sharp or flat of the same letter stages the
// natural after the octave ("F4♮"), so the note is written with its natural sign.
const _musicXmlPitch = note => {
    const match = /^([A-G])([#bx*♯♭♮𝄪𝄫]*)(-?\d+)?(♮?)$/u.exec(note);
    if (!match) return null;

    let alter = 0;
    for (const accidental of match[2]) {
        if (accidental === "#" || accidental === "♯") alter++;
        else if (accidental === "b" || accidental === "♭") alter--;
        else if (accidental === "x" || accidental === "*" || accidental === "𝄪") alter += 2;
        else if (accidental === "𝄫") alter -= 2;
        else if (accidental === "♮") alter = 0;
    }

    return { step: match[1], alter, octave: match[3] ?? "4", courtesy: match[4] !== "" };
};

// Sharps in the signature of each major key, going round the circle of fifths.
const _MAJOR_FIFTHS = new Map([
    ["C", 0],
    ["G", 1],
    ["D", 2],
    ["A", 3],
    ["E", 4],
    ["B", 5],
    ["F#", 6],
    ["C#", 7],
    ["F", -1],
    ["Bb", -2],
    ["Eb", -3],
    ["Ab", -4],
    ["Db", -5],
    ["Gb", -6],
    ["Cb", -7],
    // No one writes a major key on these, but the modes below them are ordinary:
    // G# minor carries five sharps, A# minor seven, Fb lydian seven flats. The
    // range check at the end throws out the majors again.
    ["G#", 8],
    ["D#", 9],
    ["A#", 10],
    ["E#", 11],
    ["B#", 12],
    ["Fb", -8]
]);

// How far each mode sits from the major key on the same tonic.
// Modes with no standard key signature (e.g. whole tone, chromatic) are
// omitted so _keyFifths returns null and the caller leaves the score where it was.
const _MODE_FIFTHS = new Map([
    // Diatonic modes
    ["major", 0],
    ["ionian", 0],
    ["lydian", 1],
    ["mixolydian", -1],
    ["dorian", -2],
    ["minor", -3],
    ["m", -3],
    ["aeolian", -3],
    ["natural minor", -3],
    ["phrygian", -4],
    ["locrian", -5],

    // Minor variants that share the natural-minor key signature
    ["harmonic minor", -3],
    ["melodic minor", -3],
    ["jazz minor", -3],

    // Pentatonics: nearest diatonic relative
    ["major pentatonic", 0],
    ["minor pentatonic", -3],
    ["minyo", -3], // Japanese minyo — alias of minor pentatonic
    ["chinese", 0], // Major pentatonic variant
    ["egyptian", -2], // Second mode of the major pentatonic: C D F G B♭ is in B♭ major
    ["hirajoshi", -5], // C D♭ F G♭ B♭ (MUSICALMODES) is in D♭ major
    ["in", -4], // Japanese in scale: C D♭ F G A♭ is in A♭ major (C phrygian)

    // Blues
    ["major blues", 0],
    ["minor blues", -3]
]);

// Modes whose signature is only the nearest diatonic key. Past seven flats or
// sharps they keep the nearest writable signature instead of none: dropping it
// would leave the previous key in force and write more accidentals.
const _NEAREST_KEY_MODES = new Set([
    "major pentatonic",
    "minor pentatonic",
    "minyo",
    "chinese",
    "egyptian",
    "hirajoshi",
    "in",
    "major blues",
    "minor blues"
]);

/**
 * The number for a MusicXML <fifths> element: how many sharps, or how many flats
 * as a negative, the key signature carries.
 * @param {string} key - the tonic, e.g. "G" or "B♭".
 * @param {string} mode - e.g. "major", "dorian".
 * @returns {number|null} null when the mode has no signature of its own, so the
 *   caller can leave the score where it was.
 */
const _keyFifths = (key, mode) => {
    const tonic = String(key ?? "")
        .trim()
        .replace(/♯/g, "#")
        .replace(/♭/g, "b");
    const step = tonic.charAt(0).toUpperCase() + tonic.slice(1).toLowerCase();

    const modeName = String(mode ?? "")
        .trim()
        .toLowerCase();
    const major = _MAJOR_FIFTHS.get(step);
    const offset = _MODE_FIFTHS.get(modeName);
    if (major === undefined || offset === undefined) return null;

    const fifths = major + offset;
    if (_NEAREST_KEY_MODES.has(modeName)) {
        return Math.max(-7, Math.min(7, fifths));
    }
    // Beyond seven the signature needs double accidentals, which MusicXML does
    // not write in a <key> element.
    return fifths < -7 || fifths > 7 ? null : fifths;
};

class MusicXMLExporter {
    constructor(logo) {
        this.logo = logo;
        this.ignore = ["voice one", "voice two", "voice three", "voice four", "one voice"];
        this.res = "";
        this.indent = 0;
    }

    add(str) {
        this.res += "    ".repeat(this.indent) + str + "\n";
    }

    addDirection(type) {
        this.add('<direction placement="above">');
        this.indent++;
        this.add("<direction-type>");
        this.indent++;
        this.add(`<wedge type="${type}"/>`);
        this.indent--;
        this.add("</direction-type>");
        this.indent--;
        this.add("</direction>");
    }

    addRepeatBarline(location, style, direction) {
        this.add(`<barline location="${location}">`);
        this.indent++;
        this.add(`<bar-style>${style}</bar-style>`);
        this.add(`<repeat direction="${direction}"/>`);
        this.indent--;
        this.add("</barline>");
    }

    addWords(text, placement) {
        this.add(`<direction placement="${placement}">`);
        this.indent++;
        this.add("<direction-type>");
        this.indent++;
        this.add(`<words>${_escapeWords(text)}</words>`);
        this.indent--;
        this.add("</direction-type>");
        this.indent--;
        this.add("</direction>");
    }

    /**
     * Writes a tempo as a metronome mark, which readers print, with the <sound> that plays
     * it inside the same direction. A beat no mark can show gets the <sound> alone.
     * @param {string} beat - the staged beat, a Lilypond duration such as "4." or "4 16".
     * @param {number} bpm - beats per minute.
     * @param {number} quarterBpm - the same tempo in quarter notes per minute.
     * @returns {void}
     */
    addTempo(beat, bpm, quarterBpm) {
        const mark = _metronomeBeat(beat);
        const perMinute = mark === null ? NaN : Math.round(bpm * mark.count * 1000) / 1000;
        if (!(perMinute > 0)) {
            this.add(`<sound tempo="${quarterBpm}"/>`);
            return;
        }
        this.add('<direction placement="above">');
        this.indent++;
        this.add("<direction-type>");
        this.indent++;
        this.add("<metronome>");
        this.indent++;
        this.add(`<beat-unit>${mark.unit}</beat-unit>`);
        for (let d = 0; d < mark.dots; d++) this.add("<beat-unit-dot/>");
        this.add(`<per-minute>${perMinute}</per-minute>`);
        this.indent--;
        this.add("</metronome>");
        this.indent--;
        this.add("</direction-type>");
        this.add(`<sound tempo="${quarterBpm}"/>`);
        this.indent--;
        this.add("</direction>");
    }

    addWedgeStop() {
        this.add("<direction>");
        this.indent++;
        this.add("<direction-type>");
        this.indent++;
        this.add('<wedge type="stop"/>');
        this.indent--;
        this.add("</direction-type>");
        this.indent--;
        this.add("</direction>");
    }

    /**
     * Writes a key signature on its own, for a change that arrives when the
     * measure attributes are not being written anyway.
     * @param {number} fifths - sharps, or flats as a negative.
     * @param {string} mode - the mode the key is in, written when MusicXML can name it.
     * @returns {void}
     */
    addKeyAttributes(fifths, mode) {
        this.add(
            `<attributes> <key> <fifths>${fifths}</fifths>${_modeElement(mode)} </key> </attributes>`
        );
    }

    addMeasureAttributes(
        measure,
        div,
        beats,
        beatType,
        implicit = false,
        isPercussion = false,
        fifths = 0,
        mode = null,
        clef = MXML_CLEFS.treble
    ) {
        this.add(
            isPercussion
                ? `<measure number="${measure}"${implicit ? ' implicit="yes"' : ""}> <attributes> <divisions>${div}</divisions> <time> <beats>${beats}</beats> <beat-type>${beatType}</beat-type> </time> <clef> <sign>percussion</sign> </clef> </attributes>`
                : `<measure number="${measure}"${implicit ? ' implicit="yes"' : ""}> <attributes> <divisions>${div}</divisions> <key> <fifths>${fifths}</fifths>${_modeElement(mode)} </key> <time> <beats>${beats}</beats> <beat-type>${beatType}</beat-type> </time> ${clef} </attributes>`
        );
    }

    /**
     * Writes one <note>, or one pitch of a chord.
     * @param {Object} part - the part being written
     * @param {string|number} p - the pitch, "R" for a rest, or the drum in a percussion part
     * @param {Array} obj - the staged note
     * @param {number} dur - its <duration>
     * @param {?Object} timeModification - its tuplet ratio, if any
     * @param {Object} marks - tieStart, tieStop, slurStarts, slurStops, accent, harmonic,
     *   and the voice number when the part has more than one voice
     * @param {boolean} isChordNote - true for the second and later pitches of a chord
     * @returns {void}
     */
    addNote(part, p, obj, dur, timeModification, marks, isChordNote) {
        let pitch;
        if (typeof p === "number") {
            const [note, octave, cents] = frequencyToPitch(p);
            pitch = _musicXmlPitch(note + octave);
            pitch.alter = Math.round((pitch.alter + cents / 100) * 1000) / 1000;
        } else {
            pitch = _musicXmlPitch(p) ?? {
                step: p[0],
                alter: p[1] === "♭" ? -1 : p[1] === "♯" ? 1 : 0,
                octave: p[p.length - 1]
            };
        }

        this.add("<note>");
        this.indent++;
        if (isChordNote) this.add("<chord/>");

        const isRest = part.isPercussion ? !obj[MXML_DRUM] : p[0] === "R";
        if (isRest) {
            this.add("<rest/>");
        } else if (part.isPercussion) {
            // A notehead needs a line to sit on. Readers do not
            // agree on where an empty unpitched belongs, and
            // Lilypond's importer stops on one. Which drum it is
            // is carried by the instrument element below.
            this.add("<unpitched>");
            this.indent++;
            this.add("<display-step>C</display-step>");
            this.add("<display-octave>5</display-octave>");
            this.indent--;
            this.add("</unpitched>");
        } else {
            this.add("<pitch>");
            this.indent++;
            this.add(`<step>${pitch.step}</step>`);
            if (pitch.alter !== 0) this.add(`<alter>${pitch.alter}</alter>`);
            this.add(`<octave>${pitch.octave}</octave>`);
            this.indent--;
            this.add("</pitch>");
        }

        this.add(`<duration>${dur}</duration>`);
        // The middle of three tied notes both stops one tie and starts the next.
        if (marks.tieStop) this.add('<tie type="stop"/>');
        if (marks.tieStart) this.add('<tie type="start"/>');
        if (part.isPercussion && obj[MXML_DRUM]) {
            this.add(`<instrument id="${part.instruments.get(p)}"/>`);
        } else if (!part.isPercussion && !isRest) {
            const instrumentId = part.instruments.get(obj[MXML_VOICE]);

            if (instrumentId) {
                this.add(`<instrument id="${instrumentId}"/>`);
            }
        }
        if (marks.voice !== undefined) this.add(`<voice>${marks.voice}</voice>`);
        // A tuplet note's duration is scaled by its ratio, so the written
        // note only survives in <type>; Lilypond's importer stops without
        // one. That note is the power of two it was rounded down to. An
        // unwritable tuplet (no <time-modification>) is also emitted as a plain
        // note, but its staged note value is still the sentinel, so use the
        // rounded-down value it was written with.
        const unwritableTuplet = timeModification === null && Array.isArray(obj[MXML_TUPLETVALUE]);
        const noteType = MXML_NOTE_TYPES.get(
            timeModification || unwritableTuplet ? obj[MXML_ROUNDDOWN] : obj[1]
        );
        if (noteType !== undefined) {
            this.add(`<type>${noteType}</type>`);
            if (!timeModification) {
                for (let d = 0; d < obj[2]; d++) this.add("<dot/>");
            }
        }
        // The sign goes on the note that starts the sound, not again after a tie.
        if (pitch.courtesy && !marks.tieStop) this.add("<accidental>natural</accidental>");
        if (timeModification) {
            this.add("<time-modification>");
            this.indent++;
            this.add(`<actual-notes>${timeModification.actualNotes}</actual-notes>`);
            this.add(`<normal-notes>${timeModification.normalNotes}</normal-notes>`);
            this.indent--;
            this.add("</time-modification>");
        }
        const hasArticulations = !isRest && (marks.accent || Boolean(obj[6]));
        const hasTechnical = !isRest && marks.harmonic;
        const hasNotations =
            marks.tieStop ||
            marks.tieStart ||
            hasArticulations ||
            hasTechnical ||
            marks.slurStarts.length > 0 ||
            marks.slurStops.length > 0;

        if (hasNotations) {
            this.add("<notations>");
            this.indent++;
            // <tie> only sets playback; notation programs draw the tie from <tied>.
            if (marks.tieStop) this.add('<tied type="stop"/>');
            if (marks.tieStart) this.add('<tied type="start"/>');
            if (hasArticulations) {
                this.add("<articulations>");
                this.indent++;
                if (marks.accent) this.add("<accent/>");
                if (obj[6]) this.add('<staccato placement="below"/>');
                this.indent--;
                this.add("</articulations>");
            }
            if (hasTechnical) {
                this.add("<technical>");
                this.indent++;
                this.add("<harmonic/>");
                this.indent--;
                this.add("</technical>");
            }
            // A slur without a number is number 1.
            const slurNumber = number => (number === 1 ? "" : ` number="${number}"`);
            for (const n of marks.slurStarts) this.add(`<slur type="start"${slurNumber(n)}/>`);
            for (const n of marks.slurStops) this.add(`<slur type="stop"${slurNumber(n)}/>`);
            this.indent--;
            this.add("</notations>");
        }
        this.indent--;
        this.add("</note>");
    }

    /**
     * Moves the position in the measure back or forward, to write another voice.
     * @param {string} kind - "backup" or "forward"
     * @param {number} duration - in divisions
     * @returns {void}
     */
    addTimeShift(kind, duration) {
        this.add(`<${kind}> <duration>${duration}</duration> </${kind}>`);
    }

    export() {
        const staging =
            this.logo && this.logo.notation && this.logo.notation.notationStaging
                ? this.logo.notation.notationStaging
                : {};
        // A voice is only written when it stages a pitched note. One with only markers, or
        // only drum hits (whose pitch list is empty), would produce an empty <part>; one with
        // only rests, or drum hits and rests, would produce a staff of rests with the drum
        // hits missing.
        const activeVoices = Object.keys(staging).filter(
            voice =>
                Array.isArray(staging[voice]) &&
                staging[voice].some(
                    entry =>
                        Array.isArray(entry) &&
                        Array.isArray(entry[0]) &&
                        (entry[MXML_DRUM] || entry[0].some(pitch => pitch[0] !== "R"))
                )
        );
        const parts = [];
        activeVoices.forEach((voice, index) => {
            const notes = staging[voice];
            const partNum = index + 1;
            const drums = [
                ...new Set(notes.filter(Array.isArray).flatMap(entry => entry[MXML_DRUM] || []))
            ];
            const hasPitches = notes.some(
                entry => Array.isArray(entry) && entry[0].some(pitch => pitch[0] !== "R")
            );
            if (drums.length === 0 || hasPitches) {
                const voices = [
                    ...new Set(
                        notes
                            .filter(Array.isArray)
                            .map(entry => entry[MXML_VOICE])
                            .filter(name => typeof name === "string" && name.trim() !== "")
                    )
                ];

                const instruments = new Map(
                    voices.map((name, index) => [name, `P${partNum}-I${index + 1}`])
                );

                parts.push({
                    id: `P${partNum}`,
                    notes,
                    isPercussion: false,
                    instruments
                });
            }
            if (drums.length === 0) return;
            const instruments = new Map(
                drums.map((name, instrumentIndex) => [name, `D${partNum}-X${instrumentIndex + 1}`])
            );
            const drumNotes = [];
            let skipTieForMergedDrum = false;
            for (let i = 0; i < notes.length; i += _entryLength(notes[i])) {
                const entry = notes[i];
                if (!Array.isArray(entry)) {
                    if (skipTieForMergedDrum && entry === "tie") {
                        continue;
                    }
                    if (!hasPitches || (entry !== "markup" && entry !== "markdown")) {
                        // The pitched part already has the text, so it isn't written twice.
                        drumNotes.push(...notes.slice(i, i + _entryLength(entry)));
                    }
                    continue;
                }
                if (entry[MXML_TIED_DRUM_DURATION] === "merged-tied-drum-mid") continue;
                if (entry[MXML_TIED_DRUM_DURATION] === "merged-tied-drum") {
                    skipTieForMergedDrum = false;
                    continue;
                }
                const drumEntry = entry.slice();
                drumEntry[0] = entry[MXML_DRUM] || ["R"];
                if (Array.isArray(entry[MXML_TIED_DRUM_DURATION])) {
                    drumEntry[1] = entry[MXML_TIED_DRUM_DURATION][0];
                    drumEntry[2] = entry[MXML_TIED_DRUM_DURATION][1];
                    drumEntry[MXML_TUPLETVALUE] = entry[MXML_TIED_DRUM_DURATION][2];
                    drumEntry[MXML_ROUNDDOWN] = entry[MXML_TIED_DRUM_DURATION][3];
                    skipTieForMergedDrum = true;
                }
                drumNotes.push(drumEntry);
            }
            parts.push({ id: `D${partNum}`, notes: drumNotes, isPercussion: true, instruments });
        });

        this.add("<?xml version='1.0' encoding='UTF-8'?>");
        this.add(
            '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">'
        );
        this.add('<score-partwise version="3.1">');
        this.indent++;
        this.add("<part-list>");
        this.indent++;

        if (parts.length === 0) {
            this.add('<score-part id="P1">');
            this.indent++;
            this.add("<part-name> Voice #1 </part-name>");
            this.indent--;
            this.add("</score-part>");
        } else {
            parts.forEach(part => {
                this.add(`<score-part id="${part.id}">`);
                this.indent++;
                this.add(
                    part.isPercussion
                        ? "<part-name>Percussion</part-name>"
                        : `<part-name> Voice #${part.id.slice(1)} </part-name>`
                );
                if (part.isPercussion) {
                    part.instruments.forEach((id, name) => {
                        const midiNote = getMidiDrum()[name];
                        this.add(`<score-instrument id="${id}">`);
                        this.indent++;
                        this.add(
                            `<instrument-name>${Number.isInteger(midiNote) ? name : "Percussion"}</instrument-name>`
                        );
                        this.indent--;
                        this.add("</score-instrument>");
                    });
                    part.instruments.forEach((id, name) => {
                        const midiNote = getMidiDrum()[name];
                        if (Number.isInteger(midiNote)) {
                            this.add(`<midi-instrument id="${id}">`);
                            this.indent++;
                            this.add("<midi-channel>10</midi-channel>");
                            this.add(`<midi-unpitched>${midiNote + 1}</midi-unpitched>`);
                            this.indent--;
                            this.add("</midi-instrument>");
                        }
                    });
                } else {
                    part.instruments.forEach((id, name) => {
                        this.add(`<score-instrument id="${id}">`);
                        this.indent++;
                        this.add(`<instrument-name>${_escapeWords(name)}</instrument-name>`);
                        this.indent--;
                        this.add("</score-instrument>");
                    });

                    part.instruments.forEach((id, name) => {
                        const program =
                            typeof MIDI_INSTRUMENTS !== "undefined"
                                ? MIDI_INSTRUMENTS[name]
                                : undefined;

                        if (Number.isInteger(program) && program >= 0 && program <= 127) {
                            this.add(`<midi-instrument id="${id}">`);
                            this.indent++;
                            this.add(`<midi-program>${program + 1}</midi-program>`);
                            this.indent--;
                            this.add("</midi-instrument>");
                        }
                    });
                }
                this.indent--;
                this.add("</score-part>");
            });
        }
        this.indent--;
        this.add("</part-list>");
        this.indent--;

        if (parts.length === 0) {
            this.indent++;
            this.add('<part id="P1">');
            this.indent++;
            this.addMeasureAttributes(1, DIVISIONS_PER_WHOLE_NOTE / 4, 4, 4);
            this.indent++;
            this.add("<barline>");
            this.indent++;
            this.add("<bar-style>light-heavy</bar-style>");
            this.indent--;
            this.add("</barline>");
            this.indent--;
            this.add("</measure>");
            this.indent--;
            this.add("</part>");
            this.indent--;
        } else {
            // Readers keep one tempo for the whole score at each moment, and print a mark from
            // every part. So the first part to set a tempo at a moment marks it; another part
            // setting the same tempo then keeps only its <sound>, and one setting a different
            // tempo is left out, so the printed mark and what plays always agree.
            const markedTempos = new Map();
            parts.forEach(part => {
                this.indent++;
                this.add(`<part id="${part.id}">`);
                this.indent++;

                const { flow: notes, hasVoices } = _splitVoices(part.notes);
                const scopes = _noteScopes(part.notes);
                const clef = _clefFor(part.notes);
                // Scaled once per voice so every tuplet note in it gets an exact <duration>
                // instead of a rounded one; identical to DIVISIONS_PER_WHOLE_NOTE (32, this
                // file's long-standing resolution) when the voice has no tuplets at all.
                const divisionsPerWholeNote = _resolveDivisionsPerWholeNote(part.notes);
                const divisionsPerQuarterNote = divisionsPerWholeNote / 4;

                // Divisions written in the main line so far, and where the open measure began.
                let writtenPos = 0,
                    measureStart = 0;
                // The other voices of a passage of nested notes, waiting for its outer note.
                let pendingVoices = null;
                // Notes of those voices not written yet, each with the position it starts at.
                // They're written at the end of the measure they start in, after a <backup>.
                let voiceNotes = [];
                // Where the last note queued in each voice number ends. A voice is one track,
                // so a passage that starts while an earlier one still sounds takes voices the
                // earlier one isn't using.
                const voiceEnds = [];
                const queueVoices = (voices, start) => {
                    const taken = new Set();
                    voices.forEach(voice => {
                        let number = 2;
                        while (
                            taken.has(number) ||
                            (voiceEnds[number] ?? -Infinity) > start + DIVISIONS_EPSILON
                        ) {
                            number++;
                        }
                        taken.add(number);
                        let position = start,
                            previous = -1;
                        voice.forEach((entry, k) => {
                            if (!Array.isArray(entry)) return;
                            const before = _markersUntilNextNote(voice, previous + 1);
                            const after = _markersUntilNextNote(voice, k + 1);
                            previous = k;
                            const words = [];
                            for (let m = k + 1; ["markup", "markdown"].includes(voice[m]); m += 2) {
                                if (voice[m + 1] !== undefined) {
                                    words.push([
                                        voice[m + 1],
                                        voice[m] === "markup" ? "above" : "below"
                                    ]);
                                }
                            }
                            const length = _noteLength(entry, divisionsPerWholeNote);
                            voiceNotes.push({
                                start: position,
                                entry,
                                length,
                                words,
                                marks: {
                                    tieStop: before.includes("tie"),
                                    tieStart: after.includes("tie"),
                                    slurStarts: scopes.get(entry).slurStarts,
                                    slurStops: scopes.get(entry).slurStops,
                                    accent: scopes.get(entry).accent,
                                    harmonic: scopes.get(entry).harmonic,
                                    voice: number
                                }
                            });
                            position += length.preciseDur;
                        });
                        voiceEnds[number] = position;
                    });
                };
                // Writes the waiting notes that start before `until`, the end of the measure.
                // A note that goes on past it is cut there and tied over the barline, and the
                // rest of it waits for the next measure.
                const writeVoices = until => {
                    const due = voiceNotes.filter(note => note.start < until - DIVISIONS_EPSILON);
                    voiceNotes = voiceNotes.filter(note => !due.includes(note));
                    due.sort((a, b) => a.marks.voice - b.marks.voice || a.start - b.start);
                    let position = writtenPos - measureStart;
                    let furthest = position;
                    due.forEach(note => {
                        const offset = note.start - measureStart;
                        const shift = Math.round(position - offset);
                        if (shift > 0) this.addTimeShift("backup", shift);
                        if (shift < 0) this.addTimeShift("forward", -shift);
                        note.words.forEach(([text, placement]) => this.addWords(text, placement));
                        const pitches =
                            note.entry[0].length === 0 && !part.isPercussion
                                ? ["R"]
                                : note.entry[0];

                        const length = note.length.preciseDur;
                        const crosses = length > until - note.start + DIVISIONS_EPSILON;
                        const fits = crosses ? until - note.start : length;
                        let pieces = [
                            { entry: note.entry, length: note.length, marks: note.marks }
                        ];
                        const { timeModification } = note.length;
                        // The parts keep the tuplet when its notes add up to the length, and
                        // are plain notes when they don't. A length no notes add up to stays
                        // one note, still cut at the barline.
                        let partTuplet = timeModification;
                        let values = null;
                        if (crosses || note.isRemainder) {
                            values = _tiedNoteValues(fits, divisionsPerWholeNote, partTuplet);
                            if (values === null && partTuplet) {
                                values = _tiedNoteValues(fits, divisionsPerWholeNote);
                                if (values !== null) partTuplet = null;
                            }
                            if (values === null) {
                                // No notes add up to the part, so it is one note of its own
                                // value under the exact ratio that gives its length.
                                const noteValue = timeModification
                                    ? note.entry[MXML_ROUNDDOWN]
                                    : note.entry[1];
                                partTuplet = _exactRatio(fits, divisionsPerWholeNote / noteValue);
                                values = [[partTuplet ? noteValue : null, 0, fits]];
                            }
                        }
                        if (values !== null) {
                            // Rests are cut the same way, but never tied.
                            const tie = part.isPercussion
                                ? Boolean(note.entry[MXML_DRUM])
                                : pitches[0] !== "R";
                            pieces = values.map(([noteValue, dots, size], k) => {
                                const first = k === 0;
                                const last = k === values.length - 1;
                                const entry = note.entry.slice();
                                if (noteValue === null) {
                                    // No note value is exact, so it keeps its own.
                                } else if (partTuplet) {
                                    // A tuplet's <type> is its rounded-down note value.
                                    entry[MXML_ROUNDDOWN] = noteValue;
                                } else {
                                    entry[1] = noteValue;
                                    entry[2] = dots;
                                    // A tuplet length that couldn't be written as one was
                                    // rounded; each part is now exactly the plain note it is.
                                    entry[MXML_TUPLETVALUE] = null;
                                    entry[MXML_ROUNDDOWN] = null;
                                }
                                // A staccato shortens the end of the note, so it is
                                // written on the last part only.
                                if (!last || crosses) entry[6] = false;
                                return {
                                    entry,
                                    length: {
                                        preciseDur: size,
                                        dur: Math.round(size),
                                        timeModification: partTuplet
                                    },
                                    marks: {
                                        ...note.marks,
                                        tieStop: first ? note.marks.tieStop : tie,
                                        tieStart: last && !crosses ? note.marks.tieStart : tie,
                                        slurStarts: first ? note.marks.slurStarts : [],
                                        slurStops: last && !crosses ? note.marks.slurStops : [],
                                        accent: first && note.marks.accent
                                    }
                                };
                            });
                            if (crosses) {
                                voiceNotes.push({
                                    start: until,
                                    entry: note.entry.slice(),
                                    length: {
                                        preciseDur: length - fits,
                                        dur: Math.round(length - fits),
                                        timeModification
                                    },
                                    words: [],
                                    isRemainder: true,
                                    marks: {
                                        ...note.marks,
                                        tieStop: tie,
                                        slurStarts: [],
                                        accent: false
                                    }
                                });
                            }
                        }

                        pieces.forEach(piece =>
                            pitches.forEach((p, index) =>
                                this.addNote(
                                    part,
                                    p,
                                    piece.entry,
                                    piece.length.dur,
                                    piece.length.timeModification,
                                    piece.marks,
                                    index > 0
                                )
                            )
                        );
                        position =
                            offset +
                            pieces.reduce((total, piece) => total + piece.length.preciseDur, 0);
                        furthest = Math.max(furthest, position);
                    });
                    // Readers place a barline where the last voice stopped, so go on to the
                    // furthest point written before anything else in the measure.
                    const shift = Math.round(furthest - position);
                    if (shift > 0) this.addTimeShift("forward", shift);
                };

                let currMeasure = 1,
                    divisions = divisionsPerWholeNote,
                    beats = 4,
                    beatType = 4;
                let beatsChanged = false,
                    newDivisions = -1,
                    newBeats = -1,
                    newBeatType = -1;
                let openedMeasureTag = false,
                    firstMeasure = true;
                // Length of the pickup in divisions, or 0 when the first measure is a full one.
                let pickupDivisions = 0;
                // Index of the last staged note, or -1 before the first.
                let previousNote = -1;
                // Sharps, or flats as a negative, for the key this voice is in.
                let fifths = 0;
                // A minor and C major share a signature, so the mode is the only thing that
                // tells them apart, and has to be tracked and compared in its own right.
                let keyMode = "major";
                // A key change still waiting to be written. The meter is tracked
                // separately, because a measure can begin without a new meter.
                let keyChanged = false;
                // <direction> and <sound> belong inside a <measure>, at the note they precede.
                // Markers are staged before it's known whether that note still fits the current
                // measure, so they're held here and written just ahead of the next note.
                let pendingDirections = [];
                // The tempo held for the next note. Only the last one set before a note plays,
                // so a later one replaces it rather than writing a second tempo.
                let pendingTempo = null;
                const flushPendingDirections = () => {
                    pendingDirections.forEach(write => write());
                    pendingDirections = [];
                    pendingTempo = null;
                };
                // With nested forevers, only the innermost one ever repeats.
                let repeatStart = -1;
                for (let i = 0; i < notes.length; i += _entryLength(notes[i])) {
                    if (notes[i] === "begin repeat") repeatStart = i;
                }
                // A forward repeat waiting for the next measure to open.
                let repeatPending = false;
                // A repeat that starts mid-measure splits it. The second half is implicit and
                // only holds what was left of the measure, so later barlines stay on the beat.
                let splitMeasure = false;
                this.indent++;
                let divisionsLeft = divisions;
                // Whole notes written so far, to tell whether parts set a tempo at one moment.
                let elapsedWholeNotes = 0;

                for (let i = 0; i < notes.length; i++) {
                    const obj = notes[i];
                    if (
                        ["tie", "begin slur", "end slur"].includes(obj) ||
                        this.ignore.includes(obj)
                    )
                        continue;

                    if (obj === "key") {
                        const staged = _keyFifths(notes[i + 1], notes[i + 2]);
                        const stagedMode = notes[i + 2];
                        if (staged !== null && (staged !== fifths || stagedMode !== keyMode)) {
                            fifths = staged;
                            keyMode = stagedMode;
                            keyChanged = true;
                        }
                        i += 2;
                        continue;
                    }

                    if (obj === "begin crescendo") {
                        pendingDirections.push(() => this.addDirection("crescendo"));
                        continue;
                    }

                    if (obj === "begin decrescendo") {
                        pendingDirections.push(() => this.addDirection("diminuendo"));
                        continue;
                    }

                    if (obj === "end crescendo" || obj === "end decrescendo") {
                        pendingDirections.push(() => this.addWedgeStop());
                        continue;
                    }

                    if (obj === "tempo") {
                        const bpm = notes[i + 1];
                        // The beat is staged as a LilyPond duration ("4", "4.", "4 16"), not a number.
                        const beatWholeNotes = _lilypondDurationToWholeNotes(notes[i + 2]);
                        // MusicXML tempo is a decimal, so a dotted beat can give e.g. 67.5; rounding
                        // only trims floating-point noise.
                        const bpmAdjusted = Math.round(bpm * beatWholeNotes * 4 * 1000) / 1000;
                        if (Number.isFinite(bpmAdjusted) && bpmAdjusted > 0) {
                            if (pendingTempo === null) {
                                const tempo = { time: Math.round(elapsedWholeNotes * 1e6) };
                                pendingTempo = tempo;
                                pendingDirections.push(() => {
                                    const marked = markedTempos.get(tempo.time);
                                    if (marked === undefined) {
                                        markedTempos.set(tempo.time, tempo.quarterBpm);
                                        this.addTempo(tempo.beat, tempo.bpm, tempo.quarterBpm);
                                    } else if (marked === tempo.quarterBpm) {
                                        this.add(`<sound tempo="${tempo.quarterBpm}"/>`);
                                    }
                                });
                            }
                            Object.assign(pendingTempo, {
                                beat: notes[i + 2],
                                bpm,
                                quarterBpm: bpmAdjusted
                            });
                        }
                        i += 2;
                        continue;
                    }

                    if (obj === "meter") {
                        newBeats = notes[i + 1];
                        newBeatType = notes[i + 2];
                        newDivisions = newBeats * (1 / newBeatType / (1 / divisionsPerWholeNote));
                        i += 2;
                        beatsChanged = newBeats !== beats || newBeatType !== beatType;
                        continue;
                    }

                    if (obj === "pickup") {
                        // Only a pickup staged before the first note can shorten the first measure.
                        const pickupWholeNotes = _lilypondDurationToWholeNotes(notes[i + 1]);
                        if (firstMeasure && pickupWholeNotes > 0) {
                            pickupDivisions = pickupWholeNotes * divisionsPerWholeNote;
                        }
                        i += 1;
                        continue;
                    }

                    // Markup normally follows the note it annotates and is written together with
                    // that note; this handles markup that no note claimed.
                    if (obj === "markup" || obj === "markdown") {
                        const text = notes[i + 1];
                        const placement = obj === "markup" ? "above" : "below";
                        if (text !== undefined) {
                            pendingDirections.push(() => this.addWords(text, placement));
                        }
                        i += 1;
                        continue;
                    }

                    if (obj === "swing") {
                        pendingDirections.push(() => this.addWords("swing", "above"));
                        continue;
                    }

                    if (obj === "begin repeat") {
                        if (i === repeatStart) repeatPending = true;
                        continue;
                    }

                    // The other voices of nested notes (see _splitVoices), held until the outer
                    // note after them is placed.
                    if (obj !== null && typeof obj === "object" && Array.isArray(obj.voices)) {
                        pendingVoices = obj.voices;
                        continue;
                    }

                    // Anything else that isn't a staged note is a marker with no MusicXML
                    // counterpart here. Iterating it as a pitch list would turn its characters
                    // into notes, so it's skipped.
                    if (!Array.isArray(obj)) continue;

                    // Notation.doUpdateNotation stages a note's markup (a Hertz value, or print
                    // block text) immediately after the note.
                    const attachedWords = [];
                    let next = i + 1;
                    while (notes[next] === "markup" || notes[next] === "markdown") {
                        if (notes[next + 1] !== undefined) {
                            const placement = notes[next] === "markup" ? "above" : "below";
                            attachedWords.push([notes[next + 1], placement]);
                        }
                        next += 2;
                    }

                    // Ties are markers staged between notes, in whatever order the blocks produced
                    // them and possibly among other markers, so every marker in the gap is read
                    // rather than only the adjacent entry. Slurs are read in _noteScopes.
                    const markersBefore = _markersUntilNextNote(notes, previousNote + 1);
                    const markersAfter = _markersUntilNextNote(notes, i + 1);
                    const tieStop = markersBefore.includes("tie");
                    const tieStart = markersAfter.includes("tie");
                    previousNote = i;

                    const isFillerRest = obj[0].length === 0 && !part.isPercussion;
                    const pitches = isFillerRest ? ["R"] : obj[0];
                    const scope = scopes.get(obj);
                    const timing = _noteLength(obj, divisionsPerWholeNote);
                    const capacity = beatsChanged ? newDivisions : divisions;
                    const initialSpace = beatsChanged
                        ? capacity
                        : firstMeasure && pickupDivisions > 0 && pickupDivisions < capacity
                          ? pickupDivisions
                          : divisionsLeft > DIVISIONS_EPSILON
                            ? divisionsLeft
                            : capacity;
                    const segments = _buildPercussionTieSegments(
                        obj,
                        timing,
                        initialSpace,
                        capacity,
                        divisionsPerWholeNote,
                        {
                            isPercussion: part.isPercussion,
                            repeatPending,
                            tieStop,
                            tieStart,
                            slurStart: scope.slurStarts,
                            slurStop: scope.slurStops,
                            attachedWords
                        }
                    );
                    for (const segment of segments) {
                        let isChordNote = false;
                        const { noteObj: segObj, preciseDur, dur, timeModification } = segment;
                        for (const p of pitches) {
                            // A meter change starts a new measure even if the next note
                            // would still fit in the old one. A forward repeat does too.
                            if (
                                (beatsChanged ||
                                    repeatPending ||
                                    divisionsLeft < preciseDur - DIVISIONS_EPSILON) &&
                                !isChordNote
                            ) {
                                if (openedMeasureTag) {
                                    writeVoices(writtenPos);
                                    this.add("</measure>");
                                    currMeasure++;
                                    splitMeasure = divisionsLeft >= preciseDur - DIVISIONS_EPSILON;
                                    if (!splitMeasure) divisionsLeft = divisions;
                                    openedMeasureTag = false;
                                }
                            }

                            if (!isChordNote) {
                                if (!openedMeasureTag) {
                                    // Applying a pending meter here, rather than only on later
                                    // measures, keeps a meter staged before the first note from
                                    // being deferred to the second measure.
                                    if (beatsChanged) {
                                        beats = newBeats;
                                        beatType = newBeatType;
                                        divisions = newDivisions;
                                        divisionsLeft = divisions;
                                    }
                                    if (firstMeasure || beatsChanged) {
                                        // A pickup shorter than a full measure becomes implicit
                                        // measure 0, so the first full measure is still numbered 1.
                                        const isPickup =
                                            firstMeasure &&
                                            pickupDivisions > 0 &&
                                            pickupDivisions < divisions - DIVISIONS_EPSILON;
                                        if (isPickup) {
                                            currMeasure = 0;
                                            divisionsLeft = pickupDivisions;
                                        }
                                        this.addMeasureAttributes(
                                            currMeasure,
                                            divisionsPerQuarterNote,
                                            beats,
                                            beatType,
                                            isPickup,
                                            part.isPercussion,
                                            fifths,
                                            keyMode,
                                            clef
                                        );
                                        firstMeasure = false;
                                        beatsChanged = false;
                                        keyChanged = false;
                                    } else {
                                        this.add(
                                            `<measure number="${currMeasure}"${splitMeasure ? ' implicit="yes"' : ""}>`
                                        );
                                    }
                                    openedMeasureTag = true;
                                    measureStart = writtenPos;
                                    splitMeasure = false;
                                    if (repeatPending) {
                                        this.addRepeatBarline("left", "heavy-light", "forward");
                                        repeatPending = false;
                                    }
                                }

                                // A measure that opened without new attributes, or one
                                // already open, still has to carry a key change. The
                                // percussion clef is written without a key at all.
                                if (keyChanged) {
                                    if (!part.isPercussion) this.addKeyAttributes(fifths, keyMode);
                                    keyChanged = false;
                                }

                                divisionsLeft -= preciseDur;
                                // The other voices of nested notes start with the outer note.
                                if (pendingVoices !== null) {
                                    queueVoices(pendingVoices, writtenPos);
                                    pendingVoices = null;
                                }
                                writtenPos += preciseDur;
                                elapsedWholeNotes += preciseDur / divisionsPerWholeNote;
                            }

                            if (!isChordNote) {
                                flushPendingDirections();
                                if (!isFillerRest) {
                                    segment.attachedWords.forEach(([text, placement]) =>
                                        this.addWords(text, placement)
                                    );
                                }
                            }
                            this.addNote(
                                part,
                                p,
                                segObj,
                                dur,
                                timeModification,
                                {
                                    tieStop: segment.tieStop,
                                    tieStart: segment.tieStart,
                                    slurStarts: segment.slurStart || [],
                                    slurStops: segment.slurStop || [],
                                    accent: scopes.get(obj).accent,
                                    harmonic: scopes.get(obj).harmonic,
                                    voice: hasVoices ? 1 : undefined
                                },
                                isChordNote
                            );
                            isChordNote = true;
                        }
                    }
                    // The markup attached to this note has already been written. A note with no
                    // pitches (drum only) writes nothing, so its markup is left for the next note.
                    if (obj[0].length > 0) i = next - 1;
                }

                this.indent--;
                if (openedMeasureTag) {
                    this.indent++;
                    // Markers staged after the last note still belong to the final measure.
                    flushPendingDirections();
                    if (pendingVoices !== null) queueVoices(pendingVoices, writtenPos);
                    // Nested notes that go on past the last measure get measures of their own.
                    let measureEnd = writtenPos + Math.max(divisionsLeft, 0);
                    writeVoices(measureEnd);
                    while (voiceNotes.length > 0) {
                        this.add("</measure>");
                        currMeasure++;
                        this.add(`<measure number="${currMeasure}">`);
                        measureStart = writtenPos = measureEnd;
                        measureEnd = divisions > 0 ? measureEnd + divisions : Infinity;
                        writeVoices(measureEnd);
                    }
                    // A forever with no notes after it never opened a repeat.
                    if (repeatStart !== -1 && !repeatPending) {
                        this.addRepeatBarline("right", "light-heavy", "backward");
                    } else {
                        this.add("<barline>");
                        this.indent++;
                        this.add("<bar-style>light-heavy</bar-style>");
                        this.indent--;
                        this.add("</barline>");
                    }
                    this.indent--;
                    this.add("</measure>");
                }
                this.indent--;
                this.add("</part>");
                this.indent--;
            });
        }
        this.add("</score-partwise>");

        return this.res;
    }
}

saveMxmlOutput = logo => {
    return new MusicXMLExporter(logo).export();
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = saveMxmlOutput;
}
