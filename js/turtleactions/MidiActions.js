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

   _, Singer, Turtle, Queue, MidiUtils
 */

/* exported setupMidiActions */

/**
 * Installs MIDI action methods on Singer.MidiActions.
 * @param {Object} activity - The Activity singleton.
 * @returns {void}
 */
function setupMidiActions(activity) {
    const isAny = value =>
        value === null ||
        value === undefined ||
        String(value).trim() === "" ||
        ["any", "*", "all"].includes(String(value).trim().toLowerCase());

    const pitchToNumber = pitch => {
        if (typeof MidiUtils !== "undefined" && typeof MidiUtils.pitchToMIDINumber === "function") {
            return MidiUtils.pitchToMIDINumber(pitch);
        }
        if (typeof pitch === "number" && Number.isFinite(pitch)) return Math.round(pitch);
        if (typeof pitch !== "string") return null;
        const text = pitch.trim();
        if (!text) return null;
        const western = text.match(/^([A-Ga-g])([#♯b♭]?)(-?\d+)$/);
        if (western) {
            const letters = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
            let semi = letters[western[1].toLowerCase()];
            const accidental = western[2];
            if (accidental === "#" || accidental === "♯") semi += 1;
            else if (accidental === "b" || accidental === "♭") semi -= 1;
            return (Number(western[3]) + 1) * 12 + semi;
        }
        const solfege = text.match(/^(do|re|mi|fa|sol|la|ti)([#♯b♭]?)(-?\d+)$/i);
        if (solfege) {
            const offsets = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, ti: 11 };
            let semi = offsets[solfege[1].toLowerCase()];
            const accidental = solfege[2];
            if (accidental === "#" || accidental === "♯") semi += 1;
            else if (accidental === "b" || accidental === "♭") semi -= 1;
            return (Number(solfege[3]) + 1) * 12 + semi;
        }
        return null;
    };

    const parseEvent = event => {
        if (!event) return null;
        const data = event.data !== undefined ? event.data : event;

        if (
            data &&
            typeof data === "object" &&
            !Array.isArray(data) &&
            typeof data.length !== "number" &&
            (data.type === "noteon" ||
                data.type === "noteoff" ||
                data.type === "cc" ||
                data.noteNumber !== undefined ||
                data.controller !== undefined)
        ) {
            return data;
        }

        const midi = activity.midi;
        if (midi && typeof midi.parseMessage === "function") {
            try {
                const parsed = midi.parseMessage(event);
                if (parsed) return parsed;
            } catch (e) {
                // Fall through to the shared parser.
            }
        }
        if (typeof MidiUtils !== "undefined" && typeof MidiUtils.parseMIDIMessage === "function") {
            try {
                const parsed = MidiUtils.parseMIDIMessage(event);
                if (parsed) return parsed;
            } catch (e) {
                // Fall through to the local parser.
            }
        }

        const raw = data;
        if (!raw || typeof raw.length !== "number" || raw.length < 3) return null;
        const status = Number(raw[0]);
        if (!Number.isFinite(status)) return null;
        const command = status & 0xf0;
        const channel = (status & 0x0f) + 1;
        const data1 = Math.max(0, Math.min(127, Math.trunc(Number(raw[1]) || 0)));
        const data2 = Math.max(0, Math.min(127, Math.trunc(Number(raw[2]) || 0)));
        if (command === 0x90) {
            return {
                type: data2 === 0 ? "noteoff" : "noteon",
                channel,
                noteNumber: data1,
                pitch: String(data1),
                velocity: data2
            };
        }
        if (command === 0x80) {
            return {
                type: "noteoff",
                channel,
                noteNumber: data1,
                pitch: String(data1),
                velocity: data2
            };
        }
        if (command === 0xb0) {
            return {
                type: "cc",
                channel,
                controller: data1,
                value: data2
            };
        }
        return null;
    };

    const pitchMatches = (filter, parsed) => {
        if (isAny(filter)) return true;
        const eventNumber =
            parsed.noteNumber !== undefined && parsed.noteNumber !== null
                ? Number(parsed.noteNumber)
                : pitchToNumber(parsed.pitch ?? parsed.note ?? parsed.noteName);
        const filterText = String(filter).trim();
        let filterNumber = null;
        if (typeof filter === "number" && Number.isFinite(filter)) {
            filterNumber = Math.round(filter);
        } else if (/^-?\d+$/.test(filterText)) {
            filterNumber = Number(filterText);
        } else {
            filterNumber = pitchToNumber(filterText);
        }

        if (
            filterNumber !== null &&
            Number.isFinite(filterNumber) &&
            Number.isFinite(eventNumber)
        ) {
            return filterNumber === eventNumber;
        }
        const eventPitch = String(parsed.pitch ?? parsed.note ?? parsed.noteName ?? "")
            .trim()
            .toLowerCase()
            .replace(/♯/g, "#")
            .replace(/♭/g, "b");
        const normalizedFilter = filterText.toLowerCase().replace(/♯/g, "#").replace(/♭/g, "b");
        return eventPitch === normalizedFilter;
    };

    const channelMatches = (filter, channel) => {
        if (isAny(filter)) return true;
        const filterNumber = Number(filter);
        const eventChannel = Number(channel);
        if (Number.isFinite(filterNumber) && Number.isFinite(eventChannel)) {
            return filterNumber === eventChannel;
        }
        return (
            String(filter).trim().toLowerCase() ===
            String(channel === undefined || channel === null ? "" : channel).toLowerCase()
        );
    };

    const controllerMatches = (filter, controller) => {
        if (isAny(filter)) return true;
        const filterNumber = Number(filter);
        const eventController = Number(controller);
        if (Number.isFinite(filterNumber) && Number.isFinite(eventController)) {
            return filterNumber === eventController;
        }
        return String(filter).trim() === String(controller ?? "").trim();
    };

    const runChildFlow = (logo, turtle, childFlow, blk, event) => {
        if (childFlow === null || childFlow === undefined) return;
        const tur = activity.turtles?.ithTurtle ? activity.turtles.ithTurtle(turtle) : null;
        if (!tur || !logo || logo.stopTurtle) return;

        if (tur.running) {
            let queueBlock;
            if (typeof Queue === "function") {
                queueBlock = new Queue(childFlow, 1, blk, event);
            } else {
                queueBlock = {
                    blk: childFlow,
                    count: 1,
                    parentBlk: blk,
                    args: event
                };
            }
            queueBlock.fromEvent = true;
            if (!Array.isArray(tur.parentFlowQueue)) tur.parentFlowQueue = [];
            if (!Array.isArray(tur.queue)) tur.queue = [];
            tur.parentFlowQueue.push(blk);
            tur.queue.push(queueBlock);
            return;
        }

        if (tur.singer) {
            tur.singer.runningFromEvent = true;
            if (logo._exportingNotation) {
                tur.singer.turtleTime = logo._exportTime;
                if (logo._exportClock) logo._exportClock[turtle] = logo._exportTime;
            } else {
                const firstNoteTime = activity.logo?.firstNoteTime ?? logo.firstNoteTime;
                tur.singer.turtleTime =
                    firstNoteTime === null || firstNoteTime === undefined
                        ? 0
                        : (new Date().getTime() - firstNoteTime) / 1000;
            }
        }

        tur.running = true;
        if (typeof logo.runFromBlockNow === "function") {
            logo.runFromBlockNow(logo, turtle, childFlow, false, event);
        }
    };

    const registerListener = (kind, key, listener, turtle) => {
        const midi = activity.midi;
        if (kind === "note") {
            if (midi && typeof midi.addNoteListener === "function") {
                midi.addNoteListener(listener, key);
            } else if (midi && typeof midi.onNote === "function") {
                midi.onNote(listener, key);
            }
            if (activity.logo && typeof activity.logo.setTurtleListener === "function") {
                activity.logo.setTurtleListener(turtle, key, listener, true);
            }
        } else {
            if (midi && typeof midi.addCCListener === "function") {
                midi.addCCListener(listener, key);
            } else if (midi && typeof midi.addControlChangeListener === "function") {
                midi.addControlChangeListener(listener, key);
            }
            if (activity.logo && typeof activity.logo.setTurtleListener === "function") {
                activity.logo.setTurtleListener(turtle, key, listener, true);
            }
        }
    };

    Singer.MidiActions = class {
        /**
         * Registers a listener for matching MIDI note-on messages.
         * @param {String|Number} pitch - Pitch filter or "any".
         * @param {String|Number} channel - Channel filter or "any".
         * @param {Number} childFlow - Connected block stack index.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Hat block index.
         * @returns {void}
         */
        static listenNote(pitch, channel, childFlow, turtle, blk) {
            if (childFlow === null || childFlow === undefined) return;
            const key = "_midi_note_" + turtle + "_" + blk;
            const listener = event => {
                if (activity.logo && activity.logo.stopTurtle) return;
                const parsed = parseEvent(event);
                if (!parsed) return;
                if (parsed.type === "noteoff") return;
                if (parsed.type === "cc") return;
                if (event && event.isNoteOff) return;
                if (!pitchMatches(pitch, parsed)) return;
                if (!channelMatches(channel, parsed.channel)) return;
                runChildFlow(activity.logo, turtle, childFlow, blk, event);
            };
            registerListener("note", key, listener, turtle);
        }

        /**
         * Alias for listenNote().
         * @param {String|Number} pitch - Pitch filter or "any".
         * @param {String|Number} channel - Channel filter or "any".
         * @param {Number} childFlow - Connected block stack index.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Hat block index.
         * @returns {void}
         */
        static whenMidiNote(pitch, channel, childFlow, turtle, blk) {
            Singer.MidiActions.listenNote(pitch, channel, childFlow, turtle, blk);
        }

        /**
         * Registers a listener for matching MIDI control change messages.
         * @param {String|Number} controller - Controller filter or "any".
         * @param {Number} childFlow - Connected block stack index.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Hat block index.
         * @returns {void}
         */
        static listenCC(controller, childFlow, turtle, blk) {
            if (childFlow === null || childFlow === undefined) return;
            const key = "_midi_cc_" + turtle + "_" + blk;
            const listener = event => {
                if (activity.logo && activity.logo.stopTurtle) return;
                const parsed = parseEvent(event);
                if (!parsed || parsed.type === "noteon" || parsed.type === "noteoff") return;
                if (!controllerMatches(controller, parsed.controller ?? parsed.cc)) return;
                runChildFlow(activity.logo, turtle, childFlow, blk, event);
            };
            registerListener("cc", key, listener, turtle);
        }

        /**
         * Alias for listenCC().
         * @param {String|Number} controller - Controller filter or "any".
         * @param {Number} childFlow - Connected block stack index.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Hat block index.
         * @returns {void}
         */
        static whenMidiCC(controller, childFlow, turtle, blk) {
            Singer.MidiActions.listenCC(controller, childFlow, turtle, blk);
        }

        /**
         * Sends a MIDI note through the shared MIDI service.
         * @param {String|Number} pitch - Pitch name or MIDI note number.
         * @param {Number} durationSeconds - Duration in seconds.
         * @param {Number} channel - MIDI channel.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Block index.
         * @returns {Boolean}
         */
        static sendMidiNote(pitch, durationSeconds, channel, turtle, blk) {
            const midi = activity.midi;
            if (!midi) return false;
            if (typeof midi.sendNote === "function") {
                return midi.sendNote(pitch, durationSeconds, channel);
            }
            if (typeof midi.sendMidiNote === "function") {
                return midi.sendMidiNote(pitch, durationSeconds, channel);
            }
            return false;
        }

        /**
         * Alias for sendMidiNote().
         * @param {String|Number} pitch - Pitch name or MIDI note number.
         * @param {Number} durationSeconds - Duration in seconds.
         * @param {Number} channel - MIDI channel.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Block index.
         * @returns {Boolean}
         */
        static sendNote(pitch, durationSeconds, channel, turtle, blk) {
            return Singer.MidiActions.sendMidiNote(pitch, durationSeconds, channel, turtle, blk);
        }
    };

    if (typeof Turtle !== "undefined" && Turtle) {
        Turtle.MidiActions = Singer.MidiActions;
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = setupMidiActions;
}
