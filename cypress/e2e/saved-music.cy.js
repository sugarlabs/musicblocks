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

/* global cy, describe, it, expect */

import abcjs from "abcjs";
import { Midi } from "@tonejs/midi";

// Plays a project, saves it in each music format, and checks that each file has
// the notes that were sent to the synth. Every reader below returns a list of sounds:
// { start, duration, pitch }, with times in whole notes and pitch as a MIDI note
// number, or the drum's name. Only the music is compared, not the text of the file.

const FIXTURE = "export-music-minimal.tb";
// The fixture has no tempo block, so it plays at the default 90 quarter notes a minute.
const SECONDS_PER_WHOLE_NOTE = 240 / 90;
// The fixture's drum, as MIDI and LilyPond write it.
const MIDI_DRUMS = { 38: "snare drum" };
const LILYPOND_DRUMS = { sn: "snare drum" };
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const midiNumber = (letter, alteration, octave) =>
    12 * (Number(octave) + 1) + SEMITONES[letter.toUpperCase()] + alteration;

const playedPitch = name => {
    const [, letter, accidental, octave] = /^([A-G])([#♯b♭]?)(-?\d+)$/u.exec(name);
    return midiNumber(letter, { "#": 1, "♯": 1, "b": -1, "♭": -1 }[accidental] ?? 0, octave);
};

const readMidi = binary =>
    new Midi(Uint8Array.from(binary, char => char.charCodeAt(0))).tracks.flatMap(
        ({ channel, notes }) =>
            notes.map(({ midi, time, duration }) => ({
                start: time / SECONDS_PER_WHOLE_NOTE,
                duration: duration / SECONDS_PER_WHOLE_NOTE,
                pitch: channel === 9 ? (MIDI_DRUMS[midi] ?? `drum ${midi}`) : midi
            }))
    );

const readAbc = text =>
    abcjs
        .parseOnly(text)[0]
        .setUpAudio({})
        .tracks.flat()
        .filter(event => event.cmd === "note")
        .map(({ start, duration, pitch }) => ({ start, duration, pitch }));

const readMusicXml = text => {
    const score = new DOMParser().parseFromString(text, "application/xml");
    return [...score.querySelectorAll("part")].flatMap(part => {
        const unknown = part.querySelector("backup, forward, grace, tie");
        if (unknown) throw new Error(`Unexpected MusicXML: <${unknown.tagName}>`);
        const wholeNote = 4 * Number(part.querySelector("divisions").textContent);
        const sounds = [];
        let start = 0;
        let end = 0;
        for (const note of part.querySelectorAll("note")) {
            const read = tag => note.querySelector(tag)?.textContent;
            const duration = Number(read("duration")) / wholeNote;
            // A <chord/> note starts with the note before it.
            if (!note.querySelector("chord")) start = end;
            end = start + duration;
            if (note.querySelector("unpitched")) {
                const id = note.querySelector("instrument").getAttribute("id");
                const pitch = score.querySelector(`#${id} > instrument-name`).textContent;
                sounds.push({ start, duration, pitch });
            } else if (note.querySelector("pitch")) {
                const pitch = midiNumber(read("step"), Number(read("alter") ?? 0), read("octave"));
                sounds.push({ start, duration, pitch });
            }
        }
        return sounds;
    });
};

const lilypondPitch = name => {
    // A ! or ? only changes how the accidental is printed.
    const [, letter, accidental, octave] = /^([a-g])((?:is|es)*)([',]*)[!?]?$/.exec(name);
    const alteration = (accidental.length / 2) * (accidental.startsWith("i") ? 1 : -1);
    return midiNumber(letter, alteration, 3 + octave.length * (octave.startsWith(",") ? -1 : 1));
};

// Comments and commands that do not change the notes.
const LILYPOND_LAYOUT =
    /%.*$|\\drummode \{|\\(?:bar|clef) "[^"]*"|\\time \d+\/\d+|\\key \w+ \\\w+|\\(?:meter|break)\b|\|/gm;

// Reads the notes the exporter writes for the fixture, and throws on anything else.
const readLilypond = text =>
    // The music of each staff is in a block that starts with \meter.
    [...text.matchAll(/^\w+ = \{\n((?:\\drummode \{\n)?\\meter\b[^}]*)\}/gm)].flatMap(
        ([, music]) => {
            const drums = music.startsWith("\\drummode");
            const sounds = [];
            let start = 0;
            for (const token of music.replace(LILYPOND_LAYOUT, " ").match(/<[^>]*>\S*|\S+/g)) {
                const match = /^(?:<(.+)>|([a-z]+[',]*[!?]?))(\d+)(\.*)$/.exec(token);
                if (match === null) throw new Error(`Unexpected LilyPond: ${token}`);
                const [, chord, single, value, dots] = match;
                const duration = (2 - 0.5 ** dots.length) / Number(value);
                if (single !== "r") {
                    for (const name of (chord ?? single).split(" ")) {
                        const pitch = drums ? (LILYPOND_DRUMS[name] ?? name) : lilypondPitch(name);
                        sounds.push({ start, duration, pitch });
                    }
                }
                start += duration;
            }
            return sounds;
        }
    );

// One line per sound, in the order they start, so a failure shows the notes that differ.
const describeSounds = sounds =>
    sounds
        .map(({ start, duration, pitch }) => ({
            at: start.toFixed(3),
            text: `${start.toFixed(3)}: ${pitch} for ${duration.toFixed(3)}`
        }))
        .sort((a, b) => a.at - b.at || a.text.localeCompare(b.text))
        .map(({ text }) => text);

describe("Saved music matches what plays", () => {
    const played = [];

    // The other tests save what this one opened and played. It is a test and not a
    // before() hook because Cypress does not retry hooks.
    it("plays the notes of the project", () => {
        played.length = 0;
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.reload();
        cy.waitForAppReady();

        cy.get("#load").click();
        cy.get("#myOpenFile").selectFile(`cypress/fixtures/${FIXTURE}`, { force: true });
        cy.get("#load-container").should("be.visible");
        cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
        cy.get("#errorText").should("not.be.visible");

        // Every note and drum goes to the speakers through synth.trigger().
        cy.window().then(win => {
            const { logo, turtles } = win.ActivityContext.getActivity();
            const trigger = logo.synth.trigger;
            logo.synth.trigger = (turtle, notes, seconds, instrument, ...rest) => {
                const start = turtles.ithTurtle(turtle).singer.previousTurtleTime;
                for (const note of [].concat(notes)) {
                    played.push({
                        start: start / SECONDS_PER_WHOLE_NOTE,
                        duration: seconds / SECONDS_PER_WHOLE_NOTE,
                        pitch: instrument.includes("drum") ? instrument : playedPitch(note)
                    });
                }
                return trigger(turtle, notes, seconds, instrument, ...rest);
            };
        });

        cy.get("#play").click();
        cy.window({ timeout: 30000 }).should(win => {
            expect(played, "sounds played").to.not.be.empty;
            expect(win.ActivityContext.getActivity().turtles.running()).to.be.false;
        });

        // The music formats are only in the advanced mode Save menu.
        cy.get("#toggleAuxBtn").click();
        cy.get("#advancedMode").click();

        cy.then(() => {
            expect(describeSounds(played)).to.deep.equal([
                "0.000: 60 for 0.250",
                "0.250: 66 for 0.125",
                // A rest from 0.375 to 0.500.
                "0.500: 67 for 0.500",
                "1.000: snare drum for 0.250",
                "1.250: 64 for 0.250",
                "1.250: 67 for 0.250",
                "1.500: 69 for 0.375",
                "1.875: 74 for 0.125"
            ]);
        });
    });

    const openSaveMenu = () => {
        cy.get("#saveButtonAdvanced").should("be.visible").click();
        cy.get("#saveddropdown").should("be.visible");
    };

    // Saves under a new name, so that a file from an earlier try is never read.
    const saveFile = (extension, nameInput, saveButton) => {
        const filename = `saved-music-${Date.now()}.${extension}`;
        cy.get(nameInput, { timeout: 30000 }).should("be.visible").clear();
        cy.get(nameInput).type(filename);
        cy.get(saveButton).click();
        return filename;
    };

    // Reads the file again until all of it is written.
    const expectSavedSounds = (filename, read, expected, encoding = "utf8") => {
        cy.readFile(`cypress/downloads/${filename}`, encoding, { timeout: 15000 }).should(content =>
            expect(describeSounds(read(content))).to.deep.equal(describeSounds(expected))
        );
    };

    [
        { format: "MIDI", menuItem: "#save-midi", extension: "midi", read: readMidi },
        // ABC has no drums, so a drum is written as a rest.
        { format: "ABC", menuItem: "#save-abc", extension: "abc", read: readAbc, noDrums: true },
        { format: "MusicXML", menuItem: "#save-mxml", extension: "xml", read: readMusicXml }
    ].forEach(({ format, menuItem, extension, read, noDrums = false }) => {
        it(`saves them as ${format}`, () => {
            openSaveMenu();
            cy.get(menuItem).click();
            const filename = saveFile(
                extension,
                ".mb-system-dialog input[type='text']",
                ".mb-system-dialog button.confirm-button"
            );
            const expected = played.filter(({ pitch }) => !noDrums || typeof pitch === "number");
            expectSavedSounds(filename, read, expected, extension === "midi" ? "binary" : "utf8");
        });
    });

    it("saves them as LilyPond", () => {
        openSaveMenu();
        cy.get("#save-ly").click();
        const filename = saveFile("ly", "#fileName", "#submitLilypond");
        expectSavedSounds(filename, readLilypond, played);
    });
});
