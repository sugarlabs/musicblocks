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
   convertFactor, rationalToFraction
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
        this._notationStaging[turtle].push([
            note,
            obj[0],
            obj[1],
            obj[2],
            obj[3],
            insideChord,
            !continues && tur.singer.staccato.length > 0 && last(tur.singer.staccato) > 0,
            isNotatedDrum ? notatedDrums : null,
            instrumentName
        ]);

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
     * keeps the loop as a repeat when every pass is the same, and as explicit
     * passes when they change. The drum staff is built from the drum staging,
     * so the marker goes there too.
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
     * repeat, leaving changing loops written out. A loop whose drum staff
     * changes is left written out too, so both staves keep the same structure.
     *
     * @returns {void}
     */
    collapseForeverLoops() {
        const FOREVER_PASSES = 20;
        const findMarkers = staging => {
            const markers = [];
            if (!Array.isArray(staging)) return markers;
            for (let i = 0; i < staging.length; i++) {
                const entry = staging[i];
                if (entry === "begin forever") markers.push(i);
                if (entry === "markup" || entry === "markdown") {
                    i++;
                } else if (entry === "key") {
                    i += 2;
                }
            }
            return markers;
        };
        const analyze = (staging, markers) => {
            const marker = markers[markers.length - 1];
            const rest = staging.length - marker - 1;
            if (rest % FOREVER_PASSES !== 0) return { same: false, length: 0 };
            const length = rest / FOREVER_PASSES;
            const first = JSON.stringify(staging.slice(marker + 1, marker + 1 + length));
            for (let pass = 1; pass < FOREVER_PASSES; pass++) {
                const start = marker + 1 + pass * length;
                if (JSON.stringify(staging.slice(start, start + length)) !== first) {
                    return { same: false, length };
                }
            }
            return { same: true, length };
        };
        const normalize = (staging, markers, collapse, length) => {
            for (let m = markers.length - 2; m >= 0; m--) staging.splice(markers[m], 1);
            const marker = markers[markers.length - 1] - (markers.length - 1);
            if (!collapse) {
                staging.splice(marker, 1);
                return;
            }
            staging[marker] = "begin repeat";
            if (length > 0) staging.splice(marker + 1 + length, (FOREVER_PASSES - 1) * length);
        };

        const turtles = new Set([
            ...Object.keys(this._notationStaging || {}),
            ...Object.keys(this._notationDrumStaging || {})
        ]);
        for (const turtle of turtles) {
            const melody = this._notationStaging?.[turtle];
            const drums = this._notationDrumStaging?.[turtle];
            const melodyMarkers = findMarkers(melody);
            const drumMarkers = findMarkers(drums);
            if (melodyMarkers.length === 0 && drumMarkers.length === 0) continue;
            const melodyInfo = melodyMarkers.length ? analyze(melody, melodyMarkers) : null;
            const drumInfo = drumMarkers.length ? analyze(drums, drumMarkers) : null;
            const collapse = (!melodyInfo || melodyInfo.same) && (!drumInfo || drumInfo.same);
            if (melodyInfo) normalize(melody, melodyMarkers, collapse, melodyInfo.length);
            if (drumInfo) normalize(drums, drumMarkers, collapse, drumInfo.length);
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
