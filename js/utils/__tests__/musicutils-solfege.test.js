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

global.TextEncoder = TextEncoder;
global._ = jest.fn(str => str);
global.window = { btoa: str => Buffer.from(str, "binary").toString("base64") };

const solfege = require("../musicutils-solfege");
const musicutils = require("../musicutils");

const readSource = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");

describe("musicutils-solfege", () => {
    it("tells solfege names from letter names", () => {
        expect(solfege.noteIsSolfege("sol")).toBe(true);
        expect(solfege.noteIsSolfege("do")).toBe(true);
        expect(solfege.noteIsSolfege("C")).toBe(false);
    });

    it("does not take E sharp or F flat for solfege", () => {
        // Like B♯ and C♭, these are letter names, in Unicode or ASCII spelling.
        for (const note of ["E♯", "F♭", "E#", "Fb", "B♯", "C♭"]) {
            expect(solfege.noteIsSolfege(note)).toBe(false);
        }
    });

    it("does not take a note with double or stacked accidentals for solfege", () => {
        // 12-EDO scales spell B𝄫 and C𝄪; the EDO name tables stack accidentals (E♭♭, D♯♯).
        for (const note of ["B𝄫", "C𝄪", "Bbb", "Cx", "C##", "E♭♭", "D♯♯", "G♭♭♭♭", "A♯♯♯"]) {
            expect(solfege.noteIsSolfege(note)).toBe(false);
        }
        for (const note of ["do", "sol♯", "ti♭", "la𝄫", "fa𝄪", "Fa", "La"]) {
            expect(solfege.noteIsSolfege(note)).toBe(true);
        }
        // Only accidentals may follow the letter: these are not note names.
        for (const note of ["C#z", "Cq", ""]) {
            expect(solfege.noteIsSolfege(note)).toBe(true);
        }
        // Mixed accidentals are still accidentals.
        expect(solfege.noteIsSolfege("C#♭")).toBe(false);
    });

    it("returns false instead of throwing when the note is not a string", () => {
        for (const note of [440, 0, null, undefined, {}, []]) {
            expect(() => solfege.noteIsSolfege(note)).not.toThrow();
            expect(solfege.noteIsSolfege(note)).toBe(false);
        }
    });

    it("does not take a bare lowercase letter for solfege", () => {
        for (const note of ["a", "b", "c", "d", "e", "f", "g"]) {
            expect(solfege.noteIsSolfege(note)).toBe(false);
        }
    });

    it("does not take a lowercase letter with accidentals for solfege", () => {
        for (const note of ["c#", "eb", "d𝄪", "b♭", "f♯♯", "gx"]) {
            expect(solfege.noteIsSolfege(note)).toBe(false);
        }
        // Uppercase letter names and real syllables keep their answers.
        expect(solfege.noteIsSolfege("C#")).toBe(false);
        for (const note of ["do", "re", "mi", "fa", "sol", "la", "ti", "Fa", "La"]) {
            expect(solfege.noteIsSolfege(note)).toBe(true);
        }
    });

    it("gives E sharp and F flat their fixed solfege names", () => {
        expect(musicutils.getSolfege("E♯")).toBe("mi♯");
        expect(musicutils.getSolfege("F♭")).toBe("fa♭");
        expect(musicutils.getSolfege("E#")).toBe("mi♯");
        expect(musicutils.getSolfege("Fb")).toBe("fa♭");
        expect(musicutils.getSolfege("B♯")).toBe("ti♯");
    });

    it("finds E sharp in C sharp major with movable do", () => {
        // C♯ major is C♯ D♯ E♯ F♯ G♯ A♯ B♯, so E♯ is its third degree.
        expect(musicutils.getSolfege("E♯", "C♯ major", true)).toBe("mi");
        expect(musicutils.getSolfege("F♭", "C♭ major", true)).toBe("fa");
    });

    it("splits a solfege note into its name and octave", () => {
        expect(solfege.splitSolfege("sol4")).toEqual(["sol", "4"]);
        expect(solfege.splitSolfege("do##")).toEqual(["do", "##"]);
        expect(solfege.splitSolfege("sol##")).toEqual(["sol", "##"]);
        expect(solfege.splitSolfege("DO")).toEqual(["DO", ""]);
        expect(solfege.splitSolfege("x")).toEqual(["x", ""]);
        expect(solfege.splitSolfege("")).toEqual(["sol", ""]);
        expect(solfege.splitSolfege(null)).toEqual(["sol", ""]);
        expect(solfege.splitI18nSolfege("sol4")).toEqual(["sol", "4"]);
    });

    it("splits a scale degree into its number and accidental", () => {
        expect(solfege.splitScaleDegree("3")).toEqual(["3", ""]);
        expect(solfege.splitScaleDegree(0)).toEqual(["0", ""]);
        expect(solfege.splitScaleDegree(3)).toEqual(["3", ""]);
        expect(solfege.splitScaleDegree("")).toEqual([5, "\u266E"]);
        expect(solfege.splitScaleDegree(null)).toEqual([5, "\u266E"]);
        expect(solfege.splitScaleDegree(undefined)).toEqual([5, "\u266E"]);
    });

    it("converts a fixed-solfege name to its letter class", () => {
        expect(solfege.convertFromSolfege("re")).toBe("D");
        // FIXEDSOLFEGE1 only keys bare names; octave-suffixed input passes through unchanged.
        expect(solfege.convertFromSolfege("do4")).toBe("do4");
        // EQUIVALENTNATURALS then resolves the sharp/flat spelling to its natural.
        expect(solfege.convertFromSolfege("E♯")).toBe("F");
        expect(solfege.convertFromSolfege("B♯")).toBe("C");
        expect(solfege.convertFromSolfege("E#")).toBe("F");
        expect(solfege.convertFromSolfege("C##")).toBe("D");
        // Double-accidental solfege names resolve via FIXEDSOLFEGE1.
        expect(solfege.convertFromSolfege("do##")).toBe("D");
        expect(solfege.convertFromSolfege("do♯♯")).toBe("D");
        expect(solfege.convertFromSolfege("rebb")).toBe("C");
        expect(solfege.convertFromSolfege("re♭♭")).toBe("C");
        expect(solfege.convertFromSolfege("mi##")).toBe("F♯");
        expect(solfege.convertFromSolfege("fa##")).toBe("G");
        expect(solfege.convertFromSolfege("do#")).toBe("C♯");
        expect(solfege.convertFromSolfege("dob")).toBe("B");
        expect(solfege.convertFromSolfege("toString")).toBe("toString");
        expect(solfege.convertFromSolfege("banana")).toBe("banana");
    });

    it("adjusts SPN octaves cleanly when enharmonic names cross B/C boundaries", () => {
        expect(solfege.convertFromSolfegeWithOctave("B#", 4)).toEqual(["C", 5]);
        expect(solfege.convertFromSolfegeWithOctave("B♯", 4)).toEqual(["C", 5]);
        expect(solfege.convertFromSolfegeWithOctave("B##", 4)).toEqual(["C♯", 5]);
        expect(solfege.convertFromSolfegeWithOctave("ti#", 4)).toEqual(["C", 5]);
        expect(solfege.convertFromSolfegeWithOctave("ti##", 4)).toEqual(["C♯", 5]);
        expect(solfege.convertFromSolfegeWithOctave("ti𝄪", 4)).toEqual(["C♯", 5]);

        expect(solfege.convertFromSolfegeWithOctave("Cb", 4)).toEqual(["B", 3]);
        expect(solfege.convertFromSolfegeWithOctave("C♭", 4)).toEqual(["B", 3]);
        expect(solfege.convertFromSolfegeWithOctave("Cbb", 4)).toEqual(["B♭", 3]);
        expect(solfege.convertFromSolfegeWithOctave("dob", 4)).toEqual(["B", 3]);
        expect(solfege.convertFromSolfegeWithOctave("do𝄫", 4)).toEqual(["B♭", 3]);
        expect(solfege.convertFromSolfegeWithOctave("dobb", 4)).toEqual(["B♭", 3]);

        // Conversions inside the same octave keep the octave unchanged.
        expect(solfege.convertFromSolfegeWithOctave("E#", 4)).toEqual(["F", 4]);
        expect(solfege.convertFromSolfegeWithOctave("rebb", 4)).toEqual(["C", 4]);
        expect(solfege.convertFromSolfegeWithOctave("la##", 4)).toEqual(["B", 4]);
        expect(solfege.convertFromSolfegeWithOctave("hertz", 440)).toEqual(["hertz", 440]);
        expect(solfege.convertFromSolfegeWithOctave("drum", null)).toEqual(["drum", null]);

        // Verify converted frequencies match true SPN boundary pitches.
        const [bSharpName, bSharpOct] = solfege.convertFromSolfegeWithOctave("B#", 4);
        const [cFlatName, cFlatOct] = solfege.convertFromSolfegeWithOctave("Cb", 4);
        const [tiDoubleName, tiDoubleOct] = solfege.convertFromSolfegeWithOctave("ti##", 4);
        expect(musicutils.noteToFrequency(bSharpName + bSharpOct)).toBeCloseTo(
            musicutils.noteToFrequency("C5"),
            2
        );
        expect(musicutils.noteToFrequency(cFlatName + cFlatOct)).toBeCloseTo(
            musicutils.noteToFrequency("B3"),
            2
        );
        expect(musicutils.noteToFrequency(tiDoubleName + tiDoubleOct)).toBeCloseTo(
            musicutils.noteToFrequency("C♯5"),
            2
        );
    });

    it("returns the seven solfege syllable names, high to low", () => {
        const notes = solfege.getI18nSolfNotes();
        expect(notes).toHaveLength(7);
        expect(notes.slice(0, 3)).toEqual(["ti", "la", "sol"]);
    });

    it("is still reachable through musicutils.js for callers that require it", () => {
        for (const name of [
            "noteIsSolfege",
            "splitSolfege",
            "i18nSolfege",
            "splitScaleDegree",
            "convertFromSolfege"
        ]) {
            expect(musicutils[name]).toBe(solfege[name]);
        }
    });

    it("exports every function the file declares", () => {
        const source = readSource("musicutils-solfege.js");
        const declared = [...source.matchAll(/^var (\w+) =/gm)]
            .map(match => match[1])
            .filter(name => name !== "MusicUtilsSolfege");
        expect(Object.keys(solfege).sort()).toEqual(declared.sort());
    });

    it("does not define anything that musicutils.js also defines", () => {
        const remaining = readSource("musicutils.js");
        for (const name of Object.keys(solfege)) {
            expect(remaining).not.toMatch(new RegExp(`^(const|let|var|function) ${name}\\b`, "m"));
        }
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
                DRUMNAMES: [],
                NOISENAMES: [],
                VOICENAMES: [],
                CUSTOMSAMPLES: [],
                isUnsafeObjectKey: () => false,
                localStorage: { getItem: () => null },
                window: { btoa: value => Buffer.from(value, "binary").toString("base64") }
            };
            vm.createContext(sandbox);
            files.forEach(file => vm.runInContext(readSource(file), sandbox, { filename: file }));
            return sandbox;
        };

        it("loads between the rhythm module and musicutils.js without errors", () => {
            expect(() => load(order)).not.toThrow();
        });

        it("leaves every function visible as a bare global", () => {
            const sandbox = load(order);
            for (const name of Object.keys(solfege)) {
                if (name === "MusicUtilsSolfege") continue;
                expect(vm.runInContext(`typeof ${name}`, sandbox)).toBe("function");
            }
        });

        it("publishes the module object for the RequireJS shim", () => {
            const sandbox = load(order);
            expect(sandbox.window.MusicUtilsSolfege.noteIsSolfege("sol")).toBe(true);
        });
    });
});
