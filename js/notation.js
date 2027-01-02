/**
 * @file This contains the encapsulation related to notations (used for lilypond, abc, etc/).
 * @author Walter Bender
 *
 * @copyright 2014-2021 Walter Bender
 * @copyright 2020 Anindya Kundu
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of
 * the The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

/* global

   _, durationToNoteValue, last, getDrumSymbol, toFixed2,
   convertFactor, rationalToFraction, buildScale, getCurrentEDO, isEquallyTempered
 */

/*
   Global locations
    js/utils/utils.js
        _, last, toFixed2, rationalToFraction
    js/utils/musicutils.js
        durationToNoteValue, getDrumSymbol, convertFactor
 */

/* exported Notation */

/**
 * Class for managing notations (used for lilypond, abc, etc).
 *
 * @class
 * @classdesc This is the prototype that encapsulates the string arrays (in JSON format) that
 * store relevant information about the notations for exporting to lilypond, abc, etc. Also
 * contains the methods to modify them.
 */
class Notation {
    /**
     * @constructor
     * @param {Object} logo - object of Logo
     */
    constructor(activity) {
        this.activity = activity;

        // _notationStaging is used to aggregate all of the notes played in a performance
        this._notationStaging = {};
        this._notationDrumStaging = {};
        // _markup is used to aggregate markup for individual notes
        this._markup = {};
        // _pickup is used to manage the specification of a pickup
        this._pickupPOW2 = {};
        this._pickupPoint = {};
        // Tuning active when each staged note row was recorded.
        this._noteTemperaments = new WeakMap();
    }

    /*
    =======================================================
     Setters, Getters
    =======================================================
     */

    /**
     * @param {Object.<String[]>} notationStaging
     */
    set notationStaging(notationStaging) {
        this._notationStaging = notationStaging;
        // Text still waiting for a note belongs to the run that was staged before.
        this._markup = {};
    }

    /**
     * @returns {Object.<String[]>}
     */
    get notationStaging() {
        return this._notationStaging;
    }

    /**
     * @param {Object.<String[]>} notationDrumStaging
     */
    set notationDrumStaging(notationDrumStaging) {
        this._notationDrumStaging = notationDrumStaging;
    }

    /**
     * @returns {Object.<String[]>}
     */
    get notationDrumStaging() {
        return this._notationDrumStaging;
    }

    /**
     * @returns {Object.<Boolean>}
     */
    get pickupPOW2() {
        return this._pickupPOW2;
    }

    /**
     * @returns {Object.<Number>}
     */
    get pickupPoint() {
        return this._pickupPoint;
    }

    /*
    =======================================================
     Notation Utility
    =======================================================
     */

    /**
     * Sets aside what a turtle has notated so far and starts it empty, for
     * runs that only count or measure notes.
     *
     * @param turtle
     * @returns {Object} what was set aside, for restoreStaging.
     */
    setStagingAside(turtle) {
        const saved = {
            _notationStaging: this._notationStaging[turtle],
            _notationDrumStaging: this._notationDrumStaging[turtle],
            _markup: this._markup[turtle],
            _pickupPOW2: this._pickupPOW2[turtle],
            _pickupPoint: this._pickupPoint[turtle]
        };

        const temporary = [];
        this._notationStaging[turtle] = temporary;
        this._notationDrumStaging[turtle] = [];
        this._markup[turtle] = [];
        this._pickupPoint[turtle] = null;

        return { saved, temporary };
    }

    /**
     * Puts back what setStagingAside set aside, dropping anything notated since
     * except the key and tempo it ends with.
     *
     * @param turtle
     * @param {Object} aside - what setStagingAside returned.
     * @returns {void}
     */
    restoreStaging(turtle, { saved, temporary }) {
        // A turtle restarted in between has new staging, so its notation starts over.
        if (this._notationStaging[turtle] !== temporary) {
            this._markup[turtle] = [];
            return;
        }

        for (const store in saved) {
            if (saved[store] === undefined) {
                delete this[store][turtle];
            } else {
                this[store][turtle] = saved[store];
            }
        }

        // The meter is put back after a count, but a key or tempo set in it still plays.
        const settings = this._lastKeyAndTempo(temporary);
        if (settings.length > 0) {
            if (this._notationStaging[turtle] === undefined) {
                this._notationStaging[turtle] = [];
            }
            for (const [entry, first, second] of settings) {
                if (entry === "key") {
                    this.notationKey(turtle, first, second);
                } else {
                    this._notationStaging[turtle].push(entry, first, second);
                }
            }
        }
    }

    /**
     * Finds the last key and the last tempo in a staging list, in the order
     * they were notated.
     *
     * @param {Array} staging
     * @returns {Array} each as [entry, first argument, second argument].
     */
    _lastKeyAndTempo(staging) {
        // How many arguments follow each entry that takes any.
        const ARGUMENTS = { key: 2, tempo: 2, meter: 2, pickup: 1, markup: 1, markdown: 1 };
        const last = {};

        for (let i = 0; i < staging.length; i++) {
            const entry = staging[i];
            if (typeof entry !== "string" || !Object.hasOwn(ARGUMENTS, entry)) {
                continue;
            }
            if (entry === "key" || entry === "tempo") {
                last[entry] = { at: i, setting: staging.slice(i, i + 3) };
            }
            i += ARGUMENTS[entry];
        }

        return Object.values(last)
            .sort((a, b) => a.at - b.at)
            .map(({ setting }) => setting);
    }

    /**
     * Sets the notation markup.
     *
     * @param turtle
     * @param markup
     * @param {boolean} below
     * @returns {void}
     */
    _notationMarkup(turtle, markup, below) {
        if (below) {
            this._notationStaging[turtle].push("markdown", markup);
        } else {
            this._notationStaging[turtle].push("markup", markup);
        }

        this._pickupPoint[turtle] = null;
    }

    /**
     * Updates the music notation used for Lilypond output.
     *
     * @param note
     * @param {number} duration
     * @param turtle
     * @param insideChord
     * @param drum
     * @param {boolean} [continues=false] - true for the parts of a note written as several
     *     before its last, which carries its staccato
     * @returns {void}
     */
    doUpdateNotation(note, duration, turtle, insideChord, drum, continues = false) {
        const obj = durationToNoteValue(duration);

        const tur = this.activity.turtles.ithTurtle(turtle);
        const notatedDrums = [...drum].filter(
            name => !["noise1", "noise2", "noise3"].includes(name)
        );
        const isNotatedDrum = notatedDrums.length > 0;
        const instrumentName = tur.singer.instrumentNames?.length
            ? last(tur.singer.instrumentNames)
            : tur.singer.voices?.length
              ? last(tur.singer.voices)
              : "electronic synth";
        const row = [
            note,
            obj[0],
            obj[1],
            obj[2],
            obj[3],
            insideChord,
            !continues && tur.singer.staccato.length > 0 && last(tur.singer.staccato) > 0,
            isNotatedDrum ? notatedDrums : null,
            instrumentName
        ];
        this._notationStaging[turtle].push(row);
        this._noteTemperaments.set(row, this.activity?.logo?.synth?.inTemperament);

        // If an identifiable drum is specified, add the drum.
        // Otherwise (no drum, or noise), add a rest to the drum line.
        if (isNotatedDrum) {
            this._notationDrumStaging[turtle].push([
                [...new Set(notatedDrums.map(name => getDrumSymbol(name)))],
                obj[0],
                obj[1],
                obj[2],
                obj[3],
                insideChord,
                false
            ]);
        } else {
            this._notationDrumStaging[turtle].push([
                ["R"],
                obj[0],
                obj[1],
                obj[2],
                obj[3],
                insideChord,
                false
            ]);
        }

        this._pickupPoint[turtle] = null;

        if (typeof note === "object") {
            if (turtle in this._markup) {
                for (let i = 0; i < this._markup[turtle].length; i++) {
                    const markup = this._markup[turtle][i];
                    if (typeof markup === "number") {
                        // Hertz block
                        this._notationMarkup(turtle, toFixed2(markup), false);
                    } else if (markup.length > 0) {
                        // Print block
                        this._notationMarkup(turtle, markup, true);
                    }
                }
                this._markup[turtle] = [];
            }
        }
    }

    /**
     * Queues a markup so that it is attached to the next note staged by
     * doUpdateNotation.
     *
     * @param turtle
     * @param arg
     * @returns {void}
     */
    notationMarkup(turtle, arg) {
        if (turtle in this._markup) {
            this._markup[turtle].push(arg);
        } else {
            this._markup[turtle] = [arg];
        }
    }

    /**
     * Adds a voice if possible.
     *
     * @param turtle
     * @param {number} arg
     * @returns {void}
     */
    notationVoices(turtle, arg) {
        // Lilypond has four voice styles, so notes nested deeper share the last one.
        const markers = ["one voice", "voice one", "voice two", "voice three", "voice four"];
        const marker = markers[Math.min(arg, 4)];

        this._notationStaging[turtle].push(marker);
        // The drum staff has the same notes, so it needs the same voices.
        this._notationDrumStaging[turtle].push(marker);

        this._pickupPoint[turtle] = null;
    }

    /**
     * Sets the key and mode in the notation.
     *
     * @param turtle
     * @param key
     * @param mode
     * @returns {void}
     */
    notationKey(turtle, key, mode) {
        // A meter set after the key still goes before the pickup, so keep its place.
        this._notationStaging[turtle].push("key", key, mode);
    }

    /**
     * Sets the meter.
     *
     * @param turtle
     * @param count
     * @param value
     * @returns {void}
     */
    notationMeter(turtle, count, value) {
        if (this._pickupPoint[turtle] !== null) {
            // Lilypond prefers meter to be before partials.
            const d = this._notationStaging[turtle].length - this._pickupPoint[turtle];
            const pickup = [];

            for (let i = 0; i < d; i++) {
                pickup.push(this._notationStaging[turtle].pop());
            }

            this._notationStaging[turtle].push("meter", count, value);

            for (let i = 0; i < d; i++) {
                this._notationStaging[turtle].push(pickup.pop());
            }
        } else {
            this._notationStaging[turtle].push("meter", count, value);
        }

        this._pickupPoint[turtle] = null;
    }

    /**
     * Adds swing.
     *
     * @param turtle
     * @returns {void}
     */
    notationSwing(turtle) {
        this._notationStaging[turtle].push("swing");
    }

    /**
     * Sets the tempo.
     *
     * @param turtle
     * @param {number} bpm - number of beats per minute
     * @param beatValue
     * @returns {void}
     */
    notationTempo(turtle, bpm, beatValue) {
        const beat = convertFactor(beatValue);
        if (beat !== null) {
            this._notationStaging[turtle].push("tempo", bpm, beat);
        }
    }

    /**
     * Adds a pickup.
     *
     * @param turtle
     * @param {number} factor
     * @returns {void}
     */
    notationPickup(turtle, factor) {
        if (factor === 0) {
            return;
        }

        const pickupPoint = this._notationStaging[turtle].length;

        const beat = convertFactor(factor);
        if (beat !== null) {
            this._notationStaging[turtle].push("pickup", beat);
            this._pickupPOW2[turtle] = true;
        } else {
            // A length with no note value of its own, such as a triplet eighth, is staged as
            // Lilypond writes it: a fraction of a whole note, "1*1/12".
            const [numerator, denominator] = rationalToFraction(factor);
            this._notationStaging[turtle].push("pickup", `1*${numerator}/${denominator}`);
        }

        this._pickupPoint[turtle] = pickupPoint;
    }

    /**
     * Sets tuning as harmonic.
     *
     * @param turtle
     * @returns {void}
     */
    __notationHarmonic(turtle) {
        if (this._notationStaging[turtle] === undefined) {
            this._notationStaging[turtle] = [];
        }
        this._notationStaging[turtle].push("harmonic");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Adds a line break.
     *
     * @param turtle
     * @returns {void}
     */
    notationLineBreak(turtle) {
        // this._notationStaging[turtle].push('break');
        this._pickupPoint[turtle] = null;
    }

    /**
     * Begins the articulation of an instrument.
     *
     * @param turtle
     * @returns {void}
     */
    notationBeginArticulation(turtle) {
        this._notationStaging[turtle].push("begin articulation");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Ends articulation.
     *
     * @param turtle
     * @returns {void}
     */
    notationEndArticulation(turtle) {
        this._notationStaging[turtle].push("end articulation");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Begins a crescendo or descrendo.
     *
     * @param turtle
     * @param {number} factor - If more than 0, we have a crescendo
     * (otherwise, a decrescendo)
     * @returns {void}
     */
    notationBeginCrescendo(turtle, factor) {
        if (factor > 0) {
            this._notationStaging[turtle].push("begin crescendo");
        } else {
            this._notationStaging[turtle].push("begin decrescendo");
        }

        this._pickupPoint[turtle] = null;
    }

    /**
     * Ends a crescendo or descrendo.
     *
     * @param turtle
     * @param {number} factor - If more than 0, we have a crescendo
     * (otherwise, a decrescendo)
     * @returns {void}
     */
    notationEndCrescendo(turtle, factor) {
        if (factor > 0) {
            this._notationStaging[turtle].push("end crescendo");
        } else {
            this._notationStaging[turtle].push("end decrescendo");
        }

        this._pickupPoint[turtle] = null;
    }

    /**
     * Begins a slur.
     *
     * @param turtle
     * @returns {void}
     */
    notationBeginSlur(turtle) {
        this._notationStaging[turtle].push("begin slur");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Ends a slur.
     *
     * @param turtle
     * @returns {void}
     */
    notationEndSlur(turtle) {
        this._notationStaging[turtle].push("end slur");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Marks the start of a section that repeats forever. Nothing follows it,
     * so the repeat runs to the end of the voice. The drum staff is built
     * from the drum staging, so the marker goes there too.
     *
     * @param turtle
     * @returns {void}
     */
    notationBeginRepeat(turtle) {
        this._notationStaging[turtle].push("begin repeat");
        this._notationDrumStaging[turtle].push("begin repeat");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Marks the start of a forever loop whose passes are written out. Export
     * keeps the loop as a repeat when every pass is the same, and wraps the
     * written passes in a repeat when they change. The drum staff is built
     * from the drum staging, so the marker goes there too.
     *
     * @param turtle
     * @returns {void}
     */
    notationBeginForever(turtle) {
        this._notationStaging[turtle].push("begin forever");
        this._notationDrumStaging[turtle].push("begin forever");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Collapses forever loops whose written passes are all the same into a
     * repeat, leaving changing loops written out inside a repeat. A loop whose
     * drum staff changes is left written out too, so both staves keep the same
     * structure.
     *
     * @returns {void}
     */
    collapseForeverLoops() {
        const FOREVER_PASSES = 20;
        const ARGUMENTS = {
            key: 2,
            tempo: 2,
            meter: 2,
            pickup: 1,
            markup: 1,
            markdown: 1
        };
        const findMarkers = staging => {
            const markers = [];
            if (!Array.isArray(staging)) return markers;
            for (let i = 0; i < staging.length; i++) {
                const entry = staging[i];
                if (entry === "begin forever") markers.push(i);
                if (typeof entry === "string" && Object.hasOwn(ARGUMENTS, entry)) {
                    i += ARGUMENTS[entry];
                }
            }
            return markers;
        };
        const findLoopEnd = (staging, marker) => {
            const stack = [];
            const isSpan = entry => entry.startsWith("begin ") || entry.startsWith("end ");
            const readSpans = (start, end, beforeMarker) => {
                for (let i = start; i < end; i++) {
                    const entry = staging[i];
                    if (typeof entry !== "string") continue;
                    if (Object.hasOwn(ARGUMENTS, entry)) {
                        i += ARGUMENTS[entry];
                        continue;
                    }
                    if (!isSpan(entry)) continue;
                    const [edge, kind] = entry.split(" ");
                    if (edge === "begin") {
                        stack.push({ kind, beforeMarker });
                    } else {
                        const top = stack[stack.length - 1];
                        if (top && top.kind === kind) {
                            const popped = stack.pop();
                            if (popped.beforeMarker) return i;
                        }
                    }
                }
                return null;
            };
            readSpans(0, marker, true);
            const cleanup = readSpans(marker + 1, staging.length, false);
            return cleanup === null ? staging.length : cleanup;
        };
        const noteDuration = row => {
            const tuplet = row[3];
            if (Array.isArray(tuplet) && Number.isFinite(tuplet[0]) && Number.isFinite(tuplet[1])) {
                const denominator = tuplet[0] * tuplet[1];
                if (denominator > 0) return 1 / denominator;
            }
            const noteValue = row[1];
            if (!Number.isFinite(noteValue) || noteValue <= 0) return 0;
            const dotCount = Number.isFinite(row[2]) && row[2] >= 0 ? row[2] : 0;
            return (1 / noteValue) * (2 - 1 / Math.pow(2, dotCount));
        };
        const noteUnit = (row, start, end) => ({
            kind: "note",
            start,
            end,
            note: JSON.stringify(row[0]),
            duration: noteDuration(row),
            insideChord: row[5],
            staccato: row[6],
            extra: JSON.stringify(row.slice(7))
        });
        const unitKey = unit =>
            unit.kind === "note"
                ? JSON.stringify([
                      unit.note,
                      Math.round(unit.duration * 1e9) / 1e9,
                      unit.insideChord,
                      unit.staccato,
                      unit.extra
                  ])
                : unit.key;
        const normalize = (staging, marker, loopEnd) => {
            const units = [];
            let i = marker + 1;
            while (i < loopEnd) {
                const entry = staging[i];
                if (Array.isArray(entry)) {
                    units.push(noteUnit(entry, i, i + 1));
                    i++;
                    continue;
                }
                if (entry === "tie" && i + 1 < loopEnd && Array.isArray(staging[i + 1])) {
                    const previous = units[units.length - 1];
                    const next = staging[i + 1];
                    if (
                        previous &&
                        previous.kind === "note" &&
                        previous.note === JSON.stringify(next[0]) &&
                        previous.insideChord === next[5] &&
                        previous.extra === JSON.stringify(next.slice(7))
                    ) {
                        previous.duration += noteDuration(next);
                        previous.staccato = next[6];
                        previous.end = i + 2;
                        i += 2;
                        continue;
                    }
                }
                const argCount =
                    typeof entry === "string" && Object.hasOwn(ARGUMENTS, entry)
                        ? ARGUMENTS[entry]
                        : 0;
                const end = Math.min(loopEnd, i + 1 + argCount);
                units.push({
                    kind: "marker",
                    start: i,
                    end,
                    key: JSON.stringify(staging.slice(i, end))
                });
                i = end;
            }
            return units;
        };
        const analyze = (staging, marker) => {
            const loopEnd = findLoopEnd(staging, marker);
            const units = normalize(staging, marker, loopEnd);
            const length = units.length / FOREVER_PASSES;
            let same = units.length % FOREVER_PASSES === 0;
            if (same) {
                const first = JSON.stringify(units.slice(0, length).map(unitKey));
                for (let pass = 1; pass < FOREVER_PASSES; pass++) {
                    const start = pass * length;
                    if (JSON.stringify(units.slice(start, start + length).map(unitKey)) !== first) {
                        same = false;
                        break;
                    }
                }
            }
            return {
                same,
                loopEnd,
                firstPassEnd: same && length > 0 ? units[length].start : loopEnd
            };
        };
        const prepare = staging => {
            if (!Array.isArray(staging)) return null;
            const markers = findMarkers(staging);
            if (markers.length === 0) return null;
            for (let m = markers.length - 2; m >= 0; m--) staging.splice(markers[m], 1);
            const marker = markers[markers.length - 1] - (markers.length - 1);
            return { marker, ...analyze(staging, marker) };
        };
        const normalizeStaging = (staging, info, collapse) => {
            if (!info) return;
            staging[info.marker] = "begin repeat";
            if (collapse && info.firstPassEnd < info.loopEnd) {
                staging.splice(info.firstPassEnd, info.loopEnd - info.firstPassEnd);
            }
        };

        const turtles = new Set([
            ...Object.keys(this._notationStaging || {}),
            ...Object.keys(this._notationDrumStaging || {})
        ]);
        const entries = [];
        let collapse = true;
        for (const turtle of turtles) {
            const melody = this._notationStaging?.[turtle];
            const drums = this._notationDrumStaging?.[turtle];
            const melodyInfo = prepare(melody);
            const drumInfo = prepare(drums);
            if (!melodyInfo && !drumInfo) continue;
            if ((melodyInfo && !melodyInfo.same) || (drumInfo && !drumInfo.same)) {
                collapse = false;
            }
            entries.push({ melody, drums, melodyInfo, drumInfo });
        }
        if (entries.length === 0) return;
        for (const { melody, drums, melodyInfo, drumInfo } of entries) {
            normalizeStaging(melody, melodyInfo, collapse);
            normalizeStaging(drums, drumInfo, collapse);
        }
    }

    /**
     * Respells single chromatic notes outside the current key so their spelling
     * resolves toward the next pitch when it is a half step away: a rising note
     * keeps the letter of the scale note below it, and a falling note keeps the
     * letter of the scale note above it. Only 12-EDO names are changed, and
     * chords, drums, rests and notes that would need a triple accidental are
     * left alone.
     *
     * @returns {void}
     */
    respellChromaticNotes() {
        if (typeof buildScale !== "function") {
            return;
        }

        const isTwelveToneEqual = temperament => {
            if (!temperament) {
                return true;
            }
            if (typeof getCurrentEDO === "function" && getCurrentEDO(temperament) !== 12) {
                return false;
            }
            if (typeof isEquallyTempered === "function") {
                return isEquallyTempered(temperament);
            }
            return typeof temperament === "string" && temperament.startsWith("equal");
        };

        const LETTER_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
        const ACCIDENTAL_VALUES = {
            "#": 1,
            "♯": 1,
            "b": -1,
            "♭": -1,
            "x": 2,
            "𝄪": 2,
            "𝄫": -2,
            "♮": 0
        };
        const ACCIDENTAL_SYMBOLS = { "-2": "𝄫", "-1": "♭", "0": "", "1": "♯", "2": "𝄪" };
        const SKIP_ARGS = { key: 2, tempo: 2, meter: 2, pickup: 1, markup: 1, markdown: 1 };
        const VOICE_MARKERS = new Set([
            "one voice",
            "voice one",
            "voice two",
            "voice three",
            "voice four"
        ]);

        const parsePitch = (name, needOctave) => {
            if (typeof name !== "string") {
                return null;
            }
            const match = /^([A-Ga-g])([#b♯♭𝄪𝄫x♮]*)(-?\d+)?([#b♯♭𝄪𝄫x♮]*)$/u.exec(name);
            if (!match || (needOctave && match[3] === undefined)) {
                return null;
            }
            const letter = match[1].toUpperCase();
            let accidental = 0;
            for (const symbol of match[2] + match[4]) {
                const value = ACCIDENTAL_VALUES[symbol];
                if (value === undefined) {
                    return null;
                }
                accidental += value;
            }
            const natural = LETTER_SEMITONES[letter];
            if (!needOctave) {
                return { letter, offset: natural + accidental };
            }
            const octave = Number(match[3]);
            const height = octave * 12 + natural + accidental;
            return {
                letter,
                accidental,
                octave,
                height,
                pitchClass: ((height % 12) + 12) % 12
            };
        };

        for (const turtle of Object.keys(this._notationStaging || {})) {
            const staging = this._notationStaging[turtle];
            if (!Array.isArray(staging)) {
                continue;
            }

            // Look ahead once per note to the next different single pitch. Repeated
            // notes and tied pieces share the same target. Printed text staged after
            // a directive is not a voice boundary even when it matches a marker.
            const isDirectiveArg = new Array(staging.length).fill(false);
            for (let i = 0; i < staging.length; i++) {
                const entry = staging[i];
                if (typeof entry === "string" && Object.hasOwn(SKIP_ARGS, entry)) {
                    for (let j = 1; j <= SKIP_ARGS[entry] && i + j < staging.length; j++) {
                        isDirectiveArg[i + j] = true;
                    }
                    i += SKIP_ARGS[entry];
                }
            }
            const nextHeights = new Array(staging.length).fill(null);
            let nextHeight = null;
            let nextDifferentAfterNext = null;
            for (let i = staging.length - 1; i >= 0; i--) {
                const entry = staging[i];
                if (typeof entry === "string") {
                    if (!isDirectiveArg[i] && VOICE_MARKERS.has(entry)) {
                        nextHeight = null;
                        nextDifferentAfterNext = null;
                    }
                    continue;
                }
                if (!Array.isArray(entry) || !Array.isArray(entry[0])) {
                    continue;
                }
                const notes = entry[0];
                if (notes.length === 1) {
                    if (notes[0] === "R") {
                        continue;
                    }
                    const parsed = parsePitch(notes[0], true);
                    if (parsed) {
                        const nextDifferent =
                            nextHeight === null || nextHeight === parsed.height
                                ? nextDifferentAfterNext
                                : nextHeight;
                        nextHeights[i] = nextDifferent;
                        nextHeight = parsed.height;
                        nextDifferentAfterNext = nextDifferent;
                    } else {
                        nextHeight = null;
                        nextDifferentAfterNext = null;
                    }
                } else {
                    nextHeight = null;
                    nextDifferentAfterNext = null;
                }
            }

            // Tied notes share one spelling group, even when a key change sits between
            // the endpoints. Markers between a tie and its next endpoint do not split it.
            const groups = [];
            const groupAt = new Map();
            let previousGroup = null;
            let pendingTie = false;
            for (let i = 0; i < staging.length; i++) {
                const entry = staging[i];
                if (typeof entry === "string") {
                    if (entry === "tie") {
                        pendingTie = true;
                    } else if (Object.hasOwn(SKIP_ARGS, entry)) {
                        i += SKIP_ARGS[entry];
                    }
                    continue;
                }
                if (!Array.isArray(entry) || !Array.isArray(entry[0])) {
                    continue;
                }
                const notes = entry[0];
                if (notes.length !== 1 || notes[0] === "R") {
                    previousGroup = null;
                    pendingTie = false;
                    continue;
                }
                const parsed = parsePitch(notes[0], true);
                if (!parsed || Math.abs(parsed.accidental) > 2) {
                    previousGroup = null;
                    pendingTie = false;
                    continue;
                }
                let group;
                if (pendingTie && previousGroup && previousGroup.height === parsed.height) {
                    group = previousGroup;
                    group.indices.push(i);
                } else {
                    group = { indices: [i], height: parsed.height };
                    groups.push(group);
                }
                groupAt.set(i, group);
                previousGroup = group;
                pendingTie = false;
            }

            let keySignature = "C major";
            const scaleCache = new Map();
            for (let i = 0; i < staging.length; i++) {
                const entry = staging[i];
                if (typeof entry === "string") {
                    if (
                        entry === "key" &&
                        typeof staging[i + 1] === "string" &&
                        typeof staging[i + 2] === "string"
                    ) {
                        keySignature = `${staging[i + 1]} ${staging[i + 2]}`;
                    }
                    if (Object.hasOwn(SKIP_ARGS, entry)) {
                        i += SKIP_ARGS[entry];
                    }
                    continue;
                }
                if (!Array.isArray(entry) || !Array.isArray(entry[0])) {
                    continue;
                }
                const group = groupAt.get(i);
                if (!group || group.indices[0] !== i) {
                    continue;
                }

                // Eligibility comes from the tuning each note was staged under, so a
                // temperament change after playing cannot rewrite earlier notes.
                const eligible = group.indices.every(index => {
                    const row = staging[index];
                    const temperament = this._noteTemperaments?.has(row)
                        ? this._noteTemperaments.get(row)
                        : this.activity?.logo?.synth?.inTemperament;
                    return isTwelveToneEqual(temperament);
                });
                if (!eligible) {
                    continue;
                }

                const notes = entry[0];
                const parsed = parsePitch(notes[0], true);
                if (!parsed || Math.abs(parsed.accidental) > 2) {
                    continue;
                }
                let spelling = notes[0];
                const nextPitch = nextHeights[i];

                if (nextPitch !== null && Math.abs(nextPitch - parsed.height) === 1) {
                    let scale = scaleCache.get(keySignature);
                    if (scale === undefined) {
                        const scaleNames = buildScale(keySignature, 12)?.[0];
                        const degrees = Array.isArray(scaleNames)
                            ? scaleNames
                                  .slice(0, -1)
                                  .map(name => parsePitch(name, false))
                                  .filter(degree => degree !== null)
                            : [];
                        const pitchClasses = new Set(
                            degrees.map(degree => ((degree.offset % 12) + 12) % 12)
                        );
                        scale = { degrees, pitchClasses };
                        scaleCache.set(keySignature, scale);
                    }

                    if (scale.degrees.length > 0 && !scale.pitchClasses.has(parsed.pitchClass)) {
                        let below = null;
                        let above = null;
                        for (const degree of scale.degrees) {
                            for (
                                let octave = parsed.octave - 2;
                                octave <= parsed.octave + 2;
                                octave++
                            ) {
                                const height = octave * 12 + degree.offset;
                                if (height < parsed.height && (!below || height > below.height)) {
                                    below = { letter: degree.letter, height };
                                } else if (
                                    height > parsed.height &&
                                    (!above || height < above.height)
                                ) {
                                    above = { letter: degree.letter, height };
                                }
                            }
                        }
                        if (below && above) {
                            const letter = nextPitch > parsed.height ? below.letter : above.letter;
                            let accidental =
                                (((parsed.height - LETTER_SEMITONES[letter]) % 12) + 12) % 12;
                            if (accidental > 6) {
                                accidental -= 12;
                            }
                            if (Math.abs(accidental) <= 2) {
                                const octave =
                                    (parsed.height - LETTER_SEMITONES[letter] - accidental) / 12;
                                spelling = `${letter}${ACCIDENTAL_SYMBOLS[String(accidental)]}${octave}`;
                            }
                        }
                    }
                }

                for (const index of group.indices) {
                    const groupNotes = staging[index][0];
                    if (groupNotes[0] !== spelling) {
                        groupNotes[0] = spelling;
                    }
                }
            }
        }
    }

    /**
     * Adds a tie.
     *
     * @param turtle
     * @returns {void}
     */
    notationInsertTie(turtle) {
        this._notationStaging[turtle].push("tie");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Ties the last drum to the next one. A note without a drum is a rest on the
     * drum staff, and rests aren't tied.
     *
     * @param turtle
     * @returns {void}
     */
    notationInsertDrumTie(turtle) {
        const staging = this._notationDrumStaging[turtle];
        if (last(staging)[0][0] !== "R") {
            staging.push("tie");
        }
    }

    /**
     * Removes the last tie.
     *
     * @param turtle
     * @returns {void}
     */
    notationRemoveTie(turtle) {
        this._notationStaging[turtle].pop();
        this._pickupPoint[turtle] = null;
    }

    /**
     * Begins harmonics.
     *
     * @param turtle
     * @returns {void}
     */
    notationBeginHarmonics(turtle) {
        this._notationStaging[turtle].push("begin harmonics");
        this._pickupPoint[turtle] = null;
    }

    /**
     * Ends harmonics.
     *
     * @param turtle
     * @returns {void}
     */
    notationEndHarmonics(turtle) {
        this._notationStaging[turtle].push("end harmonics");
        this._pickupPoint[turtle] = null;
    }
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = Notation;
}
