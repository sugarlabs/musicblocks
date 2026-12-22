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
 * Scalar step (Singer.addScalarTransposition) in 1/4-comma meantone walks the scale buildScale
 * spells for its 21 pitches, through the real musicutils. With the 12-EDO step pattern
 * stretched over the 21-name table, C major stepped C D E♭ E♯ G♭ A B.
 */

const musicUtils = require("../utils/musicutils");
Object.assign(global, musicUtils);
global.last = array => (array && array.length > 0 ? array[array.length - 1] : null);
global.DEFAULTVOLUME = 100;
global.DEFAULTVOICE = "electronic synth";

const Singer = require("../turtle-singer");

const stepThrough = (keySignature, temperament, direction) => {
    const turtle = { singer: null };
    turtle.singer = new Singer(turtle);
    turtle.singer.keySignature = keySignature;
    turtle.singer.movable = false;
    const activity = { turtles: { ithTurtle: () => turtle }, errorMsg: jest.fn() };
    const logo = { activity, synth: { inTemperament: temperament } };
    const tonic = keySignature.split(" ")[0];
    const notes = [];
    for (let step = 0; step <= 7; step++) {
        const [note, octave] = Singer.addScalarTransposition(logo, 0, tonic, 4, direction * step);
        notes.push(note + octave);
    }
    return notes;
};

describe("scalar steps in 1/4-comma meantone", () => {
    test.each([
        ["C major", "C4 D4 E4 F4 G4 A4 B4 C5", "C4 B3 A3 G3 F3 E3 D3 C3"],
        ["G major", "G4 A4 B4 C5 D5 E5 F♯5 G5", "G4 F♯4 E4 D4 C4 B3 A3 G3"],
        ["F major", "F4 G4 A4 B♭4 C5 D5 E5 F5", "F4 E4 D4 C4 B♭3 A3 G3 F3"],
        ["D major", "D4 E4 F♯4 G4 A4 B4 C♯5 D5", "D4 C♯4 B3 A3 G3 F♯3 E3 D3"],
        ["A minor", "A4 B4 C5 D5 E5 F5 G5 A5", "A4 G4 F4 E4 D4 C4 B3 A3"]
    ])("%s steps through its scale up and down", (keySignature, up, down) => {
        expect(stepThrough(keySignature, "1/4 comma meantone", 1).join(" ")).toBe(up);
        expect(stepThrough(keySignature, "1/4 comma meantone", -1).join(" ")).toBe(down);
    });

    test("1/3-comma meantone and 12 EDO step the same scale", () => {
        for (const temperament of ["equal", "1/3 comma meantone"]) {
            expect(stepThrough("G major", temperament, 1).join(" ")).toBe(
                "G4 A4 B4 C5 D5 E5 F♯5 G5"
            );
        }
    });
});

describe("scalar interval measure in meantone", () => {
    const measure = (keySignature, temperament, from, to, origin = ["C", 4]) => {
        const turtle = { singer: null };
        turtle.singer = new Singer(turtle);
        turtle.singer.keySignature = keySignature;
        turtle.singer.movable = false;
        const activity = { turtles: { ithTurtle: () => turtle }, errorMsg: jest.fn() };
        const logo = { activity, synth: { inTemperament: temperament } };
        activity.logo = logo;
        turtle.activity = activity;
        turtle.singer.setPitchNumberOffsetPitch(origin[0], origin[1], keySignature);
        const offset = turtle.singer.pitchNumberOffset;
        const number = ([note, octave]) =>
            pitchToNumber(note, octave, keySignature, temperament) - offset;
        return Singer.scalarDistance(logo, 0, number(from), number(to));
    };

    test.each(["1/4 comma meantone", "1/3 comma meantone", "equal"])(
        "%s counts C major's degrees from C4",
        temperament => {
            const degrees = [
                ["D", 4],
                ["E", 4],
                ["F", 4],
                ["G", 4],
                ["A", 4],
                ["B", 4],
                ["C", 5]
            ];
            degrees.forEach((pitch, i) => {
                expect(measure("C major", temperament, ["C", 4], pitch)).toBe(i + 1);
            });
            expect(measure("C major", temperament, ["E", 4], ["C", 4])).toBe(-2);
            expect(measure("C major", temperament, ["G", 4], ["D", 5])).toBe(4);
            expect(measure("C major", temperament, ["C", 4], ["B", 3])).toBe(-1);
        }
    );

    test.each(["just intonation", "1/4 comma meantone", "1/3 comma meantone"])(
        "%s measures the same steps whatever the pitch number offset is",
        temperament => {
            for (const origin of [
                ["C", 5],
                ["G", 3]
            ]) {
                expect(measure("C major", temperament, ["C", 4], ["D", 4], origin)).toBe(1);
                expect(measure("C major", temperament, ["C", 4], ["G", 4], origin)).toBe(4);
                expect(measure("C major", temperament, ["E", 4], ["C", 4], origin)).toBe(-2);
            }
        }
    );

    test("measures a custom temperament that starts on A4", () => {
        const names = ["A", "B♭", "B", "C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭"];
        const { ratios } = getTemperament("just intonation");
        const custom = { pitchNumber: 12, isEDO: false };
        names.forEach((name, i) => (custom[i] = [ratios[i], name, i < 3 ? 4 : 5]));
        addTemperamentToDictionary("custom on A4", custom);
        try {
            for (const origin of [
                ["C", 4],
                ["A", 4]
            ]) {
                expect(measure("C major", "custom on A4", ["A", 4], ["D", 5], origin)).toBe(3);
                expect(measure("C major", "custom on A4", ["C", 4], ["A", 3], origin)).toBe(-2);
            }
        } finally {
            deleteTemperamentFromList("custom on A4");
        }
    });

    test("stops at a step that doesn't move instead of counting to the limit", () => {
        const stuck = jest
            .spyOn(Singer, "addScalarTransposition")
            .mockImplementation((_logo, _turtle, note, octave) => [note, octave]);
        try {
            expect(measure("C major", "just intonation", ["C", 4], ["D", 4])).toBe(0);
        } finally {
            stuck.mockRestore();
        }
    });

    test("measures back the steps Scalar Step moves in 1/4-comma meantone", () => {
        for (const keySignature of ["G major", "F major", "A minor"]) {
            const up = stepThrough(keySignature, "1/4 comma meantone", 1);
            const tonic = up[0].replace(/\d+$/, "");
            up.forEach((name, step) => {
                const [, note, octave] = name.match(/^(.*?)(\d+)$/);
                expect(
                    measure(keySignature, "1/4 comma meantone", [tonic, 4], [note, Number(octave)])
                ).toBe(step);
            });
        }
    });
});
