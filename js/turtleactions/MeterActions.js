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
   getMeasurePosition, getMeterAnchor, clampNumber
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
        getMeasurePosition, getMeterAnchor
    js/logo.js
        DEFAULTVOLUME, TONEBPM, Queue
    js/js-export/export.js
        MusicBlocks, Mouse
*/

/* exported setupMeterActions */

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

    // 2^31 - 1: the largest delay setTimeout/setInterval accept without overflowing
    // the signed 32-bit timer value, which would fire immediately in the browser.
    const MAX_TIMER_DELAY_MS = 2147483647;

    function _getBeatDurationMs(turOrg) {
        const bpm = turOrg.singer.bpm.length > 0 ? last(turOrg.singer.bpm) : Singer.masterBPM;
        const noteValuePerBeat = turOrg.singer.noteValuePerBeat || 4;
        return (60 / bpm) * (4 / noteValuePerBeat) * 1000;
    }

    /**
     * The companion that runs an every-beat action starts with the default tempo, key and
     * movable Do, so give it its mouse's. Each one is copied only when the mouse's value
     * has changed since the last beat, so a key or tempo the action sets for itself stays
     * while its mouse's does not change, and a beat that comes while an action is still
     * playing does not undo it. The mouse's tempo goes under any Beats per minute blocks
     * of the action, which pop their own tempo when they end.
     * @param {Object} turOrg - the mouse that runs On every beat do
     * @param {Object} tur - its companion
     * @returns {void}
     */
    function _followOwnerSettings(turOrg, tur) {
        const copied = tur.everyBeatOwnerSettings ?? {};
        const now = {
            bpm: turOrg.singer.bpm.length > 0 ? last(turOrg.singer.bpm) : null,
            keySignature: turOrg.singer.keySignature,
            movable: turOrg.singer.movable
        };
        if (now.bpm !== copied.bpm) {
            const own = tur.singer.bpm.slice(typeof copied.bpm === "number" ? 1 : 0);
            tur.singer.bpm = now.bpm === null ? own : [now.bpm, ...own];
        }
        if (now.keySignature !== copied.keySignature) {
            tur.singer.keySignature = now.keySignature;
        }
        if (now.movable !== copied.movable) {
            tur.singer.movable = now.movable;
        }
        tur.everyBeatOwnerSettings = now;
    }

    function _isValidBeatDelay(delayMs) {
        return Number.isFinite(delayMs) && delayMs >= 1 && delayMs <= MAX_TIMER_DELAY_MS;
    }

    function _clearPendingBeatSync(companionTurtle) {
        if (
            companionTurtle.everyBeatPendingSyncTimeout !== undefined &&
            typeof activity.logo._timerManager.clearTimeout === "function"
        ) {
            activity.logo._timerManager.clearTimeout(companionTurtle.everyBeatPendingSyncTimeout);
            companionTurtle.everyBeatPendingSyncTimeout = undefined;
        }
    }

    function _clearBeatTimers(companionTurtle) {
        _clearPendingBeatSync(companionTurtle);
        if (companionTurtle.interval !== undefined) {
            activity.logo._timerManager.clearInterval(companionTurtle.interval);
            companionTurtle.interval = undefined;
        }
        if (
            companionTurtle.everyBeatTimeout !== undefined &&
            typeof activity.logo._timerManager.clearTimeout === "function"
        ) {
            activity.logo._timerManager.clearTimeout(companionTurtle.everyBeatTimeout);
            companionTurtle.everyBeatTimeout = undefined;
        }
    }

    // Inserting a batch below entries already waiting shifts those
    // entries up, so the queue depths Logo saved against them must
    // shift with them: a return boundary left at its old depth would
    // unwind past the caller's continuation and discard it, and loop
    // floors and backward-clamp boundaries would fire at the wrong
    // depth. A depth only moves when it points above the insertion,
    // since entries at or below it keep their positions.
    function _shiftSavedQueueDepths(tur, insertAt) {
        if (Array.isArray(tur.actionBoundaries)) {
            tur.actionBoundaries = tur.actionBoundaries.map(boundary =>
                boundary > insertAt ? boundary + 1 : boundary
            );
        }
        if (Array.isArray(tur._backwardClampBoundaries)) {
            for (const entry of tur._backwardClampBoundaries) {
                if (entry.boundary > insertAt) {
                    entry.boundary++;
                }
            }
        }
        if (Array.isArray(tur.loopFrames)) {
            for (const frame of tur.loopFrames) {
                if (frame.floor >= insertAt) {
                    frame.floor++;
                }
                if (frame.ownerQueueStart > insertAt) {
                    frame.ownerQueueStart++;
                }
            }
        }
    }

    // Queue a beat action as an event run of its own: Logo keeps
    // fromEvent entries when an earlier action returns, instead of
    // flushing them with that action's queue. An action name that does
    // not resolve to a block is skipped, so it cannot strand the valid
    // actions queued behind it. While a batch is being queued, the
    // composite listener sets beatQueueInsertAt below the event entries
    // already waiting, so a later batch cannot overtake an earlier one.
    function _queueBeatAction(tur, action, blk) {
        const actionBlk = activity.logo.actions[action];
        if (actionBlk === undefined || actionBlk === null) {
            return;
        }
        const queueBlock = new Queue(actionBlk, 1, blk);
        queueBlock.fromEvent = true;
        tur.parentFlowQueue.push(blk);
        if (typeof tur.beatQueueInsertAt === "number") {
            _shiftSavedQueueDepths(tur, tur.beatQueueInsertAt);
            tur.queue.splice(tur.beatQueueInsertAt, 0, queueBlock);
            tur.beatQueueInsertAt++;
        } else {
            tur.queue.push(queueBlock);
        }
    }

    /**
     * Registers a beat listener without dropping listeners from other blocks.
     *
     * Beat event names are keyed only by beat and turtle, and
     * Logo.setTurtleListener replaces any same-name listener, so a second
     * on-strong-beat (or weak-beat / every-note / every-beat) block for the
     * same beat silently replaced the first block's action. Chain the
     * listeners instead, keyed by block so re-running the same block (for
     * example inside a repeat) replaces its own entry rather than stacking
     * a duplicate.
     *
     * @param {Number} turtle - Turtle index in turtles.turtleList
     * @param {Object} tur - Turtle object the listener is stored on
     * @param {String} eventName - Beat event name
     * @param {Number|String} key - Block index registering the listener, or
     *     the action name for JS API calls, which pass no block
     * @param {Function} listener - Listener for this block
     * @param {Boolean} startsWhenIdle - Listener starts the turtle itself
     *     when it is not running (on every beat), instead of only queueing
     * @param {String} action - Action name the listener runs, used to skip
     *     registrations whose action does not resolve to a block
     */
    function _addBeatListener(
        turtle,
        tur,
        eventName,
        key,
        listener,
        startsWhenIdle = false,
        action = null
    ) {
        const existing = tur.listeners ? tur.listeners[eventName] : undefined;
        const entries =
            existing && Array.isArray(existing.beatListeners)
                ? existing.beatListeners.filter(entry => entry.key !== key)
                : [];
        entries.push({ key, listener, action });

        const composite = () => {
            // Actions run in registration order. Logo pops tur.queue
            // from the end, so a batch queues in reverse for the first
            // registered action to run first, and the batch is inserted
            // below the event entries already waiting: when an action
            // outlasts a beat, the next batch must not run ahead of the
            // earlier batch's remaining actions. When an on-every-beat
            // batch finds the companion idle, queue every action after
            // the first and start only the first: one interpreter run
            // then consumes the whole batch in order, so multi-block
            // actions finish one at a time instead of overlapping. The
            // queued entries are marked fromEvent, so a return in an
            // earlier action does not drop the rest of the batch.
            const runnable = entries.filter(
                entry =>
                    entry.action === null ||
                    (activity.logo.actions[entry.action] !== undefined &&
                        activity.logo.actions[entry.action] !== null)
            );
            if (runnable.length === 0) {
                return;
            }
            const firstEventIndex = tur.queue.findIndex(entry => entry?.fromEvent);
            tur.beatQueueInsertAt = firstEventIndex === -1 ? tur.queue.length : firstEventIndex;
            try {
                if (startsWhenIdle && !tur.running) {
                    for (const entry of runnable.slice(1).reverse()) {
                        entry.listener(true);
                    }
                    delete tur.beatQueueInsertAt;
                    runnable[0].listener();
                    return;
                }
                for (const entry of [...runnable].reverse()) {
                    entry.listener();
                }
            } finally {
                delete tur.beatQueueInsertAt;
            }
        };
        composite.beatListeners = entries;
        activity.logo.setTurtleListener(turtle, eventName, composite);
    }

    function _scheduleBeatInterval(turOrg, companionTurtle, eventName, options = {}) {
        const durationMs = _getBeatDurationMs(turOrg);
        if (!_isValidBeatDelay(durationMs)) {
            return;
        }

        const now = Date.now();
        const preserveProgress = Boolean(options.preserveProgress);
        const prevDurationMs = companionTurtle.everyBeatDurationMs;
        let progress = 0;

        if (
            preserveProgress &&
            _isValidBeatDelay(prevDurationMs) &&
            typeof companionTurtle.everyBeatLastTickAt === "number"
        ) {
            const elapsedMs = Math.max(0, now - companionTurtle.everyBeatLastTickAt);
            progress = (companionTurtle.everyBeatProgress || 0) + elapsedMs / prevDurationMs;
        }

        _clearBeatTimers(companionTurtle);
        companionTurtle.everyBeatEventName = eventName;
        companionTurtle.everyBeatDurationMs = durationMs;
        companionTurtle.everyBeatSyncPending = false;

        // Use ManagedTimer instead of raw setInterval/setTimeout
        // so doStopTurtles clearAll() cancels these timers in one sweep.
        // The aborted() predicate auto-destructs them on Stop.
        const guard = () => activity.logo.stopTurtle;
        const dispatchAndMarkTick = () => {
            companionTurtle.everyBeatLastTickAt = Date.now();
            companionTurtle.everyBeatProgress = 0;
            activity.stage.dispatchEvent(eventName);
        };
        const startSteadyInterval = () => {
            companionTurtle.interval = activity.logo._timerManager.setGuardedInterval(
                dispatchAndMarkTick,
                durationMs,
                guard
            );
        };

        if (preserveProgress && progress >= 1) {
            startSteadyInterval();
            dispatchAndMarkTick();
            return;
        }

        if (
            preserveProgress &&
            progress > 0 &&
            typeof activity.logo._timerManager.setGuardedTimeout === "function"
        ) {
            const remainingMs = Math.max(0, (1 - progress) * durationMs);
            companionTurtle.everyBeatLastTickAt = now;
            companionTurtle.everyBeatProgress = progress;
            companionTurtle.everyBeatTimeout = activity.logo._timerManager.setGuardedTimeout(
                () => {
                    companionTurtle.everyBeatTimeout = undefined;
                    startSteadyInterval();
                    dispatchAndMarkTick();
                },
                remainingMs,
                guard
            );
            return;
        }

        companionTurtle.everyBeatLastTickAt = now;
        companionTurtle.everyBeatProgress = 0;
        startSteadyInterval();
    }

    function _schedulePendingBeatSync(turOrg, companionTurtle) {
        _clearPendingBeatSync(companionTurtle);
        if (typeof activity.logo._timerManager.setGuardedTimeout !== "function") {
            return;
        }
        const delayMs = Math.min(
            Math.max(0, turOrg.singer.activeNoteEndAt - Date.now()),
            MAX_TIMER_DELAY_MS
        );
        companionTurtle.everyBeatPendingSyncTimeout = activity.logo._timerManager.setGuardedTimeout(
            () => {
                companionTurtle.everyBeatPendingSyncTimeout = undefined;
                if (!companionTurtle.everyBeatActive || !companionTurtle.everyBeatSyncPending) {
                    return;
                }
                if (
                    typeof turOrg.singer?.activeNoteEndAt === "number" &&
                    turOrg.singer.activeNoteEndAt > Date.now()
                ) {
                    _schedulePendingBeatSync(turOrg, companionTurtle);
                    return;
                }
                _syncBeatInterval(turOrg);
            },
            delayMs,
            () => activity.logo.stopTurtle || !companionTurtle.everyBeatActive
        );
    }

    function _syncBeatInterval(turOrg, options = {}) {
        if (!turOrg || turOrg.companionTurtle === undefined || turOrg.companionTurtle === null) {
            return;
        }
        const companionTurtle = activity.turtles.ithTurtle(turOrg.companionTurtle);
        if (
            !companionTurtle ||
            !companionTurtle.everyBeatActive ||
            !companionTurtle.everyBeatEventName
        ) {
            return;
        }
        const durationMs = _getBeatDurationMs(turOrg);
        if (!_isValidBeatDelay(durationMs) || durationMs === companionTurtle.everyBeatDurationMs) {
            _clearPendingBeatSync(companionTurtle);
            companionTurtle.everyBeatSyncPending = false;
            return;
        }
        if (
            options.deferIfNoteActive &&
            (!turOrg.singer.bpm || turOrg.singer.bpm.length === 0) &&
            typeof turOrg.singer.activeNoteEndAt === "number" &&
            turOrg.singer.activeNoteEndAt > Date.now()
        ) {
            companionTurtle.everyBeatSyncPending = true;
            _schedulePendingBeatSync(turOrg, companionTurtle);
            return;
        }
        _scheduleBeatInterval(turOrg, companionTurtle, companionTurtle.everyBeatEventName, {
            preserveProgress: true
        });
    }

    function _syncAllBeatIntervals() {
        if (!activity.turtles || !Array.isArray(activity.turtles.turtleList)) {
            return;
        }
        for (const turOrg of activity.turtles.turtleList) {
            _syncBeatInterval(turOrg, { deferIfNoteActive: true });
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
            _syncBeatInterval(tur);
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

            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.bpm.push(_bpm);
            _syncBeatInterval(tur);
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
            _syncAllBeatIntervals();
            return (Singer.masterBPM * 0.25) / beatValue;
        }

        static syncBeatInterval(turtle) {
            _syncBeatInterval(activity.turtles.ithTurtle(turtle));
        }

        static syncAllBeatIntervals() {
            _syncAllBeatIntervals();
        }

        static onEveryNoteDo(action, isflow, receivedArg, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            const __listener = () => {
                _queueBeatAction(tur, action, blk);
            };

            const turtleID = tur.id;
            const eventName = "__everybeat_" + turtleID + "__";
            _addBeatListener(turtle, tur, eventName, blk ?? action, __listener, false, action);

            if (!tur.singer.beatList.includes("everybeat")) {
                tur.singer.beatList.push("everybeat");
            }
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
            const turOrg = activity.turtles.ithTurtle(orgTurtle);

            const __listener = (queueOnly = false) => {
                _followOwnerSettings(turOrg, tur);
                if (tur.running || queueOnly) {
                    _queueBeatAction(tur, action, blk);
                } else {
                    // Run the stack if the turtle has stopped running.
                    // runFromBlockNow does not mark the turtle as running,
                    // so do it here: while this batch is still waiting
                    // (for example on a note), the next beat must queue
                    // behind it instead of starting a second interpreter
                    // run that consumes the same queue. Logo clears the
                    // flag when the flow ends and on stop.
                    const actionBlk = activity.logo.actions[action];
                    if (actionBlk === undefined || actionBlk === null) {
                        return;
                    }
                    if (!activity.logo.stopTurtle) {
                        tur.running = true;
                    }
                    activity.logo.runFromBlockNow(
                        activity.logo,
                        turtle,
                        actionBlk,
                        isflow,
                        receivedArg
                    );
                }
            };

            // Set up the event listener for every beat
            const eventName = "__everybeat_" + turtle + "__";
            // A different block registering while the companion is
            // still running its opening action must not reset that
            // run: both blocks stay registered now, so clearing the
            // queue would cut off the first block's remaining blocks.
            // Only re-registering the same block replaces its run.
            const existingEntries = tur.listeners?.[eventName]?.beatListeners;
            const preserveRun =
                tur.running &&
                Array.isArray(existingEntries) &&
                existingEntries.length > 0 &&
                !existingEntries.some(entry => entry.key === (blk ?? action));
            if (!preserveRun) {
                tur.queue = [];
                // Re-registering invalidates any run still in flight
                // (the queues above are reset and initTurtle cancels
                // its timers), so a stale running flag must not queue
                // the replacement action behind a run that will never
                // consume it.
                tur.running = false;
                tur.parentFlowQueue = [];
                tur.unhighlightQueue = [];
                tur.parameterQueue = [];
                activity.logo.initTurtle(turtle);
            }
            _addBeatListener(turtle, tur, eventName, blk ?? action, __listener, true, action);

            if (preserveRun && tur.everyBeatActive) {
                // The beat interval is already running; keep its phase
                // and queue this block's opening action below everything
                // already waiting, so it runs after the active action's
                // remaining blocks instead of in the middle of them.
                tur.beatQueueInsertAt = 0;
                try {
                    __listener();
                } finally {
                    delete tur.beatQueueInsertAt;
                }
                return;
            }

            // Clear any existing beat timers and stale phase/duration metadata
            // before enabling synchronization and running the initial beat.
            _clearBeatTimers(tur);
            tur.everyBeatDurationMs = undefined;
            tur.everyBeatLastTickAt = undefined;
            tur.everyBeatProgress = 0;
            tur.everyBeatSyncPending = false;
            tur.everyBeatOwnerSettings = undefined;
            tur.everyBeatActive = true;
            tur.everyBeatEventName = eventName;
            // Only the new block's action runs on this first beat;
            // dispatching the event would run every registered block again.
            if (preserveRun) {
                tur.beatQueueInsertAt = 0;
                try {
                    __listener();
                } finally {
                    delete tur.beatQueueInsertAt;
                }
            } else {
                __listener();
            }
            _scheduleBeatInterval(turOrg, tur, eventName);
        }

        static onStrongBeatDo(beat, action, isflow, receivedArg, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Set up a listener for this turtle/onbeat combo.
            const __listener = () => {
                _queueBeatAction(tur, action, blk);
            };

            const turtleID = tur.id;
            const eventName = "__beat_" + beat + "_" + turtleID + "__";
            _addBeatListener(turtle, tur, eventName, blk ?? action, __listener, false, action);

            //remove any default strong beats other than "everybeat" or "offbeat"
            _clearDefaultStrongBeats(tur.singer);

            if (beat > tur.singer.beatsPerMeasure) {
                if (!tur.singer.factorList.includes(beat)) {
                    tur.singer.factorList.push(beat);
                }
            } else if (!tur.singer.beatList.includes(beat)) {
                tur.singer.beatList.push(beat);
            }
        }

        static onWeakBeatDo(action, isflow, receivedArg, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Set up a listener for this turtle/offbeat combo
            const __listener = () => {
                _queueBeatAction(tur, action, blk);
            };

            const turtleID = tur.id;
            const eventName = "__offbeat_" + turtleID + "__";
            _addBeatListener(turtle, tur, eventName, blk ?? action, __listener, false, action);

            if (!tur.singer.beatList.includes("offbeat")) {
                tur.singer.beatList.push("offbeat");
            }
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
            const count = tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1] / noteValue;
            // Dividing twice can leave 5 as 5.000000000000001, which is not equal to 5.
            return Number(count.toPrecision(15));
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
    };
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = setupMeterActions;
}
