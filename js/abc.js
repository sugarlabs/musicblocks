// Copyright (c) 2017-21 Walter Bender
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

   frequencyToPitch, NOTATIONNOTE, NOTATIONTUPLETVALUE, NOTATIONDURATION,
   NOTATIONROUNDDOWN, NOTATIONINSIDECHORD, NOTATIONDOTCOUNT,
   NOTATIONSTACCATO, plainUnwritableTuplets
*/

/* exported saveAbcOutput, ABCHEADER */

const DEFAULT_ABC_TITLE = "Music Blocks composition";
// abcjs, which this exporter is tested against, reads no larger a tuplet count.
const ABC_MAX_TUPLET = 9;
const OCTAVE_NOTATION_MAP = {
    "10": "'''''",
    "9": "''''",
    "8": "'''",
    "7": "''",
    "6": "'",
    "5": "",
    "4": "",
    "3": ",",
    "2": ",,",
    "1": ",,,",
    "0": ",,,,",
    "-1": ",,,,,",
    "-2": ",,,,,,"
};

const ACCIDENTAL_MAP = {
    "𝄪": "^^",
    "♯": "^",
    "#": "^",
    "♮": "=",
    "♭": "_",
    "b": "_",
    "𝄫": "__"
};

const ACCIDENTAL_SYMBOLS = Object.keys(ACCIDENTAL_MAP)
    .map(symbol => symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("");
const PITCH_ACCIDENTAL_PATTERN = new RegExp(`^([A-Ga-g])([${ACCIDENTAL_SYMBOLS}]*)`, "u");
// A staged pitch name: a letter, then accidentals, an octave, and the accidental a courtesy
// natural adds after the octave ("C♯4", "F4♮").
const STAGED_PITCH_PATTERN = new RegExp(
    `^([A-Ga-g])([${ACCIDENTAL_SYMBOLS}]*)(-?\\d+)([${ACCIDENTAL_SYMBOLS}]*)$`,
    "u"
);

// How many semitones each accidental moves a note.
const ACCIDENTAL_ALTERATIONS = {
    "𝄪": 2,
    "♯": 1,
    "#": 1,
    "♮": 0,
    "♭": -1,
    "b": -1,
    "𝄫": -2
};
const ALTERATION_ACCIDENTALS = { "-2": "__", "-1": "_", "0": "=", "1": "^", "2": "^^" };

// The letters in the order a key signature sharpens them; it flattens them in reverse.
const SHARP_ORDER = "FCGDAEB";
// Where the tonic of a major key sits on the circle of fifths, and how far from that major
// key each mode ABC can name sits on it.
const TONIC_FIFTHS = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
const ABC_MODES = {
    "lydian": ["Lyd", 1],
    "major": ["", 0],
    "ionian": ["", 0],
    "mixolydian": ["Mix", -1],
    "dorian": ["Dor", -2],
    "m": ["m", -3],
    "minor": ["m", -3],
    "natural minor": ["m", -3],
    "aeolian": ["m", -3],
    "ethiopian": ["m", -3],
    "geez": ["m", -3],
    "phrygian": ["Phr", -4],
    "locrian": ["Loc", -5]
};
// "B ♭ major" as well as "B♭ major" and "Bbm"; "b" is only a flat where a mode name such as
// "bebop" cannot start instead.
const KEY_SIGNATURE_PATTERN = /^([A-Ga-g])\s*(b(?![A-Za-z])|[♯♭𝄪𝄫#])?\s*(.*)$/u;

/**
 * Reads a Music Blocks key signature as an ABC one.
 *
 * Music Blocks has far more modes than ABC can name. A mode ABC does not know is written
 * with the signature of the major or minor key on the same tonic -- the one its own name
 * points at -- and every note the mode alters carries an accidental, so the pitches sound
 * right whichever signature is printed.
 * @param {string} keySignature - e.g. "C major", "B♭ dorian", "G harmonic minor".
 * @returns {{field: string, alterations: object}} the text of an ABC K: field, and the
 *   alteration in semitones that signature applies to each of the seven letters.
 */
const abcKeySignature = keySignature => {
    const text = String(keySignature ?? "").trim();
    // "Cm" and "B♭m" are that tonic's minor, as they are to keySignatureToMode().
    const minor = /^([A-Ga-g](?:b|#|♭|♯|𝄪|𝄫)?)m$/u.exec(text);
    const match = KEY_SIGNATURE_PATTERN.exec(minor === null ? text : `${minor[1]} minor`);
    const alterations = {};
    for (const letter of SHARP_ORDER) alterations[letter] = 0;
    if (match === null) {
        // Music Blocks reads a key it cannot parse as C major, which alters nothing.
        return { field: "C", alterations };
    }

    const tonic = match[1].toUpperCase() + (match[2] === "b" ? "♭" : (match[2] ?? ""));
    const mode = match[3].trim().toLowerCase();
    const named = ABC_MODES[mode] ?? ABC_MODES[mode.includes("minor") ? "minor" : "major"];
    // Sharps (or, negative, flats) in the signature.
    const fifths =
        TONIC_FIFTHS[match[1].toUpperCase()] +
        7 * (ACCIDENTAL_ALTERATIONS[match[2]] ?? 0) +
        named[1];
    if (fifths < -7 || fifths > 7) {
        // A signature this far around the circle of fifths (A♯ major, say) needs more than
        // the seven accidentals ABC can print. "none" prints no signature at all.
        return { field: "none", alterations };
    }

    for (let i = 0; i < SHARP_ORDER.length; i++) {
        // The signature sharpens SHARP_ORDER[i] once it holds more than i sharps.
        alterations[SHARP_ORDER[i]] = Math.floor((fifths - i + 6) / 7);
    }
    return { field: tonic.replace("♭", "b").replace("♯", "#") + named[0], alterations };
};

/**
 * Converts a LilyPond duration, the form notation.js stages tempo beats in (convertFactor()
 * in js/utils/musicutils.js), to the note lengths an ABC Q: field adds up.
 * @param {string} duration - space-separated note values, each optionally dotted,
 *   e.g. "4", "4.", "4 16".
 * @returns {string|null} e.g. "1/4", "3/8", "1/4 1/16"; null if not in that form.
 */
const lilypondDurationToAbcLengths = duration => {
    const lengths = [];
    for (const token of String(duration).trim().split(/\s+/)) {
        const match = /^(\d+)(\.*)$/.exec(token);
        if (match === null || Number(match[1]) === 0) return null;
        // A note value n with d dots lasts (2^(d+1) - 1) / (n * 2^d) of a whole note.
        const dots = match[2].length;
        lengths.push(`${2 ** (dots + 1) - 1}/${Number(match[1]) * 2 ** dots}`);
    }
    return lengths.join(" ");
};

// abcjs treats % as a comment and a trailing backslash as a continuation.
// Use fullwidth forms and drop lone surrogates that would break encodeURIComponent.
const abcSingleLineText = text =>
    String(text)
        .replace(/\p{Surrogate}/gu, "")
        .replace(/%/g, "\uFF05")
        .replace(/\\/g, "\uFF3C")
        .replace(/[\r\n\u2028\u2029]+/g, " ");

/**
 * Formats text as an ABC annotation.
 * @param {string|number} text
 * @param {string} placement - "^" above the staff, "_" below it.
 * @returns {string}
 */
const abcAnnotation = (text, placement) =>
    `"${placement}${abcSingleLineText(text).replace(/"/g, '\\"')}"`;

/**
 * @param {string} [projectName] - Current project name, when available.
 * @returns {string} The ABC header shared by all voices.
 */
const getABCHeader = function (projectName) {
    const title = typeof projectName === "string" ? abcSingleLineText(projectName).trim() : "";
    return `X:1\nT:${title || DEFAULT_ABC_TITLE}\nC:Mr. Mouse\nL:1/16\nM:C\n`;
};

// SaveInterface initializes the recording with the default header.
const ABCHEADER = getABCHeader();

const isSameTuplet = (a, b) =>
    Array.isArray(a) && Array.isArray(b) && a[0] === b[0] && a[1] === b[1];

// Inline string markers that can appear between notes inside a single tuplet
// without terminating the tuplet lookahead or consuming a logical tuplet slot.
const INLINE_TUPLET_MARKERS = new Set([
    "tie",
    "begin slur",
    "end slur",
    "begin articulation",
    "end articulation",
    "begin harmonics",
    "end harmonics",
    "begin crescendo",
    "end crescendo",
    "begin decrescendo",
    "end decrescendo",
    "markup",
    "markdown",
    "swing"
]);

const ABC_VOICE_MARKER_NUMBER = {
    "voice one": 1,
    "voice two": 2,
    "voice three": 3,
    "voice four": 4
};
const ABC_VOICE_MARKERS = new Set(Object.keys(ABC_VOICE_MARKER_NUMBER));

const abcEntryLength = entry => {
    if (entry === "key" || entry === "meter" || entry === "tempo") return 3;
    if (entry === "markup" || entry === "markdown" || entry === "pickup") return 2;
    return 1;
};

// Converts a positive floating-point duration to an exact reduced rational [num, den]
// using continued fractions so triplet and very short delays are never rounded to thousandths.
const toRational = (value, epsilon = 1e-10, maxDen = 1048576) => {
    if (!Number.isFinite(value) || value <= 0) return [0, 1];
    let h1 = 1;
    let h2 = 0;
    let k1 = 0;
    let k2 = 1;
    let b = value;
    for (let i = 0; i < 64; i++) {
        const a = Math.floor(b);
        const h = a * h1 + h2;
        const k = a * k1 + k2;
        if (k > maxDen) break;
        h2 = h1;
        h1 = h;
        k2 = k1;
        k1 = k;
        if (Math.abs(value - h1 / k1) <= epsilon * value) break;
        const rem = b - a;
        if (rem === 0) break;
        b = 1 / rem;
    }
    return [h1, k1];
};

// Formats a duration in sixteenths (matching the header's L:1/16) as an integer
// or reduced fraction string for invisible alignment rests (e.g. 4 -> "4", 4/3 -> "4/3").
const formatAbcLength = sixteenths => {
    const [num, den] = toRational(sixteenths);
    if (den === 1) return num.toString();
    if (num === 1) return `1/${den}`;
    return `${num}/${den}`;
};

// Standard rest lengths in sixteenths (L:1/16) so integer alignment rests
// avoid unrepresentable durations (e.g. x5, x9, x10, x11, x13) in abcjs.
const STANDARD_REST_SIXTEENTHS = [16, 12, 8, 6, 4, 3, 2, 1];

// Separates nested note passages (two or more voiced entries before "one voice")
// so the outer note stays in the main voice while inner notes are emitted in side
// voices aligned with invisible rests. Single-voice passages are left untouched.
const splitNestedVoices = staging => {
    const out = [];
    let i = 0;
    while (i < staging.length) {
        if (!ABC_VOICE_MARKERS.has(staging[i])) {
            const len = abcEntryLength(staging[i]);
            out.push(...staging.slice(i, i + len));
            i += len;
            continue;
        }

        const start = i;
        const voices = [];
        while (i < staging.length && staging[i] !== "one voice") {
            const entry = staging[i];
            if (ABC_VOICE_MARKERS.has(entry)) {
                voices.push({ marker: entry, entries: [] });
                i++;
                continue;
            }
            const len = abcEntryLength(entry);
            voices[voices.length - 1].entries.push(...staging.slice(i, i + len));
            i += len;
        }
        const end = i < staging.length ? i + 1 : i;
        i = end;

        const voicesWithNotes = voices.filter(v => v.entries.some(Array.isArray));
        if (voicesWithNotes.length > 1) {
            out.push({ type: "nestedVoices", voices: voicesWithNotes.slice(0, -1) });
            out.push(...voicesWithNotes[voicesWithNotes.length - 1].entries);
        } else {
            out.push(...staging.slice(start, end));
        }
    }
    return out;
};

const getTupletTime = count => 2 ** Math.floor(Math.log2(Math.max(2, count)));

// A tuplet note is written as the value it rounds down to but sounds shorter, in the ratio its
// (n:t header states.
const tupletSixteenthsOf = note => {
    const count = note[NOTATIONTUPLETVALUE][0];
    const written = sixteenthsOf(note[NOTATIONROUNDDOWN], note[NOTATIONDOTCOUNT] || 0);
    return (written * getTupletTime(count)) / count;
};

// A note's length in sixteenths, the unit the header's L:1/16 counts in. The same
// arithmetic convertDuration() reduces to a fraction, kept as a number so that
// measures can be counted off.
const sixteenthsOf = (duration, dotCount = 0) => {
    const value = Number(duration);
    if (!Number.isFinite(value) || value <= 0) return 0;
    return (16 * (2 ** (dotCount + 1) - 1)) / (value * 2 ** dotCount);
};

const convertDuration = function (duration, dotCount = 0) {
    if (isNaN(Number(duration))) return duration.toString();

    let num = 16 * (2 ** (dotCount + 1) - 1);
    let den = Number(duration) * 2 ** dotCount;

    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    const d = gcd(Math.abs(num), Math.abs(den));
    num /= d;
    den /= d;

    if (den === 1) return num.toString();
    if (num === 1) return `1/${den}`;
    return `${num}/${den}`;
};

const lilypondDurationToWholeNotes = duration => {
    let wholeNotes = 0;
    for (const token of String(duration).trim().split(/\s+/)) {
        // A pickup with no note value of its own is staged as a fraction of a whole note.
        const fraction = /^1\*(\d+)\/(\d+)$/.exec(token);
        if (fraction !== null) {
            wholeNotes += Number(fraction[1]) / Number(fraction[2]);
            continue;
        }
        const match = /^(\d+)(\.*)$/.exec(token);
        if (match === null || Number(match[1]) === 0) return NaN;
        wholeNotes += (1 / Number(match[1])) * (2 - 1 / Math.pow(2, match[2].length));
    }
    return wholeNotes;
};

class AbcExporter {
    constructor(logo, turtle, keySignature, voiceId = "") {
        this.logo = logo;
        this.turtle = turtle;
        this.keySignature = keySignature;
        this.voiceId = voiceId;
        const staged = (logo.notation.notationStaging[turtle] || []).map(row => {
            const tuplet = Array.isArray(row) ? row[NOTATIONTUPLETVALUE] : null;
            if (!Array.isArray(tuplet)) return row;
            // durationToNoteValue caps the rounded-down value at 128, so a note
            // shorter than a 128th would sound too long under its tuplet header.
            // Keep the header and write the shorter value it needs. A tuplet
            // ABC cannot write goes plain at its exact length instead, since
            // plainUnwritableTuplets would cap it at a 128th the same way.
            const exactDuration = tuplet[0] * tuplet[1];
            if (!Number.isFinite(exactDuration) || exactDuration <= 0) return row;
            const unwritable =
                !Number.isInteger(tuplet[0]) || tuplet[0] <= 1 || tuplet[0] > ABC_MAX_TUPLET;
            if (!unwritable) {
                const written = tuplet[1] * getTupletTime(tuplet[0]);
                if (written <= 128 || written <= row[NOTATIONROUNDDOWN]) return row;
                const shorter = row.slice();
                shorter[NOTATIONROUNDDOWN] = written;
                return shorter;
            }
            if (exactDuration <= 128) return row;
            const plainNote = row.slice();
            plainNote[NOTATIONDURATION] = exactDuration;
            plainNote[NOTATIONDOTCOUNT] = 0;
            plainNote[NOTATIONTUPLETVALUE] = null;
            return plainNote;
        });
        this.staging = splitNestedVoices(plainUnwritableTuplets(staged, ABC_MAX_TUPLET));
        // With nested forevers, only the innermost one ever repeats, and a
        // forever with no notes after it has nothing to repeat. Scan inside
        // nested voice records too so moving "begin repeat" there doesn't drop it.
        let repeatCandidate = null;
        let hasNoteAfterRepeat = false;
        const scanRepeat = (entries, makeRef) => {
            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                if (entry === "begin repeat") {
                    repeatCandidate = makeRef(i);
                    hasNoteAfterRepeat = false;
                } else if (Array.isArray(entry)) {
                    hasNoteAfterRepeat = true;
                } else if (entry && entry.type === "nestedVoices") {
                    for (let vIdx = 0; vIdx < entry.voices.length; vIdx++) {
                        scanRepeat(entry.voices[vIdx].entries, j => ({
                            topIndex: i,
                            voiceIndex: vIdx,
                            entryIndex: j
                        }));
                    }
                }
                // What follows one of these is its text, or its key and mode, whatever it says.
                if (entry === "key") i += 2;
                if (entry === "markup" || entry === "markdown") i++;
            }
        };
        scanRepeat(this.staging, i => ({ topIndex: i, voiceIndex: -1, entryIndex: -1 }));
        this.repeatStart = hasNoteAfterRepeat ? repeatCandidate : null;
        this.repeatVoice = null;
        this.repeatStartTotal = null;
        this.voiceRepeatStarted = new Set();
        this._currentRepeatContext = { topIndex: -1, voiceIndex: -1 };
        this.hasNestedVoices = this.staging.some(entry => entry && entry.type === "nestedVoices");

        this.parts = [];
        this.voiceParts = this.hasNestedVoices ? { 0: this.parts } : null;
        this.voiceOrder = this.hasNestedVoices ? [0] : null;
        this.counter = 0;
        // Sixteenths written since the last meter, and how many of them make a
        // measure. The header opens in M:C, which is 4/4.
        this.sixteenths = 0;
        this.totalSixteenths = 0;
        this.measureSixteenths = 16;
        this.articulationDepth = 0;
        this.harmonicsDepth = 0;
        this.lastNoteStart = null;
        this.pendingAnnotations = [];
        this.prefixStart = null;
        this.queueSlur = 0;
        this.activeVoice = 0;
        this.voiceStates = {};
        this.pickupDuration = null;
        this.pickupOffset = null;
        this.firstMeasure = true;
        this.lastBarSixteenths = null;
        this.currentMeterField = null;
        this.meterHistory = [];
        this.meterHistoryIndex = 0;

        const { field: keyField, alterations: keyAlterations } = abcKeySignature(keySignature);
        this.keyField = keyField;
        this.keyAlterations = keyAlterations;
        // The voice's K: field: the key it starts in, or one set before its first note.
        this.startKeyField = keyField;
        this.startKeyAlterations = { ...keyAlterations };
        this.hasNotes = false;
        this.accidentalsInForce = {};
        this.pitchesInDoubt = new Set();
        this.roundedFrequencyWarnings = [];
    }

    /**
     * A note block inside a note block sounds a second voice. Those voices
     * belong to this turtle, so their ids are built from the turtle's own, and
     * 0 is the turtle's main voice. Without an id, the bare numbers are used.
     *
     * @param {number} n - the staged voice, or 0 to return to the main one.
     * @returns {string} an inline ABC voice field.
     */
    __voiceField(n) {
        if (this.voiceId === "") {
            return "[V:" + (n === 0 ? 1 : n) + "]";
        }

        return "[V:" + this.voiceId + (n === 0 ? "" : "v" + n) + "]";
    }

    __voiceHeader(n) {
        if (this.voiceId === "") {
            return "V:" + (n === 0 ? 1 : n);
        }

        return "V:" + this.voiceId + (n === 0 ? "" : "v" + n);
    }

    __voiceChanged(n = 0, suppressPendingMeter = false) {
        if (this.voiceStates) {
            const outgoing = {
                sixteenths: this.sixteenths,
                totalSixteenths: this.totalSixteenths,
                measureSixteenths: this.measureSixteenths,
                pickupDuration: this.pickupDuration,
                firstMeasure: this.firstMeasure,
                lastBarSixteenths: this.lastBarSixteenths,
                meterHistoryIndex: this.meterHistoryIndex
            };
            if (this.hasNestedVoices) {
                outgoing.counter = this.counter;
                outgoing.lastNoteStart = this.lastNoteStart;
                outgoing.prefixStart = this.prefixStart;
                outgoing.pendingAnnotations = this.pendingAnnotations;
                outgoing.queueSlur = this.queueSlur;
                outgoing.keyField = this.keyField;
                outgoing.keyAlterations = this.keyAlterations;
                outgoing.accidentalsInForce = this.accidentalsInForce;
                outgoing.pitchesInDoubt = this.pitchesInDoubt;
                this.voiceParts[this.activeVoice] = this.parts;
            }
            this.voiceStates[this.activeVoice] = outgoing;
            this.activeVoice = n;
            const isNew = !(this.activeVoice in this.voiceStates);
            const state = this.voiceStates[this.activeVoice] || {
                sixteenths: 0,
                totalSixteenths: 0,
                measureSixteenths: suppressPendingMeter ? 16 : this.measureSixteenths,
                pickupDuration:
                    this.pickupOffset !== null ? this.pickupOffset : this.pickupDuration,
                firstMeasure: true,
                lastBarSixteenths: null,
                pendingMeter: suppressPendingMeter ? null : this.currentMeterField,
                meterHistoryIndex: suppressPendingMeter ? 0 : this.meterHistory.length,
                counter: 0,
                lastNoteStart: null,
                prefixStart: null,
                pendingAnnotations: [],
                queueSlur: 0,
                keyField: this.startKeyField,
                keyAlterations: { ...this.startKeyAlterations },
                accidentalsInForce: {},
                pitchesInDoubt: new Set()
            };
            if (this.hasNestedVoices) {
                if (!this.voiceOrder.includes(this.activeVoice)) {
                    this.voiceOrder.push(this.activeVoice);
                }
                this.parts = this.voiceParts[this.activeVoice] || [];
                this.voiceParts[this.activeVoice] = this.parts;
                this.counter = state.counter ?? 0;
                this.lastNoteStart = state.lastNoteStart ?? null;
                this.prefixStart = state.prefixStart ?? null;
                this.pendingAnnotations = state.pendingAnnotations || [];
                this.queueSlur = state.queueSlur ?? 0;
                this.keyField = state.keyField ?? this.startKeyField;
                this.keyAlterations = state.keyAlterations || { ...this.startKeyAlterations };
                this.accidentalsInForce = state.accidentalsInForce || {};
                this.pitchesInDoubt = state.pitchesInDoubt || new Set();
            }
            if (suppressPendingMeter) {
                if (state.preMeter) {
                    this.sixteenths = state.preMeter.sixteenths;
                    this.measureSixteenths = state.preMeter.measureSixteenths;
                    this.pickupDuration = state.preMeter.pickupDuration;
                    this.lastBarSixteenths = state.preMeter.lastBarSixteenths;
                    delete state.preMeter;
                } else {
                    this.sixteenths = state.sixteenths;
                    this.measureSixteenths = state.measureSixteenths;
                    this.pickupDuration = state.pickupDuration;
                    this.lastBarSixteenths = state.lastBarSixteenths;
                }
                delete state.pendingMeter;
                this.totalSixteenths = state.totalSixteenths || 0;
                this.firstMeasure = state.firstMeasure;
                this.meterHistoryIndex = state.meterHistoryIndex ?? 0;
            } else {
                this.sixteenths = state.sixteenths;
                this.totalSixteenths = state.totalSixteenths || 0;
                this.measureSixteenths = state.measureSixteenths;
                this.pickupDuration = state.pickupDuration;
                this.firstMeasure = state.firstMeasure;
                this.lastBarSixteenths = state.lastBarSixteenths;
                delete state.preMeter;

                if (state.pendingMeter) {
                    this.__pushField(state.pendingMeter, !this.hasNestedVoices);
                    delete state.pendingMeter;
                    this.meterHistoryIndex = this.meterHistory.length;
                } else {
                    this.meterHistoryIndex = state.meterHistoryIndex ?? this.meterHistory.length;
                }
            }
            if (isNew && !this.hasNestedVoices) {
                this.pitchesInDoubt = new Set(Object.keys(this.accidentalsInForce));
            }
        }
        if (!this.hasNestedVoices) {
            this.pitchesInDoubt = new Set(Object.keys(this.accidentalsInForce));
        }
    }

    __toKeyedABCnote(staged) {
        const letter = staged[1].toUpperCase();
        const symbols = Array.from(staged[2] + staged[4]);
        const courtesy = symbols.includes("♮");
        const alteration = courtesy
            ? 0
            : symbols.reduce((sum, symbol) => sum + ACCIDENTAL_ALTERATIONS[symbol], 0);

        if (!(alteration in ALTERATION_ACCIDENTALS)) {
            return null;
        }

        const octave = parseInt(staged[3], 10);
        const pitch = letter + octave;
        let accidental = "";
        if (
            courtesy ||
            alteration !== this.keyAlterations[letter] ||
            this.pitchesInDoubt.has(pitch) ||
            (this.accidentalsInForce[pitch] !== undefined &&
                this.accidentalsInForce[pitch] !== alteration)
        ) {
            accidental = ALTERATION_ACCIDENTALS[alteration] ?? "";
            this.accidentalsInForce[pitch] = alteration;
            this.pitchesInDoubt.delete(pitch);
        }

        return (
            accidental +
            (octave >= 5
                ? letter.toLowerCase() + "'".repeat(octave - 5)
                : letter + ",".repeat(4 - octave))
        );
    }

    __toABCnote(note) {
        if (note === "R" || note === "r") return "z";

        if (typeof note === "number") {
            const pitchObj = frequencyToPitch(note);
            const cents = Number(pitchObj[2]);
            if (Number.isFinite(cents) && Math.abs(cents) >= 0.5) {
                const sign = cents > 0 ? "+" : "";
                this.roundedFrequencyWarnings.push(
                    `${note} Hz was rounded to ${pitchObj[0]}${pitchObj[1]} (${sign}${cents.toFixed(1)} cents)`
                );
            }
            note = pitchObj[0] + pitchObj[1];
        }

        const staged = String(note).match(STAGED_PITCH_PATTERN);
        const keyed = staged === null ? null : this.__toKeyedABCnote(staged);
        if (keyed !== null) {
            return keyed;
        }

        const pitchMatch = note.match(PITCH_ACCIDENTAL_PATTERN);
        const accidentalSymbols = pitchMatch ? pitchMatch[2] : "";
        const accidental = accidentalSymbols
            ? Array.from(accidentalSymbols)
                  .map(symbol => ACCIDENTAL_MAP[symbol])
                  .join("")
            : "";
        if (accidentalSymbols) {
            note = note.replace(accidentalSymbols, "");
        }

        const match = note.match(/-?\d+$/);
        const octave = match ? parseInt(match[0], 10) : null;
        if (octave !== null && OCTAVE_NOTATION_MAP[octave] !== undefined) {
            note = note.replace(/-?\d+$/, OCTAVE_NOTATION_MAP[octave]);
        }

        if (octave !== null) {
            return accidental + (octave >= 5 ? note.toLowerCase() : note.toUpperCase());
        } else {
            return (
                accidental +
                (note.includes("'") || note === "" ? note.toLowerCase() : note.toUpperCase())
            );
        }
    }

    // Whether the music so far, or up to the given point, ends exactly on a barline.
    // Counted from the last meter rather than note to note, so a note that runs over a
    // barline costs that one barline and leaves every later one where it belongs.
    __onBarline(sixteenths = this.sixteenths) {
        if (this.measureSixteenths <= 0 || sixteenths <= 0) return false;
        if (this.pickupDuration !== null && this.pickupDuration > 0) {
            if (this.pickupDuration - sixteenths > 1e-6) return false;
            const into = (sixteenths - this.pickupDuration) % this.measureSixteenths;
            return into < 1e-6 || this.measureSixteenths - into < 1e-6;
        }
        const into = sixteenths % this.measureSixteenths;
        return into < 1e-6 || this.measureSixteenths - into < 1e-6;
    }

    __beginNote() {
        this.lastNoteStart = this.parts.length;
        this.prefixStart = null;
        if (this.queueSlur > 0) {
            this.parts.push("(".repeat(this.queueSlur));
            this.queueSlur = 0;
        }
        this.parts.push(...this.pendingAnnotations);
        this.pendingAnnotations = [];
    }

    __pushPrefix(decoration) {
        if (this.prefixStart === null) {
            this.prefixStart = this.parts.length;
        }
        this.parts.push(decoration);
    }

    __pushField(field, ownLine = false) {
        const at = this.prefixStart === null ? this.parts.length : this.prefixStart;
        const written = this.parts.slice(0, at).join("");
        const insert =
            ownLine && written !== "" && !written.endsWith("\n") ? ["\n", field] : [field];
        this.parts.splice(at, 0, ...insert);
        if (this.prefixStart !== null) {
            this.prefixStart += insert.length;
        }
    }

    __pushBarLine() {
        if (this.lastBarSixteenths !== null && this.lastBarSixteenths === this.sixteenths) {
            return;
        }
        const at = this.prefixStart === null ? this.parts.length : this.prefixStart;
        const written = this.parts.slice(0, at).join("");
        const trimmed = written.trimEnd();
        if (trimmed.endsWith("|") || trimmed.endsWith("|:") || trimmed.endsWith(":|")) {
            this.lastBarSixteenths = this.sixteenths;
            return;
        }
        this.parts.splice(at, 0, "| ");
        this.lastBarSixteenths = this.sixteenths;
        if (this.prefixStart !== null) {
            this.prefixStart += 1;
        }
    }

    /**
     * The marks written before a note. A rest isn't played, so it has none.
     *
     * @param {Array} pitches - the note's pitches, ["R"] for a rest.
     * @param {boolean} staccato
     * @returns {string}
     */
    __decorations(pitches, staccato) {
        if (pitches[0] === "R") return "";

        return (
            (this.articulationDepth > 0 ? "!accent!" : "") +
            (this.harmonicsDepth > 0 ? "!open!" : "") +
            (staccato ? "." : "")
        );
    }

    /**
     * Whether the tie staged at index i is next to a rest. A tie joins two notes, so such a
     * tie isn't written.
     * @param {number} i - index of the tie in the staging
     * @returns {boolean}
     */
    __tieTouchesRest(i) {
        const isRest = entry =>
            Array.isArray(entry) && !entry[NOTATIONNOTE].some(pitch => pitch !== "R");
        let before = i - 1;
        while (before >= 0 && !Array.isArray(this.staging[before])) before--;
        let after = i + 1;
        while (after < this.staging.length && !Array.isArray(this.staging[after])) after++;
        return isRest(this.staging[before]) || isRest(this.staging[after]);
    }

    __chordHasPitch(i, chordId) {
        const hasPitch = entry => {
            const note = entry[NOTATIONNOTE];
            if (typeof note === "string") {
                return note !== "" && note !== "R" && note !== "r";
            }
            return Array.isArray(note) && note.some(pitch => pitch !== "R" && pitch !== "r");
        };
        for (
            let j = i;
            j >= 0 &&
            Array.isArray(this.staging[j]) &&
            this.staging[j][NOTATIONINSIDECHORD] === chordId;
            j--
        ) {
            if (hasPitch(this.staging[j])) return true;
        }
        for (
            let j = i + 1;
            j < this.staging.length &&
            Array.isArray(this.staging[j]) &&
            this.staging[j][NOTATIONINSIDECHORD] === chordId;
            j++
        ) {
            if (hasPitch(this.staging[j])) return true;
        }
        return false;
    }

    processStringMarker(obj, i) {
        switch (obj) {
            case "break":
                if (
                    !this.hasNestedVoices &&
                    i > 0 &&
                    this.parts.join("") !== "" &&
                    !this.parts.join("").endsWith("\n")
                ) {
                    this.parts.push("\n");
                }
                this.counter = 0;
                break;
            case "begin articulation":
                this.articulationDepth++;
                break;
            case "end articulation":
                this.articulationDepth = Math.max(0, this.articulationDepth - 1);
                break;
            case "begin harmonics":
                this.harmonicsDepth++;
                break;
            case "end harmonics":
                this.harmonicsDepth = Math.max(0, this.harmonicsDepth - 1);
                break;
            case "begin crescendo":
                this.__pushPrefix("!<(!");
                break;
            case "end crescendo":
                this.__pushPrefix("!<)!");
                break;
            case "begin decrescendo":
                this.__pushPrefix("!>(!");
                break;
            case "end decrescendo":
                this.__pushPrefix("!>)!");
                break;
            case "begin slur":
                this.queueSlur++;
                break;
            case "begin repeat": {
                const repeat = this.repeatStart;
                const ctx = this._currentRepeatContext;
                const isRepeatStart =
                    repeat !== null &&
                    ctx.voiceIndex === repeat.voiceIndex &&
                    (ctx.voiceIndex === -1
                        ? i === repeat.topIndex
                        : ctx.topIndex === repeat.topIndex && i === repeat.entryIndex);
                if (isRepeatStart) {
                    const at = this.prefixStart === null ? this.parts.length : this.prefixStart;
                    let replaced = false;
                    for (let p = at - 1; p >= 0 && p >= at - 2; p--) {
                        if (this.parts[p] === "| ") {
                            this.parts[p] = "|: ";
                            replaced = true;
                            break;
                        }
                    }
                    if (!replaced) {
                        this.parts.splice(at, 0, "|: ");
                        if (this.prefixStart !== null) {
                            this.prefixStart += 1;
                        }
                    }
                    this.lastBarSixteenths = this.sixteenths;
                    this.repeatVoice = this.activeVoice;
                    if (this.activeVoice === 0) {
                        this.repeatStartTotal = this.totalSixteenths;
                    }
                }
                break;
            }
            case "end slur":
                if (this.queueSlur > 0) {
                    // No note since the slur began, so there is nothing to slur.
                    this.queueSlur--;
                } else if (this.parts.length > 0 && this.parts[this.parts.length - 1] === "| ") {
                    if (this.parts.length > 1 && this.parts[this.parts.length - 2].endsWith(" ")) {
                        const last = this.parts[this.parts.length - 2];
                        this.parts[this.parts.length - 2] = last.slice(0, -1) + ") ";
                    } else {
                        this.parts.splice(this.parts.length - 1, 0, ")");
                    }
                } else if (
                    this.parts.length > 0 &&
                    this.parts[this.parts.length - 1].endsWith(" ")
                ) {
                    const last = this.parts[this.parts.length - 1];
                    this.parts[this.parts.length - 1] = last.slice(0, -1) + ") ";
                } else {
                    this.parts.push(")");
                }
                break;
            case "tie":
                if (this.__tieTouchesRest(i)) {
                    break;
                }
                if (this.parts.length > 0 && this.parts[this.parts.length - 1] === "| ") {
                    if (this.parts.length > 1 && this.parts[this.parts.length - 2].endsWith(" ")) {
                        const last = this.parts[this.parts.length - 2];
                        this.parts[this.parts.length - 2] = last.slice(0, -1) + "- ";
                    } else {
                        this.parts.splice(this.parts.length - 1, 0, "-");
                    }
                } else if (
                    this.parts.length > 0 &&
                    this.parts[this.parts.length - 1].endsWith(" ")
                ) {
                    const last = this.parts[this.parts.length - 1];
                    this.parts[this.parts.length - 1] = last.slice(0, -1) + "- ";
                } else {
                    this.parts.push("-");
                }
                break;
            case "meter":
                if (Number(this.staging[i + 1]) > 0 && Number(this.staging[i + 2]) > 0) {
                    const num = Number(this.staging[i + 1]);
                    const den = Number(this.staging[i + 2]);
                    const newMeasureSixteenths = (num * 16) / den;
                    const meterField = this.hasNestedVoices
                        ? `[M:${num}/${den}]`
                        : `M:${num}/${den}\n`;
                    this.currentMeterField = meterField;
                    this.meterHistory.push({
                        type: "meter",
                        atTotal: this.totalSixteenths,
                        field: meterField,
                        measureSixteenths: newMeasureSixteenths
                    });
                    this.meterHistoryIndex = this.meterHistory.length;

                    // A meter arriving part way through a measure still closes it.
                    if (this.sixteenths > 0) this.__pushBarLine();
                    this.__pushField(meterField, !this.hasNestedVoices);
                    this.counter = 0;
                    this.measureSixteenths = newMeasureSixteenths;
                    this.sixteenths = 0;
                    this.pickupDuration = null;
                    this.pickupOffset = null;
                    this.lastBarSixteenths = null;

                    if (this.voiceStates) {
                        for (const v of Object.keys(this.voiceStates)) {
                            const state = this.voiceStates[v];
                            if (String(v) !== String(this.activeVoice) && !state.preMeter) {
                                state.preMeter = {
                                    sixteenths: state.sixteenths,
                                    measureSixteenths: state.measureSixteenths,
                                    pickupDuration: state.pickupDuration,
                                    lastBarSixteenths: state.lastBarSixteenths
                                };
                            }
                            state.sixteenths = 0;
                            state.measureSixteenths = newMeasureSixteenths;
                            state.pickupDuration = null;
                            state.lastBarSixteenths = null;
                            if (String(v) !== String(this.activeVoice)) {
                                state.pendingMeter = meterField;
                            }
                        }
                    }
                }
                i += 2;
                break;
            case "tempo": {
                // abcjs truncates decimal Q: values during playback.
                const bpm = Math.round(Number(this.staging[i + 1]));
                const lengths = lilypondDurationToAbcLengths(this.staging[i + 2]);
                if (lengths !== null && Number.isFinite(bpm) && bpm > 0) {
                    this.__pushField(`[Q:${lengths}=${bpm}]`);
                }
                i += 2;
                break;
            }
            case "pickup": {
                const pickupWhole = lilypondDurationToWholeNotes(this.staging[i + 1]);
                if (this.firstMeasure && pickupWhole > 0) {
                    const pickup16ths = pickupWhole * 16;
                    if (pickup16ths < this.measureSixteenths) {
                        this.pickupDuration = pickup16ths;
                        this.pickupOffset = pickup16ths;
                        this.meterHistory.push({
                            type: "pickup",
                            atTotal: this.totalSixteenths,
                            pickupDuration: pickup16ths
                        });
                        this.meterHistoryIndex = this.meterHistory.length;
                        if (this.voiceStates) {
                            for (const v of Object.keys(this.voiceStates)) {
                                this.voiceStates[v].pickupDuration = pickup16ths;
                            }
                        }
                    }
                }
                i += 1;
                break;
            }
            case "key": {
                const changed = abcKeySignature(`${this.staging[i + 1]} ${this.staging[i + 2]}`);
                if (changed.field !== this.keyField) {
                    if (this.hasNotes) {
                        // A key change on a barline belongs to the measure after it.
                        if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
                        this.__pushField(`[K:${changed.field}]`);
                    } else {
                        this.startKeyField = changed.field;
                        this.startKeyAlterations = { ...changed.alterations };
                    }
                    this.keyField = changed.field;
                    this.keyAlterations = changed.alterations;
                }
                i += 2;
                break;
            }
            case "markup":
            case "markdown": {
                const text = this.staging[i + 1];
                if (text !== undefined) {
                    const annotation = abcAnnotation(text, obj === "markup" ? "^" : "_");
                    if (this.lastNoteStart === null) {
                        this.pendingAnnotations.push(annotation);
                    } else {
                        // Step past it so a second text on the same note follows the first.
                        this.parts.splice(this.lastNoteStart, 0, annotation);
                        this.lastNoteStart++;
                        if (this.prefixStart !== null) {
                            this.prefixStart++;
                        }
                    }
                }
                i += 1;
                break;
            }
            case "swing":
                this.pendingAnnotations.push(abcAnnotation("swing", "^"));
                break;
            case "voice one":
                if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
                this.__pushField(this.__voiceField(1));
                this.__voiceChanged(1);
                break;
            case "voice two":
                if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
                this.__pushField(this.__voiceField(2));
                this.__voiceChanged(2);
                break;
            case "voice three":
                if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
                this.__pushField(this.__voiceField(3));
                this.__voiceChanged(3);
                break;
            case "voice four":
                if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
                this.__pushField(this.__voiceField(4));
                this.__voiceChanged(4);
                break;
            case "one voice":
                if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
                this.__pushField(this.__voiceField(0));
                this.__voiceChanged(0);
                break;
            default:
                break;
        }
        return i;
    }

    processTupletNotes(i, count) {
        let j = 0;
        let k = 0;
        let activeChordId = 0;

        const closesTupletChord = (startIndex, chordId, tupletValue) => {
            let peek = startIndex + 1;
            while (peek < this.staging.length && typeof this.staging[peek] === "string") {
                if (!INLINE_TUPLET_MARKERS.has(this.staging[peek])) break;
                peek +=
                    this.staging[peek] === "markup" || this.staging[peek] === "markdown" ? 2 : 1;
            }
            const nextNote = this.staging[peek];
            return (
                !Array.isArray(nextNote) ||
                !isSameTuplet(nextNote[NOTATIONTUPLETVALUE], tupletValue) ||
                nextNote[NOTATIONINSIDECHORD] !== chordId
            );
        };

        const emitTupletDuration = entry => {
            if (entry[NOTATIONROUNDDOWN] === null || entry[NOTATIONROUNDDOWN] === undefined) {
                return;
            }
            this.parts.push(
                convertDuration(entry[NOTATIONROUNDDOWN], entry[NOTATIONDOTCOUNT] || 0)
            );
            if (Array.isArray(entry[NOTATIONTUPLETVALUE])) {
                const len = tupletSixteenthsOf(entry);
                this.sixteenths += len;
                this.totalSixteenths += len;
            }
        };

        while (k < count && i + j < this.staging.length) {
            const tupletNotes = this.staging[i + j];

            if (typeof tupletNotes === "string") {
                j = this.processStringMarker(tupletNotes, i + j) - i + 1;
                continue;
            }

            const rawNote = tupletNotes[NOTATIONNOTE];
            const isChordContinuation =
                activeChordId > 0 && tupletNotes[NOTATIONINSIDECHORD] === activeChordId;
            let noteList = rawNote;
            if (typeof rawNote === "string") {
                noteList = rawNote === "" ? [] : [rawNote];
            } else if (!Array.isArray(rawNote) && !isChordContinuation) {
                noteList = [];
            }

            if (Array.isArray(noteList)) {
                // A staged note with no pitches is silence for its duration, the same as
                // one staged as ["R"]. Without this the note is left out and its duration
                // runs on from the note before it, as in "G44".
                let pitches = noteList.length > 0 ? noteList : ["R"];
                if (pitches.length > 1) {
                    const pitched = pitches.filter(pitch => pitch !== "R" && pitch !== "r");
                    pitches = pitched.length > 0 ? pitched : ["R"];
                }
                const chordId = tupletNotes[NOTATIONINSIDECHORD];
                const inChord = chordId > 0;
                const restInChord =
                    inChord &&
                    pitches.every(pitch => pitch === "R" || pitch === "r") &&
                    this.__chordHasPitch(i + j, chordId);

                if (!inChord || activeChordId !== chordId) {
                    if (k > 0) {
                        this.lastNoteStart = this.parts.length;
                    }
                    this.prefixStart = null;
                    if (this.queueSlur > 0) {
                        this.parts.push("(".repeat(this.queueSlur));
                        this.queueSlur = 0;
                    }
                    if (this.pendingAnnotations.length > 0) {
                        this.parts.push(...this.pendingAnnotations);
                        this.pendingAnnotations = [];
                    }
                    this.parts.push(this.__decorations(pitches, tupletNotes[NOTATIONSTACCATO]));
                    if (inChord || pitches.length > 1) {
                        this.parts.push("[");
                    }
                    activeChordId = inChord ? chordId : 0;
                }

                if (!restInChord) {
                    for (let ii = 0; ii < pitches.length; ii++) {
                        this.parts.push(this.__toABCnote(pitches[ii]));
                    }
                }

                const closesChord =
                    !inChord || closesTupletChord(i + j, chordId, tupletNotes[NOTATIONTUPLETVALUE]);

                if (closesChord) {
                    if (inChord || pitches.length > 1) {
                        this.parts.push("]");
                    }
                    emitTupletDuration(tupletNotes);
                    activeChordId = 0;
                    k++;
                }
            } else if (isChordContinuation) {
                if (closesTupletChord(i + j, activeChordId, tupletNotes[NOTATIONTUPLETVALUE])) {
                    this.parts.push("]");
                    emitTupletDuration(tupletNotes);
                    activeChordId = 0;
                    k++;
                }
            }
            j++;
        }

        return j;
    }

    processNoteArray(obj, i) {
        this.firstMeasure = false;
        this.hasNotes = true;
        const inChordContinuation =
            obj[NOTATIONTUPLETVALUE] === null &&
            obj[NOTATIONINSIDECHORD] > 0 &&
            i > 0 &&
            Array.isArray(this.staging[i - 1]) &&
            this.staging[i - 1][NOTATIONTUPLETVALUE] === null &&
            this.staging[i - 1][NOTATIONINSIDECHORD] === obj[NOTATIONINSIDECHORD];

        // Through __pushBarLine so the barline lands before any decoration already
        // waiting for this note, rather than between the decoration and the note.
        if (!inChordContinuation && this.__onBarline()) {
            this.__pushBarLine();
        }
        if (
            !this.hasNestedVoices &&
            this.counter % 8 === 0 &&
            this.counter > 0 &&
            !inChordContinuation
        ) {
            this.parts.push("\n");
        }
        if (!inChordContinuation) {
            this.counter += 1;
        }

        const rawObjNote = obj[NOTATIONNOTE];
        let notes = [];
        if (typeof rawObjNote === "string") {
            notes = rawObjNote === "" ? [] : [rawObjNote];
        } else if (Array.isArray(rawObjNote)) {
            notes = rawObjNote;
        }
        if (notes.length === 0) {
            notes = ["R"];
        }
        if (notes.length > 1) {
            const pitched = notes.filter(pitch => pitch !== "R" && pitch !== "r");
            notes = pitched.length > 0 ? pitched : ["R"];
        }

        let incompleteTuplet = 0;
        let skipSpace = false;

        if (obj[NOTATIONTUPLETVALUE] !== null) {
            let j = 1;
            let k = 1;
            let end = this.sixteenths + tupletSixteenthsOf(obj);
            let prevChordId = obj[NOTATIONINSIDECHORD];
            while (k < obj[NOTATIONTUPLETVALUE][0]) {
                if (i + j >= this.staging.length) {
                    incompleteTuplet = k;
                    break;
                }

                const nextEntry = this.staging[i + j];
                if (typeof nextEntry === "string") {
                    if (!INLINE_TUPLET_MARKERS.has(nextEntry)) {
                        incompleteTuplet = k;
                        break;
                    }
                    j += nextEntry === "markup" || nextEntry === "markdown" ? 2 : 1;
                    continue;
                }

                if (
                    !Array.isArray(nextEntry) ||
                    !isSameTuplet(nextEntry[NOTATIONTUPLETVALUE], obj[NOTATIONTUPLETVALUE])
                ) {
                    incompleteTuplet = k;
                    break;
                }

                if (
                    nextEntry[NOTATIONINSIDECHORD] > 0 &&
                    nextEntry[NOTATIONINSIDECHORD] === prevChordId
                ) {
                    j++;
                } else if (this.__onBarline(end)) {
                    // The barline goes between two groups, not inside one.
                    incompleteTuplet = k;
                    break;
                } else {
                    end += tupletSixteenthsOf(nextEntry);
                    prevChordId = nextEntry[NOTATIONINSIDECHORD];
                    j++;
                    k++;
                }
            }
        }

        if (obj[NOTATIONTUPLETVALUE] !== null) {
            const inTuplet = obj[NOTATIONTUPLETVALUE][0];
            const count = incompleteTuplet === 0 ? inTuplet : incompleteTuplet;

            this.__beginNote();
            this.parts.push(
                "(" +
                    inTuplet +
                    ":" +
                    getTupletTime(inTuplet) +
                    (count === inTuplet ? "" : ":" + count)
            );

            i += Math.max(1, this.processTupletNotes(i, count)) - 1;
        } else {
            if (obj[NOTATIONINSIDECHORD] <= 0) {
                this.__beginNote();
                this.parts.push(this.__decorations(notes, obj[NOTATIONSTACCATO]));

                if (notes.length > 1) {
                    this.parts.push("[");
                }

                for (let ii = 0; ii < notes.length; ii++) {
                    this.parts.push(this.__toABCnote(notes[ii]));
                }

                if (notes.length > 1) {
                    this.parts.push("]");
                }

                this.parts.push(convertDuration(obj[NOTATIONDURATION], obj[NOTATIONDOTCOUNT]));
                const len = sixteenthsOf(obj[NOTATIONDURATION], obj[NOTATIONDOTCOUNT]);
                this.sixteenths += len;
                this.totalSixteenths += len;
            }

            if (obj[NOTATIONINSIDECHORD] > 0) {
                if (!inChordContinuation) {
                    this.__beginNote();
                    this.parts.push(this.__decorations(notes, obj[NOTATIONSTACCATO]));
                    this.parts.push("[");
                }

                const closesChord =
                    i === this.staging.length - 1 ||
                    !Array.isArray(this.staging[i + 1]) ||
                    this.staging[i + 1][NOTATIONTUPLETVALUE] !== null ||
                    this.staging[i + 1][NOTATIONINSIDECHORD] !== obj[NOTATIONINSIDECHORD];
                const restInChord =
                    (notes[0] === "R" || notes[0] === "r") &&
                    this.__chordHasPitch(i, obj[NOTATIONINSIDECHORD]);

                if (
                    !restInChord &&
                    !((rawObjNote === null || rawObjNote === undefined) && inChordContinuation)
                ) {
                    this.parts.push(this.__toABCnote(notes[0]));
                }

                if (closesChord) {
                    this.parts.push("]");
                    this.parts.push(convertDuration(obj[NOTATIONDURATION], obj[NOTATIONDOTCOUNT]));
                    const len = sixteenthsOf(obj[NOTATIONDURATION], obj[NOTATIONDOTCOUNT]);
                    this.sixteenths += len;
                    this.totalSixteenths += len;
                } else if (restInChord) {
                    skipSpace = true;
                }
            }
        }

        if (!skipSpace) {
            this.parts.push(" ");
        }

        return i;
    }

    __shouldEmitSideRepeatStart() {
        return (
            this.hasNestedVoices &&
            this.repeatStart !== null &&
            this.repeatVoice === 0 &&
            this.repeatStartTotal !== null &&
            this.activeVoice !== 0 &&
            !this.voiceRepeatStarted.has(this.activeVoice) &&
            Math.abs(this.totalSixteenths - this.repeatStartTotal) <= 1e-6
        );
    }

    __emitSideRepeatStart() {
        const at = this.prefixStart === null ? this.parts.length : this.prefixStart;
        if (at > 0 && this.parts[at - 1] === "| ") {
            this.parts[at - 1] = "|: ";
        } else {
            this.parts.splice(at, 0, "|: ");
            if (this.prefixStart !== null) {
                this.prefixStart += 1;
            }
        }
        this.lastBarSixteenths = this.sixteenths;
        this.voiceRepeatStarted.add(this.activeVoice);
    }

    __emitAlignmentRest(targetTotal) {
        const startIdx = this.meterHistoryIndex ?? 0;
        const changes = [];
        let latestMissedMeter = null;
        let missedPickup = null;
        let nextIdx = startIdx;
        for (let idx = startIdx; idx < this.meterHistory.length; idx++) {
            const m = this.meterHistory[idx];
            if (m.atTotal < this.totalSixteenths - 1e-6) {
                if (m.type === "pickup") {
                    missedPickup = m.pickupDuration;
                } else {
                    latestMissedMeter = m;
                    missedPickup = null;
                }
                nextIdx = idx + 1;
            } else if (m.atTotal <= targetTotal + 1e-6) {
                changes.push({ change: m, idx });
            }
        }
        this.meterHistoryIndex = nextIdx;
        const hasBoundaryMeter =
            changes.length > 0 &&
            changes[0].change.type !== "pickup" &&
            changes[0].change.atTotal <= this.totalSixteenths + 1e-6;
        const writeRest = len => {
            if (len <= 1e-6) return;
            if (this.__onBarline() && this.sixteenths > 0) this.__pushBarLine();
            const [num, den] = toRational(len);
            if (den === 1) {
                let rem = num;
                while (rem > 0) {
                    const unit = STANDARD_REST_SIXTEENTHS.find(u => u <= rem);
                    this.parts.push(`x${unit} `);
                    rem -= unit;
                }
            } else {
                this.parts.push(`x${formatAbcLength(len)} `);
            }
            this.sixteenths += num / den;
            this.totalSixteenths += num / den;
        };
        // Split rests at a top-level Forever start so side voices open |: at the
        // exact same beat as the main voice.
        const writeRestWithRepeat = endTotal => {
            if (this.__shouldEmitSideRepeatStart()) {
                this.__emitSideRepeatStart();
            }
            if (
                this.hasNestedVoices &&
                this.repeatStart !== null &&
                this.repeatVoice === 0 &&
                this.repeatStartTotal !== null &&
                this.activeVoice !== 0 &&
                !this.voiceRepeatStarted.has(this.activeVoice) &&
                this.totalSixteenths < this.repeatStartTotal - 1e-6 &&
                endTotal >= this.repeatStartTotal - 1e-6
            ) {
                writeRest(this.repeatStartTotal - this.totalSixteenths);
                this.__emitSideRepeatStart();
            }
            writeRest(endTotal - this.totalSixteenths);
            if (this.__shouldEmitSideRepeatStart()) {
                this.__emitSideRepeatStart();
            }
        };
        if (latestMissedMeter !== null && !hasBoundaryMeter) {
            if (this.sixteenths > 0) this.__pushBarLine();
            this.__pushField(latestMissedMeter.field, !this.hasNestedVoices);
            this.measureSixteenths = latestMissedMeter.measureSixteenths;
            this.sixteenths = 0;
            this.pickupDuration = missedPickup;
            this.pickupOffset = null;
            this.lastBarSixteenths = null;
        } else if (missedPickup !== null && !hasBoundaryMeter) {
            this.pickupDuration = missedPickup;
        }
        for (const { change, idx } of changes) {
            writeRestWithRepeat(change.atTotal);
            if (change.type === "pickup") {
                this.pickupDuration = change.pickupDuration;
            } else {
                if (this.sixteenths > 0) this.__pushBarLine();
                this.__pushField(change.field, !this.hasNestedVoices);
                this.measureSixteenths = change.measureSixteenths;
                this.sixteenths = 0;
                this.pickupDuration = null;
                this.pickupOffset = null;
                this.lastBarSixteenths = null;
            }
            this.meterHistoryIndex = idx + 1;
        }
        writeRestWithRepeat(targetTotal);
    }

    processNestedVoices(voices, topIndex) {
        const passageStart = this.totalSixteenths;
        const savedMainVoice = this.activeVoice;
        const savedStaging = this.staging;
        const savedRepeatContext = this._currentRepeatContext;
        const passageBaseNums = new Set(voices.map(v => ABC_VOICE_MARKER_NUMBER[v.marker]));
        const usedInPassage = new Set();
        const resolvedVoices = new Map();
        // Mirrors Singer's nestedNoteTime so interleaved depths start where the
        // runtime starts each group (truncating deeper offsets when a shallower
        // depth plays).
        const nestedNoteTime = [];

        const voiceEndTotal = voiceNum => {
            if (voiceNum === this.activeVoice) return this.totalSixteenths;
            const state = this.voiceStates[voiceNum];
            return state ? state.totalSixteenths || 0 : 0;
        };

        const allocateSideVoice = (marker, targetTotal) => {
            if (resolvedVoices.has(marker)) {
                const cached = resolvedVoices.get(marker);
                if (voiceEndTotal(cached) <= targetTotal + 1e-6) {
                    return cached;
                }
            }
            const preferred = ABC_VOICE_MARKER_NUMBER[marker];
            if (
                preferred !== savedMainVoice &&
                !usedInPassage.has(preferred) &&
                voiceEndTotal(preferred) <= targetTotal + 1e-6
            ) {
                resolvedVoices.set(marker, preferred);
                usedInPassage.add(preferred);
                return preferred;
            }
            let candidate = preferred + 1;
            while (true) {
                if (
                    candidate !== savedMainVoice &&
                    !usedInPassage.has(candidate) &&
                    !passageBaseNums.has(candidate) &&
                    voiceEndTotal(candidate) <= targetTotal + 1e-6
                ) {
                    resolvedVoices.set(marker, candidate);
                    usedInPassage.add(candidate);
                    return candidate;
                }
                candidate += 1;
            }
        };

        // Process in strict staging order so stateful markers (articulation,
        // harmonics, etc.) apply only to the groups they wrap. Each voice writes
        // into its own buffer and is emitted once as a standalone V: section at
        // the end of process(), preventing abcjs from scrambling inline [V:]
        // continuations across interleaved depths or passage boundaries.
        for (let vIdx = 0; vIdx < voices.length; vIdx++) {
            const { marker, entries } = voices[vIdx];
            const depth = ABC_VOICE_MARKER_NUMBER[marker] - 1;
            const nestedStart = nestedNoteTime
                .slice(0, depth + 1)
                .reduce((sum, time) => sum + (time ?? 0), 0);
            const targetTotal = passageStart + nestedStart;
            const voiceNum = allocateSideVoice(marker, targetTotal);
            if (this.activeVoice !== voiceNum) {
                const existingTotal = voiceEndTotal(voiceNum);
                const needsAlignment = targetTotal - existingTotal > 1e-6;
                this.__voiceChanged(voiceNum, needsAlignment);
                if (needsAlignment) {
                    this.__emitAlignmentRest(targetTotal);
                }
            } else if (targetTotal - this.totalSixteenths > 1e-6) {
                this.__emitAlignmentRest(targetTotal);
            }
            if (this.__shouldEmitSideRepeatStart()) {
                this.__emitSideRepeatStart();
            }

            const groupStart = this.totalSixteenths;
            this.staging = entries;
            this._currentRepeatContext = { topIndex, voiceIndex: vIdx };
            for (let j = 0; j < entries.length; j++) {
                const entry = entries[j];
                if (typeof entry === "string") {
                    j = this.processStringMarker(entry, j);
                } else if (Array.isArray(entry)) {
                    j = this.processNoteArray(entry, j);
                }
            }
            nestedNoteTime.length = depth + 1;
            nestedNoteTime[depth] =
                (nestedNoteTime[depth] ?? 0) + (this.totalSixteenths - groupStart);
        }

        this.staging = savedStaging;
        this._currentRepeatContext = savedRepeatContext;
        this.__voiceChanged(savedMainVoice);
    }

    process() {
        for (let i = 0; i < this.staging.length; i++) {
            const obj = this.staging[i];
            if (typeof obj === "string") {
                i = this.processStringMarker(obj, i);
            } else if (Array.isArray(obj)) {
                i = this.processNoteArray(obj, i);
            } else if (obj && obj.type === "nestedVoices") {
                this.processNestedVoices(obj.voices, i);
            }
        }
        if (this.hasNestedVoices) {
            // Save the final active voice state before finalizing every voice buffer.
            this.voiceStates[this.activeVoice] = {
                ...this.voiceStates[this.activeVoice],
                sixteenths: this.sixteenths,
                totalSixteenths: this.totalSixteenths,
                measureSixteenths: this.measureSixteenths,
                pickupDuration: this.pickupDuration,
                firstMeasure: this.firstMeasure,
                lastBarSixteenths: this.lastBarSixteenths,
                meterHistoryIndex: this.meterHistoryIndex
            };
            this.voiceParts[this.activeVoice] = this.parts;

            const repeatTarget = this.repeatVoice ?? 0;
            const loopEndTotal =
                this.repeatStart !== null && repeatTarget === 0
                    ? (this.voiceStates[0]?.totalSixteenths ?? 0)
                    : null;
            for (const v of this.voiceOrder) {
                const state = this.voiceStates[v];
                const buf = this.voiceParts[v] || [];
                this.parts = buf;
                this.activeVoice = v;
                const repeatThisVoice =
                    this.repeatStart !== null &&
                    (v === repeatTarget || (repeatTarget === 0 && this.voiceRepeatStarted.has(v)));
                const needsTrailingPad =
                    repeatThisVoice &&
                    v !== 0 &&
                    loopEndTotal !== null &&
                    loopEndTotal - (state.totalSixteenths || 0) > 1e-6;
                const meterSnapshot = needsTrailingPad && state.preMeter ? state.preMeter : state;
                this.sixteenths = meterSnapshot.sixteenths;
                this.totalSixteenths = state.totalSixteenths || 0;
                this.measureSixteenths = meterSnapshot.measureSixteenths;
                this.pickupDuration = meterSnapshot.pickupDuration;
                this.firstMeasure = state.firstMeasure;
                this.lastBarSixteenths = meterSnapshot.lastBarSixteenths;
                this.meterHistoryIndex = state.meterHistoryIndex ?? 0;
                this.prefixStart = null;
                if (needsTrailingPad) {
                    this.__emitAlignmentRest(loopEndTotal);
                }
                if (this.__onBarline() && this.sixteenths > 0) {
                    this.__pushBarLine();
                }
                if (repeatThisVoice) {
                    if (this.parts.length > 0 && this.parts[this.parts.length - 1] === "| ") {
                        this.parts[this.parts.length - 1] = ":|";
                    } else {
                        this.parts.push(":|");
                    }
                }
            }

            let output = (this.voiceParts[0] || []).join("");
            for (const v of this.voiceOrder) {
                if (v === 0) continue;
                const body = (this.voiceParts[v] || []).join("");
                if (body === "") continue;
                if (output !== "" && !output.endsWith("\n")) {
                    output += "\n";
                }
                output += `${this.__voiceHeader(v)}\nK:${this.startKeyField}\n${body}`;
            }
            this.logo.notationNotes[this.turtle] = output;
            return;
        }
        if (this.__onBarline() && this.sixteenths > 0) {
            this.__pushBarLine();
        }
        if (this.repeatStart !== null) {
            if (this.parts.length > 0 && this.parts[this.parts.length - 1] === "| ") {
                this.parts[this.parts.length - 1] = ":|";
            } else {
                this.parts.push(":|");
            }
        }
        this.logo.notationNotes[this.turtle] = this.parts.join("");
    }
}

/**
 * Processes musical notes and converts them into ABC notation format.
 * @param {object} logo - The logo object containing notationNotes to update.
 * @param {string} turtle - The identifier for the turtle.
 * @param {string} [keySignature] - the key the turtle starts in, e.g. "G major". Staged
 *   pitches are absolute, so accidentals are written against it until a staged key change.
 * @param {string} [voiceId] - the ABC voice these notes belong to. Staged voice
 *   changes are written inside it, so they cannot move notes to another turtle.
 * @returns {string} the voice's K: field: the starting key, or a key set before its
 *   first note.
 */
const processABCNotes = function (
    logo,
    turtle,
    keySignature = "C major",
    voiceId = "",
    warningCollector = null
) {
    const exporter = new AbcExporter(logo, turtle, keySignature, voiceId);
    exporter.process();
    if (warningCollector !== null) {
        warningCollector.push(...exporter.roundedFrequencyWarnings);
    }
    return exporter.startKeyField;
};

/**
 * Generates ABC notation output based on the notation staging for each turtle in the activity.
 * @param {object} activity - The activity object containing logo and notation information.
 * @returns {string} The generated ABC notation output.
 */
const saveAbcOutput = function (activity) {
    activity.logo.notation?.collapseForeverLoops?.();
    const outputParts = [getABCHeader(activity.planet?.getCurrentProjectName?.())];
    const roundedFrequencyWarnings = [];
    let atLineStart = true;
    let voice = 0;

    for (const t in activity.logo.notation.notationStaging) {
        // A turtle that staged only fields, a meter say, has notation to write
        // but no music, and an empty voice is worse than none.
        const staged = activity.logo.notation.notationStaging[t] || [];
        if (!staged.some(entry => Array.isArray(entry))) {
            continue;
        }

        voice += 1;
        const voiceId = "t" + voice;
        // Every turtle starts a run in C major (Singer.reset()); its staged key changes
        // follow. The turtle's keySignature is the key it ended in.
        const keyField = processABCNotes(
            activity.logo,
            t,
            "C major",
            voiceId,
            roundedFrequencyWarnings
        );
        const notes = activity.logo.notationNotes[t];
        // A V: or K: field is only a field at the start of a line.
        if (!atLineStart) {
            outputParts.push("\n");
        }
        // Without a V: field every turtle lands in one voice, one after another.
        outputParts.push("V:" + voiceId + "\n");
        outputParts.push("K:" + keyField + "\n");
        outputParts.push(notes);
        atLineStart = notes === "" || notes.endsWith("\n");
    }

    const uniqueWarnings = [...new Set(roundedFrequencyWarnings)];
    for (const warning of uniqueWarnings) {
        outputParts.push(
            `% WARNING: Music Blocks ${warning}; the cents offset was not exported.\n`
        );
    }
    outputParts.push("\n");
    activity.logo.notationOutput = outputParts.join("");
    activity.logo.abcExportWarnings = uniqueWarnings;
    return activity.logo.notationOutput;
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        getABCHeader,
        processABCNotes,
        saveAbcOutput,
        abcKeySignature,
        ACCIDENTAL_MAP,
        OCTAVE_NOTATION_MAP,
        AbcExporter
    };
}

if (typeof window !== "undefined") {
    window.saveAbcOutput = saveAbcOutput;
    window.processABCNotes = processABCNotes;
    window.getABCHeader = getABCHeader;
}
