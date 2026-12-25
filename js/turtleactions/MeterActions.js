/**
 * @file This contains the action methods of the Turtle's Singer component's Meter blocks.
 * @author Anindya Kundu
 * @author Walter Bender
 *
 * @copyright 2014-2021 Walter Bender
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

/*
   global _, Singer, rationalToFraction, TONEBPM, Queue, last, MusicBlocks, Mouse,
   getMeasurePosition, getMeterAnchor, clampNumber, isEuclideanStep, euclideanToDurations
*/

/*
   Global Locations
    js/utils/utils.js
        _, rationalToFraction, last
    js/utils/utils-logic.js
        clampNumber
    js/turtle-singer.js
        Singer
    js/utils/synthutils.js
        DRUMNAMES,NOISENAMES
    js/utils/musicutils.js
        DEFAULTDRUM
    js/utils/musicutils-rhythm.js
        getMeasurePosition, getMeterAnchor, isEuclideanStep, euclideanToDurations
    js/logo.js
        DEFAULTVOLUME, TONEBPM, Queue
    js/js-export/export.js
        MusicBlocks, Mouse
*/

/* exported setupMeterActions */

var MusicUtilsRhythm =
    typeof window !== "undefined" && window.MusicUtilsRhythm
        ? window.MusicUtilsRhythm
        : typeof module !== "undefined" && module.exports && typeof require === "function"
          ? require("../utils/musicutils-rhythm")
          : {};

/**
 * Sets up all the methods related to different actions for each block in Meter palette.
 * @returns {void}
 */
function setupMeterActions(activity) {
    /**
     * Removes default numeric strong beats from the singer's beatList,
     * preserving user-defined "everybeat" and "offbeat" entries.
     * Resets the defaultStrongBeats flag to false.
     *
     * @param {Object} singer - The turtle's singer object
     */
    function _clearDefaultStrongBeats(singer) {
        if (singer.defaultStrongBeats) {
            singer.beatList = singer.beatList.filter(
                beat => beat === "everybeat" || beat === "offbeat"
            );
            singer.defaultStrongBeats = false;
        }
    }

    function _showBpmLimitError(beatValue, limit, isMax, blk) {
        const obj = rationalToFraction(beatValue);
        const target = Math.round(((limit * 0.25) / beatValue) * 100) / 100;
        if (isMax) {
            activity.errorMsg(
                `${_("maximum")} ${obj[0]}/${obj[1]} ${_("beats per minute is %s").replace(/%s/g, () => target)}`,
                blk
            );
        } else {
            activity.errorMsg(
                `${obj[0]}/${obj[1]} ${_("beats per minute must be greater than %s").replace(/%s/g, () => target)}`,
                blk
            );
        }
    }

    Singer.MeterActions = class {
        /**
         * @param {Number} beatCount
         * @param {Number} noteValue
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @returns {void}
         */
        static setMeter(beatCount, noteValue, turtle) {
            const tur = activity.turtles.ithTurtle(turtle);

            // The meter wheel caps the beat count at 16, and the Rhythm
            // Ruler counts off one timeout per beat — an unbounded count
            // (a power block can produce 1e308, which is finite) would
            // hang the tab there. Fractional counts and counts outside
            // 1..16 fall back to the default meter; in-range counts go
            // through the shared clamp utility.
            const beatsPerMeasure =
                !Number.isInteger(beatCount) || beatCount < 1 || beatCount > 16
                    ? 4
                    : clampNumber(beatCount, 1, 16, 4);
            let noteValuePerBeat =
                !Number.isFinite(noteValue) || noteValue <= 0 ? 4 : 1 / noteValue;
            // 1 / noteValue overflows to Infinity for a denormal note
            // value; a non-finite beat value would poison every
            // measure-duration computation downstream.
            if (!Number.isFinite(noteValuePerBeat)) noteValuePerBeat = 4;
            // Measures after a change are counted in the new meter from where it starts.
            if (
                beatsPerMeasure !== tur.singer.beatsPerMeasure ||
                noteValuePerBeat !== tur.singer.noteValuePerBeat
            ) {
                tur.singer.meterAnchor = getMeterAnchor(tur.singer);
            }
            tur.singer.beatsPerMeasure = beatsPerMeasure;
            tur.singer.noteValuePerBeat = noteValuePerBeat;

            // Clear previous default strong beats before setting new ones
            _clearDefaultStrongBeats(tur.singer);

            // Default strong beats only stand in until an on strong beat block picks
            // some. A meter change after that block must keep the user's beats, not
            // add the defaults back over them.
            const userStrongBeats =
                tur.singer.beatList.some(beat => typeof beat === "number") ||
                tur.singer.factorList.length > 0;
            if (!userStrongBeats) {
                if (tur.singer.noteValuePerBeat === 4 && tur.singer.beatsPerMeasure === 4) {
                    tur.singer.beatList.push(1);
                    tur.singer.beatList.push(3);
                    tur.singer.defaultStrongBeats = true;
                } else if (tur.singer.noteValuePerBeat === 4 && tur.singer.beatsPerMeasure === 2) {
                    tur.singer.beatList.push(1);
                    tur.singer.defaultStrongBeats = true;
                } else if (tur.singer.noteValuePerBeat === 4 && tur.singer.beatsPerMeasure === 3) {
                    tur.singer.beatList.push(1);
                    tur.singer.defaultStrongBeats = true;
                } else if (tur.singer.noteValuePerBeat === 8 && tur.singer.beatsPerMeasure === 6) {
                    tur.singer.beatList.push(1);
                    tur.singer.beatList.push(4);
                    tur.singer.defaultStrongBeats = true;
                }
            }

            activity.logo.notation.notationMeter(
                turtle,
                tur.singer.beatsPerMeasure,
                tur.singer.noteValuePerBeat
            );
        }

        static setPickup(value, turtle) {
            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.pickup = Number.isFinite(value) ? Math.max(0, value) : 0;
            activity.logo.notation.notationPickup(turtle, tur.singer.pickup);
        }

        static setBPM(bpm, beatValue, turtle, blk) {
            // Guard: reject non-finite and non-positive BPM values before any
            // arithmetic. A NaN or zero _bpm would cause every subsequent
            // setTimeout delay to be NaN or 0 ms, hanging the audio scheduler
            // silently. Negative values produce a negative delay with the same
            // effect. Infinity would set an impossibly fast tempo.
            if (!Number.isFinite(bpm) || bpm <= 0) {
                activity.errorMsg(_("BPM must be a positive number."), blk);
                return null;
            }

            if (!Number.isFinite(beatValue) || beatValue <= 0) {
                activity.errorMsg(_("Beat value must be a positive number."), blk);
                return null;
            }

            let _bpm = (bpm * beatValue) / 0.25;

            if (_bpm < 30) {
                _showBpmLimitError(beatValue, 30, false, blk);
                _bpm = 30;
            } else if (_bpm > 1000) {
                _showBpmLimitError(beatValue, 1000, true, blk);
                _bpm = 1000;
            }

            activity.turtles.ithTurtle(turtle).singer.bpm.push(_bpm);
            // The tempo in use, counted in the given beat value, for the notation.
            return (_bpm * 0.25) / beatValue;
        }

        static setMasterBPM(bpm, beatValue, blk) {
            if (!Number.isFinite(bpm) || bpm <= 0) {
                activity.errorMsg(_("BPM must be a positive number."), blk);
                return null;
            }

            if (!Number.isFinite(beatValue) || beatValue <= 0) {
                activity.errorMsg(_("Beat value must be a positive number."), blk);
                return null;
            }

            const _bpm = (bpm * beatValue) / 0.25;

            if (_bpm < 30) {
                _showBpmLimitError(beatValue, 30, false, blk);
                Singer.masterBPM = 30;
            } else if (_bpm > 1000) {
                _showBpmLimitError(beatValue, 1000, true, blk);
                Singer.masterBPM = 1000;
            } else {
                Singer.masterBPM = _bpm;
            }

            Singer.defaultBPMFactor = TONEBPM / Singer.masterBPM;
            return (Singer.masterBPM * 0.25) / beatValue;
        }

        static onEveryNoteDo(action, isflow, receivedArg, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            const __listener = () => {
                const queueBlock = new Queue(activity.logo.actions[action], 1, blk);
                tur.parentFlowQueue.push(blk);
                tur.queue.push(queueBlock);
            };

            const turtleID = tur.id;
            const eventName = "__everybeat_" + turtleID + "__";
            activity.logo.setTurtleListener(turtle, eventName, __listener);

            tur.singer.beatList.push("everybeat");
        }

        static onEveryBeatDo(action, isflow, receivedArg, turtle, blk) {
            // Set up a listener for every beat for this turtle.
            const orgTurtle = turtle;

            // Create a companion turtle if it doesn't exist
            const companionTurtle = activity.turtles.getTurtle(orgTurtle).companionTurtle;
            if (companionTurtle === undefined || companionTurtle === null) {
                turtle = activity.turtles.getTurtleCount();
                activity.turtles.getTurtle(orgTurtle).companionTurtle = turtle;
                activity.turtles.addTurtle(activity.blocks.blockList[blk], {});
                activity.logo.prepSynths();
            }
            turtle = activity.turtles.getTurtle(orgTurtle).companionTurtle;

            // Get the companion turtle object
            const tur = activity.turtles.ithTurtle(turtle);

            const __listener = () => {
                if (tur.running) {
                    const queueBlock = new Queue(activity.logo.actions[action], 1, blk);
                    tur.parentFlowQueue.push(blk);
                    tur.queue.push(queueBlock);
                } else {
                    // Run the stack if the turtle has stopped running
                    activity.logo.runFromBlockNow(
                        activity.logo,
                        turtle,
                        activity.logo.actions[action],
                        isflow,
                        receivedArg
                    );
                }
            };

            // Set up the event listener for every beat
            const eventName = "__everybeat_" + turtle + "__";
            tur.queue = [];
            tur.parentFlowQueue = [];
            tur.unhighlightQueue = [];
            tur.parameterQueue = [];
            activity.logo.initTurtle(turtle);
            activity.logo.setTurtleListener(turtle, eventName, __listener);

            // Calculate the duration of every beat
            const turOrg = activity.turtles.ithTurtle(orgTurtle);
            let duration =
                60 / (turOrg.singer.bpm.length > 0 ? last(turOrg.singer.bpm) : Singer.masterBPM);
            // Consider meter when calculating duration.
            duration = (duration * 4) / turOrg.singer.noteValuePerBeat;

            // Clear any existing interval and set a new one.
            // Always null tur.interval after cancellation to prevent
            // stale ID no-op on the next Play.
            if (tur.interval !== undefined) {
                activity.logo._timerManager.clearInterval(tur.interval);
                tur.interval = undefined;
            }
            activity.stage.dispatchEvent(eventName);
            // Use ManagedTimer.setGuardedInterval instead of raw setInterval
            // so doStopTurtles clearAll() cancels this interval in one sweep.
            // The aborted() predicate auto-destructs the interval on Stop.
            tur.interval = activity.logo._timerManager.setGuardedInterval(
                () => activity.stage.dispatchEvent(eventName),
                duration * 1000,
                () => activity.logo.stopTurtle
            );
        }

        static onStrongBeatDo(beat, action, isflow, receivedArg, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Set up a listener for this turtle/onbeat combo.
            const __listener = () => {
                const queueBlock = new Queue(activity.logo.actions[action], 1, blk);
                tur.parentFlowQueue.push(blk);
                tur.queue.push(queueBlock);
            };

            const turtleID = tur.id;
            const eventName = "__beat_" + beat + "_" + turtleID + "__";
            activity.logo.setTurtleListener(turtle, eventName, __listener);

            //remove any default strong beats other than "everybeat" or "offbeat"
            _clearDefaultStrongBeats(tur.singer);

            if (beat > tur.singer.beatsPerMeasure) {
                tur.singer.factorList.push(beat);
            } else {
                tur.singer.beatList.push(beat);
            }
        }

        static onWeakBeatDo(action, isflow, receivedArg, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Set up a listener for this turtle/offbeat combo
            const __listener = () => {
                const queueBlock = new Queue(activity.logo.actions[action], 1, blk);
                tur.parentFlowQueue.push(blk);
                tur.queue.push(queueBlock);
            };

            const turtleID = tur.id;
            const eventName = "__offbeat_" + turtleID + "__";
            activity.logo.setTurtleListener(turtle, eventName, __listener);

            activity.turtles.ithTurtle(turtle).singer.beatList.push("offbeat");
        }

        static setNoClock(turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.drift++;

            const listenerName = "_drift_" + turtle + "_" + blk;
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            const __listener = () => {
                if (tur.singer.drift > 0) tur.singer.drift--;
            };

            activity.logo.setTurtleListener(turtle, listenerName, __listener);
        }

        static getNotesPlayed(noteValue, turtle) {
            if (!Number.isFinite(noteValue) || noteValue <= 0) return 0;

            const tur = activity.turtles.ithTurtle(turtle);
            return tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1] / noteValue;
        }

        static getWholeNotesPlayed(turtle) {
            const tur = activity.turtles.ithTurtle(turtle);
            return tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1];
        }

        static getBeatCount(turtle) {
            const tur = activity.turtles.ithTurtle(turtle);

            return getMeasurePosition(
                tur.singer,
                tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1]
            ).beat;
        }

        static getMeasureCount(turtle) {
            const tur = activity.turtles.ithTurtle(turtle);

            return getMeasurePosition(
                tur.singer,
                tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1]
            ).measure;
        }

        static getBPM(turtle) {
            const tur = activity.turtles.ithTurtle(turtle);

            if (tur.singer.bpm.length > 0) {
                return last(tur.singer.bpm);
            } else {
                return Singer.masterBPM;
            }
        }

        static getBeatFactor(turtle) {
            return (
                Singer.RhythmActions.getNoteValue(turtle) *
                activity.turtles.ithTurtle(turtle).singer.noteValuePerBeat
            );
        }

        static getCurrentMeter(turtle) {
            const tur = activity.turtles.ithTurtle(turtle);
            return tur.singer.beatsPerMeasure + ":" + tur.singer.noteValuePerBeat;
        }

        /**
         * "euclidean" block.
         * Evaluates whether a given step in a Euclidean rhythm is an active pulse (1) or rest (0).
         *
         * @static
         * @param {Number|String} pulses - Number of active pulses (k)
         * @param {Number|String} steps - Total number of steps in cycle (n)
         * @param {Number|String} [step] - Current step index (defaults to notes played count)
         * @param {Number|String} [rotation=0] - Offset rotation
         * @param {Number} [turtle] - Turtle index in turtles.turtleList
         * @returns {Number} 1 if active pulse, 0 otherwise
         */
        static getEuclideanStep(pulses, steps, step, rotation, turtle) {
            let s = step;
            if (s === null || s === undefined || (typeof s === "string" && s.trim() === "")) {
                const tur =
                    turtle !== undefined && activity && activity.turtles
                        ? activity.turtles.ithTurtle(turtle)
                        : null;
                s =
                    tur && tur.singer && tur.singer.tallyNotes !== undefined
                        ? tur.singer.tallyNotes
                        : 0;
            }
            const fn =
                (typeof isEuclideanStep !== "undefined" ? isEuclideanStep : null) ||
                (MusicUtilsRhythm && MusicUtilsRhythm.isEuclideanStep);
            return fn ? fn(pulses, steps, s, rotation) : 0;
        }

        /**
         * "euclidean durations" block.
         * Returns an array of inter-onset durations for a Euclidean rhythm.
         *
         * @static
         * @param {Number|String} pulses - Number of active pulses (k)
         * @param {Number|String} steps - Total steps in cycle (n)
         * @param {Number|String} [totalDuration=1] - Total duration of the cycle
         * @param {Number|String} [rotation=0] - Offset rotation
         * @returns {Array<Number>} List of duration fractions
         */
        static getEuclideanDurations(pulses, steps, totalDuration, rotation) {
            const fn =
                (typeof euclideanToDurations !== "undefined" ? euclideanToDurations : null) ||
                (MusicUtilsRhythm && MusicUtilsRhythm.euclideanToDurations);
            return fn ? fn(pulses, steps, totalDuration, rotation) : [];
        }
    };
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = setupMeterActions;
}
