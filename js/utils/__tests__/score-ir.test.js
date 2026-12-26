/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 Sugar Labs / Music Blocks contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

global.NOTATIONNOTE = 0;
global.NOTATIONDURATION = 1;
global.NOTATIONDOTCOUNT = 2;
global.NOTATIONTUPLETVALUE = 3;
global.NOTATIONROUNDDOWN = 4;
global.NOTATIONINSIDECHORD = 5;
global.NOTATIONSTACCATO = 6;

const ScoreIR = require("../score-ir");

describe("ScoreIR Stage 1", () => {
    describe("rational fraction math", () => {
        it("normalizes fractions and rejects invalid denominators", () => {
            expect(ScoreIR.createFraction(2, 4)).toEqual({ num: 1, den: 2 });
            expect(ScoreIR.createFraction(3, -6)).toEqual({ num: -1, den: 2 });
            expect(ScoreIR.createFraction(0, 5)).toEqual({ num: 0, den: 1 });
            expect(ScoreIR.createFraction(0.5, 1)).toEqual({ num: 1, den: 2 });
            expect(ScoreIR.createFraction(1, 0)).toBeNull();
            expect(ScoreIR.createFraction(NaN, 4)).toBeNull();
            expect(ScoreIR.createFraction(1, Infinity)).toBeNull();
        });

        it("adds and multiplies fractions exactly without float drift", () => {
            const third = ScoreIR.createFraction(1, 3);
            const quarter = ScoreIR.createFraction(1, 4);
            expect(ScoreIR.addFractions(third, third)).toEqual({ num: 2, den: 3 });
            expect(ScoreIR.addFractions(ScoreIR.addFractions(third, third), third)).toEqual({
                num: 1,
                den: 1
            });
            expect(ScoreIR.multiplyFractions(quarter, ScoreIR.createFraction(3, 2))).toEqual({
                num: 3,
                den: 8
            });
            expect(ScoreIR.fractionToNumber(ScoreIR.createFraction(3, 8))).toBe(0.375);
            expect(ScoreIR.fractionToNumber(null)).toBeNaN();
        });
    });

    describe("duration & pitch parsing", () => {
        it("parses numeric, dotted, and string durations into whole-note rationals", () => {
            expect(ScoreIR.parseDurationToWholeNotes(4, 0)).toEqual({ num: 1, den: 4 });
            expect(ScoreIR.parseDurationToWholeNotes(4, 1)).toEqual({ num: 3, den: 8 });
            expect(ScoreIR.parseDurationToWholeNotes(4, 2)).toEqual({ num: 7, den: 16 });
            expect(ScoreIR.parseDurationToWholeNotes("8.")).toEqual({ num: 3, den: 16 });
            expect(ScoreIR.parseDurationToWholeNotes("3/8")).toEqual({ num: 3, den: 8 });
            expect(ScoreIR.parseDurationToWholeNotes(0)).toBeNull();
            expect(ScoreIR.parseDurationToWholeNotes(-4)).toBeNull();
        });

        it("preserves pitch accidentals, courtesy naturals, rests, and microtonal frequencies", () => {
            expect(ScoreIR.parseStagedPitch("C♯4")).toMatchObject({
                kind: "pitch",
                letter: "C",
                accidental: "♯",
                octave: 4,
                courtesyNatural: false
            });
            expect(ScoreIR.parseStagedPitch("F4♮")).toMatchObject({
                kind: "pitch",
                letter: "F",
                octave: 4,
                courtesyNatural: true
            });
            expect(ScoreIR.parseStagedPitch("R")).toEqual({ kind: "rest", raw: "R" });
            expect(ScoreIR.parseStagedPitch(440)).toEqual({
                kind: "frequency",
                raw: 440,
                frequencyHz: 440,
                cents: 0
            });
            expect(ScoreIR.parseStagedPitch({ frequencyHz: 261.63, cents: 31.5 })).toEqual({
                kind: "frequency",
                raw: { frequencyHz: 261.63, cents: 31.5 },
                frequencyHz: 261.63,
                cents: 31.5
            });
            expect(ScoreIR.parseStagedPitch(-10)).toEqual({ kind: "rest", raw: -10 });
        });
    });

    describe("buildScoreIR", () => {
        it("normalizes notes, chords, rests, and exact beat positions", () => {
            const ir = ScoreIR.buildScoreIR({
                mouse1: [
                    ["C4", 4, 0, false, null, 0, false],
                    [["E4", "G4"], 4, 1, false, null, 0, true],
                    ["R", 8, 0, false, null, 0, false]
                ]
            });

            expect(ir.version).toBe(1);
            expect(ir.tracks).toHaveLength(1);
            const events = ir.tracks[0].events;
            expect(events).toHaveLength(3);

            expect(events[0]).toMatchObject({
                type: "note",
                startBeat: { num: 0, den: 1 },
                durationBeats: { num: 1, den: 4 },
                staccato: false
            });
            expect(events[1]).toMatchObject({
                type: "chord",
                startBeat: { num: 1, den: 4 },
                durationBeats: { num: 3, den: 8 },
                staccato: true
            });
            expect(events[1].pitches).toHaveLength(2);
            expect(events[2]).toMatchObject({
                type: "rest",
                startBeat: { num: 5, den: 8 },
                durationBeats: { num: 1, den: 8 }
            });
        });

        it("computes exact rational timing for triplets and >9 tuplets without truncation", () => {
            const ir = ScoreIR.buildScoreIR({
                t1: [
                    ["C4", 12, 0, [3, 2], 8, 0, false],
                    ["D4", 12, 0, [3, 2], 8, 0, false],
                    ["E4", 12, 0, [3, 2], 8, 0, false],
                    ["F4", 11, 0, [11, 8], 8, 0, false]
                ]
            });

            const events = ir.tracks[0].events;
            // Each triplet eighth = (1/8) * (2/3) = 1/12; 3 of them sum to exactly 1/4.
            expect(events[0].durationBeats).toEqual({ num: 1, den: 12 });
            expect(events[2].startBeat).toEqual({ num: 1, den: 6 });
            expect(events[3].startBeat).toEqual({ num: 1, den: 4 });
            expect(events[3].tuplet).toMatchObject({ inTuplet: 11, baseCount: 8 });
            expect(events[3].durationBeats).toEqual({ num: 1, den: 11 });
        });

        it("handles meter, tempo, key, pickup, voices, slurs, ties, dynamics, and annotations", () => {
            const ir = ScoreIR.buildScoreIR({
                t1: [
                    "meter",
                    3,
                    4,
                    "tempo",
                    120,
                    "4",
                    "key",
                    "G",
                    "major",
                    "pickup",
                    "8",
                    "begin slur",
                    "begin crescendo",
                    "markup",
                    "dolce",
                    ["G4", 8, 0, false, null, 0, false],
                    "tie",
                    "end crescendo",
                    "end slur",
                    "voice two",
                    ["D4", 4, 0, false, null, 0, false],
                    "one voice",
                    ["A4", 4, 0, false, null, 0, false]
                ]
            });

            const { events, warnings } = ir.tracks[0];
            expect(warnings).toEqual([]);
            expect(events.find(e => e.type === "meter")).toMatchObject({
                numerator: 3,
                denominator: 4
            });
            expect(events.find(e => e.type === "tempo")).toMatchObject({
                bpm: 120,
                beatUnit: "4"
            });
            expect(events.find(e => e.type === "key")).toMatchObject({
                tonic: "G",
                mode: "major"
            });
            expect(events.find(e => e.type === "pickup").durationBeats).toEqual({ num: 1, den: 8 });
            expect(events.find(e => e.type === "annotation")).toMatchObject({
                placement: "above",
                text: "dolce"
            });
            // Voice 2 starts at beat 0 independently of voice 0, and returning to voice 0 resumes at 1/8.
            const v2Note = events.find(e => e.type === "note" && e.voice === 2);
            const v0SecondNote = events.filter(e => e.type === "note" && e.voice === 0)[1];
            expect(v2Note.startBeat).toEqual({ num: 0, den: 1 });
            expect(v0SecondNote.startBeat).toEqual({ num: 1, den: 8 });
        });

        it("emits non-fatal warnings for degenerate inputs and unmatched slurs", () => {
            expect(ScoreIR.buildScoreIR(null)).toEqual({ version: 1, tracks: [] });

            const ir = ScoreIR.buildScoreIR({
                bad: [
                    "end slur",
                    "begin slur",
                    "meter",
                    0,
                    4,
                    "tempo",
                    -5,
                    "4",
                    ["C4", 0, 0, false, null, 0, false],
                    "unknown_tag",
                    42
                ]
            });

            const codes = ir.tracks[0].warnings.map(w => w.code);
            expect(codes).toEqual([
                "UNMATCHED_END_SLUR",
                "INVALID_METER",
                "INVALID_TEMPO",
                "INVALID_DURATION",
                "UNKNOWN_MARKER",
                "UNEXPECTED_ENTRY",
                "UNCLOSED_SLUR"
            ]);
        });

        it("handles repeat, harmonics, swing, articulation, markdown, and invalid staging", () => {
            const ir = ScoreIR.buildScoreIR({
                t1: [
                    "begin repeat",
                    "begin harmonics",
                    "harmonic",
                    "swing",
                    "begin articulation",
                    "markdown",
                    "legato",
                    ["snare", 4, 0, false, null, 0, false],
                    "end articulation",
                    "end harmonics",
                    "end repeat",
                    "pickup",
                    0
                ],
                badTrack: "not-an-array"
            });

            const types = ir.tracks[0].events.map(e => e.type);
            expect(types).toEqual([
                "repeat",
                "harmonic",
                "harmonic",
                "swing",
                "articulation",
                "annotation",
                "note",
                "articulation",
                "harmonic",
                "repeat"
            ]);
            expect(ir.tracks[0].warnings.map(w => w.code)).toContain("INVALID_PICKUP");
            expect(ir.tracks[1].warnings.map(w => w.code)).toContain("INVALID_STAGING");
            expect(ScoreIR.getTrackAverageOctave(ir.tracks[0])).toBe(4);
            expect(ScoreIR.hasMusicalEvents(null)).toBe(false);
            expect(ScoreIR.getTrackAverageOctave(null)).toBeNull();
        });

        it("loads score-ir and all three exporters into one shared browser script scope", () => {
            const context = vm.createContext({
                window: {},
                _: s => s,
                SHARP: "♯",
                FLAT: "♭",
                NATURAL: "♮",
                DOUBLESHARP: "𝄪",
                DOUBLEFLAT: "𝄫",
                NOTESSHARP: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"],
                NOTENAMES: ["C", "D", "E", "F", "G", "A", "B"],
                NOTESTEP: { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 },
                PITCH_COLLECTIONS: {},
                PITCH_COLLECTION_ALIASES: {},
                MIDI_INSTRUMENTS: {},
                NOTATIONNOTE: 0,
                NOTATIONDURATION: 1,
                NOTATIONDOTCOUNT: 2,
                NOTATIONTUPLETVALUE: 3,
                NOTATIONROUNDDOWN: 4,
                NOTATIONINSIDECHORD: 5,
                NOTATIONSTACCATO: 6,
                frequencyToPitch: () => ["A", "4", 0],
                getMidiDrum: () => 36,
                toFraction: () => [1, 1],
                last: arr => arr[arr.length - 1],
                getScaleAndHalfSteps: () => [[], []],
                getCurrentEDO: () => 12,
                plainUnwritableTuplets: () => []
            });
            context.window = context;

            for (const relPath of [
                "../score-ir.js",
                "../../abc.js",
                "../../lilypond.js",
                "../../mxml.js"
            ]) {
                const code = fs.readFileSync(path.join(__dirname, relPath), "utf8");
                vm.runInContext(code, context, { filename: relPath });
            }

            expect(vm.runInContext("typeof ScoreIR.buildScoreIR", context)).toBe("function");
            expect(vm.runInContext("typeof saveAbcOutput", context)).toBe("function");
            expect(vm.runInContext("typeof saveLilypondOutput", context)).toBe("function");
            expect(vm.runInContext("typeof saveMxmlOutput", context)).toBe("function");
        });

        it("queries musical events and average octave for clef selection", () => {
            const ir = ScoreIR.buildScoreIR({
                fieldsOnly: ["meter", 4, 4, "key", "C", "major"],
                bassVoice: [
                    ["C2", 4, 0, false, null, 0, false],
                    ["R", 4, 0, false, null, 0, false],
                    [110, 4, 0, false, null, 0, false]
                ]
            });

            expect(ScoreIR.hasMusicalEvents(ir.tracks[0])).toBe(false);
            expect(ScoreIR.hasMusicalEvents(ir.tracks[1])).toBe(true);
            expect(ScoreIR.getTrackAverageOctave(ir.tracks[0])).toBeNull();
            expect(ScoreIR.getTrackAverageOctave(ir.tracks[1], () => ["A", 2])).toBe(2);
        });
    });
});
