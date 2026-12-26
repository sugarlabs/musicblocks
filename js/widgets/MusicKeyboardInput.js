// Copyright (c) 2026 Music Blocks contributors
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

   _, platformColor, FIXEDSOLFEGE1, NOTESSHARP, NOTESFLAT, getCurrentEDO,
   generateNoteNames, isEquallyTempered
*/
/*
   Global locations
    - js/utils/utils.js
        _
    - js/utils/musicutils.js
        FIXEDSOLFEGE1, NOTESSHARP, NOTESFLAT, getCurrentEDO, generateNoteNames,
        isEquallyTempered
    - js/utils/platformstyle.js
        platformColor
*/

/* exported MusicKeyboardInput */

/**
 * @file MusicKeyboardInput.js
 * @description Live input for the Music Keyboard widget: playing and recording notes from
 * the computer keyboard, Shift + Arrow octave shifts, and notes from a MIDI device.
 */

const MusicKeyboardInput = {
    /**
     * Adds the input methods to a MusicKeyboard instance.
     *
     * Call it with the instance as `this`:
     * `MusicKeyboardInput.install.call(keyboard, deps)`. The methods keep the same
     * `this` binding they had inside the MusicKeyboard constructor.
     *
     * @param {Object} deps - Values from the MusicKeyboard constructor's scope.
     * @param {number[]} deps.BLACKKEYS - Key codes for the black keys.
     * @param {number[]} deps.WHITEKEYS - Key codes for the white keys.
     * @param {number[]} deps.HERTZKEYS - Key codes for the hertz keys.
     * @param {number} deps.SPACE - Key code that records a rest.
     * @param {number} deps.unit - Recorded notes are rounded to 1 / unit (8 in beginner mode).
     * @param {Function} deps.resolveSynthNoteName - Maps a note name and octave to a synth note.
     * @returns {void}
     */
    install(deps) {
        const { BLACKKEYS, WHITEKEYS, HERTZKEYS, SPACE, unit, resolveSynthNoteName } = deps;

        /**
         * Adds keyboard shortcuts for triggering musical notes.
         */
        this.addKeyboardShortcuts = function () {
            let duration = 0;
            const startTime = {};
            const temp1 = {};
            const temp2 = {};
            const current = new Set();
            const chordStartTimes = {};
            const chordKeys = new Set();
            let chordStart = null;

            const isTextEntryActive = () => {
                const activeElement = document.activeElement;
                return (
                    activeElement &&
                    (activeElement.tagName === "INPUT" ||
                        activeElement.tagName === "TEXTAREA" ||
                        activeElement.isContentEditable)
                );
            };

            /**
             * Gets the ID of the musical note associated with a keyboard event.
             * @param {KeyboardEvent} event - The keyboard event.
             * @returns {string} The ID of the musical note.
             */
            const __getNoteId = event => {
                let id;
                const key = event.keyCode;

                if (WHITEKEYS.includes(key)) {
                    id = `whiteRow${WHITEKEYS.indexOf(key)}`;
                } else if (BLACKKEYS.includes(key)) {
                    const i = BLACKKEYS.indexOf(key);
                    if ([2, 6, 9, 13, 16, 20].includes(i)) return null;
                    id = `blackRow${i}`;
                } else if (HERTZKEYS.includes(key)) {
                    id = `hertzRow${HERTZKEYS.indexOf(key)}`;
                } else if (key === SPACE) {
                    id = "rest";
                }

                return id;
            };

            /**
             * Handles the start of a musical note when a keyboard key is pressed.
             * @param {KeyboardEvent} event - The keyboard event.
             */
            const __startNote = event => {
                const id = __getNoteId(event);

                const ele = this._mkbEl(id);
                if (!(id in startTime)) {
                    startTime[id] = new Date().getTime();
                }

                if (ele !== null && ele !== undefined) {
                    ele.style.backgroundColor = platformColor.orange;
                    temp1[id] = ele.getAttribute("alt").split("__")[0];
                    if (temp1[id] === "hertz") {
                        temp2[id] = parseInt(ele.getAttribute("alt").split("__")[1], 10);
                    } else {
                        temp2[id] = resolveSynthNoteName(
                            temp1[id],
                            ele.getAttribute("alt").split("__")[1]
                        );
                    }

                    if (id === "rest") {
                        return;
                    }

                    if (
                        Object.keys(chordStartTimes).length === 0 ||
                        chordStart === null ||
                        startTime[id] - chordStart >= 100 ||
                        chordKeys.has(id)
                    ) {
                        chordStart = startTime[id];
                        chordKeys.clear();
                    }
                    chordKeys.add(id);
                    chordStartTimes[id] = chordStart;

                    this.activity.logo.synth.trigger(
                        0,
                        temp2[id],
                        1,
                        this.instrumentMapper[id],
                        null,
                        null
                    );

                    if (this.tick && this.endTime !== undefined && this.firstNote) {
                        let restDuration = this._secondsToNoteValue(
                            (startTime[id] - this.endTime) / 1000.0
                        );
                        restDuration = parseFloat(
                            (Math.round(restDuration * unit) / unit).toFixed(4)
                        );
                        const EPSILON = 0.06;

                        if (restDuration > EPSILON && current.size === 0) {
                            this._notesPlayed.push({
                                startTime: this.endTime,
                                noteOctave: "R",
                                objId: null,
                                duration: parseFloat(restDuration)
                            });
                        }
                    }
                    this.firstNote = true;
                }
            };

            /**
             * Handles the keyboard key down event to start playing musical notes.
             * @param {KeyboardEvent} event - The keyboard event triggered when a key is pressed down.
             */
            const __keyboarddown = event => {
                if (isTextEntryActive()) return;

                if (event.shiftKey && (event.key === "ArrowUp" || event.code === "ArrowUp")) {
                    event.preventDefault();
                    this.shiftOctave(1);
                    return;
                }
                if (event.shiftKey && (event.key === "ArrowDown" || event.code === "ArrowDown")) {
                    event.preventDefault();
                    this.shiftOctave(-1);
                    return;
                }
                if (current.has(event.keyCode)) return;

                __startNote(event);
                current.add(event.keyCode);
            };

            /**
             * Handles the keyboard key up event to stop playing musical notes.
             * @param {KeyboardEvent} event - The keyboard event triggered when a key is released.
             */
            const __endNote = event => {
                const id = __getNoteId(event);
                const ele = this._mkbEl(id);
                const newDate = new Date();
                const noteEndTime = newDate.getTime();
                duration = (noteEndTime - startTime[id]) / 1000.0;

                if (ele !== null && ele !== undefined) {
                    if (id.includes("blackRow")) {
                        ele.style.backgroundColor = "black";
                    } else {
                        ele.style.backgroundColor = "white";
                    }

                    let processedDuration = this._secondsToNoteValue(duration);
                    processedDuration = parseFloat(
                        (Math.round(processedDuration * unit) / unit).toFixed(4)
                    );

                    if (processedDuration <= 0) {
                        processedDuration = 1 / unit;
                    }

                    if (id === "rest") {
                        this._notesPlayed.push({
                            startTime: startTime[id],
                            noteOctave: "R",
                            objId: null,
                            duration: parseFloat(processedDuration)
                        });
                    } else {
                        this.activity.logo.synth.stopSound(0, this.instrumentMapper[id], temp2[id]);
                        this._notesPlayed.push({
                            startTime: chordStartTimes[id],
                            noteOctave: temp2[id],
                            objId: id,
                            duration: processedDuration,
                            voice: this.instrumentMapper[id],
                            blockNumber: this.blockNumberMapper[id]
                        });
                    }

                    this._createTable();
                    this._updateWidgetWindowSize();
                    this.endTime = noteEndTime;
                    delete chordStartTimes[id];
                    delete startTime[id];
                    delete temp1[id];
                    delete temp2[id];
                }
            };

            /**
             * Handles the end of a musical note when a key is released.
             * @param {KeyboardEvent} event - The keyboard event.
             */
            const __keyboardup = function (event) {
                // Only release keys this keyboard started, so a keyup that arrives
                // after focus moved cannot record a note with no matching keydown.
                if (!current.has(event.keyCode)) return;

                current.delete(event.keyCode);
                __endNote(event);
            };

            // Ends any physical keys this keyboard is still holding. Called when it
            // hands the document key handlers to another keyboard.
            this._releaseActiveNotes = () => {
                for (const keyCode of Array.from(current)) {
                    current.delete(keyCode);
                    __endNote({ keyCode });
                }
            };

            this._registerDocumentKeyHandlers(__keyboarddown, __keyboardup);
        };

        /**
         * Rebuilds the MIDI pitch-to-key map from the current keyboard layout.
         * @private
         * @memberof MusicKeyboard
         */
        this._refreshNoteToKeyMap = () => {
            this.noteToKeyMap = {};
            const temperament = this.activity.logo.synth.inTemperament;
            const mapEnharmonics =
                getCurrentEDO(temperament) === 12 && isEquallyTempered(temperament);

            for (let idx = 0; idx < this.layout.length; idx++) {
                const key = this.layout[idx];
                if (key) {
                    this.noteToKeyMap[key.noteName.toString() + key.noteOctave.toString()] =
                        key.objId;
                    if (FIXEDSOLFEGE1 && FIXEDSOLFEGE1[key.noteName.toString()]) {
                        this.noteToKeyMap[
                            FIXEDSOLFEGE1[key.noteName.toString()] + "" + key.noteOctave
                        ] = key.objId; //convet solfege to alphabetic.
                    }
                    if (mapEnharmonics) {
                        const pitch = FIXEDSOLFEGE1[key.noteName] || key.noteName;
                        const step = NOTESFLAT.indexOf(pitch);
                        if (step !== -1) {
                            this.noteToKeyMap[NOTESSHARP[step] + key.noteOctave] ??= key.objId;
                        }
                    }
                }
            }
        };

        /**
         * Initiates MIDI functionality, allowing notes to be triggered by user interaction.
         * @memberof MusicKeyboard
         */
        this.doMIDI = () => {
            // The held notes of each MIDI input, by channel and note number, so the
            // same note held on two inputs or channels is two notes. Each keeps the
            // key, pitch, voice and block it started with, so an octave shift while
            // it is held does not change what is stopped and recorded. The clock is
            // the one the mouse and computer keyboard use, so all recorded notes
            // sort together.
            const activeNotes = this._midiActiveNotes || new Map();
            this._midiActiveNotes = activeNotes;
            const __heldNotes = event => {
                const input = event.currentTarget || null;
                if (!activeNotes.has(input)) activeNotes.set(input, {});
                return activeNotes.get(input);
            };
            const __noteId = event => (event.data[0] & 0x0f) + ":" + event.data[1];
            // Notes struck within this many milliseconds start together, so a chord
            // is recorded as one, as it is from the computer keyboard.
            const CHORDWINDOW = 100;
            let lastStartTime = null;

            this._refreshNoteToKeyMap();

            /**
             * Handler for starting a note on MIDI interaction.
             * @param {MouseEvent} event - The mouse event triggering the note start.
             * @param {HTMLElement} element - The HTML element representing the note.
             */
            const __startNote = (event, element) => {
                if (!element) return;
                const now = new Date().getTime();
                const startTime =
                    lastStartTime !== null && now - lastStartTime < CHORDWINDOW
                        ? lastStartTime
                        : now;
                lastStartTime = startTime;
                __heldNotes(event)[__noteId(event)] = {
                    startTime: startTime,
                    objId: element.id,
                    noteOctave: this.noteMapper[element.id],
                    voice: this.instrumentMapper[element.id],
                    blockNumber: this.blockNumberMapper[element.id]
                };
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
             * Handler for ending a note on MIDI interaction.
             * @param {MIDIMessageEvent} event - The MIDI message ending the note.
             */
            const __endNote = event => {
                // Ignore a note off for a note that was not started here, such as one
                // held down before MIDI was turned on.
                const held = __heldNotes(event);
                const note = held[__noteId(event)];
                if (!note) return;
                delete held[__noteId(event)];

                const element = this._mkbEl(note.objId);
                if (element) {
                    if (note.objId.includes("blackRow")) {
                        element.style.backgroundColor = "black";
                    } else {
                        element.style.backgroundColor = "white";
                    }
                }

                let duration = (new Date().getTime() - note.startTime) / 1000;
                this.activity.logo.synth.stopSound(0, note.voice, note.noteOctave);
                duration = this._roundNoteDuration(this._secondsToNoteValue(duration));

                this._notesPlayed.push({
                    startTime: note.startTime,
                    noteOctave: note.noteOctave,
                    objId: note.objId,
                    duration: duration,
                    voice: note.voice,
                    blockNumber: note.blockNumber
                });
                this._createTable();
            };

            /**
             * Finalizes any notes still held by a disconnected input. The device
             * can no longer send a note-off, so the note is stopped and recorded
             * here to avoid leaving it sounding.
             * @param {MIDIInput} input - The disconnected MIDI input.
             */
            const __finalizeHeldNotes = input => {
                const held = activeNotes.get(input);
                if (!held) return;
                // Another input may still hold the same key/voice/pitch.
                const stillHeld = note =>
                    Array.from(activeNotes.values()).some(notes =>
                        Object.values(notes).some(
                            other =>
                                other.objId === note.objId &&
                                other.voice === note.voice &&
                                other.noteOctave === note.noteOctave
                        )
                    );
                for (const noteId of Object.keys(held)) {
                    const note = held[noteId];
                    delete held[noteId];
                    if (!stillHeld(note)) {
                        const element = this._mkbEl(note.objId);
                        if (element) {
                            if (note.objId.includes("blackRow")) {
                                element.style.backgroundColor = "black";
                            } else {
                                element.style.backgroundColor = "white";
                            }
                        }
                        this.activity.logo.synth.stopSound(0, note.voice, note.noteOctave);
                    }
                    let duration = (new Date().getTime() - note.startTime) / 1000;
                    duration = this._roundNoteDuration(this._secondsToNoteValue(duration));
                    this._notesPlayed.push({
                        startTime: note.startTime,
                        noteOctave: note.noteOctave,
                        objId: note.objId,
                        duration: duration,
                        voice: note.voice,
                        blockNumber: note.blockNumber
                    });
                    this._createTable();
                }
                activeNotes.delete(input);
            };

            /**
             * Converts a MIDI note number to a pitch and octave.
             * @param {number} num - The MIDI note number.
             * @returns {Array<string>} An array containing two possible pitch names and the octave.
             * @memberof MusicKeyboard
             */
            const numberToPitch = num => {
                const offset = 4;
                const currentEDO = getCurrentEDO(this.activity.logo.synth.inTemperament);
                const octave = offset + Math.floor((num - 60) / currentEDO);
                const noteNames = generateNoteNames(currentEDO);
                const pitch1 = noteNames[num % currentEDO];
                return [pitch1, pitch1, octave];
            };

            //event attributes : timeStamp , data
            //data : length -3 [0] : status: noteOn (0x90) / noteOff (0x80), plus the channel
            //                 [1] : noteNumber : middle C always 60
            //                 [2] : velocity ,(currently not used).

            /**
             * Handles MIDI messages, triggering note start or end events based on the MIDI data.
             * @param {MIDIMessageEvent} event - The MIDI message event containing note information.
             * @memberof MusicKeyboard
             */
            const onMIDIMessage = event => {
                // The high nibble of the status byte is the message type and the low
                // nibble is the channel. Only notes go to the keys: pedals, pitch bend,
                // pressure and clock messages carry other values in data[1].
                const command = event.data[0] & 0xf0;
                if (command !== 0x90 && command !== 0x80) return;

                const pitchOctave = numberToPitch(event.data[1]);
                const pitch1 = pitchOctave[0];
                const pitch2 = pitchOctave[1];
                const octave = pitchOctave[2];
                const key =
                    this.noteToKeyMap[pitch1 + "" + octave] ||
                    this.noteToKeyMap[pitch2 + "" + octave];
                // A note on with velocity 0 is a note off.
                if (command === 0x90 && event.data[2] !== 0) {
                    __startNote(event, this._mkbEl(key));
                } else {
                    __endNote(event);
                }
            };

            /**
             * Attaches message listeners to the inputs currently connected and
             * detaches them from inputs that have gone away. Keeps the widget
             * state in sync with the available inputs.
             * @param {MIDIAccess} midiAccess - The current MIDI access object.
             * @memberof MusicKeyboard
             */
            const __syncInputs = midiAccess => {
                if (!midiAccess || !midiAccess.inputs) return;

                this._midiInputs = this._midiInputs || new Set();

                const connected = [];
                midiAccess.inputs.forEach(input => {
                    if (input.state === "disconnected") return;
                    connected.push(input);
                    if (this._midiInputs.has(input)) return;
                    input.addEventListener("midimessage", this._midiHandler);
                    this._midiInputs.add(input);
                });

                // An unplugged device no longer sends through the listener we
                // attached, so detach it and stop tracking it.
                const connectedSet = new Set(connected);
                this._midiInputs.forEach(input => {
                    if (connectedSet.has(input)) return;
                    __finalizeHeldNotes(input);
                    input.removeEventListener("midimessage", this._midiHandler || onMIDIMessage);
                    this._midiInputs.delete(input);
                });

                if (this.midiButton) {
                    this.midiButton.style.background = connected.length ? "#00FF00" : "";
                }
                if (connected.length) {
                    this.activity.textMsg(_("MIDI device present."), 3000);
                    this.midiON = true;
                } else {
                    this.activity.textMsg(_("No MIDI device found."), 3000);
                    this.midiON = false;
                }
            };

            /**
             * Success callback function triggered upon receiving MIDI access.
             * Initializes MIDI widget and sets up MIDI event handlers.
             * @param {MIDIAccess} midiAccess - The MIDI access object containing MIDI inputs and outputs.
             * @memberof MusicKeyboard
             */
            const onMIDISuccess = midiAccess => {
                const previousAccess = this.midiAccess;
                this.midiAccess = midiAccess;
                if (this._midiClosed) return;

                // Re-init: keep the existing handler/sync closure so the session
                // that owns the held notes also reconciles the new access.
                if (this._midiHandler) {
                    const syncInputs = this._midiSyncInputs || __syncInputs;
                    if (!this._midiStateChangeHandler) {
                        this._midiStateChangeHandler = () => {
                            if (!this._midiClosed) syncInputs(this.midiAccess);
                        };
                    }
                    if (
                        previousAccess &&
                        this._midiStateChangeHandler &&
                        typeof previousAccess.removeEventListener === "function"
                    ) {
                        previousAccess.removeEventListener(
                            "statechange",
                            this._midiStateChangeHandler
                        );
                    }
                    if (
                        midiAccess &&
                        this._midiStateChangeHandler &&
                        typeof midiAccess.addEventListener === "function"
                    ) {
                        midiAccess.addEventListener("statechange", this._midiStateChangeHandler);
                    }
                    syncInputs(midiAccess);
                    return;
                }

                this._midiHandler = onMIDIMessage;
                this._midiSyncInputs = __syncInputs;
                this._midiStateChangeHandler = () => {
                    if (!this._midiClosed) __syncInputs(this.midiAccess);
                };
                if (midiAccess && typeof midiAccess.addEventListener === "function") {
                    midiAccess.addEventListener("statechange", this._midiStateChangeHandler);
                }
                __syncInputs(midiAccess);
            };

            /**
             * Failure callback function triggered upon failing to get MIDI access in the browser.
             * Displays an error message and updates MIDI state accordingly.
             * @memberof MusicKeyboard
             */
            const onMIDIFailure = () => {
                this.activity.errorMsg(_("Failed to get MIDI access in browser."), 3000);
                this.midiON = false;
            };

            /**
             * Requests MIDI access from the browser and initializes MIDI-related functionality.
             * Calls success or failure callback functions based on the result of the request.
             * @memberof MusicKeyboard
             */
            // Browsers without Web MIDI, such as Safari, have no requestMIDIAccess.
            if (typeof navigator.requestMIDIAccess !== "function") {
                onMIDIFailure();
                return;
            }
            const request = navigator.requestMIDIAccess();
            const isStale = () => this._midiClosed || this._midiRequest !== request;
            this._midiRequest = request;
            request.then(
                midiAccess => {
                    if (!isStale()) onMIDISuccess(midiAccess);
                },
                () => {
                    if (!isStale()) onMIDIFailure();
                }
            );
        };

        /**
         * Shifts keyboard octaves higher (+1) or lower (-1).
         * @param {number} delta
         */
        this.shiftOctave = function (delta) {
            if (!this.octaves || this.octaves.length === 0) return;

            // Filter octaves for pitched notes only (exclude "hertz")
            const pitchedOctaves = [];
            for (let i = 0; i < this.octaves.length; i++) {
                if (this.noteNames && this.noteNames[i] !== "hertz") {
                    pitchedOctaves.push(this.octaves[i]);
                }
            }
            if (pitchedOctaves.length === 0) return;

            const minOct = Math.min(...pitchedOctaves);
            const maxOct = Math.max(...pitchedOctaves);

            if (delta > 0 && maxOct >= 8) return;
            if (delta < 0 && minOct <= 1) return;

            for (let i = 0; i < this.octaves.length; i++) {
                if (this.noteNames && this.noteNames[i] !== "hertz") {
                    this.octaves[i] += delta;
                }
            }

            if (this.displayLayout) {
                for (let i = 0; i < this.displayLayout.length; i++) {
                    if (
                        this.displayLayout[i].noteName !== "hertz" &&
                        this.displayLayout[i].noteOctave !== undefined
                    ) {
                        this.displayLayout[i].noteOctave += delta;
                    }
                }
            }

            if (this.layout) {
                for (let i = 0; i < this.layout.length; i++) {
                    if (
                        this.layout[i].noteName !== "hertz" &&
                        this.layout[i].noteOctave !== undefined
                    ) {
                        this.layout[i].noteOctave += delta;
                    }
                }
            }

            // Draw the keys again from the shifted layout, so every key gets its new
            // label, note and handlers. The key ids count white and black keys
            // separately, so they can not be looked up by layout index. End any key
            // still held first, since the new handlers would never release it.
            if (this.keyboardDiv && typeof this._createKeyboard === "function") {
                if (typeof this._releaseActiveNotes === "function") {
                    this._releaseActiveNotes();
                }
                this._createKeyboard();
                this._refreshNoteToKeyMap();
            }

            if (typeof this._createTable === "function") {
                this._createTable();
            }
        };
    }
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicKeyboardInput;
}
