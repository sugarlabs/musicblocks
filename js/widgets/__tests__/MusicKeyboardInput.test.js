/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

global.TextEncoder = require("util").TextEncoder;
global.TextDecoder = require("util").TextDecoder;
global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];
Object.assign(global, require("../../utils/musicutils.js"));
global._ = text => text;
global.platformColor = { orange: "orange" };

const MusicKeyboardInput = require("../MusicKeyboardInput.js");

const INPUT_METHODS = ["addKeyboardShortcuts", "_refreshNoteToKeyMap", "doMIDI", "shiftOctave"];

// Track created keyboards so afterEach can unregister any live MIDI sessions
// from the module-level session registry.
const createdKeyboards = [];

// A keyboard with C4 (whiteRow0), D4 (whiteRow1) and E4 (whiteRow2) keys.
const makeKeyboard = () => {
    const keyboard = {
        bpm: 120,
        meterArgs: [4, 1 / 4],
        layout: [
            { noteName: "C", noteOctave: 4, objId: "whiteRow0" },
            { noteName: "D", noteOctave: 4, objId: "whiteRow1" },
            { noteName: "E", noteOctave: 4, objId: "whiteRow2" }
        ],
        noteMapper: { whiteRow0: "C4", whiteRow1: "D4", whiteRow2: "E4" },
        instrumentMapper: { whiteRow0: "piano", whiteRow1: "piano", whiteRow2: "piano" },
        blockNumberMapper: { whiteRow0: 10, whiteRow1: 11, whiteRow2: 12 },
        noteToKeyMap: {},
        _notesPlayed: [],
        midiButton: { style: {} },
        activity: {
            logo: { synth: { trigger: jest.fn(), stopSound: jest.fn(), inTemperament: "equal" } },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        },
        _mkbEl: id => document.getElementById(id),
        _createTable: jest.fn(),
        _updateWidgetWindowSize: jest.fn(),
        // Seconds to a note value at 120 bpm: one second is a half note.
        _secondsToNoteValue: jest.fn(seconds => (seconds * 120) / 240),
        _roundNoteDuration: jest.fn(value => value),
        _registerDocumentKeyHandlers(keyDown, keyUp) {
            this._boundKeyDown = keyDown;
            this._boundKeyUp = keyUp;
        }
    };
    MusicKeyboardInput.install.call(keyboard, {
        BLACKKEYS: [81, 87, 69, 82, 84, 89, 85, 73, 79, 80],
        WHITEKEYS: [65, 83, 68, 70, 71, 72, 74, 75, 76],
        HERTZKEYS: [49, 50, 51, 52, 53, 54, 55, 56, 57, 48],
        SPACE: 32,
        unit: 16,
        resolveSynthNoteName: (name, octave) => name + octave
    });
    createdKeyboards.push(keyboard);
    return keyboard;
};

const drawKeys = () => {
    document.body.replaceChildren();
    ["C", "D", "E"].forEach((name, i) => {
        const key = document.createElement("td");
        key.id = "whiteRow" + i;
        key.setAttribute("alt", `${name}__4__${10 + i}`);
        document.body.append(key);
    });
};

describe("MusicKeyboardInput", () => {
    let originalRequestMIDIAccess;

    beforeEach(() => {
        drawKeys();
        originalRequestMIDIAccess = navigator.requestMIDIAccess;
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 0, 1, 0, 0, 0));
    });

    afterEach(() => {
        while (createdKeyboards.length) {
            MusicKeyboardInput.closeSession(createdKeyboards.pop());
        }
        jest.useRealTimers();
        navigator.requestMIDIAccess = originalRequestMIDIAccess;
        document.body.replaceChildren();
    });

    test("install adds the input methods to the keyboard", () => {
        const keyboard = makeKeyboard();

        for (const name of INPUT_METHODS) {
            expect(typeof keyboard[name]).toBe("function");
        }
    });

    test("each keyboard gets its own methods", () => {
        const first = makeKeyboard();
        const second = makeKeyboard();

        for (const name of INPUT_METHODS) {
            expect(first[name]).not.toBe(second[name]);
        }
    });

    describe("MIDI", () => {
        // Turns MIDI on with fake inputs and returns, for each input, a function
        // that sends it bytes.
        const connectInputs = async (keyboard, count) => {
            const inputs = [];
            const senders = [];
            for (let i = 0; i < count; i++) {
                const input = {
                    addEventListener: (type, fn) => {
                        senders[i] = bytes => fn({ data: bytes, currentTarget: input });
                    },
                    removeEventListener: jest.fn()
                };
                inputs.push(["in" + i, input]);
            }
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue({ inputs: new Map(inputs) });
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();
            return senders;
        };

        const connect = async keyboard => (await connectInputs(keyboard, 1))[0];

        // A MIDI access whose input list can change after access is granted,
        // simulating Web MIDI's statechange event.
        const makeHotplugAccess = () => {
            const inputs = new Map();
            const stateListeners = [];
            const access = {
                inputs,
                addEventListener: jest.fn((type, fn) => {
                    if (type === "statechange") stateListeners.push(fn);
                }),
                removeEventListener: jest.fn((type, fn) => {
                    if (type !== "statechange") return;
                    const i = stateListeners.indexOf(fn);
                    if (i !== -1) stateListeners.splice(i, 1);
                })
            };
            return {
                access,
                inputs,
                stateChange: () => stateListeners.slice().forEach(fn => fn())
            };
        };

        // An input that records its listeners so tests can send messages and
        // verify listener attachment/removal across connection state changes.
        const makeInput = id => {
            const listeners = {};
            const input = {
                id,
                state: "connected",
                addEventListener: jest.fn((type, fn) => {
                    listeners[type] = listeners[type] || [];
                    listeners[type].push(fn);
                }),
                removeEventListener: jest.fn((type, fn) => {
                    listeners[type] = (listeners[type] || []).filter(listener => listener !== fn);
                }),
                send: bytes =>
                    (listeners.midimessage || []).forEach(fn =>
                        fn({ data: bytes, currentTarget: input })
                    )
            };
            return input;
        };

        const NOTE_ON = 0x90;
        const NOTE_OFF = 0x80;
        const C4 = 60;
        const E4 = 64;

        test("plays and records a note from note on to note off", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(1000);
            send([NOTE_OFF, C4, 0]);

            const { synth } = keyboard.activity.logo;
            expect(synth.trigger).toHaveBeenCalledWith(0, "C4", 1, "piano", null, null);
            expect(synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(keyboard._notesPlayed).toEqual([
                {
                    startTime: start,
                    noteOctave: "C4",
                    objId: "whiteRow0",
                    duration: 0.5,
                    voice: "piano",
                    blockNumber: 10
                }
            ]);
        });

        // Middle C is MIDI 60 in every temperament, and each MIDI key is one
        // step of the temperament, so in 19-EDO the D and E keys above it
        // are 63 and 66, and in 7-EDO they are 61 and 62.
        test.each([
            ["equal19", 63, 66],
            ["equal7", 61, 62]
        ])("middle C stays C4 in %s", async (temperament, d4, e4) => {
            const keyboard = makeKeyboard();
            keyboard.activity.logo.synth.inTemperament = temperament;
            const send = await connect(keyboard);

            send([NOTE_ON, C4, 100]);
            send([NOTE_OFF, C4, 0]);
            send([NOTE_ON, d4, 100]);
            send([NOTE_OFF, d4, 0]);
            send([NOTE_ON, e4, 100]);
            send([NOTE_OFF, e4, 0]);

            const { synth } = keyboard.activity.logo;
            expect(synth.trigger.mock.calls.map(call => call[1])).toEqual(["C4", "D4", "E4"]);
            expect(keyboard._notesPlayed.map(note => note.noteOctave)).toEqual(["C4", "D4", "E4"]);
        });

        test.each([
            ["sustain pedal down", [0xb0, 64, 127]],
            ["sustain pedal up", [0xb0, 64, 0]],
            ["pitch bend", [0xe0, 60, 64]],
            ["channel pressure", [0xd0, 62]],
            ["key pressure", [0xa0, 60, 40]],
            ["program change", [0xc0, 60]],
            ["timing clock", [0xf8]]
        ])("ignores a %s message", async (name, bytes) => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            // Hold C4, D4 and E4: the second byte of each message is one of them.
            send([NOTE_ON, C4, 100]);
            send([NOTE_ON, 62, 100]);
            send([NOTE_ON, E4, 100]);
            send(bytes);

            expect(keyboard._notesPlayed).toEqual([]);
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalled();
            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledTimes(3);
        });

        test("takes notes from every MIDI channel", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            // Note on and note off on channel 2.
            send([NOTE_ON + 1, E4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF + 1, E4, 0]);

            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "E4",
                1,
                "piano",
                null,
                null
            );
            expect(keyboard._notesPlayed.map(note => note.noteOctave)).toEqual(["E4"]);
        });

        test("a note on with velocity 0 ends the note", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_ON, C4, 0]);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].duration).toBe(0.25);
        });

        test("times overlapping notes from their own note on", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_ON, E4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, E4, 0]);

            expect(
                keyboard._notesPlayed.map(note => [note.noteOctave, note.startTime, note.duration])
            ).toEqual([
                ["C4", start, 0.5],
                ["E4", start + 500, 0.5]
            ]);
            expect(keyboard._secondsToNoteValue.mock.calls).toEqual([[1], [1]]);
        });

        test("notes struck together start together, so they record as a chord", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(20);
            send([NOTE_ON, E4, 100]);
            jest.advanceTimersByTime(980);
            send([NOTE_OFF, E4, 0]);
            send([NOTE_OFF, C4, 0]);

            const [first, second] = keyboard._notesPlayed;
            expect(first.startTime).toBe(second.startTime);
        });

        test("_isSoundHeldByMidi reports only sounds a MIDI session still holds", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            expect(keyboard._isSoundHeldByMidi("piano", "C4")).toBe(false);

            send([NOTE_ON, C4, 100]);
            expect(keyboard._isSoundHeldByMidi("piano", "C4")).toBe(true);
            expect(keyboard._isSoundHeldByMidi("piano", "E4")).toBe(false);
            expect(keyboard._isSoundHeldByMidi("guitar", "C4")).toBe(false);

            send([NOTE_OFF, C4, 0]);
            expect(keyboard._isSoundHeldByMidi("piano", "C4")).toBe(false);
        });

        test("ignores a note off for a key it did not start", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed).toEqual([]);
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalled();
        });

        // Shifts the keyboard up an octave the way the widget does: the keys are
        // drawn again and get the new pitches.
        const shiftUp = keyboard => {
            keyboard.octaves = [4, 4, 4];
            keyboard.noteNames = ["C", "D", "E"];
            keyboard.keyboardDiv = document.createElement("div");
            keyboard._createKeyboard = jest.fn(() => {
                keyboard.noteMapper = { whiteRow0: "C5", whiteRow1: "D5", whiteRow2: "E5" };
            });
            keyboard.shiftOctave(1);
        };

        test("a note held across an octave shift stops and records its own pitch", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            send([NOTE_ON, C4, 100]);
            shiftUp(keyboard);
            jest.advanceTimersByTime(1000);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0]).toMatchObject({
                noteOctave: "C4",
                objId: "whiteRow0",
                duration: 0.5,
                blockNumber: 10
            });
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
        });

        test("after an octave shift MIDI notes go to the shifted keys", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            shiftUp(keyboard);
            send([NOTE_ON, C4 + 12, 100]);
            send([NOTE_OFF, C4 + 12, 0]);

            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C5",
                1,
                "piano",
                null,
                null
            );
            expect(keyboard._notesPlayed.map(note => note.noteOctave)).toEqual(["C5"]);
        });

        test("the same note held on two channels is two notes", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_ON + 1, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF + 1, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 0.5],
                [start + 500, 0.5]
            ]);
            // The shared key and sound stay active until the last holder releases.
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledTimes(1);
        });

        test("the same note held on two inputs is two notes", async () => {
            const keyboard = makeKeyboard();
            const [first, second] = await connectInputs(keyboard, 2);
            const start = Date.now();

            first([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            second([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            first([NOTE_OFF, C4, 0]);
            jest.advanceTimersByTime(500);
            second([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 0.5],
                [start + 500, 0.5]
            ]);
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledTimes(1);
        });

        test("a repeated note-on for the same channel and pitch keeps both onsets", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalled();
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("orange");
            jest.advanceTimersByTime(1500);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledTimes(2);
            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 0.5],
                [start + 500, 1]
            ]);
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledTimes(1);
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
        });

        test("a velocity-zero note-on ends only one retriggered note", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_ON, C4, 0]);
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalled();
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);
            // A note-off with no remaining onset is ignored.
            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 0.5],
                [start + 500, 0.5]
            ]);
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledTimes(1);
        });

        test("starts a new chord when the same pitch repeats within the chord window", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(50);
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start, "C4"],
                [start + 50, "C4"]
            ]);
        });

        test("starts a new chord for a quick release and re-press within the window", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(25);
            send([NOTE_OFF, C4, 0]);
            jest.advanceTimersByTime(25);
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start, "C4"],
                [start + 50, "C4"]
            ]);
        });

        test("groups different pitches within the window but not a repeated identity", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(50);
            send([NOTE_ON, E4, 100]);
            jest.advanceTimersByTime(40);
            send([NOTE_ON + 1, C4, 100]);
            jest.advanceTimersByTime(40);
            send([NOTE_ON + 1, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF + 1, C4, 0]);
            send([NOTE_OFF + 1, C4, 0]);
            send([NOTE_OFF, E4, 0]);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start, "C4"],
                [start + 130, "C4"],
                [start, "E4"],
                [start, "C4"]
            ]);
        });

        test("groups the same pitch across inputs within the window but splits at 100 ms", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs } = makeHotplugAccess();
            const first = makeInput("in0");
            const second = makeInput("in1");
            inputs.set("in0", first);
            inputs.set("in1", second);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            const start = Date.now();
            first.send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(50);
            second.send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(50);
            // A new channel at 100 ms tests the boundary without a repeated
            // identity splitting the chord on its own.
            second.send([NOTE_ON + 1, C4, 100]);
            jest.advanceTimersByTime(500);
            first.send([NOTE_OFF, C4, 0]);
            second.send([NOTE_OFF, C4, 0]);
            second.send([NOTE_OFF + 1, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start, "C4"],
                [start, "C4"],
                [start + 100, "C4"]
            ]);
        });

        test("clears a disconnected input's queued onsets without affecting another input", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            const second = makeInput("in1");
            inputs.set("in0", first);
            inputs.set("in1", second);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            const start = Date.now();
            first.send([NOTE_ON, C4, 100]);
            second.send([NOTE_ON, E4, 100]);
            jest.advanceTimersByTime(200);

            first.state = "disconnected";
            stateChange();
            expect(first.removeEventListener).toHaveBeenCalledWith(
                "midimessage",
                keyboard._midiHandler
            );
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
            // Disconnect releases the sound without writing pre-disconnect notes
            // into the current recording, and leaves E4 on the other input alone.
            expect(keyboard._notesPlayed).toEqual([]);
            expect(
                keyboard.activity.logo.synth.stopSound.mock.calls.filter(call => call[2] === "E4")
            ).toHaveLength(0);

            // The same input object reconnects later.
            first.state = "connected";
            stateChange();
            expect(first.addEventListener).toHaveBeenCalledTimes(2);

            jest.advanceTimersByTime(800);
            first.send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            first.send([NOTE_OFF, C4, 0]);
            second.send([NOTE_OFF, E4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start + 1000, "C4"],
                [start, "E4"]
            ]);
        });

        test("gives same-millisecond retriggers distinct start times", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            send([NOTE_ON, C4, 100]);
            send([NOTE_OFF, C4, 0]);
            send([NOTE_OFF, C4, 0]);

            // Playback and export group notes by equal startTime, so the two
            // retriggers need distinct starts to remain separate onsets.
            expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual([start, start + 1]);
        });

        test("keeps later chord pitches with the separated same-millisecond onset", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            send([NOTE_ON, C4, 100]);
            send([NOTE_ON, E4, 100]);
            send([NOTE_OFF, C4, 0]);
            send([NOTE_OFF, C4, 0]);
            send([NOTE_OFF, E4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start, "C4"],
                [start + 1, "C4"],
                [start + 1, "E4"]
            ]);
        });

        test("recovers from a lost note-off followed by normal presses", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(4000);
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");

            jest.advanceTimersByTime(1500);
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 2],
                [start + 4000, 0.25],
                [start + 6000, 0.25]
            ]);
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledTimes(3);
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
        });

        test("recovers a lost note-off on a connected input after the onset cap", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            // A dropped note-off at 0 ms leaves a stale onset; the first four
            // presses stay queued without eviction, and the fifth press evicts
            // exactly the oldest onset. Presses are 500 ms apart (below the idle
            // gap and above the chord window, so startTime === pressTime).
            send([NOTE_ON, C4, 100]);
            expect(keyboard._notesPlayed).toHaveLength(0);
            for (let i = 1; i <= 3; i++) {
                jest.advanceTimersByTime(500);
                send([NOTE_ON, C4, 100]);
                expect(keyboard._notesPlayed).toHaveLength(0);
            }

            // Fifth press at t=2000 evicts only the first onset (held 2000 ms).
            jest.advanceTimersByTime(500);
            send([NOTE_ON, C4, 100]);
            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 1]
            ]);

            // Four onsets remain (pressTimes 500, 1000, 1500, 2000); release them
            // FIFO with staggered note-offs and check each recorded duration.
            const releases = [
                { at: 2500, advance: 500, duration: 1 },
                { at: 3500, advance: 1000, duration: 1.25 },
                { at: 5000, advance: 1500, duration: 1.75 },
                { at: 7000, advance: 2000, duration: 2.5 }
            ];
            releases.forEach(release => {
                jest.advanceTimersByTime(release.advance);
                send([NOTE_OFF, C4, 0]);
            });

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 1],
                [start + 500, 1],
                [start + 1000, 1.25],
                [start + 1500, 1.75],
                [start + 2000, 2.5]
            ]);
            expect(keyboard._notesPlayed).toHaveLength(5);
        });

        test("pairs disconnect cleanup with the active handler after repeated empty MIDI init", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            const first = makeInput("in0");
            inputs.set("in0", first);
            stateChange();
            const handler = first.addEventListener.mock.calls[0][1];

            const start = Date.now();
            first.send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(300);
            first.state = "disconnected";
            stateChange();

            expect(keyboard._notesPlayed).toEqual([]);
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(first.removeEventListener).toHaveBeenCalledWith("midimessage", handler);

            first.state = "connected";
            stateChange();
            jest.advanceTimersByTime(200);
            first.send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            first.send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.noteOctave])).toEqual([
                [start + 500, "C4"]
            ]);
        });

        test("uses the same clock as the mouse and computer keyboard", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);

            jest.advanceTimersByTime(3000);
            send([NOTE_ON, C4, 100]);
            send([NOTE_OFF, C4, 0]);

            expect(keyboard._notesPlayed[0].startTime).toBe(Date.now());
        });

        test("requests standard MIDI access without SysEx", async () => {
            const keyboard = makeKeyboard();
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue({ inputs: new Map() });

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(navigator.requestMIDIAccess).toHaveBeenCalledTimes(1);
            expect(navigator.requestMIDIAccess).toHaveBeenCalledWith();
            expect(keyboard.activity.textMsg).toHaveBeenCalledWith("No MIDI device found.", 3000);
        });

        test("reports failure when MIDI permission is denied", async () => {
            const keyboard = makeKeyboard();
            navigator.requestMIDIAccess = jest.fn().mockRejectedValue(new Error("denied"));

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(keyboard.activity.errorMsg).toHaveBeenCalledWith(
                "Failed to get MIDI access in browser.",
                3000
            );
            expect(keyboard.midiON).toBe(false);
        });

        test("says MIDI is unavailable when the browser has no Web MIDI", () => {
            const keyboard = makeKeyboard();
            navigator.requestMIDIAccess = undefined;

            expect(() => keyboard.doMIDI()).not.toThrow();
            expect(keyboard.activity.errorMsg).toHaveBeenCalledWith(
                "Failed to get MIDI access in browser.",
                3000
            );
            expect(keyboard.midiON).toBe(false);
        });

        test("measures the idle gap from the last press, not a shared chord start", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            // E4 joins C4's chord (startTime = start) but is pressed 90 ms later.
            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(90);
            send([NOTE_ON, E4, 100]);
            // 1960 ms after E4's own press (< 2000 ms gap), 2050 ms after chord start.
            jest.advanceTimersByTime(1960);
            send([NOTE_ON, E4, 100]);
            jest.advanceTimersByTime(100);
            send([NOTE_OFF, E4, 0]);
            jest.advanceTimersByTime(100);
            send([NOTE_OFF, E4, 0]);

            // Neither press was finalized as stale, so note-offs pair FIFO and
            // each duration is measured from its own press time.
            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 1.03],
                [start + 2050, 0.1]
            ]);
        });

        test("measures a late chord member's duration from its own press time", async () => {
            const keyboard = makeKeyboard();
            const send = await connect(keyboard);
            const start = Date.now();

            send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(50);
            send([NOTE_ON, E4, 100]);
            jest.advanceTimersByTime(500);
            send([NOTE_OFF, E4, 0]);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].startTime).toBe(start);
            expect(keyboard._notesPlayed[0].duration).toBe(0.25);
        });

        test("disconnect cleanup does not stop a sound held by another keyboard", async () => {
            const first = makeKeyboard();
            const second = makeKeyboard();
            const a = makeHotplugAccess();
            const b = makeHotplugAccess();
            const inputA = makeInput("inA");
            const inputB = makeInput("inB");
            a.inputs.set("inA", inputA);
            b.inputs.set("inB", inputB);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValueOnce(a.access);
            first.doMIDI();
            navigator.requestMIDIAccess = jest.fn().mockResolvedValueOnce(b.access);
            second.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            inputA.send([NOTE_ON, C4, 100]);
            inputB.send([NOTE_ON, C4, 100]);
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe(
                platformColor.orange
            );

            inputA.state = "disconnected";
            a.stateChange();

            // Keyboard B still holds C4 on the shared synth, so A must not cut it.
            expect(first.activity.logo.synth.stopSound).not.toHaveBeenCalled();
            expect(second.activity.logo.synth.stopSound).not.toHaveBeenCalled();

            // Once B releases it too, nothing holds the pitch and B stops it.
            inputB.send([NOTE_OFF, C4, 0]);
            expect(second.activity.logo.synth.stopSound).toHaveBeenCalledTimes(1);
            expect(second.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(first._notesPlayed).toHaveLength(0);
            expect(second._notesPlayed).toHaveLength(1);
        });

        test("attaches a listener to an input connected after MIDI starts", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(keyboard.midiON).toBe(false);
            expect(keyboard.activity.textMsg).toHaveBeenCalledWith("No MIDI device found.", 3000);

            const late = makeInput("late");
            inputs.set("late", late);
            stateChange();

            expect(late.addEventListener).toHaveBeenCalledWith("midimessage", expect.any(Function));
            expect(keyboard.midiON).toBe(true);
            expect(keyboard.midiButton.style.background).toBe("#00FF00");
            expect(keyboard.activity.textMsg).toHaveBeenCalledWith("MIDI device present.", 3000);

            late.send([NOTE_ON, C4, 100]);
            jest.advanceTimersByTime(500);
            late.send([NOTE_OFF, C4, 0]);

            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                1,
                "piano",
                null,
                null
            );
            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0]).toMatchObject({
                noteOctave: "C4",
                duration: 0.25
            });
        });

        test("detaches the listener and updates state when an input disconnects", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const input = makeInput("in0");
            inputs.set("in0", input);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(input.addEventListener).toHaveBeenCalledTimes(1);
            expect(keyboard.midiON).toBe(true);

            input.state = "disconnected";
            stateChange();

            expect(input.removeEventListener).toHaveBeenCalledWith(
                "midimessage",
                expect.any(Function)
            );
            expect(keyboard.midiON).toBe(false);
            expect(keyboard.midiButton.style.background).toBe("");
            expect(keyboard.activity.textMsg).toHaveBeenCalledWith("No MIDI device found.", 3000);

            input.send([NOTE_ON, C4, 100]);
            expect(keyboard.activity.logo.synth.trigger).not.toHaveBeenCalled();
        });

        test("reconnects an input that comes back with a new port object", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            inputs.set("in0", first);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            first.state = "disconnected";
            stateChange();
            expect(first.removeEventListener).toHaveBeenCalledTimes(1);

            const replacement = makeInput("in0");
            inputs.set("in0", replacement);
            stateChange();

            expect(replacement.addEventListener).toHaveBeenCalledWith(
                "midimessage",
                expect.any(Function)
            );
            expect(keyboard.midiON).toBe(true);
            replacement.send([NOTE_ON, C4, 100]);
            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                1,
                "piano",
                null,
                null
            );
        });

        test("keeps a physical-key-held note sounding when a MIDI input disconnects", async () => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            inputs.set("in0", first);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            first.send([NOTE_ON, C4, 100]);
            first.send([NOTE_ON, E4, 100]);
            // Physical key 65 (A key on the keyboard row) holds C4 as well.
            keyboard._boundKeyDown({ keyCode: 65 });
            expect(keyboard._activePhysicalKeys().some(k => k.noteOctave === "C4")).toBe(true);

            first.state = "disconnected";
            stateChange();

            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                "C4"
            );
            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "E4");
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("orange");
            expect(document.getElementById("whiteRow2").style.backgroundColor).toBe("white");
        });

        test("keeps hot-plug working after MIDI is clicked again", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            inputs.set("in0", first);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);

            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();
            expect(keyboard.midiON).toBe(true);

            // Clicking the MIDI button again re-runs doMIDI while already active.
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            const late = makeInput("late");
            inputs.set("late", late);
            stateChange();
            expect(late.addEventListener).toHaveBeenCalledWith("midimessage", expect.any(Function));

            late.send([NOTE_ON, C4, 100]);
            expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                1,
                "piano",
                null,
                null
            );
        });

        test("releases active pointers before rebuilding keys on an octave shift", () => {
            const keyboard = makeKeyboard();
            keyboard.octaves = [4, 4, 4];
            keyboard.noteNames = ["C", "D", "E"];
            keyboard.keyboardDiv = document.createElement("div");
            const order = [];
            keyboard._releaseActiveNotes = jest.fn(() => order.push("notes"));
            keyboard._releaseActivePointers = jest.fn(() => order.push("pointers"));
            keyboard._createKeyboard = jest.fn(() => order.push("create"));

            keyboard.shiftOctave(1);

            expect(keyboard._releaseActivePointers).toHaveBeenCalledTimes(1);
            expect(order).toEqual(["notes", "pointers", "create"]);

            // Still rebuilds cleanly if pointer tracking is not installed.
            keyboard._releaseActivePointers = undefined;
            expect(() => keyboard.shiftOctave(1)).not.toThrow();
            expect(keyboard._createKeyboard).toHaveBeenCalledTimes(2);
        });

        test("keeps a pitch sounding on MIDI disconnect when a pointer holds it on another key", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const input = makeInput("in0");
            inputs.set("in0", input);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            input.send([NOTE_ON, C4, 100]);
            keyboard._activePointerKeys = () => [
                { id: "whiteRow5", voice: "piano", noteOctave: "C4" }
            ];

            input.state = "disconnected";
            stateChange();

            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                "C4"
            );
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
            expect(keyboard._notesPlayed).toHaveLength(0);
        });

        test("restores a black key color on MIDI disconnect when only its sound is held", async () => {
            const keyboard = makeKeyboard();
            const blackKey = document.createElement("td");
            blackKey.id = "blackRow0";
            document.body.append(blackKey);

            const { access, inputs, stateChange } = makeHotplugAccess();
            const input = makeInput("in0");
            inputs.set("in0", input);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            const sharpPitch = generateNoteNames(12)[1] + "4";
            keyboard.noteToKeyMap[sharpPitch] = "blackRow0";
            keyboard.noteMapper.blackRow0 = sharpPitch;
            keyboard.instrumentMapper.blackRow0 = "piano";

            input.send([NOTE_ON, 61, 100]);
            expect(blackKey.style.backgroundColor).toBe(platformColor.orange);

            keyboard._activePointerKeys = () => [
                { id: "whiteRow7", voice: "piano", noteOctave: sharpPitch }
            ];
            input.state = "disconnected";
            stateChange();

            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                sharpPitch
            );
            expect(blackKey.style.backgroundColor).toBe("black");
        });

        test("tolerates missing elements when clearing a pitch-only hold on disconnect", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const input = makeInput("in0");
            inputs.set("in0", input);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            input.send([NOTE_ON, C4, 100]);
            keyboard._activePointerKeys = () => [
                { id: "whiteRow8", voice: "piano", noteOctave: "C4" }
            ];
            document.getElementById("whiteRow0").remove();

            input.state = "disconnected";
            expect(() => stateChange()).not.toThrow();
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                "C4"
            );

            // Without a key lookup helper the sound check still runs safely.
            input.state = "connected";
            stateChange();
            input.send([NOTE_ON, E4, 100]);
            keyboard._activePointerKeys = () => [
                { id: "whiteRow8", voice: "piano", noteOctave: "E4" }
            ];
            keyboard._mkbEl = null;
            input.state = "disconnected";
            expect(() => stateChange()).not.toThrow();
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                "E4"
            );
        });

        test("keeps highlight on disconnect when another input holds the key and pointer holds sound", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            const second = makeInput("in1");
            inputs.set("in0", first);
            inputs.set("in1", second);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            first.send([NOTE_ON, C4, 100]);
            second.send([NOTE_ON, C4, 100]);

            // Pointer holds C4's sound on a different key, not whiteRow0 itself.
            keyboard._activePointerKeys = () => [
                { id: "whiteRow9", voice: "piano", noteOctave: "C4" }
            ];
            first.state = "disconnected";
            stateChange();

            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe(
                platformColor.orange
            );
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                "C4"
            );
        });

        test("stops only sound on disconnect when pointer holds the key at another pitch", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            const second = makeInput("in1");
            inputs.set("in0", first);
            inputs.set("in1", second);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            first.send([NOTE_ON, C4, 100]);
            // Another input holds E4 (same voice, different pitch) on the same key layout.
            second.send([NOTE_ON, E4, 100]);

            // Octave shift moved whiteRow0's current pitch, but pointer still holds the key.
            keyboard._activePointerKeys = () => [
                { id: "whiteRow0", voice: "piano", noteOctave: "C5" }
            ];
            first.state = "disconnected";
            stateChange();

            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalledWith(
                0,
                "piano",
                "E4"
            );
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe(
                platformColor.orange
            );
        });

        test("stops neither key nor sound on disconnect when pointer holds key and another input holds pitch", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const first = makeInput("in0");
            const second = makeInput("in1");
            inputs.set("in0", first);
            inputs.set("in1", second);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            first.send([NOTE_ON, C4, 100]);
            second.send([NOTE_ON, C4, 100]);

            keyboard._activePointerKeys = () => [
                { id: "whiteRow0", voice: "piano", noteOctave: "C5" }
            ];
            first.state = "disconnected";
            stateChange();

            expect(keyboard.activity.logo.synth.stopSound).not.toHaveBeenCalled();
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe(
                platformColor.orange
            );
        });

        test("releases disconnected MIDI effects when pointer tracking is unavailable", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const input = makeInput("in0");
            inputs.set("in0", input);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            input.send([NOTE_ON, C4, 100]);
            keyboard._activePointerKeys = undefined;
            input.state = "disconnected";
            stateChange();

            expect(keyboard.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
            expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
        });

        test("announces MIDI status on statechange only when the input set changes", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(keyboard.activity.textMsg).toHaveBeenLastCalledWith(
                "No MIDI device found.",
                3000
            );
            keyboard.activity.textMsg.mockClear();

            // No input changes: statechange still updates state but stays quiet.
            stateChange();
            expect(keyboard.activity.textMsg).not.toHaveBeenCalled();
            expect(keyboard.midiON).toBe(false);

            const late = makeInput("late");
            inputs.set("late", late);
            stateChange();
            expect(keyboard.activity.textMsg).toHaveBeenLastCalledWith(
                "MIDI device present.",
                3000
            );
            keyboard.activity.textMsg.mockClear();

            stateChange();
            expect(keyboard.activity.textMsg).not.toHaveBeenCalled();
            expect(keyboard.midiON).toBe(true);

            // Explicit MIDI requests still announce status even without changes.
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();
            expect(keyboard.activity.textMsg).toHaveBeenCalledWith("MIDI device present.", 3000);
        });

        test("skips state sync without inputs and rebuilds missing input tracking on statechange", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs, stateChange } = makeHotplugAccess();
            const input = makeInput("in0");
            inputs.set("in0", input);
            navigator.requestMIDIAccess = jest.fn().mockResolvedValue(access);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            keyboard.midiAccess.inputs = null;
            stateChange();
            expect(input.removeEventListener).not.toHaveBeenCalled();
            expect(keyboard.midiON).toBe(true);

            keyboard.midiAccess.inputs = inputs;
            keyboard._midiInputs = null;
            const late = makeInput("late");
            inputs.set("late", late);
            stateChange();

            expect(late.addEventListener).toHaveBeenCalledWith("midimessage", expect.any(Function));
            expect(keyboard.midiON).toBe(true);
        });

        test("keeps active MIDI status when a later access request fails", async () => {
            const keyboard = makeKeyboard();
            const { access, inputs } = makeHotplugAccess();
            const first = makeInput("in0");
            inputs.set("in0", first);
            navigator.requestMIDIAccess = jest
                .fn()
                .mockResolvedValueOnce(access)
                .mockRejectedValueOnce(new Error("denied"));
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(keyboard.midiON).toBe(true);
            keyboard.doMIDI();
            await Promise.resolve();
            await Promise.resolve();

            expect(keyboard.activity.errorMsg).toHaveBeenCalledWith(
                "Failed to get MIDI access in browser.",
                3000
            );
            expect(keyboard.midiON).toBe(true);
            expect(first.addEventListener).toHaveBeenCalledTimes(1);
        });
    });

    describe("computer keyboard", () => {
        test.each([false, true])(
            "a repeated key gets a new onset with another key held: %s",
            held => {
                const keyboard = makeKeyboard();
                keyboard.addKeyboardShortcuts();
                const start = Date.now();
                keyboard._boundKeyDown({ keyCode: 65 });
                if (held) keyboard._boundKeyDown({ keyCode: 83 });
                jest.advanceTimersByTime(40);
                keyboard._boundKeyUp({ keyCode: 65 });
                jest.advanceTimersByTime(20);
                keyboard._boundKeyDown({ keyCode: 65 });
                jest.advanceTimersByTime(500);
                keyboard._boundKeyUp({ keyCode: 65 });
                if (held) keyboard._boundKeyUp({ keyCode: 83 });
                expect(
                    keyboard._notesPlayed
                        .filter(note => note.noteOctave === "C4")
                        .map(note => note.startTime)
                ).toEqual([start, start + 60]);
            }
        );

        test("a released key from an older group can join a newer chord", () => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            const start = Date.now();
            keyboard._boundKeyDown({ keyCode: 65 });
            jest.advanceTimersByTime(120);
            keyboard._boundKeyDown({ keyCode: 83 });
            jest.advanceTimersByTime(30);
            keyboard._boundKeyUp({ keyCode: 65 });
            jest.advanceTimersByTime(30);
            keyboard._boundKeyDown({ keyCode: 65 });
            jest.advanceTimersByTime(500);
            keyboard._boundKeyUp({ keyCode: 65 });
            keyboard._boundKeyUp({ keyCode: 83 });
            expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual([
                start,
                start + 120,
                start + 120
            ]);
        });

        test("records each chord key until its own release", () => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            const start = Date.now();
            keyboard._boundKeyDown({ keyCode: 65 });
            jest.advanceTimersByTime(50);
            keyboard._boundKeyDown({ keyCode: 83 });
            jest.advanceTimersByTime(450);
            keyboard._boundKeyUp({ keyCode: 65 });
            expect(keyboard._notesPlayed).toHaveLength(1);
            jest.advanceTimersByTime(550);
            keyboard._boundKeyUp({ keyCode: 83 });
            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 0.25],
                [start, 0.5]
            ]);
        });

        test("does not group a later overlapping key with an earlier chord", () => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            const start = Date.now();
            keyboard._boundKeyDown({ keyCode: 65 });
            jest.advanceTimersByTime(500);
            keyboard._boundKeyDown({ keyCode: 83 });
            jest.advanceTimersByTime(500);
            keyboard._boundKeyUp({ keyCode: 65 });
            keyboard._boundKeyUp({ keyCode: 83 });
            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [start, 0.5],
                [start + 500, 0.25]
            ]);
        });

        test.each([
            [99, true],
            [100, false]
        ])("groups key presses separated by %i ms: %s", (delay, grouped) => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            const start = Date.now();
            keyboard._boundKeyDown({ keyCode: 65 });
            jest.advanceTimersByTime(delay);
            keyboard._boundKeyDown({ keyCode: 83 });
            jest.advanceTimersByTime(500);
            keyboard._boundKeyUp({ keyCode: 83 });
            keyboard._boundKeyUp({ keyCode: 65 });
            expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual([
                grouped ? start : start + delay,
                start
            ]);
            expect(keyboard._notesPlayed[0].duration).toBeCloseTo(0.25);
            expect(keyboard._notesPlayed[1].duration).toBe(0.3125);
        });

        test("ignores key-up without a matching key-down", () => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            keyboard._boundKeyUp({ keyCode: 65 });
            expect(keyboard._notesPlayed).toEqual([]);
        });

        test("records how long a key was held as a note value at the tempo", () => {
            const keyboard = makeKeyboard();
            // A 6/8 meter does not change how long a note is.
            keyboard.meterArgs = [6, 1 / 8];
            keyboard.addKeyboardShortcuts();

            keyboard._boundKeyDown({ keyCode: 65 });
            jest.advanceTimersByTime(500);
            keyboard._boundKeyUp({ keyCode: 65 });

            expect(keyboard._secondsToNoteValue).toHaveBeenCalledWith(0.5);
            expect(keyboard._notesPlayed.map(note => [note.noteOctave, note.duration])).toEqual([
                ["C4", 0.25]
            ]);
        });

        test("records the gap before a note as a rest while the metronome is on", () => {
            const keyboard = makeKeyboard();
            keyboard.addKeyboardShortcuts();
            keyboard.tick = true;
            keyboard.firstNote = true;
            keyboard.endTime = Date.now();

            jest.advanceTimersByTime(1000);
            keyboard._boundKeyDown({ keyCode: 65 });

            expect(keyboard._notesPlayed).toEqual([
                { startTime: keyboard.endTime, noteOctave: "R", objId: null, duration: 0.5 }
            ]);
        });
    });
});
