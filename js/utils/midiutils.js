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

   _, getCurrentEDO, generateNoteNames, SOLFEGECONVERSIONTABLE, SHARP, FLAT
 */

/* exported MidiUtils */

/**
 * Shared Web MIDI service used by blocks, widgets, and the toolbar indicator.
 * Owned by Activity as `activity.midi` and independent of any open widget.
 */
class MidiUtils {
    /**
     * @param {Object} [activity] - The Activity singleton.
     */
    constructor(activity) {
        this.activity = activity || null;
        this.midiAccess = null;
        this.inputs = new Map();
        this.outputs = new Map();
        this._inputHandlers = new Map();
        this._outputPorts = new Map();
        this._requestPromise = null;
        this._accessStateHandler = event => this.handleStateChange(event);
        this._accessAttached = false;
        this.available = false;
        this._temperament = "equal";

        this.lastNote = "C4";
        this.lastPitch = "C4";
        this.lastMidiNote = "C4";
        this.lastNoteNumber = 60;
        this.lastVelocity = 0;
        this.lastChannel = 1;
        this.lastController = null;
        this.lastCC = null;
        this.lastCCValue = 0;
        this.lastEvent = null;

        this.activeDevices = { inputs: [], outputs: [] };
        this.activeDeviceList = [];

        this.captureMode = false;
        this.isCapturing = false;
        this._captureCallback = null;
        this._captureCount = 0;

        this._noteListeners = new Map();
        this._ccListeners = new Map();
        this._stateListeners = new Set();
        this._listenerCounter = 0;
        this._noteTimers = new Set();

        this._indicatorElement = null;
        this._indicatorClickHandler = null;
        this._indicatorKeyHandler = null;
    }

    /**
     * Active input ports.
     * @returns {Object[]}
     */
    get activeInputs() {
        return Array.from(this.inputs.values());
    }

    /**
     * Active output ports.
     * @returns {Object[]}
     */
    get activeOutputs() {
        return Array.from(this.outputs.values());
    }

    /**
     * Active input and output ports.
     * @returns {Object[]}
     */
    get activeDeviceListCurrent() {
        return this.activeDeviceList;
    }

    /**
     * @returns {Object[]} Active input ports.
     */
    getInputs() {
        return this.activeInputs;
    }

    /**
     * @returns {Object[]} Active output ports.
     */
    getOutputs() {
        return this.activeOutputs;
    }

    /**
     * @returns {Object[]} All active ports.
     */
    getDevices() {
        return this.activeDeviceList;
    }

    /**
     * Translates a string when the i18n `_` helper is available.
     * @param {String} text - Text to translate.
     * @returns {String}
     */
    _t(text) {
        return typeof _ === "function" ? _(text) : text;
    }

    /**
     * Starts the service: binds the toolbar indicator and requests MIDI access.
     * @returns {Promise<Object|null>}
     */
    init() {
        this._bindIndicator();
        return this.requestAccess();
    }

    /**
     * Returns a promise for Web MIDI access. Failures resolve to null so
     * projects without a MIDI device can still run normally.
     * @returns {Promise<Object|null>}
     */
    requestAccess() {
        this._bindIndicator();
        if (this._requestPromise) return this._requestPromise;

        const request = typeof navigator !== "undefined" ? navigator.requestMIDIAccess : undefined;
        if (typeof request !== "function") {
            this.available = false;
            this._updateActiveLists();
            this._updateIndicator();
            return Promise.resolve(null);
        }

        let accessPromise;
        try {
            accessPromise = Promise.resolve(request.call(navigator));
        } catch (e) {
            accessPromise = Promise.reject(e);
        }

        this._requestPromise = accessPromise
            .then(access => {
                if (!access) {
                    this.available = false;
                    this._requestPromise = null;
                    this._updateActiveLists();
                    this._updateIndicator();
                    return null;
                }

                this.midiAccess = access;
                this.available = true;
                this._attachAccessStateHandler(access);
                this.syncDevices();
                return access;
            })
            .catch(() => {
                this.midiAccess = null;
                this.available = false;
                this._requestPromise = null;
                this._updateActiveLists();
                this._updateIndicator();
                return null;
            });

        return this._requestPromise;
    }

    /**
     * Attaches the Web MIDI access-level state change listener.
     * @param {Object} access - MIDIAccess object.
     * @returns {void}
     */
    _attachAccessStateHandler(access) {
        if (!access || this._accessAttached) return;
        if (typeof access.addEventListener === "function") {
            access.addEventListener("statechange", this._accessStateHandler);
            this._accessAttached = true;
        } else {
            access.onstatechange = this._accessStateHandler;
            this._accessAttached = true;
        }
    }

    /**
     * Normalizes port collections (MIDIInputMap/MIDIOutputMap/arrays/objects).
     * @param {*} collection - Port collection.
     * @returns {Object[]}
     */
    _portValues(collection) {
        if (!collection) return [];
        if (typeof collection.values === "function") {
            return Array.from(collection.values());
        }
        if (Array.isArray(collection)) return collection.slice();
        if (typeof collection === "object") return Object.values(collection);
        return [];
    }

    /**
     * Returns a stable id for a MIDI port.
     * @param {Object} port - MIDI port.
     * @param {Number} [fallback] - Fallback index.
     * @returns {String}
     */
    _portId(port, fallback) {
        if (port && port.id !== undefined && port.id !== null) return String(port.id);
        if (port && port.name !== undefined && port.name !== null) return String(port.name);
        return "port-" + (fallback === undefined ? 0 : fallback);
    }

    /**
     * Synchronizes local port maps with `midiAccess.inputs` and `.outputs`.
     * @returns {void}
     */
    syncDevices() {
        const access = this.midiAccess;
        if (!access) {
            this._updateActiveLists();
            this._updateIndicator();
            return;
        }

        const currentInputs = this._portValues(access.inputs);
        const currentOutputs = this._portValues(access.outputs);
        const seenInputs = new Set();
        const seenOutputs = new Set();

        currentInputs.forEach((port, index) => {
            if (!port || port.state === "disconnected") return;
            const id = this._portId(port, index);
            seenInputs.add(id);
            if (this.inputs.get(id) !== port) {
                this._detachInput(id);
                this._attachInput(port, id);
            }
        });

        currentOutputs.forEach((port, index) => {
            if (!port || port.state === "disconnected") return;
            const id = this._portId(port, index);
            seenOutputs.add(id);
            if (this.outputs.get(id) !== port) {
                this._attachOutput(port, id);
            }
        });

        for (const id of Array.from(this.inputs.keys())) {
            if (!seenInputs.has(id)) this._detachInput(id);
        }
        for (const id of Array.from(this.outputs.keys())) {
            if (!seenOutputs.has(id)) this.outputs.delete(id);
        }

        this._updateActiveLists();
        this._updateIndicator();
    }

    /**
     * Alias for syncDevices().
     * @returns {void}
     */
    refreshDevices() {
        this.syncDevices();
    }

    /**
     * Attaches a message listener to an input port.
     * @param {Object} port - MIDI input port.
     * @param {String} id - Port id.
     * @returns {void}
     */
    _attachInput(port, id) {
        if (!port) return;
        this._detachInput(id);
        const handler = message => this.handleMidiMessage(message, port);
        if (typeof port.addEventListener === "function") {
            port.addEventListener("midimessage", handler);
        } else {
            port.onmidimessage = handler;
        }
        this._inputHandlers.set(id, { port, handler });
        this.inputs.set(id, port);
    }

    /**
     * Detaches a listener from an input port and removes it from the map.
     * @param {String} id - Port id.
     * @returns {void}
     */
    _detachInput(id) {
        const entry = this._inputHandlers.get(id);
        if (entry) {
            const { port, handler } = entry;
            if (typeof port.removeEventListener === "function") {
                port.removeEventListener("midimessage", handler);
            } else if (port.onmidimessage === handler) {
                port.onmidimessage = null;
            }
            this._inputHandlers.delete(id);
        }
        this.inputs.delete(id);
    }

    /**
     * Adds an output port to the active output map.
     * @param {Object} port - MIDI output port.
     * @param {String} id - Port id.
     * @returns {void}
     */
    _attachOutput(port, id) {
        if (!port) return;
        this._outputPorts.set(id, port);
        this.outputs.set(id, port);
    }

    /**
     * Updates the active device list snapshot.
     * @returns {void}
     */
    _updateActiveLists() {
        const inputs = this.activeInputs;
        const outputs = this.activeOutputs;
        this.activeDevices = { inputs, outputs };
        this.activeDeviceList = inputs.concat(outputs);
    }

    /**
     * Handles MIDI connect/disconnect state change events.
     * @param {Object} event - MIDIConnectionEvent.
     * @returns {void}
     */
    handleStateChange(event) {
        if (!event || !event.port) {
            this.syncDevices();
            return;
        }

        const port = event.port;
        const rawType = event.type === "input" || event.type === "output" ? event.type : port.type;
        const type = rawType === undefined || rawType === null ? "" : String(rawType).toLowerCase();
        const state = String(port.state || event.state || "connected").toLowerCase();
        const disconnected = state === "disconnected" || state === "closed";
        const id = this._portId(port);

        if (type === "input") {
            if (disconnected) this._detachInput(id);
            else this._attachInput(port, id);
        } else if (type === "output") {
            if (disconnected) this.outputs.delete(id);
            else this._attachOutput(port, id);
        } else if (event.input instanceof Object) {
            if (disconnected) this._detachInput(this._portId(event.input));
            else this._attachInput(event.input, this._portId(event.input));
        } else if (event.output instanceof Object) {
            if (disconnected) this.outputs.delete(this._portId(event.output));
            else this._attachOutput(event.output, this._portId(event.output));
        } else {
            this.syncDevices();
            return;
        }

        this._updateActiveLists();
        this._updateIndicator();
        this._notifyStateListeners({ type: "statechange", port, connected: !disconnected });
    }

    /**
     * Current temperament used to map MIDI note numbers to pitch names.
     * @returns {String}
     */
    _getTemperament() {
        return this.activity?.logo?.synth?.inTemperament || this._temperament || "equal";
    }

    /**
     * Parses raw MIDI data for a note on, note off, or control change message.
     * @param {Object|ArrayLike<Number>} input - MIDI message event or raw data.
     * @param {String} [temperament] - Temperament name.
     * @returns {Object|null}
     */
    static parseMIDIMessage(input, temperament = "equal") {
        const raw =
            input && typeof input === "object" && input.data !== undefined ? input.data : input;
        if (!raw || typeof raw.length !== "number" || raw.length < 2) return null;
        if (raw.length < 3) return null;

        const statusByte = Number(raw[0]);
        if (!Number.isFinite(statusByte)) return null;
        const command = statusByte & 0xf0;
        const channel = (statusByte & 0x0f) + 1;
        const data1 = Math.max(0, Math.min(127, Math.trunc(Number(raw[1]) || 0)));
        const data2 = Math.max(0, Math.min(127, Math.trunc(Number(raw[2]) || 0)));

        let type;
        if (command === 0x90) {
            type = data2 === 0 ? "noteoff" : "noteon";
        } else if (command === 0x80) {
            type = "noteoff";
        } else if (command === 0xb0) {
            type = "cc";
        } else {
            return null;
        }

        const rawArray = Array.from(raw);
        if (type === "cc") {
            return {
                type,
                messageType: type,
                command,
                status: statusByte,
                statusByte,
                channel,
                controller: data1,
                cc: data1,
                controllerNumber: data1,
                value: data2,
                ccValue: data2,
                raw: rawArray
            };
        }

        const noteNumber = data1;
        const pitch = MidiUtils.noteNumberToPitch(noteNumber, temperament);
        const octaveMatch = pitch.match(/(-?\d+)$/);
        const octave = octaveMatch ? Number(octaveMatch[1]) : 4;
        const noteName = pitch.replace(/-?\d+$/, "");

        return {
            type,
            messageType: type,
            command,
            status: statusByte,
            statusByte,
            channel,
            note: pitch,
            noteName,
            pitch,
            octave,
            noteNumber,
            velocity: data2,
            releaseVelocity: type === "noteoff" ? data2 : undefined,
            raw: rawArray
        };
    }

    /**
     * Parses a message using the activity's current temperament.
     * @param {Object|ArrayLike<Number>} input - MIDI message event or raw data.
     * @returns {Object|null}
     */
    parseMessage(input) {
        return MidiUtils.parseMIDIMessage(input, this._getTemperament());
    }

    /**
     * Instance alias for parseMessage().
     * @param {Object|ArrayLike<Number>} input - MIDI message event or raw data.
     * @returns {Object|null}
     */
    parseMIDIMessage(input) {
        return this.parseMessage(input);
    }

    /**
     * Converts a MIDI note number to a pitch name (e.g. 60 -> C4).
     * @param {Number} noteNumber - MIDI note number.
     * @param {String} [temperament] - Temperament name.
     * @returns {String}
     */
    static noteNumberToPitch(noteNumber, temperament = "equal") {
        const num = Number(noteNumber);
        if (!Number.isFinite(num)) return "C4";

        let edo = 12;
        try {
            if (typeof getCurrentEDO === "function") {
                edo = Number(getCurrentEDO(temperament));
            }
        } catch (e) {
            edo = 12;
        }
        if (!Number.isFinite(edo) || edo < 1) edo = 12;

        let names = null;
        try {
            if (typeof generateNoteNames === "function") {
                names = generateNoteNames(edo);
            }
        } catch (e) {
            names = null;
        }
        if (!Array.isArray(names) || names.length === 0) {
            names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
            edo = 12;
        }

        const offset = 4;
        const octave = offset + Math.floor((num - 60) / edo);
        const index = (((num - 60) % edo) + edo) % edo;
        const name = names[index] !== undefined ? names[index] : names[0];
        return name + octave;
    }

    /**
     * Instance wrapper for note-number pitch conversion.
     * @param {Number} noteNumber - MIDI note number.
     * @returns {String}
     */
    noteNumberToPitch(noteNumber) {
        return MidiUtils.noteNumberToPitch(noteNumber, this._getTemperament());
    }

    /**
     * Converts a pitch name (C4, c#4, D♭4, do4, ...) to a MIDI note number.
     * @param {String|Number} pitch - Pitch name or MIDI note number.
     * @returns {Number|null}
     */
    static pitchToMIDINumber(pitch) {
        if (typeof pitch === "number" && Number.isFinite(pitch)) {
            return Math.max(0, Math.min(127, Math.round(pitch)));
        }
        if (typeof pitch !== "string") return null;

        const text = pitch.trim();
        if (!text) return null;

        const western = text.match(/^([A-Ga-g])([#♯b♭]?)(-?\d+)$/);
        if (western) {
            const letters = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
            const letter = western[1].toLowerCase();
            const accidental = western[2];
            let semitone = letters[letter];
            if (accidental === "#" || accidental === "♯") semitone += 1;
            else if (accidental === "b" || accidental === "♭") semitone -= 1;
            const octave = Number(western[3]);
            return (octave + 1) * 12 + semitone;
        }

        const solfege = text.match(/^(do|re|mi|fa|sol|la|ti)([#♯b♭]?)(-?\d+)$/i);
        if (solfege) {
            const offsets = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, ti: 11 };
            const name = solfege[1].toLowerCase();
            let semitone = offsets[name];
            const accidental = solfege[2];
            if (accidental === "#" || accidental === "♯") semitone += 1;
            else if (accidental === "b" || accidental === "♭") semitone -= 1;
            const octave = Number(solfege[3]);
            return (octave + 1) * 12 + semitone;
        }

        return null;
    }

    /**
     * Instance wrapper for pitch to MIDI note conversion.
     * @param {String|Number} pitch - Pitch name or MIDI note number.
     * @returns {Number|null}
     */
    pitchToMIDINumber(pitch) {
        return MidiUtils.pitchToMIDINumber(pitch);
    }

    /**
     * Builds the event object delivered to listeners.
     * @param {Object} parsed - Parsed MIDI message.
     * @param {Object} [source] - Source input port.
     * @returns {Object}
     */
    _buildEvent(parsed, source) {
        const isNote = parsed.type === "noteon" || parsed.type === "noteoff";
        const event = {
            type: isNote ? MidiUtils.NOTE_EVENT : MidiUtils.CC_EVENT,
            eventType: parsed.type,
            messageType: parsed.type,
            data: parsed,
            raw: parsed.raw,
            message: parsed.raw,
            channel: parsed.channel,
            input: source || null,
            source: source || null
        };

        if (isNote) {
            event.note = parsed.pitch;
            event.pitch = parsed.pitch;
            event.noteName = parsed.noteName;
            event.noteNumber = parsed.noteNumber;
            event.octave = parsed.octave;
            event.velocity = parsed.velocity;
            event.isNoteOn = parsed.type === "noteon";
            event.isNoteOff = parsed.type === "noteoff";
        } else {
            event.controller = parsed.controller;
            event.cc = parsed.cc;
            event.controllerNumber = parsed.controller;
            event.value = parsed.value;
            event.ccValue = parsed.ccValue;
            event.isCC = true;
        }

        return event;
    }

    /**
     * Handles an incoming MIDI message, updates state, and dispatches events.
     * @param {Object|ArrayLike<Number>} dataOrEvent - MIDI message event or data.
     * @param {Object} [input] - Source input port.
     * @returns {Object|null} Parsed message.
     */
    handleMidiMessage(dataOrEvent, input) {
        const parsed = this.parseMessage(dataOrEvent);
        if (!parsed) return null;

        const source =
            input || (dataOrEvent && (dataOrEvent.currentTarget || dataOrEvent.target)) || null;
        const event = this._buildEvent(parsed, source);
        this.lastEvent = parsed;

        if (parsed.type === "noteon" || parsed.type === "noteoff") {
            this.lastNote = parsed.pitch;
            this.lastPitch = parsed.pitch;
            this.lastMidiNote = parsed.pitch;
            this.lastNoteNumber = parsed.noteNumber;
            this.lastChannel = parsed.channel;
            if (parsed.type === "noteon") {
                this.lastVelocity = parsed.velocity;
            }
            this._emitNote(event);
            if (parsed.type === "noteon" && this.captureMode) {
                if (typeof this._captureCallback === "function") {
                    try {
                        this._captureCallback(event);
                    } catch (e) {
                        // Ignore capture callback errors so MIDI input keeps flowing.
                    }
                } else {
                    this._appendCapturedNote(parsed);
                }
            }
        } else if (parsed.type === "cc") {
            this.lastController = parsed.controller;
            this.lastCC = parsed.controller;
            this.lastCCValue = parsed.value;
            this.lastChannel = parsed.channel;
            this._emitCC(event);
        }

        return parsed;
    }

    /**
     * Alias for handleMidiMessage().
     * @param {Object|ArrayLike<Number>} dataOrEvent - MIDI message event or data.
     * @param {Object} [input] - Source input port.
     * @returns {Object|null}
     */
    onMidiMessage(dataOrEvent, input) {
        return this.handleMidiMessage(dataOrEvent, input);
    }

    /**
     * Emits a note event to registered listeners and the stage.
     * @param {Object} event - MIDI note event.
     * @returns {void}
     */
    _emitNote(event) {
        for (const callback of Array.from(this._noteListeners.values())) {
            try {
                callback(event);
            } catch (e) {
                // A listener failure must not stop other MIDI listeners.
            }
        }
        this._dispatchStageEvent(event);
    }

    /**
     * Emits a control change event to registered listeners and the stage.
     * @param {Object} event - MIDI CC event.
     * @returns {void}
     */
    _emitCC(event) {
        for (const callback of Array.from(this._ccListeners.values())) {
            try {
                callback(event);
            } catch (e) {
                // A listener failure must not stop other MIDI listeners.
            }
        }
        this._dispatchStageEvent(event);
    }

    /**
     * Dispatches an event on the canvas stage when available.
     * @param {Object} event - MIDI event.
     * @returns {void}
     */
    _dispatchStageEvent(event) {
        const stage = this.activity?.stage;
        if (!stage || typeof stage.dispatchEvent !== "function") return;
        try {
            if (event.target === undefined) event.target = stage;
            stage.dispatchEvent(event);
        } catch (e) {
            // Stage event dispatch is optional.
        }
    }

    /**
     * Registers a note event callback.
     * @param {Function} callback - Event callback.
     * @param {String} [key] - Optional registration key.
     * @returns {String} The registration key.
     */
    addNoteListener(callback, key) {
        const id = key !== undefined ? String(key) : "note-" + ++this._listenerCounter;
        if (typeof callback === "function") this._noteListeners.set(id, callback);
        return id;
    }

    /**
     * Removes a note listener by key or callback reference.
     * @param {String|Function} keyOrCallback - Key or callback.
     * @returns {void}
     */
    removeNoteListener(keyOrCallback) {
        if (this._noteListeners.has(keyOrCallback)) {
            this._noteListeners.delete(keyOrCallback);
            return;
        }
        for (const [key, callback] of this._noteListeners.entries()) {
            if (callback === keyOrCallback) this._noteListeners.delete(key);
        }
    }

    /**
     * Registers a control change callback.
     * @param {Function} callback - Event callback.
     * @param {String} [key] - Optional registration key.
     * @returns {String} The registration key.
     */
    addCCListener(callback, key) {
        const id = key !== undefined ? String(key) : "cc-" + ++this._listenerCounter;
        if (typeof callback === "function") this._ccListeners.set(id, callback);
        return id;
    }

    /**
     * Alias for addCCListener().
     * @param {Function} callback - Event callback.
     * @param {String} [key] - Optional registration key.
     * @returns {String}
     */
    addControlChangeListener(callback, key) {
        return this.addCCListener(callback, key);
    }

    /**
     * Removes a control change listener by key or callback reference.
     * @param {String|Function} keyOrCallback - Key or callback.
     * @returns {void}
     */
    removeCCListener(keyOrCallback) {
        if (this._ccListeners.has(keyOrCallback)) {
            this._ccListeners.delete(keyOrCallback);
            return;
        }
        for (const [key, callback] of this._ccListeners.entries()) {
            if (callback === keyOrCallback) this._ccListeners.delete(key);
        }
    }

    /**
     * Alias for removeCCListener().
     * @param {String|Function} keyOrCallback - Key or callback.
     * @returns {void}
     */
    removeControlChangeListener(keyOrCallback) {
        this.removeCCListener(keyOrCallback);
    }

    /**
     * Registers a device connection state listener.
     * @param {Function} callback - State callback.
     * @returns {void}
     */
    addStateChangeListener(callback) {
        if (typeof callback === "function") this._stateListeners.add(callback);
    }

    /**
     * Removes a device connection state listener.
     * @param {Function} callback - State callback.
     * @returns {void}
     */
    removeStateChangeListener(callback) {
        this._stateListeners.delete(callback);
    }

    /**
     * Notifies device state listeners.
     * @param {Object} event - State event.
     * @returns {void}
     */
    _notifyStateListeners(event) {
        for (const callback of Array.from(this._stateListeners)) {
            try {
                callback(event);
            } catch (e) {
                // Ignore state listener errors.
            }
        }
    }

    /**
     * Returns the first available MIDI output port.
     * @returns {Object|null}
     */
    _getOutput() {
        if (this.outputs.size > 0) return this.outputs.values().next().value;
        const outputs = this._portValues(this.midiAccess?.outputs);
        return outputs.length > 0 ? outputs[0] : null;
    }

    /**
     * Sends a MIDI note on followed by a note off after the requested duration.
     * @param {String|Number} pitchOrNumber - Pitch name or MIDI note number.
     * @param {Number} [durationSeconds] - Note duration in seconds.
     * @param {Number} [channel] - MIDI channel (1-16).
     * @param {Number} [velocity] - MIDI velocity (0-127).
     * @returns {Boolean} True if sent.
     */
    sendNote(pitchOrNumber, durationSeconds = 0.5, channel = 1, velocity = 127) {
        const output = this._getOutput();
        if (!output || typeof output.send !== "function") return false;

        const parsedNumber = MidiUtils.pitchToMIDINumber(pitchOrNumber);
        const noteNumber = Math.max(
            0,
            Math.min(127, parsedNumber === null ? 60 : Math.round(parsedNumber))
        );
        const rawChannel = Number(channel);
        const ch = Math.max(
            1,
            Math.min(16, Number.isFinite(rawChannel) ? Math.trunc(rawChannel) : 1)
        );
        const rawVelocity = Number(velocity);
        const vel = Math.max(
            0,
            Math.min(127, Number.isFinite(rawVelocity) ? Math.round(rawVelocity) : 127)
        );
        const rawDuration = Number(durationSeconds);
        const seconds = Number.isFinite(rawDuration) ? Math.max(0, rawDuration) : 0;
        const status = 0x90 | (ch - 1);
        const offStatus = 0x80 | (ch - 1);

        try {
            output.send([status, noteNumber, vel]);
        } catch (e) {
            return false;
        }

        const timer = setTimeout(() => {
            this._noteTimers.delete(timer);
            try {
                output.send([offStatus, noteNumber, 0]);
            } catch (e) {
                // The output may have been disconnected before the note ended.
            }
        }, seconds * 1000);
        this._noteTimers.add(timer);
        return true;
    }

    /**
     * Alias for sendNote().
     * @param {String|Number} pitchOrNumber - Pitch name or MIDI note number.
     * @param {Number} [durationSeconds] - Note duration in seconds.
     * @param {Number} [channel] - MIDI channel (1-16).
     * @param {Number} [velocity] - MIDI velocity (0-127).
     * @returns {Boolean}
     */
    sendMidiNote(pitchOrNumber, durationSeconds = 0.5, channel = 1, velocity = 127) {
        return this.sendNote(pitchOrNumber, durationSeconds, channel, velocity);
    }

    /**
     * Sends a MIDI control change message.
     * @param {Number} controller - Controller number (0-127).
     * @param {Number} value - Controller value (0-127).
     * @param {Number} [channel] - MIDI channel (1-16).
     * @returns {Boolean}
     */
    sendCC(controller, value, channel = 1) {
        const output = this._getOutput();
        if (!output || typeof output.send !== "function") return false;
        const rawController = Number(controller);
        const rawChannel = Number(channel);
        const rawValue = Number(value);
        const ctrl = Math.max(
            0,
            Math.min(127, Number.isFinite(rawController) ? Math.trunc(rawController) : 0)
        );
        const ch = Math.max(
            1,
            Math.min(16, Number.isFinite(rawChannel) ? Math.trunc(rawChannel) : 1)
        );
        const val = Math.max(
            0,
            Math.min(127, Number.isFinite(rawValue) ? Math.trunc(rawValue) : 0)
        );
        try {
            output.send([0xb0 | (ch - 1), ctrl, val]);
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Starts recording incoming MIDI note-on events.
     * @param {Function} [callback] - Optional custom capture callback.
     * @returns {Boolean}
     */
    startCapture(callback = null) {
        this.captureMode = true;
        this.isCapturing = true;
        this._captureCallback = typeof callback === "function" ? callback : null;
        this._updateIndicator();
        return true;
    }

    /**
     * Stops recording incoming MIDI note-on events.
     * @returns {Boolean}
     */
    stopCapture() {
        this.captureMode = false;
        this.isCapturing = false;
        this._captureCallback = null;
        this._updateIndicator();
        return false;
    }

    /**
     * Toggles capture mode.
     * @returns {Boolean} The new capture state.
     */
    toggleCapture() {
        if (this.captureMode) {
            this.stopCapture();
            return false;
        }
        this.startCapture();
        return true;
    }

    /**
     * @returns {Boolean} Whether capture mode is active.
     */
    isCaptureMode() {
        return this.captureMode;
    }

    /**
     * Converts a Western pitch name to the solfege label stored by pitch blocks.
     * @param {String} noteName - Note name such as C♯ or D♭.
     * @returns {String}
     */
    _pitchNameToSolfege(noteName) {
        const table = typeof SOLFEGECONVERSIONTABLE !== "undefined" ? SOLFEGECONVERSIONTABLE : null;
        if (table && table[noteName]) return table[noteName];

        const match = String(noteName || "").match(/^([A-Ga-g])([#♯b♭]?)$/);
        if (!match) return "do";
        const base = { c: "do", d: "re", e: "mi", f: "fa", g: "sol", a: "la", b: "ti" };
        const name = base[match[1].toLowerCase()];
        const accidental = match[2];
        if (accidental === "#" || accidental === "♯")
            return name + (typeof SHARP !== "undefined" ? SHARP : "♯");
        if (accidental === "b" || accidental === "♭")
            return name + (typeof FLAT !== "undefined" ? FLAT : "♭");
        return name;
    }

    /**
     * Builds a standard saved note stack for a captured MIDI note.
     * @param {Object} parsed - Parsed MIDI message.
     * @param {Number} x - Root x position.
     * @param {Number} y - Root y position.
     * @returns {Array<Array>} Block stack data.
     */
    _buildCapturedNoteStack(parsed, x, y) {
        const solfege = this._pitchNameToSolfege(parsed.noteName);
        const octave = Number.isFinite(parsed.octave) ? parsed.octave : 4;
        return [
            [0, "newnote", x, y, [null, 1, 4, 8]],
            [1, "divide", 0, 0, [0, 2, 3]],
            [2, ["number", { value: 1 }], 0, 0, [1]],
            [3, ["number", { value: 4 }], 0, 0, [1]],
            [4, "vspace", 0, 0, [0, 5]],
            [5, "pitch", 0, 0, [4, 6, 7, null]],
            [6, ["solfege", { value: solfege }], 0, 0, [5]],
            [7, ["number", { value: octave }], 0, 0, [5]],
            [8, "hidden", 0, 0, [0, null]]
        ];
    }

    /**
     * Appends a captured note to the active stack, or adds a new note stack
     * when there is no suitable active stack.
     * @param {Object} parsed - Parsed MIDI message.
     * @returns {void}
     */
    _appendCapturedNote(parsed) {
        const blocks = this.activity?.blocks;
        if (!blocks || typeof blocks.loadNewBlocks !== "function") return;

        this._captureCount += 1;
        let x = 100 + ((this._captureCount - 1) % 8) * 250;
        let y = 100 + Math.floor((this._captureCount - 1) / 8) * 150;
        let anchorRoot = null;
        let anchorTail = null;
        let anchorInsertionIndex = -1;

        const active = blocks.activeBlock;
        if (
            active !== null &&
            active !== undefined &&
            Array.isArray(blocks.blockList) &&
            blocks.blockList[active]
        ) {
            let root = active;
            const seen = new Set();
            while (
                root !== null &&
                root !== undefined &&
                blocks.blockList[root] &&
                !seen.has(root)
            ) {
                seen.add(root);
                const parent = blocks.blockList[root].connections?.[0];
                if (parent === null || parent === undefined || !blocks.blockList[parent]) {
                    break;
                }
                root = parent;
            }

            const rootBlock = blocks.blockList[root];
            if (rootBlock && Array.isArray(rootBlock.connections)) {
                const capChildIndex = {
                    start: 1,
                    drum: 1,
                    when_midi_note: 3,
                    when_midi_cc: 2
                }[rootBlock.name];
                let tail = root;
                let insertionIndex = Math.max(0, rootBlock.connections.length - 1);
                let traverseTail = true;
                if (capChildIndex !== undefined) {
                    const child = rootBlock.connections[capChildIndex];
                    if (child !== null && child !== undefined && blocks.blockList[child]) {
                        tail = child;
                    } else {
                        insertionIndex = capChildIndex;
                        traverseTail = false;
                    }
                }

                const tailSeen = new Set();
                while (
                    traverseTail &&
                    tail !== null &&
                    tail !== undefined &&
                    blocks.blockList[tail] &&
                    !tailSeen.has(tail)
                ) {
                    tailSeen.add(tail);
                    const connections = blocks.blockList[tail].connections;
                    if (!Array.isArray(connections)) break;
                    insertionIndex = connections.length - 1;
                    const next = connections[insertionIndex];
                    if (next === null || next === undefined || !blocks.blockList[next]) break;
                    tail = next;
                }
                const tailBlock = blocks.blockList[tail];
                if (
                    tailBlock &&
                    Array.isArray(tailBlock.connections) &&
                    insertionIndex >= 0 &&
                    tailBlock.connections[insertionIndex] === null &&
                    rootBlock.name !== "pitch"
                ) {
                    anchorRoot = root;
                    anchorTail = tail;
                    anchorInsertionIndex = insertionIndex;
                    if (tailBlock.container) {
                        x = Number.isFinite(tailBlock.container.x) ? tailBlock.container.x : x;
                        y = Number.isFinite(tailBlock.container.y) ? tailBlock.container.y + 80 : y;
                    }
                }
            }
        }

        const stack = this._buildCapturedNoteStack(parsed, x, y);
        const before = blocks.blockList.length;
        const wasLoading = blocks._loadInProgress === true;
        try {
            blocks.loadNewBlocks(stack);
        } catch (e) {
            return;
        }

        if (
            anchorRoot === null ||
            wasLoading ||
            !Array.isArray(blocks.blockList) ||
            blocks.blockList.length < before + stack.length ||
            blocks.blockList[before]?.name !== "newnote"
        ) {
            return;
        }

        const rootBlock = blocks.blockList[anchorRoot];
        const tailBlock = blocks.blockList[anchorTail];
        const newRoot = blocks.blockList[before];
        if (!rootBlock || !tailBlock || !newRoot || !Array.isArray(tailBlock.connections)) {
            return;
        }

        tailBlock.connections[anchorInsertionIndex] = before;
        newRoot.connections[0] = anchorTail;
        if (typeof blocks.adjustDocks === "function") {
            try {
                blocks.adjustDocks(anchorRoot, true);
            } catch (e) {
                // Layout adjustment is best-effort for live capture.
            }
        }
        if (typeof this.activity.refreshCanvas === "function") {
            this.activity.refreshCanvas();
        } else if (typeof blocks.refreshCanvas === "function") {
            blocks.refreshCanvas();
        }
    }

    /**
     * Finds and binds the toolbar MIDI indicator.
     * @returns {HTMLElement|null}
     */
    _bindIndicator() {
        if (typeof document === "undefined") return null;
        const element = document.getElementById("midi-indicator");
        if (element && !this._indicatorClickHandler) {
            this._indicatorClickHandler = () => this.toggleCapture();
            this._indicatorKeyHandler = event => {
                if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
                    if (typeof event.preventDefault === "function") event.preventDefault();
                    this.toggleCapture();
                }
            };
            if (typeof element.addEventListener === "function") {
                element.addEventListener("click", this._indicatorClickHandler);
                element.addEventListener("keydown", this._indicatorKeyHandler);
            }
        }
        this._indicatorElement = element;
        this._updateIndicator();
        return element;
    }

    /**
     * Updates the MIDI toolbar indicator visual and accessible state.
     * @returns {void}
     */
    _updateIndicator() {
        const element =
            this._indicatorElement ||
            (typeof document !== "undefined" ? document.getElementById("midi-indicator") : null);
        if (!element) return;

        const connected = this.activeInputs.length > 0;
        if (element.classList) {
            if (connected) element.classList.add("connected");
            else element.classList.remove("connected");
            if (connected) element.classList.add("midi-connected");
            else element.classList.remove("midi-connected");
            if (this.captureMode) element.classList.add("capturing");
            else element.classList.remove("capturing");
        }

        let label = this._t("MIDI");
        if (this.captureMode) {
            label = this._t("Recording MIDI notes into the active stack");
        } else if (connected) {
            label = this._t("MIDI device connected");
        } else {
            label = this._t("No MIDI device connected");
        }
        if (typeof element.setAttribute === "function") {
            element.setAttribute("aria-label", label);
            element.setAttribute("aria-pressed", String(this.captureMode));
        }
        element.title = label;
    }

    /**
     * Releases listeners and pending timers.
     * @returns {void}
     */
    dispose() {
        for (const id of Array.from(this._inputHandlers.keys())) {
            this._detachInput(id);
        }
        this.inputs.clear();
        this.outputs.clear();
        this._inputHandlers.clear();
        this._outputPorts.clear();

        if (this.midiAccess) {
            if (this._accessAttached && typeof this.midiAccess.removeEventListener === "function") {
                this.midiAccess.removeEventListener("statechange", this._accessStateHandler);
            } else if (this.midiAccess.onstatechange === this._accessStateHandler) {
                this.midiAccess.onstatechange = null;
            }
        }
        this._accessAttached = false;
        this._stateListeners.clear();
        this._noteListeners.clear();
        this._ccListeners.clear();

        for (const timer of Array.from(this._noteTimers)) {
            clearTimeout(timer);
        }
        this._noteTimers.clear();

        if (
            this._indicatorElement &&
            typeof this._indicatorElement.removeEventListener === "function"
        ) {
            if (this._indicatorClickHandler) {
                this._indicatorElement.removeEventListener("click", this._indicatorClickHandler);
            }
            if (this._indicatorKeyHandler) {
                this._indicatorElement.removeEventListener("keydown", this._indicatorKeyHandler);
            }
        }
        this._indicatorClickHandler = null;
        this._indicatorKeyHandler = null;
        this._indicatorElement = null;
        this._updateActiveLists();
    }
}

MidiUtils.NOTE_EVENT = "__midi_note__";
MidiUtils.CC_EVENT = "__midi_cc__";

if (typeof window !== "undefined") {
    window.MidiUtils = MidiUtils;
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return MidiUtils;
    });
} else if (typeof module !== "undefined" && module.exports) {
    module.exports = MidiUtils;
}
