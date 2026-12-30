/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Music Blocks Contributors
 *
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

/**
 * Scalar Step moves from the last note played, whose pitch already has its register in it.
 * Runs the real processPitch, processNote and stepPitch with the real musicutils, so each step
 * starts from what the note before it left behind.
 */

const musicUtils = require("../utils/musicutils");
Object.assign(global, musicUtils);
global._ = str => str;
global.last = array => (array && array.length > 0 ? array[array.length - 1] : null);
global.DEFAULTVOLUME = 100;
global.DEFAULTVOICE = "electronic synth";
global.TONEBPM = 240;
global.TARGETBPM = 90;
global.MIN_HIGHLIGHT_DURATION_MS = 100;
global.NANERRORMSG = "Not a number.";
global.MusicBlocks = { isRun: false };
global.Mouse = { getMouseFromTurtle: () => null };

const Singer = require("../turtle-singer");
global.Singer = Singer;
const setupPitchActions = require("../turtleactions/PitchActions");
const setupRhythmActions = require("../turtleactions/RhythmActions");

const NOTE = "note";

const setup = (temperament = "equal") => {
    const turtle = { id: 0, listeners: {}, blink: jest.fn(), doWait: jest.fn() };
    turtle.singer = new Singer(turtle);
    Object.assign(turtle.singer, {
        keySignature: "C major",
        movable: false,
        suppressOutput: true
    });

    const activity = {
        turtles: { ithTurtle: () => turtle, turtleList: [turtle] },
        blocks: {
            visible: false,
            blockList: {
                [NOTE]: { name: "newnote", connections: [null, null] },
                sine: { name: "sine", connections: [null, null] }
            }
        },
        stage: { dispatchEvent: jest.fn() },
        errorMsg: jest.fn()
    };
    turtle.activity = activity;
    activity.logo = {
        activity,
        synth: { inTemperament: temperament, getFrequency: () => undefined },
        notation: { notationInsertTie: jest.fn(), notationRemoveTie: jest.fn() },
        _timerManager: { setTimeout: jest.fn(), clearTimeout: jest.fn() },
        dispatchTurtleSignals: jest.fn(),
        specialArgs: []
    };
    setupPitchActions(activity);
    setupRhythmActions(activity);

    const { singer } = turtle;
    // Plays one note holding the given pitches and returns the first, which is what the next
    // Scalar Step starts from.
    const playNote = (...pitches) => {
        singer.inNoteBlock = [NOTE];
        for (const field of [
            "oscList",
            "noteBeat",
            "noteBeatValues",
            "notePitches",
            "noteOctaves",
            "noteCents",
            "noteHertz",
            "noteDrums",
            "embeddedGraphics"
        ]) {
            singer[field][NOTE] = [];
        }
        singer.noteRegister[NOTE] = null;
        pitches.forEach(pitch => pitch());
        const played = singer.notePitches[NOTE][0] + singer.noteOctaves[NOTE][0];
        Singer.processNote(activity, 4, false, NOTE, 0, jest.fn());
        singer.inNoteBlock = [];
        return played;
    };
    const pitch = (name, octave) => () =>
        Singer.PitchActions.playPitch(name, octave, 0, 0, "pitch");
    const step = value => () => Singer.PitchActions.stepPitch(value, 0, "step");
    const synth = hertz => () => Singer.PitchActions.playSynthFrequency(hertz, 0, "sine");
    const rest = () => Singer.RhythmActions.playRest(0);

    return { singer, activity, playNote, pitch, step, synth, rest };
};

describe("Scalar Step after Set Register", () => {
    test.each([
        [0, "C4 D4 E4 F4 E4 D4 C4"],
        [1, "C5 D5 E5 F5 E5 D5 C5"],
        [2, "C6 D6 E6 F6 E6 D6 C6"],
        [-1, "C3 D3 E3 F3 E3 D3 C3"]
    ])("walks the scale in register %i", (register, expected) => {
        const { singer, playNote, pitch, step } = setup();
        singer.register = register;

        const played = [playNote(pitch("C", 4))];
        for (const value of [1, 1, 1, -1, -1, -1]) {
            played.push(playNote(step(value)));
        }

        expect(played.join(" ")).toBe(expected);
    });

    test.each(["equal19", "equal31", "1/4 comma meantone", "just intonation"])(
        "walks the scale in register 1 in %s",
        temperament => {
            const { singer, playNote, pitch, step } = setup(temperament);
            singer.register = 1;

            const played = [playNote(pitch("C", 4)), playNote(step(1)), playNote(step(1))];

            expect(played).toEqual(["C5", "D5", "E5"]);
        }
    );

    test("follows a register that changes between notes", () => {
        const { singer, playNote, pitch, step } = setup();

        singer.register = 1;
        const played = [playNote(pitch("C", 4)), playNote(step(1))];
        singer.register = 0;
        played.push(playNote(step(1)), playNote(step(1)));

        expect(played).toEqual(["C5", "D5", "E4", "F4"]);
    });

    test("steps from the first pitch's register when it changes inside the note", () => {
        const { singer, playNote, pitch, step } = setup();

        const setRegister = () => (singer.register = 1);
        const played = [
            playNote(pitch("C", 4), setRegister, pitch("E", 4)),
            playNote(step(1)),
            playNote(step(1))
        ];

        // The step keeps going from C4, now played an octave up.
        expect(played).toEqual(["C4", "D5", "E5"]);
    });

    test("steps from a synth block's frequency, which the register doesn't move", () => {
        const { singer, playNote, pitch, step, synth } = setup();
        singer.register = 1;

        const played = [playNote(synth(440), pitch("C", 4)), playNote(step(1))];

        expect(played).toEqual(["A4", "B5"]);
    });

    test("steps from the first pitch of a note that starts with a rest", () => {
        const { singer, playNote, pitch, step, rest } = setup();
        singer.register = 1;

        playNote(rest, pitch("C", 4));

        expect(playNote(step(1))).toBe("D5");
    });

    test.each([
        ["a semi-tone transpose", { transposition: 2 }, ["D5", "E5", "F♯5"]],
        ["a scalar transpose", { scalarTransposition: 2 }, ["E5", "F5", "G5"]]
    ])("takes the register off together with %s", (_label, state, expected) => {
        const { singer, playNote, pitch, step } = setup();
        Object.assign(singer, { register: 1, ...state });

        const played = [playNote(pitch("C", 4)), playNote(step(1)), playNote(step(1))];

        expect(played).toEqual(expected);
    });

    test.each([
        ["timbre", "inTimbre"],
        ["arpeggio", "inArpeggio"]
    ])("steps from a note the %s widget collected", (widget, flag) => {
        const { singer, activity, playNote, pitch, step } = setup();
        singer.register = 1;
        activity.logo[flag] = true;
        activity.logo[widget] = { notesToPlay: [] };

        const played = [playNote(pitch("C", 4)), playNote(step(1)), playNote(step(1))];

        expect(played).toEqual(["C5", "D5", "E5"]);
    });
});
