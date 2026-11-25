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
        this._notationStaging[turtle].push("key", key, mode);
        this._pickupPoint[turtle] = null;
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

        // Lilypond partial must be a combination of powers of two.
        const beat = convertFactor(factor);
        let obj;
        if (beat !== null) {
            this._notationStaging[turtle].push("pickup", beat);
            this._pickupPOW2[turtle] = true;
        } else {
            obj = rationalToFraction(1 - factor);
            for (let i = 0; i < obj[0]; i++) {
                this.activity.logo.updateNotation(["R"], obj[1], turtle, false, "");
            }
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
     * Stages tied drums as a single hit on the first note's beat with the
     * combined duration and deduplicated drum list for LilyPond and MusicXML.
     *
     * @param {number} turtle - Index of the active turtle.
     * @param {number|null} firstStagingStart - Index in _notationStaging where the first note began.
     * @param {number|null} firstDrumStagingStart - Index in _notationDrumStaging where the first note began.
     * @param {string[]} drums - Combined drum patch names from both tied notes.
     * @param {number} combinedDuration - Total reciprocal duration of the tied pair.
     * @returns {void}
     */
    stageTiedDrums(turtle, firstStagingStart, firstDrumStagingStart, drums, combinedDuration) {
        const notatedDrums = [
            ...new Set(drums.filter(name => !["noise1", "noise2", "noise3"].includes(name)))
        ];
        if (notatedDrums.length === 0) {
            return;
        }

        const obj = durationToNoteValue(combinedDuration);
        const drumStaging = this._notationDrumStaging[turtle];
        if (
            typeof firstDrumStagingStart === "number" &&
            Array.isArray(drumStaging) &&
            firstDrumStagingStart >= 0 &&
            firstDrumStagingStart < drumStaging.length
        ) {
            const firstDrumEntry = drumStaging[firstDrumStagingStart];
            const staccato = Array.isArray(firstDrumEntry) ? Boolean(firstDrumEntry[6]) : false;
            const drumSymbols = [...new Set(notatedDrums.map(name => getDrumSymbol(name)))];
            drumStaging.length = firstDrumStagingStart;
            drumStaging.push([drumSymbols, obj[0], obj[1], obj[2], obj[3], -1, staccato]);
        }

        const staging = this._notationStaging[turtle];
        if (
            typeof firstStagingStart === "number" &&
            Array.isArray(staging) &&
            firstStagingStart >= 0 &&
            firstStagingStart < staging.length
        ) {
            let firstIdx = -1;
            let lastIdx = -1;
            for (let i = firstStagingStart; i < staging.length; i++) {
                if (Array.isArray(staging[i])) {
                    if (firstIdx === -1) firstIdx = i;
                    lastIdx = i;
                }
            }
            if (firstIdx !== -1 && lastIdx !== -1 && firstIdx !== lastIdx) {
                staging[firstIdx][7] = notatedDrums;
                staging[firstIdx][9] = [obj[0], obj[1], obj[2], obj[3]];
                for (let i = firstIdx + 1; i <= lastIdx; i++) {
                    if (Array.isArray(staging[i])) {
                        staging[i][7] = null;
                        staging[i][9] = i === lastIdx ? "merged-tied-drum" : "merged-tied-drum-mid";
                    }
                }
            }
        }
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
