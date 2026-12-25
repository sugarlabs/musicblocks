/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2014-2026 Walter Bender
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { TextEncoder } = require("util");

const isUnsafeObjectKey = key => ["__proto__", "constructor", "prototype"].includes(key);
const slicePath = () => ({ DonutSlice: "donut", DonutSliceCustomization: () => ({}) });

global.TextEncoder = TextEncoder;
global._ = jest.fn(str => str);
global.isUnsafeObjectKey = isUnsafeObjectKey;
global.INVALIDPITCH = ["INVALIDPITCH"];
global.DRUMNAMES = [];
global.NOISENAMES = [];
global.VOICENAMES = [];
global.CUSTOMSAMPLES = [];
global.slicePath = slicePath;
global.window = { btoa: str => Buffer.from(str, "binary").toString("base64") };

// These tests cover the module boundary (exports, globals, reachability through musicutils.js);
// musicutils.test.js already covers the music-theory behavior of these functions.

const pitchinfo = require("../musicutils-pitchinfo");
const musicutils = require("../musicutils");

const readSource = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");

const singerTur = () => ({
    singer: { keySignature: "C major", movable: false, pitchNumberOffset: 0 }
});

describe("musicutils-pitchinfo", () => {
    it("still resolves step sizes", () => {
        expect(pitchinfo.getStepSizeUp("C major", "C", 0, "equal")).toBe(2);
        expect(pitchinfo.getStepSizeDown("C major", "D", 0, "equal")).toBe(-2);
    });

    it("still resolves pitch info from a bare note or pitch number (1-arg form)", () => {
        expect(pitchinfo.getPitchInfo(60)).toEqual({ name: "C", octave: 4, pitchNumber: 60 });
        expect(pitchinfo.getPitchInfo("C4")).toEqual({ name: "C", octave: 4, pitchNumber: 60 });
    });

    it.each([-13, -1, 1.5, NaN, Infinity, -Infinity])(
        "returns INVALIDPITCH info instead of throwing for invalid 1-arg pitch number %p",
        invalidPitch => {
            expect(pitchinfo.getPitchInfo(invalidPitch)).toEqual({
                name: null,
                octave: null,
                pitchNumber: global.INVALIDPITCH
            });
        }
    );

    it("still resolves pitch info for a turtle/type/note (4-arg legacy form)", () => {
        expect(pitchinfo.getPitchInfo({}, "alphabet", "C4", singerTur())).toBe("C");
        // Pitch number counts from the offset, which is C4 (39) by default.
        const tur = { singer: { ...singerTur().singer, pitchNumberOffset: 39 } };
        expect(pitchinfo.getPitchInfo({}, "pitch number", "C4", tur)).toBe(0);
    });

    describe("notes that cross the B/C boundary (#9765)", () => {
        // Equal-tempered frequencies (A4 = 440 Hz) for the notes the remaps resolve to.
        const FREQUENCIES = {
            "C♯5": 554.3652619537442,
            "B♭3": 233.0818807590449,
            "B4": 493.8833012561241
        };
        const synth = {
            _getFrequency: jest.fn(note => FREQUENCIES[note]),
            changeInTemperament: false
        };
        const activity = { logo: { synth } };
        const info = (type, note) => pitchinfo.getPitchInfo(activity, type, note, singerTur());

        it("gives the pitch number of the note they sound as", () => {
            expect(info("pitch number", "B♯4")).toBe(info("pitch number", "C5"));
            expect(info("pitch number", "C♭4")).toBe(info("pitch number", "B3"));
            expect(info("pitch number", "B𝄪4")).toBe(info("pitch number", "C♯5"));
            expect(info("pitch number", "C𝄫4")).toBe(info("pitch number", "B♭3"));
        });

        it("asks the synth for the note in the right octave", () => {
            info("pitch in hertz", "B𝄪4");
            expect(synth._getFrequency).toHaveBeenLastCalledWith("C♯5", false);
            info("pitch in hertz", "C𝄫4");
            expect(synth._getFrequency).toHaveBeenLastCalledWith("B♭3", false);
            info("pitch in hertz", "A𝄪4");
            expect(synth._getFrequency).toHaveBeenLastCalledWith("B4", false);
        });

        it("returns the frequency of the note they sound as", () => {
            expect(info("pitch in hertz", "B𝄪4")).toBeCloseTo(554.37, 2);
            expect(info("pitch in hertz", "C𝄫4")).toBeCloseTo(233.08, 2);
            expect(info("pitch in hertz", "A𝄪4")).toBeCloseTo(493.88, 2);
        });

        it("shades remapped double accidentals by their new octave", () => {
            expect(info("pitch to shade", "B𝄪4")).toBe(5 * 12.5);
            expect(info("pitch to shade", "C𝄫4")).toBe(3 * 12.5);
        });

        it("shades B♯ and C♭ like the note they sound as", () => {
            expect(info("pitch to shade", "B♯4")).toBe(info("pitch to shade", "C5"));
            expect(info("pitch to shade", "C♭4")).toBe(info("pitch to shade", "B3"));
        });

        it("puts B/C boundary spellings on the staff where they sound", () => {
            expect(info("staff y", "B♯4")).toBe(info("staff y", "C5"));
            expect(info("staff y", "B𝄪4")).toBe(info("staff y", "C5"));
            expect(info("staff y", "C♭4")).toBe(info("staff y", "B3"));
            expect(info("staff y", "C𝄫4")).toBe(info("staff y", "B3"));
            expect(info("staff y", "C5")).toBe(87.5);
            expect(info("staff y", "B3")).toBe(-12.5);
        });

        it("keeps the staff position for spellings that stay in the octave", () => {
            expect(info("staff y", "E♯4")).toBe(info("staff y", "E4"));
            expect(info("staff y", "F♭4")).toBe(info("staff y", "F4"));
        });

        it("keeps the octave shade for spellings that stay in the octave", () => {
            expect(info("pitch to shade", "E♯4")).toBe(4 * 12.5);
            expect(info("pitch to shade", "F♭4")).toBe(4 * 12.5);
            expect(info("pitch to shade", "B4")).toBe(4 * 12.5);
            expect(info("pitch to shade", "C4")).toBe(4 * 12.5);
        });
    });

    it("resolves scale degree without 'undefined' suffix when accidental is omitted", () => {
        const turFb = { singer: { keySignature: "F♭ major", movable: false } };
        expect(pitchinfo.getPitchInfo({}, "scale degree", "B♯4", turFb)).toBe("4");
    });

    describe("notes the scale spells with another letter", () => {
        const info = (type, note, keySignature, movable = false) =>
            pitchinfo.getPitchInfo({}, type, note, { singer: { keySignature, movable } });

        it.each([
            ["F4", "C♯ major pentatonic", 2, "mi", "3♮"],
            ["E♯4", "C♯ major pentatonic", 2, "mi", "3♮"],
            ["E4", "D♭ minor pentatonic", 1, "re", "3♮"],
            ["B4", "D♭ minor pentatonic", 4, "sol", "7♮"],
            ["C4", "C♯ major", 6, "ti", "7♮"]
        ])("%s in %s is nth degree %i", (note, key, nth, syllable, degree) => {
            expect(info("nth degree", note, key)).toBe(nth);
            expect(info("solfege syllable", note, key, true)).toBe(syllable);
            expect(info("scale degree", note, key)).toBe(degree);
            expect(info("scalar class", note, key)).toBe(degree[0]);
        });

        it("keeps the name and staff position the note was given", () => {
            expect(info("alphabet", "F4", "C♯ major pentatonic")).toBe("F");
            expect(info("staff y", "F4", "C♯ major pentatonic")).toBe(
                info("staff y", "F4", "C major")
            );
        });

        it("still says a note outside the scale has no nth degree", () => {
            expect(info("nth degree", "E4", "C♯ major pentatonic")).toBe(-1);
        });

        it("finds the tonic of C♭ chromatic as B and keeps degrees in modes over seven notes", () => {
            expect(info("nth degree", "B4", "C♭ chromatic")).toBe(0);
            expect(info("scale degree", "F♭4", "C♯ chromatic")).toBe("3♭");
        });
    });

    it("is still reachable through musicutils.js for callers that require it", () => {
        for (const name of ["getStepSizeUp", "getStepSizeDown", "getPitchInfo"]) {
            expect(musicutils[name]).toBe(pitchinfo[name]);
        }
    });

    it("exports every function the file declares", () => {
        const source = readSource("musicutils-pitchinfo.js");
        const declared = [
            ...source.matchAll(/^var (\w+) =/gm),
            ...source.matchAll(/^function (\w+)\(/gm)
        ]
            .map(match => match[1])
            .filter(name => name !== "MusicUtilsPitchInfo");
        expect(Object.keys(pitchinfo).sort()).toEqual(declared.sort());
    });

    it("does not define anything that musicutils.js also defines", () => {
        const remaining = readSource("musicutils.js");
        for (const name of Object.keys(pitchinfo)) {
            expect(remaining).not.toMatch(new RegExp(`^(const|let|var|function) ${name}\\b`, "m"));
        }
    });

    it("leaves musicutils.js as just the guard, comments and the exports aggregator", () => {
        const remaining = readSource("musicutils.js");
        expect(remaining).not.toMatch(/^(const|let|var|function) \w/m);
    });

    describe("loaded as classic scripts, the way the browser does", () => {
        const order = [
            "musicutils-constants.js",
            "musicutils-i18n.js",
            "musicutils-temperament.js",
            "musicutils-pitch.js",
            "musicutils-lookups.js",
            "musicutils-rhythm.js",
            "musicutils-solfege.js",
            "musicutils-modewheel.js",
            "musicutils-modecore.js",
            "musicutils-pitchscale.js",
            "musicutils-buildscale.js",
            "musicutils-pitchinfo.js",
            "musicutils.js"
        ];
        const load = files => {
            const sandbox = {
                TextEncoder,
                _: value => value,
                isUnsafeObjectKey,
                slicePath,
                INVALIDPITCH: ["INVALIDPITCH"],
                DRUMNAMES: [],
                NOISENAMES: [],
                VOICENAMES: [],
                CUSTOMSAMPLES: [],
                localStorage: { getItem: () => null },
                window: { btoa: value => Buffer.from(value, "binary").toString("base64") }
            };
            vm.createContext(sandbox);
            files.forEach(file => vm.runInContext(readSource(file), sandbox, { filename: file }));
            return sandbox;
        };

        it("loads after the buildscale module and before musicutils.js without errors", () => {
            expect(() => load(order)).not.toThrow();
        });

        it("leaves every declared name visible as a bare global", () => {
            const sandbox = load(order);
            for (const name of Object.keys(pitchinfo)) {
                if (name === "MusicUtilsPitchInfo") continue;
                expect(vm.runInContext(`typeof ${name}`, sandbox)).not.toBe("undefined");
            }
        });

        it("exposes computeTargetPitchFrequency as a window property for direct mocking", () => {
            const sandbox = load(order);
            expect(vm.runInContext("typeof window.computeTargetPitchFrequency", sandbox)).toBe(
                "function"
            );
        });

        it("publishes the module object for the RequireJS shim", () => {
            const sandbox = load(order);
            expect(
                sandbox.window.MusicUtilsPitchInfo.getStepSizeUp("C major", "C", 0, "equal")
            ).toBe(2);
        });
    });

    describe("the Pitch Converter's pitch number and pitch class match Pitch Number", () => {
        const converter = (temperament, type, note, startingPitch = "C4", key = "C major") =>
            pitchinfo.getPitchInfo(
                { logo: { synth: { inTemperament: temperament, startingPitch } } },
                type,
                note,
                { singer: { ...singerTur().singer, keySignature: key, pitchNumberOffset: 39 } }
            );

        it("gives C4 the pitch number 0 and A4 the pitch number 9 in 12 EDO", () => {
            expect(converter("equal", "pitch number", "C4")).toBe(0);
            expect(converter("equal", "pitch number", "A4")).toBe(9);
            expect(converter("equal", "pitch number", "A3")).toBe(-3);
        });

        it.each(["equal", "equal19", "equal31", "just intonation", "Pythagorean"])(
            "reads back the number Pitch Number played in %s",
            temperament => {
                for (let n = -12; n <= 40; n++) {
                    const [name, octave] = musicutils.numberToPitch(n + 39, temperament, "C4", 39);
                    expect([n, converter(temperament, "pitch number", name + octave)]).toEqual([
                        n,
                        n
                    ]);
                }
            }
        );

        it.each([
            ["just intonation", "D4", "F major"], // A♯ is shown as B♭ in this key
            ["just intonation", "C♯3", "C major"],
            ["Pythagorean", "C♯3", "C major"],
            ["1/4 comma meantone", "B♭3", "F major"]
        ])("reads back the number played in %s from %s in %s", (temperament, start, key) => {
            for (let n = -12; n <= 24; n++) {
                const [name, octave] = musicutils.numberToPitch(n + 39, temperament, start, 39);
                const number = converter(temperament, "pitch number", name + octave, start, key);
                expect([n, number]).toEqual([n, n]);
            }
        });

        it("names a doubled step in fixed solfege in 31 EDO", () => {
            expect(converter("equal31", "solfege syllable", "C𝄪4")).toBe("do♯♯");
            expect(converter("equal31", "solfege class", "C𝄪4")).toBe("do");
            expect(converter("equal31", "solfege syllable", "D𝄫4")).toBe("re♭♭");
            expect(converter("equal31", "solfege class", "D𝄫4")).toBe("re");
        });

        it("counts the pitch class in steps of the temperament", () => {
            // 19 EDO: C D E F G A B sit at steps 0 3 6 8 11 14 17.
            const classes = ["C4", "D4", "E4", "F4", "G4", "A4", "B4"].map(note =>
                converter("equal19", "pitch class", note)
            );
            expect(classes).toEqual([0, 3, 6, 8, 11, 14, 17]);
            expect(converter("equal", "pitch class", "E4")).toBe(4);
            expect(converter("equal", "pitch class", "A0")).toBe(9);
        });

        it("keeps a double sharp its own step in 31 EDO", () => {
            expect(converter("equal31", "pitch class", "C♯♯4")).toBe(2);
            expect(converter("equal31", "pitch class", "D♭♭4")).toBe(3);
            expect(
                converter("equal31", "pitch number", "C𝄪4") -
                    converter("equal31", "pitch number", "C4")
            ).toBe(2);
        });

        it.each([
            ["equal19", "C𝄪4", 2],
            ["equal19", "D𝄫4", 1],
            ["equal19", "B𝄪4", 0],
            ["equal19", "C𝄫4", 17],
            ["1/4 comma meantone", "C𝄪4", 2]
        ])(
            "takes a double accidental as two steps where it has no name: %s %s",
            (t, note, step) => {
                expect(converter(t, "pitch class", note)).toBe(step);
            }
        );

        it("moves the octave with a double accidental that crosses C in 19 EDO", () => {
            const c4 = converter("equal19", "pitch number", "C4");
            expect(converter("equal19", "pitch number", "B𝄪4") - c4).toBe(19);
            expect(converter("equal19", "pitch number", "C𝄫4") - c4).toBe(-2);
        });

        it.each(["H4", "Cat4"])("has no pitch number for %s, which isn't a note", text => {
            expect(converter("equal", "pitch number", text)).toBe(INVALIDPITCH);
        });

        it.each([
            ["B♭4", "A♯4"],
            ["C♭4", "B3"],
            ["B♯3", "C4"],
            ["F♭4", "E4"]
        ])("gives %s the number of %s, which sounds the same in just intonation", (a, b) => {
            const number = note => converter("just intonation", "pitch number", note, "G4");
            expect(number(a)).toBe(number(b));
        });

        it("counts along the note table of quarter-comma meantone", () => {
            // C C♯ D♭ D D♯ E♭ E ...: E is the sixth note above C, an octave up is 21 more.
            expect(converter("1/4 comma meantone", "pitch number", "E4")).toBe(6);
            expect(converter("1/4 comma meantone", "pitch number", "E5")).toBe(27);
            expect(converter("1/4 comma meantone", "pitch class", "E5")).toBe(6);
        });
    });
});
