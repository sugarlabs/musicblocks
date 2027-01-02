// Copyright (c) 2015 Yash Khandelwal
// Copyright (c) 2015-21 Walter Bender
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

   PhraseMakerUtils, PhraseMakerGrid, PhraseMakerUI, PhraseMakerAudio, platformColor, docById, MATRIXSOLFEHEIGHT, toFraction, Singer,
   SOLFEGECONVERSIONTABLE, slicePath, wheelnav, delayExecution,
   DEFAULTVOICE, getDrumName, MATRIXSOLFEWIDTH, getDrumIcon,
   noteIsSolfege, isCustomTemperament, i18nSolfege, getNote, DEFAULTDRUM, last,
   DRUMS, SHARP, FLAT, PREVIEWVOLUME, DEFAULTVOLUME, noteToFrequency,
   LCD, calcNoteValueToDisplay, NOTESYMBOLS,
   EIGHTHNOTEWIDTH, docBySelector, getTemperament, normalizeNoteAccidentals, parseNoteString, announceToScreenReader, pubsub
*/

/*
Globals location
- lib/wheelnav
    slicePath, wheelnav

- js/utils/musicutils.js
    EIGHTHNOTEWIDTH, NOTESYMBOLS, calcNoteValueToDisplay, getDrumIndex, noteToFrequency,
    FLAT, SHARP, DRUMS, MATRIXSOLFEHEIGHT, toFraction, SOLFEGECONVERSIONTABLE, DEFAULTVOICE,
    getDrumName, MATRIXSOLFEWIDTH, getDrumIcon, noteIsSolfege, isCustomTemperament, i18nSolfege,
    getNote, DEFAULTDRUM, getTemperament

- js/utils/utils.js
    _, delayExecution, last, LCD, docById, docBySelector

- js/turtle-singer.js
    Singer

- js/utils/platformstyle.js
    platformColorcl

- js/widgets/PhraseMakerUI.js
    PhraseMakerUI

- js/widgets/PhraseMakerAudio.js
    PhraseMakerAudio

- js/logo.js
    PREVIEWVOLUME, DEFAULTVOLUME
*/

/* exported PhraseMaker */
// The last selected index for piemenu
let lastIndex = 5;

/**
 * Represents a PhraseMaker widget for creating and managing musical phrases.
 */
class PhraseMaker {
    // The phrasemaker widget
    static BUTTONDIVWIDTH = 535; // 8 buttons 535 = (55 + 4) * 9
    static OUTERWINDOWWIDTH = 758;
    static INNERWINDOWWIDTH = 630;
    static BUTTONSIZE = 53;
    static ICONSIZE = 24;
    // stylePhraseMaker();

    /** AMD module dependencies for lazy loading. */
    static dependencies = [
        "widgets/PhraseMakerUtils",
        "widgets/PhraseMakerGrid",
        "widgets/PhraseMakerUI",
        "widgets/PhraseMakerAudio",
        "widgets/phrasemaker"
    ];

    /**
     * Constructs a new instance of the PhraseMaker.
     * @param {object} deps - Explicit dependencies for the widget
     */
    constructor(deps) {
        // This widget is fully isolated and does not rely on implicit globals.
        // All external dependencies are injected via the constructor.
        this._deps = deps || {};

        // Bind commonly-used dependencies locally for readability
        // This reduces verbosity while maintaining explicit dependency injection
        this.platformColor = this._deps.platformColor;
        this.docById = this._deps.docById;
        this._ = this._deps._;
        this.wheelnav = this._deps.wheelnav;
        this.slicePath = this._deps.slicePath;

        /**
         * Tracks if stop or close has been clicked.
         * @type {boolean}
         * @private
         */
        this._stopOrCloseClicked = false;

        /**
         * Tracks if the PhraseMaker window has been closed (unlike _stopOrCloseClicked,
         * this is never set by stopping playback).
         * @type {boolean}
         * @private
         */
        this._isClosed = false;

        /**
         * Monotonic counter bumped on close and reopen so prior-session edits stay canceled
         * after the cached widget instance is reused.
         * @type {number}
         * @private
         */
        this._sessionId = 0;

        /**
         * Number of in-flight rhythm edits and the baseline snapshot captured before the first one.
         * @type {number}
         * @private
         */
        this._activeRhythmEdits = 0;
        this._rhythmEditBaseline = null;

        /**
         * The name of the instrument associated with the PhraseMaker.
         * @type {string}
         * @private
         */
        this._instrumentName = this._deps.DEFAULTVOICE || DEFAULTVOICE;

        /**
         * Flag indicating the initial state of the PhraseMaker.
         * @type {boolean}
         */
        this.isInitial = true;

        /**
         * Parameters for effects applied to the PhraseMaker.
         * @type {object}
         */
        this.paramsEffects = {
            doVibrato: false,
            doDistortion: false,
            doTremolo: false,
            doPhaser: false,
            doChorus: false,
            vibratoIntensity: 0,
            vibratoFrequency: 0,
            distortionAmount: 0,
            tremoloFrequency: 0,
            tremoloDepth: 0,
            rate: 0,
            octaves: 0,
            baseFrequency: 0,
            chorusRate: 0,
            delayTime: 0,
            chorusDepth: 0
        };

        // rowLabels can contain either a pitch, a drum, or a graphics commands
        /**
         * Labels associated with rows in the PhraseMaker grid.
         * @type {Array<string>}
         */
        this.rowLabels = [];
        // rowArgs can contain an octave or the arg(s) to a graphics command
        /**
         * Arguments associated with rows in the PhraseMaker grid.
         * @type {Array<any>}
         */
        this.rowArgs = [];

        // We need to treat note blocks differently since they have both
        // pitch and rhythm.
        /**
         * Indicates if note blocks are present (both pitch and rhythm).
         * @type {boolean}
         * @private
         */
        this._noteBlocks = false;

        /**
         * Tracks whether the PhraseMaker grid is sorted.
         * @type {boolean}
         */
        this.sorted = false;

        /**
         * Array of notes to be played.
         * @type {Array<any>}
         * @private
         */
        this._notesToPlay = [];

        /**
         * Array indicating output as tuplets (1/12 or 1/(3x4)).
         * @type {Array<any>}
         * @private
         */
        this._outputAsTuplet = []; // do we output 1/12 or 1/(3x4)?

        /**
         * Indicates if the PhraseMaker grid contains tuplets.
         * @type {boolean}
         * @private
         */
        this._matrixHasTuplets = false;

        /**
         * Counter for the number of notes in the PhraseMaker.
         * @type {number}
         * @private
         */
        this._notesCounter = 0;

        /**
         * Stored notes within the PhraseMaker.
         * @type {Array<any>}
         * @private
         */
        this._noteStored = [];

        // The pitch-block number associated with a row; a rhythm block is
        // associated with a column. We need to keep track of which
        // intersections in the grid are populated.  The blockMap is a
        // list of selected nodes in the matrix that map pitch blocks to
        // rhythm blocks (note that rhythm blocks can span multiple
        // columns).

        // These arrays get created each time the matrix is built.
        /**
         * Pitch-block numbers associated with rows.
         * @type {Array<number>}
         * @private
         */
        this._rowBlocks = []; // pitch-block number

        /**
         * Rhythm-block numbers associated with columns.
         * @type {Array<Array<number>>}
         * @private
         */
        this._colBlocks = []; // [rhythm-block number, note number]

        // This array keeps track of the position of the rows after sorting.
        /**
         * Map of row positions after sorting.
         * @type {Array<number>}
         * @private
         */
        this._rowMap = [];

        // And offsets due to deleting duplicates.
        /**
         * Offsets due to deleting duplicates.
         * @type {Array<number>}
         * @private
         */
        this._rowOffset = [];

        // Track a number of DOM elements locally
        this._rows = [];
        this._headcols = [];
        this._labelcols = [];
        this._tupletNoteLabel = null;
        this._tupletValueLabel = null;
        this._tupletNoteValueLabel = null;

        this._tupletNoteValueRow = null;
        this._tupletValueRow = null;
        this._noteValueRow = null;

        // This array is preserved between sessions.
        // We populate the blockMap whenever a note is selected and
        // restore any notes that might be present.
        /**
         * Preserved block map between sessions.
         * @type {object}
         * @private
         */
        this._blockMap = {};

        this.blockNo = null;
        this._blockMapHelper = [];
        this.columnBlocksMap = [];

        /**
         * Stores lyrics for each column.
         * @type {Array<string>}
         * @private
         */
        this._lyrics = [];

        /**
         * Marks the presence of print block
         * @type {boolean}
         */
        this.lyricsON = false;

        /**
         * Array of lyrics input elements for cleanup.
         * @type {HTMLInputElement[]}
         * @private
         */
        this._lyricsInputs = [];

        /**
         * Timer manager for tracking and cancelling widget timeouts.
         * @type {ManagedTimer|null}
         * @private
         */
        this._timerManager = null;

        /**
         * Pending debounced/delayed sort timeout ID.
         * @type {number|null}
         * @private
         */
        this._sortTimeout = null;

        /**
         * Pending instrument/pitch preview timeout ID.
         * @type {number|null}
         * @private
         */
        this._previewTimeout = null;

        /**
         * Cleanup callbacks for loaded blocks awaiting delayed attachment.
         * @type {Set<Function>}
         * @private
         */
        this._pendingBlockCleanups = new Set();
    }

    /**
     * Retrieves or initializes the ManagedTimer instance for PhraseMaker.
     * Shares `this._timerManager` with PhraseMakerAudio.
     * @returns {Object|null} The timer manager instance.
     * @private
     */
    _getTimerManager() {
        if (!this._timerManager) {
            if (typeof ManagedTimer !== "undefined") {
                this._timerManager = new ManagedTimer();
            } else if (typeof require !== "undefined") {
                try {
                    const ManagedTimerCtor = require("../utils/ManagedTimer");
                    this._timerManager = new ManagedTimerCtor();
                } catch (e) {
                    this._timerManager = null;
                }
            }
        }
        return this._timerManager || null;
    }

    /**
     * Schedules a timeout tracked by ManagedTimer when available.
     * @param {Function} callback - Function to invoke when the timer fires.
     * @param {number} delay - Delay in milliseconds.
     * @returns {number} Timer identifier.
     * @private
     */
    _setManagedTimeout(callback, delay) {
        const timerManager = this._getTimerManager();
        if (timerManager && typeof timerManager.setTimeout === "function") {
            return timerManager.setTimeout(callback, delay);
        }
        return setTimeout(callback, delay);
    }

    /**
     * Cancels a single tracked timeout ID if present.
     * @param {number|null|undefined} id - Timer identifier to cancel.
     * @private
     */
    _clearManagedTimeout(id) {
        if (id === null || id === undefined) {
            return;
        }
        const timerManager = this._getTimerManager();
        if (timerManager && typeof timerManager.clearTimeout === "function") {
            timerManager.clearTimeout(id);
        } else {
            clearTimeout(id);
        }
    }

    /**
     * Returns the global pubsub bus when available.
     * @returns {Object|null} The pubsub instance.
     * @private
     */
    _getPubsub() {
        if (typeof pubsub !== "undefined" && pubsub && typeof pubsub.on === "function") {
            return pubsub;
        }
        return null;
    }

    /**
     * Discards a loaded block stack without polluting workspace undo history.
     * @param {number|Object|null|undefined} blockOrIndex - Root block object or its blockList index.
     * @private
     */
    _discardDetachedBlock(blockOrIndex) {
        const blocks = this.activity && this.activity.blocks;
        const block =
            typeof blockOrIndex === "number"
                ? blocks && Array.isArray(blocks.blockList)
                    ? blocks.blockList[blockOrIndex]
                    : null
                : blockOrIndex;
        if (
            !block ||
            typeof blocks.sendStackToTrash !== "function" ||
            (Array.isArray(block.connections) && block.connections[0] !== null)
        ) {
            return;
        }
        blocks.sendStackToTrash(block, false);
        if (typeof this.activity.refreshCanvas === "function") {
            this.activity.refreshCanvas();
        }
    }

    /**
     * Records the baseline rhythm state for the outermost in-flight edit.
     * @private
     */
    _beginRhythmEdit() {
        if (this._activeRhythmEdits === 0) {
            this._rhythmEditBaseline = {
                tupletRhythms: this.activity.logo.tupletRhythms,
                blockMapHelper: this._blockMapHelper
            };
        }
        this._activeRhythmEdits += 1;
    }

    /**
     * Completes or rolls back an in-flight rhythm edit using the shared baseline snapshot.
     * @param {boolean} canceled - Whether the edit was canceled before finishing.
     * @private
     */
    _finishRhythmEdit(canceled) {
        this._activeRhythmEdits = Math.max(0, this._activeRhythmEdits - 1);
        if (canceled && this._rhythmEditBaseline) {
            this.activity.logo.tupletRhythms = this._rhythmEditBaseline.tupletRhythms;
            this._blockMapHelper = this._rhythmEditBaseline.blockMapHelper;
            this._rhythmEditBaseline = null;
            return;
        }
        if (!canceled) {
            this._rhythmEditBaseline =
                this._activeRhythmEdits > 0
                    ? {
                          tupletRhythms: this.activity.logo.tupletRhythms,
                          blockMapHelper: this._blockMapHelper
                      }
                    : null;
        }
    }

    /**
     * Tracks a loadNewBlocks() request so cancellation and attachment both use that request's
     * own root block (never an unrelated load occupying a pre-load blockList index).
     * @param {number|undefined} loadToken - Token returned by loadNewBlocks().
     * @param {number} preLoadLength - blockList length before loadNewBlocks() was called.
     * @returns {{ cancel: Function, settle: Function, getRootIndex: Function }} Lifecycle handles.
     * @private
     */
    _trackLoadedBlock(loadToken, preLoadLength) {
        const bus = this._getPubsub();
        const tracksByToken =
            typeof loadToken === "number" &&
            bus &&
            typeof bus.on === "function" &&
            typeof bus.off === "function";

        let ownedRoot = null;
        let ownedRootIndex = null;
        let loadCompleted = false;
        let canceled = false;
        let watching = false;

        const stopWatching = () => {
            if (!watching || !bus) {
                return;
            }
            watching = false;
            bus.off("finishedLoading", onFinished);
            bus.off("loadFailed", onFailed);
        };

        const captureOwnedRoot = firstBlock => {
            const blocks = this.activity && this.activity.blocks;
            if (typeof firstBlock === "number") {
                return blocks && Array.isArray(blocks.blockList)
                    ? blocks.blockList[firstBlock] || null
                    : null;
            }
            return firstBlock || null;
        };

        const onFinished = payload => {
            if (!payload || payload.token !== loadToken) {
                return;
            }
            loadCompleted = true;
            ownedRootIndex = typeof payload.firstBlock === "number" ? payload.firstBlock : null;
            ownedRoot = captureOwnedRoot(payload.firstBlock);
            stopWatching();
            if (canceled && ownedRoot) {
                this._discardDetachedBlock(ownedRoot);
                ownedRoot = null;
                ownedRootIndex = null;
            }
        };

        const onFailed = payload => {
            if (!payload || payload.token !== loadToken) {
                return;
            }
            loadCompleted = true;
            ownedRoot = null;
            ownedRootIndex = null;
            stopWatching();
        };

        if (tracksByToken) {
            watching = true;
            bus.on("finishedLoading", onFinished);
            bus.on("loadFailed", onFailed);
        } else {
            const blocks = this.activity && this.activity.blocks;
            if (
                blocks &&
                Array.isArray(blocks.blockList) &&
                blocks.blockList.length > preLoadLength
            ) {
                loadCompleted = true;
                ownedRootIndex = preLoadLength;
                ownedRoot = blocks.blockList[preLoadLength];
            }
        }

        return {
            cancel: () => {
                if (canceled) {
                    return;
                }
                canceled = true;
                if (loadCompleted) {
                    stopWatching();
                    if (ownedRoot) {
                        this._discardDetachedBlock(ownedRoot);
                        ownedRoot = null;
                        ownedRootIndex = null;
                    }
                }
            },
            settle: () => {
                stopWatching();
                ownedRoot = null;
            },
            getRootIndex: () => ownedRootIndex
        };
    }

    /**
     * Cancels all pending widget timeouts so none fire after close.
     * @private
     */
    _clearManagedTimers() {
        const timerManager = this._getTimerManager();
        if (timerManager && typeof timerManager.clearAll === "function") {
            timerManager.clearAll();
        } else {
            this._clearManagedTimeout(this._sortTimeout);
            this._clearManagedTimeout(this._previewTimeout);
        }
        this._sortTimeout = null;
        this._previewTimeout = null;

        if (this._pendingBlockCleanups && this._pendingBlockCleanups.size > 0) {
            const cleanups = Array.from(this._pendingBlockCleanups);
            this._pendingBlockCleanups.clear();
            for (const cleanup of cleanups) {
                cleanup();
            }
        }
    }

    /**
     * Styles the appearance of the PhraseMaker widget to fit within the screen dimensions.
     * Adjusts the dimensions and overflow settings of window frames and widget bodies.
     */
    stylePhraseMaker() {
        PhraseMakerUI.stylePhraseMaker(this);
    }

    /**
     * Clears block references within the PhraseMaker.
     * Resets arrays used to track row and column blocks.
     */
    clearBlocks() {
        PhraseMakerGrid.clearBlocks(this);
    }

    /**
     * Adds a row block to the PhraseMaker matrix.
     * This method is called when encountering a pitch, drum, or some graphics blocks during matrix creation.
     * @param {number} rowBlock - The pitch or drum block identifier to add to the matrix row.
     */
    addRowBlock(rowBlock) {
        PhraseMakerGrid.addRowBlock(this, rowBlock);
    }

    /**
     * Refreshes a single matrix row after its pitch block's value changed
     * outside the widget (e.g., via the block's own pie menu on the canvas),
     * so an already-open matrix reflects the new pitch immediately.
     * No-ops if the matrix is closed or the block is not a tracked row,
     * matching the note resolution already used by the matrix's own
     * pitch pie menu in _createColumnPieSubmenu.
     *
     * Takes the already-resolved note/accidental/octave rather than a
     * block id, because the caller (piemenuPitches' exit handler) has
     * those values on hand at the exact moment of commit; re-deriving
     * them here would mean re-parsing an already-merged block.value
     * string back into note+accidental, and would tie this method to
     * one specific block layout ("pitch" wrapper + connections[1] leaf)
     * instead of just "here is the row's new value."
     * @param {number} pitchBlockIndex - Index of the pitch-wrapper block tracked in _rowBlocks.
     * @param {string} noteValue - The newly selected note/solfege value, without accidental.
     * @param {string} accidental - The newly selected accidental ("♮" or "" for natural).
     * @param {number} octave - The newly selected octave.
     * @returns {void}
     */
    refreshRowForBlock(pitchBlockIndex, noteValue, accidental, octave) {
        if (!window.widgetWindows || !window.widgetWindows.isOpen(this.blockNo)) return;

        const index = this._rowBlocks.indexOf(pitchBlockIndex);
        if (index === -1) return;

        let noteName = noteValue;
        let noteOctave = octave;
        if (accidental !== "♮" && accidental !== "") {
            const noteObj = this._deps.getNote(
                noteValue + accidental,
                octave,
                0,
                this.activity.turtles.ithTurtle(0).singer.keySignature,
                false,
                null,
                this.activity.errorMsg,
                this.activity.logo.synth.inTemperament
            );
            noteName = noteObj[0];
            noteOctave = noteObj[1];
        }

        this.rowLabels[index] = noteName;
        this.rowArgs[index] = noteOctave;
        this._repaintRowCells(index, "pitchblocks");
    }

    /**
     * Repaints a single matrix row's header and label cells from the
     * current rowLabels[index]/rowArgs[index], and refreshes the cached
     * note text used for export/playback. This is the same row-scoped
     * redraw already used by the matrix's own pitch/drum pie menu
     * (see __selectionChanged in _createColumnPieSubmenu), factored out
     * so it can also be reused by refreshRowForBlock without rebuilding
     * the whole matrix.
     * @private
     * @param {number} index - Row index into rowLabels/rowArgs.
     * @param {string} condition - "pitchblocks" or "drumblocks".
     * @returns {void}
     */
    _repaintRowCells(index, condition) {
        let noteObj = [this.rowLabels[index], this.rowArgs[index]];

        let cell = this._headcols[index];
        if (cell) {
            const drumName = this._deps.getDrumName(this.rowLabels[index]);
            const BELLSETIDX = {
                C: 1,
                D: 2,
                E: 3,
                F: 4,
                G: 5,
                A: 6,
                B: 7,
                do: 1,
                re: 2,
                mi: 3,
                fa: 4,
                sol: 5,
                la: 6,
                ti: 7
            };
            const noteName = this.rowLabels[index];
            const w = window.innerWidth;
            const iconSize = PhraseMaker.ICONSIZE * (w / 1200);
            if (drumName !== null) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = this._deps.getDrumIcon(drumName);
                img.title = this._(drumName);
                img.alt = this._(drumName);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else if (noteName in BELLSETIDX && this.rowArgs[index] === 4) {
                cell.textContent = "";
                const img = document.createElement("img");
                img.src = `images/8_bellset_key_${BELLSETIDX[noteName]}.svg`;
                img.title = this._("bell") + " " + noteName;
                img.alt = this._("bell") + " " + noteName;
                img.setAttribute("width", cell.style.width);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
            } else if (noteName === "C" && this.rowArgs[index] === 5) {
                cell.textContent = "";
                const img = document.createElement("img");
                img.src = "images/8_bellset_key_8.svg";
                img.title = this._("bell") + " C";
                img.alt = this._("bell") + " C";
                img.setAttribute("width", cell.style.width);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
            }
        }

        cell = this._labelcols[index];
        if (cell) {
            const drumName = this._deps.getDrumName(this.rowLabels[index]);
            if (drumName !== null) {
                cell.textContent = this._(drumName);
                cell.style.fontSize = Math.floor(this._cellScale * 14) + "px";
            } else if (
                this._deps.noteIsSolfege(this.rowLabels[index]) &&
                !this._deps.isCustomTemperament(this.activity.logo.synth.inTemperament)
            ) {
                cell.textContent = "";
                cell.appendChild(
                    document.createTextNode(this._deps.i18nSolfege(this.rowLabels[index]))
                );
                const subTitle1 = document.createElement("sub");
                subTitle1.textContent = this.rowArgs[index].toString();
                cell.appendChild(subTitle1);
                noteObj = this._deps.getNote(
                    this.rowLabels[index],
                    this.rowArgs[index],
                    0,
                    this.activity.turtles.ithTurtle(0).singer.keySignature,
                    false,
                    null,
                    this.activity.errorMsg,
                    this.activity.logo.synth.inTemperament
                );
            } else {
                if (this._deps.isCustomTemperament(this.activity.logo.synth.inTemperament)) {
                    noteObj = this._deps.getNote(
                        this.rowLabels[index],
                        this.rowArgs[index],
                        0,
                        this.activity.turtles.ithTurtle(0).singer.keySignature,
                        false,
                        null,
                        this.activity.errorMsg,
                        this.activity.logo.synth.inTemperament
                    );
                    cell.textContent = "";
                    cell.appendChild(document.createTextNode(this.rowLabels[index]));
                    const subTitle2 = document.createElement("sub");
                    subTitle2.textContent = this.rowArgs[index].toString();
                    cell.appendChild(subTitle2);
                } else {
                    cell.textContent = "";
                    cell.appendChild(document.createTextNode(this.rowLabels[index]));
                    const subTitle3 = document.createElement("sub");
                    subTitle3.textContent = this.rowArgs[index].toString();
                    cell.appendChild(subTitle3);
                    noteObj = [this.rowLabels[index], this.rowArgs[index]];
                }
            }
        }

        let noteStored = null;
        const drumName2 = this._deps.getDrumName(this.rowLabels[index]);
        if (condition === "pitchblocks") {
            if (noteObj) noteStored = noteObj[0] + noteObj[1];
        } else if (condition === "drumblocks") {
            noteStored = drumName2;
        }

        this._noteStored[index] = noteStored;
    }

    /**
     * Adds a column block to the PhraseMaker matrix.
     * This method is called when encountering rhythm blocks during matrix creation.
     * @param {number} rhythmBlock - The rhythm block identifier to add to the matrix column.
     * @param {number} n - The index of the rhythm block within the matrix column.
     */
    addColBlock(rhythmBlock, n) {
        PhraseMakerGrid.addColBlock(this, rhythmBlock, n);
    }

    /**
     * Loads drum synths used by existing PhraseMaker rows before cell preview playback.
     * @private
     * @param {number} [turtleIndex=0] - Index of the turtle that triggered this widget.
     */
    _loadDrumSynthsForRows(turtleIndex = 0) {
        if (!this.activity?.logo?.synth) {
            return;
        }

        const tur = this.activity.turtles?.ithTurtle?.(turtleIndex);
        const instrumentNames = tur?.singer?.instrumentNames;
        const loadedDrums = new Set();

        for (let i = 0; i < this.rowLabels.length; i++) {
            const drumName = this._deps.getDrumName(this.rowLabels[i]);
            if (drumName === null || loadedDrums.has(drumName)) {
                continue;
            }

            loadedDrums.add(drumName);

            if (Array.isArray(instrumentNames) && !instrumentNames.includes(drumName)) {
                instrumentNames.push(drumName);
                this.activity.logo.synth.loadSynth(0, drumName);
            } else if (!Array.isArray(instrumentNames)) {
                this.activity.logo.synth.loadSynth(0, drumName);
            }

            this._deps.Singer?.setSynthVolume?.(this.activity.logo, 0, drumName, DEFAULTVOLUME);
        }
    }

    /**
     * Adds a node to the PhraseMaker matrix.
     * This method is used to preserve and restore the state of a cell in the matrix.
     * @param {number} rowBlock - The pitch or drum block associated with the node.
     * @param {number} rhythmBlock - The rhythm block associated with the node.
     * @param {number} n - The index of the rhythm block within its column.
     * @param {number} blk - The block identifier representing the matrix cell.
     */
    addNode(rowBlock, rhythmBlock, n, blk) {
        PhraseMakerGrid.addNode(this, rowBlock, rhythmBlock, n, blk);
    }

    /**
     * Removes a node from the PhraseMaker matrix.
     * This method is called when the matrix is changed and a node needs to be removed.
     * @param {number} rowBlock - The pitch or drum block associated with the node to remove.
     * @param {number} rhythmBlock - The rhythm block associated with the node to remove.
     * @param {number} n - The index of the rhythm block within its column.
     */
    removeNode(rowBlock, rhythmBlock, n) {
        PhraseMakerGrid.removeNode(this, rowBlock, rhythmBlock, n);
    }

    /**
     * Provides access to the save lock mechanism.
     * This method debounces the save button action.
     * @private
     * @returns {*} The save lock object.
     */
    _get_save_lock() {
        // Debounce the save button.
        return this._save_lock;
    }

    /**
     * Initializes the PhraseMaker matrix widget.
     * This method sets up the PhraseMaker matrix in the DOM (Document Object Model) and initializes its functionality.
     * @param {Activity} activity - The activity instance associated with the PhraseMaker widget.
     * @param {number} [turtleIndex] - Index of the turtle that triggered this widget. Left out
     * when the widget rebuilds itself (sort, add row, ...), which keeps the turtle it has; turtle
     * 0 if it has none.
     */
    init(activity, turtleIndex) {
        // Initializes the matrix. First removes the previous matrix
        // and then make another one in DOM (document object model)
        let tempTable;
        this.activity = activity;
        if (this._isClosed) {
            this._isClosed = false;
            this._sessionId += 1;
        }

        this._currentMusicalTime = 0; // Tracks duration used in the current bar

        // Read the meter from the turtle that triggered this widget so that
        // bar-line separators reflect the correct time signature.
        // Graphics rows draw with this turtle when played. Not turtle 0: after a project is
        // loaded, turtle 0 is a hidden turtle of the old project.
        const turtle =
            turtleIndex === undefined && this._turtle
                ? this._turtle
                : activity.turtles.ithTurtle(turtleIndex === undefined ? 0 : turtleIndex);
        this._turtle = turtle;
        const beatsPerMeasure = turtle.singer.beatsPerMeasure || 4;
        const noteValuePerBeat = turtle.singer.noteValuePerBeat || 4;

        // Calculate the duration of ONE measure.
        // For 3/4: 3 beats × (1/4) = 0.75
        this._measureLimit = beatsPerMeasure / noteValuePerBeat;

        this._noteStored = [];
        this._noteBlocks = false;
        this._rests = 0;

        this.playingNow = false;

        const w = window.innerWidth;
        this._cellScale = Math.max(1, w / 1200);
        const iconSize = PhraseMaker.ICONSIZE * this._cellScale;

        const widgetWindow = window.widgetWindows.windowFor(this, "phrase maker");
        if (this.isInitial) {
            announceToScreenReader(_("Phrase Maker opened"));
        }
        this.widgetWindow = widgetWindow;
        widgetWindow.clear();
        widgetWindow.show();

        this._notesToPlay = [];
        this._outputAsTuplet = [];
        this._matrixHasTuplets = false;
        this._loadDrumSynthsForRows(turtleIndex);

        // Add the buttons to the top row.

        widgetWindow.onclose = () => {
            this.handleClose();
        };

        this._playButton = widgetWindow.addButton(
            "play-button.svg",
            PhraseMaker.ICONSIZE,
            this._("Play")
        );

        this._playButton.onclick = () => {
            this.activity.logo.turtleDelay = 0;

            this.activity.logo.resetSynth(0);
            if (this.playingNow) {
                this._playButton.textContent = "\u00A0\u00A0";
                const playImg = document.createElement("img");
                playImg.src = "header-icons/play-button.svg";
                playImg.title = this._("Play");
                playImg.alt = this._("Play");
                playImg.setAttribute("height", PhraseMaker.ICONSIZE);
                playImg.setAttribute("width", PhraseMaker.ICONSIZE);
                playImg.setAttribute("vertical-align", "middle");
                this._playButton.appendChild(playImg);
                this._playButton.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else {
                this._playButton.textContent = "\u00A0\u00A0";
                const stopImg = document.createElement("img");
                stopImg.src = "header-icons/stop-button.svg";
                stopImg.title = this._("Stop");
                stopImg.alt = this._("Stop");
                stopImg.setAttribute("height", PhraseMaker.ICONSIZE);
                stopImg.setAttribute("width", PhraseMaker.ICONSIZE);
                stopImg.setAttribute("vertical-align", "middle");
                this._playButton.appendChild(stopImg);
                this._playButton.appendChild(document.createTextNode("\u00A0\u00A0"));
            }
            this.playAll();
        };

        this._save_lock = false;
        widgetWindow.addButton("export-chunk.svg", PhraseMaker.ICONSIZE, this._("Save")).onclick =
            async () => {
                // Debounce the save button
                if (!this._get_save_lock()) {
                    this._save_lock = true;
                    this._save();
                    await this._deps.delayExecution(1000);
                    this._save_lock = false;
                    if (window.innerWidth <= 600)
                        // Mobile
                        this.widgetWindow.close();
                }
            };

        widgetWindow.addButton("erase-button.svg", PhraseMaker.ICONSIZE, this._("Clear")).onclick =
            this._clear.bind(this);

        if (!this.activity.beginnerMode) {
            widgetWindow.addButton(
                "export-button.svg",
                PhraseMaker.ICONSIZE,
                this._("Export")
            ).onclick = this._export.bind(this);
        }

        widgetWindow.addButton("sort.svg", PhraseMaker.ICONSIZE, this._("Sort")).onclick =
            this._sort.bind(this);

        let cell = widgetWindow.addButton("add2.svg", PhraseMaker.ICONSIZE, this._("Add note"));
        cell.setAttribute("id", "addnotes");
        cell.onclick = this._createAddRowPieSubmenu.bind(this);

        const ptmTable = document.createElement("table");
        ptmTable.setAttribute("cellpadding", "0px");
        ptmTable.classList?.add("pm-matrix-table");
        widgetWindow.getWidgetBody().append(ptmTable);

        let ptmTableRow, drumName, cellColor;
        let noteName, blockLabel;
        let noteObj, ptmCell, ptmRow, ptmCellTable;

        // Each row in the ptm table contains a note label in the
        // first column and a table of buttons in the second column.
        if (!this.sorted) {
            this.columnBlocksMap = this._mapNotesBlocks("all", true);
            for (let i = 0; i < this.columnBlocksMap.length; i++) {
                if (
                    PhraseMakerUtils.MATRIXGRAPHICS.includes(this.columnBlocksMap[i][1]) ||
                    PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.columnBlocksMap[i][1]) ||
                    PhraseMakerUtils.MATRIXSYNTHS.includes(this.columnBlocksMap[i][1]) ||
                    ["playdrum", "pitch"].includes(this.columnBlocksMap[i][1])
                ) {
                    continue;
                }
                this.columnBlocksMap = this.columnBlocksMap
                    .slice(0, i)
                    .concat(this.columnBlocksMap.slice(i + 1));
                i--;
            }
        }

        let j = 0;
        for (let i = 0; i < this.rowLabels.length; i++) {
            if (this.rowLabels[i].toLowerCase() === "rest") {
                this._rests += 1;
                continue;
            }

            ptmTableRow = ptmTable.insertRow();

            drumName = this._deps.getDrumName(this.rowLabels[i]);

            // Depending on the row, we choose a different background color.
            if (this.rowLabels[i] === "print") break;
            else if (
                PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i]) ||
                PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])
            ) {
                cellColor = this.platformColor.graphicsLabelBackground;
            } else {
                if (drumName === null) {
                    cellColor = this.platformColor.pitchLabelBackground;
                } else {
                    cellColor = this.platformColor.drumLabelBackground;
                }
            }

            // A cell for the row label graphic
            cell = ptmTableRow.insertCell();
            cell.style.backgroundColor = cellColor;
            cell.style.fontSize = this._cellScale * 100 + "%";
            cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + 1 + "px";
            cell.style.width = Math.floor(MATRIXSOLFEWIDTH * this._cellScale) + "px";
            cell.style.minWidth = Math.floor(MATRIXSOLFEWIDTH * this._cellScale) + "px";
            cell.style.maxWidth = cell.style.minWidth;
            cell.className = "headcol"; // This cell is fixed horizontally.
            cell.style.position = "sticky";
            cell.style.left = "1.2px";
            cell.textContent = "";
            this._headcols[i] = cell;

            if (this.rowLabels[i] === "print") break;
            else if (drumName !== null) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = this._deps.getDrumIcon(drumName);
                img.title = this._(drumName);
                img.alt = this._(drumName);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else if (this.rowLabels[i].slice(0, 4) === "http") {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = this._deps.getDrumIcon(this.rowLabels[i]);
                img.title = this.rowLabels[i];
                img.alt = this.rowLabels[i];
                img.setAttribute("height", iconSize / 2);
                img.setAttribute("width", iconSize / 2);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else if (PhraseMakerUtils.MATRIXSYNTHS.includes(this.rowLabels[i])) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/synth2.svg";
                img.title = this._(this.rowLabels[i]);
                img.alt = this._(this.rowLabels[i]);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i])) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/mouse.svg";
                img.title = this._(this.rowLabels[i]);
                img.alt = this._(this.rowLabels[i]);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/mouse.svg";
                img.title = this._(this.rowLabels[i]);
                img.alt = this._(this.rowLabels[i]);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else {
                const BELLSETIDX = {
                    C: 1,
                    D: 2,
                    E: 3,
                    F: 4,
                    G: 5,
                    A: 6,
                    B: 7,
                    do: 1,
                    re: 2,
                    mi: 3,
                    fa: 4,
                    sol: 5,
                    la: 6,
                    ti: 7
                };
                // Don't add bellset image with sharps and flats.
                noteName = this.rowLabels[i];
                if (noteName in BELLSETIDX && this.rowArgs[i] === 4) {
                    const img = document.createElement("img");
                    img.src = `images/8_bellset_key_${BELLSETIDX[noteName]}.svg`;
                    img.title = this._("bell") + " " + noteName;
                    img.alt = this._("bell") + " " + noteName;
                    img.setAttribute("width", cell.style.width);
                    img.setAttribute("vertical-align", "middle");
                    cell.appendChild(img);
                } else if (["C", "do"].includes(noteName) && this.rowArgs[i] === 5) {
                    const img = document.createElement("img");
                    img.src = "images/8_bellset_key_8.svg";
                    const displayNote =
                        this._deps.noteIsSolfege(noteName) &&
                        !this._deps.isCustomTemperament(this.activity.logo.synth.inTemperament)
                            ? this._deps.i18nSolfege(noteName)
                            : noteName;
                    img.title = this._("bell") + " " + displayNote;
                    img.alt = this._("bell") + " " + displayNote;
                    img.setAttribute("width", cell.style.width);
                    img.setAttribute("vertical-align", "middle");
                    cell.appendChild(img);
                }
            }

            // A cell for the row label
            cell = ptmTableRow.insertCell();
            cell.style.backgroundColor = cellColor;
            cell.style.fontSize = this._cellScale * 100 + "%";
            cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + 1 + "px";
            cell.style.width = Math.floor(MATRIXSOLFEWIDTH * this._cellScale) + "px";
            cell.style.minWidth = Math.floor(MATRIXSOLFEWIDTH * this._cellScale) + "px";
            cell.style.maxWidth = cell.style.minWidth;
            cell.className = "labelcol"; // This cell is fixed horizontally.
            cell.style.position = "sticky";
            cell.style.left = PhraseMaker.BUTTONSIZE * this._cellScale + "px";
            cell.setAttribute("alt", i);
            this._labelcols[i] = cell;

            if (this.rowLabels[i] === "print") break;
            else if (drumName !== null) {
                cell.textContent = this._(drumName);
                cell.style.fontSize = Math.floor(this._cellScale * 14) + "px";
                cell.setAttribute("alt", i + "__" + "drumblocks");

                cell.onclick = event => {
                    let eCell = event.target;
                    if (eCell.getAttribute("alt") === null) {
                        eCell = eCell.parentNode;
                    }
                    const index = eCell.getAttribute("alt").split("__")[0];
                    const condition = eCell.getAttribute("alt").split("__")[1];
                    this._createColumnPieSubmenu(index, condition);
                };

                this._noteStored.push(drumName);
            } else if (this.rowLabels[i].slice(0, 4) === "http") {
                cell.textContent = this.rowLabels[i];
                cell.style.fontSize = Math.floor(this._cellScale * 14) + "px";
                this._noteStored.push(this.rowLabels[i].replace(/ /g, ": "));
            } else if (PhraseMakerUtils.MATRIXSYNTHS.includes(this.rowLabels[i])) {
                cell.textContent = this.rowArgs[i];
                cell.style.fontSize = Math.floor(this._cellScale * 14) + "px";
                cell.setAttribute("alt", i + "__" + "synthsblocks");

                cell.onclick = event => {
                    let eCell = event.target;
                    if (eCell.getAttribute("alt") === null) {
                        eCell = eCell.parentNode;
                    }
                    const index = eCell.getAttribute("alt").split("__")[0];
                    const condition = eCell.getAttribute("alt").split("__")[1];
                    this._createMatrixGraphicsPieSubmenu(index, condition, null);
                };

                this._noteStored.push(this.rowArgs[i]);
            } else if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i])) {
                blockLabel =
                    this.activity.blocks.protoBlockDict[this.rowLabels[i]]["staticLabels"][0];
                cell.textContent = "";
                cell.appendChild(document.createTextNode(blockLabel));
                cell.appendChild(document.createElement("br"));
                cell.appendChild(document.createTextNode(this.rowArgs[i]));
                cell.style.fontSize = Math.floor(this._cellScale * 12) + "px";
                cell.setAttribute("alt", i + "__" + "graphicsblocks");

                cell.onclick = event => {
                    let eCell = event.target;
                    if (eCell.getAttribute("alt") === null) {
                        eCell = eCell.parentNode;
                    }
                    const index = eCell.getAttribute("alt").split("__")[0];
                    const condition = eCell.getAttribute("alt").split("__")[1];
                    this._createMatrixGraphicsPieSubmenu(index, condition, null);
                };

                this._noteStored.push(this.rowLabels[i] + ": " + this.rowArgs[i]);
            } else if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])) {
                blockLabel =
                    this.activity.blocks.protoBlockDict[this.rowLabels[i]]["staticLabels"][0];
                cell.textContent = "";
                cell.appendChild(document.createTextNode(blockLabel));
                cell.appendChild(document.createElement("br"));
                cell.appendChild(
                    document.createTextNode(`${this.rowArgs[i][0]} ${this.rowArgs[i][1]}`)
                );
                cell.style.fontSize = Math.floor(this._cellScale * 12) + "px";
                cell.setAttribute("alt", i + "__" + "graphicsblocks2");

                cell.onclick = event => {
                    let eCell = event.target;
                    if (eCell.getAttribute("alt") === null) {
                        eCell = eCell.parentNode;
                    }
                    const index = eCell.getAttribute("alt").split("__")[0];
                    // const condition = eCell.getAttribute("alt").split("__")[1];
                    this._createMatrixGraphics2PieSubmenu(index, null);
                };

                this._noteStored.push(
                    this.rowLabels[i] + ": " + this.rowArgs[i][0] + ": " + this.rowArgs[i][1]
                );
            } else {
                if (
                    this._deps.noteIsSolfege(this.rowLabels[i]) &&
                    !this._deps.isCustomTemperament(this.activity.logo.synth.inTemperament)
                ) {
                    cell.textContent = "";
                    cell.appendChild(
                        document.createTextNode(this._deps.i18nSolfege(this.rowLabels[i]))
                    );
                    const subTitle1 = document.createElement("sub");
                    subTitle1.textContent = this.rowArgs[i].toString();
                    cell.appendChild(subTitle1);
                    noteObj = this._deps.getNote(
                        this.rowLabels[i],
                        this.rowArgs[i],
                        0,
                        this.activity.turtles.ithTurtle(0).singer.keySignature,
                        false,
                        null,
                        this.activity.errorMsg,
                        this.activity.logo.synth.inTemperament
                    );
                } else {
                    if (this._deps.isCustomTemperament(this.activity.logo.synth.inTemperament)) {
                        noteObj = this._deps.getNote(
                            this.rowLabels[i],
                            this.rowArgs[i],
                            0,
                            this.activity.turtles.ithTurtle(0).singer.keySignature,
                            false,
                            null,
                            this.activity.errorMsg,
                            this.activity.logo.synth.inTemperament
                        );
                        const label = this.rowLabels[i];
                        const notes = this._deps.getTemperament(
                            this.activity.logo.synth.inTemperament
                        );
                        let note = [];
                        for (const n in notes) {
                            if (notes[n][1] === label) {
                                note = notes[n];
                                break;
                            }
                        }
                        if (note.length > 0) {
                            note = note[0];
                        }
                        if (note[3] && note[3] !== note[1]) {
                            cell.textContent = note[1];
                        } else {
                            cell.textContent = "";
                            cell.appendChild(document.createTextNode(label));
                            const subTitle2 = document.createElement("sub");
                            subTitle2.textContent = this.rowArgs[i].toString();
                            cell.appendChild(subTitle2);
                        }
                    } else {
                        cell.textContent = "";
                        cell.appendChild(document.createTextNode(this.rowLabels[i]));
                        const subTitle3 = document.createElement("sub");
                        subTitle3.textContent = this.rowArgs[i].toString();
                        cell.appendChild(subTitle3);
                        noteObj = [this.rowLabels[i], this.rowArgs[i]];
                    }
                }
                cell.setAttribute("alt", i + "__" + "pitchblocks");

                cell.onclick = event => {
                    let eCell = event.target;
                    if (eCell.getAttribute("alt") === null) {
                        eCell = eCell.parentNode;
                    }
                    const index = eCell.getAttribute("alt").split("__")[0];
                    const condition = eCell.getAttribute("alt").split("__")[1];
                    this._createColumnPieSubmenu(index, condition);
                };

                this._noteStored.push(noteObj[0] + noteObj[1]);
            }

            ptmCell = ptmTableRow.insertCell();
            // Create tables to store individual notes.
            ptmCellTable = document.createElement("table");
            ptmCellTable.setAttribute("cellpadding", "0px");
            ptmCell.append(ptmCellTable);

            // We'll use this element to put the clickable notes for this row.
            ptmRow = ptmCellTable.insertRow();
            this._rows[j] = ptmRow;

            j += 1;
        }

        // Add a row for lyrics if they are enabled in the ExtraBlocks.js
        if (this.lyricsON) {
            const lyricsRow = ptmTable.insertRow();
            lyricsRow.setAttribute("id", "lyricRow");
            lyricsRow.classList.add("pm-lyrics-row");

            // Label Icon
            cell = lyricsRow.insertCell();
            cell.setAttribute("colspan", "1");
            cell.className = "headcol pm-lyrics-label";
            cell.style.backgroundColor = this.platformColor.lyricsLabelBackground;
            cell.textContent = "";
            const penImg = document.createElement("img");
            penImg.src = "images/pen.svg";
            penImg.setAttribute("height", iconSize);
            penImg.setAttribute("width", iconSize);
            penImg.setAttribute("vertical-align", "middle");
            cell.appendChild(penImg);

            // Label Cell (Fixed like "note value")
            cell = lyricsRow.insertCell();
            cell.setAttribute("colspan", "1");
            cell.className = "headcol pm-lyrics-label";
            cell.style.backgroundColor = this.platformColor.lyricsLabelBackground;
            cell.textContent = this._("Lyrics");

            // Nested Table for Input Fields
            tempTable = document.createElement("table");
            tempTable.setAttribute("cellpadding", "0px");
            const inputRow = tempTable.insertRow();

            // Add input cells for lyrics
            if (!this._lyrics || this._lyrics.length === 0) {
                this._lyrics = Array(this.activity.logo.tupletRhythms.length).fill("");
            } else if (this.activity.logo.tupletRhythms.length > this._lyrics.length) {
                const additionalLength =
                    this.activity.logo.tupletRhythms.length - this._lyrics.length;
                this._lyrics = this._lyrics.concat(Array(additionalLength).fill(""));
            }
            for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
                const noteValue = this.activity.logo.tupletRhythms[i][2];
                const inputCell = inputRow.insertCell();
                inputCell.classList.add("pm-lyrics-cell");
                inputCell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + 1 + "px";
                inputCell.style.width = this._noteWidth(noteValue) + "px";
                inputCell.style.minWidth = inputCell.style.width;
                inputCell.style.maxWidth = inputCell.style.width;
                inputCell.style.backgroundColor = this.platformColor.lyricsInputBackground;
                inputCell.setAttribute("alt", i + "__" + "graphicsblocks2");

                const lyricsInput = document.createElement("input");
                lyricsInput.type = "text";
                lyricsInput.value = this._lyrics[i];
                lyricsInput.classList.add("pm-lyrics-input");

                lyricsInput.style.height = inputCell.style.height;
                lyricsInput.style.minWidth = inputCell.style.minWidth;
                lyricsInput.style.maxWidth = inputCell.style.maxWidth;
                lyricsInput.style.backgroundColor = this.platformColor.lyricsInputBackground;

                inputCell.appendChild(lyricsInput);
                this._lyricsInputs.push(lyricsInput);
                inputCell.addEventListener("mouseover", event => {
                    event.target.style.backgroundColor = this.platformColor.selectorSelected;
                });

                inputCell.addEventListener("mouseout", event => {
                    event.target.style.backgroundColor = this.platformColor.lyricsInputBackground;
                });
                lyricsInput.addEventListener("focus", () => {
                    if (this.activity) {
                        this.activity.isInputON = true;
                    }
                });
                lyricsInput.addEventListener("blur", event => {
                    if (
                        this.activity &&
                        this._canReleaseInputLock(event?.relatedTarget || null, lyricsInput)
                    ) {
                        this.activity.isInputON = false;
                    }
                });
                lyricsInput.addEventListener("input", event => {
                    this._lyrics[i] = event.target.value;
                });
            }
            lyricsRow.insertCell().appendChild(tempTable);
        }

        // An extra row for the note and tuplet values
        ptmTableRow = ptmTable.insertRow();
        ptmCell = ptmTableRow.insertCell();
        ptmTableRow.setAttribute("id", "bottomRow");
        ptmTableRow.style.position = "sticky";
        ptmTableRow.style.bottom = "0px";
        ptmTableRow.style.zIndex = "1";

        ptmCell.setAttribute("colspan", "2");
        ptmCell.style.position = "sticky";
        ptmCell.style.left = "1.2px";
        ptmCell.style.zIndex = "1";
        ptmCell.className = "headcol"; // This cell is fixed horizontally.

        tempTable = document.createElement("table");
        tempTable.setAttribute("cellpadding", "0px");
        ptmCell.append(tempTable);

        this._tupletNoteLabel = null;
        this._tupletValueLabel = null;
        this._tupletNoteValueLabel = null;

        this._tupletNoteLabel = tempTable.insertRow().insertCell();
        this._tupletValueLabel = tempTable.insertRow().insertCell();
        this._noteValueLabel = tempTable.insertRow().insertCell();

        this._noteValueLabel.textContent = this._("note value");
        this._noteValueLabel.style.fontSize = this._cellScale * 75 + "%";
        this._noteValueLabel.style.height =
            Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
        this._noteValueLabel.style.width =
            Math.floor(2 * MATRIXSOLFEWIDTH * this._cellScale) + "px";
        this._noteValueLabel.style.minWidth = this._noteValueLabel.style.width;
        this._noteValueLabel.style.maxWidth = this._noteValueLabel.style.width;
        this._noteValueLabel.style.backgroundColor = this.platformColor.labelColor;

        // Create tables to store individual note values.
        tempTable = document.createElement("table");
        tempTable.setAttribute("cellpadding", "0px");
        this._tupletNoteValueRow = tempTable.insertRow();
        this._tupletValueRow = tempTable.insertRow();
        this._noteValueRow = tempTable.insertRow();
        ptmTableRow.insertCell().append(tempTable);

        if (this._blockMap[this.blockNo] === undefined) {
            // The cells saved with the project, until the matrix is opened in this session.
            const savedCells = this.activity.blocks.blockList?.[this.blockNo]?.matrixCells;
            this._blockMap[this.blockNo] = Array.isArray(savedCells)
                ? savedCells.map(cell => [cell[0], [cell[1][0], cell[1][1]], cell[2]])
                : [];
        }
        this._lookForNoteBlocksOrRepeat();

        // Sort them if there are note blocks.
        if (!this.sorted) {
            this._clearManagedTimeout(this._sortTimeout);
            this._sortTimeout = this._setManagedTimeout(() => {
                this._sortTimeout = null;
                this._sort();
            }, 1000);
        } else {
            this.sorted = false;
        }

        if (this.isInitial) {
            activity.textMsg(this._("Click on the table to add notes."), 3000);
            this.widgetWindow.sendToCenter();
            this.isInitial = false;
        }
    }

    _configureExitWheel(exitWheel) {
        if (typeof window.configureExitWheel === "function") {
            window.configureExitWheel(exitWheel);
        }

        if (!exitWheel || !exitWheel.navItems) {
            return;
        }

        for (let i = 0; i < exitWheel.navItems.length; i++) {
            const item = exitWheel.navItems[i];
            if (item && item.sliceSelectedAttr) {
                item.sliceSelectedAttr.cursor = "pointer";
                item.sliceHoverAttr.cursor = "pointer";
                item.titleSelectedAttr.cursor = "pointer";
                item.titleHoverAttr.cursor = "pointer";
            }
        }
    }

    /**
     * Returns true when releasing input focus from a Phrase Maker lyrics input
     * will not clobber another lock-owning window or an active editable element.
     *
     * Delegates to window.widgetWindows.canReleaseInputLock() in production
     * (which also tracks DOM removal). The fallback below is only used when
     * widgetWindows.js is not loaded or is replaced by a partial test mock
     * providing only hasActiveInputLock / isEditableElement.
     *
     * @private
     * @param {Element|null} [nextFocused=null] - Element receiving focus (e.g. blur event.relatedTarget).
     * @param {Element|null} [excludedEl=null] - Lyrics input losing focus.
     * @param {Object|null} [excludeWin=this.widgetWindow] - Window to exclude from lock checks.
     * @returns {boolean}
     */
    _canReleaseInputLock(nextFocused = null, excludedEl = null, excludeWin = this.widgetWindow) {
        const ww = typeof window !== "undefined" ? window.widgetWindows : null;
        if (ww && typeof ww.canReleaseInputLock === "function") {
            return ww.canReleaseInputLock(this.activity, excludeWin, nextFocused, excludedEl);
        }
        // Fallback for standalone/mocked widgetWindows without canReleaseInputLock.
        const lockedByOtherWindow = Boolean(
            ww && typeof ww.hasActiveInputLock === "function" && ww.hasActiveInputLock(excludeWin)
        );
        const active = typeof document !== "undefined" ? document.activeElement : null;
        const candidate = nextFocused || (active && active !== excludedEl ? active : null);
        const isEditable = Boolean(
            candidate &&
            (ww && typeof ww.isEditableElement === "function"
                ? ww.isEditableElement(candidate)
                : candidate.tagName === "INPUT" ||
                  candidate.tagName === "TEXTAREA" ||
                  candidate.isContentEditable)
        );
        if (candidate && candidate !== excludedEl && isEditable) {
            if (typeof candidate.addEventListener === "function") {
                this._trackedBlurListeners ??= new WeakMap();
                const prev = this._trackedBlurListeners.get(candidate);
                if (prev && typeof candidate.removeEventListener === "function") {
                    candidate.removeEventListener("blur", prev);
                }
                const onBlur = e2 => {
                    this._trackedBlurListeners.delete(candidate);
                    if (
                        this.activity &&
                        this._canReleaseInputLock(e2?.relatedTarget || null, candidate, null)
                    ) {
                        this.activity.isInputON = false;
                    }
                };
                this._trackedBlurListeners.set(candidate, onBlur);
                candidate.addEventListener("blur", onBlur, { once: true });
            }
            return false;
        }
        return !lockedByOtherWindow;
    }

    /**
     * Handles cleanup and state reset when PhraseMaker widget window is closed.
     */
    handleClose() {
        this._rowOffset = [];
        for (let i = 0; i < this._rowMap.length; i++) {
            this._rowMap[i] = i;
        }

        const active = typeof document !== "undefined" ? document.activeElement : null;
        const frame =
            this.widgetWindow &&
            (typeof this.widgetWindow.getWidgetFrame === "function"
                ? this.widgetWindow.getWidgetFrame()
                : this.widgetWindow._frame);
        const activeInPhraseMaker = Boolean(
            active &&
            ((Array.isArray(this._lyricsInputs) && this._lyricsInputs.includes(active)) ||
                (frame && typeof frame.contains === "function" && frame.contains(active)))
        );
        const externalEditableActive = Boolean(
            active &&
            !activeInPhraseMaker &&
            (typeof window !== "undefined" &&
            window.widgetWindows &&
            typeof window.widgetWindows.isEditableElement === "function"
                ? window.widgetWindows.isEditableElement(active)
                : active.tagName === "INPUT" ||
                  active.tagName === "TEXTAREA" ||
                  active.isContentEditable)
        );
        const otherWindowLocksInput = Boolean(
            typeof window !== "undefined" &&
            window.widgetWindows &&
            typeof window.widgetWindows.hasActiveInputLock === "function" &&
            window.widgetWindows.hasActiveInputLock(this.widgetWindow)
        );

        // Clean up lyrics input event listeners
        if (this._lyricsInputs && this._lyricsInputs.length > 0) {
            this._lyricsInputs.forEach(input => {
                // Remove event listeners by cloning and replacing (since we can't easily
                // remove anonymous listeners, we rely on widget destruction to clean up DOM)
                // The inputs are in the widget body which gets destroyed
            });
            this._lyricsInputs = [];
        }

        if (this.activity && !externalEditableActive && !otherWindowLocksInput) {
            this.activity.isInputON = false;
        }

        if (this.activity && this.activity.logo && this.activity.logo.synth) {
            this.activity.logo.synth.stopSound(0, this._instrumentName);
            this.activity.logo.synth.stop();
        }
        this._stopOrCloseClicked = true;
        this._isClosed = true;
        this._sessionId += 1;
        this.playingNow = false;
        PhraseMakerAudio.clearPlaybackTimers(this);
        this._clearManagedTimers();
        if (this.activity && typeof this.activity.hideMsgs === "function") {
            this.activity.hideMsgs();
        }
        const wheelDiv = this.docById("wheelDivptm");
        if (wheelDiv && wheelDiv.style) {
            wheelDiv.style.display = "none";
        }
        if (this.widgetWindow && typeof this.widgetWindow.destroy === "function") {
            this.widgetWindow.destroy();
        }
        announceToScreenReader(_("Phrase Maker closed"));
    }

    _setupWheelDiv(size, left, top) {
        const wheelDiv = this.docById("wheelDivptm");
        wheelDiv.style.position = "absolute";
        wheelDiv.style.height = size + "px";
        wheelDiv.style.width = size + "px";
        wheelDiv.style.left = left + "px";
        wheelDiv.style.top = top + "px";
    }

    /**
     * Creates a pie submenu for adding new rows to the matrix.
     * This method initializes a wheel menu with options for adding different types of rows (e.g., pitch, drum, graphics).
     */
    _createAddRowPieSubmenu() {
        // This menu is used to add new rows to the matrix.
        this.docById("wheelDivptm").textContent = "";
        this.docById("wheelDivptm").style.display = "";
        const VALUESLABEL = ["pitch", "hertz", "drum", "graphics", "pen"];
        const VALUES = [
            "imgsrc: images/chime.svg",
            "imgsrc: images/synth.svg",
            "imgsrc: images/TamTamMini.svg",
            "imgsrc: images/mouse.svg",
            "imgsrc: images/pen.svg"
        ];
        const valueLabel = [];
        let label;
        for (let i = 0; i < VALUES.length; i++) {
            label = this._(VALUES[i]);
            valueLabel.push(label);
        }

        const graphicLabels = [];
        for (let i = 0; i < PhraseMakerUtils.MATRIXGRAPHICS.length; i++) {
            graphicLabels.push(PhraseMakerUtils.MATRIXGRAPHICS[i]);
        }

        for (let i = 0; i < PhraseMakerUtils.MATRIXGRAPHICS2.length; i++) {
            graphicLabels.push(PhraseMakerUtils.MATRIXGRAPHICS2[i]);
        }

        this._menuWheel = new this.wheelnav("wheelDivptm", null, 200, 200);
        this._exitWheel = new this.wheelnav("_exitWheel", this._menuWheel.raphael);

        this.wheelnav.cssMode = true;

        this._menuWheel.keynavigateEnabled = false;
        this._menuWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._menuWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._menuWheel.colors = [
            this.platformColor.paletteColors["pitch"][0],
            this.platformColor.paletteColors["pitch"][1],
            this.platformColor.paletteColors["drum"][0],
            this.platformColor.paletteColors["turtle"][0],
            this.platformColor.paletteColors["turtle"][1]
        ];
        this._menuWheel.slicePathCustom.minRadiusPercent = 0.3;
        this._menuWheel.slicePathCustom.maxRadiusPercent = 1.0;

        this._menuWheel.sliceSelectedPathCustom = this._menuWheel.slicePathCustom;
        this._menuWheel.sliceInitPathCustom = this._menuWheel.slicePathCustom;
        this._menuWheel.clickModeRotate = false;

        this._menuWheel.animatetime = 0; // 300;
        this._menuWheel.createWheel(valueLabel);
        this._menuWheel.navItems[0].setTooltip(this._("pitch"));
        this._menuWheel.navItems[1].setTooltip(this._("hertz"));
        this._menuWheel.navItems[2].setTooltip(this._("drum"));
        this._menuWheel.navItems[3].setTooltip(this._("graphics"));
        this._menuWheel.navItems[4].setTooltip(this._("pen"));

        this._exitWheel.colors = this.platformColor.exitWheelcolors;
        this._exitWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._exitWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
        this._exitWheel.slicePathCustom.maxRadiusPercent = 0.25;
        this._exitWheel.sliceSelectedPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.sliceInitPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.clickModeRotate = false;
        this._exitWheel.createWheel(["×", " "]);
        this._configureExitWheel(this._exitWheel);

        const addnotesRect = this.docById("addnotes").getBoundingClientRect();
        const x = addnotesRect.x;
        const y = addnotesRect.y;

        this._setupWheelDiv(
            300,
            Math.min(
                this.activity.canvas.width / this.activity.turtleBlocksScale - 200,
                Math.max(0, x * this.activity.getStageScale())
            ),
            Math.min(
                this.activity.canvas.height / this.activity.turtleBlocksScale - 250,
                Math.max(0, y * this.activity.getStageScale())
            )
        );

        this._exitWheel.navItems[0].navigateFunction = () => {
            this.docById("wheelDivptm").style.display = "none";
            this._menuWheel.removeWheel();
            this._exitWheel.removeWheel();
        };
        if (this._exitWheel.navItems.length > 1) {
            this._exitWheel.navItems[1].navigateFunction =
                this._exitWheel.navItems[0].navigateFunction;
        }

        const __selectionChanged = () => {
            label = VALUESLABEL[this._menuWheel.selectedNavItemIndex];
            let rLabel = null;
            let rArg = null;
            const blockLabel = "";
            const newBlock = this.activity.blocks.blockList.length;
            let rowLoadToken;
            switch (label) {
                case "pitch":
                    rowLoadToken = this.activity.blocks.loadNewBlocks([
                        [0, ["pitch", {}], 0, 0, [null, 1, 2, null]],
                        [1, ["solfege", { value: "sol" }], 0, 0, [0]],
                        [2, ["number", { value: 4 }], 0, 0, [0]]
                    ]);
                    rLabel = "sol";
                    rArg = 4;
                    break;
                case "hertz":
                    rowLoadToken = this.activity.blocks.loadNewBlocks([
                        [0, ["hertz", {}], 0, 0, [null, 1, null]],
                        [1, ["number", { value: 392 }], 0, 0, [0]]
                    ]);
                    rLabel = "hertz";
                    rArg = 392;
                    break;
                case "drum":
                    rowLoadToken = this.activity.blocks.loadNewBlocks([
                        [0, ["playdrum", {}], 0, 0, [null, 1, null]],
                        [1, ["drumname", { value: DEFAULTDRUM }], 0, 0, [0]]
                    ]);
                    rLabel = blockLabel;
                    rArg = -1;
                    break;
                case "graphics":
                    rowLoadToken = this.activity.blocks.loadNewBlocks([
                        [0, ["forward", {}], 0, 0, [null, 1, null]],
                        [1, ["number", { value: 100 }], 0, 0, [0]]
                    ]);
                    rLabel = "forward";
                    rArg = 100;
                    break;
                case "pen":
                    rowLoadToken = this.activity.blocks.loadNewBlocks([
                        [0, ["setcolor", {}], 0, 0, [null, 1, null]],
                        [1, ["number", { value: 0 }], 0, 0, [0]]
                    ]);
                    rLabel = "setcolor";
                    rArg = 0;
                    break;
                default:
                    break;
            }

            let blocksNo = null;
            let aboveBlock = null;

            switch (label) {
                case "graphics":
                case "pen":
                    for (let i = graphicLabels.length - 1; i >= 0; i--) {
                        blocksNo = this._mapNotesBlocks(graphicLabels[i]);
                        if (blocksNo.length >= 1) {
                            aboveBlock = this._deps.last(blocksNo);
                            break;
                        }
                    }
                    break;
                case "drum":
                    blocksNo = this._mapNotesBlocks("playdrum");
                    if (blocksNo.length >= 1) {
                        aboveBlock = this._deps.last(blocksNo);
                    }
                    break;
                case "hertz":
                    blocksNo = this._mapNotesBlocks("hertz");
                    if (blocksNo.length >= 1) {
                        aboveBlock = this._deps.last(blocksNo);
                    }
                    break;
                case "pitch":
                    blocksNo = this._mapNotesBlocks("pitch");
                    if (blocksNo.length >= 1) {
                        aboveBlock = this._deps.last(blocksNo);
                    }
                    break;
            }

            if (aboveBlock === null) {
                // Look for a pitch block.
                blocksNo = this._mapNotesBlocks("pitch");
                if (blocksNo.length >= 1) {
                    aboveBlock = this._deps.last(blocksNo);
                }

                // The top?
                if (aboveBlock === null) {
                    aboveBlock = this.blockNo;
                }
            }

            const attachAtTop = aboveBlock === this.blockNo;
            const rowLoadTracker = this._trackLoadedBlock(rowLoadToken, newBlock);
            let rowSettled = false;
            let rowTimerId = null;
            const cleanupNoteRow = () => {
                if (rowSettled) {
                    return;
                }
                rowSettled = true;
                if (rowTimerId !== null) {
                    this._clearManagedTimeout(rowTimerId);
                    rowTimerId = null;
                }
                rowLoadTracker.cancel();
            };
            if (this._pendingBlockCleanups) {
                this._pendingBlockCleanups.add(cleanupNoteRow);
            }
            rowTimerId = this._setManagedTimeout(() => {
                rowTimerId = null;
                if (this._pendingBlockCleanups) {
                    this._pendingBlockCleanups.delete(cleanupNoteRow);
                }
                if (rowSettled) {
                    return;
                }
                rowSettled = true;
                const trackedRowIndex = rowLoadTracker.getRootIndex();
                rowLoadTracker.settle();
                this._addNotesBlockBetween(
                    aboveBlock,
                    trackedRowIndex !== null ? trackedRowIndex : newBlock,
                    attachAtTop
                );
            }, 500);

            if (attachAtTop) {
                this.rowLabels.splice(0, 0, rLabel);
                this.rowArgs.splice(0, 0, rArg);
                this._rowBlocks.splice(0, 0, newBlock);
            } else {
                let i;
                for (i = 0; i < this.columnBlocksMap.length; i++) {
                    if (this.columnBlocksMap[i] && this.columnBlocksMap[i][0] === aboveBlock) {
                        break;
                    }
                }

                const insertIndex = i < this.columnBlocksMap.length ? i + 1 : this.rowLabels.length;
                this.rowLabels.splice(insertIndex, 0, rLabel);
                this.rowArgs.splice(insertIndex, 0, rArg);
                this._rowBlocks.splice(insertIndex, 0, newBlock);
            }

            this.sorted = false;
            this.init(this.activity);
            let tupletParam;
            for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
                switch (this.activity.logo.tupletRhythms[i][0]) {
                    case "simple":
                    case "notes":
                        tupletParam = [
                            this.activity.logo.tupletParams[this.activity.logo.tupletRhythms[i][1]]
                        ];
                        tupletParam.push([]);
                        for (let j = 2; j < this.activity.logo.tupletRhythms[i].length; j++) {
                            tupletParam[1].push(this.activity.logo.tupletRhythms[i][j]);
                        }

                        this.addTuplet(tupletParam);
                        break;
                    default:
                        this.addNotes(
                            this.activity.logo.tupletRhythms[i][1],
                            this.activity.logo.tupletRhythms[i][2]
                        );
                        break;
                }
            }

            this.makeClickable();
            if (label === "pitch") {
                this._setManagedTimeout(() => {
                    this.pitchBlockAdded(newBlock);
                }, 200);
            }
        };

        const __subMenuChanged = () => {
            __selectionChanged();
        };

        for (let i = 0; i < valueLabel.length; i++) {
            this._menuWheel.navItems[i].navigateFunction = __subMenuChanged;
        }
    }

    /**
     * Executes actions related to adding a new pitch block.
     * @param {number} blockN - The index of the block being added.
     */
    pitchBlockAdded(blockN, retryCount = 0) {
        this._setManagedTimeout(() => {
            this.init(this.activity);
            let i;
            for (i = 0; i < this.columnBlocksMap.length; i++) {
                if (this.columnBlocksMap[i] && this.columnBlocksMap[i][0] === blockN) {
                    break;
                }
            }
            if (i === this.columnBlocksMap.length) {
                if (retryCount < 5) {
                    this.pitchBlockAdded(blockN, retryCount + 1);
                    return;
                }
            }
            this._createColumnPieSubmenu(i, "pitchblocks", true);
        }, 300);
    }

    /**
     * Creates a pie submenu for modifying 2-arg graphics blocks.
     * @param {number} blockIndex - The index of the block.
     * @param {object} blk - The block object.
     */
    /**
     * Safely reads an argument block's value from a connection slot, returning
     * a fallback when the argument block is detached or missing.
     * @param {Object} block - The parent block object from blockList.
     * @param {number} connIndex - Connection slot index (e.g. 1 or 2).
     * @param {*} [fallback=0] - Value to use if the connection is empty.
     * @returns {*} The argument value or fallback.
     */
    _getBlockArgValue(block, connIndex, fallback = 0) {
        const argIdx = block && block.connections ? block.connections[connIndex] : null;
        const argBlock =
            argIdx !== null && argIdx !== undefined ? this.activity.blocks.blockList[argIdx] : null;
        if (argBlock && argBlock.value !== undefined && argBlock.value !== null) {
            return argBlock.value;
        }
        return fallback !== undefined ? fallback : 0;
    }

    /**
     * Safely updates an argument block's text, numeric value, and cache when
     * the connection slot is populated; no-ops if detached.
     * @param {Object} block - The parent block object from blockList.
     * @param {number} connIndex - Connection slot index (e.g. 1 or 2).
     * @param {string} rawValue - The new string value selected in the wheel.
     */
    _updateBlockArgValue(block, connIndex, rawValue) {
        const argIdx = block && block.connections ? block.connections[connIndex] : null;
        const argBlock =
            argIdx !== null && argIdx !== undefined ? this.activity.blocks.blockList[argIdx] : null;
        if (!argBlock) return;
        argBlock.text.text = rawValue;
        argBlock.value = parseInt(rawValue, 10);

        const z = argBlock.container.children.length - 1;
        argBlock.container.setChildIndex(argBlock.text, z);
        argBlock.updateCache();
    }

    /**
     * Resolves a block index and its block object from either an explicit block
     * id or `this.columnBlocksMap[blockIndex][0]`, returning null if missing.
     * @param {number} blockIndex - Row index in the matrix.
     * @param {number|null} blk - Optional explicit block id.
     * @returns {{ thisBlock: (number|null), block: (Object|null) }}
     */
    _resolveBlock(blockIndex, blk) {
        const rowBlocks = this.columnBlocksMap && this.columnBlocksMap[blockIndex];
        const thisBlock = blk !== null && blk !== undefined ? blk : rowBlocks && rowBlocks[0];
        if (thisBlock === null || thisBlock === undefined) {
            return { thisBlock: null, block: null };
        }
        const block = this.activity.blocks.blockList[thisBlock] || null;
        return { thisBlock, block };
    }

    _createMatrixGraphics2PieSubmenu(blockIndex, blk) {
        // A wheel for modifying 2-arg graphics blocks
        let { thisBlock, block } = this._resolveBlock(blockIndex, blk);
        if (!block) return;

        this.docById("wheelDivptm").textContent = "";
        this.docById("wheelDivptm").style.display = "";
        const arcRadiusLabel = ["10", "20", "30", "40", "50", "60", "70", "80", "90", "100"];
        const arcAngleLabel = ["0", "30", "45", "60", "90", "180"];
        const setxyValueLabel = ["-200", "-100", "0", "100", "200"];

        this._pitchWheel = new this.wheelnav("wheelDivptm", null, 600, 600);
        this._exitWheel = new this.wheelnav("_exitWheel", this._pitchWheel.raphael);
        this._blockLabelsWheel = new this.wheelnav("_blockLabelsWheel", this._pitchWheel.raphael);
        this._blockLabelsWheel2 = new this.wheelnav("_blockLabelsWheel2", this._pitchWheel.raphael);
        const _blockNames = PhraseMakerUtils.MATRIXGRAPHICS2.slice();
        const _blockLabels = [];
        for (let i = 0; i < _blockNames.length; i++) {
            _blockLabels.push(
                this.activity.blocks.protoBlockDict[_blockNames[i]]["staticLabels"][0]
            );
        }

        this.wheelnav.cssMode = true;

        this._pitchWheel.keynavigateEnabled = false;
        this._pitchWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._pitchWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._pitchWheel.colors = this.platformColor.blockLabelsWheelcolors;
        this._pitchWheel.slicePathCustom.minRadiusPercent = 0.2;
        this._pitchWheel.slicePathCustom.maxRadiusPercent = 0.475;

        this._pitchWheel.sliceSelectedPathCustom = this._pitchWheel.slicePathCustom;
        this._pitchWheel.sliceInitPathCustom = this._pitchWheel.slicePathCustom;
        this._pitchWheel.clickModeRotate = false;

        this._pitchWheel.animatetime = 0;

        this._blockLabelsWheel2.colors = this.platformColor.blockLabelsWheelcolors;
        this._blockLabelsWheel2.slicePathFunction = this.slicePath().DonutSlice;
        this._blockLabelsWheel2.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._blockLabelsWheel2.slicePathCustom.minRadiusPercent = 0.525;
        this._blockLabelsWheel2.slicePathCustom.maxRadiusPercent = 0.8;
        this._blockLabelsWheel2.sliceSelectedPathCustom = this._blockLabelsWheel2.slicePathCustom;
        this._blockLabelsWheel2.sliceInitPathCustom = this._blockLabelsWheel2.slicePathCustom;
        this._blockLabelsWheel2.clickModeRotate = false;
        this._blockLabelsWheel2.animatetime = 0;

        this._exitWheel.colors = this.platformColor.exitWheelcolors;
        this._exitWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._exitWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
        this._exitWheel.slicePathCustom.maxRadiusPercent = 0.2;
        this._exitWheel.sliceSelectedPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.sliceInitPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.clickModeRotate = false;

        this._blockLabelsWheel.colors = this.platformColor.graphicWheelcolors;
        this._blockLabelsWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._blockLabelsWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._blockLabelsWheel.slicePathCustom.minRadiusPercent = 0.8;
        this._blockLabelsWheel.slicePathCustom.maxRadiusPercent = 1;
        this._blockLabelsWheel.sliceSelectedPathCustom = this._blockLabelsWheel.slicePathCustom;
        this._blockLabelsWheel.sliceInitPathCustom = this._blockLabelsWheel.slicePathCustom;
        this._blockLabelsWheel.clickModeRotate = false;
        this._blockLabelsWheel.titleRotateAngle = 90;
        this._blockLabelsWheel.animatetime = 0;
        this._blockLabelsWheel.createWheel(_blockLabels);

        const labelRect = this._labelcols[blockIndex].getBoundingClientRect();
        const x = labelRect.x;
        const y = labelRect.y;

        this._setupWheelDiv(
            300,
            Math.min(
                this.activity.canvas.width / this.activity.turtleBlocksScale - 200,
                Math.max(0, x * this.activity.getStageScale())
            ),
            Math.min(
                this.activity.canvas.height / this.activity.turtleBlocksScale - 250,
                Math.max(0, y * this.activity.getStageScale())
            )
        );

        const blockLabel = block.name;
        const fallbackArgs = Array.isArray(this.rowArgs[blockIndex])
            ? this.rowArgs[blockIndex]
            : [0, 0];
        const xblockLabelValue = this._getBlockArgValue(block, 1, fallbackArgs[0]);
        const yblockLabelValue = this._getBlockArgValue(block, 2, fallbackArgs[1]);

        if (blockLabel === "arc") {
            this._blockLabelsWheel2.createWheel(arcAngleLabel);
            this._pitchWheel.createWheel(arcRadiusLabel);
        } else if (blockLabel === "setxy") {
            this._blockLabelsWheel2.createWheel(setxyValueLabel);
            this._pitchWheel.createWheel(setxyValueLabel);
        }

        this._blockLabelsWheel.navigateWheel(_blockNames.indexOf(blockLabel));

        this.xblockValue = [xblockLabelValue.toString(), "x"];
        this.yblockValue = [yblockLabelValue.toString(), "y"];
        this._exitWheel.createWheel(["×", ""]);
        this._configureExitWheel(this._exitWheel);

        this._exitWheel.navItems[0].navigateFunction = () => {
            this.docById("wheelDivptm").style.display = "none";
            this._pitchWheel.removeWheel();
            this._exitWheel.removeWheel();
            this._blockLabelsWheel.removeWheel();
            this._blockLabelsWheel2.removeWheel();
        };
        if (this._exitWheel.navItems.length > 1) {
            this._exitWheel.navItems[1].navigateFunction =
                this._exitWheel.navItems[0].navigateFunction;
        }

        const __enterArgValue1 = () => {
            this.xblockValue[0] =
                this._blockLabelsWheel2.navItems[
                    this._blockLabelsWheel2.selectedNavItemIndex
                ].title;

            __selectionChanged(true);
        };

        const __enterArgValue2 = () => {
            this.yblockValue[0] =
                this._pitchWheel.navItems[this._pitchWheel.selectedNavItemIndex].title;

            __selectionChanged(true);
        };

        if (blockLabel === "arc") {
            for (let i = 0; i < arcAngleLabel.length; i++) {
                this._blockLabelsWheel2.navItems[i].navigateFunction = __enterArgValue1;
            }

            for (let i = 0; i < arcRadiusLabel.length; i++) {
                this._pitchWheel.navItems[i].navigateFunction = __enterArgValue2;
            }
        } else if (blockLabel === "setxy") {
            for (let i = 0; i < setxyValueLabel.length; i++) {
                this._blockLabelsWheel2.navItems[i].navigateFunction = __enterArgValue1;
                this._pitchWheel.navItems[i].navigateFunction = __enterArgValue2;
            }
        }

        let __selectionChanged = async updatingArgs => {
            const thisBlockName = _blockNames[this._blockLabelsWheel.selectedNavItemIndex];
            if (updatingArgs === undefined) {
                // Creating a new block and removing the old one.
                const newBlock = this.activity.blocks.blockList.length;
                this.activity.blocks.loadNewBlocks([
                    [0, thisBlockName, 0, 0, [null, 1, 2, null]],
                    [1, ["number", { value: parseInt(this.xblockValue[0], 10) }], 0, 0, [0]],
                    [2, ["number", { value: parseInt(this.yblockValue[0], 10) }], 0, 0, [0]]
                ]);

                await this._deps.delayExecution(500);
                this._blockReplace(thisBlock, newBlock);
                this.columnBlocksMap[blockIndex][0] = newBlock;
                thisBlock = newBlock;
                this._createMatrixGraphics2PieSubmenu(blockIndex, newBlock);
            } else {
                // Just updating a block arg value
                const currentBlock = this.activity.blocks.blockList[thisBlock];
                this._updateBlockArgValue(currentBlock, 1, this.xblockValue[0]);
                this._updateBlockArgValue(currentBlock, 2, this.yblockValue[0]);
            }

            // Update the stored values for this node.
            this.rowLabels[blockIndex] = thisBlockName;
            this.rowArgs[blockIndex][0] = parseInt(this.xblockValue, 10);
            this.rowArgs[blockIndex][1] = parseInt(this.yblockValue, 10);

            // Update the cell label.
            let blockLabel;
            let cell = this._headcols[blockIndex];
            const iconSize = PhraseMaker.ICONSIZE * (window.innerWidth / 1200);
            if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[blockIndex])) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/mouse.svg";
                img.title = this._(this.rowLabels[blockIndex]);
                img.alt = this._(this.rowLabels[blockIndex]);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            }

            cell = this._labelcols[blockIndex];
            if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[blockIndex])) {
                blockLabel =
                    this.activity.blocks.protoBlockDict[this.rowLabels[blockIndex]][
                        "staticLabels"
                    ][0];
                cell.textContent = "";
                cell.appendChild(document.createTextNode(blockLabel));
                cell.appendChild(document.createElement("br"));
                cell.appendChild(
                    document.createTextNode(
                        `${this.rowArgs[blockIndex][0]} ${this.rowArgs[blockIndex][1]}`
                    )
                );
                cell.style.fontSize = Math.floor(this._cellScale * 12) + "px";
            }

            const noteStored =
                this.rowLabels[blockIndex] +
                ": " +
                this.rowArgs[blockIndex][0] +
                ": " +
                this.rowArgs[blockIndex][1];

            this._noteStored[blockIndex] = noteStored;
        };

        for (let i = 0; i < _blockLabels.length; i++) {
            this._blockLabelsWheel.navItems[i].navigateFunction = __selectionChanged;
        }
    }

    /**
     * Creates a pie submenu for modifying 1-arg blocks (graphics or hertz).
     * @param {number} blockIndex - The index of the block.
     * @param {string} condition - The type of block being modified ('synthsblocks' or 'graphicsblocks').
     * @param {object} blk - The block object.
     */
    _createMatrixGraphicsPieSubmenu(blockIndex, condition, blk) {
        // A wheel for modifying 1-arg blocks (graphics and hertz)
        let { thisBlock, block } = this._resolveBlock(blockIndex, blk);
        if (!block) return;

        this.docById("wheelDivptm").textContent = "";
        this.docById("wheelDivptm").style.display = "";
        let valueLabel,
            forwardBackLabel,
            leftRightLabel,
            setHeadingLabel,
            setPenSizeLabel,
            setLabel;
        // Different blocks get different arg wheel values.
        if (condition === "synthsblocks") {
            valueLabel = ["261", "294", "327", "348", "392", "436", "490", "523"];
        } else {
            valueLabel = [
                "50",
                "90",
                "100",
                "150",
                "180",
                "200",
                "250",
                "270",
                "300",
                "350",
                "360"
            ];
            forwardBackLabel = ["1", "5", "10", "25", "50", "100", "200"];
            leftRightLabel = ["15", "30", "45", "60", "90", "180"];
            setHeadingLabel = ["0", "45", "90", "135", "180", "225", "270", "315"];
            setPenSizeLabel = ["1", "5", "10", "25", "50"];
            setLabel = ["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"];
        }

        this._pitchWheel = new this.wheelnav("wheelDivptm", null, 800, 800);
        this._exitWheel = new this.wheelnav("_exitWheel", this._pitchWheel.raphael);

        let blockNamesGraphics, blockLabelsGraphics, blockNamesPen, blockLabelsPen, name;
        blockLabelsPen;
        if (condition === "graphicsblocks") {
            this._blockLabelsWheel = new this.wheelnav(
                "_blockLabelsWheel",
                this._pitchWheel.raphael
            );
            blockNamesGraphics = [];
            blockLabelsGraphics = [];
            blockNamesPen = [];
            blockLabelsPen = [];
            for (let i = 0; i < 5; i++) {
                name = PhraseMakerUtils.MATRIXGRAPHICS[i];
                blockNamesGraphics.push(name);
                blockLabelsGraphics.push(
                    this.activity.blocks.protoBlockDict[name]["staticLabels"][0]
                );
            }
            for (let i = 5; i < PhraseMakerUtils.MATRIXGRAPHICS.length; i++) {
                name = PhraseMakerUtils.MATRIXGRAPHICS[i];
                blockNamesPen.push(name);
                blockLabelsPen.push(this.activity.blocks.protoBlockDict[name]["staticLabels"][0]);
            }
        }

        this.wheelnav.cssMode = true;

        this._pitchWheel.keynavigateEnabled = false;
        this._pitchWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._pitchWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._pitchWheel.colors = this.platformColor.blockLabelsWheelcolors;
        this._pitchWheel.slicePathCustom.minRadiusPercent = 0.525;
        this._pitchWheel.slicePathCustom.maxRadiusPercent = 0.8;

        this._pitchWheel.sliceSelectedPathCustom = this._pitchWheel.slicePathCustom;
        this._pitchWheel.sliceInitPathCustom = this._pitchWheel.slicePathCustom;
        this._pitchWheel.clickModeRotate = false;

        this._pitchWheel.animatetime = 0; // 300;

        this._exitWheel.colors = this.platformColor.exitWheelcolors;
        this._exitWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._exitWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
        this._exitWheel.slicePathCustom.maxRadiusPercent = 0.2;
        this._exitWheel.sliceSelectedPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.sliceInitPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.clickModeRotate = false;

        if (condition === "graphicsblocks") {
            this._blockLabelsWheel.colors = this.platformColor.graphicWheelcolors;
            this._blockLabelsWheel.slicePathFunction = this.slicePath().DonutSlice;
            this._blockLabelsWheel.slicePathCustom = this._deps
                .slicePath()
                .DonutSliceCustomization();
            this._blockLabelsWheel.slicePathCustom.minRadiusPercent = 0.8;
            this._blockLabelsWheel.slicePathCustom.maxRadiusPercent = 1;
            this._blockLabelsWheel.sliceSelectedPathCustom = this._blockLabelsWheel.slicePathCustom;
            this._blockLabelsWheel.sliceInitPathCustom = this._blockLabelsWheel.slicePathCustom;
            this._blockLabelsWheel.clickModeRotate = false;
            this._blockLabelsWheel.titleRotateAngle = 90;
            this._blockLabelsWheel.animatetime = 0;
        }

        const labelRect = this._labelcols[blockIndex].getBoundingClientRect();
        const x = labelRect.x;
        const y = labelRect.y;

        this._setupWheelDiv(
            300,
            Math.min(
                this.activity.canvas.width / this.activity.turtleBlocksScale - 200,
                Math.max(0, x * this.activity.getStageScale())
            ),
            Math.min(
                this.activity.canvas.height / this.activity.turtleBlocksScale - 250,
                Math.max(0, y * this.activity.getStageScale())
            )
        );

        let blockLabel = block.name;
        const blockLabelValue = this._getBlockArgValue(block, 1, this.rowArgs[blockIndex]);

        if (condition === "graphicsblocks") {
            if (blockLabel === "forward" || blockLabel === "back") {
                this._pitchWheel.createWheel(forwardBackLabel);
                this._blockLabelsWheel.createWheel(blockLabelsGraphics);
            } else if (blockLabel === "right" || blockLabel === "left") {
                this._pitchWheel.createWheel(leftRightLabel);
                this._blockLabelsWheel.createWheel(blockLabelsGraphics);
            } else if (blockLabel === "setheading") {
                this._pitchWheel.createWheel(setHeadingLabel);
                this._blockLabelsWheel.createWheel(blockLabelsGraphics);
            } else if (blockLabel === "setpensize") {
                this._pitchWheel.createWheel(setPenSizeLabel);
                this._blockLabelsWheel.createWheel(blockLabelsPen);
            } else {
                this._pitchWheel.createWheel(setLabel);
                this._blockLabelsWheel.createWheel(blockLabelsPen);
            }
        } else if (condition === "synthsblocks") {
            this._pitchWheel.createWheel(valueLabel);
        }

        this.blockValue = blockLabelValue.toString();
        this._exitWheel.createWheel(["×", ""]);
        this._configureExitWheel(this._exitWheel);

        this._exitWheel.navItems[0].navigateFunction = () => {
            this.docById("wheelDivptm").style.display = "none";
            this._pitchWheel.removeWheel();
            this._exitWheel.removeWheel();
            if (condition === "graphicsblocks") {
                this._blockLabelsWheel.removeWheel();
            }
        };
        if (this._exitWheel.navItems.length > 1) {
            this._exitWheel.navItems[1].navigateFunction =
                this._exitWheel.navItems[0].navigateFunction;
        }

        const __enterArgValue = () => {
            this.blockValue =
                this._pitchWheel.navItems[this._pitchWheel.selectedNavItemIndex].title;
            this.docById("wheelnav-_exitWheel-title-1").children[0].textContent = this.blockValue;
            lastIndex = this._pitchWheel.selectedNavItemIndex; // Update lastIndex

            __selectionChanged(true);
        };

        let labelLength;
        if (condition === "graphicsblocks") {
            if (blockLabel === "forward" || blockLabel === "back") {
                labelLength = forwardBackLabel.length;
            } else if (blockLabel === "right" || blockLabel === "left") {
                labelLength = leftRightLabel.length;
            } else if (blockLabel === "setheading") {
                labelLength = setHeadingLabel.length;
            } else if (blockLabel === "setpensize") {
                labelLength = setPenSizeLabel.length;
            } else {
                labelLength = setLabel.length;
            }
        } else if (condition === "synthsblocks") {
            labelLength = valueLabel.length;
        }

        for (let i = 0; i < labelLength; i++) {
            this._pitchWheel.navItems[i].navigateFunction = __enterArgValue;
        }

        let __selectionChanged = async updatingArgs => {
            let thisBlockName = "hertz";
            let label, newBlock;
            if (condition === "graphicsblocks") {
                label =
                    this._blockLabelsWheel.navItems[this._blockLabelsWheel.selectedNavItemIndex]
                        .title;
                let i = blockLabelsGraphics.indexOf(label);
                if (i === -1) {
                    i = blockLabelsPen.indexOf(label);
                    if (i !== -1) {
                        thisBlockName = blockNamesPen[i];
                    }
                } else {
                    thisBlockName = blockNamesGraphics[i];
                }
            }

            if (updatingArgs === undefined) {
                newBlock = this.activity.blocks.blockList.length;
                this.activity.blocks.loadNewBlocks([
                    [0, thisBlockName, 0, 0, [null, 1, null]],
                    [1, ["number", { value: parseInt(this.blockValue, 10) }], 0, 0, [0]]
                ]);

                await this._deps.delayExecution(500);
                this._blockReplace(thisBlock, newBlock);
                this.columnBlocksMap[blockIndex][0] = newBlock;
                thisBlock = newBlock;
                this._createMatrixGraphicsPieSubmenu(blockIndex, condition, newBlock);
            } else {
                // Just updating a block arg value
                const currentBlock = this.activity.blocks.blockList[thisBlock];
                this._updateBlockArgValue(currentBlock, 1, this.blockValue);
            }

            // Update the stored values for this node.
            this.rowLabels[blockIndex] = thisBlockName;
            this.rowArgs[blockIndex] = parseInt(this.blockValue, 10);

            // Update the cell label.
            let cell = this._headcols[blockIndex];
            const iconSize = PhraseMaker.ICONSIZE * (window.innerWidth / 1200);
            if (PhraseMakerUtils.MATRIXSYNTHS.includes(this.rowLabels[blockIndex])) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/synth2.svg";
                img.title = this._(this.rowLabels[blockIndex]);
                img.alt = this._(this.rowLabels[blockIndex]);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[blockIndex])) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/mouse.svg";
                img.title = this._(this.rowLabels[blockIndex]);
                img.alt = this._(this.rowLabels[blockIndex]);
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                img.setAttribute("vertical-align", "middle");
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            }

            cell = this._labelcols[blockIndex];
            if (PhraseMakerUtils.MATRIXSYNTHS.includes(this.rowLabels[blockIndex])) {
                cell.textContent = this.rowArgs[blockIndex];
                cell.style.fontSize = Math.floor(this._cellScale * 14) + "px";
            } else if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[blockIndex])) {
                blockLabel =
                    this.activity.blocks.protoBlockDict[this.rowLabels[blockIndex]][
                        "staticLabels"
                    ][0];
                cell.textContent = "";
                cell.appendChild(document.createTextNode(blockLabel));
                cell.appendChild(document.createElement("br"));
                cell.appendChild(document.createTextNode(this.rowArgs[blockIndex]));
                cell.style.fontSize = Math.floor(this._cellScale * 12) + "px";
            }

            /*
            let noteStored = null;
            if (condition === "graphicsblocks") {
                noteStored = this.rowLabels[blockIndex] + ": " + this.rowArgs[blockIndex];
            } else if (condition === "synthsblocks") {
                noteStored = this.rowArgs[blockIndex];
            }
            */
            this._noteStored[blockIndex] =
                this.rowLabels[blockIndex] + ": " + this.rowArgs[blockIndex];
        };

        if (condition === "graphicsblocks") {
            if (blockLabel === "forward" || blockLabel === "back") {
                for (let i = 0; i < blockLabelsGraphics.length; i++) {
                    this._blockLabelsWheel.navItems[i].navigateFunction = __selectionChanged;
                }
            } else if (blockLabel === "right" || blockLabel === "left") {
                for (let i = 0; i < blockLabelsGraphics.length; i++) {
                    this._blockLabelsWheel.navItems[i].navigateFunction = __selectionChanged;
                }
            } else if (blockLabel === "setheading") {
                for (let i = 0; i < blockLabelsGraphics.length; i++) {
                    this._blockLabelsWheel.navItems[i].navigateFunction = __selectionChanged;
                }
            } else if (blockLabel === "setpensize") {
                for (let i = 0; i < blockLabelsPen.length; i++) {
                    this._blockLabelsWheel.navItems[i].navigateFunction = __selectionChanged;
                }
            } else {
                for (let i = 0; i < blockLabelsPen.length; i++) {
                    this._blockLabelsWheel.navItems[i].navigateFunction = __selectionChanged;
                }
            }
        }
        if (lastIndex !== null && this._pitchWheel.navItems[lastIndex]) {
            this._pitchWheel.navigateWheel(lastIndex);
        }
    }

    /**
     * Creates a pie submenu for modifying column blocks based on the provided condition.
     * @param {string | number} index - The index of the column block.
     * @param {string} condition - The condition specifying the type of block ('pitchblocks' or 'drumblocks').
     * @param {boolean} sortedClose - Determines if the menu is sorted and closed.
     */
    _createColumnPieSubmenu(index, condition, sortedClose) {
        index = parseInt(index, 10);
        this.docById("wheelDivptm").textContent = "";
        this.docById("wheelDivptm").style.display = "";

        const accidentals = ["𝄪", "♯", "♮", "♭", "𝄫"];
        let noteLabels = ["ti", "la", "sol", "fa", "mi", "re", "do"];
        const drumLabels = [];
        let label;
        for (let i = 0; i < this._deps.DRUMS.length; i++) {
            label = this._(this._deps.DRUMS[i]);
            drumLabels.push(label);
        }

        let categories;
        const colors = [];
        if (condition === "drumblocks") {
            noteLabels = drumLabels;
            categories = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2];

            const COLORS = this.platformColor.piemenuVoicesColors;
            for (let i = 0; i < drumLabels.length; i++) {
                colors.push(COLORS[categories[i] % COLORS.length]);
            }
        }

        if (condition === "drumblocks") {
            this._pitchWheel = new this.wheelnav("wheelDivptm", null, 1200, 1200);
        } else {
            this._pitchWheel = new this.wheelnav("wheelDivptm", null, 600, 600);
        }

        // this._pitchWheel = new this.wheelnav('wheelDivptm', null, 600, 600);
        this._exitWheel = new this.wheelnav("_exitWheel", this._pitchWheel.raphael);
        if (condition === "pitchblocks") {
            this._accidentalsWheel = new this.wheelnav(
                "_accidentalsWheel",
                this._pitchWheel.raphael
            );
            this._octavesWheel = new this.wheelnav("_octavesWheel", this._pitchWheel.raphael);
        }

        this.wheelnav.cssMode = true;

        this._pitchWheel.keynavigateEnabled = false;
        this._pitchWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._pitchWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        if (condition === "pitchblocks") {
            this._pitchWheel.colors = this.platformColor.pitchWheelcolors;
            this._pitchWheel.slicePathCustom.minRadiusPercent = 0.2;
            this._pitchWheel.slicePathCustom.maxRadiusPercent = 0.5;
        } else if (condition === "drumblocks") {
            this._pitchWheel.titleRotateAngle = 0;
            this._pitchWheel.colors = colors;
            this._pitchWheel.slicePathCustom.minRadiusPercent = 0.2;
            this._pitchWheel.slicePathCustom.maxRadiusPercent = 1;
        }

        this._pitchWheel.sliceSelectedPathCustom = this._pitchWheel.slicePathCustom;
        this._pitchWheel.sliceInitPathCustom = this._pitchWheel.slicePathCustom;

        this._pitchWheel.animatetime = 0; // 300;
        this._pitchWheel.createWheel(noteLabels);

        this._exitWheel.colors = this.platformColor.exitWheelcolors;
        this._exitWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._exitWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
        this._exitWheel.slicePathCustom.maxRadiusPercent = 0.25;
        this._exitWheel.sliceSelectedPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.sliceInitPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.clickModeRotate = false;
        this._exitWheel.createWheel(["×", " "]);
        this._configureExitWheel(this._exitWheel);

        const accidentalLabels = [];
        let octaveLabels = [];
        let block, noteValue, octaveValue, accidentalsValue;

        if (condition === "pitchblocks") {
            this._accidentalsWheel.colors = this.platformColor.accidentalsWheelcolors;
            this._accidentalsWheel.slicePathFunction = this.slicePath().DonutSlice;
            this._accidentalsWheel.slicePathCustom = this._deps
                .slicePath()
                .DonutSliceCustomization();
            this._accidentalsWheel.slicePathCustom.minRadiusPercent = 0.5;
            this._accidentalsWheel.slicePathCustom.maxRadiusPercent = 0.75;
            this._accidentalsWheel.sliceSelectedPathCustom = this._accidentalsWheel.slicePathCustom;
            this._accidentalsWheel.sliceInitPathCustom = this._accidentalsWheel.slicePathCustom;

            for (let i = 0; i < accidentals.length; i++) {
                accidentalLabels.push(accidentals[i]);
            }

            for (let i = 0; i < 9; i++) {
                accidentalLabels.push(null);
                this._accidentalsWheel.colors.push(this.platformColor.accidentalsWheelcolorspush);
            }

            this._accidentalsWheel.animatetime = 0; // 300;
            this._accidentalsWheel.createWheel(accidentalLabels);
            this._accidentalsWheel.setTooltips([
                this._("double sharp"),
                this._("sharp"),
                this._("natural"),
                this._("flat"),
                this._("double flat")
            ]);

            this._octavesWheel.colors = this.platformColor.octavesWheelcolors;
            this._octavesWheel.slicePathFunction = this.slicePath().DonutSlice;
            this._octavesWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
            this._octavesWheel.slicePathCustom.minRadiusPercent = 0.75;
            this._octavesWheel.slicePathCustom.maxRadiusPercent = 0.95;
            this._octavesWheel.sliceSelectedPathCustom = this._octavesWheel.slicePathCustom;
            this._octavesWheel.sliceInitPathCustom = this._octavesWheel.slicePathCustom;
            octaveLabels = [
                "8",
                "7",
                "6",
                "5",
                "4",
                "3",
                "2",
                "1",
                null,
                null,
                null,
                null,
                null,
                null
            ];
            this._octavesWheel.animatetime = 0; // 300;
            this._octavesWheel.createWheel(octaveLabels);
        }

        let labelRect = null;
        if (this._labelcols && this._labelcols[index]) {
            labelRect = this._labelcols[index].getBoundingClientRect();
        }
        let x = labelRect ? labelRect.x : 0;
        let y = labelRect ? labelRect.y : 0;

        // If the coordinates are 0,0, fallback to addnotes button rect
        if (x === 0 && y === 0) {
            const addnotes = this.docById("addnotes");
            if (addnotes) {
                const addnotesRect = addnotes.getBoundingClientRect();
                x = addnotesRect.x;
                y = addnotesRect.y;
            }
        }

        this._setupWheelDiv(
            300,
            Math.min(
                this.activity.canvas.width / this.activity.turtleBlocksScale - 200,
                Math.max(0, x * this.activity.getStageScale())
            ),
            Math.min(
                this.activity.canvas.height / this.activity.turtleBlocksScale - 250,
                Math.max(0, y * this.activity.getStageScale())
            )
        );

        let hasBlock = false;
        if (!this._noteBlocks && index >= 0 && this.columnBlocksMap[index]) {
            block = this.columnBlocksMap[index][0];
            if (block !== undefined && this.activity.blocks.blockList[block]) {
                const conn1 = this.activity.blocks.blockList[block].connections[1];
                if (conn1 !== undefined && this.activity.blocks.blockList[conn1]) {
                    noteValue = this.activity.blocks.blockList[conn1].value;
                    hasBlock = true;
                }
            }
        }

        if (hasBlock) {
            if (condition === "pitchblocks") {
                let octaveValue = undefined;
                const blockObj = this.activity.blocks.blockList[block];
                const conn2 = blockObj.connections[2];
                if (conn2 !== undefined && this.activity.blocks.blockList[conn2]) {
                    octaveValue = this.activity.blocks.blockList[conn2].value;
                }
                accidentalsValue = 2;

                if (noteValue !== undefined) {
                    for (let i = 0; i < accidentals.length; i++) {
                        if (noteValue.includes(accidentals[i])) {
                            accidentalsValue = i;
                            noteValue = noteValue.slice(0, noteValue.indexOf(accidentals[i]));
                            break;
                        }
                    }
                }

                if (this._accidentalsWheel && this._accidentalsWheel.navItems) {
                    this._accidentalsWheel.navigateWheel(accidentalsValue);
                }
                if (
                    this._octavesWheel &&
                    this._octavesWheel.navItems &&
                    octaveValue !== undefined
                ) {
                    this._octavesWheel.navigateWheel(octaveLabels.indexOf(octaveValue.toString()));
                }
            }
            if (condition === "drumblocks") {
                const selectorEl = this._deps.docBySelector(
                    '.labelcol[alt="' + index + '__drumblocks"]'
                );
                if (selectorEl) {
                    this._pitchWheel.navigateWheel(noteLabels.indexOf(selectorEl.innerText));
                }
            } else if (noteValue !== undefined) {
                this._pitchWheel.navigateWheel(noteLabels.indexOf(noteValue));
            }
        }

        this._exitWheel.navItems[0].navigateFunction = () => {
            this.docById("wheelDivptm").style.display = "none";
            this._pitchWheel.removeWheel();
            this._exitWheel.removeWheel();
            if (condition === "pitchblocks") {
                this._accidentalsWheel.removeWheel();
                this._octavesWheel.removeWheel();
            }

            this.sorted = false;
            if (sortedClose === true) {
                this._sort();
            }
        };
        if (this._exitWheel.navItems.length > 1) {
            this._exitWheel.navItems[1].navigateFunction =
                this._exitWheel.navItems[0].navigateFunction;
        }

        const __selectionChanged = () => {
            if (
                this._pitchWheel.selectedNavItemIndex === null ||
                this._pitchWheel.selectedNavItemIndex === undefined
            ) {
                return;
            }
            let label = this._pitchWheel.navItems[this._pitchWheel.selectedNavItemIndex].title;
            const i = noteLabels.indexOf(label);
            let attr, flag, z;
            let noteLabelBlock;
            let octave, noteObj;

            if (condition === "pitchblocks") {
                attr =
                    this._accidentalsWheel.navItems[this._accidentalsWheel.selectedNavItemIndex]
                        .title;
                flag = false;
                if (attr !== "♮") {
                    label += attr;
                    flag = true;
                }
                // Allow sorting since sorted order might be lost
                this.sorted = false;
            }

            if (!this._noteBlocks) {
                const blockObj = this.activity.blocks.blockList[block];
                if (blockObj) {
                    noteLabelBlock = blockObj.connections[1];
                    const noteLabelBlockObj = this.activity.blocks.blockList[noteLabelBlock];
                    if (noteLabelBlockObj) {
                        noteLabelBlockObj.text.text = label;
                        noteLabelBlockObj.value = label;

                        z = noteLabelBlockObj.container.children.length - 1;
                        noteLabelBlockObj.container.setChildIndex(noteLabelBlockObj.text, z);
                        noteLabelBlockObj.updateCache();
                    }
                }
            }

            if (condition === "pitchblocks") {
                octave = Number(
                    this._octavesWheel.navItems[this._octavesWheel.selectedNavItemIndex].title
                );

                if (!this._noteBlocks && noteLabelBlock) {
                    const noteLabelBlockObj = this.activity.blocks.blockList[noteLabelBlock];
                    if (noteLabelBlockObj && noteLabelBlockObj.blocks) {
                        noteLabelBlockObj.blocks.setPitchOctave(
                            noteLabelBlockObj.connections[0],
                            octave
                        );
                    }
                }

                noteObj = [label, octave];
                if (flag) {
                    noteObj = this._deps.getNote(
                        label,
                        octave,
                        0,
                        this.activity.turtles.ithTurtle(0).singer.keySignature,
                        false,
                        null,
                        this.activity.errorMsg,
                        this.activity.logo.synth.inTemperament
                    );
                }
                this.rowLabels[index] = noteObj[0];
                this.rowArgs[index] = noteObj[1];
            } else if (condition === "drumblocks") {
                this.rowLabels[index] = label;
            }

            this._repaintRowCells(index, condition);
        };

        const __pitchPreview = () => {
            let label = this._pitchWheel.navItems[this._pitchWheel.selectedNavItemIndex].title;
            let timeout = 0;
            let attr, octave, obj, tur;
            if (condition === "pitchblocks") {
                attr =
                    this._accidentalsWheel.navItems[this._accidentalsWheel.selectedNavItemIndex]
                        .title;
                if (attr !== "♮") {
                    label += attr;
                }
                octave = Number(
                    this._octavesWheel.navItems[this._octavesWheel.selectedNavItemIndex].title
                );
                obj = this._deps.getNote(
                    label,
                    octave,
                    0,
                    this.activity.turtles.ithTurtle(0).singer.keySignature,
                    false,
                    null,
                    this.activity.errorMsg,
                    this.activity.logo.synth.inTemperament
                );
                obj[0] = obj[0].replace(SHARP, "#").replace(FLAT, "b");
                this.activity.logo.synth.setMasterVolume(PREVIEWVOLUME);
                this._deps.Singer.setSynthVolume(
                    this.activity.logo,
                    0,
                    DEFAULTVOICE,
                    PREVIEWVOLUME
                );
                this.activity.logo.synth.trigger(
                    0,
                    [obj[0] + obj[1]],
                    1 / 8,
                    DEFAULTVOICE,
                    null,
                    null
                );
            } else if (condition === "drumblocks") {
                tur = this.activity.turtles.ithTurtle(0);

                if (
                    tur.singer.instrumentNames.length === 0 ||
                    !tur.singer.instrumentNames.includes(label)
                ) {
                    tur.singer.instrumentNames.push(label);
                    if (label === DEFAULTVOICE) {
                        this.activity.logo.synth.createDefaultSynth(0);
                    }

                    this.activity.logo.synth.loadSynth(0, label);
                    // give the synth time to load
                    timeout = 500;
                } else {
                    timeout = 0;
                }

                this._clearManagedTimeout(this._previewTimeout);
                this._previewTimeout = this._setManagedTimeout(() => {
                    this._previewTimeout = null;
                    this.activity.logo.synth.setMasterVolume(DEFAULTVOLUME);
                    this._deps.Singer.setSynthVolume(this.activity.logo, 0, label, DEFAULTVOLUME);
                    this.activity.logo.synth.trigger(0, "G4", 1 / 4, label, null, null, false);
                    this.activity.logo.synth.start();
                }, timeout);
            }
            __selectionChanged();
        };

        for (let i = 0; i < noteLabels.length; i++) {
            this._pitchWheel.navItems[i].navigateFunction = __pitchPreview;
        }
        if (condition === "pitchblocks") {
            for (let i = 0; i < accidentals.length; i++) {
                this._accidentalsWheel.navItems[i].navigateFunction = __pitchPreview;
            }

            for (let i = 0; i < 8; i++) {
                this._octavesWheel.navItems[i].navigateFunction = __pitchPreview;
            }
        }
    }

    /**
     * Replaces an old block with a new block, updating connections and refreshing the canvas.
     * @param {string} oldblk - The ID of the old block to be replaced.
     * @param {string} newblk - The ID of the new block to replace the old block.
     */
    _blockReplace(oldblk, newblk) {
        // Find the connections from the old block
        const c0 = this.activity.blocks.blockList[oldblk].connections[0];
        const c1 = this._deps.last(this.activity.blocks.blockList[oldblk].connections);

        // Connect the new block
        this.activity.blocks.blockList[newblk].connections[0] = c0;
        this.activity.blocks.blockList[newblk].connections[
            this.activity.blocks.blockList[newblk].connections.length - 1
        ] = c1;

        if (c0 !== null) {
            for (let i = 0; i < this.activity.blocks.blockList[c0].connections.length; i++) {
                if (this.activity.blocks.blockList[c0].connections[i] === oldblk) {
                    this.activity.blocks.blockList[c0].connections[i] = newblk;
                    break;
                }
            }

            // Look for a containing clamp, which may need to be resized.
            let blockAbove = c0;
            while (blockAbove !== this.blockNo) {
                if (this.activity.blocks.blockList[blockAbove].isClampBlock()) {
                    this.activity.blocks.clampBlocksToCheck.push([blockAbove, 0]);
                }

                blockAbove = this.activity.blocks.blockList[blockAbove].connections[0];
            }

            this.activity.blocks.clampBlocksToCheck.push([this.blockNo, 0]);
        }

        if (c1 !== null) {
            for (let i = 0; i < this.activity.blocks.blockList[c1].connections.length; i++) {
                if (this.activity.blocks.blockList[c1].connections[i] === oldblk) {
                    this.activity.blocks.blockList[c1].connections[i] = newblk;
                    break;
                }
            }
        }

        // Refresh the dock positions
        this.activity.blocks.adjustDocks(c0, true);

        // Send the old block to the trash
        this.activity.blocks.blockList[oldblk].connections[0] = null;
        this.activity.blocks.blockList[oldblk].connections[
            this.activity.blocks.blockList[oldblk].connections.length - 1
        ] = null;
        this.activity.blocks.sendStackToTrash(this.activity.blocks.blockList[oldblk]);

        this.activity.refreshCanvas();
    }

    /**
     * Adds a notes block between specified blocks, updating connections and refreshing the canvas.
     * @param {string} aboveBlock - The ID of the block above the new notes block.
     * @param {string} block - The ID of the new notes block to be added.
     * @param {boolean} topBlock - Determines if the new block is added on top (true) or below (false).
     */
    _addNotesBlockBetween(aboveBlock, block, topBlock) {
        let belowBlock;
        if (topBlock) {
            belowBlock = this.activity.blocks.blockList[aboveBlock].connections[1];
            this.activity.blocks.blockList[aboveBlock].connections[1] = block;
        } else {
            belowBlock = this._deps.last(this.activity.blocks.blockList[aboveBlock].connections);
            this.activity.blocks.blockList[aboveBlock].connections[
                this.activity.blocks.blockList[aboveBlock].connections.length - 1
            ] = block;
        }

        this.activity.blocks.blockList[belowBlock].connections[0] = block;
        this.activity.blocks.blockList[block].connections[0] = aboveBlock;
        this.activity.blocks.blockList[block].connections[
            this.activity.blocks.blockList[block].connections.length - 1
        ] = belowBlock;
        this.activity.blocks.adjustDocks(this.blockNo, true);
        this.activity.blocks.clampBlocksToCheck.push([this.blockNo, 0]);
        this.activity.refreshCanvas();
    }

    /**
     * Generates a data URI from the provided file content.
     * @param {string} file - The file content to be converted into a data URI.
     * @returns {string} The data URI representing the file content.
     */
    _generateDataURI(file) {
        return PhraseMakerUtils.generateDataURI(file);
    }

    /**
     * The frequency a pitch or Hertz row plays at, in the current temperament. D♯ and E♭, the
     * same pitch in 12 EDO, are two different ones in 19 or 31 EDO and in meantone.
     * @param {number} i - The row index.
     * @returns {number} The frequency in Hertz.
     */
    _rowFrequency(i) {
        if (PhraseMakerUtils.MATRIXSYNTHS.includes(this.rowLabels[i])) {
            return Number(this.rowArgs[i]);
        }

        const synth = this.activity.logo.synth;
        const keySignature = this.activity.turtles.ithTurtle(0).singer.keySignature;
        if (!this._deps.isCustomTemperament(synth.inTemperament)) {
            return this._deps.noteToFrequency(
                this._noteStored[i],
                keySignature,
                synth.inTemperament
            );
        }

        const hertz = synth.getCustomFrequency(this._noteStored[i], synth.inTemperament);
        // A name the custom temperament doesn't have is placed where 12 EDO puts it.
        return Number.isFinite(hertz)
            ? hertz
            : this._deps.noteToFrequency(this._noteStored[i], keySignature);
    }

    /**
     * Sorts the row labels based on frequency and updates internal data structures accordingly.
     */
    _sort() {
        if (this.sorted) {
            return;
        }

        // Keep track of marked cells.
        this._markedColsInRow = [];
        let thisRow, row, n, cell;
        for (let r = 0; r < this.rowLabels.length; r++) {
            thisRow = [];
            row = this._rows[r];
            n = row.cells.length;
            for (let i = 0; i < n; i++) {
                cell = row.cells[i];
                if (cell.style.backgroundColor === "black") {
                    thisRow.push(i);
                }
            }
            this._markedColsInRow.push(thisRow);
        }

        // create a 'Set' object that contains only unique values
        const uniqueFrequencies = new Set();
        const sortableList = [];
        const rowsWeSkipped = [];
        let drumName;
        // Make a list to sort, skipping drums and graphics.
        // frequency;label;arg;row index
        for (let i = 0; i < this.rowLabels.length; i++) {
            if (this.rowLabels[i].toLowerCase() === "rest") {
                continue;
            }

            drumName = this._deps.getDrumName(this.rowLabels[i]);
            if (drumName !== null) {
                continue;
            } else if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i])) {
                continue;
            } else if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])) {
                continue;
            }

            // We want to sort based on frequency, so we convert all notes to frequency.
            const frequencyKey = this._rowFrequency(i);
            if (!uniqueFrequencies.has(frequencyKey)) {
                sortableList.push([
                    frequencyKey,
                    this.rowLabels[i],
                    this.rowArgs[i],
                    i,
                    this._noteStored[i]
                ]);

                uniqueFrequencies.add(frequencyKey);
            } else {
                // We need to track the rows we skip in case any cells should be marked.
                rowsWeSkipped.push([[...uniqueFrequencies].indexOf(frequencyKey), i]);
            }
        }

        // Add the rows we skipped when capturing marked columns.
        for (let i = 0; i < rowsWeSkipped.length; i++) {
            const targetSortableIdx = rowsWeSkipped[i][0];
            const skippedRowIdx = rowsWeSkipped[i][1];
            const targetRowIdx = sortableList[targetSortableIdx]?.[3];

            if (
                targetRowIdx !== undefined &&
                this._markedColsInRow[skippedRowIdx] &&
                this._markedColsInRow[targetRowIdx]
            ) {
                for (const colIdx of this._markedColsInRow[skippedRowIdx]) {
                    if (!this._markedColsInRow[targetRowIdx].includes(colIdx)) {
                        this._markedColsInRow[targetRowIdx].push(colIdx);
                    }
                }
            }
        }

        // Add the stuff we didn't sort.
        for (let i = 0; i < this.rowLabels.length; i++) {
            drumName = this._deps.getDrumName(this.rowLabels[i]);
            if (drumName !== null) {
                sortableList.push([
                    -1 * i,
                    this.rowLabels[i],
                    this.rowArgs[i],
                    i,
                    this._noteStored[i]
                ]);
            }
        }

        let gi;
        for (let i = 0; i < this.rowLabels.length; i++) {
            if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i])) {
                gi = PhraseMakerUtils.MATRIXGRAPHICS.indexOf(this.rowLabels[i]) + 100;
                sortableList.push([
                    -gi,
                    this.rowLabels[i],
                    this.rowArgs[i],
                    i,
                    this._noteStored[i]
                ]);
            } else if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])) {
                gi = PhraseMakerUtils.MATRIXGRAPHICS2.indexOf(this.rowLabels[i]) + 200;
                sortableList.push([
                    -gi,
                    this.rowLabels[i],
                    this.rowArgs[i],
                    i,
                    this._noteStored[i]
                ]);
            }
        }

        let sortedList = sortableList.sort((a, b) => {
            return a[0] - b[0];
        });

        // Reverse since we start from the top of the table.
        sortedList = sortedList.reverse();

        this.rowLabels = [];
        this.rowArgs = [];
        this._sortedRowMap = [];

        // Build a table to map back to original order.
        this._rowMapper = [];
        for (let i = 0; i < sortedList.length; i++) {
            this._rowMapper.push(sortedList[i][3]);
        }
        const newColumnBlockMap = [];
        for (let i = 0; i < this._rowMapper.length; i++) {
            newColumnBlockMap.push(this.columnBlocksMap[this._rowMapper[i]]);
        }
        this.columnBlocksMap = newColumnBlockMap;
        let obj;
        for (let i = 0; i < sortedList.length; i++) {
            obj = sortedList[i];

            this._rowMap[obj[3]] = i;
            this._noteStored[i] = obj[4];

            if (i === 0) {
                this._sortedRowMap.push(0);
            } else {
                this._sortedRowMap.push(this._deps.last(this._sortedRowMap) + 1);
                this.stylePhraseMaker();
            }

            this.rowLabels.push(obj[1]);
            this.rowArgs.push(Array.isArray(obj[2]) ? obj[2] : Number(obj[2]));
        }

        this._matrixHasTuplets = false; // Force regeneration of tuplet rows.
        this.sorted = true;
        this.init(this.activity);
        this.sorted = true;

        let tupletParam;
        for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
            switch (this.activity.logo.tupletRhythms[i][0]) {
                case "simple":
                case "notes":
                    tupletParam = [
                        this.activity.logo.tupletParams[this.activity.logo.tupletRhythms[i][1]]
                    ];
                    tupletParam.push([]);
                    for (let j = 2; j < this.activity.logo.tupletRhythms[i].length; j++) {
                        tupletParam[1].push(this.activity.logo.tupletRhythms[i][j]);
                    }

                    this.addTuplet(tupletParam);
                    break;
                default:
                    this.addNotes(
                        this.activity.logo.tupletRhythms[i][1],
                        this.activity.logo.tupletRhythms[i][2]
                    );
                    break;
            }
        }

        this.makeClickable();
    }

    /**
     * Opens a new window to export the Music Matrix as an HTML table with formatted content.
     * Adds table headers and cell contents based on the current state of the Music Matrix.
     */
    _export() {
        const exportWindow = window.open("");
        if (!exportWindow) {
            this.activity.errorMsg(
                this._(
                    "Could not open export window. This is often caused by a browser pop-up blocker — check your settings and try again."
                )
            );
            return;
        }
        const exportDocument = exportWindow.document;

        const title = exportDocument.createElement("title");
        title.textContent = this._("Music Matrix");
        exportDocument.head.appendChild(title);

        const w = exportDocument.createElement("H3");
        w.textContent = this._("Music Matrix");

        exportDocument.body.appendChild(w);

        const x = exportDocument.createElement("TABLE");
        x.setAttribute("id", "exportTable");
        x.style.textAlign = "center";

        exportDocument.body.appendChild(x);

        const exportTable = exportDocument.getElementById("exportTable");

        const header = exportTable.createTHead();

        let exportLabel, exportRow, drumName, blockLabel, exportCell;
        let noteValueRow, col;
        for (let i = 0; i < this.rowLabels.length; i++) {
            exportRow = header.insertRow();
            // Add the row label...
            exportLabel = exportRow.insertCell();

            drumName = this._deps.getDrumName(this.rowLabels[i]);
            if (drumName !== null) {
                exportLabel.textContent = this._(drumName);
                exportLabel.style.fontSize = Math.floor(this._cellScale * 14) + "px";
            } else if (this.rowLabels[i].slice(0, 4) === "http") {
                exportLabel.textContent = this.rowLabels[i];
                exportLabel.style.fontSize = Math.floor(this._cellScale * 14) + "px";
            } else if (PhraseMakerUtils.MATRIXSYNTHS.includes(this.rowLabels[i])) {
                exportLabel.textContent = this.rowArgs[i];
                exportLabel.style.fontSize = Math.floor(this._cellScale * 14) + "px";
            } else if (PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i])) {
                blockLabel =
                    this.activity.blocks.protoBlockDict[this.rowLabels[i]]["staticLabels"][0];
                exportLabel.textContent = "";
                exportLabel.appendChild(exportDocument.createTextNode(blockLabel));
                exportLabel.appendChild(exportDocument.createElement("br"));
                exportLabel.appendChild(exportDocument.createTextNode(this.rowArgs[i]));
                exportLabel.style.fontSize = Math.floor(this._cellScale * 12) + "px";
            } else if (PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])) {
                blockLabel =
                    this.activity.blocks.protoBlockDict[this.rowLabels[i]]["staticLabels"][0];
                exportLabel.textContent = "";
                exportLabel.appendChild(exportDocument.createTextNode(blockLabel));
                exportLabel.appendChild(exportDocument.createElement("br"));
                exportLabel.appendChild(
                    exportDocument.createTextNode(`${this.rowArgs[i][0]} ${this.rowArgs[i][1]}`)
                );
                exportLabel.style.fontSize = Math.floor(this._cellScale * 12) + "px";
            } else {
                if (this._deps.noteIsSolfege(this.rowLabels[i])) {
                    exportLabel.textContent = "";
                    exportLabel.appendChild(
                        exportDocument.createTextNode(this._deps.i18nSolfege(this.rowLabels[i]))
                    );
                    const subTitle1 = exportDocument.createElement("sub");
                    subTitle1.textContent = this.rowArgs[i].toString();
                    exportLabel.appendChild(subTitle1);
                } else {
                    exportLabel.textContent = "";
                    exportLabel.appendChild(exportDocument.createTextNode(this.rowLabels[i]));
                    const subTitle2 = exportDocument.createElement("sub");
                    subTitle2.textContent = this.rowArgs[i].toString();
                    exportLabel.appendChild(subTitle2);
                }
            }

            // Add then the note cells.
            for (let j = 0, col; (col = this._rows[i].cells[j]); j++) {
                exportCell = exportRow.insertCell();
                exportCell.style.backgroundColor = col.style.backgroundColor;
                exportCell.textContent = "";
                Array.from(col.childNodes).forEach(child =>
                    exportCell.appendChild(child.cloneNode(true))
                );
                exportCell.width = col.width;
                if (exportCell.width === "") {
                    exportCell.width = col.style.width;
                }
                exportCell.colSpan = col.colSpan;
                exportCell.style.minWidth = col.style.width;
                exportCell.style.maxWidth = col.style.width;
                exportCell.height = 30 + "px";
                exportCell.style.fontSize = 14 + "px";
                exportCell.style.padding = 1 + "px";
            }
        }

        if (this._matrixHasTuplets) {
            // Add the tuplet note value row.
            exportRow = header.insertRow();
            exportLabel = exportRow.insertCell();
            exportLabel.textContent = this._("note value");
            noteValueRow = this._tupletNoteValueRow;
            for (let i = 0; i < noteValueRow.cells.length; i++) {
                exportCell = exportRow.insertCell();
                col = noteValueRow.cells[i];
                exportCell.style.backgroundColor = col.style.backgroundColor;
                exportCell.textContent = "";
                Array.from(col.childNodes).forEach(child =>
                    exportCell.appendChild(child.cloneNode(true))
                );
                exportCell.width = col.width;
                if (exportCell.width === "") {
                    exportCell.width = col.style.width;
                }
                exportCell.colSpan = col.colSpan;
                exportCell.style.minWidth = col.style.width;
                exportCell.style.maxWidth = col.style.width;
                exportCell.style.fontSize = 14 + "px";
                exportCell.style.padding = 1 + "px";
            }

            // Add the tuplet value row.
            exportRow = header.insertRow();
            exportLabel = exportRow.insertCell();
            exportLabel.textContent = this._("tuplet value");
            noteValueRow = this._tupletValueRow;
            for (let i = 0; i < noteValueRow.cells.length; i++) {
                exportCell = exportRow.insertCell();
                col = noteValueRow.cells[i];
                exportCell.style.backgroundColor = col.style.backgroundColor;
                exportCell.textContent = "";
                Array.from(col.childNodes).forEach(child =>
                    exportCell.appendChild(child.cloneNode(true))
                );
                exportCell.width = col.width;
                if (exportCell.width === "") {
                    exportCell.width = col.style.width;
                }
                exportCell.colSpan = col.colSpan;
                exportCell.style.minWidth = col.style.width;
                exportCell.style.maxWidth = col.style.width;
                exportCell.style.fontSize = 14 + "px";
                exportCell.style.padding = 1 + "px";
            }
        }

        // Add the note value row.
        exportRow = header.insertRow();
        exportLabel = exportRow.insertCell();
        exportLabel.textContent = this._("note value");
        noteValueRow = this._noteValueRow;
        for (let i = 0; i < noteValueRow.cells.length; i++) {
            exportCell = exportRow.insertCell();
            col = noteValueRow.cells[i];
            exportCell.style.backgroundColor = col.style.backgroundColor;
            exportCell.textContent = "";
            Array.from(col.childNodes).forEach(child =>
                exportCell.appendChild(child.cloneNode(true))
            );
            exportCell.width = col.width;
            if (exportCell.width === "") {
                exportCell.width = col.style.width;
            }
            exportCell.colSpan = col.colSpan;
            exportCell.style.minWidth = col.style.width;
            exportCell.style.maxWidth = col.style.width;
            exportCell.style.fontSize = 14 + "px";
            exportCell.style.padding = 1 + "px";
        }

        const saveDocument = exportDocument;
        const uriData = saveDocument.documentElement.outerHTML;
        exportDocument.body.appendChild(exportDocument.createElement("br"));
        const downloadLink = exportDocument.createElement("a");
        downloadLink.id = "downloadb1";
        downloadLink.style.cssText =
            "background: #C374E9; border-radius: 5%; padding: 0.3em; text-decoration: none; margin: 0.5em; color: white;";
        downloadLink.setAttribute("download", "");
        downloadLink.textContent = this._("Download Matrix");
        exportDocument.body.appendChild(downloadLink);
        exportDocument.getElementById("downloadb1").download = "MusicMatrix";
        exportDocument.getElementById("downloadb1").href = this._generateDataURI(uriData);
        exportDocument.close();
    }

    // Deprecated
    /**
     * Deprecated: Converts a note to its solfege representation.
     * @param {string} note - The note to be converted.
     * @param {number} index - The index of the note in the rowLabels array.
     * @deprecated This method is no longer recommended for use.
     */
    note2Solfege(note, index) {
        let octave, newNote;
        if (!["♭", "♯"].includes(note[1])) {
            octave = note[1];
            newNote = this._deps.SOLFEGECONVERSIONTABLE[note[0]];
        } else {
            octave = note[2];
            newNote = this._deps.SOLFEGECONVERSIONTABLE[note.slice(0, 2)];
        }
        this.rowLabels[index] = newNote;
        this.rowArgs[index] = octave;
    }

    /**
     * Adds a tuplet to the Music Matrix based on provided parameters.
     * The tuplet consists of a specified interval and a list of notes.
     * @param {Array} param - An array containing the parameters of the tuplet:
     *   - param[0]: Array containing the interval of the tuplet as [numerator, denominator]
     *   - param[1]: Array containing the list of notes to be added to the tuplet
     */
    addTuplet(param) {
        // The first two parameters are the interval for the tuplet,
        // e.g., 1/4; the rest of the parameters are the list of notes
        // to be added to the tuplet, e.g., 1/8, 1/8, 1/8.

        const tupletTimeFactor = param[0][0] / param[0][1];
        const numberOfNotes = param[1].length;
        // Check if current bar position is at 0 (start of a measure)
        const isBarLine = this._currentMusicalTime < 0.001 && this._notesToPlay.length > 0;
        const barStyle = isBarLine ? "3px solid #555" : "1px solid #ccc";

        let totalNoteInterval = 0;
        // const ptmTable = this.docById("ptmTable");
        let lcd;
        for (let i = 0; i < numberOfNotes; i++) {
            if (i === 0) {
                lcd = param[1][0];
            } else {
                lcd = this._deps.LCD(lcd, param[1][i]);
            }

            totalNoteInterval += 32 / param[1][i];
        }

        let tupletValue = 0;
        for (let i = 0; i < numberOfNotes; i++) {
            if (param[1][i] > 0) {
                tupletValue += lcd / param[1][i];
            }
        }

        const noteValue = param[0][1] / param[0][0];
        // The tuplet is note value is calculated as #notes x note value
        let noteValueToDisplay = this._deps.calcNoteValueToDisplay(param[0][1], param[0][0]);
        let noteValueToDisplayAnchorTitle = null;

        if (noteValue > 12) {
            noteValueToDisplay = ".";
            noteValueToDisplayAnchorTitle = param[0][0] + "/" + param[0][1];
        }

        // Only n equal notes save as 1 / (n x value): a tuplet of six 1/16s and a 1/4 is not
        // seven equal notes, so its notes save with their own values.
        const evenTuplet = param[1].every(value => value === param[1][0]);

        // Set the cells to 'rest'
        for (let i = 0; i < numberOfNotes; i++) {
            // The tuplet time factor * percentage of the tuplet that
            // is dedicated to this note
            this._notesToPlay.push([["R"], (totalNoteInterval * param[0][1]) / (32 / param[1][i])]);
            this._outputAsTuplet.push(evenTuplet ? [numberOfNotes, noteValue] : [1, noteValue]);
        }

        // First, ensure that the matrix is set up for tuplets.
        let firstRow, labelCell, noteRow, valueRow, cell;
        if (!this._matrixHasTuplets) {
            firstRow = this._rows[0];

            // Load the labels
            labelCell = this._tupletNoteLabel;
            labelCell.textContent = this._("note value");
            labelCell.style.fontSize = this._cellScale * 75 + "%";
            labelCell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
            labelCell.style.width = Math.floor(2 * MATRIXSOLFEWIDTH * this._cellScale) + "px";
            labelCell.style.minWidth = labelCell.style.width;
            labelCell.style.maxWidth = labelCell.style.width;
            labelCell.style.backgroundColor = this.platformColor.labelColor;

            labelCell = this._tupletValueLabel;
            labelCell.textContent = this._("tuplet value");
            labelCell.style.fontSize = this._cellScale * 75 + "%";
            labelCell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
            labelCell.style.width = Math.floor(2 * MATRIXSOLFEWIDTH * this._cellScale) + "px";
            labelCell.style.minWidth = labelCell.style.width;
            labelCell.style.maxWidth = labelCell.style.width;
            labelCell.style.backgroundColor = this.platformColor.labelColor;

            // Fill in the columns in the tuplet note value row up to
            // where the tuplet begins.
            noteRow = this._tupletNoteValueRow;
            valueRow = this._tupletValueRow;
            for (let i = 0; i < firstRow.cells.length; i++) {
                cell = noteRow.insertCell();
                cell.style.backgroundColor = this.platformColor.tupletBackground;
                cell.style.width = firstRow.cells[i].style.width;
                cell.style.minWidth = firstRow.cells[i].style.minWidth;
                cell.style.maxWidth = firstRow.cells[i].style.maxWidth;
                cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";

                cell = valueRow.insertCell();
                cell.style.backgroundColor = this.platformColor.tupletBackground;
                cell.style.width = firstRow.cells[i].style.width;
                cell.style.minWidth = firstRow.cells[i].style.minWidth;
                cell.style.maxWidth = firstRow.cells[i].style.maxWidth;
                cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";
            }
        }

        // Now add the tuplet to the matrix.
        const tupletNoteValue = noteValue * tupletValue;
        let numerator, thisNoteValue, obj;
        let cellWidth, cellColor;
        let ptmRow, drumName;
        // Add the tuplet notes
        for (let i = 0; i < numberOfNotes; i++) {
            // Add the notes to the tuplet notes row too.
            // Add cell for tuplet note values
            noteRow = this._tupletNoteValueRow;
            cell = noteRow.insertCell(-1);
            numerator = 32 / param[1][i];
            thisNoteValue = 1 / (numerator / (totalNoteInterval / tupletTimeFactor));
            cell.style.backgroundColor = this.platformColor.tupletBackground;
            cell.style.width = this._noteWidth(thisNoteValue) + "px";
            cell.style.minWidth = cell.style.width;
            cell.style.maxWidth = cell.style.width;
            cell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
            cell.setAttribute("id", 1 / tupletNoteValue);
            cell.style.lineHeight = 60 + "%";
            cell.style.fontSize = this._cellScale * 75 + "%";
            cell.style.textAlign = "center";
            cell.style.borderLeft = i === 0 ? barStyle : "1px solid #ccc";
            obj = this._deps.toFraction(numerator / (totalNoteInterval / tupletTimeFactor));

            if (obj[1] < 13) {
                if (NOTESYMBOLS !== undefined && obj[1] in NOTESYMBOLS) {
                    cell.textContent = "";
                    cell.appendChild(document.createTextNode(obj[0]));
                    cell.appendChild(document.createElement("br"));
                    cell.appendChild(document.createTextNode("\u2014"));
                    cell.appendChild(document.createElement("br"));
                    cell.appendChild(document.createTextNode(obj[1]));
                    cell.appendChild(document.createElement("br"));
                    const img = document.createElement("img");
                    img.src = this._deps.NOTESYMBOLS[obj[1]];
                    img.setAttribute("height", (MATRIXSOLFEHEIGHT / 2) * this._cellScale);
                    cell.appendChild(img);
                } else {
                    cell.textContent = "";
                    cell.appendChild(document.createTextNode(obj[0]));
                    cell.appendChild(document.createElement("br"));
                    cell.appendChild(document.createTextNode("\u2014"));
                    cell.appendChild(document.createElement("br"));
                    cell.appendChild(document.createTextNode(obj[1]));
                    cell.appendChild(document.createElement("br"));
                    cell.appendChild(document.createElement("br"));
                }
            } else {
                cell.textContent = "";
            }

            cellWidth = cell.style.width;

            // Add the notes to the matrix a la addNote.
            for (let j = 0; j < this.rowLabels.length; j++) {
                // Depending on the row, we choose a different background color.
                if (
                    PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[j]) ||
                    PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[j])
                ) {
                    cellColor = this.platformColor.graphicsBackground;
                } else {
                    drumName = this._deps.getDrumName(this.rowLabels[j]);
                    if (drumName === null) {
                        cellColor = this.platformColor.pitchBackground;
                    } else {
                        cellColor = this.platformColor.drumBackground;
                    }
                }

                ptmRow = this._rows[j];
                cell = ptmRow.insertCell();

                cell.setAttribute("cellColor", cellColor);

                cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                // Using the alt attribute to store the note value: this note's share of the
                // tuplet, as the note value row shows it, not the same value for every note.
                cell.setAttribute("alt", 1 / thisNoteValue);
                cell.style.width = cellWidth;
                cell.style.minWidth = cell.style.width;
                cell.style.maxWidth = cell.style.width;
                cell.style.backgroundColor = cellColor;
                cell.style.borderLeft = i === 0 ? barStyle : "1px solid #ccc";

                cell.onmouseover = event => {
                    if (event.target.style.backgroundColor !== "black") {
                        event.target.style.backgroundColor = this.platformColor.selectorSelected;
                    }
                };

                cell.onmouseout = event => {
                    if (event.target.style.backgroundColor !== "black") {
                        event.target.style.backgroundColor = event.target.getAttribute("cellColor");
                    }
                };
            }
        }

        // Add the tuplet value as a span
        valueRow = this._tupletValueRow;
        cell = valueRow.insertCell();
        cell.colSpan = numberOfNotes;
        cell.style.fontSize = Math.floor(this._cellScale * 75) + "%";
        cell.style.lineHeight = 60 + "%";
        cell.style.width = this._noteWidth(noteValue) + "px";
        cell.style.minWidth = cell.style.width;
        cell.style.maxWidth = cell.style.width;
        cell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
        cell.style.textAlign = "center";
        cell.textContent = tupletValue;
        cell.style.backgroundColor = this.platformColor.tupletBackground;
        cell.style.borderLeft = barStyle;

        // And a span in the note value column too.
        const noteValueRow = this._noteValueRow;
        cell = noteValueRow.insertCell();
        cell.colSpan = numberOfNotes;
        cell.style.fontSize = Math.floor(this._cellScale * 75) + "%";
        cell.style.lineHeight = 60 + "%";
        cell.style.width = this._noteWidth(noteValue) + "px";
        cell.style.minWidth = cell.style.width;
        cell.style.maxWidth = cell.style.width;
        cell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
        cell.style.textAlign = "center";
        cell.textContent = "";
        if (noteValueToDisplayAnchorTitle !== null) {
            const anchor = document.createElement("a");
            anchor.href = "#";
            anchor.title = noteValueToDisplayAnchorTitle;
            anchor.textContent = noteValueToDisplay;
            cell.appendChild(anchor);
        } else {
            const parts = noteValueToDisplay.split("<br>");
            for (let k = 0; k < parts.length; k++) {
                let p = parts[k];
                if (p === "&mdash;") p = "\u2014";
                cell.appendChild(document.createTextNode(p));
                if (k < parts.length - 1) cell.appendChild(document.createElement("br"));
            }
        }
        cell.style.backgroundColor = this.platformColor.rhythmcellcolor;
        cell.style.borderLeft = barStyle;
        this._matrixHasTuplets = true;

        // Update time by the total span of the tuplet
        this._currentMusicalTime += tupletTimeFactor;

        // Reset if measure is full
        if (this._currentMusicalTime >= this._measureLimit - 0.001) {
            this._currentMusicalTime = 0;
        }
    }

    /**
     * Calculates the width of a note cell based on its note value.
     * @param {number} noteValue - The value of the note (e.g., 4 for quarter note, 8 for eighth note).
     * @returns {number} The calculated width of the note cell.
     */
    _noteWidth(noteValue) {
        return PhraseMakerUI.calculateNoteWidth(this, noteValue);
    }

    /**
     * Adds notes to the matrix, filling specified beats with cells representing the notes.
     * @param {number} numBeats - The number of beats to add notes for.
     * @param {number} noteValue - The value of the notes (e.g., 4 for quarter notes, 8 for eighth notes).
     */
    addNotes(numBeats, noteValue) {
        let noteValueToDisplay = this._deps.calcNoteValueToDisplay(noteValue, 1);
        let noteValueToDisplayAnchorTitle = null;

        if (noteValue > 12) {
            noteValueToDisplay = ".";
            noteValueToDisplayAnchorTitle = 1 + "/" + noteValue;
        }

        for (let i = 0; i < numBeats; i++) {
            this._notesToPlay.push([["R"], noteValue]);
            this._outputAsTuplet.push([numBeats, noteValue]);
        }

        const rowCount = this.rowLabels.length - this._rests;
        let drumName, row, cell, cellColor;
        for (let j = 0; j < numBeats; j++) {
            const noteDuration = 1 / noteValue;

            // Check if we are at the start of a new measure
            // Use a tiny epsilon (0.001) for float math safety
            const isBarLine =
                this._currentMusicalTime < 0.001 && (j > 0 || this._notesToPlay.length > numBeats);

            const barStyle = isBarLine ? "3px solid #555" : "1px solid #ccc";

            for (let i = 0; i < rowCount; i++) {
                // Depending on the row, we choose a different background color.
                if (
                    PhraseMakerUtils.MATRIXGRAPHICS.includes(this.rowLabels[i]) ||
                    PhraseMakerUtils.MATRIXGRAPHICS2.includes(this.rowLabels[i])
                ) {
                    cellColor = this.platformColor.graphicsBackground;
                } else {
                    drumName = this._deps.getDrumName(this.rowLabels[i]);
                    if (drumName === null) {
                        cellColor = this.platformColor.pitchBackground;
                    } else {
                        cellColor = this.platformColor.drumBackground;
                    }
                }

                // the buttons get add to the embedded table
                row = this._rows[i];
                cell = row.insertCell();

                cell.setAttribute("cellColor", cellColor);
                cell.style.borderRadius = "6px";
                cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.width = this._noteWidth(noteValue) + "px";
                cell.style.minWidth = cell.style.width;
                cell.style.maxWidth = cell.style.width;
                cell.style.backgroundColor = cellColor;
                cell.style.borderLeft = barStyle;
                // Using the alt attribute to store the note value
                cell.setAttribute("alt", 1 / noteValue);

                cell.addEventListener("mouseover", event => {
                    if (event.target.style.backgroundColor !== "black") {
                        event.target.style.backgroundColor = this.platformColor.selectorSelected;
                    }
                });

                cell.addEventListener("mouseout", event => {
                    if (event.target.style.backgroundColor !== "black") {
                        event.target.style.backgroundColor = event.target.getAttribute("cellColor");
                    }
                });
            }

            // Add a note value.
            row = this._noteValueRow;
            cell = row.insertCell();
            cell.style.width = this._noteWidth(noteValue) + "px";
            cell.style.minWidth = cell.style.width;
            cell.style.maxWidth = cell.style.width;
            cell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
            cell.style.fontSize = Math.floor(this._cellScale * 75) + "%";
            cell.style.lineHeight = 60 + "%";
            cell.style.textAlign = "center";
            cell.textContent = "";
            if (noteValueToDisplayAnchorTitle !== null) {
                const anchor = document.createElement("a");
                anchor.href = "#";
                anchor.title = noteValueToDisplayAnchorTitle;
                anchor.textContent = noteValueToDisplay;
                cell.appendChild(anchor);
            } else {
                const parts = noteValueToDisplay.split("<br>");
                for (let k = 0; k < parts.length; k++) {
                    let p = parts[k];
                    if (p === "&mdash;") p = "\u2014";
                    cell.appendChild(document.createTextNode(p));
                    if (k < parts.length - 1) cell.appendChild(document.createElement("br"));
                }
            }
            cell.style.backgroundColor = this.platformColor.rhythmcellcolor;
            cell.style.color = this.platformColor.textColor;
            cell.setAttribute("alt", noteValue);
            cell.style.borderLeft = barStyle;

            if (this._matrixHasTuplets) {
                // We may need to insert some blank cells in the extra rows
                // added by tuplets.
                row = this._tupletNoteValueRow;
                cell = row.insertCell();
                cell.style.width = this._noteWidth(noteValue) + "px";
                cell.style.minWidth = cell.style.width;
                cell.style.maxWidth = cell.style.width;
                cell.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.backgroundColor = this.platformColor.tupletBackground;
                cell.style.borderLeft = barStyle;

                row = this._tupletValueRow;
                cell = row.insertCell();
                cell.style.width = this._noteWidth(noteValue) + "px";
                cell.style.minWidth = cell.style.width;
                cell.style.maxWidth = cell.style.width;
                cell.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.height = Math.floor(1.5 * MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.backgroundColor = this.platformColor.tupletBackground;
                cell.style.borderLeft = barStyle;
            }

            // Increment time and reset if we hit the limit
            this._currentMusicalTime += noteDuration;
            if (this._currentMusicalTime >= this._measureLimit - 0.001) {
                this._currentMusicalTime = 0; // Reset for the next bar
            }
        }
    }

    /**
     * Checks for note blocks or repeat blocks within the current block map.
     * Sets the '_noteBlocks' flag to 'true' if any 'newnote' or 'repeat' block is found.
     * @private
     */
    _lookForNoteBlocksOrRepeat() {
        PhraseMakerGrid.lookForNoteBlocksOrRepeat(this);
    }

    /**
     * Synchronizes marked blocks based on block mapping and helper information.
     * @private
     */
    _syncMarkedBlocks() {
        PhraseMakerGrid.syncMarkedBlocks(this);
    }

    /**
     * Establishes block connections based on specified parameters.
     * @param {number} len - Length of the activity's block list.
     * @param {number} [bottomOfClamp=null] - Bottom of the clamp connection (optional).
     * @private
     */
    blockConnection(len, bottomOfClamp, rootIndex = null) {
        const n = rootIndex !== null ? rootIndex : this.activity.blocks.blockList.length - len;
        let c;
        if (bottomOfClamp === null) {
            this.activity.blocks.blockList[this.blockNo].connections[2] = n;
            this.activity.blocks.blockList[n].connections[0] = this.blockNo;
        } else {
            c = this.activity.blocks.blockList[bottomOfClamp].connections.length - 1;
            this.activity.blocks.blockList[bottomOfClamp].connections[c] = n;
            this.activity.blocks.blockList[n].connections[0] = bottomOfClamp;
        }

        this.activity.blocks.clampBlocksToCheck.push([this.blockNo, 0]);
        this.activity.blocks.adjustDocks(this.blockNo, true);
    }

    /**
     * Deletes a rhythm block specified by the block ID.
     * Sends the block and its connected stack to the trash.
     * Adjusts docks and refreshes the canvas after deletion.
     * @param {number} blockToDelete - The ID of the rhythm block to delete.
     * @private
     */
    _deleteRhythmBlock(blockToDelete) {
        if (this._deps.last(this.activity.blocks.blockList[blockToDelete].connections) !== null) {
            this.activity.blocks.sendStackToTrash(
                this.activity.blocks.blockList[
                    this._deps.last(this.activity.blocks.blockList[blockToDelete].connections)
                ]
            );
        }
        this.activity.blocks.sendStackToTrash(this.activity.blocks.blockList[blockToDelete]);
        this.activity.blocks.adjustDocks(this.blockNo, true);
        this.activity.refreshCanvas();
    }

    /**
     * Adds a new rhythm block with specified value and times.
     * Loads new blocks based on the rhythm object (RHYTHMOBJ).
     * Connects the new rhythm block to the existing block structure.
     * Adjusts docks and refreshes the canvas after addition.
     * @param {number[]} value - The value of the rhythm block as a fraction [numerator, denominator].
     * @param {number} times - The number of times to repeat the rhythm block.
     * @private
     */
    _addRhythmBlock(value, times) {
        return new Promise(resolve => {
            let RHYTHMOBJ = [];
            value = this._deps.toFraction(value);
            const topOfClamp = this.activity.blocks.blockList[this.blockNo].connections[1];
            const bottomOfClamp = this.activity.blocks.findBottomBlock(topOfClamp);
            if (this.activity.blocks.blockList[bottomOfClamp].name === "vspace") {
                RHYTHMOBJ = [
                    [0, ["rhythm2", {}], 0, 0, [null, 1, 2, 5]],
                    [1, ["number", { value: times }], 0, 0, [0]],
                    [2, ["divide", {}], 0, 0, [0, 3, 4]],
                    [3, ["number", { value: value[1] }], 0, 0, [2]],
                    [4, ["number", { value: value[0] }], 0, 0, [2]],
                    [5, ["vspace", {}], 0, 0, [0, null]]
                ];
            } else {
                RHYTHMOBJ = [
                    [0, "vspace", 0, 0, [null, 1]],
                    [1, ["rhythm2", {}], 0, 0, [0, 2, 3, 6]],
                    [2, ["number", { value: times }], 0, 0, [1]],
                    [3, ["divide", {}], 0, 0, [1, 4, 5]],
                    [4, ["number", { value: value[1] }], 0, 0, [3]],
                    [5, ["number", { value: value[0] }], 0, 0, [3]],
                    [6, ["vspace", {}], 0, 0, [1, null]]
                ];
            }
            const isVspace = this.activity.blocks.blockList[bottomOfClamp].name === "vspace";
            const loadedStackIndex = this.activity.blocks.blockList.length;
            const loadToken = this.activity.blocks.loadNewBlocks(RHYTHMOBJ);
            const loadTracker = this._trackLoadedBlock(loadToken, loadedStackIndex);
            const targetBlockIndex = isVspace ? 6 : 7;
            let settled = false;
            let rhythmTimerId = null;
            const cleanupRhythm = () => {
                if (settled) {
                    return;
                }
                settled = true;
                if (rhythmTimerId !== null) {
                    this._clearManagedTimeout(rhythmTimerId);
                    rhythmTimerId = null;
                }
                loadTracker.cancel();
                resolve(false);
            };
            if (this._pendingBlockCleanups) {
                this._pendingBlockCleanups.add(cleanupRhythm);
            }
            rhythmTimerId = this._setManagedTimeout(() => {
                rhythmTimerId = null;
                if (this._pendingBlockCleanups) {
                    this._pendingBlockCleanups.delete(cleanupRhythm);
                }
                if (settled) {
                    return;
                }
                settled = true;
                const trackedRootIndex = loadTracker.getRootIndex();
                loadTracker.settle();
                if (trackedRootIndex !== null) {
                    this.blockConnection(targetBlockIndex, bottomOfClamp, trackedRootIndex);
                } else {
                    this.blockConnection(targetBlockIndex, bottomOfClamp);
                }
                resolve(true);
            }, 500);
            this.activity.refreshCanvas();
        });
    }

    /**
     * Updates the specified block with new values and triggers canvas refresh.
     * Depending on the noteCase, different blocks and properties are updated.
     * @param {number} i - The ID of the block to update.
     * @param {number[] | null} value - The value to update the block with, represented as [numerator, denominator].
     * @param {string | number} k - The value or parameter to update the block with.
     * @param {string} noteCase - The case indicating the type of note update ("rhythm", "stuplet", "tupletnote", etc.).
     * @private
     */
    _update(i, value, k, noteCase) {
        const updates = [];
        value = this._deps.toFraction(value);
        if (noteCase === "tupletnote") {
            updates.push(
                this.activity.blocks.blockList[this.activity.blocks.blockList[i].connections[1]]
                    .connections[1]
            );
            updates.push(
                this.activity.blocks.blockList[this.activity.blocks.blockList[i].connections[1]]
                    .connections[2]
            );
        } else {
            updates.push(
                this.activity.blocks.blockList[this.activity.blocks.blockList[i].connections[2]]
                    .connections[1]
            );
            updates.push(
                this.activity.blocks.blockList[this.activity.blocks.blockList[i].connections[2]]
                    .connections[2]
            );
        }
        if (noteCase === "rhythm" || noteCase === "stupletvalue") {
            updates.push(this.activity.blocks.blockList[i].connections[1]);
            this.activity.blocks.blockList[updates[2]].value = parseFloat(k);
            this.activity.blocks.blockList[updates[2]].text.text = k.toString();
            this.activity.blocks.blockList[updates[2]].updateCache();
        }
        if (
            noteCase === "rhythm" ||
            noteCase === "stuplet" ||
            (noteCase === "tupletnote" && value !== null)
        ) {
            this.activity.blocks.blockList[updates[0]].value = parseFloat(value[1]);
            this.activity.blocks.blockList[updates[0]].text.text = value[1].toString();
            this.activity.blocks.blockList[updates[0]].updateCache();
            this.activity.blocks.blockList[updates[1]].value = parseFloat(value[0]);
            this.activity.blocks.blockList[updates[1]].text.text = value[0].toString();
            this.activity.blocks.blockList[updates[1]].updateCache();
            this.activity.refreshCanvas();
        }
        this.activity.saveLocally();
    }

    /**
     * Maps and collects blocks with a specified block name or type.
     * @param {string} blockName - The name of the block to map and collect.
     * @param {boolean} [withName=false] - Indicates whether to include the block name in the map.
     * @returns {Array<number | Array<number, string>>} An array of block IDs or [block ID, block name] pairs.
     * @private
     */
    _mapNotesBlocks(blockName, withName) {
        return PhraseMakerGrid.mapNotesBlocks(this, blockName, withName);
    }

    /**
     * Recalculates and adjusts notes based on tuplet rhythms from the activity logo.
     * @returns {Array<Array<number>>} An array containing adjusted notes represented as [noteValue, count].
     */
    recalculateBlocks() {
        return PhraseMakerUtils.recalculateBlocks(
            this.activity.logo.tupletRhythms,
            this._deps.last
        );
    }

    /**
     * Readsjusts rhythm notes blocks based on recalculated notes and current notes block map.
     * This method updates, adds, or deletes rhythm notes blocks as necessary to match the adjusted notes.
     * @private
     */
    async _readjustNotesBlocks() {
        const sessionId = this._sessionId;
        let notesBlockMap = this._mapNotesBlocks("rhythm2");
        const adjustedNotes = this.recalculateBlocks();

        const colBlocks = [];
        const n = adjustedNotes.length - notesBlockMap.length;
        if (n >= 0) {
            for (let i = 0; i < notesBlockMap.length; i++) {
                this._update(notesBlockMap[i], adjustedNotes[i][0], adjustedNotes[i][1], "rhythm");
            }
        } else {
            for (let i = 0; i < adjustedNotes.length; i++) {
                this._update(notesBlockMap[i], adjustedNotes[i][0], adjustedNotes[i][1], "rhythm");
            }
        }

        for (let i = 0; i < n; i++) {
            const attached = await this._addRhythmBlock(
                adjustedNotes[notesBlockMap.length + i][0],
                adjustedNotes[notesBlockMap.length + i][1]
            );
            if (attached === false || this._isClosed || this._sessionId !== sessionId) {
                return false;
            }
        }

        for (let i = n; i < 0; i++) {
            this._deleteRhythmBlock(notesBlockMap[notesBlockMap.length + i]);
        }
        notesBlockMap = this._mapNotesBlocks("rhythm2");
        for (let i = 0; i < notesBlockMap.length; i++) {
            for (let j = 0; j < adjustedNotes[i][1]; j++) {
                colBlocks.push([notesBlockMap[i], j]);
            }
        }
        this._colBlocks = colBlocks;
        return true;
    }

    /**
     * Restarts the grid by regenerating rows based on the tuplet rhythms from the activity logo.
     * This method initializes the grid with tuplets or notes as specified in the activity logo.
     * @private
     */
    _restartGrid() {
        this._matrixHasTuplets = false; // Force regeneration of tuplet rows.
        this.sorted = true;
        this.init(this.activity);
        this.sorted = false;

        let tupletParam;
        for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
            switch (this.activity.logo.tupletRhythms[i][0]) {
                case "simple":
                case "notes":
                    tupletParam = [
                        this.activity.logo.tupletParams[this.activity.logo.tupletRhythms[i][1]]
                    ];
                    tupletParam.push([]);
                    for (let j = 2; j < this.activity.logo.tupletRhythms[i].length; j++) {
                        tupletParam[1].push(this.activity.logo.tupletRhythms[i][j]);
                    }

                    this.addTuplet(tupletParam);
                    break;
                default:
                    this.addNotes(
                        this.activity.logo.tupletRhythms[i][1],
                        this.activity.logo.tupletRhythms[i][2]
                    );
                    break;
            }
        }

        this.makeClickable();
        this.docById("wheelDivptm").style.display = "none";
        this._menuWheel.removeWheel();
        this._exitWheel.removeWheel();
    }

    /**
     * Adds specified number of notes to divide the existing notes in the grid.
     * @param {number} noteToDivide - The index of the note where the division starts.
     * @param {number} notesToAdd - The number of notes to add to the divided section.
     * @private
     */
    async _addNotes(noteToDivide, notesToAdd) {
        const sessionId = this._sessionId;
        noteToDivide = parseInt(noteToDivide, 10);
        this._beginRhythmEdit();
        let editFinished = false;
        try {
            this._blockMapHelper = [];
            for (let i = 0; i <= noteToDivide; i++) {
                this._blockMapHelper.push([this._colBlocks[i], [i]]);
            }
            for (let i = noteToDivide + 1; i < this.activity.logo.tupletRhythms.length; i++) {
                this._blockMapHelper.push([this._colBlocks[i], [i + parseInt(notesToAdd, 10)]]);
            }
            for (let i = 0; i < parseInt(notesToAdd, 10); i++) {
                this.activity.logo.tupletRhythms = this.activity.logo.tupletRhythms
                    .slice(0, noteToDivide + i + 1)
                    .concat(this.activity.logo.tupletRhythms.slice(noteToDivide + i));
            }
            const completed = await this._readjustNotesBlocks();
            if (completed === false || this._isClosed || this._sessionId !== sessionId) {
                editFinished = true;
                this._finishRhythmEdit(true);
                return false;
            }
            editFinished = true;
            this._finishRhythmEdit(false);
            this._syncMarkedBlocks();
            this._restartGrid.call(this);
            return true;
        } finally {
            if (!editFinished) {
                this._finishRhythmEdit(true);
            }
        }
    }

    /**
     * Deletes a note from the grid and readjusts the notes accordingly.
     * @param {number} noteToDivide - The index of the note to delete.
     * @private
     */
    async _deleteNotes(noteToDivide) {
        if (this.activity.logo.tupletRhythms.length === 1) {
            return;
        }
        const sessionId = this._sessionId;
        noteToDivide = parseInt(noteToDivide, 10);
        this._beginRhythmEdit();
        let editFinished = false;
        try {
            this._blockMapHelper = [];
            for (let i = 0; i < noteToDivide; i++) {
                this._blockMapHelper.push([this._colBlocks[i], [i]]);
            }
            for (let i = noteToDivide + 1; i < this.activity.logo.tupletRhythms.length; i++) {
                this._blockMapHelper.push([this._colBlocks[i], [i - 1]]);
            }
            this.activity.logo.tupletRhythms = this.activity.logo.tupletRhythms
                .slice(0, noteToDivide)
                .concat(this.activity.logo.tupletRhythms.slice(noteToDivide + 1));
            const completed = await this._readjustNotesBlocks();
            if (completed === false || this._isClosed || this._sessionId !== sessionId) {
                editFinished = true;
                this._finishRhythmEdit(true);
                return false;
            }
            editFinished = true;
            this._finishRhythmEdit(false);
            this._syncMarkedBlocks();
            this._restartGrid.call(this);
            return true;
        } finally {
            if (!editFinished) {
                this._finishRhythmEdit(true);
            }
        }
    }

    /**
     * Divides a note in the grid by a specified factor and readjusts the notes accordingly.
     * @param {number} noteToDivide - The index of the note to divide.
     * @param {number} divideNoteBy - The factor to divide the note by.
     * @private
     */
    async _divideNotes(noteToDivide, divideNoteBy) {
        const sessionId = this._sessionId;
        noteToDivide = parseInt(noteToDivide, 10);
        this._beginRhythmEdit();
        let editFinished = false;
        try {
            this._blockMapHelper = [];
            for (let i = 0; i < noteToDivide; i++) {
                this._blockMapHelper.push([this._colBlocks[i], [i]]);
            }
            this.activity.logo.tupletRhythms = this.activity.logo.tupletRhythms
                .slice(0, noteToDivide)
                .concat([
                    [
                        this.activity.logo.tupletRhythms[noteToDivide][0],
                        this.activity.logo.tupletRhythms[noteToDivide][1],
                        this.activity.logo.tupletRhythms[noteToDivide][2] * divideNoteBy
                    ]
                ])
                .concat(this.activity.logo.tupletRhythms.slice(noteToDivide + 1));
            this._blockMapHelper.push([this._colBlocks[noteToDivide], []]);
            let j = 0;

            for (let i = 0; i < divideNoteBy - 1; i++) {
                this.activity.logo.tupletRhythms = this.activity.logo.tupletRhythms
                    .slice(0, noteToDivide + i + 1)
                    .concat(this.activity.logo.tupletRhythms.slice(noteToDivide + i));
                j = noteToDivide + i;
                this._blockMapHelper[noteToDivide][1].push(j);
            }
            j++;
            this._blockMapHelper[noteToDivide][1].push(j);
            for (let i = noteToDivide + 1; i < this._colBlocks.length; i++) {
                j++;
                this._blockMapHelper.push([this._colBlocks[i], [j]]);
            }
            const completed = await this._readjustNotesBlocks();
            if (completed === false || this._isClosed || this._sessionId !== sessionId) {
                editFinished = true;
                this._finishRhythmEdit(true);
                return false;
            }
            editFinished = true;
            this._finishRhythmEdit(false);
            this._syncMarkedBlocks();
            this._restartGrid.call(this);
            return true;
        } finally {
            if (!editFinished) {
                this._finishRhythmEdit(true);
            }
        }
    }

    /**
     * Ties together a sequence of notes in the grid and updates the note value accordingly.
     * @param {Object} mouseDownCell - The starting cell of the selection.
     * @param {Object} mouseUpCell - The ending cell of the selection.
     * @private
     */
    async _tieNotes(mouseDownCell, mouseUpCell) {
        const parsedDownId = parseInt(mouseDownCell?.id, 10);
        const parsedUpId = parseInt(mouseUpCell?.id, 10);
        if (Number.isNaN(parsedDownId) || Number.isNaN(parsedUpId)) {
            return;
        }
        const downCellId = Math.min(parsedDownId, parsedUpId);
        const upCellId = Math.max(parsedDownId, parsedUpId);
        const rhythms = this.activity?.logo?.tupletRhythms;
        if (!Array.isArray(rhythms) || downCellId < 0 || upCellId >= rhythms.length) {
            return;
        }

        const sessionId = this._sessionId;
        this._beginRhythmEdit();
        let editFinished = false;
        try {
            this._blockMapHelper = [];
            let i;
            for (i = 0; i < downCellId; i++) {
                this._blockMapHelper.push([this._colBlocks[i], [i]]);
            }
            let j = i;
            for (let k = downCellId; k <= upCellId; k++) {
                this._blockMapHelper.push([this._colBlocks[k], [j]]);
            }
            j++;
            for (let k = upCellId + 1; k < rhythms.length; k++) {
                this._blockMapHelper.push([this._colBlocks[k], [j]]);
                j++;
            }

            let newNote = 0;
            for (let k = downCellId; k <= upCellId; k++) {
                newNote = newNote + 1 / parseFloat(rhythms[k][2]);
            }

            this.activity.logo.tupletRhythms = rhythms
                .slice(0, downCellId)
                .concat([[rhythms[downCellId][0], rhythms[downCellId][1], 1 / newNote]])
                .concat(rhythms.slice(upCellId + 1));

            const completed = await this._readjustNotesBlocks();
            if (completed === false || this._isClosed || this._sessionId !== sessionId) {
                editFinished = true;
                this._finishRhythmEdit(true);
                return false;
            }
            editFinished = true;
            this._finishRhythmEdit(false);
            this._syncMarkedBlocks();
            this._restartGrid.call(this);
            return true;
        } finally {
            if (!editFinished) {
                this._finishRhythmEdit(true);
            }
        }
    }

    /**
     * Updates a specified tuplet note value and restarts the grid.
     * @param {number} noteToDivide - The index of the tuplet note to update.
     * @param {number} newNoteValue - The new value of the tuplet note.
     * @param {string} condition - The condition specifying the type of tuplet note to update.
     * @private
     */
    _updateTuplet(noteToDivide, newNoteValue, condition) {
        this.activity.logo.tupletParams[noteToDivide][1] = newNoteValue;
        this._restartGrid.call(this);
        let notesBlockMap;
        if (condition === "simpletupletnote") {
            notesBlockMap = this._mapNotesBlocks("stuplet");
            this._update(notesBlockMap[noteToDivide], newNoteValue, 0, "stuplet");
        } else {
            notesBlockMap = this._mapNotesBlocks("tuplet4");
            this._update(notesBlockMap[noteToDivide], newNoteValue, 0, "tupletnote");
        }
    }

    /**
     * Updates the value of a tuplet and readjusts the notes accordingly.
     * @param {number} noteToDivide - The index of the tuplet to update.
     * @param {number} oldTupletValue - The previous value of the tuplet.
     * @param {number} newTupletValue - The new value of the tuplet.
     * @private
     */
    _updateTupletValue(noteToDivide, oldTupletValue, newTupletValue) {
        noteToDivide = parseInt(noteToDivide, 10);
        oldTupletValue = parseInt(oldTupletValue, 10);
        newTupletValue = parseInt(newTupletValue, 10);
        if (
            !this.activity ||
            !this.activity.logo ||
            !Array.isArray(this.activity.logo.tupletRhythms) ||
            isNaN(noteToDivide) ||
            noteToDivide < 0 ||
            noteToDivide >= this.activity.logo.tupletRhythms.length ||
            !this.activity.logo.tupletRhythms[noteToDivide]
        ) {
            return;
        }
        this._blockMapHelper = [];

        let k = 0;
        let l;
        if (oldTupletValue < newTupletValue) {
            for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
                if (i === noteToDivide) {
                    break;
                }
                for (let j = 0; j < this.activity.logo.tupletRhythms[i].length - 2; j++) {
                    this._blockMapHelper.push([this._colBlocks[k], [k]]);
                    k++;
                }
            }
            for (let j = 0; j < this.activity.logo.tupletRhythms[noteToDivide].length - 2; j++) {
                this._blockMapHelper.push([this._colBlocks[k], [k]]);
                k++;
            }
            l = k;
            k = k + newTupletValue - oldTupletValue;
            for (let i = noteToDivide + 1; i < this.activity.logo.tupletRhythms.length; i++) {
                for (let j = 0; j < this.activity.logo.tupletRhythms[i].length - 2; j++) {
                    this._blockMapHelper.push([this._colBlocks[l], [k]]);
                    l++;
                    k++;
                }
            }

            for (let i = oldTupletValue; i < newTupletValue; i++) {
                this.activity.logo.tupletRhythms[noteToDivide] = this.activity.logo.tupletRhythms[
                    noteToDivide
                ]
                    .slice(0, this.activity.logo.tupletRhythms[noteToDivide].length)
                    .concat(
                        this.activity.logo.tupletRhythms[noteToDivide].slice(
                            this.activity.logo.tupletRhythms[noteToDivide].length - 1
                        )
                    );
            }
        } else {
            k = 0;
            for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
                if (i === noteToDivide) {
                    break;
                }
                for (let j = 0; j < this.activity.logo.tupletRhythms[i].length - 2; j++) {
                    this._blockMapHelper.push([this._colBlocks[k], [k]]);
                    k++;
                }
            }

            for (let i = oldTupletValue; i > newTupletValue; i--) {
                this.activity.logo.tupletRhythms[noteToDivide] = this.activity.logo.tupletRhythms[
                    noteToDivide
                ].slice(0, this.activity.logo.tupletRhythms[noteToDivide].length - 1);
            }
            for (let j = 0; j < this.activity.logo.tupletRhythms[noteToDivide].length - 2; j++) {
                this._blockMapHelper.push([this._colBlocks[k], [k]]);
                k++;
            }
            l = k + oldTupletValue - newTupletValue;
            for (let i = noteToDivide + 1; i < this.activity.logo.tupletRhythms.length; i++) {
                for (let j = 0; j < this.activity.logo.tupletRhythms[i].length - 2; j++) {
                    this._blockMapHelper.push([this._colBlocks[l], [k]]);
                    l++;
                    k++;
                }
            }
        }
        const notesBlockMap = this._mapNotesBlocks("stuplet");
        const colBlocks = [];
        for (let i = 0; i < this.activity.logo.tupletRhythms.length; i++) {
            for (let j = 0; j < this.activity.logo.tupletRhythms[i].length - 2; j++) {
                colBlocks.push([notesBlockMap[i], j]);
            }
        }
        this._colBlocks = colBlocks;
        this._restartGrid.call(this);
        this._syncMarkedBlocks();
        this._update(notesBlockMap[noteToDivide], null, newTupletValue, "stupletvalue");
    }

    /**
     * Creates a pie submenu for the specified note division and tuplet value condition.
     * @param {number} noteToDivide - The index of the note to divide.
     * @param {number} tupletValue - The current value of the tuplet.
     * @param {string} condition - The condition that determines the type of pie submenu to create.
     * @private
     */
    _createpiesubmenu(noteToDivide, tupletValue, condition) {
        this.docById("wheelDivptm").textContent = "";
        this.docById("wheelDivptm").style.display = "";

        this._menuWheel = new this.wheelnav("wheelDivptm", null, 800, 800);
        this._exitWheel = new this.wheelnav("_exitWheel", this._menuWheel.raphael);

        let mainTabsLabels = [];
        if (condition === "tupletvalue") {
            mainTabsLabels = ["1", "2", "3", "-", "4", "5", "6", "7", "8", "+", "9", "10"];
            this.newNoteValue = String(tupletValue);
        } else if (condition === "simpletupletnote" || condition === "tupletnote") {
            mainTabsLabels = ["<-", "Enter", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
            this.newNoteValue = "/";
        } else if (condition === "rhythmnote") {
            this._tabsWheel = new this.wheelnav("_tabsWheel", this._menuWheel.raphael);
            this.newNoteValue = 2;
            mainTabsLabels = ["divide", "delete", "duplicate", String(this.newNoteValue)];
        }

        this.wheelnav.cssMode = true;
        this._menuWheel.keynavigateEnabled = false;
        this._menuWheel.clickModeRotate = false;
        this._menuWheel.colors = this.platformColor.pitchWheelcolors;
        this._menuWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._menuWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._menuWheel.sliceSelectedPathCustom = this._menuWheel.slicePathCustom;
        this._menuWheel.sliceInitPathCustom = this._menuWheel.slicePathCustom;
        this._menuWheel.animatetime = 0; // 300;

        this._exitWheel.colors = this.platformColor.exitWheelcolors;
        this._exitWheel.keynavigateEnabled = false;
        this._exitWheel.clickModeRotate = false;
        this._exitWheel.slicePathFunction = this.slicePath().DonutSlice;
        this._exitWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
        this._exitWheel.sliceSelectedPathCustom = this._exitWheel.slicePathCustom;
        this._exitWheel.sliceInitPathCustom = this._exitWheel.slicePathCustom;
        let exitTabLabel = [];
        let tabsLabels = [];
        if (condition === "tupletvalue") {
            exitTabLabel = ["x", this.newNoteValue];
            this._menuWheel.slicePathCustom.minRadiusPercent = 0.4;
            this._menuWheel.slicePathCustom.maxRadiusPercent = 1;

            this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
            this._exitWheel.slicePathCustom.maxRadiusPercent = 0.4;
        } else if (condition === "simpletupletnote" || condition === "tupletnote") {
            exitTabLabel = ["x", this.newNoteValue];

            this._menuWheel.slicePathCustom.minRadiusPercent = 0.5;
            this._menuWheel.slicePathCustom.maxRadiusPercent = 1;

            this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
            this._exitWheel.slicePathCustom.maxRadiusPercent = 0.5;
        } else if (condition === "rhythmnote") {
            exitTabLabel = ["x", " "];
            tabsLabels = [
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                ""
            ];
            this._menuWheel.slicePathCustom.minRadiusPercent = 0.2;
            this._menuWheel.slicePathCustom.maxRadiusPercent = 0.7;

            this._exitWheel.slicePathCustom.minRadiusPercent = 0.0;
            this._exitWheel.slicePathCustom.maxRadiusPercent = 0.2;

            this._tabsWheel.colors = this.platformColor.pitchWheelcolors;
            this._tabsWheel.slicePathFunction = this.slicePath().DonutSlice;
            this._tabsWheel.slicePathCustom = this.slicePath().DonutSliceCustomization();
            this._tabsWheel.slicePathCustom.minRadiusPercent = 0.7;
            this._tabsWheel.slicePathCustom.maxRadiusPercent = 1;
            this._tabsWheel.sliceSelectedPathCustom = this._tabsWheel.slicePathCustom;
            this._tabsWheel.sliceInitPathCustom = this._tabsWheel.slicePathCustom;
            this._tabsWheel.clickModeRotate = false;
            this._tabsWheel.createWheel(tabsLabels);

            for (let i = 0; i < tabsLabels.length; i++) {
                this._tabsWheel.navItems[i].navItem.hide();
            }
        }

        this._menuWheel.createWheel(mainTabsLabels);
        this._exitWheel.createWheel(exitTabLabel);
        this._configureExitWheel(this._exitWheel);

        let x = 0,
            y = 0;
        if (noteToDivide !== null) {
            const ntd = this._noteValueRow.cells[noteToDivide];
            const ntdRect = ntd.getBoundingClientRect();
            x = ntdRect.x;
            y = ntdRect.y;
        }

        this._setupWheelDiv(
            250,
            Math.min(
                this.activity.canvas.width / this.activity.turtleBlocksScale - 200,
                Math.max(0, x * this.activity.getStageScale())
            ),
            Math.min(
                this.activity.canvas.height / this.activity.turtleBlocksScale - 250,
                Math.max(0, y * this.activity.getStageScale())
            )
        );

        this._exitWheel.navItems[0].navigateFunction = () => {
            this.docById("wheelDivptm").style.display = "none";
            this._menuWheel.removeWheel();
            this._exitWheel.removeWheel();
            if (this._tabsWheel) {
                this._tabsWheel.removeWheel();
            }
        };
        if (this._exitWheel.navItems.length > 1) {
            this._exitWheel.navItems[1].navigateFunction =
                this._exitWheel.navItems[0].navigateFunction;
        }

        if (condition === "tupletvalue") {
            const __enterValue = () => {
                const i = this._menuWheel.selectedNavItemIndex;
                const value = mainTabsLabels[i];

                this.newNoteValue = String(value);
                this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                    this.newNoteValue;
                this._updateTupletValue(noteToDivide, tupletValue, this.newNoteValue);
            };

            this._menuWheel.navItems[3].navigateFunction = () => {
                if (this.newNoteValue > 1) {
                    this.newNoteValue = String(parseInt(this.newNoteValue, 10) - 1);
                    this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                        this.newNoteValue;
                    this._updateTupletValue(noteToDivide, tupletValue, this.newNoteValue);
                }
            };

            this._menuWheel.navItems[9].navigateFunction = () => {
                this.newNoteValue = String(parseInt(this.newNoteValue, 10) + 1);
                this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                    this.newNoteValue;
                this._updateTupletValue(noteToDivide, tupletValue, this.newNoteValue);
            };

            for (let i = 0; i < mainTabsLabels.length; i++) {
                if (i === 9 || i === 3) {
                    continue;
                }

                this._menuWheel.navItems[i].navigateFunction = __enterValue;
            }
        } else if (condition === "simpletupletnote" || condition === "tupletnote") {
            let first = false;
            let second = false;

            const __enterValue = () => {
                const i = this._menuWheel.selectedNavItemIndex;
                const value = mainTabsLabels[i];
                if (!first) {
                    this.newNoteValue = String(value) + "/";
                    this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                        this.newNoteValue;
                    first = true;
                } else {
                    if (!second) {
                        this.newNoteValue = this.newNoteValue + String(value);
                        this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                            this.newNoteValue;
                        second = true;
                    }
                }
            };

            this._menuWheel.navItems[0].navigateFunction = () => {
                if (second && first) {
                    const word = this.newNoteValue.split("/");
                    this.newNoteValue = word[0] + "/";
                    this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                        this.newNoteValue;
                    second = false;
                } else if (first) {
                    this.newNoteValue = "/";
                    this.docById("wheelnav-_exitWheel-title-1").children[0].textContent =
                        this.newNoteValue;
                    first = false;
                }
            };

            this._menuWheel.navItems[1].navigateFunction = () => {
                if (second && first) {
                    const word = this.newNoteValue.split("/");
                    this._updateTuplet(
                        noteToDivide,
                        parseInt(word[1], 10) / parseInt(word[0], 10),
                        condition
                    );
                }
            };

            for (let i = 2; i < mainTabsLabels.length; i++) {
                this._menuWheel.navItems[i].navigateFunction = __enterValue;
            }
        } else if (condition === "rhythmnote") {
            let flag = 0;
            this._menuWheel.navItems[0].navigateFunction = () => {
                this._divideNotes(noteToDivide, this.newNoteValue);
            };

            this._menuWheel.navItems[1].navigateFunction = () => {
                this._deleteNotes(noteToDivide);
            };

            this._menuWheel.navItems[2].navigateFunction = () => {
                this._addNotes(noteToDivide, this.newNoteValue);
            };

            this._menuWheel.navItems[3].navigateFunction = () => {
                if (!flag) {
                    for (let i = 12; i < 19; i++) {
                        this.docById("wheelnav-wheelDivptm-title-3").children[0].textContent =
                            this.newNoteValue;
                        this._tabsWheel.navItems[i].navItem.show();
                    }

                    flag = 1;
                } else {
                    for (let i = 12; i < 19; i++) {
                        this.docById("wheelnav-wheelDivptm-title-3").children[0].textContent =
                            this.newNoteValue;
                        this._tabsWheel.navItems[i].navItem.hide();
                    }

                    flag = 0;
                }
            };

            for (let i = 12; i < 19; i++) {
                this._tabsWheel.navItems[i].navigateFunction = () => {
                    const j = this._tabsWheel.selectedNavItemIndex;
                    this.newNoteValue = tabsLabels[j];
                    this.docById("wheelnav-wheelDivptm-title-3").children[0].textContent =
                        tabsLabels[j];
                };
            }
        }
    }

    /**
     * Makes the matrix clickable by adding event listeners to each cell.
     * When a cell is clicked, it triggers appropriate actions based on the cell's content.
     * @private
     */
    makeClickable() {
        // Once the entire matrix is generated, this function makes it
        // clickable.
        const rowNote = this._noteValueRow;
        const rowTuplet = this._tupletValueRow;
        let cell, cellTuplet;
        for (let j = 0; j < rowNote.cells.length; j++) {
            cell = rowNote.cells[j];
            cell.setAttribute("id", j);

            cellTuplet = rowTuplet.cells[j];
            if (cellTuplet !== undefined) {
                cellTuplet.setAttribute("id", j);
            }

            const __mouseDownHandler = event => {
                this._mouseDownCell = event.currentTarget || event.target;
            };

            const __mouseUpHandler = event => {
                const targetCell = event.currentTarget || event.target;
                this._mouseUpCell = targetCell;
                if (this._mouseDownCell && this._mouseDownCell !== this._mouseUpCell) {
                    this._tieNotes(this._mouseDownCell, this._mouseUpCell);
                } else if (this._mouseDownCell) {
                    const nodes = Array.prototype.slice.call(targetCell.parentElement.children);
                    this._createpiesubmenu(
                        nodes.indexOf(targetCell),
                        targetCell.getAttribute("alt"),
                        "rhythmnote"
                    );
                }
            };

            if (cellTuplet !== undefined) {
                if (this.activity.logo.tupletRhythms[0][0] === "notes") {
                    cell.onclick = event => {
                        this._createpiesubmenu(event.target.getAttribute("id"), null, "tupletnote");
                    };
                } else {
                    cell.onclick = event => {
                        this._createpiesubmenu(
                            event.target.getAttribute("id"),
                            null,
                            "simpletupletnote"
                        );
                    };

                    cellTuplet.onclick = event => {
                        this._createpiesubmenu(
                            event.target.getAttribute("id"),
                            event.target.getAttribute("colspan"),
                            "tupletvalue"
                        );
                    };
                }
            } else {
                // Remove previously stored handlers to prevent listener accumulation
                if (cell._pmMouseDown) {
                    cell.removeEventListener("mousedown", cell._pmMouseDown);
                }
                if (cell._pmMouseUp) {
                    cell.removeEventListener("mouseup", cell._pmMouseUp);
                }

                cell._pmMouseDown = __mouseDownHandler;
                cell._pmMouseUp = __mouseUpHandler;
                cell.addEventListener("mousedown", __mouseDownHandler);
                cell.addEventListener("mouseup", __mouseUpHandler);
            }
        }

        const rowCount = this.rowLabels.length;
        let row;
        for (let i = 0; i < rowCount; i++) {
            row = this._rows[i];
            for (let j = 0; j < row.cells.length; j++) {
                cell = row.cells[j];
                if (cell.style.backgroundColor === "black") {
                    cell.style.backgroundColor = cell.getAttribute("cellColor");
                    this._setNotes(j, i, false);
                }
            }
        }

        let isMouseDown;
        for (let i = 0; i < rowCount; i++) {
            // The buttons get added to the embedded table.
            row = this._rows[i];
            for (let j = 0; j < row.cells.length; j++) {
                cell = row.cells[j];
                // Give each clickable cell a unique id
                cell.setAttribute("data-i", i);
                cell.setAttribute("data-j", j);

                isMouseDown = false;

                cell.onmousedown = evt => {
                    isMouseDown = true;
                    const i = Number(evt.target.getAttribute("data-i"));
                    const j = Number(evt.target.getAttribute("data-j"));
                    if (evt.target.style.backgroundColor === "black") {
                        evt.target.style.backgroundColor = evt.target.getAttribute("cellColor");
                        this._notesToPlay[j][0] = ["R"];
                        if (!this._noteBlocks) this._setNotes(j, i, false);
                    } else {
                        evt.target.style.backgroundColor = "black";
                        if (!this._noteBlocks) this._setNotes(j, i, true);
                    }
                };

                cell.onmouseover = evt => {
                    const i = Number(evt.target.getAttribute("data-i"));
                    const j = Number(evt.target.getAttribute("data-j"));
                    if (isMouseDown) {
                        if (evt.target.style.backgroundColor === "black") {
                            evt.target.style.backgroundColor = evt.target.getAttribute("cellColor");
                            this._notesToPlay[j][0] = ["R"];
                            if (!this._noteBlocks) this._setNotes(j, i, false);
                        } else {
                            evt.target.style.backgroundColor = "black";
                            if (!this._noteBlocks) this._setNotes(j, i, true);
                        }
                    }
                };

                cell.onmouseup = () => {
                    isMouseDown = false;
                };
            }
        }

        // Mark any cells found in the blockMap from previous
        // instances of the matrix.

        // If we have sorted the rows, we can simply restore the
        // marked blocks.
        let ii, r, c, blk, obj, n, rIdx, idsliced;
        if (this.sorted) {
            for (let i = 0; i < this._rowMapper.length; i++) {
                ii = this._rowMapper[i];
                r = this._sortedRowMap[i];
                row = this._rows[r];
                if (!row || !this._markedColsInRow[ii]) {
                    continue;
                }
                for (let j = 0; j < this._markedColsInRow[ii].length; j++) {
                    c = this._markedColsInRow[ii][j];
                    cell = row.cells?.[c];
                    if (cell) {
                        cell.style.backgroundColor = "black";
                        this._setNoteCell(r, c, cell, false, null);
                    }
                }
            }
        } else {
            // Otherwise, we need to look at the blockMap.
            blk = this.blockNo;
            for (let i = 0; i < this._blockMap[blk].length; i++) {
                obj = this._blockMap[blk][i];
                if (obj[0] !== -1) {
                    n = obj[2];
                    c = 0;
                    rIdx = null;
                    // Look in the rowBlocks for the nth match
                    for (let j = 0; j < this._rowBlocks.length; j++) {
                        /* for note blocks within repeat block
                            their ids are added with a larger number
                            e.g. 11 becomes 1000011 or 2000011 */

                        // Slice length of comparing id from end
                        // of augmented id and compare
                        idsliced = this._rowBlocks[j].toString().slice(-obj[0]?.toString()?.length);
                        if (idsliced === obj[0]?.toString()) {
                            if (c++ === n) {
                                rIdx = j;
                                break;
                            }
                        }
                    }

                    if (rIdx === null) {
                        continue;
                    }

                    r = this._rowMap[rIdx] + this._rowOffset[this._rowMap[rIdx]];

                    c = -1;
                    for (let j = 0; j < this._colBlocks.length; j++) {
                        if (this._noteBlocks) {
                            if (
                                this._colBlocks[j][0] === obj[1][0] &&
                                this._colBlocks[j][1] === n
                            ) {
                                c = j;
                                break;
                            }
                        } else {
                            if (
                                this._colBlocks[j][0] === obj[1][0] &&
                                this._colBlocks[j][1] === obj[1][1]
                            ) {
                                c = j;
                                break;
                            }
                        }
                    }

                    if (c === -1) {
                        continue;
                    }

                    // If we found a match, mark this cell
                    row = this._rows[r];
                    if (row !== null && typeof row !== "undefined") {
                        cell = row.cells[c];
                        if (cell !== undefined) {
                            cell.style.backgroundColor = "black";
                            this._setNoteCell(r, c, cell, false, null);
                        }
                    }
                }
            }
        }
    }

    /**
     * Plays all notes in the matrix.
     * Toggles between playing and stopping notes based on the current state.
     * @public
     */
    playAll() {
        PhraseMakerAudio.playAll(this);
    }

    /**
     * Collects notes to play based on the matrix state.
     * Generates a list of notes to play from row labels and note values.
     * @private
     */
    collectNotesToPlay() {
        PhraseMakerAudio.collectNotesToPlay(this);
    }

    /**
     * Resets the matrix UI by clearing highlighted backgrounds.
     * @private
     */
    _resetMatrix() {
        PhraseMakerUI.resetMatrix(this);
    }

    /**
     * Initiates the playback of notes based on the current state and sequence.
     * @private
     * @param {number} time - The playback time offset.
     * @param {number} noteCounter - The current note index in the playback sequence.
     */
    __playNote(time, noteCounter) {
        PhraseMakerAudio.__playNote(this, time, noteCounter);
    }

    /**
     * Plays a chord by triggering synth notes for each pitch in the chord.
     * @private
     * @param {number[]} notes - Array of pitch values representing the chord.
     * @param {number} noteValue - The duration value of the chord notes.
     */
    _playChord(notes, noteValue) {
        PhraseMakerAudio._playChord(this, notes, noteValue);
    }

    /**
     * Processes graphics commands to update the turtle's painter state.
     * @private
     * @param {string[]} obj - An array containing the graphics command and its parameters.
     */
    _processGraphics(obj) {
        PhraseMakerAudio._processGraphics(this, obj);
    }

    /**
     * Sets corresponding note when user clicks on a cell and plays that note if specified.
     * @private
     * @param {number} colIndex - The column index of the cell clicked.
     * @param {number} rowIndex - The row index of the cell clicked.
     * @param {boolean} playNote - Indicates whether to play the note associated with the cell.
     */
    _setNotes(colIndex, rowIndex, playNote) {
        // Sets corresponding note when user clicks on any cell and
        // plays that note
        const rowBlock =
            this._rowBlocks[this._rowMap.indexOf(rowIndex - this._rowOffset[rowIndex])];
        const rhythmBlockObj = this._colBlocks[colIndex];

        if (playNote) {
            this.addNode(rowBlock, rhythmBlockObj[0], rhythmBlockObj[1], this.blockNo);
        } else {
            this.removeNode(rowBlock, rhythmBlockObj[0], rhythmBlockObj[1]);
        }

        let row, cell;
        for (let j = 0; j < this.rowLabels.length; j++) {
            row = this._rows[j];
            cell = row.cells[colIndex];
            if (cell.style.backgroundColor === "black") {
                this._setNoteCell(j, colIndex, cell, playNote);
            }
        }
    }

    /**
     * Sets the content and triggers playback for the specified cell in the matrix.
     * @private
     * @param {number} j - Index of the row in the matrix.
     * @param {number} colIndex - Index of the column in the matrix.
     * @param {HTMLElement} cell - The HTML element representing the matrix cell.
     * @param {boolean} playNote - Indicates whether to trigger playback for the note associated with the cell.
     */
    _setNoteCell(j, colIndex, cell, playNote) {
        const note = this._noteStored[j];
        let drumName, graphicsBlock, graphicNote, obj;
        if (this.rowLabels[j] === "hertz") {
            drumName = null;
            graphicsBlock = false;
            obj = [note];
        } else {
            drumName = this._deps.getDrumName(note);
            graphicsBlock = false;
            graphicNote = note.split(": ");
            if (
                PhraseMakerUtils.MATRIXGRAPHICS.includes(graphicNote[0]) ||
                PhraseMakerUtils.MATRIXGRAPHICS2.includes(graphicNote[0])
            ) {
                graphicsBlock = true;
            }

            obj = note.split(": ");
        }

        const row = this._rows[j];
        cell = row.cells[colIndex];

        // Using the alt attribute to store the note value
        const noteValue = cell.getAttribute("alt") * this._deps.Singer.defaultBPMFactor;

        if (obj.length === 1) {
            if (playNote) {
                if (drumName !== null) {
                    this.activity.logo.synth.trigger(0, "C2", noteValue, drumName, null, null);
                } else if (this.rowLabels[j] === "hertz") {
                    this.activity.logo.synth.trigger(
                        0,
                        Number(note),
                        noteValue,
                        this._instrumentName,
                        null,
                        null
                    );
                } else if (graphicsBlock !== true) {
                    if (typeof note === "string") {
                        this.activity.logo.synth.trigger(
                            0,
                            normalizeNoteAccidentals(note),
                            noteValue,
                            this._instrumentName,
                            null,
                            null
                        );
                    } else {
                        this.activity.logo.synth.trigger(
                            0,
                            note,
                            noteValue,
                            this._instrumentName,
                            null,
                            null
                        );
                    }
                }
            }
        } else if (PhraseMakerUtils.MATRIXSYNTHS.includes(obj[0])) {
            this.activity.logo.synth.trigger(0, [Number(obj[1])], noteValue, obj[0], null, null);
        }
    }

    /**
     * Clears all entries in the matrix by reverting their background color and associated notes.
     * @private
     */
    _clear() {
        // Reset the `_lyrics` array
        this._lyrics = Array(this._lyrics.length).fill("");
        const lyricsRow = document.getElementById("lyricRow");
        if (lyricsRow) {
            const inputFields = lyricsRow.querySelectorAll("input[type='text']");
            inputFields.forEach((inputField, index) => {
                inputField.value = this._lyrics[index] || "";
            });
        }
        // 'Unclick' every entry in the matrix
        let row, cell;
        for (let i = 0; i < this.rowLabels.length; i++) {
            row = this._rows[i];
            for (let j = 0; j < row.cells.length; j++) {
                cell = row.cells[j];
                if (cell.style.backgroundColor === "black") {
                    cell.style.backgroundColor = cell.getAttribute("cellColor");
                    this._notesToPlay[j][0] = ["R"];
                    this._setNotes(j, i, false);
                }
            }
        }
    }

    /**
     * Computes the lastConnection value for a pitch/drum/graphics block being
     * pushed inside _save()'s note loop: null if it is the final block in the
     * note (and lyrics are off), otherwise thisBlock + offset.
     * @param {Array} note - the note entry currently being processed.
     * @param {number} j - index into note[0] for the current pitch/drum entry.
     * @param {number} thisBlock - the block index the connection is relative to.
     * @param {number} offset - block-index offset to the next sibling block.
     * @returns {number|null}
     * @private
     */
    _computeLastConnection(note, j, thisBlock, offset) {
        // The last connection in last pitch block is null.
        if (!this.lyricsON && (note[0].length === 1 || j === note[0].length - 1)) {
            return null;
        }
        return thisBlock + offset;
    }

    /**
     * Saves the current matrix state as an action stack consisting of note and pitch blocks.
     * @private
     */
    _save() {
        /* Saves the current matrix as an action stack consisting of
         * note and pitch blocks (saving as chunks is deprecated). */

        // First, hide the palettes as they will need updating.
        for (const name in this.activity.blocks.palettes.dict) {
            this.activity.blocks.palettes.dict[name].hideMenu(true);
        }
        this.activity.refreshCanvas();

        const newStack = [
            [0, ["action", { collapsed: true }], 100, 100, [null, 1, null, null]],
            [1, ["text", { value: this._("action") }], 0, 0, [0]]
        ];
        let endOfStackIdx = 0;

        // Retrieve the list of notes to play, that'll be saved
        this.collectNotesToPlay();

        let note, idx, n, delta, obj, drumName;
        for (let i = 0; i < this._notesToPlay.length; i++) {
            // We want all of the notes in a column.
            note = this._notesToPlay[i].slice(0);
            if (note[0] === "") {
                note[0] = "R";
            }

            // Add the Note block and its value
            idx = newStack.length;
            newStack.push([idx, "newnote", 0, 0, [endOfStackIdx, idx + 1, idx + 2, null]]);
            n = newStack[idx][4].length;
            if (i === 0) {
                // the action block
                newStack[endOfStackIdx][4][n - 2] = idx;
            } else {
                // the previous note block
                newStack[endOfStackIdx][4][n - 1] = idx;
            }

            endOfStackIdx = idx;

            // The note block might be generated from a tuplet in
            // which case we output 1 / (3 x 4) instead of 1 / 12.
            if (
                this._outputAsTuplet[i][0] !== 1 &&
                parseInt(this._outputAsTuplet[i][1], 10) === this._outputAsTuplet[i][1]
            ) {
                // We don't reformat dotted tuplets since they are too complicated.
                // We are adding 6 blocks: vspace, divide, number, multiply, number, number
                delta = 7;

                // Add a vspace to prevent divide block from obscuring the pitch block.
                newStack.push([idx + 1, "vspace", 0, 0, [idx, idx + delta]]);

                // note value is saved as a fraction
                newStack.push([idx + 2, "divide", 0, 0, [idx, idx + 3, idx + 4]]);

                newStack.push([idx + 3, ["number", { value: 1 }], 0, 0, [idx + 2]]);
                newStack.push([idx + 4, "multiply", 0, 0, [idx + 2, idx + 5, idx + 6]]);
                newStack.push([
                    idx + 5,
                    ["number", { value: this._outputAsTuplet[i][0] }],
                    0,
                    0,
                    [idx + 4]
                ]);
                newStack.push([
                    idx + 6,
                    ["number", { value: this._outputAsTuplet[i][1] }],
                    0,
                    0,
                    [idx + 4]
                ]);
            } else {
                // We are adding 4 blocks: vspace, divide, number, number
                delta = 5;

                // Add a vspace to prevent divide block from obscuring the pitch block.
                newStack.push([idx + 1, "vspace", 0, 0, [idx, idx + delta]]);

                // note value is saved as a fraction
                newStack.push([idx + 2, "divide", 0, 0, [idx, idx + 3, idx + 4]]);

                if (parseInt(note[1], 10) < note[1]) {
                    // dotted note
                    obj = this._deps.toFraction(note[1]);
                    newStack.push([idx + 3, ["number", { value: obj[1] }], 0, 0, [idx + 2]]);
                    newStack.push([idx + 4, ["number", { value: obj[0] }], 0, 0, [idx + 2]]);
                } else {
                    newStack.push([idx + 3, ["number", { value: 1 }], 0, 0, [idx + 2]]);
                    newStack.push([idx + 4, ["number", { value: note[1] }], 0, 0, [idx + 2]]);
                }
            }

            // Connect the Note block flow to the divide and vspace blocks.
            newStack[idx][4][1] = idx + 2; // divide block
            newStack[idx][4][2] = idx + 1; // vspace block

            // const x = idx + delta;
            let lastConnection, previousBlock, thisBlock;

            if (note[0][0] === "R" || note[0][0] === undefined) {
                // The last connection in last pitch block is null.
                lastConnection = null;
                if (delta === 5 || delta === 7) {
                    previousBlock = idx + 1; // Vspace block
                } else {
                    previousBlock = idx; // Note block
                }

                delta -= 2;
                thisBlock = idx + delta;
                newStack.push([thisBlock + 1, "rest2", 0, 0, [previousBlock, lastConnection]]);
                previousBlock += delta;
            } else {
                // Add the pitch and/or playdrum blocks to the Note block
                thisBlock = idx + delta;
                for (let j = 0; j < note[0].length; j++) {
                    // We need to point to the previous note or pitch block.
                    if (j === 0) {
                        if (delta === 5 || delta === 7) {
                            previousBlock = idx + 1; // Vspace block
                        } else {
                            previousBlock = idx; // Note block
                        }
                    }

                    if (!isNaN(parseInt(note[0][j], 10))) {
                        obj = null;
                        drumName = null;
                    } else {
                        obj = note[0][j].split(": ");
                        drumName = this._deps.getDrumName(note[0][j]);
                    }

                    if (obj === null) {
                        // add a hertz block
                        lastConnection = this._computeLastConnection(note, j, thisBlock, 2);

                        newStack.push([
                            thisBlock,
                            "hertz",
                            0,
                            0,
                            [previousBlock, thisBlock + 1, lastConnection]
                        ]);
                        newStack.push([
                            thisBlock + 1,
                            ["number", { value: parseInt(note[0][j], 10) }],
                            0,
                            0,
                            [thisBlock]
                        ]);
                        thisBlock += 2;
                        previousBlock = thisBlock - 2;
                    } else if (drumName !== null) {
                        // add a playdrum block
                        lastConnection = this._computeLastConnection(note, j, thisBlock, 2);

                        newStack.push([
                            thisBlock,
                            "playdrum",
                            0,
                            0,
                            [previousBlock, thisBlock + 1, lastConnection]
                        ]);
                        newStack.push([
                            thisBlock + 1,
                            ["drumname", { value: drumName }],
                            0,
                            0,
                            [thisBlock]
                        ]);
                        thisBlock += 2;
                        previousBlock = thisBlock - 2;
                    } else if (note[0][j].slice(0, 4) === "http") {
                        // add a playdrum block with URL
                        lastConnection = this._computeLastConnection(note, j, thisBlock, 2);

                        newStack.push([
                            thisBlock,
                            "playdrum",
                            0,
                            0,
                            [previousBlock, thisBlock + 1, lastConnection]
                        ]);
                        newStack.push([
                            thisBlock + 1,
                            ["text", { value: note[0][j] }],
                            0,
                            0,
                            [thisBlock]
                        ]);
                        thisBlock += 2;
                        previousBlock = thisBlock - 2;
                    } else if (obj.length > 2) {
                        // add a 2-arg graphics block
                        lastConnection = this._computeLastConnection(note, j, thisBlock, 3);

                        newStack.push([
                            thisBlock,
                            obj[0],
                            0,
                            0,
                            [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                        ]);
                        newStack.push([
                            thisBlock + 1,
                            ["number", { value: Number(obj[1]) }],
                            0,
                            0,
                            [thisBlock]
                        ]);
                        newStack.push([
                            thisBlock + 2,
                            ["number", { value: Number(obj[2]) }],
                            0,
                            0,
                            [thisBlock]
                        ]);
                        thisBlock += 3;
                        previousBlock = thisBlock - 3;
                    } else if (obj.length > 1) {
                        // add a 1-arg graphics block
                        lastConnection = this._computeLastConnection(note, j, thisBlock, 2);

                        newStack.push([
                            thisBlock,
                            obj[0],
                            0,
                            0,
                            [previousBlock, thisBlock + 1, lastConnection]
                        ]);
                        newStack.push([
                            thisBlock + 1,
                            ["number", { value: Number(obj[1]) }],
                            0,
                            0,
                            [thisBlock]
                        ]);
                        thisBlock += 2;
                        previousBlock = thisBlock - 2;
                    } else {
                        // add a pitch block
                        lastConnection = this._computeLastConnection(note, j, thisBlock, 3);

                        if (note[0][j][1] === "♯") {
                            if (
                                this._deps.isCustomTemperament(
                                    this.activity.logo.synth.inTemperament
                                )
                            ) {
                                newStack.push([
                                    thisBlock,
                                    "pitch",
                                    0,
                                    0,
                                    [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                                ]);
                                newStack.push([
                                    thisBlock + 1,
                                    [
                                        "customNote",
                                        {
                                            value: note[0][j].substring(0, note[0][j].length - 1)
                                        }
                                    ],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                newStack.push([
                                    thisBlock + 2,
                                    ["number", { value: parseNoteString(note[0][j])[1] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                previousBlock = thisBlock;
                                thisBlock += 3;
                            } else {
                                newStack.push([
                                    thisBlock,
                                    "pitch",
                                    0,
                                    0,
                                    [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                                ]);
                                // A double sharp or flat (31 EDO) keeps its second
                                // sign, and the octave follows however many signs.
                                newStack.push([
                                    thisBlock + 1,
                                    [
                                        "solfege",
                                        {
                                            value:
                                                this._deps.SOLFEGECONVERSIONTABLE[
                                                    note[0][j][0] + "♯"
                                                ] + parseNoteString(note[0][j])[0].slice(2)
                                        }
                                    ],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                newStack.push([
                                    thisBlock + 2,
                                    ["number", { value: parseNoteString(note[0][j])[1] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                previousBlock = thisBlock;
                                thisBlock += 3;
                            }
                        } else if (note[0][j][1] === "♭") {
                            if (
                                this._deps.isCustomTemperament(
                                    this.activity.logo.synth.inTemperament
                                )
                            ) {
                                newStack.push([
                                    thisBlock,
                                    "pitch",
                                    0,
                                    0,
                                    [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                                ]);
                                newStack.push([
                                    thisBlock + 1,
                                    [
                                        "customNote",
                                        {
                                            value: note[0][j].substring(0, note[0][j].length - 1)
                                        }
                                    ],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                newStack.push([
                                    thisBlock + 2,
                                    ["number", { value: parseNoteString(note[0][j])[1] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                previousBlock = thisBlock;
                                thisBlock += 3;
                            } else {
                                newStack.push([
                                    thisBlock,
                                    "pitch",
                                    0,
                                    0,
                                    [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                                ]);
                                // A double sharp or flat (31 EDO) keeps its second
                                // sign, and the octave follows however many signs.
                                newStack.push([
                                    thisBlock + 1,
                                    [
                                        "solfege",
                                        {
                                            value:
                                                this._deps.SOLFEGECONVERSIONTABLE[
                                                    note[0][j][0] + "♭"
                                                ] + parseNoteString(note[0][j])[0].slice(2)
                                        }
                                    ],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                newStack.push([
                                    thisBlock + 2,
                                    ["number", { value: parseNoteString(note[0][j])[1] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                previousBlock = thisBlock;
                                thisBlock += 3;
                            }
                        } else {
                            newStack.push([
                                thisBlock,
                                "pitch",
                                0,
                                0,
                                [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                            ]);
                            if (this.activity.logo.synth.inTemperament === "custom") {
                                newStack.push([
                                    thisBlock + 1,
                                    [
                                        "customNote",
                                        {
                                            value: note[0][j].substring(0, note[0][j].length - 1)
                                        }
                                    ],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                newStack.push([
                                    thisBlock + 2,
                                    ["number", { value: parseNoteString(note[0][j])[1] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                            } else {
                                newStack.push([
                                    thisBlock + 1,
                                    [
                                        "solfege",
                                        {
                                            value: this._deps.SOLFEGECONVERSIONTABLE[note[0][j][0]]
                                        }
                                    ],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                                newStack.push([
                                    thisBlock + 2,
                                    ["number", { value: note[0][j][1] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                            }
                            previousBlock = thisBlock;
                            thisBlock += 3;
                        }
                    }
                }
                if (this.lyricsON) {
                    newStack.push([thisBlock, "print", 0, 0, [previousBlock, thisBlock + 1, null]]);
                    previousBlock = thisBlock;
                    thisBlock += 1;
                    if (this._lyrics[i] && this._lyrics !== "") {
                        newStack.push([
                            thisBlock,
                            ["text", { value: this._lyrics[i] }],
                            0,
                            0,
                            [previousBlock]
                        ]);
                    } else {
                        newStack.push([
                            thisBlock,
                            ["text", { value: "..." }],
                            0,
                            0,
                            [previousBlock]
                        ]);
                    }
                }
            }
        }

        // Create a new stack for the chunk.
        this.activity.blocks.loadNewBlocks(newStack);
        this.activity.textMsg(this._("New action block generated."), 3000);
    }
}
if (typeof module !== "undefined") {
    module.exports = PhraseMaker;
}
