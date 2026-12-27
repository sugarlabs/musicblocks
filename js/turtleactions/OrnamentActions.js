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

/* global Singer, MusicBlocks, Mouse */

/*
   Global Locations
    js/turtle-singer.js
        Singer
    js/js-export/export.js
        MusicBlocks, Mouse
*/

/* exported setupOrnamentActions */

/**
 * Sets up all the methods related to different actions for each block in Ornament palette.
 * @returns {void}
 */
function setupOrnamentActions(activity) {
    // Each run of an ornament clamp gets its own listener, which removes itself when the clamp
    // ends. With one name per block, a block that runs inside itself (an action that calls
    // itself) would end the outer run's ornament at the inner run's end.
    const setClampListener = (tur, turtle, blk, prefix, cleanup) => {
        const listenerName = activity.logo.constructListenerName(prefix, blk, turtle);
        if (blk !== undefined && blk in activity.blocks.blockList) {
            activity.logo.setDispatchBlock(blk, turtle, listenerName);
        } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
            const mouse = Mouse.getMouseFromTurtle(tur);
            if (mouse !== null) mouse.MB.listeners.push(listenerName);
        }

        let cleanedUp = false;
        const listener = () => {
            if (cleanedUp) return;
            cleanedUp = true;
            activity.logo.stage?.removeEventListener?.(listenerName, listener, false);
            if (tur.listeners?.[listenerName] === listener) delete tur.listeners[listenerName];
            cleanup();
        };
        // Lets Logo.dispatchClampSignals end one run per visit to the end block.
        listener.clampBlock = blk;
        activity.logo.setTurtleListener(turtle, listenerName, listener);
    };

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

            setClampListener(tur, turtle, blk, "staccato", () => tur.singer.staccato.pop());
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

            setClampListener(tur, turtle, blk, "slur", () => {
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

            setClampListener(tur, turtle, blk, "neighbor", () => {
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
