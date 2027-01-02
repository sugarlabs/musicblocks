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
 * A Sharp or Flat clamp outside 12 EDO, through the real note-name pipeline: Singer.processPitch
 * with the real musicutils. setAccidental counts the clamp in steps of the temperament
 * (accidentalSteps), so the clamped note has to land where the written ♯ or ♭ does.
 */

const musicUtils = require("../utils/musicutils");
Object.assign(global, musicUtils);
global.last = array => (array && array.length > 0 ? array[array.length - 1] : null);
global.deepClone = value => JSON.parse(JSON.stringify(value));
global.clampNumber = require("../utils/utils-logic").clampNumber;
global.DEFAULTVOLUME = 100;
global.DEFAULTVOICE = "electronic synth";
global.TARGETBPM = 120;
global.TONEBPM = 60;

const Singer = require("../turtle-singer");

const play = (temperament, note, octave, accidentalSteps, invertList = []) => {
    const turtle = { singer: null };
    turtle.singer = new Singer(turtle);
    Object.assign(turtle.singer, {
        inNoteBlock: [0],
        notePitches: { 0: [] },
        noteOctaves: { 0: [] },
        noteCents: { 0: [] },
        noteHertz: { 0: [] },
        noteBeatValues: { 0: [] },
        beatFactor: 1,
        register: 0,
        invertList,
        intervals: [],
        semitoneIntervals: [],
        chordIntervals: [],
        ratioIntervals: [],
        keySignature: "C major",
        movable: false,
        pitchNumberOffset: 0,
        accidentalSteps
    });
    const activity = {
        turtles: { ithTurtle: () => turtle },
        blocks: { blockList: {} },
        errorMsg: jest.fn()
    };
    activity.logo = {
        activity,
        synth: { inTemperament: temperament, getFrequency: () => null },
        clearNoteParams: jest.fn()
    };
    Singer.processPitch(activity, note, octave, 0, 0, 0);
    return [turtle.singer.notePitches[0][0], turtle.singer.noteOctaves[0][0]];
};

const stepOf = (temperament, [note, octave]) => pitchToNumber(note, octave, "C major", temperament);

describe("Sharp and Flat clamps outside 12 EDO", () => {
    test("19 EDO: C4 in a Sharp clamp is C♯4, not D♭4", () => {
        expect(play("equal19", "C", 4, 1)).toEqual(["C♯", 4]);
    });

    test("19 EDO: E4 in a Sharp clamp is E♯4, not F4", () => {
        expect(play("equal19", "E", 4, 1)).toEqual(["E♯", 4]);
    });

    test("19 EDO: E4 in a Flat clamp is E♭4, not D♯4", () => {
        expect(play("equal19", "E", 4, -1)).toEqual(["E♭", 4]);
    });

    test("31 EDO: C4 in a Sharp clamp is C♯4, not D𝄫4", () => {
        expect(play("equal31", "C", 4, 1)).toEqual(["C♯", 4]);
    });

    test.each(["equal17", "equal19", "equal31"])(
        "%s: a clamp moves every natural one step, like the written accidental",
        temperament => {
            for (const n of ["C", "D", "E", "F", "G", "A", "B"]) {
                const natural = stepOf(temperament, [n, 4]);
                expect(stepOf(temperament, play(temperament, n, 4, 1))).toBe(natural + 1);
                expect(stepOf(temperament, play(temperament, n, 4, -1))).toBe(natural - 1);
                expect(stepOf(temperament, play(temperament, n, 4, 2))).toBe(natural + 2);
            }
        }
    );

    test("19 EDO: the clamp applies before an inversion, as a written sharp does", () => {
        const axis = [["E", 4, "even"]];
        expect(play("equal19", "C", 4, 1, axis)).toEqual(play("equal19", "C♯", 4, 0, axis));
    });

    test("12 EDO is untouched: accidentalSteps stays 0 there", () => {
        expect(play("equal", "C", 4, 0)).toEqual(["C", 4]);
    });
});
