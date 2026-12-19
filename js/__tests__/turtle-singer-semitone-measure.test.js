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
const measure = (marker, temperament, [note1, octave1], [note2, octave2]) => {
    const turtle = { singer: null };
    turtle.singer = new Singer(turtle);
    turtle.singer.keySignature = "C major";
    turtle.singer.justMeasuring.push(marker);
    const activity = {
        turtles: { ithTurtle: () => turtle },
        errorMsg: jest.fn(),
        logo: { synth: { inTemperament: temperament } }
    };
    Singer.processPitch(activity, note1, octave1, 0, 0, null);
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

    test("the scalar measure still reads steps of the temperament", () => {
        expect(measure(true, "equal19", ["C", 4], ["D", 4])).toBe(3);
    });
});
