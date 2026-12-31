/**
 * MusicBlocks
 *
 * @copyright 2016-21 Walter Bender
 * @copyright 2016 Hemant Kasat
 * @copyright 2026 Music Blocks contributors
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of the
 * The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

/*
   global
   _, Singer, TONEBPM, rationalToFraction
 */

/*
   Global locations
    js/turtle-singer.js
        Singer
    js/utils/utils.js
        _
    js/logoconstants.js
        TONEBPM
    js/utils/utils-logic.js
        rationalToFraction
*/

/* exported TempoControls */

/**
 * @file TempoControls.js
 * @description Tempo widget BPM controls: speeding up and slowing down a row, typing a BPM, and
 * applying a row's new BPM to its metronome, its BPM block and the running tempo.
 *
 * The methods are moved as they were from the Tempo class, which copies them onto
 * Tempo.prototype (see Tempo.installModules), so `this` is still the widget.
 */
class TempoControls {
    /**
     * The beat value of a row's BPM block. The block's BPM counts beats of this length, so 120
     * with a beat value of 1/8 is 60 quarter notes per minute.
     * @private
     * @param {number} i - The row.
     * @returns {number} The beat value, 1/4 if the block didn't give a positive number.
     */
    _beatValue(i) {
        const beatValue = this.beatValues ? this.beatValues[i] : undefined;
        return Number.isFinite(beatValue) && beatValue > 0 ? beatValue : 0.25;
    }

    /**
     * The slowest and fastest BPM of a row. The tempo must be 30 to 1000 quarter notes per
     * minute, like the BPM blocks check, so with a beat value of 1/8 the row allows 60 to 2000.
     * The limits are whole numbers inside that range (3/8 allows 20 to 666, not 666.67), so a
     * clamped BPM shows as a whole number in the input, the block and the message. A beat value
     * above 250 leaves no whole BPM inside the range (300 would allow 1 to 0), so those limits
     * stay exact fractions: 300 allows 0.025 to 250/300, which keeps the beat value itself,
     * the metronome interval and Save consistent with the block.
     * @private
     * @param {number} i - The row.
     * @returns {number[]} The lowest and highest BPM.
     */
    _bpmLimits(i) {
        const beatValue = this._beatValue(i);
        const minBPM = (30 * 0.25) / beatValue;
        const maxBPM = (1000 * 0.25) / beatValue;
        // Rounded to 1e-9 first, so float error in a whole limit (2000 for 1/8) can't move it.
        // Only the whole limits are rounded: for a huge beat value the fractional limits are
        // far below 1e-9, and rounding them would move the tempo outside 30 to 1000 (or to 0).
        const exact = value => Math.round(value * 1e9) / 1e9;
        const wholeMin = Math.ceil(exact(minBPM));
        const wholeMax = Math.floor(exact(maxBPM));
        // wholeMax is 0 when no whole BPM fits, including beat values so large that both
        // fractional limits round to 0 above; those rows keep the fractional limits.
        return wholeMax >= 1 && wholeMin <= wholeMax ? [wholeMin, wholeMax] : [minBPM, maxBPM];
    }

    /**
     * One limit of a row whose beat value isn't 1/4, in the row's beats: "1/8 beats per minute
     * must be greater than 60" or
     * "maximum 1/8 beats per minute is 2000".
     * @private
     * @param {number} i - The row.
     * @param {boolean} tooFast - Whether to name the highest BPM rather than the lowest.
     * @returns {string} The limit.
     */
    _bpmLimitMessage(i, tooFast) {
        const [minBPM, maxBPM] = this._bpmLimits(i);
        const obj = rationalToFraction(this._beatValue(i));
        const beat = obj[0] + "/" + obj[1];
        // Round a fractional limit to 2 places, as the BPM blocks do: the maximum
        // for a beat value of 300 reads 0.83, not 0.8333333333333334. A limit too
        // small for 2 places (0.0025 for a beat value of 100000) keeps 2 significant
        // figures instead, so the message never names a maximum or minimum of 0.
        const shown = limit => {
            const rounded = Math.round(limit * 100) / 100;
            return rounded === 0 && limit > 0 ? Number(limit.toPrecision(2)) : rounded;
        };
        // One whole sentence per limit, so a translation can put the beat value (%1) and the
        // BPM (%2) wherever its word order needs them.
        const sentence = tooFast
            ? _("maximum %1 beats per minute is %2")
            : _("%1 beats per minute must be greater than %2");
        const limit = String(shown(tooFast ? maxBPM : minBPM));
        return sentence.replace(/%1/g, () => beat).replace(/%2/g, () => limit);
    }

    /**
     * Tells the user a row's BPM was out of range: msg for a beat value of 1/4, else the limit
     * in the row's beats, in the words the BPM blocks use.
     * @private
     * @param {number} i - The row.
     * @param {string} msg - The message for a beat value of 1/4.
     * @param {boolean} tooFast - Whether the BPM was above the limit rather than below it.
     * @returns {void}
     */
    _bpmRangeError(i, msg, tooFast) {
        if (this._beatValue(i) !== 0.25) {
            msg = this._bpmLimitMessage(i, tooFast);
        }
        this.activity.errorMsg(msg, null, null, 3000);
    }

    /**
     * @private
     * @param {number} i
     * @returns {void}
     */
    _updateBPM(i) {
        const previousInterval = this._intervals[i];
        this._intervals[i] = (60 / this.BPMs[i]) * 1000;

        // Keep the ball and click at the same point in the beat when its length changes.
        if (this.isMoving && previousInterval > 0) {
            const now = Date.now();
            const fractionLeft = (this._widgetNextTimes[i] - now) / previousInterval;
            if (fractionLeft > 0) {
                this._widgetNextTimes[i] = now + fractionLeft * this._intervals[i];
            }
        }

        if (!this.BPMBlocks || this.BPMBlocks[i] === null || this.BPMBlocks[i] === undefined) {
            return;
        }

        const bpmBlock = this.activity.blocks.blockList[this.BPMBlocks[i]];
        if (!bpmBlock) return;
        // Only a number block holds the BPM. An expression such as 60 x 2 works its value out
        // again on the next run, so writing into it would be lost, and would label the operator
        // block with the number.
        const blockNumber = bpmBlock.connections[1];
        const numberBlock =
            blockNumber !== null ? this.activity.blocks.blockList[blockNumber] : null;
        if (numberBlock && numberBlock.name === "number") {
            numberBlock.value = parseFloat(this.BPMs[i]);
            numberBlock.text.text = this.BPMs[i];
            numberBlock.updateCache();
            this.activity.refreshCanvas();
            this.activity.saveLocally();
        }

        // The running tempo is in quarter notes, so convert with the block's beat value, as
        // running the block does (MeterActions.setMasterBPM and setBPM).
        const bpmValue = (parseFloat(this.BPMs[i]) * this._beatValue(i)) / 0.25;
        if (bpmBlock.name === "setmasterbpm2" || bpmBlock.name === "setmasterbpm") {
            Singer.masterBPM = bpmValue;
            Singer.defaultBPMFactor = TONEBPM / bpmValue;
            if (typeof Singer.MeterActions?.syncAllBeatIntervals === "function") {
                Singer.MeterActions.syncAllBeatIntervals();
            }
        } else if (bpmBlock.name === "setbpm3" || bpmBlock.name === "setbpm2") {
            // Only the turtle that ran the block: other start blocks keep their own tempo.
            const turtle = this.BPMTurtles ? this.BPMTurtles[i] : null;
            const turtleIndex = this.activity.turtles.turtleList.indexOf(turtle);
            if (turtleIndex !== -1 && turtle.singer && turtle.singer.bpm.length > 0) {
                turtle.singer.bpm[turtle.singer.bpm.length - 1] = bpmValue;
                if (typeof Singer.MeterActions?.syncBeatInterval === "function") {
                    Singer.MeterActions.syncBeatInterval(turtleIndex);
                }
            }
        }
    }

    /**
     * @private
     * @param {number} i
     * @param {boolean} [validateOnly=false] - Only validate the input without mutating state.
     * @returns {boolean} Whether the input is valid (and applied when not validateOnly).
     */
    _useBPM(i, validateOnly = false) {
        const input = this.BPMInputs[i].value;

        // isNaN("") is false and Number("") is 0, so an empty input would set the slowest tempo.
        if (isNaN(input) || String(input).trim() === "") {
            // 30 to 1000 holds only for a beat value of 1/4: at 1/8 the row allows 60 to 2000,
            // so name both of the row's own limits, as the out-of-range messages do.
            const msg =
                this._beatValue(i) === 0.25
                    ? _("Please enter a number between 30 and 1000")
                    : this._bpmLimitMessage(i, false) + "; " + this._bpmLimitMessage(i, true);
            this.activity.errorMsg(msg, null, null, 3000);
            return false;
        }

        if (validateOnly) {
            return true;
        }

        this.BPMs[i] = Number(this.BPMInputs[i].value);
        const [minBPM, maxBPM] = this._bpmLimits(i);
        if (this.BPMs[i] > maxBPM) {
            this.BPMs[i] = maxBPM;
            this._bpmRangeError(i, _("The beats per minute must be between 30 and 1000."), true);
        } else if (this.BPMs[i] < minBPM) {
            this.BPMs[i] = minBPM;
            this._bpmRangeError(i, _("The beats per minute must be between 30 and 1000."), false);
        }

        this._updateBPM(i);
        this.BPMInputs[i].value = this.BPMs[i];
        return true;
    }

    /**
     * @public
     * @param {number} i
     * @param {number} [step]
     * @returns {void}
     */
    speedUp(i, step) {
        // A fractional BPM below 5 would round the 10% step to 0 and stick the row.
        const delta =
            step !== undefined ? step : Math.round(0.1 * this.BPMs[i]) || 0.1 * this.BPMs[i];
        this.BPMs[i] = parseFloat(this.BPMs[i]) + delta;

        // Both limits: a row that starts below the lowest BPM is still below it after a step up.
        const [minBPM, maxBPM] = this._bpmLimits(i);
        if (this.BPMs[i] > maxBPM) {
            this._bpmRangeError(i, _("The beats per minute must be below 1000."), true);
            this.BPMs[i] = maxBPM;
        } else if (this.BPMs[i] < minBPM) {
            this._bpmRangeError(i, _("The beats per minute must be above 30"), false);
            this.BPMs[i] = minBPM;
        }

        this._updateBPM(i);
        this.BPMInputs[i].value = this.BPMs[i];
    }

    /**
     * @public
     * @param {number} i
     * @param {number} [step]
     * @returns {void}
     */
    slowDown(i, step) {
        // A fractional BPM below 5 would round the 10% step to 0 and stick the row.
        const delta =
            step !== undefined ? step : Math.round(0.1 * this.BPMs[i]) || 0.1 * this.BPMs[i];
        this.BPMs[i] = parseFloat(this.BPMs[i]) - delta;
        const [minBPM, maxBPM] = this._bpmLimits(i);
        if (this.BPMs[i] < minBPM) {
            this._bpmRangeError(i, _("The beats per minute must be above 30"), false);
            this.BPMs[i] = minBPM;
        } else if (this.BPMs[i] > maxBPM) {
            this._bpmRangeError(i, _("The beats per minute must be below 1000."), true);
            this.BPMs[i] = maxBPM;
        }

        this._updateBPM(i);
        this.BPMInputs[i].value = this.BPMs[i];
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = TempoControls;
}
