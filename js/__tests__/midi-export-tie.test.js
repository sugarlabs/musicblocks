/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 Netram Faran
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

// Save as MIDI with the Tie block. A tie plays as one held note, so the MIDI file should
// hold one note too, the way Lilypond, ABC and MusicXML write one tied note.
//
// This runs the real Singer, RhythmActions, PitchActions, Notation, Logo.notationMIDI,
// SaveInterface.afterSaveMIDI and lib/midi.js, and reads the saved file back. Only the
// synth, Blob/URL, jQuery and the block list are stubbed.

const { TextEncoder, TextDecoder } = require("util");
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
global._ = s => s;
global.isUnsafeObjectKey = key => ["__proto__", "constructor", "prototype"].includes(key);
global.TuningFormats = require("../utils/tuningformats");
global.DEFAULTVOLUME = 50;
global.TARGETBPM = 90;
global.TONEBPM = 240;
global.DEFAULTVOICE = "electronic synth";
global.DEFAULTDRUM = "kick drum";
global.MIN_HIGHLIGHT_DURATION_MS = 100;
global.TITLESTRING = "Music Blocks";
global.GUIDEURL = "Docs/guide/guide.html";
window.jQuery = () => ({ on: () => {} }); // DOM wiring in the SaveInterface constructor
const musicUtils = require("../utils/musicutils");
Object.assign(global, musicUtils);
Object.assign(
    global,
    require("../utils/musicutils-constants"),
    require("../utils/musicutils-pitch"),
    require("../utils/musicutils-lookups")
);
const utilsLogic = require("../utils/utils-logic");
Object.assign(global, utilsLogic);
global.last = a => (a && a.length ? a[a.length - 1] : null);
global.DRUMNAMES = {
    "kick drum": ["kick drum", "kick drum"],
    "snare drum": ["snare drum", "snare drum"]
};
global.VOICENAMES = [
    ["electronic synth", "electronic synth"],
    ["piano", "piano"]
];
global.instruments = { 0: {} };
global.instrumentsEffects = {};
global.instrumentsFilters = {};
Object.assign(global, require("../logoconstants"));
const Singer = require("../turtle-singer");
global.Singer = Singer;
const Notation = require("../notation");
const { Logo } = require("../logo");
const { Midi } = require("../../lib/midi.js");
global.Midi = Midi;
const { SaveInterface } = require("../SaveInterface");
const { processLilypondNotes } = require("../lilypond");

function makeProgram() {
    const turtle = { id: 0, inSetTimbre: false, muted: false, blink: jest.fn(), doWait: jest.fn() };
    turtle.singer = new Singer(turtle);
    turtle.singer.synthVolume = {
        "electronic synth": [DEFAULTVOLUME],
        "noise1": [DEFAULTVOLUME],
        "noise2": [DEFAULTVOLUME],
        "noise3": [DEFAULTVOLUME]
    };
    const listeners = {};
    const activity = {
        errorMsg: jest.fn(),
        stage: { dispatchEvent: jest.fn() },
        turtles: { ithTurtle: () => turtle, turtleList: [turtle] },
        blocks: { visible: false, blockList: {}, unhighlight: jest.fn() }
    };
    const logo = {
        activity,
        turtles: activity.turtles,
        deps: { utils: { getMeasurePosition, rationalToFraction } },
        synth: {
            trigger: jest.fn(),
            start: jest.fn(),
            inTemperament: "equal",
            rampTo: jest.fn(),
            setVolume: jest.fn(),
            loadSynth: jest.fn()
        },
        runningMIDI: true,
        _midiData: {},
        notationNotes: {},
        firstNoteTime: null,
        firstNoteAudioTime: null,
        stopTurtle: false,
        inMatrix: false,
        inPitchDrumMatrix: false,
        inLegoWidget: false,
        inMusicKeyboard: false,
        inTimbre: false,
        inArpeggio: false,
        inPitchStaircase: false,
        tuplet: false,
        pitchBlocks: [],
        drumBlocks: [],
        specialArgs: [],
        _timerManager: {
            setTimeout: jest.fn(),
            clearTimeout: jest.fn(),
            setGuardedTimeout: jest.fn()
        },
        dispatchTurtleSignals: jest.fn(),
        setDispatchBlock: jest.fn(),
        setTurtleListener: (t, name, fn) => {
            listeners[name] = fn;
        },
        constructListenerName: (p, b, t) => `_${p}_${b}_${t}`,
        clearNoteParams(t, blk, drums) {
            const s = t.singer;
            s.oscList[blk] = [];
            s.noteBeat[blk] = [];
            s.noteBeatValues[blk] = [];
            s.noteValue[blk] = null;
            s.notePitches[blk] = [];
            s.noteOctaves[blk] = [];
            s.noteCents[blk] = [];
            s.noteHertz[blk] = [];
            s.embeddedGraphics[blk] = [];
            s.noteDrums[blk] = drums !== null ? drums : [];
        },
        // The real Logo methods the singer records notation and MIDI with.
        updateNotation: Logo.prototype.updateNotation,
        notationMIDI: Logo.prototype.notationMIDI
    };
    activity.logo = logo;
    logo.notation = new Notation(activity);
    logo.notation.notationStaging = { 0: [] };
    logo.notation.notationDrumStaging = { 0: [] };
    global.activity = activity;
    require("../turtleactions/RhythmActions")(activity);
    require("../turtleactions/PitchActions")(activity);
    require("../turtleactions/DrumActions")(activity);
    // Play Drum sets up the drum's volume through VolumeActions.
    require("../turtleactions/VolumeActions")(activity);

    const note = (value, blk, pitches, drums = []) => {
        Singer.RhythmActions.playNote(value, "newnote", 0, blk);
        pitches.forEach(([name, octave], i) =>
            Singer.PitchActions.playPitch(name, octave, 0, 0, `${blk}p${i}`)
        );
        drums.forEach(drum => Singer.DrumActions.playDrum(drum, 0, blk));
        listeners[`_playnote_0_${blk}`]();
    };
    // A Note with other notes inside it.
    const noteAround = (value, blk, [name, octave], body) => {
        Singer.RhythmActions.playNote(value, "newnote", 0, blk);
        Singer.PitchActions.playPitch(name, octave, 0, 0, `${blk}p0`);
        body();
        listeners[`_playnote_0_${blk}`]();
    };
    const tie = body => {
        Singer.RhythmActions.doTie(0, "tieBlk");
        body();
        listeners["_tie_0"]();
    };
    // [pitch, seconds] for each note the synth plays.
    const played = () => logo.synth.trigger.mock.calls.map(c => [c[1], +c[2].toFixed(4)]);
    return { activity, logo, note, noteAround, tie, played };
}

// Saves as MIDI with the real writer and reads the file back.
function saveAsMidiFile(activity) {
    let bytes = null;
    global.Blob = class {
        constructor(parts) {
            bytes = parts[0];
        }
    };
    global.URL.createObjectURL = jest.fn(() => "blob:midi");
    activity.save = { download: jest.fn() };
    const save = new SaveInterface(activity);
    save.activity = activity;
    jest.useFakeTimers();
    try {
        save.afterSaveMIDI();
        jest.runAllTimers();
    } finally {
        jest.useRealTimers();
    }
    return new Midi(bytes);
}

// [MIDI note, start tick, length in ticks] for each note in the file. 480 ticks is a quarter.
function saveAsMidi(activity) {
    return saveAsMidiFile(activity).tracks.flatMap(t =>
        t.notes.map(n => [n.midi, n.ticks, n.durationTicks])
    );
}

// One recorded quarter note at 90 bpm, as Logo.notationMIDI stores it.
const midiEntry = (note, instrument, tied = false) => ({
    note,
    duration: 4,
    bpm: 90,
    instrument,
    drum: null,
    meter: [4, 4],
    volume: { note: 50, drums: {} },
    key: "C major",
    tied
});

const WHOLE = 240 / 90; // seconds in a whole note at 90 bpm
const G4 = 67;

describe("Save as MIDI with a Tie", () => {
    test("a half note G4 is one 960-tick note", () => {
        const { activity, note, played } = makeProgram();
        note(1 / 2, "n1", [["sol", 4]]);

        expect(played()).toEqual([["G4", +(WHOLE / 2).toFixed(4)]]);
        expect(saveAsMidi(activity)).toEqual([[G4, 0, 960]]);
    });

    test("two quarter notes that are not tied stay two notes", () => {
        const { activity, note } = makeProgram();
        note(1 / 4, "n1", [["sol", 4]]);
        note(1 / 4, "n2", [["sol", 4]]);

        expect(saveAsMidi(activity)).toEqual([
            [G4, 0, 480],
            [G4, 480, 480]
        ]);
    });

    test("Lilypond still writes the tie as g'4 ~ g'4", () => {
        const { logo, note, tie } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["sol", 4]]);
            note(1 / 4, "n2", [["sol", 4]]);
        });
        const staging = logo.notation.notationStaging[0];
        expect(staging.map(e => (Array.isArray(e) ? [e[0], e[1]] : e))).toEqual([
            [["G4"], 4],
            "tie",
            [["G4"], 4]
        ]);
        processLilypondNotes({ freygish: "" }, logo, 0);
        expect(logo.notationNotes[0].replace(/\s+/g, " ").trim()).toBe("\\meter g'4 ~g'4");
    });

    test("two tied quarter notes are saved as one half note", () => {
        const { activity, note, tie, played } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["sol", 4]]);
            note(1 / 4, "n2", [["sol", 4]]);
        });

        // Music Blocks plays one G4 held for a half note.
        expect(played()).toEqual([["G4", +(WHOLE / 2).toFixed(4)]]);
        expect(saveAsMidi(activity)).toEqual([[G4, 0, 960]]);
    });

    test("a tied chord is held, not struck again", () => {
        const { activity, note, tie, played } = makeProgram();
        const chord = [
            ["do", 4],
            ["mi", 4],
            ["sol", 4]
        ];
        tie(() => {
            note(1 / 2, "n1", chord);
            note(1 / 4, "n2", chord);
        });

        // Music Blocks holds C E G for three beats.
        expect(played()).toEqual([
            ["C4", +((WHOLE * 3) / 4).toFixed(4)],
            ["E4", +((WHOLE * 3) / 4).toFixed(4)],
            ["G4", +((WHOLE * 3) / 4).toFixed(4)]
        ]);
        expect(saveAsMidi(activity).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([
            [60, 0, 1440],
            [64, 0, 1440],
            [67, 0, 1440]
        ]);
    });

    test("a Tie with three notes does not write the last note twice", () => {
        const { activity, logo, note, tie, played } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["sol", 4]]);
            note(1 / 4, "n2", [["sol", 4]]);
            note(1 / 4, "n3", [["la", 4]]);
        });

        // Music Blocks plays G4 for a half note, then one A4.
        expect(played()).toEqual([
            ["G4", +(WHOLE / 2).toFixed(4)],
            ["A4", +(WHOLE / 4).toFixed(4)]
        ]);
        processLilypondNotes({ freygish: "" }, logo, 0);
        expect(logo.notationNotes[0].replace(/\s+/g, " ").trim()).toBe("\\meter g'4 ~g'4 a'4");
        expect(saveAsMidi(activity)).toEqual([
            [G4, 0, 960],
            [69, 960, 480]
        ]);
    });
    test("a Tie with three notes keeps the drum in its last note", () => {
        const { activity, note, tie } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["sol", 4]]);
            note(1 / 4, "n2", [["sol", 4]]);
            note(1 / 4, "n3", [["do", 4]], ["kick drum"]);
        });

        const kick = getMidiDrum()["kick drum"];
        expect(saveAsMidi(activity).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual(
            [
                [G4, 0, 960],
                [60, 960, 480],
                [kick, 960, expect.any(Number)]
            ].sort((a, b) => a[1] - b[1] || a[0] - b[0])
        );
    });

    test("a Tie that ends inside Set Drum keeps the replayed drum hit", () => {
        const { activity, logo, note, tie } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["do", 4]], ["kick drum"]);
            Singer.DrumActions.setDrum("snare drum", 0, "sd1");
            note(1 / 4, "n2", [["re", 4]]);
        });

        // Both notes play as the snare: the first one is replayed inside Set Drum.
        expect(logo.synth.trigger.mock.calls.map(call => call[3])).toEqual([
            "snare drum",
            "snare drum",
            "snare drum"
        ]);
        const snare = getMidiDrum()["snare drum"];
        expect(saveAsMidi(activity)).toEqual([
            [snare, 0, 480],
            [snare, 480, 480]
        ]);
    });

    test("two chord voices with the same name are each held once", () => {
        const { activity, logo } = makeProgram();
        // 440 Hz and 445 Hz both round to A4.
        logo._midiData = {
            0: [midiEntry(["A4", "A4"], "piano"), midiEntry(["A4", "A4"], "piano", true)]
        };

        expect(saveAsMidi(activity)).toEqual([
            [69, 0, 960],
            [69, 0, 960]
        ]);
    });

    test("a tied chord with C4 and C♯4 holds both notes", () => {
        const { activity, logo, note, tie } = makeProgram();
        const chord = [
            ["do", 4],
            ["do♯", 4]
        ];
        tie(() => {
            note(1 / 4, "n1", chord);
            note(1 / 4, "n2", chord);
        });

        // The second half writes the C with a courtesy natural, as C4♮.
        expect(logo._midiData[0][1].note).toContain("C4♮");
        expect(saveAsMidi(activity).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([
            [60, 0, 960],
            [61, 0, 960]
        ]);
    });

    test("a tie on one instrument takes the volume of its second note", () => {
        const { activity, logo } = makeProgram();
        const quiet = midiEntry(["C4"], "piano");
        quiet.volume = { note: 10, drums: {} };
        const loud = midiEntry(["C4"], "piano", true);
        loud.volume = { note: 100, drums: {} };
        logo._midiData = { 0: [quiet, loud] };

        // Playback plays the whole tied note when the second note starts, at its volume.
        const notes = saveAsMidiFile(activity).tracks.flatMap(t => t.notes);
        expect(notes.map(n => [n.midi, n.ticks, n.durationTicks])).toEqual([[60, 0, 960]]);
        expect(Math.round(notes[0].velocity * 127)).toBe(127);
    });

    test("a Tie whose notes do not match writes each note once", () => {
        const { activity, note, tie, played } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["do", 4]]);
            note(1 / 4, "n2", [["re", 4]]);
        });
        note(1 / 4, "n3", [["mi", 4]]);

        // Music Blocks plays C4, D4 and E4 one after the other.
        expect(played().map(p => p[0])).toEqual(["C4", "D4", "E4"]);
        expect(saveAsMidi(activity)).toEqual([
            [60, 0, 480],
            [62, 480, 480],
            [64, 960, 480]
        ]);
    });

    test("a Tie from a chord to one of its notes writes the chord once", () => {
        const { activity, note, tie } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [
                ["do", 4],
                ["mi", 4]
            ]);
            note(1 / 4, "n2", [["do", 4]]);
        });
        note(1 / 4, "n3", [["sol", 4]]);

        expect(saveAsMidi(activity).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([
            [60, 0, 480],
            [64, 0, 480],
            [60, 480, 480],
            [G4, 960, 480]
        ]);
    });

    test("a tied Note with notes inside it holds for both halves", () => {
        const { activity, note, noteAround, tie, played } = makeProgram();
        tie(() => {
            noteAround(1 / 2, "o1", ["la", 4], () => {
                note(1 / 8, "i1", [["do", 4]]);
                note(1 / 8, "i2", [["do", 4]]);
                note(1 / 8, "i3", [["ti", 4]]);
                note(1 / 8, "i4", [["ti", 4]]);
            });
            noteAround(1 / 2, "o2", ["la", 4], () => {});
        });

        expect(played()).toContainEqual(["A4", +WHOLE.toFixed(4)]);
        // The inner notes are added to the track after A4 but start before it ends.
        expect(saveAsMidi(activity).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([
            [60, 0, 480],
            [69, 0, 1920],
            [71, 480, 480]
        ]);
    });

    test("a held note keeps its tempo when the tempo changes before the Tie ends", () => {
        const { activity, note, tie, played } = makeProgram();
        tie(() => {
            note(1 / 4, "n1", [["do", 4]]);
            activity.turtles.ithTurtle(0).singer.bpm.push(60);
        });
        note(1 / 4, "n2", [["re", 4]]);

        expect(played()).toEqual([
            ["C4", +(WHOLE / 4).toFixed(4)],
            ["D4", 1]
        ]);
        const notes = saveAsMidiFile(activity).tracks.flatMap(t => t.notes);
        expect(notes.map(n => [n.midi, +n.time.toFixed(3), +n.duration.toFixed(3)])).toEqual([
            [60, 0, 0.667],
            [62, 0.667, 1]
        ]);
    });

    test("a Tie under Skip Notes saves the notes that play", () => {
        const { activity, note, tie, played } = makeProgram();
        const singer = activity.turtles.ithTurtle(0).singer;
        singer.skipFactor = 2;
        singer.skipIndex = 1;
        tie(() => {
            note(1 / 4, "n1", [["do", 4]]);
            note(1 / 4, "n2", [["re", 4]]);
        });

        expect(played()).toEqual([
            ["C4", +(WHOLE / 4).toFixed(4)],
            ["D4", +(WHOLE / 4).toFixed(4)]
        ]);
        expect(saveAsMidi(activity)).toEqual([
            [60, 0, 480],
            [62, 480, 480]
        ]);
    });

    test("a tie that changes instrument is saved as one note with the new instrument", () => {
        const { activity, logo } = makeProgram();
        logo._midiData = {
            0: [midiEntry(["C4"], "piano"), midiEntry(["C4"], "flute", true)]
        };

        const tracks = saveAsMidiFile(activity).tracks.filter(t => t.notes.length > 0);
        expect(tracks.map(t => t.name)).toEqual(["Track 1 - flute"]);
        expect(tracks[0].notes.map(n => [n.midi, n.ticks, n.durationTicks])).toEqual([
            [60, 0, 960]
        ]);
    });
});
