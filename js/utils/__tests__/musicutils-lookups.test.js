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
const DRUMNAMES = [
    ["drum kit", "drum kit", "drum kit", "forest", 1],
    ["kick drum", "kick drum", "kick", "kick", 1]
];
const NOISENAMES = [["white noise", "white noise", "white", "white", 1]];
const VOICENAMES = [["electronic synth", "electronic synth", "synth", "synth", 1]];

global.TextEncoder = TextEncoder;
global._ = jest.fn(str => str);
global.isUnsafeObjectKey = isUnsafeObjectKey;
global.DRUMNAMES = DRUMNAMES;
global.NOISENAMES = NOISENAMES;
global.VOICENAMES = VOICENAMES;
global.CUSTOMSAMPLES = [];
global.window = { btoa: str => Buffer.from(str, "binary").toString("base64") };

const lookups = require("../musicutils-lookups");
const musicutils = require("../musicutils");

const readSource = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");

describe("musicutils-lookups", () => {
    it("looks drums, noises and voices up by name", () => {
        expect(lookups.getDrumName("kick drum")).toBe("kick drum");
        expect(lookups.getDrumIndex("kick drum")).toBe(1);
        expect(lookups.getDrumIndex("not a drum")).toBe(-1);
        expect(lookups.getDrumSymbol("kick drum")).toBe("kick");
        expect(lookups.getDrumIcon("kick drum")).toBe("kick");
        expect(lookups.getDrumSynthName("kick drum")).toBe("kick drum");
        expect(lookups.getNoiseName("white noise")).toBe("white noise");
        expect(lookups.getNoiseIcon("white noise")).toBe("white");
        expect(lookups.getNoiseSynthName("white noise")).toBe("white noise");
        expect(lookups.getVoiceName("electronic synth")).toBe("electronic synth");
        expect(lookups.getVoiceIcon("electronic synth")).toBe("synth");
        expect(lookups.getVoiceSynthName("electronic synth")).toBe("electronic synth");
    });

    it("matches localized drum display names case-insensitively", () => {
        const originalDrums = global.DRUMNAMES;

        global.DRUMNAMES = [
            ["caja", "snare drum", "images/snaredrum.svg", "sn", "drum"],
            ["bombo", "kick drum", "images/kick.svg", "bd", "drum"],
            ["tambor", "tom tom", "images/tom.svg", "tom", "drum"]
        ];

        try {
            expect(lookups.getDrumName("BOMBO")).toBe("bombo");
            expect(lookups.getDrumIcon("BOMBO")).toBe("images/kick.svg");
            expect(lookups.getDrumSynthName("BOMBO")).toBe("kick drum");

            expect(lookups.getDrumName("TAMBOR")).toBe("tambor");
            expect(lookups.getDrumIcon("TAMBOR")).toBe("images/tom.svg");
            expect(lookups.getDrumSynthName("TAMBOR")).toBe("tom tom");
        } finally {
            global.DRUMNAMES = originalDrums;
        }
    });

    it("resolves legacy 'floor tom tom' alias across all drum lookup helpers", () => {
        const originalDrums = global.DRUMNAMES;
        global.DRUMNAMES = [
            ["snare drum", "snare drum", "images/snaredrum.svg", "sn", "drum"],
            ["kick drum", "kick drum", "images/kick.svg", "bd", "drum"],
            ["floor tom", "floor tom", "images/floortom.svg", "tomfl", "drum"]
        ];

        try {
            for (const alias of ["floor tom tom", "  Floor Tom Tom  ", "floortomtom"]) {
                expect(lookups.getDrumName(alias)).toBe("floor tom");
                expect(lookups.getDrumSynthName(alias)).toBe("floor tom");
                expect(lookups.getDrumIndex(alias)).toBe(2);
                expect(lookups.getDrumSymbol(alias)).toBe("tomfl");
                expect(lookups.getDrumIcon(alias)).toBe("images/floortom.svg");
            }
            expect(lookups.getDrumName("unknown drum")).toBeNull();
            expect(lookups.getDrumSynthName("unknown drum")).toBe("kick drum");
        } finally {
            global.DRUMNAMES = originalDrums;
        }
    });

    it("looks up voice names by identifier when display names differ or are empty", () => {
        const originalVoices = global.VOICENAMES;
        global.VOICENAMES = [
            ["Klavier", "piano", "images/piano.svg"],
            ["", "custom voice", "images/custom.svg"],
            ["electronic synth", "synth", "images/synth.svg"]
        ];
        try {
            expect(lookups.getVoiceName("piano")).toBe("Klavier");
            expect(lookups.getVoiceName("Klavier")).toBe("Klavier");
            expect(lookups.getVoiceName("custom voice")).toBe("custom voice");
            expect(lookups.getVoiceName("synth")).toBe("electronic synth");
        } finally {
            global.VOICENAMES = originalVoices;
        }
    });

    it("looks up noise names by display name and identifier", () => {
        const originalNoises = global.NOISENAMES;
        global.NOISENAMES = [
            ["white noise", "noise1", "images/synth.svg"],
            ["brown noise", "noise2", "images/synth.svg"],
            ["pink noise", "noise3", "images/synth.svg"],
            ["", "custom noise", "images/custom.svg"]
        ];
        try {
            expect(lookups.getNoiseName("pink noise")).toBe("pink noise");
            expect(lookups.getNoiseName("noise3")).toBe("pink noise");
            expect(lookups.getNoiseName("white noise")).toBe("white noise");
            expect(lookups.getNoiseName("noise1")).toBe("white noise");
            expect(lookups.getNoiseName("custom noise")).toBe("custom noise");
        } finally {
            global.NOISENAMES = originalNoises;
        }
    });

    it("looks up noise names, icons, and synths with localized display names and cross-language translation", () => {
        const originalNoises = global.NOISENAMES;
        const originalTranslate = global._;
        const translations = {
            "pink noise": "ruido rosa",
            "white noise": "ruido blanco",
            "brown noise": "ruido marrón"
        };
        global._ = str => translations[str] || str;
        global.NOISENAMES = [
            ["ruido blanco", "noise1", "images/synth1.svg"],
            ["ruido marrón", "noise2", "images/synth2.svg"],
            ["ruido rosa", "noise3", "images/synth3.svg"]
        ];
        try {
            expect(lookups.getNoiseName("ruido rosa")).toBe("ruido rosa");
            expect(lookups.getNoiseIcon("ruido rosa")).toBe("images/synth3.svg");
            expect(lookups.getNoiseSynthName("ruido rosa")).toBe("noise3");

            expect(lookups.getNoiseName("noise3")).toBe("ruido rosa");
            expect(lookups.getNoiseIcon("noise3")).toBe("images/synth3.svg");
            expect(lookups.getNoiseSynthName("noise3")).toBe("noise3");

            expect(lookups.getNoiseName("pink noise")).toBe("ruido rosa");
            expect(lookups.getNoiseIcon("pink noise")).toBe("images/synth3.svg");
            expect(lookups.getNoiseSynthName("pink noise")).toBe("noise3");

            expect(lookups.getNoiseName("white noise")).toBe("ruido blanco");
            expect(lookups.getNoiseIcon("white noise")).toBe("images/synth1.svg");
            expect(lookups.getNoiseSynthName("white noise")).toBe("noise1");
        } finally {
            global.NOISENAMES = originalNoises;
            global._ = originalTranslate;
        }
    });

    it("handles non-string inputs safely without throwing", () => {
        expect(lookups.getDrumName(undefined)).toBeNull();
        expect(lookups.getDrumIndex(123)).toBe(-1);
        expect(lookups.getDrumSymbol(null)).toBe("hh");
        expect(lookups.getDrumIcon({})).toBe("images/snaredrum.svg");
        expect(lookups.getDrumSynthName(undefined)).toBeNull();

        expect(lookups.getNoiseName(123)).toBe("noise1");
        expect(lookups.getNoiseIcon({})).toBe("images/synth.svg");
        expect(lookups.getNoiseSynthName(undefined)).toBeNull();

        expect(lookups.getVoiceName(123)).toBe("electronic synth");
        expect(lookups.getVoiceIcon({})).toBe("images/voices.svg");
        expect(lookups.getVoiceSynthName(undefined)).toBeNull();

        expect(lookups.getInvertMode(null)).toBeNull();
        expect(lookups.getInvertMode(undefined)).toBeUndefined();
        expect(lookups.getInvertMode(123)).toBe(123);
        expect(lookups.getInvertMode({})).toEqual({});

        expect(lookups.getOscillatorTypes("")).toBeNull();
        expect(lookups.getOscillatorTypes(null)).toBeNull();
        expect(lookups.getOscillatorTypes(undefined)).toBeNull();
        expect(lookups.getOscillatorTypes(123)).toBeNull();

        expect(lookups.getIntervalNumber(undefined)).toBe(0);
        expect(lookups.getIntervalNumber(null)).toBe(0);
        expect(lookups.getIntervalNumber(123)).toBe(0);
        expect(lookups.getIntervalNumber({})).toBe(0);
        expect(lookups.getIntervalDirection(undefined)).toBe(0);
        expect(lookups.getIntervalDirection(null)).toBe(0);
        expect(lookups.getIntervalRatio(undefined)).toBe(1);
        expect(lookups.getIntervalRatio(null)).toBe(1);
    });

    it("guards interval lookups against invalid, missing, case-varying and localized keys", () => {
        expect(lookups.getIntervalNumber("nonexistent")).toBe(0);
        expect(lookups.getIntervalDirection("nonexistent")).toBe(0);
        expect(lookups.getIntervalRatio("nonexistent")).toBe(1);

        expect(lookups.getIntervalNumber("")).toBe(0);
        expect(lookups.getIntervalDirection("")).toBe(0);
        expect(lookups.getIntervalRatio("")).toBe(1);

        expect(lookups.getIntervalNumber("toString")).toBe(0);
        expect(lookups.getIntervalDirection("constructor")).toBe(0);
        expect(lookups.getIntervalRatio("prototype")).toBe(1);

        expect(lookups.getIntervalNumber("Major 3")).toBe(4);
        expect(lookups.getIntervalDirection("Major 3")).toBe(1);
        expect(lookups.getIntervalRatio("Major 3")).toBe(1.25);

        expect(lookups.getIntervalNumber("  perfect 5  ")).toBe(7);
        expect(lookups.getIntervalDirection("  diminished 6  ")).toBe(-1);
    });

    it("looks up invert modes, intervals, filters and oscillators", () => {
        expect(lookups.getInvertMode("even")).toBe("even");
        expect(lookups.getInvertMode("  EVEN  ")).toBe("even");
        expect(lookups.getInvertMode("SCALAR")).toBe("scalar");
        expect(lookups.getInvertMode(null)).toBeNull();
        expect(lookups.getInvertMode(undefined)).toBeUndefined();
        expect(lookups.getInvertMode(123)).toBe(123);
        expect(lookups.getInvertMode({})).toEqual({});
        expect(lookups.getInvertMode("")).toBe("");
        expect(lookups.getIntervalNumber("perfect 5")).toBe(7);
        expect(lookups.getIntervalDirection("perfect 5")).toBe(0);
        expect(lookups.getIntervalRatio("perfect 5")).toBeCloseTo(1.5, 5);
        expect(lookups.getFilterTypes("highpass")).toBe("highpass");
        expect(lookups.getFilterTypes(null)).toBe("highpass");
        expect(lookups.getFilterTypes(undefined)).toBe("highpass");
        expect(lookups.getFilterTypes(123)).toBe("highpass");
        expect(lookups.getFilterTypes({})).toBe("highpass");
        expect(lookups.getFilterTypes("")).toBe("highpass");
        expect(lookups.getOscillatorTypes("sine")).toBe("sine");
    });

    it("maps MIDI instrument, drum and reverse-drum tables", () => {
        expect(lookups.getMidiInstrument().piano).toBe(0);
        expect(lookups.getMidiDrum()["kick drum"]).toBe(36);
        expect(lookups.getMidiDrum()["floor tom"]).toBe(43);
        expect(lookups.getReverseDrumMidi()[36]).toEqual([
            "kick drum",
            "electronic soft kick",
            "electronic hollow kick"
        ]);
        expect(lookups.getReverseDrumMidi()[43]).toEqual(["floor tom"]);
    });

    it("is still reachable through musicutils.js for callers that require it", () => {
        for (const name of [
            "getInvertMode",
            "getIntervalNumber",
            "getIntervalDirection",
            "getIntervalRatio",
            "getDrumIndex",
            "getDrumName",
            "getDrumSymbol",
            "getFilterTypes",
            "getOscillatorTypes",
            "getDrumIcon",
            "getDrumSynthName",
            "getNoiseName",
            "getNoiseIcon",
            "getNoiseSynthName",
            "getVoiceName",
            "getVoiceIcon",
            "getVoiceSynthName"
        ]) {
            expect(musicutils[name]).toBe(lookups[name]);
        }
    });

    it("leaves getMidiInstrument, getMidiDrum and getReverseDrumMidi as browser globals only", () => {
        // js/midi.js, js/mxml.js and js/SaveInterface.js call these three by bare name as
        // classic-script globals; musicutils.js's own CommonJS exports never included them,
        // before or after this file existed, so `require("../musicutils")` still does not.
        for (const name of ["getMidiInstrument", "getMidiDrum", "getReverseDrumMidi"]) {
            expect(musicutils[name]).toBeUndefined();
            expect(lookups[name]).toBeInstanceOf(Function);
        }
    });

    it("exports every function the file declares", () => {
        const source = readSource("musicutils-lookups.js");
        const declared = [...source.matchAll(/^var (\w+) =/gm)]
            .map(match => match[1])
            .filter(name => name !== "MusicUtilsLookups");
        expect(Object.keys(lookups).sort()).toEqual(declared.sort());
    });

    it("does not define anything that musicutils.js also defines", () => {
        const remaining = readSource("musicutils.js");
        for (const name of Object.keys(lookups)) {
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
                isUnsafeObjectKey,
                DRUMNAMES,
                NOISENAMES,
                VOICENAMES,
                CUSTOMSAMPLES: [],
                localStorage: { getItem: () => null },
                window: { btoa: value => Buffer.from(value, "binary").toString("base64") }
            };
            vm.createContext(sandbox);
            files.forEach(file => vm.runInContext(readSource(file), sandbox, { filename: file }));
            return sandbox;
        };

        it("loads between the pitch module and musicutils.js without errors", () => {
            expect(() => load(order)).not.toThrow();
        });

        it("leaves every function visible as a bare global", () => {
            const sandbox = load(order);
            for (const name of Object.keys(lookups)) {
                if (name === "MusicUtilsLookups") continue;
                expect(vm.runInContext(`typeof ${name}`, sandbox)).toBe("function");
            }
        });

        it("publishes the module object for the RequireJS shim", () => {
            const sandbox = load(order);
            expect(sandbox.window.MusicUtilsLookups.getDrumName("kick drum")).toBe("kick drum");
        });
    });
});
