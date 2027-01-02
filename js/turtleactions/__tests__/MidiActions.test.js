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

const MidiUtils = require("../../utils/midiutils");
const setupMidiActions = require("../MidiActions");
const { setupMidiBlocks } = require("../../blocks/MidiBlocks");

class DummyBlock {
    constructor(name, displayName) {
        this.name = name;
        this.displayName = displayName;
        this.parameter = false;
    }

    setPalette(palette) {
        this.palette = palette;
        return this;
    }

    beginnerBlock(flag) {
        this.isBeginner = flag;
        return this;
    }

    setHelpString(help) {
        this.help = help;
        return this;
    }

    formBlock(params) {
        this.params = params;
        return this;
    }

    setup(activity) {
        activity.__midiBlocks[this.name] = this;
        return this;
    }
}

class DummyStackClampBlock extends DummyBlock {}
class DummyValueBlock extends DummyBlock {}
class DummyFlowBlock extends DummyBlock {}

class DummyQueue {
    constructor(blk, count, parentBlk, args) {
        this.blk = blk;
        this.count = count;
        this.parentBlk = parentBlk;
        this.args = args;
    }
}

describe("MIDI runtime actions and blocks", () => {
    let activity;
    let midi;
    let targetTurtle;
    let otherTurtle;
    let consoleErrorSpy;

    const registerNote = (pitch = "C4", channel = "any", childFlow = 42, blk = 10) => {
        activity.__midiBlocks.when_midi_note.flow(
            [pitch, channel, childFlow],
            activity.logo,
            2,
            blk
        );
    };

    const registerCC = (controller = 7, childFlow = 55, blk = 20) => {
        activity.__midiBlocks.when_midi_cc.flow([controller, childFlow], activity.logo, 2, blk);
    };

    beforeAll(() => {
        global.StackClampBlock = DummyStackClampBlock;
        global.ValueBlock = DummyValueBlock;
        global.FlowBlock = DummyFlowBlock;
        global.Queue = DummyQueue;
        global.Singer = {};
        global.Turtle = {};
        global.MidiUtils = MidiUtils;
    });

    afterAll(() => {
        delete global.StackClampBlock;
        delete global.ValueBlock;
        delete global.FlowBlock;
        delete global.Queue;
        delete global.Singer;
        delete global.Turtle;
        delete global.MidiUtils;
    });

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        targetTurtle = {
            running: false,
            queue: [],
            parentFlowQueue: [],
            singer: {
                turtleTime: 0,
                runningFromEvent: false,
                bpm: [120]
            },
            doWait: jest.fn()
        };
        otherTurtle = {
            running: false,
            queue: [],
            parentFlowQueue: [],
            singer: {
                turtleTime: 0,
                runningFromEvent: false,
                bpm: [120]
            },
            doWait: jest.fn()
        };
        activity = {
            stage: { dispatchEvent: jest.fn() },
            logo: {
                stopTurtle: false,
                firstNoteTime: Date.now() - 1000,
                _exportingNotation: false,
                _exportTime: 0,
                setTurtleListener: jest.fn(),
                runFromBlockNow: jest.fn()
            },
            turtles: {
                ithTurtle: jest.fn(index => (index === 2 ? targetTurtle : otherTurtle))
            },
            midi: null,
            __midiBlocks: {}
        };
        midi = new MidiUtils(activity);
        activity.midi = midi;

        setupMidiActions(activity);
        setupMidiBlocks(activity);
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
        global.MidiUtils = MidiUtils;
        global.Queue = DummyQueue;
        global.Singer = {};
        global.Turtle = {};
    });

    describe("when_midi_note", () => {
        it("registers a persistent listener and runs the connected stack on the matching turtle", () => {
            registerNote("C4", "any", 42, 10);

            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                2,
                "_midi_note_2_10",
                expect.any(Function),
                true
            );

            midi.handleMidiMessage([0x90, 60, 100]);

            expect(targetTurtle.running).toBe(true);
            expect(targetTurtle.singer.runningFromEvent).toBe(true);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
                activity.logo,
                2,
                42,
                false,
                expect.objectContaining({ eventType: "noteon", pitch: "C4", velocity: 100 })
            );
            expect(otherTurtle.running).toBe(false);
            expect(otherTurtle.singer.runningFromEvent).toBe(false);
        });

        it("matches wildcard pitch and channel filters", () => {
            registerNote("", "", 43, 11);
            midi.handleMidiMessage([0x93, 73, 64]);

            expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
                activity.logo,
                2,
                43,
                false,
                expect.objectContaining({ pitch: "C♯5", channel: 4 })
            );
        });

        it("ignores non-matching pitches, channels, note-off messages, and stop state", () => {
            registerNote("C4", 1, 44, 12);

            midi.handleMidiMessage([0x90, 62, 90]);
            midi.handleMidiMessage([0x91, 60, 90]);
            midi.handleMidiMessage([0x80, 60, 0]);
            midi.handleMidiMessage([0xb0, 7, 127]);
            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();

            midi.handleMidiMessage([0x90, 60, 90]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);

            activity.logo.stopTurtle = true;
            midi.handleMidiMessage([0x90, 60, 90]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        });

        it("queues the event stack when the turtle is already running", () => {
            targetTurtle.running = true;
            registerNote("C4", "any", 45, 13);

            midi.handleMidiMessage([0x90, 60, 90]);

            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();
            expect(targetTurtle.queue).toHaveLength(1);
            expect(targetTurtle.queue[0]).toMatchObject({
                blk: 45,
                count: 1,
                parentBlk: 13
            });
            expect(targetTurtle.queue[0].fromEvent).toBe(true);
            expect(targetTurtle.parentFlowQueue).toContain(13);
        });

        it("ignores empty child flows", () => {
            activity.__midiBlocks.when_midi_note.flow(["C4", "any", null], activity.logo, 2, 14);
            expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
        });

        it("accepts wildcard and blank pitch/channel filters", () => {
            Singer.MidiActions.listenNote(null, undefined, 70, 2, 40);
            Singer.MidiActions.listenNote("", " ", 71, 2, 41);
            Singer.MidiActions.listenNote("*", "all", 72, 2, 42);
            Singer.MidiActions.listenNote("any", "ANY", 73, 2, 43);

            midi.handleMidiMessage([0x90, 60, 100]);

            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(targetTurtle.queue).toHaveLength(3);
        });

        it("matches numeric pitch filters and enharmonic spellings", () => {
            registerNote("60", "1", 74, 44);
            registerNote(60, 1, 75, 45);
            registerNote("D♭4", 1, 76, 46);

            midi.handleMidiMessage([0x90, 60, 100]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(targetTurtle.queue).toHaveLength(1);
            expect(targetTurtle.queue[0].blk).toBe(75);

            targetTurtle.running = false;
            midi.handleMidiMessage([0x90, 61, 100]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(2);
        });

        it("falls back to local parsing, queueing, and solfege filters", () => {
            const noteListeners = [];
            activity.midi = {
                addNoteListener: jest.fn(callback => {
                    noteListeners.push(callback);
                })
            };
            registerNote("do#4", 1, 80, 50);
            registerNote("Db4", 1, 81, 51);
            registerNote("reb4", 1, 82, 52);

            targetTurtle.parentFlowQueue = undefined;
            targetTurtle.queue = undefined;
            activity.midi = null;
            global.MidiUtils = undefined;
            global.Queue = undefined;

            const invalidMessages = [
                null,
                [0x90, 61],
                ["x", 61, 100],
                [0xe0, 1, 2],
                [0x90, 61, 0],
                [0x80, 61, 0],
                [0xb0, 7, 50]
            ];
            noteListeners.forEach(listener =>
                invalidMessages.forEach(message => listener(message))
            );

            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();

            noteListeners.forEach(listener => listener({ data: [0x90, 61, 100] }));

            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(targetTurtle.queue).toHaveLength(2);
            expect(targetTurtle.queue[0]).toMatchObject({
                blk: 81,
                count: 1,
                parentBlk: 51
            });
            expect(targetTurtle.parentFlowQueue).toEqual([51, 52]);
        });

        it("falls through parser errors and uses string matching fallbacks", () => {
            const noteListeners = [];
            let ccListener;
            activity.midi = {
                addNoteListener: jest.fn(callback => {
                    noteListeners.push(callback);
                }),
                addCCListener: jest.fn(callback => {
                    ccListener = callback;
                })
            };
            registerNote("61", "any", 83, 53);
            registerNote("custom", "chan-a", 84, 54);
            registerCC("ctrl-x", 85, 55);

            const throwingMidi = {
                parseMessage: () => {
                    throw new Error("parser unavailable");
                }
            };
            activity.midi = throwingMidi;
            global.MidiUtils = {
                parseMIDIMessage: () => {
                    throw new Error("shared parser unavailable");
                }
            };

            noteListeners[0]([0x90, 61, 100]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);

            activity.midi = null;
            global.MidiUtils = undefined;
            targetTurtle.running = false;
            noteListeners[1]({
                type: "noteon",
                noteNumber: null,
                pitch: "CUSTOM",
                channel: "chan-a"
            });
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(2);

            targetTurtle.running = false;
            ccListener({ type: "cc", controller: "ctrl-x" });
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(3);
            ccListener({ type: "noteon", channel: 1 });
            ccListener({ type: "noteoff", channel: 1 });
            noteListeners[0]([0x90, 61, 100]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(3);
            expect(targetTurtle.queue).toHaveLength(1);
        });

        it("supports export clocks and first-note time fallbacks", () => {
            activity.logo._exportingNotation = true;
            activity.logo._exportTime = 7;
            activity.logo._exportClock = {};
            registerNote("C4", "any", 85, 55);
            midi.handleMidiMessage([0x90, 60, 100]);
            expect(targetTurtle.singer.turtleTime).toBe(7);
            expect(activity.logo._exportClock[2]).toBe(7);

            targetTurtle.running = false;
            targetTurtle.singer.turtleTime = -1;
            activity.logo._exportClock = null;
            registerNote("C5", "any", 86, 56);
            midi.handleMidiMessage([0x90, 72, 100]);
            expect(targetTurtle.singer.turtleTime).toBe(7);

            targetTurtle.running = false;
            activity.logo._exportingNotation = false;
            activity.logo.firstNoteTime = null;
            registerNote("C6", "any", 87, 57);
            midi.handleMidiMessage([0x90, 84, 100]);
            expect(targetTurtle.singer.turtleTime).toBe(0);

            targetTurtle.running = false;
            activity.logo.firstNoteTime = Date.now() - 1000;
            targetTurtle.singer = undefined;
            registerNote("C7", "any", 88, 58);
            midi.handleMidiMessage([0x90, 96, 100]);
            expect(targetTurtle.running).toBe(true);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(4);
        });

        it("handles unavailable turtles and run functions safely", () => {
            activity.turtles.ithTurtle = jest.fn(() => null);
            registerNote("C4", "any", 89, 59);
            midi.handleMidiMessage([0x90, 60, 100]);
            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();

            activity.turtles.ithTurtle = jest.fn(index =>
                index === 2 ? targetTurtle : otherTurtle
            );
            activity.logo.runFromBlockNow = undefined;
            registerNote("D4", "any", 90, 60);
            midi.handleMidiMessage([0x90, 62, 100]);
            expect(targetTurtle.running).toBe(true);
        });
    });

    describe("when_midi_cc", () => {
        it("triggers the connected stack for a matching controller number", () => {
            registerCC(7, 55, 20);

            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                2,
                "_midi_cc_2_20",
                expect.any(Function),
                true
            );

            midi.handleMidiMessage([0xb0, 1, 100]);
            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();

            midi.handleMidiMessage([0xb4, 7, 100]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
                activity.logo,
                2,
                55,
                false,
                expect.objectContaining({ controller: 7, value: 100, channel: 5 })
            );
        });

        it("supports wildcard controllers and ignores note messages", () => {
            registerCC("any", 56, 21);

            midi.handleMidiMessage([0x90, 60, 90]);
            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();

            midi.handleMidiMessage([0xb0, 64, 1]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        });

        it("exposes whenMidiCC alias", () => {
            Singer.MidiActions.whenMidiCC(1, 57, 2, 22);
            midi.handleMidiMessage([0xb0, 1, 127]);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
                activity.logo,
                2,
                57,
                false,
                expect.any(Object)
            );
        });
    });

    describe("MIDI value blocks", () => {
        it("returns the last MIDI velocity as a numeric value within 0-127", () => {
            const velocity = activity.__midiBlocks.last_midi_velocity;

            expect(velocity.arg()).toBe(0);
            expect(typeof velocity.arg()).toBe("number");

            midi.handleMidiMessage([0x90, 60, 127]);
            expect(velocity.arg()).toBe(127);
            expect(velocity.updateParameter()).toBe(127);

            midi.handleMidiMessage([0x90, 62, 64]);
            expect(velocity.arg()).toBe(64);

            midi.lastVelocity = 200;
            expect(velocity.arg()).toBe(127);

            midi.lastVelocity = -20;
            expect(velocity.arg()).toBe(0);

            midi.lastVelocity = "not-a-number";
            expect(velocity.arg()).toBe(0);
        });

        it("returns the last MIDI note name", () => {
            const lastNote = activity.__midiBlocks.last_midi_note;

            expect(lastNote.arg()).toBe("C4");
            midi.handleMidiMessage([0x90, 69, 90]);
            expect(lastNote.arg()).toBe("A4");
            expect(lastNote.updateParameter()).toBe("A4");

            midi.lastPitch = null;
            midi.lastNote = null;
            midi.lastMidiNote = null;
            expect(lastNote.arg()).toBe("C4");
        });
    });

    describe("send_midi_note", () => {
        it("sends a MIDI note using BPM-scaled duration and waits for it", () => {
            const sendSpy = jest.spyOn(midi, "sendNote").mockReturnValue(true);

            activity.__midiBlocks.send_midi_note.flow(["D4", 1 / 4, 3], activity.logo, 2, 30);

            expect(sendSpy).toHaveBeenCalledWith("D4", 0.5, 3);
            expect(targetTurtle.singer.previousTurtleTime).toBe(0);
            expect(targetTurtle.singer.turtleTime).toBeCloseTo(0.5);
            expect(targetTurtle.doWait).toHaveBeenCalledWith(0.5);
        });

        it("falls back to sensible defaults for blank or invalid arguments", () => {
            const sendSpy = jest.spyOn(midi, "sendNote").mockReturnValue(true);

            activity.__midiBlocks.send_midi_note.flow(
                [null, "bad-duration", null],
                activity.logo,
                2,
                31
            );

            expect(sendSpy).toHaveBeenCalledWith("C4", 0.5, 1);
        });
    });

    it("provides Singer.MidiActions aliases for note listeners and output", () => {
        const sendSpy = jest.spyOn(midi, "sendNote").mockReturnValue(true);
        Singer.MidiActions.whenMidiNote("C4", 1, 60, 2, 32);
        Singer.MidiActions.sendNote("E4", 1, 2, 2, 32);

        midi.handleMidiMessage([0x90, 60, 100]);
        expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
            activity.logo,
            2,
            60,
            false,
            expect.any(Object)
        );
        expect(sendSpy).toHaveBeenCalledWith("E4", 1, 2);
    });

    it("falls back to alternate listener registration APIs", () => {
        const onNote = jest.fn();
        activity.midi = { onNote };
        activity.logo = { stopTurtle: false };
        registerNote("C4", "any", 60, 33);
        expect(onNote).toHaveBeenCalledWith(expect.any(Function), "_midi_note_2_33");

        const addControlChangeListener = jest.fn();
        activity.midi = { addControlChangeListener };
        registerCC(1, 61, 34);
        expect(addControlChangeListener).toHaveBeenCalledWith(
            expect.any(Function),
            "_midi_cc_2_34"
        );

        activity.midi = {};
        registerNote("C4", "any", 62, 35);
        registerCC(1, 63, 36);
        expect(activity.logo.setTurtleListener).toBeUndefined();
    });

    it("covers MIDI output fallback bridges and missing services", () => {
        activity.midi = null;
        expect(Singer.MidiActions.sendMidiNote("C4", 1, 1, 2, 37)).toBe(false);

        activity.midi = {};
        expect(Singer.MidiActions.sendNote("C4", 1, 1, 2, 37)).toBe(false);

        const sendMidiNote = jest.fn(() => true);
        activity.midi = { sendMidiNote };
        expect(Singer.MidiActions.sendMidiNote("D4", 2, 3, 2, 37)).toBe(true);
        expect(sendMidiNote).toHaveBeenCalledWith("D4", 2, 3);
    });

    it("handles missing Singer block services and MIDI value fallbacks", () => {
        const savedSinger = global.Singer;
        const savedMidi = activity.midi;
        try {
            global.Singer = undefined;
            activity.__midiBlocks.when_midi_note.flow(["C4", "any", 70], activity.logo, 2, 70);
            activity.__midiBlocks.when_midi_cc.flow([1, 71], activity.logo, 2, 71);

            global.Singer = {};
            activity.__midiBlocks.when_midi_note.flow(["C4", "any", 72], activity.logo, 2, 72);
            activity.__midiBlocks.when_midi_cc.flow([1, 73], activity.logo, 2, 73);

            const lastNote = activity.__midiBlocks.last_midi_note;
            const lastVelocity = activity.__midiBlocks.last_midi_velocity;

            activity.midi = null;
            expect(lastNote.arg()).toBe("C4");
            expect(lastVelocity.arg()).toBe(0);

            activity.midi = {
                lastPitch: null,
                lastNote: null,
                lastMidiNote: "",
                lastVelocity: "bad"
            };
            expect(lastNote.arg()).toBe("C4");
            expect(lastVelocity.arg()).toBe(0);

            activity.midi = { lastMidiNote: "G4", lastMidiVelocity: 42 };
            expect(lastNote.arg()).toBe("G4");
            expect(lastVelocity.arg()).toBe(42);

            activity.midi = { lastPitch: "A4", velocity: 33 };
            expect(lastNote.arg()).toBe("A4");
            expect(lastVelocity.arg()).toBe(33);
        } finally {
            global.Singer = savedSinger;
            activity.midi = savedMidi;
        }
    });

    it("covers send_midi_note fallbacks for BPM, output, and turtle waiting", () => {
        const savedSinger = global.Singer;
        const savedTurtles = activity.turtles;
        const savedMidi = activity.midi;
        try {
            const sendNote = jest.fn();
            const sendMidiNote = jest.fn();
            const waitTurtle = { singer: {}, doWait: jest.fn() };
            activity.turtles = { ithTurtle: () => waitTurtle };
            activity.midi = { sendNote };
            global.Singer = { masterBPM: 90 };

            activity.__midiBlocks.send_midi_note.flow(["E4", 1 / 4, 2], activity.logo, 2, 74);
            expect(sendNote).toHaveBeenCalledWith("E4", expect.closeTo((0.25 * 240) / 90), 2);
            expect(waitTurtle.doWait).toHaveBeenCalledWith(expect.closeTo(2 / 3));
            expect(waitTurtle.singer.turtleTime).toBeUndefined();

            activity.midi = { sendMidiNote };
            activity.turtles = { ithTurtle: () => null };
            activity.__midiBlocks.send_midi_note.flow(["F4", -1, 3], activity.logo, 2, 75);
            expect(sendMidiNote).toHaveBeenCalledWith("F4", 0, 3);

            global.Singer = { masterBPM: 0 };
            activity.midi = { sendNote };
            sendNote.mockClear();
            const doWaitTurtle = { doWait: jest.fn() };
            activity.turtles = { ithTurtle: () => doWaitTurtle };
            activity.__midiBlocks.send_midi_note.flow(["G4", 0.5, 1], activity.logo, 2, 76);
            expect(sendNote).toHaveBeenCalledWith("G4", 1, 1);
            expect(doWaitTurtle.doWait).toHaveBeenCalledWith(1);

            activity.midi = {};
            activity.turtles = null;
            activity.__midiBlocks.send_midi_note.flow(["G4", 0.5, 1], activity.logo, 2, 77);

            global.Singer = undefined;
            activity.midi = { sendNote };
            sendNote.mockClear();
            activity.__midiBlocks.send_midi_note.flow(["A4", 0.5, 1], activity.logo, 2, 78);
            expect(sendNote).toHaveBeenCalledWith("A4", 1, 1);
        } finally {
            global.Singer = savedSinger;
            activity.turtles = savedTurtles;
            activity.midi = savedMidi;
        }
    });
});
