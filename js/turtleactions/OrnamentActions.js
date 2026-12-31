/**
 * @file This contains the action methods of the Turtle's Singer component's Ornament blocks.
 * @author Anindya Kundu
 * @author Walter Bender
 *
 * @copyright 2014-2020 Walter Bender
 * @copyright 2020 Anindya Kundu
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

/* global Singer */

/*
   Global Locations
    js/turtle-singer.js
        Singer
*/

/* exported setupOrnamentActions */

/**
 * Sets up all the methods related to different actions for each block in Ornament palette.
 * @returns {void}
 */
function setupOrnamentActions(activity) {
    Singer.OrnamentActions = class {
        /**
         * Shortens the length of the actual note while maintaining the specified rhythmic value of the notes.
         *
         * @param {Number} value - staccato value (must be a positive finite number)
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static setStaccato(value, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(1 / value)) {
                activity.errorMsg(_("Staccato value must be a positive number."), blk);
                return;
            }
            tur.singer.staccato.push(1 / value);

            activity.logo.setClampListener("staccato", blk, turtle, () =>
                tur.singer.staccato.pop()
            );
        }

        /**
         * Lengthens the sustain of notes while maintaining the specified rhythmic value of the notes.
         *
         * @param {Number} value - slur value (must be a positive finite number)
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static setSlur(value, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(1 / value)) {
                activity.errorMsg(_("Slur value must be a positive number."), blk);
                return;
            }
            tur.singer.staccato.push(-1 / value);

            if (tur.singer.justCounting.length === 0) {
                activity.logo.notation.notationBeginSlur(turtle);
            }

            activity.logo.setClampListener("slur", blk, turtle, () => {
                tur.singer.staccato.pop();
                if (tur.singer.justCounting.length === 0) {
                    activity.logo.notation.notationEndSlur(turtle);
                }
            });
        }

        /**
         * Rapidly switches between neighboring pitches.
         *
         * @param {Number} interval - The number of scale steps for the neighbor pitch.
         * @param {Number} noteValue - The duration of each neighbor note (must be a positive finite number).
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static doNeighbor(interval, noteValue, turtle, blk) {
            if (!Number.isFinite(interval)) {
                activity.errorMsg(_("Neighbor interval must be a finite number."), blk);
                return;
            }

            // Reject positive subnormals whose reciprocal (used by RhythmActions.playNote as 1 / neighborNoteValue) overflows to Infinity.
            if (!Number.isFinite(noteValue) || noteValue <= 0 || !Number.isFinite(1 / noteValue)) {
                activity.errorMsg(_("Neighbor note value must be a positive number."), blk);
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.inNeighbor.push(blk);
            tur.singer.neighborStepPitch.push(interval);
            tur.singer.neighborNoteValue.push(noteValue);

            activity.logo.setClampListener("neighbor", blk, turtle, () => {
                tur.singer.inNeighbor.pop();
                tur.singer.neighborStepPitch.pop();
                tur.singer.neighborNoteValue.pop();
            });
        }
    };
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = setupOrnamentActions;
}
