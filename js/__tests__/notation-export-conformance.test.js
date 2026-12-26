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
 * ABC and Lilypond are written from the same staged notes by separate code, so a fix to
 * one can leave the other wrong. Each case here is exported both ways, read back as the
 * notes a player would sound, and compared with the notes that were staged.
 */

Object.assign(global, require("../logoconstants"));
Object.assign(global, require("../utils/musicutils-constants"));
global._ = str => str;
global.last = array => array[array.length - 1];

const musicutils = require("../utils/musicutils");
const { frequencyToPitch } = require("../utils/musicutils-pitch");
const { plainUnwritableTuplets } = require("../utils/musicutils-rhythm");
global.frequencyToPitch = frequencyToPitch;
global.plainUnwritableTuplets = plainUnwritableTuplets;
global.getScaleAndHalfSteps = musicutils.getScaleAndHalfSteps;
global.toFraction = musicutils.toFraction;
global.getCurrentEDO = () => 12;

const abcjs = require("abcjs");
const { getABCHeader, processABCNotes } = require("../abc");
const { processLilypondNotes } = require("../lilypond");

const SEMITONES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const ACCIDENTALS = { "♯": 1, "♭": -1, "♮": 0, "𝄪": 2, "𝄫": -2 };

// Stages a note the way Notation.doUpdateNotation() does. A noteValue of 4 is a quarter note.
const note = (pitches, noteValue = 4) => ({
    staged: [
        [].concat(pitches),
        ...musicutils.durationToNoteValue(noteValue).slice(0, 4),
        -1,
        false
    ],
    pitches: [].concat(pitches),
    duration: 1 / noteValue
});

const midiOf = name => {
    const [, letter, accidental, octave] = /^([A-G])([♯♭♮𝄪𝄫]?)(-?\d+)$/u.exec(name);
    return (
        12 * (Number(octave) + 1) + SEMITONES[letter.toLowerCase()] + (ACCIDENTALS[accidental] ?? 0)
    );
};

// Turns [pitches, duration, tiedToNext] entries into sounded notes, joining tied ones.
const sound = entries => {
    const notes = [];
    let start = 0;
    let tied = false;
    for (const { pitches, duration, tie } of entries) {
        if (tied) {
            for (const pitch of pitches) {
                notes.findLast(n => n.pitch === pitch).duration += duration;
            }
        } else {
            notes.push(...pitches.map(pitch => ({ pitch, start, duration })));
        }
        start += duration;
        tied = tie === true;
    }
    return notes;
};

const soundOfStaging = staging => {
    const entries = [];
    for (const item of staging) {
        if (item === "tie") {
            entries[entries.length - 1].tie = true;
        } else if (item.staged) {
            entries.push({ pitches: item.pitches.map(midiOf), duration: item.duration });
        }
    }
    return sound(entries);
};

const createLogo = staging => ({
    notationNotes: { 0: "" },
    synth: { inTemperament: "equal" },
    notation: {
        notationStaging: { 0: staging.map(item => (item.staged ? [...item.staged] : item)) }
    }
});

const soundOfAbc = staging => {
    const logo = createLogo(staging);
    const key = processABCNotes(logo, "0");
    const [tune] = abcjs.parseOnly(`${getABCHeader()}K:${key}\n${logo.notationNotes["0"]}\n`);
    expect(tune.warnings).toBeUndefined();
    return tune
        .setUpAudio({})
        .tracks.flat()
        .filter(event => event.cmd === "note")
        .map(({ pitch, start, duration }) => ({ pitch, start, duration }));
};

const LILYPOND_TOKEN = new RegExp(
    [
        String.raw`\\meter|\\time \d+/\d+|\\key [a-g](?:is|es)* \\[a-z]+`,
        String.raw`\\tuplet (?<count>\d+)/(?<time>\d+) \{`,
        String.raw`(?<close>\})`,
        String.raw`(?<tie>~)`,
        String.raw`(?:<(?<chord>[^<>]+)>|(?<single>[a-gr](?:is|es)*[',]*!?)) ?` +
            String.raw`(?<value>\\breve|\d+)(?<dots>\.*)`
    ].join("|"),
    "y"
);

const lilypondMidi = name => {
    const [, letter, accidental, octave] = /^([a-g])((?:is|es)*)([',]*)!?$/.exec(name);
    const alteration = (accidental.length / 2) * (accidental.startsWith("i") ? 1 : -1);
    const shift = octave.length * (octave.startsWith(",") ? -1 : 1);
    return 48 + SEMITONES[letter] + alteration + 12 * shift;
};

// Reads the part of Lilypond the exporter writes for these cases, and throws on the rest.
const soundOfLilypond = staging => {
    const logo = createLogo(staging);
    processLilypondNotes("", logo, "0");
    const text = logo.notationNotes["0"];
    const entries = [];
    let scale = 1;
    let position = 0;
    while (text.slice(position).trim() !== "") {
        position += text.slice(position).search(/\S/);
        LILYPOND_TOKEN.lastIndex = position;
        const match = LILYPOND_TOKEN.exec(text);
        if (match === null) throw new Error(`Unexpected Lilypond: ${text.slice(position)}`);
        position = LILYPOND_TOKEN.lastIndex;
        const { count, time, close, tie, chord, single, value, dots } = match.groups;
        if (count) {
            scale = time / count;
        } else if (close) {
            scale = 1;
        } else if (tie) {
            entries[entries.length - 1].tie = true;
        } else if (value) {
            const names = chord ? chord.trim().split(/\s+/) : [single].filter(n => n !== "r");
            const whole = value === "\\breve" ? 2 : 1 / value;
            entries.push({
                pitches: names.map(lilypondMidi),
                duration: whole * (2 - 0.5 ** dots.length) * scale
            });
        }
    }
    return sound(entries);
};

const expectSameSound = (actual, expected) => {
    expect(actual.map(n => n.pitch)).toEqual(expected.map(n => n.pitch));
    actual.forEach((n, i) => {
        expect(n.start).toBeCloseTo(expected[i].start, 4);
        expect(n.duration).toBeCloseTo(expected[i].duration, 4);
    });
};

const OCTAVES = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const repeat = (count, noteValue) => Array.from({ length: count }, () => note("G4", noteValue));

describe("ABC and Lilypond exports sound the same as the staged notes", () => {
    it.each([
        ["every octave", OCTAVES.map(octave => note(`C${octave}`))],
        ["octave boundaries", ["B3", "C4", "B4", "C5"].map(name => note(name))],
        ["accidentals", ["C♯4", "D♭5", "E𝄪3", "B𝄫4", "F♮4"].map(name => note(name))],
        ["a natural after a sharp", ["C♯4", "C4", "C♯4", "C♯4"].map(name => note(name))],
        ["note values", [0.5, 1, 2, 4, 8, 16, 32, 64].map(value => note("C4", value))],
        ["dotted notes", [4 / 3, 8 / 3, 16 / 3, 32 / 7].map(value => note("C4", value))],
        ["chords", [note(["C4", "E♭4", "G4"], 2), note(["A3", "C♯5"], 8)]],
        ["rests", [note("C4"), note([], 4), note("D4", 8)]],
        ["triplets", [...repeat(3, 12), note("F4")]],
        ["quarter note triplets", [...repeat(3, 6), note("F4")]],
        ["quintuplets", [...repeat(5, 20), note("F4")]],
        ["septuplets", [...repeat(7, 28), note("F4")]],
        ["ties", [note("C♯4"), "tie", note("C♯4", 8), note("C4")]],
        [
            "a sharp key signature",
            ["meter", 3, 4, "key", "G", "major"].concat(
                ["F♯4", "F4", "F♯4", "F♯4", "C4"].map(name => note(name))
            )
        ],
        [
            "a flat key signature",
            ["key", "E♭", "major"].concat(["B♭4", "B4", "B♭4", "A♭4"].map(name => note(name)))
        ]
    ])("%s", (_name, staging) => {
        const expected = soundOfStaging(staging);

        expectSameSound(soundOfAbc(staging), expected);
        expectSameSound(soundOfLilypond(staging), expected);
    });
});
