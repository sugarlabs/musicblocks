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

   _, StackClampBlock, ValueBlock, FlowBlock, Singer
 */

/* exported setupMidiBlocks */

/**
 * Registers MIDI input, value, and output blocks in the sensors palette.
 * @param {Object} activity - The Activity singleton.
 * @returns {void}
 */
function setupMidiBlocks(activity) {
    const MIDI_ANY = "any";

    const isBlank = value => value === null || value === undefined || String(value).trim() === "";

    const midiService = () => activity.midi || null;

    /**
     * Represents a hat block triggered by matching MIDI note messages.
     * @extends {StackClampBlock}
     */
    class WhenMidiNoteBlock extends StackClampBlock {
        /**
         * Constructs a new WhenMidiNoteBlock instance.
         */
        constructor() {
            super("when_midi_note");
            this.setPalette("sensors", activity);
            this.setHelpString([
                _("Runs the connected stack when a matching MIDI note is played."),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("when MIDI note"),
                args: 2,
                argLabels: [_("pitch"), _("channel")],
                argTypes: ["anyin", "anyin"],
                defaults: ["C4", MIDI_ANY]
            });
        }

        /**
         * Registers a persistent MIDI note listener for the child stack.
         * @param {Array} args - [pitch, channel, childFlow].
         * @param {Object} logo - The Logo instance.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Block index.
         * @returns {void}
         */
        flow(args, logo, turtle, blk) {
            const pitch = isBlank(args[0]) ? MIDI_ANY : args[0];
            const channel = isBlank(args[1]) ? MIDI_ANY : args[1];
            const childFlow = args[2];
            if (childFlow === null || childFlow === undefined) return;
            if (typeof Singer !== "undefined" && Singer.MidiActions) {
                Singer.MidiActions.listenNote(pitch, channel, childFlow, turtle, blk);
            }
        }
    }

    /**
     * Represents a hat block triggered by matching MIDI control change messages.
     * @extends {StackClampBlock}
     */
    class WhenMidiCCBlock extends StackClampBlock {
        /**
         * Constructs a new WhenMidiCCBlock instance.
         */
        constructor() {
            super("when_midi_cc");
            this.setPalette("sensors", activity);
            this.setHelpString([
                _("Runs the connected stack when a matching MIDI control change arrives."),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("when MIDI CC"),
                args: 1,
                argLabels: [_("controller")],
                argTypes: ["anyin"],
                defaults: [1]
            });
        }

        /**
         * Registers a persistent MIDI CC listener for the child stack.
         * @param {Array} args - [controller, childFlow].
         * @param {Object} logo - The Logo instance.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Block index.
         * @returns {void}
         */
        flow(args, logo, turtle, blk) {
            const controller = isBlank(args[0]) ? MIDI_ANY : args[0];
            const childFlow = args[1];
            if (childFlow === null || childFlow === undefined) return;
            if (typeof Singer !== "undefined" && Singer.MidiActions) {
                Singer.MidiActions.listenCC(controller, childFlow, turtle, blk);
            }
        }
    }

    /**
     * Represents a value block returning the most recent MIDI note.
     * @extends {ValueBlock}
     */
    class LastMidiNoteBlock extends ValueBlock {
        /**
         * Constructs a new LastMidiNoteBlock instance.
         */
        constructor() {
            super("last_midi_note", _("last MIDI note"));
            this.setPalette("sensors", activity);
            this.parameter = true;
            this.formBlock({ outType: "textout" });
            this.setHelpString([
                _("Returns the most recent MIDI note played."),
                "documentation",
                ""
            ]);
        }

        /**
         * @returns {String} The last MIDI note name.
         */
        _value() {
            const midi = midiService();
            if (!midi) return "C4";
            const note = midi.lastPitch ?? midi.lastNote ?? midi.lastMidiNote ?? "C4";
            return note === null || note === undefined || note === "" ? "C4" : String(note);
        }

        /**
         * @returns {String} The last MIDI note name.
         */
        updateParameter() {
            return this._value();
        }

        /**
         * @returns {String} The last MIDI note name.
         */
        arg() {
            return this._value();
        }
    }

    /**
     * Represents a value block returning the most recent MIDI velocity.
     * @extends {ValueBlock}
     */
    class LastMidiVelocityBlock extends ValueBlock {
        /**
         * Constructs a new LastMidiVelocityBlock instance.
         */
        constructor() {
            super("last_midi_velocity", _("last MIDI velocity"));
            this.setPalette("sensors", activity);
            this.parameter = true;
            this.setHelpString([
                _("Returns the velocity (0-127) of the most recent MIDI note."),
                "documentation",
                ""
            ]);
        }

        /**
         * @returns {Number} The last MIDI velocity, clamped to 0-127.
         */
        _value() {
            const midi = midiService();
            const raw = midi?.lastVelocity ?? midi?.velocity ?? midi?.lastMidiVelocity ?? 0;
            const velocity = Number(raw);
            if (!Number.isFinite(velocity)) return 0;
            return Math.max(0, Math.min(127, Math.round(velocity)));
        }

        /**
         * @returns {Number} The last MIDI velocity.
         */
        updateParameter() {
            return this._value();
        }

        /**
         * @returns {Number} The last MIDI velocity.
         */
        arg() {
            return this._value();
        }
    }

    /**
     * Represents a flow block that sends a MIDI note out.
     * @extends {FlowBlock}
     */
    class SendMidiNoteBlock extends FlowBlock {
        /**
         * Constructs a new SendMidiNoteBlock instance.
         */
        constructor() {
            super("send_midi_note");
            this.setPalette("sensors", activity);
            this.setHelpString([
                _("Sends a MIDI note to the connected MIDI output device."),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("send MIDI note"),
                args: 3,
                argLabels: [_("pitch"), _("duration"), _("channel")],
                argTypes: ["anyin", "anyin", "anyin"],
                defaults: ["C4", 1 / 4, 1]
            });
        }

        /**
         * Sends a MIDI note and waits for its duration.
         * @param {Array} args - [pitch, duration, channel].
         * @param {Object} logo - The Logo instance.
         * @param {Number} turtle - Turtle index.
         * @param {Number} blk - Block index.
         * @returns {void}
         */
        flow(args, logo, turtle, blk) {
            const pitch = isBlank(args[0]) ? "C4" : args[0];
            const rawDuration = Number(args[1]);
            const duration =
                args[1] !== null && args[1] !== undefined && Number.isFinite(rawDuration)
                    ? Math.max(0, rawDuration)
                    : 1 / 4;
            const channel = isBlank(args[2]) ? 1 : args[2];

            const tur = activity.turtles?.ithTurtle ? activity.turtles.ithTurtle(turtle) : null;
            const bpmList = tur?.singer?.bpm;
            const lastBpm =
                Array.isArray(bpmList) && bpmList.length > 0
                    ? bpmList[bpmList.length - 1]
                    : undefined;
            const candidateBpm =
                lastBpm ??
                (typeof Singer !== "undefined" && Number.isFinite(Singer.masterBPM)
                    ? Singer.masterBPM
                    : 120);
            const bpm =
                Number.isFinite(Number(candidateBpm)) && Number(candidateBpm) > 0
                    ? Number(candidateBpm)
                    : 120;
            const seconds = (duration * 240) / bpm;

            const midi = midiService();
            if (
                typeof Singer !== "undefined" &&
                Singer.MidiActions &&
                typeof Singer.MidiActions.sendMidiNote === "function"
            ) {
                Singer.MidiActions.sendMidiNote(pitch, seconds, channel, turtle, blk);
            } else if (midi) {
                if (typeof midi.sendNote === "function") {
                    midi.sendNote(pitch, seconds, channel);
                } else if (typeof midi.sendMidiNote === "function") {
                    midi.sendMidiNote(pitch, seconds, channel);
                }
            }

            if (tur) {
                if (tur.singer && typeof tur.doWait === "function") {
                    if (typeof tur.singer.turtleTime === "number") {
                        tur.singer.previousTurtleTime = tur.singer.turtleTime;
                        tur.singer.turtleTime += seconds;
                    }
                    tur.doWait(seconds);
                } else if (typeof tur.doWait === "function") {
                    tur.doWait(seconds);
                }
            }
        }
    }

    new WhenMidiNoteBlock().setup(activity);
    new WhenMidiCCBlock().setup(activity);
    new LastMidiNoteBlock().setup(activity);
    new LastMidiVelocityBlock().setup(activity);
    new SendMidiNoteBlock().setup(activity);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupMidiBlocks };
}
