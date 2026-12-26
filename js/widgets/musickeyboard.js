// Copyright (c) 2015 Jefferson Lee
// Copyright (c) 2018 Ritwik Abhishek
// Copyright (c) 2018-21 Walter Bender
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

   platformColor, FIXEDSOLFEGE, FIXEDSOLFEGE1, SHARP, FLAT, last, ManagedTimer,
   Singer, noteToFrequency, i18nSolfege, toFraction, DEFAULTVOICE,
   SOLFEGECONVERSIONTABLE, PITCHES, PITCHES2, convertFromSolfege,
   announceToScreenReader, MusicKeyboardEditing, MusicKeyboardRendering,
   MusicKeyboardPlayback, MusicKeyboardInput */
/*
   Global Locations
    - js/utils/utils.js
        _, last, debugLog
    - js/utils/ManagedTimer.js
        ManagedTimer
    - js/turtle-singer.js
        Singer
    - js/utils/musicutils.js
        noteToFrequency, FIXEDSOLFEGE, FIXEDSOLFEGE1, SHARP, FLAT,
        i18nSolfege, toFraction, DEFAULTVOICE, PITCHES, PITCHES2,
        SOLFEGECONVERSIONTABLE, convertFromSolfege
    - js/utils/platformstyle.js
        platformColor
    - js/widgets/MusicKeyboardEditing.js
        MusicKeyboardEditing
    - js/widgets/MusicKeyboardRendering.js
        MusicKeyboardRendering
    - js/widgets/MusicKeyboardPlayback.js
        MusicKeyboardPlayback
    - js/widgets/MusicKeyboardInput.js
        MusicKeyboardInput
*/
/* exported MusicKeyboard */

/** AMD module dependencies for lazy loading. */
MusicKeyboard.dependencies = [
    "widgets/MusicKeyboardEditing",
    "widgets/MusicKeyboardRendering",
    "widgets/MusicKeyboardPlayback",
    "widgets/MusicKeyboardInput",
    "widgets/musickeyboard"
];

/**
 * Represents a Music Keyboard interface.
 * @constructor
 * @param {Activity} activity - The activity associated with the keyboard.
 */
function MusicKeyboard(activity) {
    const FAKEBLOCKNUMBER = 100000;
    const BUTTONDIVWIDTH = 535; // 5 buttons
    const OUTERWINDOWWIDTH = 758;
    const BUTTONSIZE = 53;
    const ICONSIZE = 32;
    // Mapping between keycodes and virtual keyboard
    const BLACKKEYS = [81, 87, 69, 82, 84, 89, 85, 73, 79, 80];
    const HERTZKEYS = [49, 50, 51, 52, 53, 54, 55, 56, 57, 48];
    const WHITEKEYS = [65, 83, 68, 70, 71, 72, 74, 75, 76];
    const SPACE = 32;
    // Converts a solfege (or letter) note name plus octave into the note
    // name form the synth expects, e.g. "sol" + 4 -> "sol4", "do" + 4 -> "do4",
    // with solfege names that have a FIXEDSOLFEGE1 alias translated first and
    // sharp/flat symbols normalized to "#"/"b".
    const resolveSynthNoteName = (noteName, octave) => {
        if (noteName in FIXEDSOLFEGE1) {
            return FIXEDSOLFEGE1[noteName].replace(SHARP, "#").replace(FLAT, "b") + octave;
        }
        return noteName.replace(SHARP, "#").replace(FLAT, "b") + octave;
    };

    const w = window.innerWidth;
    /**
     * Reference to the activity associated with the keyboard.
     * @type {Activity}
     */
    this.activity = activity;

    /**
     * Scale factor for adjusting the cell size.
     * @type {number}
     */
    this._cellScale = w / 1200;

    /**
     * Indicates whether the keyboard is in beginner mode.
     * @type {boolean}
     */
    const beginnerMode = this.activity.beginnerMode;

    /**
     * Number of units in beginner mode.
     * @type {number}
     */
    const unit = beginnerMode ? 8 : 16;

    /**
     * Converts how long a key was held into the note value it is recorded as, at the
     * keyboard's tempo. A whole note lasts 240 / bpm seconds (bpm counts quarter notes),
     * which is also how playAll and playOne turn the note value back into seconds.
     * @param {number} seconds - How long the key was held.
     * @returns {number} The note value, e.g. 0.25 for a quarter note.
     */
    this._secondsToNoteValue = seconds => (seconds * this.bpm) / 240;

    /**
     * Rounds a note value to the nearest beginner-mode eighth or normal-mode
     * sixteenth, then clamps it to a positive, non-zero value.
     * @param {number} rawDuration - The note value, from _secondsToNoteValue.
     * @returns {number} The rounded, clamped duration.
     */
    this._roundNoteDuration = rawDuration => {
        let duration;
        if (beginnerMode) {
            duration = parseFloat((Math.round(rawDuration * 8) / 8).toFixed(3));
        } else {
            duration = parseFloat((Math.round(rawDuration * 16) / 16).toFixed(4));
        }

        if (duration === 0) {
            duration = 0.125;
        } else if (duration < 0) {
            duration = -duration;
        }

        return duration;
    };

    /**
     * Flag to track if stop or close button is clicked.
     * @type {boolean}
     */
    this._stopOrCloseClicked = false;

    this._boundKeyDown = null;
    this._boundKeyUp = null;
    if (typeof ManagedTimer !== "undefined") {
        this._timerManager = new ManagedTimer();
    } else if (typeof require !== "undefined") {
        try {
            const ManagedTimerCtor = require("../utils/ManagedTimer");
            this._timerManager = new ManagedTimerCtor();
        } catch (e) {
            this._timerManager = null;
        }
    } else {
        this._timerManager = null;
    }
    this._activeIntervals = new Set();
    this._activeTimeouts = new Set();
    this._playOneTimeout = null;
    this._chordTimeouts = [];

    /**
     * Flag indicating whether playback is currently active.
     * @type {boolean}
     */
    this.playingNow = false;

    // document.onkeydown/up ownership across the open keyboards.
    this._registerDocumentKeyHandlers = function (keyDown, keyUp) {
        const stack = MusicKeyboard._keyHandlerStack;
        if (stack.indexOf(this) === -1) {
            // Capture the base handler only on the first registration.
            if (stack.length === 0) {
                MusicKeyboard._baseKeyDown = document.onkeydown;
                MusicKeyboard._baseKeyUp = document.onkeyup;
                window.addEventListener("blur", MusicKeyboard._releaseNotesOnWindowBlur);
            } else {
                // Opening a new keyboard takes input from the previous owner;
                // finish any note it is still holding.
                const previous = stack[stack.length - 1];
                if (typeof previous._releaseActiveNotes === "function") {
                    previous._releaseActiveNotes();
                }
            }
            stack.push(this);
        }
        this._boundKeyDown = keyDown;
        this._boundKeyUp = keyUp;
        // Only the newest open keyboard drives the document handlers.
        if (stack[stack.length - 1] === this) {
            document.onkeydown = keyDown;
            document.onkeyup = keyUp;
        }
    };

    this._releaseDocumentKeyHandlers = function () {
        const stack = MusicKeyboard._keyHandlerStack;
        const existing = stack.indexOf(this);
        if (existing === -1) {
            return;
        }
        // If another window (or the canvas) already took input, leave it alone.
        const wasActive =
            document.onkeydown === this._boundKeyDown && document.onkeyup === this._boundKeyUp;
        stack.splice(existing, 1);
        if (stack.length === 0) {
            window.removeEventListener("blur", MusicKeyboard._releaseNotesOnWindowBlur);
        }
        if (!wasActive) return;
        const owner = stack[stack.length - 1];
        document.onkeydown = owner ? owner._boundKeyDown : MusicKeyboard._baseKeyDown;
        document.onkeyup = owner ? owner._boundKeyUp : MusicKeyboard._baseKeyUp;
    };

    // Clicking this window hands it the document key handlers.
    this._focusKeyboardInput = function () {
        const stack = MusicKeyboard._keyHandlerStack;
        const existing = stack.indexOf(this);
        if (existing === -1) {
            return; // not open
        }
        const previous = stack[stack.length - 1];
        if (previous !== this && typeof previous._releaseActiveNotes === "function") {
            previous._releaseActiveNotes();
        }
        stack.splice(existing, 1);
        stack.push(this);
        document.onkeydown = this._boundKeyDown;
        document.onkeyup = this._boundKeyUp;
    };

    // Clicking another window or the canvas releases this keyboard's key input.
    this._blurKeyboardInput = function () {
        const stack = MusicKeyboard._keyHandlerStack;
        if (stack[stack.length - 1] !== this) return;
        if (typeof this._releaseActiveNotes === "function") this._releaseActiveNotes();
        document.onkeydown = MusicKeyboard._baseKeyDown;
        document.onkeyup = MusicKeyboard._baseKeyUp;
    };

    this._setWidgetInterval = function (callback, interval) {
        if (this._timerManager !== null) {
            return this._timerManager.setInterval(callback, interval);
        }
        const id = setInterval(callback, interval);
        this._activeIntervals.add(id);
        return id;
    };

    this._clearWidgetInterval = function (id) {
        if (id === null || id === undefined) {
            return false;
        }

        if (this._timerManager !== null) {
            return this._timerManager.clearInterval(id);
        }

        if (this._activeIntervals.has(id)) {
            clearInterval(id);
            this._activeIntervals.delete(id);
            return true;
        }

        return false;
    };

    this._setWidgetTimeout = function (callback, delay) {
        if (this._timerManager !== null) {
            return this._timerManager.setTimeout(callback, delay);
        }
        const id = setTimeout(() => {
            this._activeTimeouts.delete(id);
            callback();
        }, delay);
        this._activeTimeouts.add(id);
        return id;
    };

    this._clearWidgetTimeout = function (id) {
        if (id === null || id === undefined) {
            return false;
        }

        if (this._timerManager !== null) {
            return this._timerManager.clearTimeout(id);
        }

        if (this._activeTimeouts.has(id)) {
            clearTimeout(id);
            this._activeTimeouts.delete(id);
            return true;
        }

        return false;
    };

    this._clearPlaybackTimers = function () {
        if (this._playOneTimeout) {
            this._clearWidgetTimeout(this._playOneTimeout);
            this._playOneTimeout = null;
        }
        if (Array.isArray(this._chordTimeouts)) {
            for (let i = 0; i < this._chordTimeouts.length; i++) {
                this._clearWidgetTimeout(this._chordTimeouts[i]);
            }
            this._chordTimeouts = [];
        }
    };

    this._clearWidgetTimers = function () {
        this._clearPlaybackTimers();
        if (this._timerManager !== null) {
            return this._timerManager.clearAll();
        }

        for (const id of this._activeIntervals) {
            clearInterval(id);
        }
        this._activeIntervals.clear();

        for (const id of this._activeTimeouts) {
            clearTimeout(id);
        }
        this._activeTimeouts.clear();

        return 0;
    };

    /**
     * Array of instruments.
     * @type {Array}
     */
    this.instruments = [];

    /**
     * Array of note names.
     * @type {Array}
     */
    this.noteNames = [];

    /**
     * Array of octaves.
     * @type {Array}
     */
    this.octaves = [];

    /**
     * Flag indicating if the keyboard is currently shown.
     * @type {boolean}
     */
    this.keyboardShown = true;

    /**
     * Layout information for the keyboard.
     * @type {Array}
     */
    this.layout = [];

    /**
     * Container IDs associated with the keyboard.
     * @type {Array}
     */
    this.idContainer = [];

    /**
     * Flag to track tick status.
     * @type {boolean}
     */
    this.tick = false;

    /** Flag to track if the metronome is on.
     * @type {boolean}
     */
    this.metronomeInterval = null;

    /**
     * Meter arguments.
     * @type {Array}
     */
    this.meterArgs = [4, 1 / 4];

    // Map between keyboard element ids and the note associated with the key.
    /**
     * Mapping between keyboard element IDs and associated notes.
     * @type {Object}
     */
    this.noteMapper = {};

    /**
     * Mapping between block numbers and keyboard elements.
     * @type {Object}
     */
    this.blockNumberMapper = {};

    /**
     * Mapping between instruments and keyboard elements.
     * @type {Object}
     */
    this.instrumentMapper = {};

    /**
     * Mapping between note names with octaves and keyboard element IDs.
     * @type {Object}
     */
    this.noteToKeyMap = {};

    /**
     * Flag to track first note while using metronome.
     * @type {boolean}
     */
    this.firstNote = false;

    /**
     * Array of selected notes.
     * @type {Array}
     */
    let selectedNotes = [];

    /**
     * String of active note.
     * @type {Array}
     */
    let activeKey = null;

    /**
     * Array of row blocks.
     * @type {Array}
     */
    this._rowBlocks = [];

    // Each element in the array is [start time, note, id, duration, voice].
    this._notesPlayed = [];

    /**
     * Adds a row block to the keyboard.
     * @param {number} rowBlock - The row block to add.
     */
    this.addRowBlock = rowBlock => {
        // In case there is a repeat block, use a unique block number
        // for each instance.
        while (this._rowBlocks.includes(rowBlock)) {
            rowBlock = rowBlock + 1000000;
        }

        this._rowBlocks.push(rowBlock);
    };

    /**
     * Processes the selected notes for playback.
     */
    this.processSelected = () => {
        if (this._notesPlayed.length === 0) {
            selectedNotes = [];
            return;
        }

        // We want to sort the list by startTime.
        this._notesPlayed.sort((a, b) => {
            return a.startTime - b.startTime;
        });

        // selectedNotes is used for playback. Coincident notes are
        // grouped together. It is built from notesPlayed.

        selectedNotes = [
            {
                noteOctave: [this._notesPlayed[0].noteOctave],
                objId: [this._notesPlayed[0].objId],
                duration: [this._notesPlayed[0].duration],
                voice: [this._notesPlayed[0].voice],
                blockNumber: [this._notesPlayed[0].blockNumber],
                startTime: this._notesPlayed[0].startTime
            }
        ];

        let j = 0;

        for (let i = 1; i < this._notesPlayed.length; i++) {
            while (
                i < this._notesPlayed.length &&
                this._notesPlayed[i].startTime === this._notesPlayed[i - 1].startTime
            ) {
                selectedNotes[j].noteOctave.push(this._notesPlayed[i].noteOctave);
                selectedNotes[j].objId.push(this._notesPlayed[i].objId);
                selectedNotes[j].duration.push(this._notesPlayed[i].duration);
                selectedNotes[j].voice.push(this._notesPlayed[i].voice);
                selectedNotes[j].blockNumber.push(this._notesPlayed[i].blockNumber);
                i++;
            }

            j++;
            if (i < this._notesPlayed.length) {
                selectedNotes.push({
                    noteOctave: [this._notesPlayed[i].noteOctave],
                    objId: [this._notesPlayed[i].objId],
                    duration: [this._notesPlayed[i].duration],
                    voice: [this._notesPlayed[i].voice],
                    blockNumber: [this._notesPlayed[i].blockNumber],
                    startTime: this._notesPlayed[i].startTime
                });
            }
        }
    };

    /**
     * Handles the loading of musical keyboard elements and defines pointer event
     * handlers for each key. Uses the Pointer Events API (pointerdown/pointerup/
     * pointercancel) to support mouse, touch, and stylus input uniformly.
     * @param {HTMLElement} element - The HTML element representing a musical key.
     * @param {number} i - The index of the musical key in the layout.
     * @param {number} blockNumber - The block number associated with the musical key.
     */
    this.loadHandler = function (element, i, blockNumber) {
        const temp1 = this.displayLayout[i].noteName;
        let temp2;
        if (temp1 === "hertz") {
            temp2 = this.displayLayout[i].noteOctave;
        } else {
            temp2 = resolveSynthNoteName(temp1, this.displayLayout[i].noteOctave);
        }

        this.blockNumberMapper[element.id] = blockNumber;
        this.instrumentMapper[element.id] = this.displayLayout[i].voice;
        this.noteMapper[element.id] = temp2;

        let duration = 0;
        let startDate = new Date();
        let startTime = 0;

        /**
         * Start a musical note when the element is pressed (mouse or touch).
         */
        const __startNote = element => {
            startDate = new Date();
            startTime = startDate.getTime(); // Milliseconds();
            element.style.backgroundColor = platformColor.orange;
            this.activity.logo.synth.trigger(
                0,
                this.noteMapper[element.id],
                1,
                this.instrumentMapper[element.id],
                null,
                null
            );
        };

        /**
         * End a musical note when the element is released.
         */
        const __endNote = element => {
            const id = element.id;
            if (id.includes("blackRow")) {
                element.style.backgroundColor = "black";
            } else {
                element.style.backgroundColor = "white";
            }

            const now = new Date();
            duration = now.getTime() - startTime;
            duration /= 1000;
            this.activity.logo.synth.stopSound(
                0,
                this.instrumentMapper[element.id],
                this.noteMapper[element.id]
            );
            duration = this._roundNoteDuration(this._secondsToNoteValue(duration));

            this._notesPlayed.push({
                startTime: startTime,
                noteOctave: this.noteMapper[element.id],
                objId: element.id,
                duration: duration,
                voice: this.instrumentMapper[element.id],
                blockNumber: this.blockNumberMapper[element.id]
            });
            this._createTable();
            this._updateWidgetWindowSize();
        };

        this._addKeyPointerHandlers(element, __startNote, __endNote);
    };

    /**
     * Makes the (rest) key record a rest when it is pressed and released,
     * the same way the spacebar does, with the press length as its duration.
     * @param {HTMLElement} element - The rest key cell.
     */
    this.loadRestHandler = function (element) {
        let startTime = 0;

        const __startRest = element => {
            startTime = new Date().getTime();
            element.style.backgroundColor = platformColor.orange;
        };

        const __endRest = element => {
            element.style.backgroundColor = "white";
            const duration = this._roundNoteDuration(
                this._secondsToNoteValue((new Date().getTime() - startTime) / 1000)
            );
            this._notesPlayed.push({
                startTime: startTime,
                noteOctave: "R",
                objId: null,
                duration: duration
            });
            this._createTable();
            this._updateWidgetWindowSize();
        };

        this._addKeyPointerHandlers(element, __startRest, __endRest);
    };

    /**
     * Wires pointer handlers onto a keyboard key. Uses Pointer Events so that
     * mouse clicks, touchscreen taps, and stylus presses all behave the same;
     * the legacy onmousedown handler was silently ignored on touch devices.
     * @param {HTMLElement} element - The key cell.
     * @param {Function} onStart - Called with the element when it is pressed.
     * @param {Function} onEnd - Called with the element when it is released.
     */
    this._addKeyPointerHandlers = function (element, onStart, onEnd) {
        // Prevent the browser from scrolling or showing a context menu when the
        // user presses a key on a touch device.
        // Use pan-x instead of none so that the 700 px-wide keyboard can
        // still be scrolled horizontally on narrow mobile viewports by
        // dragging on a key; pinch-zoom is still suppressed.
        element.style.touchAction = "pan-x";

        element.addEventListener("pointerdown", function (e) {
            e.preventDefault(); // prevent ghost mouse events on touch screens
            element.setPointerCapture(e.pointerId); // keep events even if finger slides off
            activeKey = element;
            onStart(element);
        });

        element.addEventListener("pointerup", function () {
            if (activeKey === element) {
                onEnd(element);
                activeKey = null;
            } else if (activeKey !== null) {
                activeKey.dispatchEvent(new Event("pointerup"));
            }
        });

        // Clean up note state if the pointer is cancelled mid-press
        // (e.g., an incoming phone call dismisses the touch).
        element.addEventListener("pointercancel", function () {
            if (activeKey === element) {
                onEnd(element);
                activeKey = null;
            } else if (activeKey !== null) {
                activeKey.dispatchEvent(new Event("pointerup"));
            }
        });
    };

    /**
     * Creates the widget window, computes the layout/BPM needed to populate it,
     * and wires the maximize/close lifecycle handlers.
     */
    this._createWidgetWindow = function () {
        /**
         * Widget window instance for the MusicKeyboard.
         * @type {Window}
         */
        const widgetWindow = window.widgetWindows.windowFor(this, "music keyboard");
        this._midiClosed = false;
        announceToScreenReader(_("Music Keyboard opened"));
        this.widgetWindow = widgetWindow;
        widgetWindow.clear();
        widgetWindow.show();
        // Scope _mkbEl to this window's body.
        this._widgetBody = widgetWindow.getWidgetBody();
        // Focus routes physical-key input to this keyboard.
        widgetWindow.onfocused = () => this._focusKeyboardInput();
        widgetWindow.onblurred = () => this._blurKeyboardInput();
        // Opening or re-opening an existing window must also take focus and raise it.
        if (typeof widgetWindow.takeFocus === "function") widgetWindow.takeFocus();
        this.displayLayout = this._keysLayout();
        /**
         * Beats per minute (BPM) for the MusicKeyboard.
         * @type {number}
         */
        // The tempo of the turtle that ran the Music Keyboard block. Not turtle 0: after a
        // project is loaded, turtle 0 is a trashed turtle of the old project.
        const tur = this.turtle || this.activity.turtles.ithTurtle(0);
        this.bpm = tur.singer.bpm.length > 0 ? last(tur.singer.bpm) : Singer.masterBPM;

        /**
         * Event handler for maximizing/minimizing the widget window.
         */
        this.widgetWindow.onmaximize = function () {
            this._updateWidgetWindowSize();
        }.bind(this);

        /**
         * Event handler for closing the widget window.
         */
        widgetWindow.onclose = () => {
            let myNode;
            // Finish any computer-key notes still held before the key handlers
            // and DOM nodes are torn down.
            if (typeof this._releaseActiveNotes === "function") this._releaseActiveNotes();
            this._releaseDocumentKeyHandlers();

            const keyboardHolder = this._mkbEl("keyboardHolder2");
            if (keyboardHolder && keyboardHolder.style) {
                keyboardHolder.style.display = "none";
            }

            myNode = this._mkbEl("myrow");
            if (myNode && typeof myNode.replaceChildren === "function") {
                myNode.replaceChildren();
            }

            myNode = this._mkbEl("myrow2");
            if (myNode && typeof myNode.replaceChildren === "function") {
                myNode.replaceChildren();
            }

            // Remove wheel event listeners from keyboard and table
            if (this.keyboardDiv && this._stopPropagationHandler) {
                this.keyboardDiv.removeEventListener("wheel", this._stopPropagationHandler);
                this.keyboardDiv.removeEventListener(
                    "DOMMouseScroll",
                    this._stopPropagationHandler
                );
            }
            if (this.keyTable && this._stopPropagationHandler) {
                this.keyTable.removeEventListener("wheel", this._stopPropagationHandler);
                this.keyTable.removeEventListener("DOMMouseScroll", this._stopPropagationHandler);
            }

            this.stopMetronome();
            this._clearWidgetTimers();

            // Stop any active pointer/keyboard notes
            if (activeKey !== null) {
                activeKey.dispatchEvent(new Event("pointerup"));
            }

            // Release any active synthesizer sounds when closing the widget
            if (this.displayLayout) {
                this.displayLayout.forEach(layoutItem => {
                    if (layoutItem.voice) {
                        this.activity.logo.synth.stopSound(0, layoutItem.voice);
                    }
                });
            }
            this.activity.logo.synth.stopSound(0, DEFAULTVOICE);

            // Stop any in-progress note-sequence playback so the pending
            // setTimeout chain in playOne() does not keep triggering notes
            // after the widget has been destroyed.
            this._stopOrCloseClicked = true;
            this.playingNow = false;

            // Detach only the MIDI listeners this keyboard attached so other
            // keyboards sharing the same input keep receiving messages.
            if (this._midiInputs && this._midiHandler) {
                this._midiInputs.forEach(input => {
                    input.removeEventListener("midimessage", this._midiHandler);
                });
                this._midiInputs.clear();
            }
            if (
                this.midiAccess &&
                this._midiStateChangeHandler &&
                typeof this.midiAccess.removeEventListener === "function"
            ) {
                this.midiAccess.removeEventListener("statechange", this._midiStateChangeHandler);
            }
            this._midiStateChangeHandler = null;
            this._midiHandler = null;
            this._midiSyncInputs = null;
            this._midiClosed = true;
            this.midiON = false;
            // Don't hold on to the turtle once the keyboard is closed.
            this.turtle = null;

            selectedNotes = [];
            // Only tear down the shared menu if this keyboard still owns it.
            if (typeof this._closeWheelMenu === "function") this._closeWheelMenu();
            announceToScreenReader(_("Music Keyboard closed"));
            widgetWindow.destroy();
        };
    };

    /**
     * Creates the widget window's toolbar buttons (play, save, clear, add note,
     * MIDI, metronome) and wires their click handlers.
     */
    this._createToolbarButtons = function () {
        const widgetWindow = this.widgetWindow;

        /**
         * Button to play all musical notes.
         * @type {HTMLElement}
         */
        this.playButton = widgetWindow.addButton("play-button.svg", ICONSIZE, _("Play"));

        this.playButton.onclick = () => {
            if (this.metronomeInterval || this.metronomeON) {
                this.stopMetronome();
            }
            this.activity.logo.turtleDelay = 0;
            this.processSelected();
            this.playAll();
        };

        /**
         * Button to export musical notes.
         * @type {HTMLElement}
         */
        widgetWindow.addButton("export-chunk.svg", ICONSIZE, _("Save")).onclick = () => {
            this._save();
        };

        /**
         * Button to clear all musical notes.
         * @type {HTMLElement}
         */
        widgetWindow.addButton("erase-button.svg", ICONSIZE, _("Clear")).onclick = () => {
            this._notesPlayed = [];
            selectedNotes = [];
            this._createTable();
            this._updateWidgetWindowSize();
        };

        /**
         * Button to add a musical note.
         * @type {HTMLElement}
         */
        const addNoteButton = widgetWindow.addButton("add2.svg", ICONSIZE, _("Add note"));
        addNoteButton.setAttribute("id", "addnotes");
        // Toolbar button lives outside _widgetBody, so keep the reference.
        this._addNoteButton = addNoteButton;
        addNoteButton.onclick = () => {
            this._createAddRowPieSubmenu();
        };

        /**
         * Button to access MIDI controls.
         * @type {HTMLElement}
         */
        this.midiButton = widgetWindow.addButton("midi.svg", ICONSIZE, _("MIDI"));
        this.midiButton.onclick = () => {
            this.doMIDI();
        };

        /**
         * Button to toggle the metronome.
         * @type {HTMLElement}
         */
        this.tickButton = widgetWindow.addButton("metronome.svg", ICONSIZE, _("Metronome"));

        this.tickButton.onclick = () => {
            if (this.metronomeInterval || this.metronomeON) {
                this.stopMetronome();
            } else {
                // Turn on metronome
                this.metronomeON = true;
                this.tickButton.style.background = platformColor.orange;

                const winBody = this.widgetWindow.getWidgetBody();
                const countdownContainer = document.createElement("div");
                countdownContainer.id = "countdownContainer";

                const countdownDisplay = document.createElement("div");
                countdownDisplay.id = "countdownDisplay";
                countdownDisplay.textContent = "3";
                countdownContainer.appendChild(countdownDisplay);
                winBody.appendChild(countdownContainer);

                // Start countdown
                let count = 3;
                this.metronomeInterval = this._setWidgetInterval(() => {
                    count--;

                    if (count === 0) {
                        this._clearWidgetInterval(this.metronomeInterval);
                        this.metronomeInterval = null;

                        countdownContainer.remove();

                        if (this.metronomeON) {
                            this.tick = true;
                            const synth = this.activity.logo.synth;
                            const stopEpoch = synth._stopEpoch;
                            const metronomeStart = (this._metronomeStart = {});
                            synth.loadSynth(0, "cow bell").then(() => {
                                // Stopped, or stopped and started again, while the cow bell loaded.
                                if (!this.metronomeON || this._metronomeStart !== metronomeStart) {
                                    return;
                                }
                                // Project Stop disposed the instruments while the cow bell loaded.
                                if (synth._stopEpoch !== stopEpoch) {
                                    this.stopMetronome();
                                    return;
                                }
                                this.loopTick = synth.loop(
                                    0,
                                    "cow bell",
                                    "C5",
                                    1 / 64,
                                    0,
                                    this.bpm || 90,
                                    0.07
                                );
                                // The cow bell did not load, so there is nothing to tick.
                                if (!this.loopTick) {
                                    this.stopMetronome();
                                }
                            });
                        }
                    } else {
                        countdownDisplay.textContent = count;
                    }
                }, 1000);

                // Start audio
                if (this.metronomeON) {
                    this.activity.logo.synth.start();
                }
            }
        };
    };

    /**
     * Creates the keyboard/table container divs, wires their scroll-propagation
     * guards, appends them to the widget body, and renders the initial keyboard
     * and note table.
     */
    this._createKeyboardContainers = function () {
        const widgetWindow = this.widgetWindow;

        // Append keyboard and div on widget windows
        /**
         * Keyboard div for displaying musical notes.
         * @type {HTMLDivElement}
         */
        this.keyboardDiv = document.createElement("div");
        const attr = document.createAttribute("id");
        attr.value = "mkbKeyboardDiv";
        this.keyboardDiv.setAttributeNode(attr);
        /**
         * Table div for the MusicKeyboard.
         * @type {HTMLDivElement}
         */
        this.keyTable = document.createElement("div");

        this._stopPropagationHandler = e => {
            e.stopPropagation();
        };
        this.keyboardDiv.addEventListener("wheel", this._stopPropagationHandler);
        this.keyboardDiv.addEventListener("DOMMouseScroll", this._stopPropagationHandler);
        this.keyTable.addEventListener("wheel", this._stopPropagationHandler);
        this.keyTable.addEventListener("DOMMouseScroll", this._stopPropagationHandler);

        // Focus this window explicitly so physical-key input follows the keyboard being played.
        this.keyboardDiv.addEventListener("pointerdown", () => {
            this.widgetWindow.takeFocus();
        });

        /**
         * Appends keyboard and table divs to the widget window body.
         */
        widgetWindow.getWidgetBody().append(this.keyboardDiv);
        widgetWindow.getWidgetBody().append(this.keyTable);
        widgetWindow.getWidgetBody().style.height = "550px";
        widgetWindow.getWidgetBody().style.width = "1000px";

        this._createKeyboard();

        this._createTable();
    };

    /**
     * Initializes the MusicKeyboard object by setting up the widget window, layout, and event handlers.
     */
    this.init = function () {
        this.tick = false;
        this.playingNow = false;
        let w = window.innerWidth;
        this._cellScale = w / 1200;

        this._createWidgetWindow();
        this._createToolbarButtons();
        this._createKeyboardContainers();

        w = Math.max(
            Math.min(window.innerWidth, this._cellScale * OUTERWINDOWWIDTH - 20),
            BUTTONDIVWIDTH
        );

        this.widgetWindow.sendToCenter();
    };

    /**
     * Fills chromatic gaps in a given list of notes by padding with missing notes.
     *
     * @param {Object[]} noteList - List of notes represented as dictionaries containing `noteName` and `noteOctave`.
     * @returns {Object[]} A new list of notes with chromatic gaps filled.
     */
    function fillChromaticGaps(noteList) {
        // Assuming list of either solfege or letter class of the form
        // sol4 or G4.  Each entry is a dictionary with noteName and
        // noteOctave.

        const newList = [];
        // Anything we don't recognize gets added to the end.
        const hertzList = [];
        const drumList = [];
        let obj = null;
        let fakeBlockNumber = FAKEBLOCKNUMBER + 1;

        // Find the first non-Hertz note.
        for (let i = 0; i < noteList.length; i++) {
            if (noteList[i].noteName === "drum") {
                drumList.push(noteList[i]);
            } else if (noteList[i].noteName === "hertz") {
                hertzList.push(noteList[i]);
            } else {
                obj = [noteList[0].noteName, noteList[0].noteOctave];
                break;
            }
        }

        // Only Hertz, so nothing to do.
        if (obj === null) {
            return noteList;
        }

        obj[0] = convertFromSolfege(obj[0]);
        let j = 0;
        if (obj[0] !== "C") {
            // Pad the left side.
            for (let i = 0; i < PITCHES2.length; i++) {
                const isFirstNote = PITCHES2[i] === obj[0] || PITCHES[i] === obj[0];
                newList.push({
                    noteName: isFirstNote ? obj[0] : PITCHES2[i],
                    noteOctave: obj[1],
                    blockNumber: noteList[0].blockNumber,
                    voice: noteList[0].voice
                });
                j = i;
                if (isFirstNote) break;
                newList[i].blockNumber = fakeBlockNumber;
                fakeBlockNumber += 1;
            }
        } else {
            newList.push({
                noteName: obj[0],
                noteOctave: obj[1],
                blockNumber: noteList[0].blockNumber,
                voice: noteList[0].voice
            });
        }

        // Fill in any gaps
        let lastOctave = obj[1];
        let thisOctave;
        // Seed the voice from the first note, the same way the left-hand
        // padding above does. The loop below is what normally keeps this up to
        // date, but it starts at index 1, so with a single-note keyboard it
        // never runs and the padding added after the last note would otherwise
        // be left without a voice.
        let lastVoice = noteList[0].voice;
        for (let i = 1; i < noteList.length; i++) {
            if (noteList[i].noteName === "drum") {
                drumList.push(noteList[i]);
            } else if (noteList[i].noteName === "hertz") {
                hertzList.push(noteList[i]);
            } else {
                obj = [noteList[i].noteName, noteList[i].noteOctave];
                thisOctave = obj[1];
                lastVoice = noteList[i].voice;
                obj[0] = convertFromSolfege(obj[0]);
                let k = PITCHES.indexOf(obj[0]);
                if (k === -1) {
                    k = PITCHES2.indexOf(obj[0]);
                }
                if (thisOctave > lastOctave) {
                    k += 12 * (thisOctave - lastOctave);
                }

                if (k !== (j + 1) % 12) {
                    // Fill in the gaps
                    j = j % 12;
                    for (let l = j + 1; l < k; l++) {
                        if (l % 12 === 0) {
                            lastOctave += 1;
                        }
                        newList.push({
                            noteName: PITCHES2[l % 12],
                            noteOctave: lastOctave,
                            blockNumber: fakeBlockNumber,
                            voice: lastVoice
                        });
                        fakeBlockNumber += 1;
                    }
                }
                newList.push({
                    noteName: obj[0],
                    noteOctave: obj[1],
                    blockNumber: noteList[i].blockNumber,
                    voice: noteList[i].voice
                });
                lastOctave = thisOctave;
                j = k;
            }
        }

        // Pad out the end of the list.
        if (obj[0] !== "C") {
            let k = PITCHES.indexOf(obj[0]);
            if (k === -1) {
                k = PITCHES2.indexOf(obj[0]);
            }
            for (let i = (k + 1) % 12; i < PITCHES2.length; i++) {
                if (i === 0) break;
                newList.push({
                    noteName: PITCHES2[i],
                    noteOctave: obj[1],
                    blockNumber: fakeBlockNumber,
                    voice: lastVoice
                });
                fakeBlockNumber += 1;
            }
            obj[1] += 1;
            newList.push({
                noteName: "C",
                noteOctave: obj[1],
                blockNumber: fakeBlockNumber,
                voice: lastVoice
            });
            fakeBlockNumber += 1;
        }

        for (let i = 0; i < hertzList.length; i++) {
            newList.push(hertzList[i]);
        }

        for (let i = 0; i < drumList.length; i++) {
            newList.push(drumList[i]);
        }

        return newList;
    }

    /**
     * Generates a sorted and filtered layout of keys based on note information.
     *
     * @returns {Object[]} An array of objects representing the layout of keys:
     * [
     *   {
     *     noteName: string,
     *     noteOctave: number,
     *     blockNumber: number,
     *     voice: string
     *   },
     *   ...
     * ]
     */
    this._keysLayout = function () {
        this.layout = [];
        const sortableList = [];
        for (let i = 0; i < this.noteNames.length; i++) {
            if (this.noteNames[i] === "drum") {
                sortableList.push({
                    frequency: 1000000 + sortableList.length, // for sorting purposes
                    noteName: this.noteNames[i],
                    noteOctave: this.octaves[i],
                    blockNumber: this._rowBlocks[i],
                    voice: this.instruments[i]
                });
            } else if (this.noteNames[i] === "hertz") {
                sortableList.push({
                    frequency: this.octaves[i],
                    noteName: this.noteNames[i],
                    noteOctave: this.octaves[i],
                    blockNumber: this._rowBlocks[i],
                    voice: this.instruments[i]
                });
            } else {
                sortableList.push({
                    frequency: noteToFrequency(
                        convertFromSolfege(this.noteNames[i]) + this.octaves[i],
                        (this.turtle || this.activity.turtles.ithTurtle(0)).singer.keySignature
                    ),
                    noteName: this.noteNames[i],
                    noteOctave: this.octaves[i],
                    blockNumber: this._rowBlocks[i],
                    voice: this.instruments[i]
                });
            }
        }

        let sortedList = sortableList.sort(function (a, b) {
            if (a.frequency === b.frequency) {
                return a.blockNumber - b.blockNumber;
            }
            return a.frequency - b.frequency;
        });

        // Use Set for O(1) lookup instead of Array.includes() O(n)
        const unique = new Set();
        this.remove = [];

        sortedList = sortedList.filter(item => {
            const key = item.noteName + item.noteOctave;
            if (!unique.has(key)) {
                unique.add(key);
                return true;
            } else if (item.noteName === "drum") {
                unique.add(key);
                return true;
            }

            if (
                item.blockNumber !== undefined &&
                item.blockNumber !== null &&
                this.activity &&
                this.activity.blocks &&
                this.activity.blocks.blockList &&
                this.activity.blocks.blockList[item.blockNumber]
            ) {
                this.remove.push(item.blockNumber);
            }
            return false;
        });

        for (const blockNumber of this.remove) {
            this._setWidgetTimeout(() => {
                this._removePitchBlock(blockNumber);
            }, 200);
        }

        const sortedHertzList = sortedList.filter(note => note.noteName === "hertz");
        const sortedNotesList = sortedList.filter(note => note.noteName !== "hertz");
        sortedList = sortedNotesList.concat(sortedHertzList);
        let newList = fillChromaticGaps(sortedNotesList);
        newList = newList.concat(sortedHertzList);

        const originalNotesMap = {};
        for (const note of sortedList) {
            const alphaName = convertFromSolfege(note.noteName);
            originalNotesMap[alphaName + note.noteOctave] = note;
        }

        for (let i = 0; i < newList.length; i++) {
            const key = newList[i].noteName + newList[i].noteOctave;
            if (originalNotesMap[key]) {
                newList[i].blockNumber = originalNotesMap[key].blockNumber;
                this.layout.push({
                    noteName: originalNotesMap[key].noteName,
                    noteOctave: originalNotesMap[key].noteOctave,
                    blockNumber: originalNotesMap[key].blockNumber,
                    voice: originalNotesMap[key].voice
                });
            } else {
                this.layout.push({
                    noteName: newList[i].noteName,
                    noteOctave: newList[i].noteOctave,
                    blockNumber: newList[i].blockNumber,
                    voice: newList[i].voice
                });
            }
        }

        return newList;
    };

    // Drawing lives in MusicKeyboardRendering.js: the piano keys, the note
    // table under them, and sizing the widget window around both.
    MusicKeyboardRendering.install.call(this, {
        FAKEBLOCKNUMBER,
        BLACKKEYS,
        WHITEKEYS,
        HERTZKEYS,
        resolveSynthNoteName,
        w,
        getSelectedNotes: () => selectedNotes
    });

    // Note editing lives in MusicKeyboardEditing.js: the pie menus, adding and
    // removing rows and columns, and keeping the layout in step with the blocks.
    MusicKeyboardEditing.install.call(this, {
        FAKEBLOCKNUMBER,
        beginnerMode,
        resolveSynthNoteName,
        fillChromaticGaps
    });

    // Playback lives in MusicKeyboardPlayback.js: the Play button, highlighting the
    // keys as the recorded notes play, and stopping the metronome.
    MusicKeyboardPlayback.install.call(this, {
        ICONSIZE,
        getSelectedNotes: () => selectedNotes
    });

    // Live input lives in MusicKeyboardInput.js: the computer keyboard, Shift + Arrow
    // octave shifts, and MIDI devices.
    MusicKeyboardInput.install.call(this, {
        BLACKKEYS,
        WHITEKEYS,
        HERTZKEYS,
        SPACE,
        unit,
        resolveSynthNoteName
    });

    this._save = function () {
        this.processSelected();

        // This function organizes notes into groups with same voices.
        // We need to cluster adjacent notes with same voice to wrap
        // "settimbre" block .  eg, piano-do piano-re piano-mi
        // guitar-fa piano-sol piano-la piano-ti --> piano-[do re mi]
        // guitar-fa piano-[la ti]
        /**
         * Process the selected notes and organize them into groups based on voice similarity.
         * Adjacent notes with the same voice are clustered together to facilitate wrapping in "settimbre" block.
         * For example, notes like piano-do piano-re piano-mi guitar-fa piano-sol piano-la piano-ti
         * will be organized into clusters such as piano-[do re mi], guitar-fa, and piano-[sol la ti].
         *
         * @param {Array<Object>} selectedNotes - Array of selected notes to be processed.
         * @returns {Array<Array<number>>} - Array of arrays containing indices of selected notes grouped by voice.
         */
        this._clusterNotes = selectedNotes => {
            let i = 0;
            const newNotes = [];
            let prevNote = DEFAULTVOICE;
            while (i < selectedNotes.length) {
                if (i === 0) {
                    newNotes.push([i]);
                    if (selectedNotes[i].noteOctave[0] !== "drumnull") {
                        prevNote = selectedNotes[i].voice[0];
                    }
                } else if (selectedNotes[i].noteOctave[0] === "drumnull") {
                    // Don't trigger a new group with a drum block.
                    newNotes[newNotes.length - 1].push(i);
                } else if (selectedNotes[i].noteOctave[0] === "R") {
                    // Don't trigger a new group with a rest
                    newNotes[newNotes.length - 1].push(i);
                } else if (selectedNotes[i].voice[0] !== prevNote) {
                    newNotes.push([i]);
                    prevNote = selectedNotes[i].voice[0];
                } else {
                    newNotes[newNotes.length - 1].push(i);
                    prevNote = selectedNotes[i].voice[0];
                }
                i++;
            }
            return newNotes;
        };

        // Find the position of next setTimbre block
        /**
         * Calculate the required length of the next "setTimbre" block based on selected notes.
         * This function computes the length of the next "setTimbre" block by considering the types and properties of the selected notes.
         *
         * @param {Array<Array<number>>} selectedNotesGrp - Groups of selected notes (indices) organized by voice similarity.
         * @param {Array<Object>} selectedNotes - Array of selected notes.
         * @returns {number} - Required length for the next "setTimbre" block.
         */
        this.findLen = (selectedNotesGrp, selectedNotes) => {
            let ans = 0;
            for (let i = 0; i < selectedNotesGrp.length; i++) {
                const note = selectedNotes[selectedNotesGrp[i]];
                if (note.noteOctave[0] === "R") {
                    ans += 6; // rest note uses 6
                } else if (note.noteOctave[0] === "drumnull") {
                    ans += 7; // drum note uses 7
                } else {
                    ans +=
                        5 +
                        note.noteOctave.reduce(
                            (count, pitch) => count + (typeof pitch === "string" ? 3 : 2),
                            0
                        );
                    ans += 5 * (new Set(note.duration).size - 1);
                }
            }
            return ans;
        };

        const actionGroupInterval = 50;
        const actionGroups = Math.ceil(selectedNotes.length / actionGroupInterval);

        if (actionGroups === 0) {
            activity.textMsg(_("No notes to save."), 3000);
            return;
        }

        for (let actionGroup = 0; actionGroup < actionGroups; actionGroup++) {
            const currentSelectedNotes = selectedNotes.slice(
                actionGroup * actionGroupInterval,
                (actionGroup + 1) * actionGroupInterval
            );

            const newNotes = this._clusterNotes(currentSelectedNotes);
            const newStack = [
                [0, ["action", { collapsed: false }], 100, 100, [null, 1, 2, null]],
                [1, ["text", { value: _("action") + "" + actionGroup }], 0, 0, [0]],
                [2, "hidden", 0, 0, [0, selectedNotes.length === 0 ? null : 3]]
            ];

            // Add BPM
            newStack.push(
                [3, "setmasterbpm2", 0, 0, [2, 4, 5, 8]],
                [4, ["number", { value: this.bpm }], 0, 0, [3]],
                [5, "divide", 0, 0, [3, 6, 7]],
                [6, ["number", { value: 1 }], 0, 0, [5]],
                [7, ["number", { value: 4 }], 0, 0, [5]],
                [8, "vspace", 0, 0, [3, 9]]
            );

            let prevId = 8;
            let endOfStackIdx, id;

            for (let noteGrp = 0; noteGrp < newNotes.length; noteGrp++) {
                const selectedNotesGrp = newNotes[noteGrp];
                const isLast = noteGrp === newNotes.length - 1;
                id = newStack.length;
                let voice = currentSelectedNotes[selectedNotesGrp[0]].voice[0] || DEFAULTVOICE;
                // Don't use a drum name with set timbre.
                if (currentSelectedNotes[selectedNotesGrp[0]].noteOctave[0] === "drumnull") {
                    voice = DEFAULTVOICE;
                }
                const next = isLast
                    ? null
                    : id + 3 + this.findLen(selectedNotesGrp, currentSelectedNotes);

                newStack.push(
                    [id, "settimbre", 0, 0, [prevId, id + 1, id + 3, id + 2]],
                    [id + 1, ["voicename", { value: voice }], 0, 0, [id]],
                    [id + 2, "hidden", 0, 0, [id, next]]
                );

                prevId = id + 2;
                endOfStackIdx = id;

                for (let i = 0; i < selectedNotesGrp.length; i++) {
                    const note = currentSelectedNotes[selectedNotesGrp[i]];

                    // Add the Note block and its value
                    const idx = newStack.length;
                    newStack.push([idx, "newnote", 0, 0, [endOfStackIdx, idx + 2, idx + 1, null]]);
                    const n = newStack[idx][4].length;
                    if (i === 0) {
                        // the action block
                        newStack[endOfStackIdx][4][n - 2] = idx;
                    } else {
                        // the previous note block
                        newStack[endOfStackIdx][4][n - 1] = idx;
                    }

                    endOfStackIdx = idx;

                    const delta = 5;

                    // Add a vspace to prevent divide block from obscuring the pitch block.
                    newStack.push([idx + 1, "vspace", 0, 0, [idx, idx + delta]]);

                    // note value is saved as a fraction
                    newStack.push([idx + 2, "divide", 0, 0, [idx, idx + 3, idx + 4]]);
                    const maxWidth = Math.max.apply(Math, note.duration);

                    const obj = toFraction(maxWidth);
                    newStack.push([idx + 3, ["number", { value: obj[0] }], 0, 0, [idx + 2]]);
                    newStack.push([idx + 4, ["number", { value: obj[1] }], 0, 0, [idx + 2]]);

                    let thisBlock = idx + delta;

                    // We need to point to the previous note or pitch block.
                    let previousBlock = idx + 1; // Note block

                    // The last connection in last pitch block is null.
                    const lastConnection = null;

                    if (note.noteOctave[0] === "R") {
                        newStack.push([
                            thisBlock + 1,
                            "rest2",
                            0,
                            0,
                            [previousBlock, lastConnection]
                        ]);
                    } else if (note.noteOctave[0] === "drumnull") {
                        newStack.push([
                            thisBlock,
                            "playdrum",
                            0,
                            0,
                            [previousBlock, thisBlock + 1, lastConnection]
                        ]);
                        newStack.push([
                            thisBlock + 1,
                            [
                                "drumname",
                                {
                                    value: note.voice[0]
                                }
                            ],
                            0,
                            0,
                            [thisBlock]
                        ]);
                    } else {
                        const pitchHeads = [];
                        for (let j = 0; j < note.noteOctave.length; j++) {
                            if (j > 0) {
                                if (typeof note.noteOctave[j - 1] === "string") {
                                    thisBlock = previousBlock + 3;
                                } else {
                                    thisBlock = previousBlock + 2;
                                }
                                const n = newStack[previousBlock][4].length;
                                newStack[previousBlock][4][n - 1] = thisBlock;
                            }
                            pitchHeads.push(thisBlock);
                            if (typeof note.noteOctave[j] === "string") {
                                newStack.push([
                                    thisBlock,
                                    "pitch",
                                    0,
                                    0,
                                    [previousBlock, thisBlock + 1, thisBlock + 2, lastConnection]
                                ]);
                                if (["#", "b", "♯", "♭"].includes(note.noteOctave[j][1])) {
                                    newStack.push([
                                        thisBlock + 1,
                                        [
                                            "solfege",
                                            {
                                                value:
                                                    SOLFEGECONVERSIONTABLE[note.noteOctave[j][0]] +
                                                    note.noteOctave[j][1]
                                            }
                                        ],
                                        0,
                                        0,
                                        [thisBlock]
                                    ]);
                                    newStack.push([
                                        thisBlock + 2,
                                        [
                                            "number",
                                            {
                                                value: note.noteOctave[j][
                                                    note.noteOctave[j].length - 1
                                                ]
                                            }
                                        ],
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
                                                value: SOLFEGECONVERSIONTABLE[note.noteOctave[j][0]]
                                            }
                                        ],
                                        0,
                                        0,
                                        [thisBlock]
                                    ]);
                                    newStack.push([
                                        thisBlock + 2,
                                        [
                                            "number",
                                            {
                                                value: note.noteOctave[j][
                                                    note.noteOctave[j].length - 1
                                                ]
                                            }
                                        ],
                                        0,
                                        0,
                                        [thisBlock]
                                    ]);
                                }
                            } else {
                                newStack.push([
                                    thisBlock,
                                    "hertz",
                                    0,
                                    0,
                                    [previousBlock, thisBlock + 1, lastConnection]
                                ]);
                                newStack.push([
                                    thisBlock + 1,
                                    ["number", { value: note.noteOctave[j] }],
                                    0,
                                    0,
                                    [thisBlock]
                                ]);
                            }
                            previousBlock = thisBlock;
                        }
                        const durations = [...new Set(note.duration)].sort((a, b) => b - a);
                        // Nested notes share an onset; the longest outer note advances time.
                        let space = idx + 1;
                        for (const duration of durations) {
                            const heads = pitchHeads.filter(
                                (head, j) => note.duration[j] === duration
                            );
                            for (let j = 0; j < heads.length; j++) {
                                const pitch = newStack[heads[j]];
                                pitch[4][0] = j === 0 ? space : heads[j - 1];
                                pitch[4][pitch[4].length - 1] = heads[j + 1] ?? null;
                            }
                            newStack[space][4][1] = heads[0];
                            if (duration === durations[durations.length - 1]) break;
                            const child = newStack.length;
                            const fraction = toFraction(durations[durations.indexOf(duration) + 1]);
                            newStack.push(
                                [child, "newnote", 0, 0, [space, child + 2, child + 1, heads[0]]],
                                [child + 1, "vspace", 0, 0, [child, null]],
                                [child + 2, "divide", 0, 0, [child, child + 3, child + 4]],
                                [child + 3, ["number", { value: fraction[0] }], 0, 0, [child + 2]],
                                [child + 4, ["number", { value: fraction[1] }], 0, 0, [child + 2]]
                            );
                            newStack[heads[0]][4][0] = child;
                            newStack[space][4][1] = child;
                            space = child + 1;
                        }
                    }
                }
            }
            this.activity.blocks.loadNewBlocks(newStack);
        }

        if (actionGroups > 1) activity.textMsg(_("New action blocks generated."), 3000);
        else activity.textMsg(_("New action block generated."), 3000);
    };

    /**
     * Clears the note names and octaves arrays.
     * @memberof MusicKeyboard
     */
    this.clearBlocks = function () {
        this.noteNames = [];
        this.octaves = [];
    };
}

// Open keyboards, oldest first; the last one owns document.onkeydown/up.
MusicKeyboard._keyHandlerStack = [];
MusicKeyboard._baseKeyDown = undefined;
MusicKeyboard._baseKeyUp = undefined;
MusicKeyboard._releaseNotesOnWindowBlur = () => {
    MusicKeyboard._keyHandlerStack.at(-1)?._releaseActiveNotes?.();
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicKeyboard;
}
