// Copyright (c) 2014-2021 Walter Bender
// Copyright (c) 2015 Yash Khandelwal
// Copyright (c) 2020 Anindya Kundu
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

   Notation, Synth, instruments, instrumentsFilters,
   instrumentsEffects, Singer, Tone, CAMERAVALUE, 
   VIDEOVALUE, last, getIntervalDirection, getIntervalNumber,
   mixedNumber, rationalToFraction, StatusMatrix,
   getStatsFromNotation, delayExecution, DEFAULTVOICE, performanceTracker,
   requirejs, define, DEFAULTVOLUME, PREVIEWVOLUME, DEFAULTDELAY,
   OSCVOLUMEADJUSTMENT, TONEBPM, TARGETBPM, TURTLESTEP, NOTEDIV,
   MIN_HIGHLIGHT_DURATION_MS,
   NOMICERRORMSG, NANERRORMSG, NOSTRINGERRORMSG, NOBOXERRORMSG,
   NOACTIONERRORMSG, NOINPUTERRORMSG, NOSQRTERRORMSG, ZERODIVIDEERRORMSG,
   EMPTYHEAPERRORMSG, INVALIDPITCH, POSNUMBER, NOTATIONNOTE, NOTATIONDURATION,
   NOTATIONDOTCOUNT, NOTATIONTUPLETVALUE, NOTATIONROUNDDOWN,
   NOTATIONINSIDECHORD, NOTATIONSTACCATO, ManagedTimer,
   EmbeddedGraphicsScheduler, KokoroSpeech
 */

/*
   exported

   Queue, Logo, LogoDependencies
 */

// Constants moved to js/logoconstants.js to resolve circular dependency

/**
 * Resolves the performance instrumentation module.
 *
 * `performanceTracker` is loaded on demand (see `runLogoCommands`), so it is
 * absent for the whole of a normal run. Every instrumentation call site goes
 * through this accessor rather than repeating the `typeof` guard.
 *
 * @returns {Object|null} The tracker, or null when it has not been loaded.
 */
const getPerformanceTracker = () =>
    typeof performanceTracker === "undefined" ? null : performanceTracker;

/**
 * Whether performance profiling was asked for in the URL.
 *
 * Parses the query string rather than searching it for a substring, so that
 * `?noperformance=true`, `?x=performance=true` and `?performance=truex` are not
 * mistaken for `?performance=true`. `URLSearchParams` is guarded because it is
 * absent in very old browsers, where the answer should be "not asked for"
 * rather than a thrown error inside runLogoCommands.
 *
 * @returns {boolean}
 */
const _performanceRequestedInURL = () => {
    if (typeof window === "undefined" || !window.location || !window.location.search) {
        return false;
    }
    try {
        return new URLSearchParams(window.location.search).get("performance") === "true";
    } catch (e) {
        return false;
    }
};

/**
 * Most barlines one note is split at when writing notation. Splitting takes one
 * step per measure, so without a limit a tiny meter makes millions of tied
 * pieces, and a small enough measure never finishes. Saving as ABC slows down
 * sharply with more tied pieces, so the limit is kept low.
 */
const MAX_NOTATION_BARLINES = 1000;
const LOOP_BLOCK_NAMES = ["forever", "repeat", "while", "until"];

/**
 * How far apart two lengths in notation can be and still count as equal, so
 * float error doesn't move a barline split.
 */
const NOTATION_TOLERANCE = 1e-9;

/**
 * Splits a length that no single note can show, such as 5/8, into the notes that are tied
 * together to write it, longest first: 1/2 and 1/8. A length made of triplet notes, such as
 * 7/12, is split into triplet notes and plain notes (see tripletNoteLengths). Lengths that
 * are one note, dotted or not, and lengths made of other tuplets, such as quintuplets, are
 * returned whole.
 * @param {number} time - the length in whole notes
 * @param {number} [start=0] - where the note starts, in whole notes from the barline before it
 * @returns {number[]} lengths that add up to `time`
 */
const tiedNoteLengths = (time, start = 0) => {
    let left = Math.round(time * 128);
    if (Math.abs(time * 128 - left) > 1e-6) return tripletNoteLengths(time, start);
    // A breve with two dots, 448 of them, is the longest note there is.
    if (left > 448) return [time];

    const lengths = [];
    while (left > 0) {
        let longest = 0;
        for (let plain = 256; plain >= 1; plain /= 2) {
            for (const length of [plain, plain * 1.5, plain * 1.75]) {
                if (Number.isInteger(length) && length <= left) {
                    longest = Math.max(longest, length);
                }
            }
        }
        lengths.push(longest / 128);
        left -= longest;
    }
    return lengths.length > 1 ? lengths : [time];
};

/**
 * Splits a length made of triplet notes that no single note can show, such as 7/12, into a
 * triplet note tied to plain notes. The triplet part goes where it finishes or starts a
 * triplet group, so the plain notes fall on the beat: 7/12 is 1/12 and 1/2 when it starts
 * after two triplet eighths (at 5/12), and 1/2 and 1/12 when it starts on the barline.
 * Lengths that can't be split this way are returned whole.
 * @param {number} time - the length in whole notes
 * @param {number} start - where the note starts, in whole notes from the barline before it
 * @returns {number[]} lengths that add up to `time`
 */
const tripletNoteLengths = (time, start) => {
    // Counted in 384ths of a whole note, triplet notes are powers of two and plain notes are
    // multiples of three.
    const length = Math.round(time * 384);
    let position = Math.round(start * 384);
    const isTriplet = n => n > 0 && (n & (n - 1)) === 0;
    if (
        Math.abs(time * 384 - length) > 1e-6 ||
        Math.abs(start * 384 - position) > 1e-6 ||
        position < 0 ||
        isTriplet(length)
    ) {
        return [time];
    }

    // A position that plain notes can't reach is inside the triplet group of the largest
    // triplet note it is a multiple of, which is three of those notes long.
    const groupOf = at => 3 * (at & -at);
    const lengths = [];
    let left = length;
    if (position % 3 !== 0) {
        const group = groupOf(position);
        const head = Math.ceil(position / group) * group - position;
        if (head >= left) return [time];
        lengths.push(head / 384);
        position += head;
        left -= head;
    }

    const end = position + left;
    let tail = 0;
    if (end % 3 !== 0) {
        const group = groupOf(end);
        tail = end - Math.floor(end / group) * group;
        if (tail >= left) {
            if (!isTriplet(left)) return [time];
            tail = left;
        }
    }
    if (left > tail) lengths.push(...tiedNoteLengths((left - tail) / 384));
    if (tail > 0) lengths.push(tail / 384);
    return lengths;
};

/**
 * @class
 * @classdesc Queue entry for managing running blocks.
 */
class Queue {
    /**
     * @constructor
     * @param blk - block
     * @param count - count
     * @param parentBlk - parent block
     * @param args - arguments
     */
    constructor(blk, count, parentBlk, args) {
        this.blk = blk;
        this.count = count;
        this.parentBlk = parentBlk;
        this.args = args;
    }

    /**
     * Obtains a Queue instance from the object pool or allocates a new one.
     * Minimizes heap allocations and GC pressure in tight execution loops.
     *
     * @param {*} blk - block
     * @param {number} count - count
     * @param {*} parentBlk - parent block
     * @param {*} args - arguments
     * @returns {Queue}
     */
    static obtain(blk, count, parentBlk, args) {
        if (Queue._pool.length > 0) {
            const item = Queue._pool.pop();
            item.blk = blk;
            item.count = count;
            item.parentBlk = parentBlk;
            item.args = args;
            return item;
        }
        return new Queue(blk, count, parentBlk, args);
    }

    /**
     * Recycles a Queue instance into the pool for reuse.
     *
     * @param {Queue} item
     */
    static recycle(item) {
        if (item && item instanceof Queue && Queue._pool.length < 512) {
            item.args = null;
            item.fromEvent = false;
            Queue._pool.push(item);
        }
    }
}

Queue._pool = [];

// Single authoritative monotonic counter for internal stage listener names.
// Shared across all Logo instances and never reset across stop/restart/cleanup.
let _nextListenerId = 0;

// Blocks whose value can change between running a Note's blocks and playing the note.
// A graphics block in a Note keeps the values it was given. Blocks that read the mouse,
// such as x or heading, are left out: they depend on the graphics before them in the note.
const KEPT_VALUE_BLOCKS = new Set([
    "box",
    "namedbox",
    "arg",
    "namedarg",
    "heap",
    "pop",
    "indexHeap",
    "heapLength",
    "heapEmpty"
]);

/**
 * @classdesc Logo owns global execution, scheduling, widget and session context, notation and
 * export, synth and transport, camera and shared resources, and orchestration state.
 */
class Logo {
    /**
     * @constructor
     * @param {Object|LogoDependencies} activityOrDeps - Either a LogoDependencies object
     *     (preferred) or a legacy Activity object. When an Activity is passed it is
     *     converted automatically via {@link LogoDependencies.fromActivity}.
     *
     * @example
     * // Activity pattern (backward-compatible)
     * const logo = new Logo(activity);
     *
     * @example
     * // Explicit dependency pattern
     * const deps = LogoDependencies.fromActivity(activity);
     * const logo = new Logo(deps);
     */
    constructor(activityOrDeps) {
        // `errorHandler` is the single property that distinguishes a
        // LogoDependencies container from a legacy Activity object (which uses
        // `errorMsg` instead). instanceof is checked first as the strongest
        // signal; the typeof clause is a fallback for plain objects that satisfy
        // the shape but are not formal instances (e.g. after jest.resetModules()
        // clears module identity). When the project migrates to ES modules the
        // require fallback and typeof clause can be removed.
        const LD =
            typeof LogoDependencies !== "undefined"
                ? LogoDependencies
                : require("./LogoDependencies");
        const isExplicitDeps =
            activityOrDeps instanceof LD ||
            (activityOrDeps !== null &&
                activityOrDeps !== undefined &&
                typeof activityOrDeps.errorHandler === "function");

        if (isExplicitDeps) {
            // Explicit dependency container: use directly and build a
            // compatibility facade so callers that expect an activity object
            // still work (Notation constructor, plugins, getStatsFromNotation).

            this.deps = activityOrDeps;
            const deps = this.deps;
            this.activity = {
                blocks: deps.blocks,
                turtles: deps.turtles,
                stage: deps.stage,
                errorMsg: (msg, blk) => deps.errorHandler(msg, blk),
                hideMsgs: () => deps.messageHandler.hide(),
                saveLocally: () => deps.storage.saveLocally(),
                get showBlocksAfterRun() {
                    return deps.config.showBlocksAfterRun;
                },
                set showBlocksAfterRun(value) {
                    deps.config.showBlocksAfterRun = value;
                },
                onStopTurtle: deps.callbacks.onStopTurtle,
                onRunTurtle: deps.callbacks.onRunTurtle,
                refreshCanvas: () => deps.refreshCanvas(),
                textMsg: msg => deps.textMsg(msg),
                save: deps.save,
                statsWindow: deps.statsWindow,
                logo: this
            };
        } else {
            // Activity pattern: preserve the original reference for backward
            // compatibility and derive deps through the factory.
            this.activity = activityOrDeps;
            const LD =
                typeof LogoDependencies !== "undefined"
                    ? LogoDependencies
                    : require("./LogoDependencies");
            this.deps = LD.fromActivity(activityOrDeps);
        }

        // Bind commonly-used dependencies locally for readability
        this.blocks = this.deps.blocks;
        this.turtles = this.deps.turtles;
        this.stage = this.deps.stage;

        this.blockList = this.blocks.blockList;
        this._onStopTurtle = this.deps.callbacks.onStopTurtle;
        this._onRunTurtle = this.deps.callbacks.onRunTurtle;

        // Widgets
        this.reflection = null;
        this.phraseMaker = null;
        this.legoWidget = null;
        this.pitchDrumMatrix = null;
        this.arpeggio = null;
        this.rhythmRuler = null;
        this.timbre = null;
        this.pitchStaircase = null;
        this.temperament = null;
        this.tempo = null;
        this.pitchSlider = null;
        this.musicKeyboard = null;
        this.modeWidget = null;
        this.Oscilloscope = null;
        this.oscilloscopeTurtles = [];
        this.meterWidget = null;
        this.statusMatrix = null;
        this.legobricks = null;
        this.sample = null;
        this.aiMusic = null;
        this.aiDebugger = null;

        this.evalFlowDict = {};
        this.evalArgDict = {};
        this.evalParameterDict = {};
        this.evalSetterDict = {};
        this.evalOnStartList = {};
        this.evalOnStopList = {};
        this.pluginVars = {};
        this.pluginReturnValue = null;

        this.eventList = {};
        this.receivedArg = null;
        // Set while a graphics block in a Note reads its arguments: block id to value
        this._keptValues = null;
        // Filled while a block in a Note evaluates its arguments: block id to value
        this._argValues = null;

        this.inputValues = {};
        this.boxes = {};
        this.actions = {};
        this.returns = {};
        // Set by the Return block, read by runCalculation
        this.returned = {};
        this.turtleHeaps = {};
        this.turtleDicts = {};

        // We store each case arg and flow by switch block no. and turtle
        this.switchCases = {};
        this.switchBlocks = {};

        // Related to running programs
        this._lastNoteTimeout = null;
        this._valueBarTimeout = null;
        this._alreadyRunning = false;
        this._prematureRestart = false;
        this._runningBlock = null;
        this._ignoringBlock = null;
        this._currentlyHighlightedBlock = null;

        this.time = 0;
        this.firstNoteTime = null;
        this.firstNoteAudioTime = null;
        this._turtleDelay = 0;
        this.sounds = [];
        this.cameraID = null;
        this.stopTurtle = false;
        // Changes whenever a run starts or stops, so late callbacks can tell their run is over.
        this.runGeneration = 0;
        this.lastKeyCode = null;
        this.setCameraID = this.setCameraID.bind(this);

        // Widget-related attributes
        this.showPitchDrumMatrix = false;
        this.inPitchDrumMatrix = false;
        this.inRhythmRuler = false;
        this.rhythmRulerMeasure = null;
        this.inPitchStaircase = false;
        this.inTempo = false;
        this.inPitchSlider = false;
        this.inMusicKeyboard = false;
        this._currentDrumBlock = null;
        this.inTimbre = false;
        this.inSample = false;
        this.inReflectionMatrix = false;
        this.inArpeggio = false;
        this.arpeggioTurtle = null;
        this.insideModeWidget = false;
        this.insideMeterWidget = false;
        this.insideTemperament = false;

        // pitch-rhythm matrix
        this.inMatrix = false;
        this.inLegoWidget = false;
        this.tupletRhythms = {};
        this.addingNotesToTuplet = {};
        this.drumBlocks = [];
        this.pitchBlocks = [];

        // Parameters used by duplicate block
        this.connectionStore = {};
        this.connectionStoreLock = false;

        // tuplet
        this.tuplet = {};
        this.tupletParams = {};

        // object that deals with notations
        this._notation = new this.deps.classes.Notation(this.activity);

        // parameters used by notations
        this.notationOutput = "";
        this.notationNotes = {};
        this.MIDIOutput = "";
        this.guitarOutputHead = "";
        this.guitarOutputEnd = "";
        this.runningLilypond = false;
        this.collectingStats = false;
        this.runningAbc = false;
        this.runningMxml = false;
        this.runningMIDI = false;
        this._checkingCompletionState = false;
        this._exportNotationFinished = false;
        // Set while status or oscilloscope blocks run ahead of the start blocks.
        this._startBlocksPending = false;
        this.recording = false;

        // Buffer for recording musical output (Issue #2330)
        // This allows saving Lilypond/ABC notation from interactive sessions
        this.recordingBuffer = {
            hasData: false,
            notationOutput: "",
            notationNotes: {},
            notationStaging: {},
            notationDrumStaging: {}
        };

        this.temperamentSelected = [];
        this._userTemperament = "equal";
        this.customTemperamentDefined = false;
        this.specialArgs = [];

        // Load the default synthesizer
        this.synth = new this.deps.classes.Synth();
        this.synth.activity = this.activity; // Reference for voice tracking
        this.synth.changeInTemperament = false;
        this._synthsInitialized = false;
        this._executionRequest = null;
        this._pendingPlayRequest = null;

        // Persistent user-selected temperament (survives across runs).
        this._userTemperament = null;

        // Mode widget
        this.modeBlock = null;

        // Meter widget
        this._meterBlock = null;

        // Status matrix
        this.inStatusMatrix = false;
        this.inOscilloscope = false;
        this.updatingStatusMatrix = false;
        this.statusFields = [];

        // Midi Data
        this._midiData = {};

        this._syncCounter = 0;
        this._YIELD_AFTER_SYNC_RUNS = 1000;
        this._EXPORT_YIELD_AFTER_SYNC_RUNS = 100; // Sync yield threshold during exports.
        this._resetExportSteps();
        this._MAX_ITERATIONS = 1000000;
        this._iterationBudget = this._MAX_ITERATIONS + 1;

        // When running in step-by-step mode, the next command to run
        // is queued here.
        this.stepQueue = {};
        this._unhighlightStepQueue = {};

        this.svgOutput = "";
        this.svgBackground = true;

        this.mic = null;
        this.volumeAnalyser = null;
        this.pitchAnalyser = null;

        // Centralized timer management for zombie-timer prevention.
        // All setTimeout/setInterval calls in the execution engine are routed
        // through this manager, allowing doStopTurtles() to cancel every
        // pending timer in one sweep. This fixes ghost turtle movements,
        // phantom sounds, and stale block highlighting that occur when the
        // user presses Stop while animations are in-flight.
        if (typeof ManagedTimer !== "undefined") {
            this._timerManager = new ManagedTimer();
        } else {
            // Node.js / Jest environment — require the module
            try {
                const ManagedTimerCtor = require("./utils/ManagedTimer");
                this._timerManager = new ManagedTimerCtor();
            } catch (e) {
                // Fallback: create a minimal shim so the engine still works
                this._timerManager = {
                    _activeTimers: new Set(),
                    _activeIntervals: new Set(),
                    totalCreated: 0,
                    totalCancelled: 0,
                    totalFired: 0,
                    totalSuppressed: 0,
                    get activeCount() {
                        return this._activeTimers.size + this._activeIntervals.size;
                    },
                    setTimeout(cb, delay) {
                        return setTimeout(cb, delay);
                    },
                    setGuardedTimeout(cb, delay, guard) {
                        return setTimeout(() => {
                            if (!guard()) cb();
                        }, delay);
                    },
                    clearAll() {
                        return 0;
                    },
                    getStats() {
                        return {
                            active: 0,
                            created: 0,
                            cancelled: 0,
                            fired: 0,
                            suppressed: 0
                        };
                    }
                };
            }
        }
        if (this.synth) {
            this.synth._timerManager = this._timerManager;
        }

        this._graphicsScheduler = new EmbeddedGraphicsScheduler(this);
    }

    // ========= Setters, Getters =================================================================

    /**
     * @param {Function} onStopTurtle
     */
    set onStopTurtle(onStopTurtle) {
        this._onStopTurtle = onStopTurtle;
    }

    /**
     * @returns {Function}
     */
    get onStopTurtle() {
        return this._onStopTurtle;
    }

    /**
     * @param {Function} onRunTurtle
     */
    set onRunTurtle(onRunTurtle) {
        this._onRunTurtle = onRunTurtle;
    }

    /**
     * @returns {Function}
     */
    get onRunTurtle() {
        return this._onRunTurtle;
    }

    /**
     * @param {Number} turtleDelay - pause between each block as the program executes
     */
    set turtleDelay(turtleDelay) {
        this._turtleDelay = turtleDelay;
    }

    /**
     * @returns {Number} pause between each block as the program executes
     */
    get turtleDelay() {
        return this._turtleDelay;
    }

    /**
     * A block that stops the run on an error leaves it running, so end it as Stop does.
     * @param {boolean} stopTurtle
     */
    set stopTurtle(stopTurtle) {
        if (stopTurtle && !this._stopTurtle) {
            setTimeout(() => {
                if (this._stopTurtle && (this._alreadyRunning || this.turtles.running())) {
                    this.doStopTurtles();
                }
            }, 0);
        }
        this._stopTurtle = stopTurtle;
    }

    /**
     * @returns {boolean}
     */
    get stopTurtle() {
        return this._stopTurtle;
    }

    /**
     * @returns {Object} object of Notation
     */
    get notation() {
        return this._notation;
    }

    /**
     * Access the managed timer instance for diagnostics or external cancellation.
     * @returns {ManagedTimer} The timer manager used by the execution engine.
     */
    get timerManager() {
        return this._timerManager;
    }

    // ========= Utilities ========================================================================

    /**
     * Restores any broken connections made in duplicate notes clamps.
     *
     * @returns {void}
     */
    _restoreConnections() {
        for (const turtle in this.connectionStore) {
            for (const blk in this.connectionStore[turtle]) {
                const n = this.connectionStore[turtle][blk].length;
                for (let i = 0; i < n; i++) {
                    const obj = this.connectionStore[turtle][blk].pop();
                    this.blockList[obj[0]].connections[obj[1]] = obj[2];
                    if (obj[2] !== null && obj[2] !== undefined) {
                        this.blockList[obj[2]].connections[0] = obj[0];
                    }
                }
            }
        }
    }

    /**
     * Gets the connections of the blocks a duplicate notes clamp has broken,
     * as _restoreConnections() will leave them, without restoring them.
     *
     * @returns {Map<number, Array>} block index -> connections
     */
    getRestoredConnections() {
        const restored = new Map();
        const connectionsOf = blk => {
            if (!restored.has(blk)) restored.set(blk, [...this.blockList[blk].connections]);
            return restored.get(blk);
        };

        for (const turtle in this.connectionStore) {
            for (const blk in this.connectionStore[turtle]) {
                for (const [child, c, next] of this.connectionStore[turtle][blk]) {
                    connectionsOf(child)[c] = next;
                    if (next !== null && next !== undefined) connectionsOf(next)[0] = child;
                }
            }
        }

        return restored;
    }

    /**
     * Preps synths for each turtle.
     *
     * @returns {void}
     */
    prepSynths() {
        if (this._synthsInitialized) {
            // Ensure any newly added turtles (e.g., companion turtles) are
            // initialized without disrupting existing turtles' runtime state.
            for (const turtle of Object.keys(this.turtles.turtleList)) {
                if (turtle in this.deps.instruments) {
                    continue;
                }

                const tur = this.turtles.ithTurtle(turtle);
                this.deps.instruments[turtle] = {};
                this.deps.instrumentsFilters[turtle] = {};
                this.deps.instrumentsEffects[turtle] = {};

                if (!(DEFAULTVOICE in this.deps.instruments[turtle])) {
                    this.synth.createDefaultSynth(turtle);
                }

                for (const instrumentName in this.deps.instruments[0]) {
                    if (this.synth.isMultisampleAlias?.(instrumentName)) continue;
                    if (!(instrumentName in this.deps.instruments[turtle])) {
                        this.synth.loadSynth(turtle, instrumentName);

                        if (instrumentName in this.deps.instrumentsFilters[0]) {
                            this.deps.instrumentsFilters[turtle][instrumentName] =
                                this.deps.instrumentsFilters[0][instrumentName];
                        }

                        if (instrumentName in this.deps.instrumentsEffects[0]) {
                            this.deps.instrumentsEffects[turtle][instrumentName] =
                                this.deps.instrumentsEffects[0][instrumentName];
                        }
                    }
                }

                const currentMasterVolume =
                    typeof Singer !== "undefined" &&
                    Singer.masterVolume &&
                    Singer.masterVolume.length > 0
                        ? last(Singer.masterVolume)
                        : DEFAULTVOLUME;

                tur.singer.synthVolume = {
                    "electronic synth": [currentMasterVolume],
                    "noise1": [currentMasterVolume],
                    "noise2": [currentMasterVolume],
                    "noise3": [currentMasterVolume]
                };
                tur.singer.synthVolume[DEFAULTVOICE] = [currentMasterVolume];

                for (const synth in tur.singer.synthVolume) {
                    this.deps.Singer.setSynthVolume(this, turtle, synth, currentMasterVolume);
                }
            }
            return;
        }
        this.synth.newTone();

        for (const turtle of Object.keys(this.turtles.turtleList)) {
            const tur = this.turtles.ithTurtle(turtle);

            if (!(turtle in this.deps.instruments)) {
                this.deps.instruments[turtle] = {};
                this.deps.instrumentsFilters[turtle] = {};
                this.deps.instrumentsEffects[turtle] = {};
            }

            // Make sure there is a default synth for each turtle
            if (!(DEFAULTVOICE in this.deps.instruments[turtle])) {
                this.synth.createDefaultSynth(turtle);
            }

            // Copy any preloaded synths from the default turtle
            for (const instrumentName in this.deps.instruments[0]) {
                if (this.synth.isMultisampleAlias?.(instrumentName)) continue;
                if (!(instrumentName in this.deps.instruments[turtle])) {
                    this.synth.loadSynth(turtle, instrumentName);

                    // Copy any filters
                    if (instrumentName in this.deps.instrumentsFilters[0]) {
                        this.deps.instrumentsFilters[turtle][instrumentName] =
                            this.deps.instrumentsFilters[0][instrumentName];
                    }

                    // ...and any effects
                    if (instrumentName in this.deps.instrumentsEffects[0]) {
                        this.deps.instrumentsEffects[turtle][instrumentName] =
                            this.deps.instrumentsEffects[0][instrumentName];
                    }
                }
            }

            tur.singer.synthVolume = {
                "electronic synth": [DEFAULTVOLUME],
                "noise1": [DEFAULTVOLUME],
                "noise2": [DEFAULTVOLUME],
                "noise3": [DEFAULTVOLUME]
            };
            tur.singer.synthVolume[DEFAULTVOICE] = [DEFAULTVOLUME];
        }

        for (const turtle of Object.keys(this.turtles.turtleList)) {
            // Cache ithTurtle result to avoid redundant function calls in inner loop
            const tur = this.turtles.ithTurtle(turtle);
            for (const synth in tur.singer.synthVolume) {
                this.deps.Singer.setSynthVolume(this, turtle, synth, DEFAULTVOLUME);
            }
        }
        this._synthsInitialized = true;
    }

    /**
     * Initialises and starts a default synth.
     *
     * @param turtle
     * @returns {void}
     */
    resetSynth(turtle) {
        if (!(DEFAULTVOICE in this.deps.instruments[turtle])) {
            this.synth.createDefaultSynth(turtle);
        }

        this.deps.Singer.resetMasterVolume(this);
        for (const t of Object.keys(this.turtles.turtleList)) {
            // Cache ithTurtle result to avoid redundant function calls in inner loop
            const tur = this.turtles.ithTurtle(t);
            for (const synth in tur.singer.synthVolume) {
                this.deps.Singer.setSynthVolume(this, t, synth, DEFAULTVOLUME);
            }
        }

        this.synth.start();
    }

    /**
     * Initialises the microphone.
     *
     * @returns {void}
     */
    initMediaDevices() {
        if (this.mic && typeof this.mic.close === "function") {
            this.mic.close();
        }

        const mic = new this.deps.Tone.UserMedia();
        const onMicError = () => {
            this.deps.errorHandler(NOMICERRORMSG);
            // Only forget this mic if a newer one has not replaced it.
            if (this.mic === mic) {
                this.mic = null;
            }
        };

        this.mic = mic;
        this.limit = 16384;
        // The analysers were connected to the old mic. Drop them so the
        // Loudness and Pitchness blocks connect new ones to this mic.
        this.volumeAnalyser = null;
        this.pitchAnalyser = null;

        try {
            // open() is async: a blocked or missing microphone rejects
            // the promise rather than throwing here.
            const opening = mic.open();
            if (opening && typeof opening.then === "function") {
                opening.then(() => {
                    // A newer mic replaced this one while it was opening,
                    // so close this stream rather than leave it running.
                    if (this.mic !== mic && typeof mic.close === "function") {
                        mic.close();
                    }
                }, onMicError);
            }
        } catch (e) {
            onMicError();
        }
    }

    /**
     * Clears note params.
     *
     * @param {Object} turtle - Turtle object
     * @param blk
     * @param drums
     * @returns {void}
     */
    clearNoteParams(turtle, blk, drums) {
        turtle.singer.oscList[blk] = [];
        turtle.singer.noteBeat[blk] = [];
        turtle.singer.noteBeatValues[blk] = [];
        turtle.singer.noteValue[blk] = null;
        turtle.singer.notePitches[blk] = [];
        turtle.singer.noteOctaves[blk] = [];
        turtle.singer.noteCents[blk] = [];
        turtle.singer.noteHertz[blk] = [];
        turtle.singer.embeddedGraphics[blk] = [];
        turtle.singer.noteDrums[blk] = drums !== null ? drums : [];
    }

    /**
     * Speaks the given text aloud.
     *
     * Two engines are available. The Web Speech API is the default because it
     * costs nothing: it is already in the browser, it works offline, and it
     * starts talking immediately. Kokoro is a neural voice that sounds much
     * more human, but it has to fetch about 92 MB of weights the first time it
     * runs, so it is opt-in rather than the default. See js/kokoro-speech.js.
     *
     * @param {string} text
     * @returns {void}
     */
    processSpeak(text) {
        // The Speak block used to run on meSpeak, a JavaScript port of espeak
        // that was bundled with the app. It was heavy, it sounded robotic, and
        // it was eventually dropped, which left the block doing nothing at all.

        const phrase = text === null || text === undefined ? "" : String(text);
        if (phrase.trim() === "") {
            return;
        }

        const kokoro = this._kokoroIfEnabled();
        if (kokoro !== null) {
            kokoro.speak(phrase);
            return;
        }

        this._speakWithWebSpeech(phrase);
    }

    /**
     * Silences anything the Speak block still has queued, whichever engine is
     * doing the talking.
     *
     * Called when a run starts and when Stop is pressed, so speech left over
     * from a previous run never bleeds into the next one.
     *
     * @returns {void}
     */
    _cancelSpeech() {
        if (this._kokoroSpeech) {
            this._kokoroSpeech.cancel();
        }
        if (typeof window !== "undefined" && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
    }

    /**
     * The Kokoro engine, but only if the user has asked for it.
     *
     * Turned on for the current page with "?kokoro=true", or persistently by
     * setting "kokoroSpeech" to "on" in localStorage. The URL flag does not
     * change localStorage. Building the engine is cheap and downloads nothing;
     * the weights are only fetched once something is actually spoken.
     *
     * @returns {KokoroSpeech|null} null when it is switched off or unavailable
     */
    _kokoroIfEnabled() {
        let enabled = false;
        try {
            if (
                typeof URLSearchParams !== "undefined" &&
                typeof window !== "undefined" &&
                window.location &&
                window.location.search
            ) {
                enabled = new URLSearchParams(window.location.search).get("kokoro") === "true";
            }

            if (!enabled) {
                enabled =
                    typeof localStorage !== "undefined" &&
                    localStorage.getItem("kokoroSpeech") === "on";
            }
        } catch (e) {
            // Storage can be blocked outright in a locked-down profile.
            return null;
        }
        if (!enabled) {
            return null;
        }

        if (!this._kokoroSpeech) {
            const Speech =
                typeof KokoroSpeech !== "undefined"
                    ? KokoroSpeech
                    : typeof window !== "undefined" && window.KokoroSpeech;
            if (!Speech) {
                return null;
            }
            this._kokoroSpeech = new Speech({
                onProgress: progress => this._showKokoroProgress(progress)
            });
        }
        return this._kokoroSpeech;
    }

    /**
     * Shows Kokoro model-loading progress through Music Blocks' existing popup.
     *
     * @param {object} progress - Transformers.js progress information
     * @returns {void}
     */
    _showKokoroProgress(progress) {
        if (!progress || typeof progress.progress !== "number") {
            return;
        }

        const percent = Math.max(0, Math.min(100, Math.round(progress.progress)));
        this.deps.textMsg(_("Downloading Kokoro voice: %s").replace(/%s/g, `${percent}%`));
    }

    /**
     * Speaks a phrase with the browser's built-in synthesizer.
     *
     * @param {string} phrase
     * @returns {void}
     */
    _speakWithWebSpeech(phrase) {
        // Bail quietly if we're somewhere without the API (an older browser, a
        // test runner, a server-side render). Speaking is a nice-to-have, so a
        // missing synthesizer should never throw and take a running project down.
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
            return;
        }

        const synth = window.speechSynthesis;

        // Nothing is cancelled here on purpose. The synthesizer keeps its own
        // queue, so two Speak blocks one after another are read one after the
        // other instead of the second cutting the first off mid-word. Leftover
        // speech from an earlier run is cleared by _cancelSpeech() when the next
        // run starts or when Stop is pressed.
        const utterance = new SpeechSynthesisUtterance(phrase);

        // Try to pronounce the words in the child's own language rather than
        // reading them as if they were English. We look for a voice that
        // matches the current locale and quietly fall back to the browser
        // default if there isn't one.
        const preferredLang = navigator.language || "en-US";
        const voice = this._pickSpeechVoice(synth, preferredLang);
        if (voice) {
            utterance.voice = voice;
            utterance.lang = voice.lang;
        } else {
            utterance.lang = preferredLang;
        }

        // Calm, clear defaults that read well for kids: normal speed, natural
        // pitch, full volume.
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        utterance.onerror = event => {
            // "interrupted" and "canceled" are what a Stop or a fresh Run looks
            // like from in here, so they aren't worth surfacing.
            if (event.error === "interrupted" || event.error === "canceled") {
                return;
            }
            console.warn(`Speak block: speech synthesis failed (${event.error}).`);
        };

        synth.speak(utterance);
    }

    /**
     * Picks the best available speech-synthesis voice for a language.
     *
     * @param {SpeechSynthesis} synth - the window.speechSynthesis instance
     * @param {string} preferredLang - a BCP-47 tag like "hi-IN" or "es"
     * @returns {SpeechSynthesisVoice|null} the best match, or null to let the
     *     browser choose its own default
     */
    _pickSpeechVoice(synth, preferredLang) {
        // getVoices() is famously empty on the very first call in some browsers:
        // Chrome loads the list asynchronously and fires 'voiceschanged' a beat
        // later. By the time a child actually presses Run the list has almost
        // always populated. If it hasn't yet, returning null just lets the
        // browser pick its own default, which is still perfectly fine.
        const voices = synth.getVoices();
        if (!voices || voices.length === 0) {
            return null;
        }

        const wanted = preferredLang.toLowerCase();
        const base = wanted.split("-")[0];

        // Prefer an exact locale match ("hi-IN"), then any voice for the same
        // language ("hi-*"), and otherwise let the browser decide.
        return (
            voices.find(v => v.lang && v.lang.toLowerCase() === wanted) ||
            voices.find(v => v.lang && v.lang.toLowerCase().split("-")[0] === base) ||
            null
        );
    }

    /**
     * Shows information: with camera, in image form, at URL, as text.
     *
     * @param turtle
     * @param blk
     * @param arg0
     * @param arg1
     * @returns {void}
     */
    processShow(turtle, blk, arg0, arg1) {
        const requiredTurtle = this.turtles.getTurtle(turtle);
        if (typeof arg1 === "string") {
            const len = arg1.length;
            if (len === 14 && arg1.slice(0, 14) === CAMERAVALUE) {
                if (this.deps.utils.doUseCamera) {
                    this.deps.utils.doUseCamera(
                        [arg0],
                        this.turtles,
                        turtle,
                        false,
                        this.cameraID,
                        this.setCameraID,
                        (msg, blk) => this.deps.errorHandler(msg, blk)
                    );
                }
            } else if (len === 13 && arg1.slice(0, 13) === VIDEOVALUE) {
                if (this.deps.utils.doUseCamera) {
                    this.deps.utils.doUseCamera(
                        [arg0],
                        this.turtles,
                        turtle,
                        true,
                        this.cameraID,
                        this.setCameraID,
                        (msg, blk) => this.deps.errorHandler(msg, blk)
                    );
                }
            } else if (
                (len > 10 && arg1.startsWith("data:image")) ||
                (len > 8 && arg1.startsWith("https://")) ||
                (len > 7 && arg1.startsWith("http://")) ||
                (len > 7 && arg1.startsWith("file://"))
            ) {
                requiredTurtle.doShowImage(arg0, arg1);
            } else {
                requiredTurtle.doShowText(arg0, arg1);
            }
        } else {
            const dock2 =
                typeof arg1 === "object" && blk !== null && blk !== undefined
                    ? this.blockList?.[blk]?.connections?.[2]
                    : undefined;
            if (
                dock2 !== null &&
                dock2 !== undefined &&
                this.blockList?.[dock2]?.name === "loadFile"
            ) {
                if (arg1) {
                    requiredTurtle.doShowText(arg0, arg1[1]);
                } else {
                    this.deps.errorHandler(_("You must select a file."));
                }
            } else {
                requiredTurtle.doShowText(arg0, arg1);
            }
        }
    }

    // ========================================================================

    /**
     * Sets the cameraID property.
     *
     * @param id
     * @returns {void}
     */
    setCameraID(id) {
        this.cameraID = id;
    }

    // ========= Action ===========================================================================

    /**
     * Constructs a globally unique stage listener name for a block or action activation.
     *
     * Uses a single module-scoped monotonically increasing counter (`_nextListenerId`)
     * shared across all `Logo` instances so repeated, nested, or cross-turtle activations
     * cannot overwrite each other on the shared stage. The counter is never reset on stop,
     * restart, or listener cleanup.
     *
     * Note: User-defined `ListenBlock` / `DispatchBlock` events accept arbitrary strings
     * without a reserved prefix, so uniqueness is guaranteed across all callers of this
     * constructor (and does not collide with `__...__` beat pub-sub channels), though a
     * user could theoretically type a matching string.
     *
     * @param {string} prefix - Action or block identifier (e.g. `"crescendo"`, `"playnote"`).
     *   Leading/trailing underscores are stripped so `_playnote_` prefix invariants are
     *   preserved (`signal.startsWith("_playnote_")`).
     * @param {number|string|null|undefined} blk - Block index in `blockList` (including `0`),
     *   or `null`/`undefined` (e.g. in exported JS execution, normalized to `"none"`).
     * @param {number|string|null|undefined} [turtle] - Optional turtle index (including `0`).
     * @returns {string} Globally unique listener name, e.g. `"_crescendo_0_5_1"`.
     */
    static constructListenerName(prefix, blk, turtle) {
        const cleanPrefix = String(prefix || "listener").replace(/^_+|_+$/g, "") || "listener";
        const blkPart = blk !== undefined && blk !== null ? blk : "none";
        _nextListenerId += 1;
        if (turtle !== undefined && turtle !== null) {
            return `_${cleanPrefix}_${turtle}_${blkPart}_${_nextListenerId}`;
        }
        return `_${cleanPrefix}_${blkPart}_${_nextListenerId}`;
    }

    static dispatchClampSignals(signals, stage, listeners) {
        // Recursive Duplicate calls share an end block. Each visit ends one call.
        let finishedDuplicate = false;
        let visitedClamps;
        while (signals.length > 0) {
            const signal = signals[signals.length - 1];
            if (typeof signal === "string" && signal.startsWith("_duplicate_")) {
                if (finishedDuplicate) break;
                finishedDuplicate = true;
            }
            // Unique names distinguish callbacks. A shared exit visits each block once.
            const clamp = listeners?.[signal]?.clampBlock;
            if (clamp !== undefined) {
                if (!visitedClamps) visitedClamps = new Set();
                if (visitedClamps.has(clamp)) break;
                visitedClamps.add(clamp);
            }
            signals.pop();
            if (signal !== null && signal !== undefined) stage.dispatchEvent(signal);
        }
    }

    /**
     * Instance wrapper for {@link Logo.constructListenerName}.
     *
     * @param {string} prefix - Action or block identifier.
     * @param {number|string|null|undefined} blk - Block index, or `null`/`undefined`.
     * @param {number|string|null|undefined} [turtle] - Optional turtle index.
     * @returns {string} Globally unique listener name.
     */
    constructListenerName(prefix, blk, turtle) {
        return Logo.constructListenerName(prefix, blk, turtle);
    }

    /**
     * Sets a named listener after removing any existing listener in the same place.
     *
     * @param {Number} turtle - Turtle index in turtles.turtleList
     * @param {String} listenerName
     * @param {Function} listener
     * @param {boolean} persistent - when true, clearTurtleListeners() leaves this
     *  listener attached on stop/completion (e.g. a Listen block's click handler
     *  is meant to keep firing after the run that registered it has ended).
     * @returns {void}
     */
    setTurtleListener(turtle, listenerName, listener, persistent = false) {
        const tur = this.turtles.ithTurtle(turtle);
        if (listenerName in tur.listeners) {
            this.stage.removeEventListener(listenerName, tur.listeners[listenerName], false);
        }

        listener.persistent = persistent;
        tur.listeners[listenerName] = listener;
        this.stage.addEventListener(listenerName, listener, false);
    }

    /**
     * Removes active event listeners from all turtles and clears listener objects.
     *
     * @param {boolean} preservePersistent - when true, listeners registered as
     *  persistent (see setTurtleListener) are left attached instead of removed.
     * @returns {void}
     */
    clearTurtleListeners(preservePersistent = false) {
        for (const capture of [...(this.instrumentCaptures || [])].reverse()) capture.abort();
        for (const turtle of this.turtles.turtleList) {
            if (turtle && turtle.listeners) {
                for (const listenerName in turtle.listeners) {
                    const listener = turtle.listeners[listenerName];
                    if (preservePersistent && listener && listener.persistent) {
                        continue;
                    }
                    this.stage.removeEventListener(listenerName, listener, false);
                    delete turtle.listeners[listenerName];
                }
            }
        }
    }

    /**
     * Sets a listener to the triggering (dispatch) block (usually the hidden block) for a clamp block.
     *
     * @param blk
     * @param turtle
     * @param {string} listenerName
     * @returns {void}
     */
    setDispatchBlock(blk, turtle, listenerName) {
        const tur = this.turtles.ithTurtle(turtle);

        let nextBlock = null;
        if (tur.singer.backward.length > 0) {
            const c =
                this.blockList[this.deps.utils.last(tur.singer.backward)].name === "backward"
                    ? 1
                    : 2;
            if (
                this.blocks.sameGeneration(
                    this.blockList[this.deps.utils.last(tur.singer.backward)].connections[c],
                    blk
                )
            ) {
                nextBlock = this.blockList[blk].connections[0];
            } else {
                nextBlock = this.deps.utils.last(this.blockList[blk].connections);
            }
        } else {
            nextBlock = this.deps.utils.last(this.blockList[blk].connections);
        }

        if (nextBlock !== null) {
            if (nextBlock in tur.endOfClampSignals) {
                tur.endOfClampSignals[nextBlock].push(listenerName);
            } else {
                tur.endOfClampSignals[nextBlock] = [listenerName];
            }
        }
    }

    /**
     * Runs the action of a Calculate block inside the caller's flow, leaving
     * the caller's clamps and action boundaries alone.
     *
     * @param {number} turtle - Index of the turtle.
     * @param {number} blk - First block of the action.
     * @param {Array} actionArgs - Arguments passed to the action.
     * @returns {*} The value given by the action's Return block.
     */
    runCalculation(turtle, blk, actionArgs) {
        const tur = this.turtles.ithTurtle(turtle);
        const { actionBoundaries, butNotThese } = tur;
        if (!Array.isArray(tur.loopFrames)) {
            tur.loopFrames = [];
        }
        const loopFramesStart = tur.loopFrames.length;

        tur.actionBoundaries = [];
        tur.butNotThese = {};
        for (const b in tur.endOfClampSignals) {
            tur.butNotThese[b] = tur.endOfClampSignals[b].map((_, i) => i);
        }

        // A Return in an action run with Do leaves its value on the stack, so
        // the stack alone can't tell whether this action reached a Return.
        // The action may also pop an old value with returnValue before it
        // returns, so the net stack length can't tell either.
        const returns = this.returns[turtle];
        const returnsLength = returns.length;
        const returnedBefore = this.returned[turtle];
        // The action's blocks, which can include the calling block, use their own values.
        const { _keptValues: keptValues, _argValues: argValues } = this;
        let returned;

        this.returned[turtle] = false;
        this._keptValues = null;
        this._argValues = null;
        tur.calculating++;
        try {
            this.runFromBlockNow(this, turtle, blk, true, actionArgs, tur.queue.length);
        } finally {
            returned = this.returned[turtle] === true;
            this.returned[turtle] = returnedBefore;
            this._keptValues = keptValues;
            this._argValues = argValues;
            tur.calculating--;
            // Drop any inner loop frames left unpopped on return/error without
            // resurrecting caller loop frames popped by a Break inside Calculate.
            tur.loopFrames.length = Math.min(tur.loopFrames.length, loopFramesStart);
            if (Array.isArray(actionBoundaries)) {
                while (
                    actionBoundaries.length > 0 &&
                    this.deps.utils.last(actionBoundaries) > tur.queue.length
                ) {
                    actionBoundaries.pop();
                }
            }
            tur.actionBoundaries = actionBoundaries;
            tur.butNotThese = butNotThese;
        }

        const value = returned ? returns.pop() : undefined;
        // Drop any extra values pushed during the run.
        if (returns.length > returnsLength) {
            returns.length = returnsLength;
        }
        return value;
    }

    /**
     * Dispatches the end-of-clamp signals a finished flow never reached,
     * except the ones listed by index in butNotThese.
     *
     * @param {Object} tur - Turtle object
     * @param {boolean} includeEventFlow - whether to flush an isolated flow run from an event
     * @returns {void}
     */
    dispatchUnissuedSignals(tur, includeEventFlow = false) {
        if (tur.singer.runningFromEvent && !includeEventFlow) {
            return;
        }

        const measuring = tur.singer.justMeasuring?.length > 0;
        const pending = [];
        const dispatch = (signals, index) => {
            this.stage.dispatchEvent(signals[index]);
            signals[index] = null;
        };

        for (const b in tur.endOfClampSignals) {
            const signals = tur.endOfClampSignals[b];
            const signalsLength = signals.length;
            for (let i = 0; i < signalsLength; i++) {
                if (
                    signals[i] === null ||
                    signals[i] === undefined ||
                    tur.butNotThese[b]?.includes(i)
                ) {
                    continue;
                }
                if (measuring) {
                    pending.push({ signals, index: i });
                } else {
                    dispatch(signals, i);
                }
            }
        }

        if (pending.length > 0) {
            // Clamp listeners are registered on entry. Unwind the innermost first
            // even when the exit block IDs are in a different order.
            const order = new Map(Object.keys(tur.listeners).map((name, index) => [name, index]));
            pending.sort(
                (a, b) =>
                    (order.get(b.signals[b.index]) ?? -1) - (order.get(a.signals[a.index]) ?? -1)
            );
            for (const { signals, index } of pending) {
                if (signals[index] !== null && signals[index] !== undefined) {
                    dispatch(signals, index);
                }
            }
        }
    }

    /**
     * Evaluates a block connection and returns its resolved value for use by
     * the calling block.
     *
     * Resolution order:
     *   1. If `proto.arg` is a function, delegate directly (fastest path).
     *   2. `intervalname` blocks: update direction state and return the interval
     *      number as a special case.
     *   3. Value blocks: return `currentBlock.value`.
     *   4. Output blocks (`anyout`, `numberout`, `textout`, `booleanout`): evaluate
     *      by name — built-in cases (`dectofrac`, `hue`, `returnValue`) or plugin
     *      lookup via `evalArgDict`.
     *   5. All other blocks: return the block index `blk` as a pass-through.
     *
     * @param {Logo} logo - The running Logo instance.
     * @param {number} turtle - Index of the active turtle.
     * @param {number|null} blk - Index of the block to evaluate. A null value
     *     triggers a NOINPUT error on `parentBlk`.
     * @param {number|null} parentBlk - Index of the calling block; used only
     *     for error reporting when `blk` is null.
     * @param {*} receivedArg - Argument forwarded from an enclosing `doArg` /
     *     `namedDoArg` call; passed through to `proto.arg` when applicable.
     * @returns {*} The resolved value, or the block index `blk` for non-output
     *     blocks.
     */
    parseArg(logo, turtle, blk, parentBlk, receivedArg) {
        const tur = logo.turtles.ithTurtle(turtle);

        if (blk === null || blk === undefined) {
            logo.deps.errorHandler(NOINPUTERRORMSG, parentBlk);
            return null;
        }

        if (logo._keptValues && logo._keptValues.has(blk)) {
            return logo._keptValues.get(blk);
        }

        const currentBlock = logo.blockList[blk];
        const proto = currentBlock.protoblock;

        // Retrieve the value of a block
        if (proto.parameter) {
            if (!tur.parameterQueue.includes(blk)) {
                tur.parameterQueue.push(blk);
            }
        }

        if (typeof proto.arg === "function") {
            currentBlock.value = proto.arg(logo, turtle, blk, receivedArg);
            if (logo._argValues && KEPT_VALUE_BLOCKS.has(currentBlock.name)) {
                logo._argValues.set(blk, currentBlock.value);
            }
            if (currentBlock.name === "multisample" && logo.stopTurtle) logo.doStopTurtles();
            return currentBlock.value;
        }

        const blockName = currentBlock.name;
        const utils = logo.deps.utils;

        if (blockName === "intervalname") {
            if (typeof currentBlock.value === "string") {
                tur.singer.noteDirection = utils.getIntervalDirection(currentBlock.value);
                return utils.getIntervalNumber(currentBlock.value);
            }
            return 0;
        }

        if (currentBlock.isValueBlock()) {
            return currentBlock.value;
        }

        const firstDockType = proto.dockTypes[0];
        if (
            firstDockType === "anyout" ||
            firstDockType === "numberout" ||
            firstDockType === "textout" ||
            firstDockType === "booleanout"
        ) {
            switch (blockName) {
                case "dectofrac":
                    if (
                        logo.inStatusMatrix &&
                        logo.blockList[currentBlock.connections[0]]?.name === "print"
                    ) {
                        logo.statusFields.push([blk, "dectofrac"]);
                    } else {
                        const cblk = currentBlock.connections[1];
                        if (cblk === null || cblk === undefined) {
                            logo.deps.errorHandler(NOINPUTERRORMSG, blk);
                            currentBlock.value = 0;
                        } else {
                            const a = logo.parseArg(logo, turtle, cblk, blk, receivedArg);
                            if (typeof a === "number") {
                                currentBlock.value = utils.mixedNumber(a);
                            } else {
                                logo.deps.errorHandler(NANERRORMSG, blk);
                                currentBlock.value = 0;
                            }
                        }
                    }
                    break;

                case "hue":
                    if (
                        logo.inStatusMatrix &&
                        logo.blockList[currentBlock.connections[0]]?.name === "print"
                    ) {
                        logo.statusFields.push([blk, "color"]);
                    } else {
                        currentBlock.value = tur.painter.color;
                    }
                    break;

                /** @deprecated */
                case "returnValue":
                    if (logo.returns[turtle].length > 0) {
                        currentBlock.value = logo.returns[turtle].pop();
                    } else {
                        currentBlock.value = 0;
                    }
                    break;

                default:
                    // Is it a plugin?
                    if (blockName in logo.evalArgDict) {
                        this.safePluginExecute(
                            logo.evalArgDict[blockName],
                            logo,
                            turtle,
                            blk,
                            parentBlk,
                            receivedArg,
                            tur
                        );
                    } else {
                        console.error("I do not know how to " + blockName);
                    }
                    break;
            }

            return currentBlock.value;
        }

        return blk;
    }

    /**
     * Adds a note event to the Lilypond notation buffer, splitting it across
     * measure boundaries when necessary.
     *
     * When the note's duration carries it past the end of the current measure,
     * the note is split at every barline it crosses: the portion that fits
     * within the current measure, one full measure for each intermediate
     * measure, and the remainder in the last measure, joined by ties (rests
     * are not tied).  A note that would cross more than MAX_NOTATION_BARLINES
     * barlines is written whole instead.  Recursion stops when
     * `split` is false, which all recursive calls pass explicitly.
     *
     * A length that no single note can show, such as 5/8 or 7/12, is then
     * written as tied notes (see tiedNoteLengths).
     *
     * @param {string[]} note - Pitch names (e.g. `["G4"]`), or `["R"]` for a
     *     rest.
     * @param {number} duration - Reciprocal note duration (e.g. 4 for a
     *     quarter note, 8 for an eighth note).
     * @param {number} turtle - Index of the active turtle.
     * @param {boolean} insideChord - Whether this note is part of a chord.
     * @param {string[]} drum - Drum patch names (may be empty).
     * @param {boolean} [split=true] - Allow measure-boundary splitting. Pass
     *     `false` for a note that has already been cut at the barlines.
     * @param {boolean} [continues=false] - true for the parts of a note before its
     *     last, as only the last, where the note ends, carries its staccato.
     * @param {number} [start] - where a part cut at a barline starts, in whole notes
     *     from the barline before it. Found from the notes played when not given.
     * @returns {void}
     */
    updateNotation(note, duration, turtle, insideChord, drum, split, continues = false, start) {
        // Note: At this point, the note of duration "duration" has
        // already been added to notesPlayed

        // Don't split the note if we are already splitting the note
        if (split === null || split === undefined) split = true;

        const tur = this.turtles.ithTurtle(turtle);
        const isRest = note[0] === "R";
        // Rests aren't tied, so a drum without a pitch is only struck on the first part.
        const drumOfPart = i => (i > 0 && isRest ? [] : drum);

        // Check to see if this note straddles a measure boundary
        const durationTime = 1 / duration;
        const { timeLeftInMeasure } = this.deps.utils.getMeasurePosition(
            tur.singer,
            tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1] - durationTime
        );

        // measureDuration: the total duration of one full measure.
        const measureDuration = tur.singer.beatsPerMeasure / tur.singer.noteValuePerBeat;

        // The tolerances keep float error from pushing a note at either limit over
        // it: a note that ends on the barline, such as the last of six 1/6 notes in
        // 4/4, can come out a few 1e-17 longer than the time left in the measure.
        if (
            split &&
            durationTime - timeLeftInMeasure > NOTATION_TOLERANCE &&
            (durationTime - timeLeftInMeasure) / measureDuration - MAX_NOTATION_BARLINES <=
                NOTATION_TOLERANCE
        ) {
            // Cut the note at every barline it crosses: the portion that fits in
            // the current measure, one full measure for each measure it spans,
            // then the remainder that spills into the last measure.
            const pieces = [timeLeftInMeasure];
            let overflowTime = durationTime - timeLeftInMeasure;
            // The tolerance keeps float error from adding a near-empty measure.
            while (overflowTime - measureDuration > NOTATION_TOLERANCE) {
                pieces.push(measureDuration);
                overflowTime -= measureDuration;
            }
            pieces.push(overflowTime);

            const fractions = pieces
                .map(time => this.deps.utils.rationalToFraction(time))
                .filter(obj => obj[0] > 0);

            fractions.forEach((obj, i) => {
                if (i > 0 && !isRest) {
                    // Don't tie rests
                    this.notation.notationInsertTie(turtle);
                    this.notation.notationInsertDrumTie(turtle);
                }
                this.updateNotation(
                    note,
                    obj[1] / obj[0],
                    turtle,
                    insideChord,
                    drumOfPart(i),
                    false,
                    i < fractions.length - 1,
                    // Only the first part starts inside a measure.
                    i === 0 ? measureDuration - timeLeftInMeasure : 0
                );
            });
            return;
        }

        const lengths = tiedNoteLengths(
            durationTime,
            start === undefined ? measureDuration - timeLeftInMeasure : start
        );
        if (lengths.length === 1) {
            // .. otherwise proceed as normal
            this.notation.doUpdateNotation(note, duration, turtle, insideChord, drum, continues);
            return;
        }

        lengths.forEach((length, i) => {
            if (i > 0 && !isRest) {
                this.notation.notationInsertTie(turtle);
                this.notation.notationInsertDrumTie(turtle);
            }
            this.notation.doUpdateNotation(
                note,
                1 / length,
                turtle,
                insideChord,
                drumOfPart(i),
                continues || i < lengths.length - 1
            );
        });
    }

    /**
     * Records a note event into the per-turtle MIDI buffer for later export.
     *
     * @param {string[]} note - Array of pitch names.
     * @param {string[]|null} drum - Drum patch names. Pass a falsy value for non-drum notes.
     * @param {number} duration - Note duration in beats.
     * @param {number} turtle - Index of the active turtle.
     * @param {number} bpm - Tempo in beats per minute at the time of the note.
     * @param {string} instrument - Instrument name for the note.
     * @param {number[]} [meter] - The meter at the time of the note, as
     *     [beats per measure, note value per beat].
     * @param {{note: number, drums: Object<string, number>}} [volume] - The volume (0 to 100)
     *     the note's pitches play at, and each of its drums.
     * @param {string} [key] - The key at the time of the note, e.g. "F major".
     * @returns {void}
     */
    notationMIDI(note, drum, duration, turtle, bpm, instrument, meter, volume, key) {
        if (!this._midiData[turtle]) {
            this._midiData[turtle] = [];
        }
        const drums = drum && drum.length > 0 ? [...drum] : null;
        // A Tie plays its held note from the next one when their pitches differ, but the
        // held note isn't inside it.
        const { inNoteBlock, tie, tieCarryOver } = this.turtles.ithTurtle(turtle).singer;
        const replayed = !tie && tieCarryOver > 0 ? 1 : 0;
        this._midiData[turtle].push({
            depth: Math.max(inNoteBlock.length - 1 - replayed, 0),
            note,
            duration,
            bpm,
            instrument,
            drum: drums,
            meter,
            volume,
            key
        });
    }

    /**
     * Runs a stack without writing it to the notation or the MIDI buffer, for
     * blocks that only count or measure the notes in it.
     *
     * @param {number} turtle - Index of the active turtle.
     * @param {Function} run - Runs the stack.
     * @returns {void}
     */
    runWithoutNotation(turtle, run) {
        const staging = this.notation.setStagingAside(turtle);
        const midi = this._midiData[turtle];
        // The stack can run while a graphics block's arguments are read.
        const { _keptValues: keptValues, _argValues: argValues } = this;
        this._midiData[turtle] = [];
        this._keptValues = null;
        this._argValues = null;

        try {
            run();
        } finally {
            this._keptValues = keptValues;
            this._argValues = argValues;
            this.notation.restoreStaging(turtle, staging);
            if (midi === undefined) {
                delete this._midiData[turtle];
            } else {
                this._midiData[turtle] = midi;
            }
        }
    }

    // ========================================================================

    /**
     * Clears the delay timeout after a successful input, and runs from
     * next block.
     *
     * @param {Object} turtle
     * @returns {void}
     */
    clearTurtleRun(turtle) {
        const tur = this.turtles.ithTurtle(turtle);

        if (tur.delayTimeout !== null) {
            this._timerManager.clearTimeout(tur.delayTimeout);
            tur.delayTimeout = null;
            this.runFromBlockNow(
                this,
                turtle,
                tur.delayParameters["blk"],
                tur.delayParameters["flow"],
                tur.delayParameters["arg"]
            );
            tur.delayParameters = null;
        } else if (tur._transportEventId !== null && this.synth.transport.isAvailable) {
            this.synth.transport.clear(tur._transportEventId);
            tur._transportEventId = null;
            if (tur.delayParameters) {
                tur._transportTime = this.synth.transport.seconds;
                this.runFromBlockNow(
                    this,
                    turtle,
                    tur.delayParameters["blk"],
                    tur.delayParameters["flow"],
                    tur.delayParameters["arg"]
                );
                tur.delayParameters = null;
            }
        }
    }

    /**
     * Checks whether a queue entry represents a loop block's post-loop outflow
     * continuation rather than an iteration of the loop body.
     *
     * @private
     * @param {Object} entry - Queue entry.
     * @returns {boolean} True when the entry is the parent loop's outflow continuation.
     */
    _isLoopOutflowEntry(entry) {
        if (
            !entry ||
            entry.count !== 1 ||
            entry.parentBlk === null ||
            entry.parentBlk === undefined ||
            !this.blockList
        ) {
            return false;
        }

        const parentBlock = this.blockList[entry.parentBlk];
        if (!parentBlock || !LOOP_BLOCK_NAMES.includes(parentBlock.name)) {
            return false;
        }

        const connections = parentBlock.connections;
        // Only treat the trailing connection as the outflow when the block's
        // connection list includes its outflow slot (forever has 3, repeat/while/until have 4).
        const minConnections = parentBlock.name === "forever" ? 3 : 4;
        if (!Array.isArray(connections) || connections.length < minConnections) {
            return false;
        }

        const outflowBlk = connections[connections.length - 1];
        return outflowBlk !== null && outflowBlk !== undefined && entry.blk === outflowBlk;
    }

    /**
     * Breaks a loop.
     *
     * @param turtle - Turtle object
     * @returns {void}
     */
    doBreak(turtle) {
        if (!turtle || !Array.isArray(turtle.queue)) {
            return;
        }

        // Discard malformed (null/non-object) queue entries so resuming execution
        // cannot dereference null or pop a placeholder instead of a flow.
        for (let i = turtle.queue.length - 1; i > -1; i--) {
            const entry = turtle.queue[i];
            if (!entry || typeof entry !== "object") {
                turtle.queue.splice(i, 1);
            }
        }

        // Look for the active enclosing loop via runtime loopFrames first (needed when
        // count === 1 popped the loop body entry before break ran), falling back to a queue scan.
        let parentLoopBlock = null;
        let loopBlkIdx = -1;
        let cut = -1;

        const loopFrames = Array.isArray(turtle.loopFrames) ? turtle.loopFrames : null;
        const frame = loopFrames && loopFrames.length > 0 ? loopFrames.pop() : null;

        if (frame) {
            loopBlkIdx = frame.blk;
            parentLoopBlock =
                loopBlkIdx !== null &&
                loopBlkIdx !== undefined &&
                this.blockList &&
                this.blockList[loopBlkIdx] !== undefined &&
                this.blockList[loopBlkIdx] !== null
                    ? this.blockList[loopBlkIdx]
                    : null;
            const selfIdx = frame.selfEntry ? turtle.queue.indexOf(frame.selfEntry) : -1;
            const bodyIdx = frame.bodyEntry ? turtle.queue.indexOf(frame.bodyEntry) : -1;
            if (selfIdx > -1) {
                cut = selfIdx;
            } else if (bodyIdx > -1) {
                cut = bodyIdx;
            } else {
                cut = Math.max(0, frame.floor);
            }
        } else {
            const queueLength = turtle.queue.length;
            for (let i = queueLength - 1; i > -1; i--) {
                const queueEntry = turtle.queue[i];
                if (queueEntry?.fromEvent) continue;

                const blkName =
                    queueEntry.blk !== null &&
                    queueEntry.blk !== undefined &&
                    this.blockList &&
                    this.blockList[queueEntry.blk] !== undefined &&
                    this.blockList[queueEntry.blk] !== null
                        ? this.blockList[queueEntry.blk].name
                        : null;
                const parentBlkName =
                    queueEntry.parentBlk !== null &&
                    queueEntry.parentBlk !== undefined &&
                    this.blockList &&
                    this.blockList[queueEntry.parentBlk] !== undefined &&
                    this.blockList[queueEntry.parentBlk] !== null
                        ? this.blockList[queueEntry.parentBlk].name
                        : null;

                if (LOOP_BLOCK_NAMES.includes(blkName)) {
                    // while or until
                    loopBlkIdx = queueEntry.blk;
                    parentLoopBlock = this.blockList[loopBlkIdx];
                } else if (
                    LOOP_BLOCK_NAMES.includes(parentBlkName) &&
                    !this._isLoopOutflowEntry(queueEntry)
                ) {
                    // repeat or forever (ignore the post-loop continuation whose parentBlk is the loop)
                    loopBlkIdx = queueEntry.parentBlk;
                    parentLoopBlock = this.blockList[loopBlkIdx];
                }

                if (parentLoopBlock) {
                    cut = i;
                    break;
                }
            }
        }

        if (parentLoopBlock === null || parentLoopBlock === undefined) {
            // Flush the child flow unless the top entry is a loop's post-loop continuation.
            // Actions that On event queued above it are runs of their own, so skip them.
            let tailIdx = turtle.queue.length - 1;
            while (tailIdx > -1 && turtle.queue[tailIdx].fromEvent) {
                tailIdx--;
            }
            if (tailIdx > -1 && !this._isLoopOutflowEntry(turtle.queue[tailIdx])) {
                const [popped] = turtle.queue.splice(tailIdx, 1);
                if (typeof Queue !== "undefined" && typeof Queue.recycle === "function") {
                    Queue.recycle(popped);
                }
            }
            return;
        }

        // Flush the loop entry and any downstream blocks in this loop to stop immediately.
        // An action that On event queued is a run of its own, not part of the loop, so keep it.
        const queuedEvents = [];
        while (turtle.queue.length > cut) {
            const popped = turtle.queue.pop();
            if (popped?.fromEvent) {
                queuedEvents.unshift(popped);
                continue;
            }
            if (
                popped &&
                popped.blk !== null &&
                popped.blk !== undefined &&
                turtle.endOfClampSignals &&
                Array.isArray(turtle.endOfClampSignals[popped.blk])
            ) {
                if (this.stage) {
                    Logo.dispatchClampSignals(
                        turtle.endOfClampSignals[popped.blk],
                        this.stage,
                        turtle.listeners
                    );
                }
            }
            if (typeof Queue !== "undefined" && typeof Queue.recycle === "function") {
                Queue.recycle(popped);
            }
        }

        // Drop action boundaries introduced inside the discarded loop body while preserving
        // any enclosing action boundary.
        if (Array.isArray(turtle.actionBoundaries)) {
            if (frame && typeof frame.actionBoundaryDepth === "number") {
                turtle.actionBoundaries.length = Math.min(
                    turtle.actionBoundaries.length,
                    frame.actionBoundaryDepth
                );
            } else {
                while (
                    turtle.actionBoundaries.length > 0 &&
                    this.deps.utils.last(turtle.actionBoundaries) > cut
                ) {
                    turtle.actionBoundaries.pop();
                }
            }
        }

        if (Array.isArray(turtle.parentFlowQueue)) {
            const pIdx = turtle.parentFlowQueue.lastIndexOf(loopBlkIdx);
            if (pIdx !== -1) {
                turtle.parentFlowQueue.splice(pIdx);
            }
        }
        if (Array.isArray(turtle.unhighlightQueue) && loopBlkIdx !== -1) {
            turtle.unhighlightQueue.push(loopBlkIdx);
        }

        // For while and until, we need to add any childflow from the parent to the queue
        if (parentLoopBlock.name === "while" || parentLoopBlock.name === "until") {
            const connections = parentLoopBlock.connections;
            const childFlow =
                Array.isArray(connections) && connections.length > 0
                    ? this.deps.utils.last(connections)
                    : null;
            if (childFlow !== null && childFlow !== undefined) {
                const queueBlock = new Queue(childFlow, 1, loopBlkIdx);
                // We need to keep track of the parent block to the child flow so we can
                // unhighlight the parent block after the child flow completes
                if (Array.isArray(turtle.parentFlowQueue)) {
                    turtle.parentFlowQueue.push(loopBlkIdx);
                }
                turtle.queue.push(queueBlock);
            }
        }

        turtle.queue.push(...queuedEvents);
    }

    /**
     * Stops one turtle, including the next block it has already scheduled,
     * while the other turtles keep running.
     *
     * @param {number} turtle - Index of the turtle to stop.
     * @returns {void}
     */
    stopTurtleRun(turtle) {
        const tur = this.turtles.ithTurtle(turtle);

        tur.queue = [];
        tur.parentFlowQueue = [];
        tur.loopFrames = [];
        tur.unhighlightQueue = [];
        tur.parameterQueue = [];
        tur.actionBoundaries = [];
        while (tur._backwardClampBoundaries && tur._backwardClampBoundaries.length > 0) {
            const entry = tur._backwardClampBoundaries.pop();
            this.stage.dispatchEvent(entry.listenerName);
        }
        tur._backwardClampBoundaries = [];

        tur.singer.tieCarryOver = 0;
        tur.singer.runningFromEvent = false;
        for (const b in tur.endOfClampSignals) {
            tur.endOfClampSignals[b] = tur.endOfClampSignals[b].map(signal =>
                signal && signal.startsWith("_playnote_") ? null : signal
            );
        }
        this.dispatchUnissuedSignals(tur);
        tur.singer.dropPendingNotes();
        tur.endOfClampSignals = {};
        tur.butNotThese = {};

        this._invalidateTurtleRun(tur);
        delete this.stepQueue[turtle];

        if (tur.running) {
            this._finishTurtle(this, turtle, 0);
        }
    }

    // ========= Behavior =========================================================================

    resetTemperament() {
        // Every run starts in equal temperament until a set temperament block runs.
        this._userTemperament = null;
        this.temperamentSelected = [];
        this.synth.startingPitch = "C4";
        this.synth.changeInTemperament = false;
        this.synth.inTemperament = "equal";
    }

    setUserTemperament(temperament) {
        this._userTemperament = temperament;
        this.synth.inTemperament = temperament;
        this.synth.changeInTemperament = true;
    }

    /**
     * Advances a turtle's runGeneration and cancels any pending delay timer
     * or Tone.Transport event so stale callbacks from an earlier run cannot
     * execute into a replacement run.
     *
     * @param {Object} tur - Turtle instance.
     * @returns {void}
     */
    _invalidateTurtleRun(tur) {
        if (!tur) return;
        tur.runGeneration += 1;
        if (tur.delayTimeout !== null) {
            this._timerManager.clearTimeout(tur.delayTimeout);
            tur.delayTimeout = null;
        }
        if (tur._transportEventId !== null && this.synth.transport.isAvailable) {
            this.synth.transport.clear(tur._transportEventId);
            tur._transportEventId = null;
        }
    }

    /**
     * Initialises a turtle.
     *
     * @param turtle
     * @returns {void}
     */
    initTurtle(turtle) {
        this.connectionStore[turtle] = {};
        this.connectionStoreLock = false;
        this.switchCases[turtle] = {};
        this.switchBlocks[turtle] = [];
        this.returns[turtle] = [];
        this.returned[turtle] = false;

        this.notation.notationStaging[turtle] = [];
        this.notation.notationDrumStaging[turtle] = [];
        this.notation.pickupPoint[turtle] = null;
        this.notation.pickupPOW2[turtle] = false;

        const tur = this.turtles.ithTurtle(turtle);
        if (tur) {
            this._invalidateTurtleRun(tur);
            tur.initTurtle(this._exportingNotation);
        }
    }

    /**
     * Cleans up audio, transport, and visual state after a run has fully
     * completed — either naturally (via _lastNoteTimeout) or on explicit stop.
     *
     * This is the shared subset of doStopTurtles that is safe to call from
     * the deferred natural-completion path.  It does NOT set stopTurtle,
     * cancel managed timers, or reset UI — those belong only in
     * doStopTurtles when the user presses Stop.
     *
     * @returns {void}
     */
    _cleanupAfterCompletion() {
        // Skip if cleanup already ran (two turtles finishing far apart).
        if (!this._synthsInitialized && this.sounds.length === 0) {
            return;
        }

        for (const sound in this.sounds) {
            this.sounds[sound].stop();
        }

        this.sounds = [];

        // Kill all active audio voices to prevent "zombie audio"
        for (const turtle of Object.keys(this.turtles.turtleList)) {
            const tur = this.turtles.getTurtle(turtle);
            if (tur && tur.singer && typeof tur.singer.killAllVoices === "function") {
                tur.singer.killAllVoices();
            }

            // One bad instrument must not abort the rest of the teardown below,
            // which is what disposes instruments and resets _synthsInitialized.
            for (const instrumentName in this.deps.instruments[turtle]) {
                try {
                    this.synth.stopSound(turtle, instrumentName);
                } catch (e) {
                    console.debug("Error stopping instrument " + instrumentName + ":", e);
                }
            }
            const comp = this.turtles.getTurtle(turtle).companionTurtle;
            if (comp !== null && comp !== undefined) {
                const compTurtle = this.turtles.getTurtle(comp);
                compTurtle.running = false;
                compTurtle.everyBeatActive = false;
                compTurtle.everyBeatSyncPending = false;
                if (compTurtle.interval !== undefined) {
                    if (!this._timerManager.clearInterval(compTurtle.interval)) {
                        clearInterval(compTurtle.interval);
                    }
                    compTurtle.interval = undefined;
                }
                if (compTurtle.everyBeatTimeout !== undefined) {
                    if (!this._timerManager.clearTimeout(compTurtle.everyBeatTimeout)) {
                        clearTimeout(compTurtle.everyBeatTimeout);
                    }
                    compTurtle.everyBeatTimeout = undefined;
                }
                if (compTurtle.everyBeatPendingSyncTimeout !== undefined) {
                    if (!this._timerManager.clearTimeout(compTurtle.everyBeatPendingSyncTimeout)) {
                        clearTimeout(compTurtle.everyBeatPendingSyncTimeout);
                    }
                    compTurtle.everyBeatPendingSyncTimeout = undefined;
                }
            }
        }

        // Cancel Transport-scheduled events and reset position
        if (this.synth.transport.isAvailable) {
            this.synth.transport.cancel();
            this.synth.transport.seconds = 0;
        }

        for (const t of this.activity.turtles.turtleList) {
            t._transportTime = null;
            t._transportEventId = null;
        }

        this.synth.stop();

        this.synth.disposeAllInstruments();
        this._synthsInitialized = false;

        this.clearTurtleListeners(true);

        // Natural completion only releases a camera that is actively capturing
        // (video mode). A still-photo capture with no cameraID may still be
        // waiting for the user to grant permission, so it must not be cancelled
        // here; explicit Stop releases it in doStopTurtles().
        if (this.cameraID !== null && this.cameraID !== undefined) {
            if (this.deps.utils.doStopVideoCam) {
                this.deps.utils.doStopVideoCam(this.cameraID, this.setCameraID);
            }
        }
    }

    /**
     * Stops the turtles and cleans up a few odds and ends.
     * The stop button was pressed.
     *
     * @returns {void}
     */
    doStopTurtles() {
        this._stopTurtle = true;
        this._pendingPlayRequest = null;
        this._executionRequest = null;
        this.synth.releaseMultisamples?.();
        this.runGeneration += 1;
        if (this.synth && typeof this.synth.cancelPendingStarts === "function") {
            this.synth.cancelPendingStarts();
        }
        this.runningLilypond = false;
        this.runningAbc = false;
        this.runningMxml = false;
        this.runningMIDI = false;
        this._exportNotationFinished = true;
        this.collectingStats = false;
        this.turtles.markAllAsStopped();
        this._cancelSpeech();

        // Cancel all pending timers to prevent zombie graphics and sounds.
        const cancelledTimers = this._timerManager.clearAll();
        if (this.blocks && typeof this.blocks.clearLongPressTimeout === "function") {
            this.blocks.clearLongPressTimeout();
        }
        if (cancelledTimers > 0) {
            console.debug(
                "ManagedTimer: cancelled " + cancelledTimers + " pending timer(s) on stop"
            );
        }

        // Remove active stage listeners and clear listener objects across all turtles,
        // except ones marked persistent (e.g. a Listen block's click handler).
        this.clearTurtleListeners(true);

        // Prevent stale timeout from firing cleanup on next run.
        this._lastNoteTimeout = null;
        this._resetExportSteps();

        // clearAll() above also cancels the delayed launch of the start blocks.
        this._startBlocksPending = false;

        // clearAll() above cancels the value-bar timeout without running its
        // callback, so reset both directly to avoid valueBarVisible getting
        // stuck true (and hotkeys stuck blocked) if a stop happens mid-window.
        this._valueBarTimeout = null;
        if (this.activity) this.activity.valueBarVisible = false;

        Logo._resetNotationExportFlags(this);
        document.body.style.cursor = "default";

        this._cleanupAfterCompletion();

        // Explicit Stop always releases the webcam, even for a still-photo
        // Camera block (which never sets cameraID) and even if the cleanup
        // above returned early because it had already run.
        if (this.deps.utils && this.deps.utils.doStopVideoCam) {
            this.deps.utils.doStopVideoCam(this.cameraID, this.setCameraID);
        }

        for (const arg in this.evalOnStopList) {
            this.safePluginExecute(this.evalOnStopList[arg], this);
        }

        if (this.synth.recorder && this.synth.recorder.state === "recording") {
            this.synth.recorder.stop();
        }
        this.recording = false;
        document.body.style.cursor = "default";

        // Stop Sampler microphone recording if active or starting on explicit stop
        if (
            (this.synth.micRecorder && this.synth.micRecorder.state === "started") ||
            this.synth.mic ||
            (typeof this.synth.isRecordingStarting === "function" &&
                this.synth.isRecordingStarting())
        ) {
            const stopPromise = this.synth.stopRecording();
            if (this.sample && stopPromise && typeof stopPromise.then === "function") {
                stopPromise.then(url => {
                    const recordedURL = (this.synth && this.synth.audioDataURL) || url;
                    if (recordedURL && this.sample) {
                        this.sample.recordingURL = recordedURL;
                        if (this.sample._playbackBtn && this.sample._playbackBtn.classList) {
                            this.sample._playbackBtn.classList.remove("disabled");
                        }
                    }
                });
            }
        }
        if (
            this.sample &&
            (this.sample.is_recording ||
                this.sample.is_recording_starting ||
                (typeof this.sample.isRecordingStarting === "function" &&
                    this.sample.isRecordingStarting()))
        ) {
            this.sample._recordingStartToken = (this.sample._recordingStartToken || 0) + 1;
            this.sample.is_recording = false;
            this.sample.is_recording_starting = false;
            if (this.sample._recordBtn) {
                const img = this.sample._recordBtn.getElementsByTagName("img")[0];
                if (img) {
                    img.src = "header-icons/mic.svg";
                }
            }
            if (this.sample.drawVisualIDs && this.sample.drawVisualIDs[0]) {
                cancelAnimationFrame(this.sample.drawVisualIDs[0]);
                this.sample.drawVisualIDs[0] = null;
            }
        }

        this.onStopTurtle();
        if (
            this.blocks &&
            this.blocks.visible &&
            typeof this.blocks.unhighlightAll === "function"
        ) {
            this.blocks.unhighlightAll();
        }
        this.blocks.bringToTop();

        this._alreadyRunning = false;
        this.stepQueue = {};
        for (const turtle of this.turtles.turtleList) {
            turtle.unhighlightQueue = [];
            if (turtle.painter) {
                turtle.painter.wrap =
                    Array.isArray(turtle.painter._wrapStack) && turtle.painter._wrapStack.length > 0
                        ? turtle.painter._wrapStack[0]
                        : null;
                turtle.painter._wrapStack = [];
            }
            if (turtle.singer) {
                // Global Stop discards clamp exits. Restore timing from before the
                // outermost active Dot or Multiply and release all pending frames.
                const timing = turtle.singer.beatFactorValues;
                if (timing?.length) {
                    turtle.singer.beatFactor = timing[0].previous;
                    turtle.singer.dotCount = timing[0].dotCount;
                    timing.length = 0;
                }
                turtle.singer._unhighlightTimers = {};
                turtle.singer.glide = [];
                turtle.singer.glideOverride = 0;
                turtle.singer.tie = false;
                turtle.singer.tieCarryOver = 0;
                turtle.singer.tieNotePitches = [];
                turtle.singer.tieNoteExtras = [];
                turtle.singer.tieFirstDrums = [];
            }
            turtle.endOfClampSignals = {};
            turtle._backwardClampBoundaries = [];
            if (turtle.delayTimeout !== null) {
                clearTimeout(turtle.delayTimeout);
                turtle.delayTimeout = null;
            }
        }

        this._restoreConnections();

        document.body.style.cursor = "default";
        if (this.deps.config.showBlocksAfterRun) {
            this.blocks.showBlocks();
            document.getElementById("stop").style.color = "white";
        }

        this.deps.config.showBlocksAfterRun = false;
    }

    /**
     * Takes one step for each turtle in executing Logo commands.
     *
     * @returns {void}
     */
    step() {
        if (this.activity.multisampleEditor?.preventRun()) return;
        const request = this._executionRequest;
        if (request && !request.queuesReady) {
            request.initialStep = true;
            return;
        }
        for (const turtle in this.stepQueue) {
            if (this.stopTurtle || this._executionRequest !== request) return;
            if (this.stepQueue[turtle].length > 0) {
                if (
                    turtle in this._unhighlightStepQueue &&
                    this._unhighlightStepQueue[turtle] !== null &&
                    this._unhighlightStepQueue[turtle] !== undefined
                ) {
                    if (this.blocks.visible) {
                        this.blocks.unhighlight(this._unhighlightStepQueue[turtle]);
                    }
                    this._unhighlightStepQueue[turtle] = null;
                }

                const stepItem = this.stepQueue[turtle].shift();
                if (stepItem !== null && stepItem !== undefined) {
                    const blk =
                        typeof stepItem === "object" && stepItem !== null ? stepItem.blk : stepItem;
                    const isflow =
                        typeof stepItem === "object" && stepItem !== null
                            ? (stepItem.isflow ?? 0)
                            : 0;
                    const receivedArg =
                        typeof stepItem === "object" && stepItem !== null
                            ? (stepItem.receivedArg ?? null)
                            : null;
                    if (blk !== null && blk !== undefined) {
                        this.runFromBlockNow(this, turtle, blk, isflow, receivedArg);
                    }
                    Logo._recycleStepItem(stepItem);
                }
            }
        }
    }

    /**
     * Initialises interpreter state and launches all turtle execution queues.
     *
     * This is the main entry point for program execution. It proceeds in two
     * phases:
     *
     *   Phase 1 — Setup: resets run-state flags, clears notation and MIDI
     *     buffers, initialises every turtle, removes stale event listeners, and
     *     builds the named-action table by scanning `blocks.stackList`.
     *
     *   Phase 2 — Dispatch: kicks off execution by calling `runFromBlock` for
     *     each start/drum/status/oscilloscope block found on the canvas.
     *     Status and oscilloscope blocks run first (with a 250 ms head-start so
     *     they can display their widgets before music begins); all other start
     *     blocks follow together in a single guarded timeout.
     *
     * @param {number|null} startHere - Block index to start from directly, or
     *     null to discover all start blocks on the canvas automatically.
     * @param {*} env - Initial argument value forwarded to the first block as
     *     `receivedArg` (typically null for top-level runs).
     * @param {Function} [startRecording] - Start WAV capture once this run is ready.
     * @returns {void}
     */
    runLogoCommands(startHere, env, startRecording) {
        if (this.activity.multisampleEditor?.preventRun()) return;
        if (
            this._executionRequest?.owners.length &&
            (!this._executionRequest.started || this.turtles.running())
        ) {
            // Export callers set the next run's intent before entering this method.
            const intent = {
                runningLilypond: this.runningLilypond,
                runningAbc: this.runningAbc,
                runningMxml: this.runningMxml,
                runningMIDI: this.runningMIDI,
                collectingStats: this.collectingStats
            };
            this.doStopTurtles();
            Object.assign(this, intent);
        }
        this.synth.releaseMultisamples?.();
        const previous = this._executionRequest;
        // A selected stack restarts just its own turtle during ordinary playback.
        // The other turtles' callbacks keep the same playback token.
        const preserveOtherTurtles =
            startHere !== null &&
            startHere !== undefined &&
            !this._exportingNotation &&
            (!previous || (previous.started && previous.owners.length === 0));
        const request = {
            owners: [],
            multisampleSnapshots: new WeakMap(),
            selectedBlock:
                startHere === null || startHere === undefined ? null : this.blockList[startHere],
            startRecording,
            preserveOtherTurtles,
            playback: preserveOtherTurtles ? previous?.playback : {}
        };
        this._executionRequest = request;
        this._runLogoCommands(startHere, env, request);
    }

    /** Stop feature work when its saved owners or project change; never restart it. */
    invalidateMultisampleRun(owner) {
        const request = this._executionRequest;
        if (
            request &&
            (!request.started || request.owners.length > 0) &&
            (!owner ||
                request.selectedBlock === owner ||
                request.owners.some(item => item.block === owner) ||
                (["start", "drum"].includes(owner.name) &&
                    request.participants?.some(item => item.index === owner.value)))
        ) {
            this.doStopTurtles();
        }
    }

    _runLogoCommands(startHere, env, request) {
        if (this._executionRequest !== request) return;
        // Drop any speech the previous run left queued immediately, including
        // while the optional performance tracker is still loading.
        this._cancelSpeech();

        const performanceModeEnabled =
            typeof window !== "undefined" &&
            (window.DEBUG_PERFORMANCE === true || _performanceRequestedInURL());

        if (
            performanceModeEnabled &&
            !getPerformanceTracker() &&
            typeof requirejs === "function" &&
            !this._performanceTrackerLoadFailed
        ) {
            requirejs(
                ["utils/performanceTracker"],
                () => this._runLogoCommands(startHere, env, request),
                () => {
                    if (this._executionRequest !== request) return;
                    this._performanceTrackerLoadFailed = true;
                    this._runLogoCommands(startHere, env, request);
                }
            );
            return;
        }

        const tracker = getPerformanceTracker();
        if (tracker) {
            if (performanceModeEnabled) {
                tracker.enable();
            } else {
                tracker.disable();
            }
        }

        this._prematureRestart = this._alreadyRunning;

        if (this._alreadyRunning && this._runningBlock !== null) {
            this._ignoringBlock = this._runningBlock;
        } else {
            this._ignoringBlock = null;
        }

        // Reset run-state flags for the new execution.
        this._alreadyRunning = false;
        this._prematureRestart = false;

        if (this._lastNoteTimeout !== null && this._lastNoteTimeout !== undefined) {
            this._timerManager.clearTimeout(this._lastNoteTimeout);
            this._lastNoteTimeout = null;
            // Previous run's cleanup never fired — run it now.
            this._cleanupAfterCompletion();
        }

        this._restoreConnections(); // Restore any broken connections.
        this.deps.storage.saveLocally(); // Save the state before running.
        request.epoch = this.synth._instrumentEpoch;

        // Ensure the bare-stack owner exists before snapshotting or initializing synths.
        if (this.turtles.turtleCount() === 0) this.turtles.addTurtle(null);

        if (this._exportingNotation) {
            this._startLogoCommands(startHere, env, request);
            return;
        }

        this._registerMultisampleOwners(request);
        if (request.owners.length === 0) {
            this._startLogoCommands(startHere, env, request);
            return;
        }
        this._prepareMultisampleRun(startHere, env, request);
    }

    _registerMultisampleOwners(request) {
        for (const [index, block] of this.blockList.entries()) {
            if (!block || block.name !== "multisample" || block.trash) continue;
            try {
                const value = block.value;
                const isCurrent = () =>
                    this._executionRequest === request &&
                    this.synth._instrumentEpoch === request.epoch &&
                    this.blockList[index] === block &&
                    !block.trash &&
                    block.value === value &&
                    request.participants.every(
                        item =>
                            this.turtles.ithTurtle(item.index) === item.turtle &&
                            !item.turtle.inTrash
                    );
                const alias = this.synth.registerMultisample(
                    value,
                    isCurrent,
                    error => {
                        if (!isCurrent()) return;
                        this.doStopTurtles();
                        this.deps.errorHandler(error.message);
                    },
                    request.multisampleSnapshots
                );
                request.owners.push({ block, value, alias, isCurrent });
            } catch {
                // Opaque values remain recoverable and fail only on actual use.
            }
        }
    }

    _prepareMultisampleRun(startHere, env, request) {
        if (request.preserveOtherTurtles) {
            request.preserveOtherTurtles = false;
            request.playback = {};
        }

        this.blocks.findStacks();
        let participants;
        if (startHere !== null && startHere !== undefined) {
            const block = this.blockList[startHere];
            const turtle = ["start", "drum"].includes(block.name)
                ? block.value
                : this.turtles.turtleList.findIndex(tur => !tur.inTrash);
            participants = [turtle];
        } else {
            participants = this.blocks.stackList
                .map(index => this.blockList[index])
                .filter(
                    block =>
                        !block.trash &&
                        ["start", "drum", "status", "oscilloscope"].includes(block.name)
                )
                .map(block => (["status", "oscilloscope"].includes(block.name) ? 0 : block.value));
        }
        request.participants = [...new Set(participants)]
            .filter(index => index >= 0)
            .map(index => ({ index, turtle: this.turtles.ithTurtle(index) }))
            .filter(({ turtle }) => turtle && !turtle.inTrash);
        if (!request.participants.length) {
            this._startLogoCommands(startHere, env, request);
            return;
        }
        this.stopTurtle = false;
        this.deps.Singer.resetMasterVolume(this);
        this.prepSynths();
        this.onRunTurtle();
        this._loadMultisamplePairs(request)
            .then(() => {
                if (this._executionRequest !== request) return;
                if (!request.owners.every(owner => owner.isCurrent())) {
                    this.doStopTurtles();
                    return;
                }
                this._startLogoCommands(startHere, env, request);
            })
            .catch(error => {
                if (this._executionRequest !== request) return;
                this.doStopTurtles();
                if (error.name !== "AbortError") this.deps.errorHandler(error.message);
            });
    }

    // Each sampler decodes one recording at a time. Bound native work before
    // PCM admission without allocating the full turtle/instrument product.
    _loadMultisamplePairs(request) {
        const { participants, owners } = request;
        const total = participants.length * owners.length;
        let next = 0;
        const worker = async () => {
            while (this._executionRequest === request && next < total) {
                const pair = next++;
                const turtle = participants[Math.floor(pair / owners.length)].index;
                const owner = owners[pair % owners.length];
                await this.synth.loadSynth(turtle, owner.alias);
            }
        };
        return Promise.all(Array.from({ length: Math.min(4, total) }, worker));
    }

    _startLogoCommands(startHere, env, request) {
        if (this._executionRequest !== request) return;
        if (
            request.selectedBlock &&
            (request.selectedBlock.trash || this.blockList[startHere] !== request.selectedBlock)
        ) {
            this.doStopTurtles();
            return;
        }
        request.started = true;

        for (const arg in this.evalOnStartList) {
            this.safePluginExecute(this.evalOnStartList[arg], this);
            if (this._executionRequest !== request) return;
        }

        this.stopTurtle = false;
        this.runGeneration += 1;

        this._syncCounter = 0;
        this._resetExportSteps();
        this._iterationBudget = this._MAX_ITERATIONS + 1;

        this.blocks.unhighlightAll();
        this.blocks.bringToTop(); // Draw under the blocks.

        this.deps.messageHandler.hide();

        // Run the Logo commands here.
        this.time = new Date().getTime();
        this.firstNoteTime = null;
        this.firstNoteAudioTime = null;

        this.deps.Singer.masterBPM = TARGETBPM;
        this.deps.Singer.defaultBPMFactor = TONEBPM / TARGETBPM;
        this.resetTemperament();
        this.deps.Singer.clearPitchToFrequencyCache();

        this._checkingCompletionState = false;
        this._exportNotationFinished = false;
        if (!request.preserveOtherTurtles) this._startBlocksPending = false;

        for (const turtle of this.turtles.turtleList) {
            turtle.embeddedGraphicsPending = 0;
            turtle.embeddedGraphicsGeneration += 1;
        }

        // masterVolume is static, so a level left behind by an earlier run would still be in
        // force here. This belongs on the run boundary rather than in prepSynths(): prepSynths()
        // skips its setup when the synths are already up (a restart with no stop in between) and
        // it also runs mid-project when onEveryBeatDo adds a companion turtle, where resetting
        // would pull the rug out from a project that set its own level.
        this.deps.Singer.resetMasterVolume(this);

        // Find the stacks once, for both the audio setup here and the execution below.
        this.blocks.findStacks();
        // Don't start on a start block in the trash
        const startBlocks = this.blocks.stackList.filter(
            blk =>
                ["start", "drum", "status", "oscilloscope"].includes(this.blockList[blk].name) &&
                !this.blockList[blk].trash
        );

        // With no stack to run, there is no need to set up the synths or start the transport.
        if ((startHere !== null && startHere !== undefined) || startBlocks.length > 0) {
            this.prepSynths();
            if (request.startRecording && !request.startRecording()) {
                this.doStopTurtles();
                return;
            }

            if (this.synth.transport.isAvailable) {
                this.synth.transport.start();
                const transportNow = this.synth.transport.seconds;
                for (const turtle of this.activity.turtles.turtleList) {
                    turtle._transportTime = transportNow;
                }
            }
        }

        this.notation.notationStaging = {};
        this.notation.notationDrumStaging = {};

        this.turtleHeaps = {};
        this.turtleDicts = {};
        this.notationNotes = {};
        this._midiData = {};
        const statusWidgetOpen =
            this.deps.widgetWindows &&
            typeof this.deps.widgetWindows.isOpen === "function" &&
            this.deps.widgetWindows.isOpen("status");
        if (!statusWidgetOpen) {
            this.statusFields = [];
        }
        this.specialArgs = [];
        this.connectionStore = {};
        if (!this.runningLilypond && !this.runningAbc) {
            this.notationOutput = "";
        }
        if (this.recordingBuffer && !this.recording) {
            this.recordingBuffer = {
                hasData: false,
                notationOutput: "",
                notationNotes: {},
                notationStaging: {},
                notationDrumStaging: {}
            };
        }

        // Each turtle needs to keep its own wait time and music states.
        // When starting a specific stack (startHere != null), only invalidate
        // that stack's turtle so other running turtles keep playing.
        let targetTurtle = null;
        if (startHere !== null && startHere !== undefined && this.turtles.turtleCount() > 0) {
            targetTurtle = 0;
            while (
                this.turtles.getTurtle(targetTurtle).inTrash &&
                targetTurtle < this.turtles.getTurtleCount()
            ) {
                ++targetTurtle;
            }
            if (["start", "drum"].includes(this.blockList[startHere].name)) {
                targetTurtle = this.blockList[startHere].value;
            }
        }
        for (const turtle of Object.keys(this.turtles.turtleList)) {
            if (targetTurtle === null || Number(turtle) === Number(targetTurtle)) {
                this.initTurtle(turtle);
            }
        }

        // Restore unfinished widget collections before resetting their run flags/data.
        this.clearTurtleListeners();

        this.inPitchDrumMatrix = false;
        this.inMatrix = false;
        this.inLegoWidget = false;
        this.inMusicKeyboard = false;
        this.inTimbre = false;
        this.inSample = false;
        this.inTempo = false;
        this.inPitchSlider = false;
        this.inPitchStaircase = false;
        this.inReflectionMatrix = false;
        this.inOscilloscope = false;
        this.inArpeggio = false;
        this.arpeggioTurtle = null;
        this.inRhythmRuler = false;
        this.inTempo = false;
        this.insideModeWidget = false;
        this.insideMeterWidget = false;
        this.insideTemperament = false;
        this.rhythmRulerMeasure = null;
        this._currentDrumBlock = null;
        this.inStatusMatrix = false;
        this.pitchBlocks = [];
        this.drumBlocks = [];
        this.tuplet = {};
        this.tupletParams = {};
        this.tupletRhythms = {};
        this.addingNotesToTuplet = {};
        this.modeBlock = null;
        this._meterBlock = null;

        // Init the graphic state.
        for (const turtle of Object.keys(this.turtles.turtleList)) {
            const requiredTurtle = this.turtles.getTurtle(turtle);
            requiredTurtle.container.x = this.turtles.turtleX2screenX(requiredTurtle.x);
            requiredTurtle.container.y = this.turtles.turtleY2screenY(requiredTurtle.y);
        }

        // Set up status block.
        if (this.deps.widgetWindows.isOpen("status")) {
            if (this.statusMatrix === null) {
                this.statusMatrix = new this.deps.classes.StatusMatrix();
            }

            this.statusMatrix.init(this.activity);
        }

        // Execute turtle code here
        /*
        ===========================================================================
        (1) Build a list of all of the named action stacks. The start blocks
            were found above, before the audio setup.
        ===========================================================================
        */
        this.actions = {};

        const stackListLength = this.blocks.stackList.length;
        for (let blk = 0; blk < stackListLength; blk++) {
            if (this.blockList[this.blocks.stackList[blk]].name === "action") {
                // Does the action stack have a name?
                const c = this.blockList[this.blocks.stackList[blk]].connections[1];
                // Is there a block in the action clamp?
                const b = this.blockList[this.blocks.stackList[blk]].connections[2];
                if (c !== null && c !== undefined && b !== null && b !== undefined) {
                    // Don't use an action block in the trash
                    if (!this.blockList[this.blocks.stackList[blk]].trash) {
                        // We need to calculate the value of block c.
                        // this.actions[this.blockList[c].value] = b;
                        const name = this.parseArg(this, 0, c, null);
                        this.actions[name] = b;
                    }
                }
            }
        }

        if (this.stopTurtle) {
            const runGeneration = this.runGeneration;
            setTimeout(() => {
                if (this.runGeneration === runGeneration) {
                    this.doStopTurtles();
                }
            }, 0);
            return;
        }

        this.svgOutput = "";
        this.svgBackground = true;

        for (const turtle of this.turtles.turtleList) {
            turtle.parentFlowQueue = [];
            turtle.loopFrames = [];
            turtle.unhighlightQueue = [];
            turtle.parameterQueue = [];
            turtle.actionBoundaries = [];
        }

        if (this.turtleDelay === 0) {
            // Clear parameters displayed on blocks before running
            // full speed.
            this.blocks.clearParameterBlocks();
        }

        this.onRunTurtle();

        // Mark all turtles as not running.
        for (const turtle of Object.keys(this.turtles.turtleList)) {
            this.turtles.getTurtle(turtle).running = false;
        }

        // Performance instrumentation: begin tracking
        getPerformanceTracker()?.startRun();

        /*
        ===========================================================================
        (2) Execute the stack. (A bit complicated due to lots of corner cases.)
        ===========================================================================
        */
        const finishStepSetup = () => {
            if (this._executionRequest !== request) return;
            request.queuesReady = true;
            if (request.initialStep && this.turtleDelay === TURTLESTEP) {
                request.initialStep = false;
                this.step();
            }
        };
        const cleanupRecording = () => {
            document.body.style.cursor = "default";
            if (this.synth.recorder && this.synth.recorder.state === "recording") {
                this.synth.abortRecorder();
            }
            this.recording = false;
        };

        if (this.turtles.turtleCount() === 0) {
            Logo._resetNotationExportFlags(this);
            cleanupRecording();
            this.deps.errorHandler(NOACTIONERRORMSG, null, _("start"));
            finishStepSetup();
        } else if (startHere !== null && startHere !== undefined) {
            const turtle = targetTurtle !== null ? targetTurtle : 0;

            const tur = this.turtles.ithTurtle(turtle);

            tur.queue = [];
            tur.parentFlowQueue = [];
            tur.loopFrames = [];
            tur.unhighlightQueue = [];
            tur.parameterQueue = [];
            tur.actionBoundaries = [];
            tur._backwardClampBoundaries = [];

            tur.running = true;
            this.runFromBlock(this, turtle, startHere, 0, env);
            finishStepSetup();
        } else if (startBlocks.length > 0) {
            let delayStart = 0;
            const startBlocksLength = startBlocks.length;
            // Whether a start or drum stack will be launched after the delay.
            const hasMainStack = startBlocks.some(blk => {
                const block = this.blockList[blk];
                if (["status", "oscilloscope"].includes(block.name)) return false;
                const tur = this.turtles.ithTurtle(block.value);
                return tur && !tur.inTrash;
            });
            // Look for status and oscilloscope blocks.
            for (let b = 0; b < startBlocksLength; b++) {
                if (this.stopTurtle || this._executionRequest !== request) return;
                if (
                    ["status", "oscilloscope"].includes(this.blockList[startBlocks[b]].name) &&
                    !this.blockList[startBlocks[b]].trash
                ) {
                    const turtle = 0;
                    const tur = this.turtles.ithTurtle(turtle);

                    tur.queue = [];
                    tur.parentFlowQueue = [];
                    tur.loopFrames = [];
                    tur.unhighlightQueue = [];
                    tur.parameterQueue = [];
                    tur.actionBoundaries = [];
                    tur._backwardClampBoundaries = [];

                    tur.running = true;
                    delayStart = 250;
                    // A short status stack can finish before the start blocks
                    // below begin; the run is not over until they have.
                    this._startBlocksPending = hasMainStack;
                    this.runFromBlock(this, turtle, startBlocks[b], 0, env);
                }
            }

            const turtleGenerations = new Map();
            for (let b = 0; b < startBlocksLength; b++) {
                if (!["status", "oscilloscope"].includes(this.blockList[startBlocks[b]].name)) {
                    const turtle = this.blockList[startBlocks[b]].value;
                    if (!turtleGenerations.has(turtle)) {
                        const tur = this.turtles.ithTurtle(turtle);
                        if (tur) {
                            turtleGenerations.set(turtle, tur.runGeneration);
                        }
                    }
                }
            }

            const playback = request.playback;
            this._timerManager.setGuardedTimeout(
                () => {
                    if (this.stopTurtle || this._executionRequest?.playback !== playback) return;
                    this._startBlocksPending = false;
                    let showedStopButton = false;

                    // If there are multiple start blocks, run them all.
                    for (let b = 0; b < startBlocksLength; b++) {
                        if (this.stopTurtle || this._executionRequest?.playback !== playback)
                            return;
                        if (
                            !["status", "oscilloscope"].includes(
                                this.blockList[startBlocks[b]].name
                            )
                        ) {
                            const turtle = this.blockList[startBlocks[b]].value;
                            const tur = this.turtles.ithTurtle(turtle);
                            if (
                                !tur ||
                                (turtleGenerations.has(turtle) &&
                                    tur.runGeneration !== turtleGenerations.get(turtle))
                            ) {
                                continue;
                            }

                            tur.queue = [];
                            tur.parentFlowQueue = [];
                            tur.loopFrames = [];
                            tur.unhighlightQueue = [];
                            tur.parameterQueue = [];
                            tur.actionBoundaries = [];
                            tur._backwardClampBoundaries = [];

                            if (!tur.inTrash) {
                                if (delayStart !== 0 && !showedStopButton) {
                                    // Launching status/oscilloscope block would have hidden the
                                    // Stop Button so show it again.
                                    this.onRunTurtle();
                                    showedStopButton = true;
                                }
                                tur.running = true;
                                this.runFromBlock(this, turtle, startBlocks[b], 0, env);
                            }
                        }
                    }
                    finishStepSetup();
                },
                delayStart,
                () => this.stopTurtle
            );
        } else {
            Logo._resetNotationExportFlags(this);
            const wasRecording = this.recording || Boolean(request.startRecording);
            cleanupRecording();
            if (wasRecording) {
                this.deps.errorHandler(NOACTIONERRORMSG, null, _("start"));
            } else {
                this.deps.textMsg(_("There is nothing to run. Add a Start block."));
            }
            // Play shows the Stop button after this returns, so reset it afterwards.
            const runGeneration = this.runGeneration;
            setTimeout(() => {
                if (this.runGeneration === runGeneration) {
                    this.onStopTurtle();
                }
            }, 0);
            finishStepSetup();
        }

        this.deps.refreshCanvas();
    }

    static _resetNotationExportFlags(logo) {
        logo.runningMIDI = false;
        logo.runningLilypond = false;
        logo.runningAbc = false;
        logo.runningMxml = false;
        logo.collectingStats = false;
    }

    // True while headlessly exporting notation.
    get _exportingNotation() {
        return this.runningLilypond || this.runningAbc || this.runningMxml || this.runningMIDI;
    }

    _resetExportSteps() {
        this._exportSteps = [];
        this._exportClock = {};
        this._exportTime = 0;
        this._exportStepsPending = false;
    }

    /**
     * Queues the next block of a turtle during a notation export at the time
     * it would run at when the project plays: after the waits it has taken
     * since its last step and never before its notes end. Steps run earliest
     * first, so voices meet each other's events, names and syncs where they
     * do when the project plays.
     *
     * @param {number} turtle - Index of the turtle.
     * @param {number} blk - Index of the block to run.
     * @param {number} isflow
     * @param {*} receivedArg
     * @returns {void}
     */
    _queueExportStep(turtle, blk, isflow, receivedArg) {
        const tur = this.turtles.ithTurtle(turtle);
        const time = Math.max(
            tur.singer.turtleTime,
            (this._exportClock[turtle] || 0) + tur.waitTime / 1000
        );
        this._exportClock[turtle] = time;
        tur.doWait(0);

        const steps = this._exportSteps;
        let i = steps.length;
        while (i > 0 && steps[i - 1].time > time) i--;
        steps.splice(i, 0, {
            time,
            turtle,
            blk,
            isflow,
            receivedArg,
            generation: tur.runGeneration
        });

        if (!this._exportStepsPending) this._scheduleExportSteps();
    }

    _scheduleExportSteps() {
        const generation = this.runGeneration;
        const request = this._executionRequest;
        this._exportStepsPending = true;
        this._timerManager.setGuardedTimeout(
            () => this._runExportSteps(request),
            0,
            () =>
                this.stopTurtle ||
                this.runGeneration !== generation ||
                this._executionRequest !== request
        );
    }

    /**
     * Runs up to _EXPORT_YIELD_AFTER_SYNC_RUNS queued export steps, then
     * yields to the browser if any are left.
     *
     * @param {object|null} request - Execution request that owns the queued steps.
     * @returns {void}
     */
    _runExportSteps(request) {
        let count = this._EXPORT_YIELD_AFTER_SYNC_RUNS;
        try {
            while (
                count-- > 0 &&
                this._exportSteps.length > 0 &&
                !this.stopTurtle &&
                this._executionRequest === request
            ) {
                const step = this._exportSteps.shift();
                if (this.turtles.ithTurtle(step.turtle).runGeneration === step.generation) {
                    this._exportTime = step.time;
                    this.runFromBlockNow(
                        this,
                        step.turtle,
                        step.blk,
                        step.isflow,
                        step.receivedArg
                    );
                }
            }
        } finally {
            if (this._executionRequest === request) {
                this._exportStepsPending = false;
                if (this._exportSteps.length > 0 && !this.stopTurtle) this._scheduleExportSteps();
            }
        }
    }

    /**
     * Schedules execution of block `blk` after the turtle's current delay.
     *
     * In step mode (`turtleDelay === TURTLESTEP`), the block is pushed onto
     * `stepQueue` and executed when the user advances manually.  Otherwise a
     * guarded `setTimeout` is used, which respects `stopTurtle` and the
     * turtle's accumulated `waitTime`.
     *
     * @param {Logo} logo - The running Logo instance (always `this`).
     * @param {number} turtle - Index of the active turtle.
     * @param {number|null} blk - Index of the block to execute; a null value
     *     returns immediately without scheduling.
     * @param {number} isflow - 1 when called from within a flow (enables the
     *     sync-counter yield path in `runFromBlockNow`), 0 for argument
     *     evaluation.
     * @param {*} receivedArg - Argument passed down from an enclosing action
     *     call; forwarded unchanged to `runFromBlockNow`.
     * @returns {void}
     */
    runFromBlock(logo, turtle, blk, isflow, receivedArg) {
        if (logo.stopTurtle) return;
        const playback = logo._executionRequest?.playback;
        this._runningBlock = blk;
        if (blk === null || blk === undefined) return;

        this.receivedArg = receivedArg;
        const tur = logo.turtles.ithTurtle(turtle);

        // Notation exports skip the delays but keep the order the project plays in.
        if (logo._exportingNotation) {
            logo._queueExportStep(turtle, blk, isflow, receivedArg);
            return;
        }

        // Reset async yield counters – execution will go through
        // setTimeout below, giving the event loop a chance to breathe.
        logo._syncCounter = 0;

        if (tur._transportTime === null && logo.synth.transport.isAvailable) {
            tur._transportTime = logo.synth.transport.seconds;
        }

        const delay = logo.turtleDelay + tur.waitTime;
        tur.doWait(0);

        if (!logo.stopTurtle) {
            if (logo.turtleDelay === TURTLESTEP) {
                // Step mode
                if (!(turtle in logo.stepQueue)) {
                    logo.stepQueue[turtle] = [];
                }
                logo.stepQueue[turtle].push(Logo._obtainStepItem(blk, isflow, receivedArg));
            } else if (
                logo.turtleDelay === 0 &&
                delay > 0 &&
                logo.synth.transport.isAvailable &&
                logo.synth.transport.isClockRunning &&
                tur._transportTime !== null
            ) {
                const transportTime = Math.max(
                    tur._transportTime + delay / 1000,
                    logo.synth.transport.seconds
                );
                const generation = tur.runGeneration;
                tur.delayParameters = { blk: blk, flow: isflow, arg: receivedArg };
                tur._transportEventId = logo.synth.transport.schedule(audioContextTime => {
                    if (logo._executionRequest?.playback !== playback) return;
                    const tur2 = logo.activity.turtles.ithTurtle(turtle);
                    if (logo.stopTurtle || (tur2 && tur2.runGeneration !== generation)) {
                        return;
                    }
                    tur2._transportTime = logo.synth.transport.getSecondsAtTime(audioContextTime);
                    tur2._transportEventId = null;
                    tur2.delayParameters = null;
                    logo.runFromBlockNow(logo, turtle, blk, isflow, receivedArg);
                }, transportTime);
            } else {
                const generation = tur.runGeneration;
                tur.delayParameters = { blk: blk, flow: isflow, arg: receivedArg };
                tur.delayTimeout = logo._timerManager.setGuardedTimeout(
                    () => {
                        if (logo._executionRequest?.playback !== playback) return;
                        if (logo.synth.transport.isAvailable) {
                            const tur2 = logo.activity.turtles.ithTurtle(turtle);
                            tur2._transportTime = logo.synth.transport.seconds;
                        }
                        tur.delayTimeout = null;
                        tur.delayParameters = null;
                        logo.runFromBlockNow(logo, turtle, blk, isflow, receivedArg);
                    },
                    delay,
                    () => logo.stopTurtle || tur.runGeneration !== generation
                );
            }
        }
    }

    /**
     * Executes block `blk` synchronously, then continues the turtle's queue.
     *
     * This is the hot path of the interpreter and handles three phases per
     * block invocation:
     *
     *   (1) Argument evaluation — calls `parseArg` for each non-flow input
     *       connection, building the `args` array.
     *
     *   (2) Block execution — calls either a plugin handler from `evalFlowDict`
     *       or the block's own `proto.flow` method. Value blocks and arg blocks
     *       reached as flow blocks display their value instead.
     *
     *   (3) Queue continuation — pops the next block from `tur.queue` and
     *       recurses (directly or via a guarded `setTimeout` to yield the event
     *       loop periodically). Handles backward-mode traversal, block
     *       highlighting, and post-run notation export on queue exhaustion.
     *
     * @param {Logo} logo - The running Logo instance (always `this`).
     * @param {number} turtle - Index of the active turtle.
     * @param {number} blk - Index of the block to execute.
     * @param {number} isflow - 1 when executing within a flow; enables the
     *     sync-counter yield path.
     * @param {*} receivedArg - Argument forwarded from an enclosing action
     *     call.
     * @param {number} [queueStart=0] - Queue depth threshold; blocks above
     *     this index are processed, allowing partial-queue execution.
     * @returns {void}
     */
    runFromBlockNow(logo, turtle, blk, isflow, receivedArg, queueStart) {
        logo._runDepth = (logo._runDepth || 0) + 1;
        try {
            return this._runFromBlockNowLoop(logo, turtle, blk, isflow, receivedArg, queueStart);
        } finally {
            logo._runDepth--;
        }
    }

    /**
     * Inner execution loop for {@link Logo#runFromBlockNow}.
     */
    _runFromBlockNowLoop(logo, turtle, blk, isflow, receivedArg, queueStart) {
        if (logo.stopTurtle) return;
        const request = logo._executionRequest;
        const runGeneration = logo.runGeneration;
        // Sometimes we don't want to unwind the entire queue.
        if (queueStart === undefined) queueStart = 0;

        if (queueStart === 0 && logo._lastNoteTimeout !== null) {
            logo._timerManager.clearTimeout(logo._lastNoteTimeout);
            logo._lastNoteTimeout = null;
        }

        while (blk !== null && blk !== undefined && !logo.stopTurtle) {
            const tracker = getPerformanceTracker();
            const profilingEnabled =
                tracker && typeof tracker.isEnabled === "function" && tracker.isEnabled();
            let profilingStart = null;
            if (profilingEnabled) {
                profilingStart =
                    typeof performance !== "undefined" && typeof performance.now === "function"
                        ? performance.now()
                        : Date.now();
                if (!logo.blockTimings) {
                    logo.blockTimings = {};
                }
                tracker.enterBlock();
            }

            this._alreadyRunning = true;

            this.receivedArg = receivedArg;

            if (--logo._iterationBudget <= 0) {
                logo.deps.errorHandler(
                    _("Infinite loop detected. Execution stopped to prevent browser freeze."),
                    blk
                );
                logo.stopTurtle = true;
                logo._alreadyRunning = false;
                logo._syncCounter = 0;
                logo._iterationBudget = logo._MAX_ITERATIONS + 1;
                if (profilingEnabled) {
                    Logo._recordBlockTiming(logo, blk, profilingStart);
                    performanceTracker.exitBlock();
                }
                return;
            }

            const currentBlock = logo.blockList[blk];
            const blockName = currentBlock.name;
            const proto = currentBlock.protoblock;
            const connections = currentBlock.connections;
            const lastConnection = logo.deps.utils.last(connections);

            /*
===========================================================================
(1) Evaluate any arguments (beginning with connection[1]).
===========================================================================
*/
            const tur = logo.turtles.ithTurtle(turtle);
            if (tur && !tur.actionBoundaries) tur.actionBoundaries = [];

            // Dispatch any backward-clamp exit signals targeting this block
            // before computing nextFlow or running proto.flow(), so an outer
            // backward clamp resumes immediately upon exiting an inner one.
            if (blk !== logo._ignoringBlock && blk in tur.endOfClampSignals) {
                const signals = tur.endOfClampSignals[blk];
                for (let s = signals.length - 1; s >= 0; s--) {
                    const signal = signals[s];
                    if (
                        typeof signal === "string" &&
                        signal.startsWith("_backward_") &&
                        !signal.startsWith("_backward_action_")
                    ) {
                        signals.splice(s, 1);
                        logo.stage.dispatchEvent(signal);
                    }
                }
            }

            const args = [];
            // In a beat action, graphics blocks join the note of the mouse that set
            // the beat, and Print and Speak the note of the beat's own mouse.
            const beatOwner = logo.turtles.turtleList?.find(t => t.companionTurtle === turtle);
            const noteTurtles = [tur, beatOwner].filter(t => t?.singer.inNoteBlock?.length > 0);
            logo._argValues = noteTurtles.length > 0 ? new Map() : null;

            if (proto.args > 0) {
                for (let i = 1; i <= proto.args; i++) {
                    if (proto.dockTypes[i] === "in") {
                        if (connections[i] !== null) {
                            args.push(connections[i]);
                        }
                    } else {
                        args.push(logo.parseArg(logo, turtle, connections[i], blk, receivedArg));
                    }

                    if (logo._executionRequest !== request || (logo.stopTurtle && !tur.running)) {
                        if (profilingEnabled) {
                            Logo._recordBlockTiming(logo, blk, profilingStart);
                            tracker.exitBlock();
                        }
                        return;
                    }

                    if (
                        tur.singer.inNoteBlock.length > 0 &&
                        connections[i] !== undefined &&
                        logo.blockList[connections[i]] !== undefined &&
                        logo.blockList[connections[i]].name === "currentpitch"
                    ) {
                        // Re-eval this arg after note block ends to
                        // ensure that the current pitch is uptodate.
                        logo.specialArgs.push([args, logo, turtle, blk, receivedArg, null, isflow]);
                    }
                }
            }

            const argValues = logo._argValues;
            logo._argValues = null;

            /*
        ===========================================================================
        (2) Run function associated with the block.
        ===========================================================================
        */

            let nextFlow = null;
            if (!currentBlock.isValueBlock()) {
                // nextFlow remains null for value blocks.

                // All flow blocks have a last connection (nextFlow), but
                // it can be null (i.e., end of a flow).
                if (tur.singer.backward.length > 0) {
                    // Inside a "backward" (or "duplicatenotes") clamp: traverse
                    // the block chain in reverse using connections[0] (the
                    // "previous" link) instead of the normal lastConnection.
                    const lastBackward = logo.deps.utils.last(tur.singer.backward);
                    const backwardBlock = logo.blockList[lastBackward];
                    const backwardConnections = backwardBlock.connections;

                    // connection[1] for "backward", connection[2] for wrapper
                    // blocks like "duplicatenotes" — points to the first block
                    // inside the clamp.
                    const c = backwardBlock.name === "backward" ? 1 : 2;

                    if (!logo.blocks.sameGeneration(backwardConnections[c], blk)) {
                        // Current block is outside the backward clamp; use normal
                        // forward flow.
                        nextFlow = lastConnection;
                    } else {
                        // Walk backward: step to the previous block in the chain.
                        nextFlow = connections[0];
                        if (
                            nextFlow !== null &&
                            (logo.blockList[nextFlow].name === "action" ||
                                nextFlow === lastBackward)
                        ) {
                            // Hit the enclosing clamp boundary block — stop traversal here.
                            nextFlow = null;
                        } else {
                            if (!logo.blocks.sameGeneration(backwardConnections[c], nextFlow)) {
                                // nextFlow stepped outside the clamp scope; fall
                                // back to forward flow.
                                nextFlow = lastConnection;
                            } else {
                                nextFlow = connections[0];
                            }
                        }
                    }
                } else {
                    nextFlow = lastConnection;
                }

                if (nextFlow === -1) {
                    nextFlow = null;
                }

                if (nextFlow !== null && nextFlow !== undefined) {
                    tur.queue.push(Queue.obtain(nextFlow, 1, blk, receivedArg));
                }
            }

            // Some flow blocks have childflows, e.g., repeat.
            let childFlow = null;
            let childFlowCount = 0;
            const actionArgs = [];

            // Highlight only the current executing block
            if (logo.blocks.visible) {
                if (!tur.singer.suppressOutput && tur.singer.justCounting.length === 0) {
                    // Unhighlight any previously highlighted block
                    if (
                        logo._currentlyHighlightedBlock !== null &&
                        logo._currentlyHighlightedBlock !== blk
                    ) {
                        logo.blocks.unhighlight(logo._currentlyHighlightedBlock);
                    }
                    // Highlight the current block
                    logo.blocks.highlight(blk, false);
                    logo._currentlyHighlightedBlock = blk;
                    // Force stage update so highlight is visible when blocks were shown during execution.
                    // Skip if the block is off-screen — the highlight is invisible anyway.
                    if (logo.stage && currentBlock._viewportVisible !== false) {
                        logo.deps.markStageDirty();
                    }
                }
            }

            // Value blocks that are not styled as arg blocks (note counter,
            // calculate, make block) define arg() but no flow(). Clicking one on
            // its own should show its value like any other value block.
            const returnsValue =
                currentBlock.isArgBlock() ||
                (!(currentBlock.name in logo.evalFlowDict) && typeof proto.flow !== "function");

            if (!returnsValue) {
                let res = null;
                // Is it a plugin?
                if (currentBlock.name in logo.evalFlowDict) {
                    logo.pluginReturnValue = null;
                    logo.safePluginExecute(
                        logo.evalFlowDict[currentBlock.name],
                        logo,
                        turtle,
                        blk,
                        receivedArg,
                        actionArgs,
                        args,
                        isflow
                    );
                    // Clamp blocks will return the child flow.
                    res = logo.pluginReturnValue;
                } else {
                    const noteGraphics = noteTurtles.map(
                        ({ singer }) =>
                            singer.embeddedGraphics?.[logo.deps.utils.last(singer.inNoteBlock)]
                    );
                    const graphicsCounts = noteGraphics.map(graphics => graphics?.length);
                    res = proto.flow(args, logo, turtle, blk, receivedArg, actionArgs, isflow);
                    noteGraphics.forEach((graphics, i) => {
                        if (
                            graphics?.length > graphicsCounts[i] &&
                            graphics.at(-1) === blk &&
                            (argValues?.size > 0 || receivedArg)
                        ) {
                            graphics[graphics.length - 1] = { blk, values: argValues, receivedArg };
                        }
                    });
                }

                if (res) {
                    const [cf, cfc, ret] = res;
                    if (cf !== undefined) childFlow = cf;
                    if (cfc !== undefined) childFlowCount = cfc;
                    if (ret) {
                        if (currentBlock.name === "return") {
                            const boundary =
                                tur.actionBoundaries && tur.actionBoundaries.length > 0
                                    ? tur.actionBoundaries.pop()
                                    : queueStart;
                            // An action that On event queued is a run of its own, not
                            // part of the action returning here, so keep it.
                            const queuedEvents = [];
                            while (tur.queue.length > boundary) {
                                const popped = tur.queue.pop();
                                if (popped?.fromEvent) {
                                    queuedEvents.unshift(popped);
                                    continue;
                                }
                                if (popped && popped.blk in tur.endOfClampSignals) {
                                    Logo.dispatchClampSignals(
                                        tur.endOfClampSignals[popped.blk],
                                        logo.stage,
                                        tur.listeners
                                    );
                                }
                                Queue.recycle(popped);
                            }
                            if (Array.isArray(tur.loopFrames)) {
                                while (
                                    tur.loopFrames.length > 0 &&
                                    tur.loopFrames[tur.loopFrames.length - 1].floor >
                                        tur.queue.length
                                ) {
                                    tur.loopFrames.pop();
                                }
                            }
                            tur.queue.push(...queuedEvents);
                        } else {
                            if (profilingEnabled) {
                                Logo._recordBlockTiming(logo, blk, profilingStart);
                                tracker.exitBlock();
                            }
                            return ret;
                        }
                    }
                }
            } else {
                if (
                    // If it's an arg block, print its value.
                    currentBlock.isArgBlock() ||
                    ["anyout", "numberout", "textout", "booleanout"].includes(proto.dockTypes[0])
                ) {
                    args.push(logo.parseArg(logo, turtle, blk, blk, receivedArg));

                    const blockLabels = {
                        width: _("width"),
                        height: _("height"),
                        rightpos: _("right (screen)"),
                        leftpos: _("left (screen)"),
                        toppos: _("top (screen)"),
                        bottompos: _("bottom (screen)")
                    };

                    const label = blockLabels[blockName];
                    const blockValue = currentBlock.value;

                    if (blockValue === null || blockValue === undefined) {
                        logo.deps.textMsg("null block value");
                    } else {
                        const value = blockValue.toString();
                        const displayText = label ? label + ": " + value : value;
                        logo.deps.textMsg(displayText);
                    }
                    // Briefly block hotkeys so a hotkey press right after clicking
                    // this value display can't accidentally spawn a new block
                    // (#4931). Scoped to just this case, not every status message.
                    if (logo.activity) {
                        logo.activity.valueBarVisible = true;
                        if (logo._valueBarTimeout !== null) {
                            logo._timerManager.clearTimeout(logo._valueBarTimeout);
                        }
                        logo._valueBarTimeout = logo._timerManager.setTimeout(() => {
                            logo._valueBarTimeout = null;
                            if (logo.activity) logo.activity.valueBarVisible = false;
                        }, 3000);
                    }
                    while (tur.queue.length > queueStart) {
                        Queue.recycle(tur.queue.pop());
                    }
                } else {
                    logo.deps.errorHandler("I do not know how to " + blockName + ".", blk);
                }

                logo.stopTurtle = true;
            }

            // A standalone value block also sets stopTurtle and still needs normal cleanup.
            if (logo._executionRequest !== request || logo.runGeneration !== runGeneration) {
                if (profilingEnabled) {
                    Logo._recordBlockTiming(logo, blk, profilingStart);
                    tracker.exitBlock();
                }
                return;
            }

            /*
        ===========================================================================
        (3) Queue block below the current block.
        ===========================================================================
        */
            // Is the block in a queued clamp?
            if (blk !== logo._ignoringBlock) {
                if (blk in tur.endOfClampSignals) {
                    Logo.dispatchClampSignals(
                        tur.endOfClampSignals[blk],
                        logo.stage,
                        tur.listeners
                    );
                }
            }

            if (logo.statusMatrix && logo.statusMatrix.isOpen && !logo.inStatusMatrix) {
                logo.statusMatrix.updateAll();
            }

            // If there is a child flow, queue it.
            if (childFlow !== null && childFlow !== undefined) {
                let queueBlock;
                if (blockName === "doArg" || blockName === "nameddoArg") {
                    queueBlock = Queue.obtain(childFlow, childFlowCount, blk, actionArgs);
                } else {
                    queueBlock = Queue.obtain(childFlow, childFlowCount, blk, receivedArg);
                }
                // We need to keep track of the parent block to the child
                // flow so we can unhighlight the parent block after the
                // child flow completes.
                if (tur.parentFlowQueue !== null && tur.parentFlowQueue !== undefined) {
                    tur.parentFlowQueue.push(blk);
                    if (["do", "nameddo", "doArg", "nameddoArg"].includes(blockName)) {
                        if (!tur.actionBoundaries) {
                            tur.actionBoundaries = [];
                            tur._backwardClampBoundaries = [];
                        }
                        tur.actionBoundaries.push(tur.queue.length);
                    }
                    tur.queue.push(queueBlock);
                    if (LOOP_BLOCK_NAMES.includes(blockName)) {
                        if (!Array.isArray(tur.loopFrames)) {
                            tur.loopFrames = [];
                        }
                        const selfEntry =
                            (blockName === "while" || blockName === "until") &&
                            tur.queue.length > 1 &&
                            tur.queue[tur.queue.length - 2] &&
                            tur.queue[tur.queue.length - 2].blk === blk
                                ? tur.queue[tur.queue.length - 2]
                                : null;
                        tur.loopFrames.push({
                            blk,
                            floor: tur.queue.length - 1,
                            bodyEntry: queueBlock,
                            selfEntry,
                            ownerQueueStart: queueStart,
                            actionBoundaryDepth: Array.isArray(tur.actionBoundaries)
                                ? tur.actionBoundaries.length
                                : 0
                        });
                    }
                }
            }

            let nextBlock = null;
            let parentBlk = null;
            let passArg = null;

            // Nested Do calls that end together leave several boundaries at the
            // same depth, so drop every boundary that has finished.
            while (
                tur.actionBoundaries &&
                tur.actionBoundaries.length > 0 &&
                tur.queue.length <= logo.deps.utils.last(tur.actionBoundaries)
            ) {
                tur.actionBoundaries.pop();
            }

            // Pop backward-clamp boundaries whose child flow has completed
            // (tur.queue unwound to or below their enclosing depth at the same
            // runFromBlockNow invocation depth) before popping the next
            // continuation block from tur.queue.
            if (tur._backwardClampBoundaries && tur._backwardClampBoundaries.length > 0) {
                const currentDepth = logo._runDepth || 0;
                while (tur._backwardClampBoundaries.length > 0) {
                    const top = logo.deps.utils.last(tur._backwardClampBoundaries);
                    if (top.runDepth === currentDepth && tur.queue.length <= top.boundary) {
                        tur._backwardClampBoundaries.pop();
                        logo.stage.dispatchEvent(top.listenerName);
                    } else {
                        break;
                    }
                }
            }

            // Run the last flow in the queue.
            if (tur.queue.length > queueStart) {
                const lastQueue = logo.deps.utils.last(tur.queue);

                nextBlock = lastQueue.blk;
                parentBlk = lastQueue.parentBlk;
                passArg = lastQueue.args;
                const fromEvent = lastQueue.fromEvent === true;

                if (lastQueue.count === 1) {
                    tur.queue.pop();
                    Queue.recycle(lastQueue);
                } else {
                    lastQueue.count--;
                }

                // An action that On event queued starts like a Do call, so a
                // Return in it stops at what was queued before it.
                if (fromEvent) {
                    tur.actionBoundaries.push(tur.queue.length);
                }
            }

            if (Array.isArray(tur.loopFrames)) {
                while (tur.loopFrames.length > 0) {
                    const topFrame = tur.loopFrames[tur.loopFrames.length - 1];
                    if (
                        tur.queue.length < topFrame.floor ||
                        (nextBlock === null &&
                            topFrame.ownerQueueStart === queueStart &&
                            tur.queue.length <= queueStart)
                    ) {
                        tur.loopFrames.pop();
                    } else {
                        break;
                    }
                }
            }

            // We don't update parameter blocks when running full speed.
            // This also runs after the last block, so its parameters are shown.
            if (logo.turtleDelay !== 0) {
                let updatedParameterBlocks = false;
                for (const pblk in tur.parameterQueue) {
                    if (logo.blocks.updateParameterBlock(logo, turtle, tur.parameterQueue[pblk])) {
                        updatedParameterBlocks = true;
                    }
                }

                if (updatedParameterBlocks) {
                    logo.deps.refreshCanvas();
                }
            }

            if (nextBlock !== null && nextBlock !== undefined) {
                if (parentBlk !== blk) {
                    // The wait block waits _waitTimes longer than other
                    // blocks before it is unhighlighted.
                    if (logo.turtleDelay === TURTLESTEP) {
                        logo._unhighlightStepQueue[turtle] = blk;
                    } else {
                        if (!tur.singer.suppressOutput && tur.singer.justCounting.length === 0) {
                            logo._timerManager.setGuardedTimeout(
                                () => {
                                    if (logo.blocks.visible) {
                                        logo.blocks.unhighlight(blk);
                                        // Clear the currently highlighted block if it was this one
                                        if (logo._currentlyHighlightedBlock === blk) {
                                            logo._currentlyHighlightedBlock = null;
                                        }
                                        if (logo.stage) {
                                            logo.deps.markStageDirty();
                                        }
                                    }
                                },
                                Math.max(
                                    logo.turtleDelay + tur.waitTime,
                                    MIN_HIGHLIGHT_DURATION_MS
                                ),
                                () => logo.stopTurtle
                            );
                        }
                    }
                }

                if (
                    (tur.singer.backward.length > 0 &&
                        (connections[0] === null || connections[0] === undefined)) ||
                    (tur.singer.backward.length === 0 &&
                        (lastConnection === null || lastConnection === undefined))
                ) {
                    if (!tur.singer.suppressOutput && tur.singer.justCounting.length === 0) {
                        // If we are at the end of the child flow, queue
                        // the unhighlighting of the parent block to the
                        // flow.
                        if (tur.unhighlightQueue !== undefined) {
                            if (tur.parentFlowQueue.length > 0 && tur.queue.length > 0) {
                                const lastQueue = logo.deps.utils.last(tur.queue);
                                const lastParentFlow = logo.deps.utils.last(tur.parentFlowQueue);

                                if (lastQueue.parentBlk !== lastParentFlow) {
                                    tur.unhighlightQueue.push(lastParentFlow);
                                }
                            } else if (tur.unhighlightQueue.length > 0) {
                                // The child flow is finally complete, so unhighlight.
                                logo._timerManager.setGuardedTimeout(
                                    () => {
                                        if (logo.blocks.visible) {
                                            const unhighlightBlock = tur.unhighlightQueue.pop();
                                            logo.blocks.unhighlight(unhighlightBlock);
                                            // Clear the currently highlighted block if it was this one
                                            if (
                                                logo._currentlyHighlightedBlock === unhighlightBlock
                                            ) {
                                                logo._currentlyHighlightedBlock = null;
                                            }
                                            if (logo.stage) {
                                                logo.deps.markStageDirty();
                                            }
                                        } else {
                                            tur.unhighlightQueue.pop();
                                        }
                                    },
                                    Math.max(logo.turtleDelay, MIN_HIGHLIGHT_DURATION_MS),
                                    () => logo.stopTurtle
                                );
                            }
                        }
                    }
                }

                if (isflow) {
                    // Async yield: periodically yield to the event loop so the
                    // browser can process paint/input events and the UI does not
                    // freeze during long-running or infinitely-recursive programs.
                    // A calculated action must finish before its Calculate returns, and a
                    // counted stack before its count is read.
                    logo._syncCounter++;
                    if (
                        logo._syncCounter >= logo._YIELD_AFTER_SYNC_RUNS &&
                        tur.calculating === 0 &&
                        tur.singer.justCounting.length === 0
                    ) {
                        logo._syncCounter = 0;
                        const generation = tur.runGeneration;
                        const playback = request?.playback;
                        logo._timerManager.setGuardedTimeout(
                            () =>
                                logo.runFromBlockNow(
                                    logo,
                                    turtle,
                                    nextBlock,
                                    isflow,
                                    passArg,
                                    queueStart
                                ),
                            0,
                            () =>
                                logo.stopTurtle ||
                                tur.runGeneration !== generation ||
                                logo._executionRequest?.playback !== playback
                        );
                        if (profilingEnabled) {
                            Logo._recordBlockTiming(logo, blk, profilingStart);
                            tracker.exitBlock();
                        }
                        return;
                    } else {
                        if (profilingEnabled) {
                            Logo._recordBlockTiming(logo, blk, profilingStart);
                            tracker.exitBlock();
                        }
                        blk = nextBlock;
                        receivedArg = passArg;
                        continue;
                    }
                } else {
                    logo.runFromBlock(logo, turtle, nextBlock, isflow, passArg);
                    if (profilingEnabled) {
                        Logo._recordBlockTiming(logo, blk, profilingStart);
                        tracker.exitBlock();
                    }
                    return;
                }
            } else if (tur.singer.justCounting.length > 0 || tur.calculating > 0) {
                // A note counter's silent run or a calculated action ends here,
                // but the turtle is still running its program, so only flush
                // the nested flow's signals.
                if (!logo._prematureRestart) {
                    logo.dispatchUnissuedSignals(tur);
                }
            } else {
                logo._finishTurtle(logo, turtle, queueStart);
            }

            if (profilingEnabled) {
                Logo._recordBlockTiming(logo, blk, profilingStart);
                tracker.exitBlock();
            }
            break;
        }
    }

    /**
     * Marks a turtle whose flow has ended as no longer running and, once no
     * turtle is running, completes the run.
     *
     * @param {Logo} logo - The running Logo instance (always `this`).
     * @param {number} turtle - Index of the turtle.
     * @param {number} queueStart - Queue depth the flow was started from.
     * @returns {void}
     */
    _finishTurtle(logo, turtle, queueStart) {
        const request = logo._executionRequest;
        const tur = logo.turtles.ithTurtle(turtle);

        logo._alreadyRunning = false;

        if (!logo._prematureRestart) {
            logo.dispatchUnissuedSignals(tur);

            // Make sure SVG path is closed.
            logo.turtles.getTurtle(turtle).painter.closeSVG();

            // Mark the turtle as not running.
            logo.turtles.getTurtle(turtle).running = false;
            if (!logo.turtles.running() && queueStart === 0) {
                logo.onStopTurtle();
            }
        } else {
            logo.turtles.getTurtle(turtle).running = false;
        }

        const comp = logo.turtles.getTurtle(turtle).companionTurtle;
        if (comp !== null && comp !== undefined) {
            const compTurtle = logo.turtles.getTurtle(comp);
            compTurtle.running = false;
            compTurtle.everyBeatActive = false;
            compTurtle.everyBeatSyncPending = false;
            // Null tur.interval after cancel — mirrors fix at doStopTurtles
            // (~line 1123) to prevent stale-ID no-op on next Play.
            if (compTurtle.interval !== undefined) {
                if (!logo._timerManager.clearInterval(compTurtle.interval)) {
                    clearInterval(compTurtle.interval);
                }
                compTurtle.interval = undefined;
            }
            if (compTurtle.everyBeatTimeout !== undefined) {
                if (!logo._timerManager.clearTimeout(compTurtle.everyBeatTimeout)) {
                    clearTimeout(compTurtle.everyBeatTimeout);
                }
                compTurtle.everyBeatTimeout = undefined;
            }
            if (compTurtle.everyBeatPendingSyncTimeout !== undefined) {
                if (!logo._timerManager.clearTimeout(compTurtle.everyBeatPendingSyncTimeout)) {
                    clearTimeout(compTurtle.everyBeatPendingSyncTimeout);
                }
                compTurtle.everyBeatPendingSyncTimeout = undefined;
            }
        }
        // Because flow can come from calc blocks, we are not
        // ensured that the turtle is really finished running
        // yet. Hence the timeout.
        const __checkCompletionState = () => {
            if (
                logo._executionRequest !== request ||
                logo._exportNotationFinished ||
                logo._exportSteps.length > 0
            ) {
                return;
            }

            // Start blocks waiting behind a status block have not run yet. Check
            // again after they launch, or after none does (e.g. a start block
            // deleted during the delay), so the run can still finish. A run
            // stopped by an error never launches them, so it finishes now.
            if (logo._startBlocksPending) {
                if (!logo.stopTurtle) {
                    logo._timerManager.setTimeout(__checkCompletionState, 100);
                    return;
                }
                logo._startBlocksPending = false;
            }

            if (
                !logo.turtles.running() &&
                queueStart === 0 &&
                tur.singer.justCounting.length === 0
            ) {
                // Performance instrumentation: end tracking and log stats.
                // Looked up again because this runs on a timeout, well
                // after the lookup at the top of runFromBlockNow.
                const runTracker = getPerformanceTracker();
                if (runTracker) {
                    runTracker.endRun();
                    runTracker.logStats();
                }

                if (logo.runningLilypond) {
                    logo._exportNotationFinished = true;
                    try {
                        if (logo.collectingStats) {
                            logo.projectStats = logo.deps.utils.getStatsFromNotation(logo.activity);
                            logo.deps.statsWindow.displayInfo(logo.projectStats);
                        } else {
                            logo.deps.save.afterSaveLilypond();
                        }
                    } catch (e) {
                        console.error("Error generating Lilypond output: ", e);
                        logo.deps.errorHandler(
                            `${_("Error generating Lilypond output.")} ${e.message}`
                        );
                    } finally {
                        logo.collectingStats = false;
                        logo.runningLilypond = false;
                        document.body.style.cursor = "default";
                    }
                } else if (logo.runningAbc) {
                    logo._exportNotationFinished = true;
                    try {
                        logo.deps.save.afterSaveAbc();
                    } catch (e) {
                        console.error("Error generating ABC output: ", e);
                        logo.deps.errorHandler(`${_("Error generating ABC output.")} ${e.message}`);
                    } finally {
                        logo.runningAbc = false;
                        document.body.style.cursor = "default";
                    }
                } else if (logo.runningMxml) {
                    logo._exportNotationFinished = true;
                    try {
                        logo.deps.save.afterSaveMxml();
                    } catch (e) {
                        console.error("Error generating MusicXML output: ", e);
                        logo.deps.errorHandler(
                            `${_("Error generating MusicXML output.")} ${e.message}`
                        );
                    } finally {
                        logo.runningMxml = false;
                        document.body.style.cursor = "default";
                    }
                } else if (logo.runningMIDI) {
                    logo._exportNotationFinished = true;
                    logo.deps.save.afterSaveMIDI();
                    logo.runningMIDI = false;
                } else if (tur.singer.suppressOutput) {
                    if (!logo.recording) {
                        logo.deps.errorHandler(_("Playback is ready."));
                    }
                } else {
                    // Record notation data into buffer for later save (Issue #2330)
                    // This allows saving Lilypond/ABC from interactive sessions
                    const hasStagedNotation =
                        logo.notation &&
                        logo.notation.notationStaging &&
                        Object.values(logo.notation.notationStaging).some(
                            staging => Array.isArray(staging) && staging.length > 0
                        );
                    if (
                        hasStagedNotation &&
                        logo.notationOutput &&
                        logo.notationOutput.length > 0
                    ) {
                        logo.recordingBuffer.hasData = true;
                        logo.recordingBuffer.notationOutput = logo.notationOutput;
                        logo.recordingBuffer.notationNotes = JSON.parse(
                            JSON.stringify(logo.notationNotes)
                        );
                        // Copy notation staging data
                        logo.recordingBuffer.notationStaging = {};
                        logo.recordingBuffer.notationDrumStaging = {};
                        for (let t = 0; t < logo.turtles.getTurtleCount(); t++) {
                            if (logo.notation.notationStaging[t]) {
                                logo.recordingBuffer.notationStaging[t] = [
                                    ...logo.notation.notationStaging[t]
                                ];
                            }
                            if (logo.notation.notationDrumStaging[t]) {
                                logo.recordingBuffer.notationDrumStaging[t] = [
                                    ...logo.notation.notationDrumStaging[t]
                                ];
                            }
                        }
                    }
                }

                // Wait a beat for the last note, then clean up.
                // Cancel any pending timer from a previous turtle.
                if (logo._lastNoteTimeout !== null) {
                    logo._timerManager.clearTimeout(logo._lastNoteTimeout);
                }
                logo._lastNoteTimeout = logo._timerManager.setTimeout(() => {
                    logo._lastNoteTimeout = null;
                    if (logo.turtles && logo.turtles.running && logo.turtles.running()) {
                        return;
                    }
                    if (logo.turtles && logo.turtles.turtleList) {
                        for (const t of logo.turtles.turtleList) {
                            if (logo.turtles && logo.turtles.running && logo.turtles.running()) {
                                return;
                            }
                            if (t && !t.running) {
                                if (t.singer) {
                                    t.singer.runningFromEvent = false;
                                }
                                logo.dispatchUnissuedSignals(t);
                            }
                        }
                    }
                    if (logo.turtles && logo.turtles.running && logo.turtles.running()) {
                        return;
                    }
                    if (tur && tur.singer && tur.singer.suppressOutput && logo.recording) {
                        tur.singer.suppressOutput = false;
                    }
                    if (
                        logo.recording &&
                        logo.synth.recorder &&
                        logo.synth.recorder.state === "recording"
                    ) {
                        logo.synth.recorder.stop();
                        logo.recording = false;
                        document.body.style.cursor = "default";
                    }
                    logo._cleanupAfterCompletion();
                }, 1000);
            }
        };

        logo._timerManager.setTimeout(__checkCompletionState, 100);
    }

    /**
     * Dispatches turtle signals to update turtle graphics.
     *
     * @async
     * @param turtle
     * @param {number} beatValue
     * @param blk
     * @param {number} delay
     * @returns {void}
     */
    async dispatchTurtleSignals(turtle, beatValue, blk, delay) {
        return this._graphicsScheduler.schedule(turtle, beatValue, blk, delay);
    }

    /**
     * Executes plugin-provided block code in a sandboxed manner.
     *
     * Plugins may supply either a pre-compiled function or a legacy string of
     * JavaScript.  Functions are called directly inside a try/catch.  Strings
     * are matched against an allowlist of known-safe math patterns (see
     * `mathPatterns` below) and executed natively; all other string code is
     * blocked to prevent arbitrary eval injection (security fix for #5449).
     *
     * @param {Function|string} code - Plugin code: a callable or a legacy JS
     *     string from a plugin definition file (e.g. maths.json).
     * @param {Logo} logo - The running Logo instance.
     * @param {number} turtle - Index of the active turtle.
     * @param {number} blk - Index of the block being evaluated.
     * @param {*} value - Context value forwarded to the plugin (e.g. the
     *     current block value for setter blocks).
     * @param {...*} args - Additional arguments forwarded verbatim to function
     *     plugins.
     * @returns {*} The plugin's return value, or `undefined` for void or
     *     blocked calls.
     */
    safePluginExecute(code, logo, turtle, blk, value, receivedArg, ...args) {
        if (typeof code === "function") {
            try {
                return code(logo, turtle, blk, value, receivedArg, ...args);
            } catch (e) {
                console.error("Plugin function execution failed: ", e);
                return;
            }
        }

        if (typeof code !== "string") {
            return;
        }

        // Whitelist for common, safe math patterns used by plugins (e.g. maths.json)
        // These are checked against the exact string format used in built-in plugins.
        const mathPatterns = [
            {
                // Unary Math operations (Math.sin, etc.)
                regex: /^const mathBlock = globalActivity\.logo\.blockList\[blk\];const conns = mathBlock\.connections;mathBlock\.value = Math\.(sin|cos|tan|asin|acos|atan|sqrt|log|exp|abs|ceil|floor|round)\(logo\.parseArg\(logo, turtle, conns\[1\]\)\);$/,
                exec: match => {
                    const op = match[1];
                    const mathBlock = logo.blockList[blk];
                    const conns = mathBlock.connections;
                    mathBlock.value = Math[op](
                        logo.parseArg(logo, turtle, conns[1], blk, receivedArg)
                    );
                    return mathBlock.value;
                }
            },
            {
                // Binary Math operations (Math.pow)
                regex: /^const mathBlock = globalActivity\.logo\.blockList\[blk\];const conns = mathBlock\.connections;var base = logo\.parseArg\(logo, turtle, conns\[1\]\);var exp {2}= logo\.parseArg\(logo, turtle, conns\[2\]\);mathBlock\.value = Math\.pow\(base, exp\);$/,
                exec: () => {
                    const mathBlock = logo.blockList[blk];
                    const conns = mathBlock.connections;
                    const base = logo.parseArg(logo, turtle, conns[1], blk, receivedArg);
                    const exp = logo.parseArg(logo, turtle, conns[2], blk, receivedArg);
                    mathBlock.value = Math.pow(base, exp);
                    return mathBlock.value;
                }
            },
            {
                // Unit conversion operations (degrees and radians in maths.json)
                regex: /^const mathBlock = globalActivity\.logo\.blockList\[blk\];const conns = mathBlock\.connections;mathBlock\.value = logo\.parseArg\(logo, turtle, conns\[1\]\) \* \((180\/Math\.PI|Math\.PI\/180)\);$/,
                exec: match => {
                    const mathBlock = logo.blockList[blk];
                    const conns = mathBlock.connections;
                    const factor = match[1] === "180/Math.PI" ? 180 / Math.PI : Math.PI / 180;
                    mathBlock.value =
                        logo.parseArg(logo, turtle, conns[1], blk, receivedArg) * factor;
                    return mathBlock.value;
                }
            },
            {
                // Math Constants (Math.PI, Math.E)
                regex: /^const mathBlock = globalActivity\.logo\.blockList\[blk\];const conns = mathBlock\.connections;mathBlock\.value = Math\.(PI|E);$/,
                exec: match => {
                    const constName = match[1];
                    const mathBlock = logo.blockList[blk];
                    mathBlock.value = Math[constName];
                    return mathBlock.value;
                }
            },
            {
                // Parameter plugin patterns (simple assignment)
                regex: /^logo\.blockList\[blk\]\.value = Math\.(PI|E);$/,
                exec: match => {
                    const constName = match[1];
                    logo.blockList[blk].value = Math[constName];
                    return logo.blockList[blk].value;
                }
            }
        ];

        for (const pattern of mathPatterns) {
            const match = code.match(pattern.regex);
            if (match) {
                return pattern.exec(match);
            }
        }

        // If not a function and not whitelisted, we block arbitrary string execution (eval).
        // This is the core of the security fix for #5449.
        console.warn(
            "Blocked arbitrary JavaScript execution in plugin:",
            code.substring(0, 100) + "..."
        );
    }
}

Logo._stepItemPool = [];

Logo._obtainStepItem = function _obtainStepItem(blk, isflow, receivedArg) {
    if (Logo._stepItemPool.length > 0) {
        const item = Logo._stepItemPool.pop();
        item.blk = blk;
        item.isflow = isflow;
        item.receivedArg = receivedArg;
        return item;
    }
    return { blk, isflow, receivedArg };
};

Logo._recycleStepItem = function _recycleStepItem(item) {
    if (item && typeof item === "object" && Logo._stepItemPool.length < 128) {
        item.receivedArg = null;
        Logo._stepItemPool.push(item);
    }
};

Logo._recordBlockTiming = function _recordBlockTiming(logo, blk, profilingStart) {
    if (profilingStart === null) return;
    try {
        const endTime =
            typeof performance !== "undefined" && typeof performance.now === "function"
                ? performance.now()
                : Date.now();
        const elapsed = endTime - profilingStart;
        const blockRef = logo.blockList && logo.blockList[blk];
        const blockName = blockRef && blockRef.name ? blockRef.name : "unknown";

        if (!logo.blockTimings[blockName]) {
            logo.blockTimings[blockName] = { calls: 0, total: 0, max: 0 };
        }

        const entry = logo.blockTimings[blockName];
        entry.calls += 1;
        entry.total += elapsed;
        if (elapsed > entry.max) {
            entry.max = elapsed;
        }
    } catch (e) {
        const tracker = getPerformanceTracker();
        if (tracker && typeof tracker.disable === "function") {
            tracker.disable();
        }
    }
};

// Export Logo
if (typeof define === "function" && define.amd) {
    define([], function () {
        return Logo;
    });
}

if (typeof module !== "undefined" && module.exports) {
    let exportsObj = { Logo, Queue };

    // In Node.js / Jest environment, we need to include constants
    if (typeof DEFAULTVOLUME === "undefined") {
        try {
            const constants = require("./logoconstants");
            Object.assign(exportsObj, constants);
        } catch (e) {
            // Ignore
        }
    } else {
        // If they are already global (e.g. via logoconstants.js loaded before)
        exportsObj = Object.assign(exportsObj, {
            DEFAULTVOLUME,
            PREVIEWVOLUME,
            DEFAULTDELAY,
            OSCVOLUMEADJUSTMENT,
            TONEBPM,
            TARGETBPM,
            TURTLESTEP,
            NOTEDIV,
            NOMICERRORMSG,
            NANERRORMSG,
            NOSTRINGERRORMSG,
            NOBOXERRORMSG,
            NOACTIONERRORMSG,
            NOINPUTERRORMSG,
            NOSQRTERRORMSG,
            ZERODIVIDEERRORMSG,
            EMPTYHEAPERRORMSG,
            POSNUMBER,
            NOTATIONNOTE,
            NOTATIONDURATION,
            NOTATIONDOTCOUNT,
            NOTATIONTUPLETVALUE,
            NOTATIONROUNDDOWN,
            NOTATIONINSIDECHORD,
            NOTATIONSTACCATO
        });
    }

    module.exports = exportsObj;
}

if (typeof window !== "undefined") {
    window.Logo = Logo;
    window.Queue = Queue;
}
