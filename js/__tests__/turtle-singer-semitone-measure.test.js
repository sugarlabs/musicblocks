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
 * The semi-tone interval measure counts semi-tones in every temperament, as Semi-tone interval
 * and Transpose do. Outside twelve steps a pitch number counts steps of the temperament, so
 * measuring C4 to D4 gave 3 in 19 EDO and 4 in 1/4-comma meantone.
 */

const musicUtils = require("../utils/musicutils");
Object.assign(global, musicUtils);
global.last = array => (array && array.length > 0 ? array[array.length - 1] : null);
global.DEFAULTVOLUME = 100;
global.DEFAULTVOICE = "electronic synth";

const Singer = require("../turtle-singer");

// What the measure blocks do: mark the pass, play two pitches, subtract.
const measure = (marker, temperament, [note1, octave1], [note2, octave2], synth = {}, next) => {
    const turtle = { singer: null };
    turtle.singer = new Singer(turtle);
    turtle.singer.keySignature = "C major";
    turtle.singer.justMeasuring.push(marker);
    const activity = {
        turtles: { ithTurtle: () => turtle },
        errorMsg: jest.fn(),
        logo: { synth: { inTemperament: temperament, ...synth } }
    };
    Singer.processPitch(activity, note1, octave1, 0, 0, null);
    activity.logo.synth.inTemperament = next ?? temperament;
    Singer.processPitch(activity, note2, octave2, 0, 0, null);
    return Math.round(last(turtle.singer.lastPitch) - last(turtle.singer.firstPitch));
};

describe("semi-tone interval measure", () => {
    const pairs = [
        [["C", 4], ["D", 4], 2],
        [["C", 4], ["E♭", 4], 3],
        [["C", 4], ["E", 4], 4],
        [["E", 4], ["F", 4], 1],
        [["C", 4], ["G", 4], 7],
        [["C", 4], ["C", 5], 12],
        [["G", 4], ["C", 4], -7]
    ];

    test.each([
        "equal",
        "just intonation",
        "pythagorean",
        "equal19",
        "equal31",
        "1/4 comma meantone",
        "1/3 comma meantone"
    ])("counts semi-tones in %s", temperament => {
        for (const [from, to, semitones] of pairs) {
            expect(measure("semitones", temperament, from, to)).toBe(semitones);
        }
    });

    test("reads a custom temperament's pitches from the ratios the synth plays", () => {
        const ratios = { C: 1, D: 9 / 8, E: 5 / 4, F: 4 / 3, G: 3 / 2, A: 5 / 3, B: 15 / 8 };
        const custom = { pitchNumber: 7, isEDO: false, octaveRatio: 2 };
        Object.keys(ratios).forEach((name, i) => (custom[i] = [ratios[name], name, 4]));
        musicUtils.addTemperamentToDictionary("uneven seven", custom);
        const synth = {
            getCustomFrequency: note => 264 * ratios[note[0]] * 2 ** (Number(note.slice(1)) - 4)
        };
        const semitones = (from, to) => measure("semitones", "uneven seven", from, to, synth);
        expect(semitones(["C", 4], ["E", 4])).toBe(4);
        expect(semitones(["C", 4], ["B", 4])).toBe(11);
        expect(semitones(["C", 4], ["C", 5])).toBe(12);
    });

    test.each([
        ["a name it can't find, which it returns unchanged", note => note],
        ["zero", () => 0],
        ["a negative frequency", () => -264]
    ])("falls back to the temperament's steps when the synth gives %s", (_case, lookup) => {
        musicUtils.addTemperamentToDictionary("broken seven", { pitchNumber: 7, isEDO: false });
        const synth = { getCustomFrequency: lookup };
        expect(measure("semitones", "broken seven", ["C", 4], ["C", 5], synth)).toBe(12);
    });

    test("Semi-tone interval by the measured amount plays the second note", () => {
        for (const temperament of ["equal19", "equal31", "1/3 comma meantone"]) {
            const semitones = measure("semitones", temperament, ["C", 4], ["E", 4]);
            const [note, octave] = getNote(
                "C",
                4,
                semitones,
                "C major",
                false,
                null,
                () => {},
                temperament
            );
            expect(note + octave).toBe("E4");
        }
    });

    test("a temperament change between the two pitches does not move the origin", () => {
        const across = to => measure("semitones", "equal", ["C", 4], to, {}, "equal19");
        expect(across(["C", 4])).toBe(0);
        expect(across(["G", 4])).toBe(7);
    });

    test("the scalar measure still reads steps of the temperament", () => {
        expect(measure(true, "equal19", ["C", 4], ["D", 4])).toBe(3);
    });
});
