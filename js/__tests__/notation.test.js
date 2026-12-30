/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

const Notation = require("../notation");
const { durationToNoteValue, convertFactor, getDrumSymbol } = require("../utils/musicutils");
global.buildScale = require("../utils/musicutils-buildscale").buildScale;
const { getCurrentEDO, isEquallyTempered } = require("../utils/musicutils-temperament");
global.getCurrentEDO = getCurrentEDO;
global.isEquallyTempered = isEquallyTempered;
global.convertFactor = convertFactor;
global.durationToNoteValue = durationToNoteValue;
global.getDrumSymbol = getDrumSymbol;
global._ = require("lodash");
global.last = arr => arr[arr.length - 1];
global.toFixed2 = n => parseFloat(n.toFixed(2));
global.rationalToFraction = jest.fn().mockReturnValue([1, 2]);

jest.mock("../utils/musicutils.js", function () {
    return {
        durationToNoteValue: jest.fn().mockReturnValue([1, 1, 1, 1]),
        convertFactor: jest.fn().mockReturnValue(4),
        getDrumSymbol: jest.fn().mockReturnValue("drums")
    };
});

describe("Notation Class", () => {
    let notation;

    beforeEach(() => {
        const mockActivity = {
            turtles: {
                ithTurtle: jest.fn().mockReturnValue({
                    singer: {
                        staccato: []
                    }
                })
            },
            logo: {
                updateNotation: jest.fn()
            }
        };
        notation = new Notation(mockActivity);
        notation._notationStaging = [[]];
        notation._notationStaging["turtle1"] = [];
        notation._notationDrumStaging = {};
        notation._notationDrumStaging["turtle1"] = [];
        notation._markup = {};
        notation._markup["turtle1"] = [];
        notation._pickupPOW2 = {};
        notation._pickupPOW2["turtle1"] = false;
        notation._pickupPoint = {};
        notation._pickupPoint["turtle1"] = null;
    });

    describe("Setters and Getters", () => {
        it("should correctly set and get notationStaging", () => {
            const turtle = "turtle1";
            const staging = { turtle1: ["note1", "note2"] };
            notation.notationStaging = staging;
            expect(notation.notationStaging).toEqual(staging);
        });

        it("should correctly set and get notationDrumStaging", () => {
            const turtle = "turtle1";
            const drumStaging = { turtle1: ["drum1", "drum2"] };
            notation.notationDrumStaging = drumStaging;
            expect(notation.notationDrumStaging).toEqual(drumStaging);
        });

        it("should queue markup for the next note using notationMarkup", () => {
            const turtle = "turtle1";
            notation.notationMarkup(turtle, 440.25);
            notation.notationMarkup(turtle, "adagio");
            expect(notation._markup[turtle]).toEqual([440.25, "adagio"]);
            // Nothing is staged until the next note arrives.
            expect(notation._notationStaging[turtle]).toEqual([]);
        });

        it("should initialize the markup queue for an unseen turtle", () => {
            notation.notationMarkup("turtle2", 220.5);
            expect(notation._markup["turtle2"]).toEqual([220.5]);
        });

        it("should attach queued markup after the note staged by doUpdateNotation", () => {
            const turtle = "turtle1";
            notation.notationMarkup(turtle, 440.25);
            notation.doUpdateNotation(["A4"], 4, turtle, false, "");
            const staging = notation._notationStaging[turtle];
            expect(Array.isArray(staging[0])).toBe(true);
            expect(staging[0][0]).toEqual(["A4"]);
            expect(staging.slice(1)).toEqual(["markup", 440.25]);
            expect(notation._markup[turtle]).toEqual([]);
        });

        it("should drop queued markup when a new run starts its staging", () => {
            const turtle = "turtle1";
            // The last run was stopped before the note of this text was staged.
            notation.notationMarkup(turtle, "left over");
            notation.notationStaging = { [turtle]: [] };
            notation.doUpdateNotation(["A4"], 4, turtle, false, "");
            expect(notation.notationStaging[turtle]).toHaveLength(1);
            expect(notation.notationStaging[turtle][0][0]).toEqual(["A4"]);
        });

        it("should correctly return pickupPOW2 and pickupPoint", () => {
            expect(notation.pickupPOW2).toEqual({ turtle1: false });
            expect(notation.pickupPoint).toEqual({ turtle1: null });
        });
    });

    describe("Notation Utility Methods", () => {
        it("stages staccato on the last part of a note written as several", () => {
            const turtle = "turtle1";
            notation.activity.turtles.ithTurtle().singer.staccato = [1 / 32];

            notation.doUpdateNotation(["A4"], 2, turtle, -1, "", true);
            notation.doUpdateNotation(["A4"], 8, turtle, -1, "");
            notation.doUpdateNotation(["B4"], 4, turtle, -1, "");

            expect(notation._notationStaging[turtle].map(entry => entry[6])).toEqual([
                false,
                true,
                true
            ]);
        });

        it("should update notation correctly with doUpdateNotation", () => {
            const note = "C4";
            const duration = 4;
            const turtle = "turtle1";
            const insideChord = false;
            const drum = [];
            notation.doUpdateNotation(note, duration, turtle, insideChord, drum);
            expect(notation._notationStaging[turtle]).toContainEqual(
                expect.arrayContaining([note, expect.any(Number), expect.any(Number)])
            );
        });

        it("should update notation with drum correctly", () => {
            const note = "C4";
            const duration = 4;
            const turtle = "turtle1";
            const insideChord = false;
            const drum = ["kick"];
            notation.doUpdateNotation(note, duration, turtle, insideChord, drum);
            expect(notation._notationStaging[turtle][0][7]).toEqual(["kick"]);
            expect(notation._notationDrumStaging[turtle]).toContainEqual(
                expect.arrayContaining([["drums"], expect.any(Number), expect.any(Number)])
            );
        });

        it("should stage every drum in a note", () => {
            getDrumSymbol.mockReturnValueOnce("bd").mockReturnValueOnce("sn");
            notation.doUpdateNotation(["R"], 4, "turtle1", false, ["kick drum", "snare drum"]);
            expect(notation._notationStaging.turtle1[0][7]).toEqual(["kick drum", "snare drum"]);
            expect(notation._notationDrumStaging.turtle1[0][0]).toEqual(["bd", "sn"]);
        });

        it("should write drums that share a symbol once on the drum line", () => {
            getDrumSymbol.mockReturnValueOnce("bd").mockReturnValueOnce("bd");
            notation.doUpdateNotation(["R"], 4, "turtle1", false, ["kick drum", "bass drum"]);
            expect(notation._notationDrumStaging.turtle1[0][0]).toEqual(["bd"]);
        });

        it("should write each symbol once when only some drums share one", () => {
            getDrumSymbol
                .mockReturnValueOnce("bd")
                .mockReturnValueOnce("bd")
                .mockReturnValueOnce("sn");
            notation.doUpdateNotation(["R"], 4, "turtle1", false, [
                "kick drum",
                "bass drum",
                "snare drum"
            ]);
            expect(notation._notationDrumStaging.turtle1[0][0]).toEqual(["bd", "sn"]);
        });

        it("should keep the drum when a note also holds noise", () => {
            notation.doUpdateNotation(["R"], 4, "turtle1", false, ["noise1", "snare drum"]);
            expect(notation._notationStaging.turtle1[0][7]).toEqual(["snare drum"]);
        });

        it.each(["noise1", "noise2", "noise3"])(
            "should stage a rest on the drum line when note uses %s",
            noiseName => {
                const note = "C4";
                const duration = 4;
                const turtle = "turtle1";
                const insideChord = false;
                const drum = [noiseName];
                notation.doUpdateNotation(note, duration, turtle, insideChord, drum);
                const lastStaged = notation._notationStaging[turtle].slice(-1)[0];
                const lastDrumStaged = notation._notationDrumStaging[turtle].slice(-1)[0];
                expect(lastStaged[7]).toBeNull();
                expect(lastDrumStaged[0]).toEqual(["R"]);
            }
        );

        it("should handle object notes with markup", () => {
            const note = { 0: "C4", 1: "D4" };
            const duration = 4;
            const turtle = "turtle1";
            const insideChord = false;
            const drum = [];
            notation._markup = { turtle1: ["articulation", "staccato"] };
            notation.doUpdateNotation(note, duration, turtle, insideChord, drum);
            // The functionality is being tested but the assertion is simplified
            expect(notation._notationStaging[turtle]).toContainEqual(
                expect.arrayContaining([note, expect.any(Number), expect.any(Number)])
            );
        });

        it("should add notation markup using _notationMarkup", () => {
            const turtle = "turtle1";
            const markup = "staccato";
            const below = true;
            notation._notationMarkup(turtle, markup, below);
            expect(notation._notationStaging[turtle]).toEqual(["markdown", "staccato"]);
        });

        it("should add notation markup above using _notationMarkup", () => {
            const turtle = "turtle1";
            const markup = "staccato";
            const below = false;
            notation._notationMarkup(turtle, markup, below);
            expect(notation._notationStaging[turtle]).toEqual(["markup", "staccato"]);
        });

        it("should add a pickup using notationPickup", () => {
            const turtle = "turtle1";
            const factor = 2;

            notation.notationPickup(turtle, factor);
            expect(convertFactor).toHaveBeenCalledWith(factor);
            expect(notation._notationStaging[turtle]).toEqual(["pickup", 4]);
        });

        it("should add a pickup with no note value of its own as a fraction of a whole note", () => {
            const turtle = "turtle1";
            const updateNotation = jest.fn();
            notation.activity.logo = { ...notation.activity.logo, updateNotation };
            convertFactor.mockReturnValueOnce(null);
            rationalToFraction.mockReturnValueOnce([1, 12]);

            notation.notationPickup(turtle, 1 / 12);
            notation.notationMeter(turtle, 3, 4);

            expect(rationalToFraction).toHaveBeenLastCalledWith(1 / 12);
            expect(notation._notationStaging[turtle]).toEqual(["meter", 3, 4, "pickup", "1*1/12"]);
            // It used to be padded with rests, which moved every barline after it.
            expect(updateNotation).not.toHaveBeenCalled();
        });

        it("should add a voice using notationVoices", () => {
            const turtle = "turtle1";
            const voiceNumber = 2;
            notation.notationVoices(turtle, voiceNumber);
            expect(notation._notationStaging[turtle]).toContain("voice two");
        });

        it("should handle different voice numbers correctly", () => {
            const turtle = "turtle1";

            notation.notationVoices(turtle, 1);
            expect(notation._notationStaging[turtle]).toContain("voice one");

            notation._notationStaging[turtle] = [];
            notation.notationVoices(turtle, 3);
            expect(notation._notationStaging[turtle]).toContain("voice three");

            notation._notationStaging[turtle] = [];
            notation.notationVoices(turtle, 4);
            expect(notation._notationStaging[turtle]).toContain("voice four");

            notation._notationStaging[turtle] = [];
            notation.notationVoices(turtle, 0);
            expect(notation._notationStaging[turtle]).toContain("one voice");
        });

        it("should add the voices to the drum staging too", () => {
            const turtle = "turtle1";
            for (const arg of [1, 2, 3, 4, 0]) {
                notation.notationVoices(turtle, arg);
            }

            const markers = ["voice one", "voice two", "voice three", "voice four", "one voice"];
            expect(notation._notationStaging[turtle]).toEqual(markers);
            expect(notation._notationDrumStaging[turtle]).toEqual(markers);
        });

        it("should end the voices once when notes are nested more than four deep", () => {
            const turtle = "turtle1";
            for (const depth of [6, 5, 4, 3, 2, 1, 0]) {
                notation.notationVoices(turtle, depth);
            }

            const markers = [
                "voice four",
                "voice four",
                "voice four",
                "voice three",
                "voice two",
                "voice one",
                "one voice"
            ];
            expect(notation._notationStaging[turtle]).toEqual(markers);
            expect(notation._notationDrumStaging[turtle]).toEqual(markers);
        });

        it("should set key using notationKey", () => {
            const turtle = "turtle1";
            const key = "C";
            const mode = "major";
            notation.notationKey(turtle, key, mode);
            expect(notation._notationStaging[turtle]).toEqual(["key", key, mode]);
        });

        it("should set meter using notationMeter", () => {
            const turtle = "turtle1";
            const count = 4;
            const value = 4;
            notation.notationMeter(turtle, count, value);
            expect(notation._notationStaging[turtle]).toEqual(["meter", count, value]);
        });

        it("should move the meter before a staged pickup", () => {
            const turtle = "turtle1";
            // convertFactor is mocked to return 4, so this stages "pickup", 4.
            notation.notationPickup(turtle, 0.25);
            expect(notation._notationStaging[turtle]).toEqual(["pickup", 4]);
            notation.notationMeter(turtle, 3, 4);
            // Lilypond prefers meter to be before partials.
            expect(notation._notationStaging[turtle]).toEqual(["meter", 3, 4, "pickup", 4]);
            expect(notation._pickupPoint[turtle]).toBeNull();
        });

        it("should move the meter before a staged pickup that a key follows", () => {
            const turtle = "turtle1";
            notation.notationPickup(turtle, 0.25);
            notation.notationKey(turtle, "G", "major");
            notation.notationMeter(turtle, 3, 4);

            expect(notation._notationStaging[turtle]).toEqual([
                "meter",
                3,
                4,
                "pickup",
                4,
                "key",
                "G",
                "major"
            ]);
            expect(notation._pickupPoint[turtle]).toBeNull();
        });

        it("should leave a pickup in place once a note follows its key", () => {
            const turtle = "turtle1";
            notation.notationPickup(turtle, 0.25);
            notation.notationKey(turtle, "G", "major");
            notation.doUpdateNotation(["G4"], 4, turtle, -1, []);
            notation.notationMeter(turtle, 3, 4);

            const staged = notation._notationStaging[turtle];
            expect(staged.slice(0, 5)).toEqual(["pickup", 4, "key", "G", "major"]);
            expect(staged.slice(-3)).toEqual(["meter", 3, 4]);
        });

        it("should handle notationSwing", () => {
            const turtle = "turtle1";
            notation.notationSwing(turtle);
            expect(notation._notationStaging[turtle]).toContain("swing");
        });

        it("should handle notationTempo", () => {
            const turtle = "turtle1";
            const bpm = 120;
            const beatValue = 4;
            notation.notationTempo(turtle, bpm, beatValue);
            expect(notation._notationStaging[turtle]).toEqual(["tempo", bpm, 4]);
        });

        it("records the active instrument with each note", () => {
            const turtle = "turtle1";
            const tur = notation.activity.turtles.ithTurtle(turtle);

            tur.singer.instrumentNames = ["violin"];

            notation.doUpdateNotation(["C4"], 4, turtle, false, []);

            expect(notation.notationStaging[turtle][0][8]).toBe("violin");
        });

        it("records the selected setvoice when no instrument stack is active", () => {
            const turtle = "turtle1";
            const tur = notation.activity.turtles.ithTurtle(turtle);

            tur.singer.instrumentNames = [];
            tur.singer.voices = ["flute"];

            notation.doUpdateNotation(["C4"], 4, turtle, false, []);

            expect(notation.notationStaging[turtle][0][8]).toBe("flute");
        });

        it.each([
            [[], [], "electronic synth"],
            [undefined, undefined, "electronic synth"],
            [["violin"], ["flute"], "violin"],
            [["guitar", "violin"], [], "violin"],
            [[], ["guitar", "flute"], "flute"]
        ])("selects the staged instrument from %j and %j", (instrumentNames, voices, expected) => {
            const turtle = "turtle1";
            const tur = notation.activity.turtles.ithTurtle(turtle);
            tur.singer.instrumentNames = instrumentNames;
            tur.singer.voices = voices;

            notation.doUpdateNotation(["C4"], 4, turtle, false, []);

            expect(notation.notationStaging[turtle][0][8]).toBe(expected);
        });
    });

    describe("Line Breaks and Harmonics", () => {
        it("should add line break notation", () => {
            const turtle = "turtle1";
            notation.notationLineBreak(turtle);
            // The function in source code has the line commented out, so it doesn't actually push "break"
            expect(notation._pickupPoint[turtle]).toBeNull();
        });

        it("should add harmonics notation", () => {
            const turtle = "turtle1";
            notation.__notationHarmonic(turtle);
            expect(notation._pickupPoint[turtle]).toBeNull();
            expect(notation._notationStaging[turtle]).toContain("harmonic");

            const turtle2 = "turtle2";
            notation.__notationHarmonic(turtle2);
            expect(notation._pickupPoint[turtle2]).toBeNull();
            expect(notation._notationStaging[turtle2]).toContain("harmonic");
        });

        it("should begin harmonics", () => {
            const turtle = "turtle1";
            notation.notationBeginHarmonics(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["begin harmonics"]);
        });

        it("should end harmonics", () => {
            const turtle = "turtle1";
            notation.notationEndHarmonics(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["end harmonics"]);
        });
    });

    describe("Articulation Controls", () => {
        it("should begin articulation", () => {
            const turtle = "turtle1";
            notation.notationBeginArticulation(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["begin articulation"]);
        });

        it("should end articulation", () => {
            const turtle = "turtle1";
            notation.notationEndArticulation(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["end articulation"]);
        });

        it("should begin crescendo", () => {
            const turtle = "turtle1";
            const factor = 2;
            notation.notationBeginCrescendo(turtle, factor);
            expect(notation._notationStaging[turtle]).toEqual(["begin crescendo"]);
        });

        it("should begin decrescendo", () => {
            const turtle = "turtle1";
            const factor = -2;
            notation.notationBeginCrescendo(turtle, factor);
            expect(notation._notationStaging[turtle]).toEqual(["begin decrescendo"]);
        });

        it("should end crescendo", () => {
            const turtle = "turtle1";
            const factor = 2;
            notation.notationEndCrescendo(turtle, factor);
            expect(notation._notationStaging[turtle]).toEqual(["end crescendo"]);
        });

        it("should end decrescendo", () => {
            const turtle = "turtle1";
            const factor = -2;
            notation.notationEndCrescendo(turtle, factor);
            expect(notation._notationStaging[turtle]).toEqual(["end decrescendo"]);
        });
    });

    describe("Slur and Tie Controls", () => {
        it("should begin slur", () => {
            const turtle = "turtle1";
            notation.notationBeginSlur(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["begin slur"]);
        });

        it("should end slur", () => {
            const turtle = "turtle1";
            notation.notationEndSlur(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["end slur"]);
        });

        it("should begin a repeat on both the note and drum staging", () => {
            const turtle = "turtle1";
            notation.notationBeginRepeat(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["begin repeat"]);
            expect(notation._notationDrumStaging[turtle]).toEqual(["begin repeat"]);
        });

        it("should begin a forever loop on both the note and drum staging", () => {
            const turtle = "turtle1";
            notation.notationBeginForever(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["begin forever"]);
            expect(notation._notationDrumStaging[turtle]).toEqual(["begin forever"]);
        });

        it("should insert tie", () => {
            const turtle = "turtle1";
            notation.notationInsertTie(turtle);
            expect(notation._notationStaging[turtle]).toEqual(["tie"]);
        });

        it.each([
            ["ties a drum", ["snare drum"], true],
            ["doesn't tie the rest of a note without a drum", [], false],
            ["doesn't tie the rest of a noise", ["noise1"], false]
        ])("%s on the drum staff", (_name, drum, isTied) => {
            const turtle = "turtle1";
            notation.doUpdateNotation(["C4"], 2, turtle, false, drum);
            notation.notationInsertDrumTie(turtle);
            notation.doUpdateNotation(["C4"], 8, turtle, false, drum, true);
            expect(notation._notationDrumStaging[turtle].indexOf("tie")).toBe(isTied ? 1 : -1);
            expect(notation._notationDrumStaging[turtle]).toHaveLength(isTied ? 3 : 2);
        });

        it("should remove tie", () => {
            const turtle = "turtle1";
            // Add an element first so we can pop it
            notation._notationStaging[turtle].push("some element");
            const initialLength = notation._notationStaging[turtle].length;
            notation.notationRemoveTie(turtle);
            expect(notation._notationStaging[turtle].length).toBe(initialLength - 1);
            expect(notation._pickupPoint[turtle]).toBeNull();
        });
    });

    describe("setStagingAside and restoreStaging", () => {
        it("should drop everything notated in between", () => {
            const turtle = "turtle1";
            notation.notationPickup(turtle, 1 / 4);
            notation.notationMarkup(turtle, "kept");

            const saved = notation.setStagingAside(turtle);
            notation.notationMarkup(turtle, "dropped");
            notation.notationMeter(turtle, 3, 4);
            notation.doUpdateNotation(["C4"], 4, turtle, -1, ["kick drum"]);
            notation.restoreStaging(turtle, saved);

            expect(notation.notationStaging[turtle]).toEqual(["pickup", 4]);
            expect(notation.notationDrumStaging[turtle]).toEqual([]);
            expect(notation._markup[turtle]).toEqual(["kept"]);
            expect(notation.pickupPOW2[turtle]).toBe(true);
            expect(notation.pickupPoint[turtle]).toBe(0);
        });

        it("should start the turtle empty, so removing a tie cannot reach an earlier note", () => {
            const turtle = "turtle1";
            notation.doUpdateNotation(["C4"], 4, turtle, -1, []);

            const saved = notation.setStagingAside(turtle);
            expect(notation.notationStaging[turtle]).toEqual([]);
            notation.notationRemoveTie(turtle);
            notation.restoreStaging(turtle, saved);

            expect(notation.notationStaging[turtle]).toHaveLength(1);
        });

        it("should keep the last key and tempo, which still play after a count", () => {
            const turtle = "turtle1";
            notation.doUpdateNotation(["C4"], 4, turtle, -1, []);
            const before = notation.notationStaging[turtle].slice();
            notation.notationPickup(turtle, 1 / 4);

            const saved = notation.setStagingAside(turtle);
            notation.notationKey(turtle, "C", "major");
            notation.notationTempo(turtle, 90, 1 / 4);
            notation.notationMarkup(turtle, "key");
            notation.notationMeter(turtle, 3, 4);
            notation.doUpdateNotation(["G4"], 4, turtle, -1, []);
            notation.notationKey(turtle, "D", "major");
            notation.notationTempo(turtle, 140, 1 / 4);
            notation.restoreStaging(turtle, saved);

            expect(notation.notationStaging[turtle]).toEqual([
                ...before,
                "pickup",
                4,
                "key",
                "D",
                "major",
                "tempo",
                140,
                4
            ]);
            expect(notation.pickupPoint[turtle]).toBe(before.length);
        });

        it("should leave a turtle that had nothing notated without entries", () => {
            const saved = notation.setStagingAside("turtle2");
            notation.notationPickup("turtle2", 1 / 4);
            notation.restoreStaging("turtle2", saved);

            expect(notation.notationStaging).not.toHaveProperty("turtle2");
            expect(notation.notationDrumStaging).not.toHaveProperty("turtle2");
            expect(notation.pickupPOW2).not.toHaveProperty("turtle2");
            expect(notation.pickupPoint).not.toHaveProperty("turtle2");
        });
    });

    describe("collapseForeverLoops", () => {
        const note = pitch => [[pitch], 4, 0, null, 0, -1, false];
        const pass = [note("G4"), note("E4")];
        const passes = (count, notes = pass) =>
            Array.from({ length: count }, () => notes.map(entry => entry.slice())).flat();

        it("collapses a loop whose passes are all the same into a repeat with one pass", () => {
            const turtle = "turtle1";
            notation._notationStaging[turtle] = [note("C4"), "begin forever", ...passes(20)];
            notation._notationDrumStaging[turtle] = [note("C4"), "begin forever", ...passes(20)];

            notation.collapseForeverLoops();

            const expected = [note("C4"), "begin repeat", ...pass];
            expect(notation._notationStaging[turtle]).toEqual(expected);
            expect(notation._notationDrumStaging[turtle]).toEqual(expected);
        });

        it("keeps the passes written out inside a repeat when they change", () => {
            const turtle = "turtle1";
            const changing = Array.from({ length: 20 }, (_, i) => [note(`D${i}`)]);
            notation._notationStaging[turtle] = [note("C4"), "begin forever", ...changing.flat()];
            notation._notationDrumStaging[turtle] = [note("C4"), "begin forever", ...passes(20)];

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual([
                note("C4"),
                "begin repeat",
                ...changing.flat()
            ]);
            expect(notation._notationDrumStaging[turtle]).toEqual([
                note("C4"),
                "begin repeat",
                ...passes(20)
            ]);
        });

        it("keeps both staves written out inside a repeat when only the drum staff changes", () => {
            const turtle = "turtle1";
            const drums = Array.from({ length: 20 }, (_, i) => note(i % 2 ? "sn" : "bd"));
            notation._notationStaging[turtle] = ["begin forever", ...passes(20)];
            notation._notationDrumStaging[turtle] = ["begin forever", ...drums];

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual(["begin repeat", ...passes(20)]);
            expect(notation._notationDrumStaging[turtle]).toEqual(["begin repeat", ...drums]);
        });

        it("writes out every voice when one voice's forever loop changes", () => {
            const steady = Array.from({ length: 20 }, () => [note("C4")]).flat();
            const changing = Array.from({ length: 20 }, (_, i) => [note(`D${i}`)]).flat();
            notation._notationStaging["turtle1"] = ["begin forever", ...steady];
            notation._notationStaging["turtle2"] = ["begin forever", ...changing];

            notation.collapseForeverLoops();

            expect(notation._notationStaging["turtle1"]).toEqual(["begin repeat", ...steady]);
            expect(notation._notationStaging["turtle2"]).toEqual(["begin repeat", ...changing]);
        });

        it("ignores a marker that is only the text of a print block", () => {
            const turtle = "turtle1";
            const staged = ["markup", "begin forever", ...passes(20)];
            notation._notationStaging[turtle] = staged.slice();

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual(staged);
        });

        it("collapses identical passes that barlines split into tied pieces", () => {
            const turtle = "turtle1";
            const noteWith = (pitch, value, dots = 0) => [[pitch], value, dots, null, 0, -1, false];
            const dottedHalf = noteWith("G4", 2, 1);
            const passCycle = [
                dottedHalf,
                noteWith("G4", 4),
                "tie",
                noteWith("G4", 2),
                noteWith("G4", 2),
                "tie",
                noteWith("G4", 4),
                dottedHalf
            ];
            const staged = ["begin forever"];
            for (let i = 0; i < 5; i++) staged.push(...passCycle);
            notation._notationStaging[turtle] = staged;

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual(["begin repeat", dottedHalf]);
        });

        it("keeps enclosing clamp cleanup outside a collapsed loop", () => {
            const turtle = "turtle1";
            notation._notationStaging[turtle] = [
                "begin harmonics",
                "begin forever",
                ...passes(20),
                "end harmonics"
            ];
            notation._notationDrumStaging[turtle] = ["begin forever", ...passes(20)];

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual([
                "begin harmonics",
                "begin repeat",
                ...pass,
                "end harmonics"
            ]);
            expect(notation._notationDrumStaging[turtle]).toEqual(["begin repeat", ...pass]);
        });

        it("keeps cleanup outside changing passes", () => {
            const turtle = "turtle1";
            const changing = Array.from({ length: 20 }, (_, i) => note(`D${i}`));
            notation._notationStaging[turtle] = [
                "begin harmonics",
                "begin forever",
                ...changing,
                "end harmonics"
            ];

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual([
                "begin harmonics",
                "begin repeat",
                ...changing,
                "end harmonics"
            ]);
        });

        it("does not take a loop body's closing markers for cleanup", () => {
            const turtle = "turtle1";
            const slurred = ["begin slur", note("G4"), "end slur"];
            notation._notationStaging[turtle] = [
                "begin forever",
                ...Array.from({ length: 20 }, () => slurred).flat()
            ];

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual(["begin repeat", ...slurred]);
        });

        it("drops an outer forever marker and repeats the innermost loop", () => {
            const turtle = "turtle1";
            notation._notationStaging[turtle] = [
                "begin forever",
                note("C4"),
                "begin forever",
                ...passes(20, [note("D4")])
            ];
            notation._notationDrumStaging[turtle] = [];

            notation.collapseForeverLoops();

            expect(notation._notationStaging[turtle]).toEqual([
                note("C4"),
                "begin repeat",
                note("D4")
            ]);
        });
    });

    describe("respellChromaticNotes", () => {
        const note = pitch => [[pitch], 4, 0, null, 0, -1, false];
        const stage = entries => {
            notation.notationStaging = { turtle1: entries };
        };
        const pitches = () =>
            notation.notationStaging.turtle1
                .filter(Array.isArray)
                .map(entry => entry[0])
                .flat();

        it("spells a rising chromatic note with the letter of the scale note below", () => {
            stage(["key", "E", "major", note("D4"), note("D♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "D♯4"]);
        });

        it("keeps the natural letter above for a falling chromatic note", () => {
            stage(["key", "E", "major", note("D4"), note("C♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["D4", "C♯4"]);
        });

        it("uses the letter of the scale note above when falling in C major", () => {
            stage(["key", "C", "major", note("D♯4"), note("D4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["E♭4", "D4"]);
        });

        it("keeps the sharp spelling when rising in C major", () => {
            stage(["key", "C", "major", note("A♯3"), note("C4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["A♯3", "C4"]);
        });

        it("gives tied and repeated notes the same look-ahead", () => {
            stage(["key", "E", "major", note("D4"), "tie", note("D4"), note("D♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "C𝄪4", "D♯4"]);
        });

        it("keeps tied endpoints on one spelling across a key change", () => {
            stage([
                "key",
                "E",
                "major",
                note("D4"),
                "tie",
                "key",
                "C",
                "major",
                note("D4"),
                note("D♯4")
            ]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "C𝄪4", "D♯4"]);
        });

        it("keeps a tied group spelled as it began when a later key changes", () => {
            stage([
                "key",
                "C",
                "major",
                note("D4"),
                "tie",
                "key",
                "E",
                "major",
                note("D4"),
                note("D♯4")
            ]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["D4", "D4", "D♯4"]);
        });

        it("leaves notes with no following pitch unchanged", () => {
            stage(["key", "E", "major", note("D4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["D4"]);
        });

        it("leaves chords unchanged", () => {
            stage(["key", "E", "major", [["D4", "F4"], 4, 0, null, 0, -1, false], note("D♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["D4", "F4", "D♯4"]);
        });

        it("leaves scale notes unchanged even when enharmonically spelled", () => {
            stage(["key", "C", "major", note("B♯4"), note("C5")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["B♯4", "C5"]);
        });

        it("leaves notes needing a triple accidental alone", () => {
            stage(["key", "E", "major", note("D###4"), note("D♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["D###4", "D♯4"]);
        });

        it("leaves chromatic notes more than a half step from the next pitch unchanged", () => {
            stage([
                "key",
                "E",
                "major",
                note("D4"),
                note("E4"),
                "key",
                "C",
                "major",
                note("F♯4"),
                note("E4")
            ]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["D4", "E4", "F♯4", "E4"]);
        });

        it("uses the key in effect for each note", () => {
            stage([
                "key",
                "C",
                "major",
                note("F4"),
                note("F♯4"),
                "key",
                "G",
                "major",
                note("F4"),
                note("F♯4")
            ]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["F4", "G♭4", "E♯4", "F♯4"]);
        });

        it.each(["voice one", "one voice"])(
            "does not use a pitch beyond %s as the next target",
            marker => {
                stage(["key", "E", "major", note("D4"), marker, note("D♯4")]);
                notation.respellChromaticNotes();
                expect(pitches()).toEqual(["D4", "D♯4"]);
            }
        );

        it("does not treat printed voice-marker text as a voice boundary", () => {
            stage(["key", "E", "major", note("D4"), "markdown", "voice one", note("D♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "D♯4"]);
        });

        it("skips markup and tempo arguments when finding the next pitch", () => {
            stage([
                "key",
                "E",
                "major",
                note("D4"),
                "markup",
                "text",
                "tempo",
                120,
                4,
                note("D♯4")
            ]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "D♯4"]);
        });

        it("accepts a courtesy natural after the octave", () => {
            stage(["key", "E", "major", note("D4♮"), note("D♯4")]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "D♯4"]);
        });

        it("ignores directive arguments that spell a tie marker", () => {
            stage([
                "key",
                "E",
                "major",
                note("D4"),
                "markdown",
                "tie",
                "key",
                "C",
                "major",
                note("D4"),
                note("D♯4")
            ]);
            notation.respellChromaticNotes();
            expect(pitches()).toEqual(["C𝄪4", "D4", "D♯4"]);
        });

        it("does not respell in a non-12-EDO temperament", () => {
            const previousEDO = global.getCurrentEDO;
            global.getCurrentEDO = jest.fn(() => 31);
            notation.activity.logo.synth = { inTemperament: "equal31" };
            try {
                stage(["key", "E", "major", note("D4"), note("D♯4")]);
                notation.respellChromaticNotes();
                expect(pitches()).toEqual(["D4", "D♯4"]);
            } finally {
                global.getCurrentEDO = previousEDO;
                delete notation.activity.logo.synth;
            }
        });

        it("does not respell in a twelve-pitch non-EDO temperament", () => {
            notation.activity.logo.synth = { inTemperament: "just intonation" };
            try {
                stage(["key", "E", "major", note("D4"), note("D♯4")]);
                notation.respellChromaticNotes();
                expect(pitches()).toEqual(["D4", "D♯4"]);
            } finally {
                delete notation.activity.logo.synth;
            }
        });

        it("uses the tuning active when each note was staged", () => {
            notation.notationStaging = { turtle1: ["key", "E", "major"] };
            notation.activity.logo.synth = { inTemperament: "equal19" };
            notation.doUpdateNotation(["D4"], 4, "turtle1", false, "");
            notation.activity.logo.synth = { inTemperament: "equal" };
            notation.doUpdateNotation(["D♯4"], 4, "turtle1", false, "");
            try {
                notation.respellChromaticNotes();
                expect(pitches()).toEqual(["D4", "D♯4"]);
            } finally {
                delete notation.activity.logo.synth;
            }
        });

        it("respells notes staged under 12-EDO after the final tuning changes", () => {
            notation.notationStaging = { turtle1: ["key", "E", "major"] };
            notation.activity.logo.synth = { inTemperament: "equal" };
            notation.doUpdateNotation(["D4"], 4, "turtle1", false, "");
            notation.doUpdateNotation(["D♯4"], 4, "turtle1", false, "");
            notation.activity.logo.synth = { inTemperament: "equal19" };
            try {
                notation.respellChromaticNotes();
                expect(pitches()).toEqual(["C𝄪4", "D♯4"]);
            } finally {
                delete notation.activity.logo.synth;
            }
        });

        it("leaves the drum staff unchanged", () => {
            notation.notationStaging = { turtle1: ["key", "E", "major", note("D4"), note("D♯4")] };
            notation.notationDrumStaging = {
                turtle1: [[["sn"], 4, 0, null, 0, -1, false]]
            };
            notation.respellChromaticNotes();
            expect(notation.notationDrumStaging.turtle1[0][0]).toEqual(["sn"]);
        });
    });

    describe("Edge Cases", () => {
        it("should handle empty or invalid input for notationPickup", () => {
            const turtle = "turtle1";
            const factor = 0;
            notation.notationPickup(turtle, factor);
            expect(notation._notationStaging[turtle].length).toBe(0);
        });
    });
});
