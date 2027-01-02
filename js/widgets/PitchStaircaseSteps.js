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

   _, frequencyToPitch, PitchStaircase
*/
/*
    Globals location
    - js/utils/utils.js
        _
    - js/utils/musicutils-pitch.js
        frequencyToPitch
    - js/widgets/pitchstaircase.js
        PitchStaircase
*/

/* exported PitchStaircaseSteps */

// Playback holds row indices and must release the original frequencies before a splice.
const stopStairPlaybackBeforeEdit = widget => {
    if (widget._isPlayingScale) {
        widget._stopScale();
    }
    if (widget._isPlayingAll) {
        widget._stopChord();
    }
};

const _bigGcd = (a, b) => {
    let x = a < 0n ? -a : a;
    let y = b < 0n ? -b : b;
    while (y !== 0n) {
        const t = x % y;
        x = y;
        y = t;
    }
    return x;
};

const MAX_RATIO_INT = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Reduces each ratio, cross-cancels common factors, and multiplies
 * (srcNum / srcDenom) * (stepNum / stepDenom). Returns null if the exact
 * reduced numerator or denominator exceeds Number.MAX_SAFE_INTEGER.
 *
 * @param {number} srcDenom
 * @param {number} srcNum
 * @param {number} stepDenom
 * @param {number} stepNum
 * @returns {{ denominator: number, numerator: number } | null}
 */
const reduceAndMultiplyRatio = (srcDenom, srcNum, stepDenom, stepNum) => {
    if (
        !Number.isFinite(srcDenom) ||
        !Number.isFinite(srcNum) ||
        !Number.isFinite(stepDenom) ||
        !Number.isFinite(stepNum) ||
        srcDenom <= 0 ||
        srcNum <= 0 ||
        stepDenom <= 0 ||
        stepNum <= 0
    ) {
        return null;
    }

    let sDen = BigInt(Math.trunc(srcDenom));
    let sNum = BigInt(Math.trunc(srcNum));
    let tDen = BigInt(Math.trunc(stepDenom));
    let tNum = BigInt(Math.trunc(stepNum));

    const gSrc = _bigGcd(sNum, sDen);
    sNum /= gSrc;
    sDen /= gSrc;

    const gStep = _bigGcd(tNum, tDen);
    tNum /= gStep;
    tDen /= gStep;

    const g1 = _bigGcd(sNum, tDen);
    sNum /= g1;
    tDen /= g1;

    const g2 = _bigGcd(tNum, sDen);
    tNum /= g2;
    sDen /= g2;

    const nextNum = sNum * tNum;
    const nextDen = sDen * tDen;

    if (nextNum > MAX_RATIO_INT || nextDen > MAX_RATIO_INT) {
        return null;
    }

    return {
        denominator: Number(nextDen),
        numerator: Number(nextNum)
    };
};

/**
 * @file PitchStaircaseSteps.js
 * @description Pitch Staircase steps: adding the stairs from the blocks in the clamp, making a
 * new step by applying the ratio to a stair, and undoing steps.
 *
 * Each stair is [note, octave, frequency, ratio denominator, ratio numerator, parent frequency,
 * initial frequency]: the frequency is the initial frequency x numerator / denominator, and the
 * parent is the stair it was made from. A stair from a block is its own parent and initial
 * frequency, with a 1/1 ratio.
 *
 * The methods are moved as they were from the PitchStaircase class, which copies them onto
 * PitchStaircase.prototype (see PitchStaircase.installModules), so `this` is still the widget.
 */
class PitchStaircaseSteps {
    /**
     * Adds a stair for a pitch or hertz block in the Pitch Staircase clamp. The stairs are kept
     * from the highest frequency down; a stair with the same frequency replaces the old one.
     * @param {string} note - The note name.
     * @param {number|string} octave - The octave.
     * @param {number} frequency - The frequency in Hz.
     * @param {number} blk - The block that added the stair.
     * @returns {void}
     */
    addStair(note, octave, frequency, blk) {
        const stair = [note, octave, frequency, 1, 1, frequency, frequency];

        let i;
        for (i = 0; i < this.Stairs.length; i++) {
            if (this.Stairs[i][2] < frequency) {
                this.Stairs.splice(i, 0, stair);
                break;
            }
            if (this.Stairs[i][2] === frequency) {
                this.Stairs.splice(i, 1, stair);
                break;
            }
        }

        if (i === this.Stairs.length) {
            this.Stairs.push(stair);
        }

        this.stairPitchBlocks.push(blk);
    }

    /**
     * Reads a whole number of at least 1 from a ratio input, writing the value used back into
     * the input.
     * @private
     * @param {HTMLInputElement} input - The ratio input.
     * @param {number} fallback - The value to use when the input isn't a number of at least 1.
     * @returns {number}
     */
    _readRatio(input, fallback) {
        let value = Math.floor(Number(input.value));
        if (!Number.isFinite(value) || value < 1) {
            value = fallback;
        }

        input.value = value;
        return value;
    }

    /**
     * Removes the last step made.
     * @private
     * @returns {boolean} Whether there was a step to remove.
     */
    _undo() {
        if (this._history.length === 0) {
            return false;
        }

        stopStairPlaybackBeforeEdit(this);

        // Remove the last entry...
        const i = this._history.pop();
        this.Stairs.splice(i, 1);

        // And rebuild the stairs.
        this._refresh();

        return true;
    }

    /**
     * Makes a new step from the clicked stair by applying the ratio in the two inputs.
     * @private
     * @param {Event} event - The click on a stair.
     * @returns {void}
     */
    _dissectStair(event) {
        const inputNum1 = this._readRatio(this._musicRatio1, 3);
        const inputNum2 = this._readRatio(this._musicRatio2, 2);
        const inputNum = parseFloat(inputNum2 / inputNum1);

        const oldcell = event.target;
        const frequency = Number(oldcell.getAttribute("id"));

        // Look for the Stair with this frequency.
        let n;
        for (n = 0; n < this.Stairs.length; n++) {
            if (this.Stairs[n][2] === frequency) {
                break;
            }
        }

        if (n === this.Stairs.length) {
            return;
        }

        const newFrequency = parseFloat(frequency) / inputNum;
        if (
            !Number.isFinite(newFrequency) ||
            newFrequency < PitchStaircase.MIN_FREQUENCY ||
            newFrequency > PitchStaircase.MAX_FREQUENCY
        ) {
            const act = this.activity || (typeof activity !== "undefined" ? activity : null);
            if (act && typeof act.textMsg === "function") {
                act.textMsg(
                    _("Frequency is outside supported range (27.5 Hz - 16744.04 Hz)."),
                    3000
                );
            }
            return;
        }

        // Snapshot the source stair's metadata before any splice so that
        // inserting at index i < n does not shift n and corrupt the values.
        const srcDenominator = this.Stairs[n][3];
        const srcNumerator = this.Stairs[n][4];
        const srcFrequency = this.Stairs[n][2];
        const srcInitialFrequency = this.Stairs[n][6];

        const nextRatio = reduceAndMultiplyRatio(
            srcDenominator,
            srcNumerator,
            inputNum2,
            inputNum1
        );
        if (nextRatio === null) {
            const act = this.activity || (typeof activity !== "undefined" ? activity : null);
            if (act && typeof act.textMsg === "function") {
                act.textMsg(_("Ratio exceeds maximum supported precision."), 3000);
            }
            return;
        }

        const obj = frequencyToPitch(newFrequency);
        stopStairPlaybackBeforeEdit(this);
        let foundStep = false;
        let repeatStep = false;
        let isStepDeleted = true;
        let i;

        for (i = 0; i < this.Stairs.length; i++) {
            // Check if the frequency is effectively the same (within epsilon)
            if (Math.abs(this.Stairs[i][2] - newFrequency) < 0.001) {
                this.Stairs.splice(i, 1, [
                    obj[0],
                    obj[1],
                    newFrequency,
                    nextRatio.denominator,
                    nextRatio.numerator,
                    srcFrequency,
                    srcInitialFrequency
                ]);
                foundStep = true;
                repeatStep = true;
                isStepDeleted = false;
                break;
            }

            if (this.Stairs[i][2] < newFrequency) {
                this.Stairs.splice(i, 0, [
                    obj[0],
                    obj[1],
                    newFrequency,
                    nextRatio.denominator,
                    nextRatio.numerator,
                    srcFrequency,
                    srcInitialFrequency
                ]);
                foundStep = true;
                break;
            }
        }

        if (!foundStep) {
            this.Stairs.push([
                obj[0],
                obj[1],
                newFrequency,
                nextRatio.denominator,
                nextRatio.numerator,
                srcFrequency,
                srcInitialFrequency
            ]);
            this._history.push(this.Stairs.length - 1);
        } else {
            if (!repeatStep) {
                this._history.push(i);
            }
        }

        this._makeStairs(isStepDeleted);
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = PitchStaircaseSteps;
}
