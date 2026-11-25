/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Justin Charles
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

global.TextEncoder = require("util").TextEncoder;
global.TextDecoder = require("util").TextDecoder;

const utils = require("../../utils/utils.js");
global._ = utils._;
global.last = utils.last;

const musicUtils = require("../../utils/musicutils");
Object.assign(global, {
    pitchToNumber: musicUtils.pitchToNumber,
    getStepSizeUp: musicUtils.getStepSizeUp,
    getStepSizeDown: musicUtils.getStepSizeDown,
    calcOctave: musicUtils.calcOctave,
    getNote: musicUtils.getNote,
    nthDegreeToPitch: musicUtils.nthDegreeToPitch,
    keySignatureToMode: musicUtils.keySignatureToMode,
    frequencyToPitch: musicUtils.frequencyToPitch,
    pitchToFrequency: musicUtils.pitchToFrequency,
    numberToPitch: musicUtils.numberToPitch,
    ACCIDENTALNAMES: musicUtils.ACCIDENTALNAMES,
    ACCIDENTALVALUES: musicUtils.ACCIDENTALVALUES,
    NOTESFLAT: musicUtils.NOTESFLAT,
    NOTESSHARP: musicUtils.NOTESSHARP,
    NOTESTEP: musicUtils.NOTESTEP,
    MUSICALMODES: musicUtils.MUSICALMODES,
    SHARP: musicUtils.SHARP,
    FLAT: musicUtils.FLAT,
    getCurrentEDO: musicUtils.getCurrentEDO,
    getModeLength: musicUtils.getModeLength,
    noteToObj: musicUtils.noteToObj
});

global.NANERRORMSG = require("../../logo").NANERRORMSG;

const exp = require("../../../js/js-export/export");
global.MusicBlocks = exp.MusicBlocks;
global.Mouse = exp.Mouse;

global.Singer = {
    semitonesFromA4: require("../../turtle-singer").semitonesFromA4,
    processPitch: jest.fn(),
    addScalarTransposition: jest.fn().mockReturnValue(["C", 4]),
    calculateInvert: jest.fn().mockReturnValue(2)
};

const setupPitchActions = require("../PitchActions");

describe("Tests for Singer.PitchActions setup", () => {
    let activity, turtle, blkId;

    beforeEach(() => {
        // Add temperament globals only for this test
        global.isCustomTemperament = musicUtils.isCustomTemperament;
        global.isTrueEDO = musicUtils.isTrueEDO;
        global.TEMPERAMENT = musicUtils.TEMPERAMENT;
        global.getOctaveInterval = act =>
            musicUtils.getCurrentEDO(
                (act && act.logo && act.logo.synth && act.logo.synth.inTemperament) || "equal"
            );

        blkId = 1;
        turtle = {
            singer: {
                inNoteBlock: [],
                justCounting: [],
                lastNotePlayed: null,
                lastNoteOffsets: null,
                previousNotePlayed: null,
                inDefineMode: false,
                defineMode: [],
                pitchNumberOffset: 0,
                scalarTransposition: 0,
                transposition: 0,
                register: 0,
                scalarTranspositionValues: [],
                transpositionValues: [],
                transpositionRatios: [],
                invertList: [],
                keySignature: "C",
                currentOctave: 4
            }
        };
        activity = {
            turtles: { ithTurtle: () => turtle },
            blocks: { blockList: { [blkId]: {} } },
            logo: {
                inMatrix: false,
                inMusicKeyboard: false,
                inPitchDrumMatrix: false,
                inArpeggio: false,
                inLegoWidget: false,
                inPitchSlider: false,
                pitchBlocks: [],
                phraseMaker: {
                    addRowBlock: jest.fn(),
                    rowLabels: [],
                    rowArgs: []
                },
                legoWidget: {
                    addRowBlock: jest.fn(),
                    rowLabels: [],
                    rowArgs: []
                },
                pitchSlider: {},
                synth: { inTemperament: "equal", startingPitch: "A0" },
                runningLilypond: false,
                setDispatchBlock(name, t, l) {
                    /* record listener */
                },
                setTurtleListener() {
                    /* record cleanup */
                },
                stopTurtle: false,
                notation: { notationMarkup() {} }
            },
            errorMsg() {
                /* record error */
            }
        };
        setupPitchActions(activity);
        Singer.processPitch.mockImplementation(() => {});
        Singer.addScalarTransposition.mockReset();
        Singer.addScalarTransposition.mockReturnValue(["C", 4]);
    });

    afterEach(() => {
        // Clean up globals to prevent test pollution
        delete global.isCustomTemperament;
        delete global.isTrueEDO;
        delete global.TEMPERAMENT;
        delete global.getOctaveInterval;
    });

    test("playPitch → always calls processPitch", () => {
        const spy = jest.spyOn(Singer, "processPitch");
        Singer.PitchActions.playPitch("C", 4, 0, 0, blkId);
        expect(spy).toHaveBeenCalledWith(activity, "C", 4, 0, 0, blkId);
        spy.mockRestore();
    });

    describe("Tests for stepPitch", () => {
        afterEach(() => {
            jest.restoreAllMocks();
            activity.logo.inMusicKeyboard = false;
            activity.logo.inArpeggio = false;
        });

        test("non‑number value → error path", () => {
            Singer.PitchActions.stepPitch("foo", 0, blkId);
            expect(activity.logo.stopTurtle).toBe(true);
        });

        test("first‑call default assignment + justCounting branch", () => {
            turtle.singer.justCounting = [1];
            turtle.singer.lastNotePlayed = null;
            Singer.PitchActions.stepPitch(2, 0, blkId);
            expect(turtle.singer.lastNotePlayed[0]).toBe("G4");
        });

        test("in the Pitch-Drum Matrix, steps from the row before instead of G4", () => {
            activity.logo.inPitchDrumMatrix = true;
            turtle.singer.inNoteBlock = [];
            turtle.singer.lastNotePlayed = ["C4", 4];
            Singer.addScalarTransposition.mockClear();
            try {
                Singer.PitchActions.stepPitch(1, 0, blkId);
                expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                    activity.logo,
                    0,
                    "C",
                    4,
                    1
                );
            } finally {
                activity.logo.inPitchDrumMatrix = false;
            }
        });

        test("outside a widget or note, still starts from G4", () => {
            turtle.singer.inNoteBlock = [];
            turtle.singer.lastNotePlayed = ["C4", 4];
            Singer.addScalarTransposition.mockClear();
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "G", 4, 1);
        });

        test("inverted path", () => {
            turtle.singer.lastNotePlayed = ["A4", 4];
            turtle.singer.invertList = [["C", 4, "even"]];
            // delta_temp=3 makes transposition_temp = 2*3 = 6, distinguishable from 2/3.
            jest.spyOn(Singer, "calculateInvert").mockReturnValue(3);
            const spy = jest.spyOn(global, "getNote");
            Singer.PitchActions.stepPitch(3, 0, blkId);
            // getNote's 3rd argument is transposition_temp; only reached if the
            // inverted branch actually runs.
            expect(spy.mock.calls[0][2]).toBe(6);
        });

        // Regression coverage for #8189: closing a nested Invert block used to
        // unconditionally clear a separate `tur.singer.inverted` cache flag, even
        // while an outer Invert block was still open, causing stepPitch to skip
        // un-inverting when it shouldn't. That cache flag has since been removed
        // entirely — stepPitch now reads `invertList.length` directly — so these
        // tests assert the observable behavior stays correct across nesting.
        test("nested Invert: stepPitch still un-inverts after an inner Invert closes while an outer one remains open", () => {
            const callbacks = [];
            activity.logo.setTurtleListener = (_t, _n, cb) => callbacks.push(cb);

            Singer.PitchActions.invert("C", 4, "even", 0, "outerBlk");
            Singer.PitchActions.invert("C", 4, "even", 0, "innerBlk");
            expect(turtle.singer.invertList).toHaveLength(2);

            callbacks[1](); // inner Invert block's clamp closes
            expect(turtle.singer.invertList).toHaveLength(1); // outer still open

            turtle.singer.lastNotePlayed = ["A4", 4];
            Singer.calculateInvert.mockClear();
            Singer.PitchActions.stepPitch(3, 0, blkId);

            expect(Singer.calculateInvert).toHaveBeenCalled();
        });

        test("nested Invert: stepPitch stops un-inverting once every Invert block has closed", () => {
            const callbacks = [];
            activity.logo.setTurtleListener = (_t, _n, cb) => callbacks.push(cb);

            Singer.PitchActions.invert("C", 4, "even", 0, "outerBlk");
            Singer.PitchActions.invert("C", 4, "even", 0, "innerBlk");

            callbacks[1](); // inner closes
            callbacks[0](); // outer closes
            expect(turtle.singer.invertList).toHaveLength(0);

            turtle.singer.lastNotePlayed = ["A4", 4];
            Singer.calculateInvert.mockClear();
            Singer.PitchActions.stepPitch(3, 0, blkId);

            expect(Singer.calculateInvert).not.toHaveBeenCalled();
        });

        test("reset-to-default guard only fires when inMatrix, inMusicKeyboard, and inNoteBlock are all clear", () => {
            // inMatrix=true blocks the reset even though the other two terms are satisfied,
            // proving the guard is a genuine `&&` and not `||`/always-true.
            Singer.addScalarTransposition.mockClear();
            turtle.singer.lastNotePlayed = ["A4", 4];
            activity.logo.inMatrix = true;
            activity.logo.inMusicKeyboard = false;
            turtle.singer.inNoteBlock = [];
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "A", 4, 1);
        });

        test("reset-to-default guard fires even when lastNotePlayed was not null", () => {
            Singer.addScalarTransposition.mockClear();
            turtle.singer.lastNotePlayed = ["A4", 4];
            activity.logo.inMatrix = false;
            activity.logo.inMusicKeyboard = false;
            turtle.singer.inNoteBlock = [];
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "G", 4, 1);
        });

        test("justCounting guard requires BOTH justCounting non-empty AND lastNotePlayed null", () => {
            // justCounting non-empty but lastNotePlayed already set → guard must stay false.
            turtle.singer.justCounting = [1];
            turtle.singer.lastNotePlayed = ["A4", 4];
            turtle.singer.previousNotePlayed = ["X9", 9];
            Singer.PitchActions.stepPitch(2, 0, blkId);
            expect(turtle.singer.previousNotePlayed).toEqual(["X9", 9]);
        });

        test("justCounting guard: empty justCounting does not satisfy the length check", () => {
            // inMatrix=true blocks the earlier reset-to-G4 guard so lastNotePlayed stays
            // genuinely null here, isolating the justCounting.length check itself.
            activity.logo.inMatrix = true;
            turtle.singer.justCounting = [];
            turtle.singer.lastNotePlayed = null;
            turtle.singer.previousNotePlayed = ["X9", 9];
            Singer.PitchActions.stepPitch(2, 0, blkId);
            expect(turtle.singer.previousNotePlayed).toEqual(["X9", 9]);
        });

        test("non-numeric lastNotePlayed is parsed into pitch name and octave correctly", () => {
            Singer.addScalarTransposition.mockClear();
            turtle.singer.lastNotePlayed = ["F#4", 4];
            activity.logo.inMatrix = true; // avoid the reset-to-G4 guard
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                activity.logo,
                0,
                "F#",
                4,
                1
            );

            // Multi-digit octave (e.g. 10)
            Singer.addScalarTransposition.mockClear();
            turtle.singer.lastNotePlayed = ["C10", 4];
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                activity.logo,
                0,
                "C",
                10,
                1
            );

            // Multi-digit octave with accidental
            Singer.addScalarTransposition.mockClear();
            turtle.singer.lastNotePlayed = ["F#10", 4];
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                activity.logo,
                0,
                "F#",
                10,
                1
            );

            // Negative octave
            Singer.addScalarTransposition.mockClear();
            turtle.singer.lastNotePlayed = ["D-1", 4];
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                activity.logo,
                0,
                "D",
                -1,
                1
            );
        });

        test("stepPitch handles numeric‑frequency lastNotePlayed branch", () => {
            turtle.singer.lastNotePlayed = [440];
            turtle.singer.inNoteBlock = [];
            activity.logo.inMatrix = false;
            activity.logo.inMusicKeyboard = false;
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Array.isArray(turtle.singer.lastNotePlayed)).toBe(true);
            expect(typeof turtle.singer.lastNotePlayed[0]).toBe("string");
        });

        test("justCounting with null previous/last sets both to G4", () => {
            turtle.singer.justCounting = [0];
            turtle.singer.lastNotePlayed = null;
            turtle.singer.previousNotePlayed = null;
            turtle.singer.inNoteBlock = [1];
            Singer.PitchActions.stepPitch(2, 0, blkId);
            expect(turtle.singer.previousNotePlayed).toEqual(["G4", 4]);
            expect(turtle.singer.lastNotePlayed).toEqual(["G4", 4]);
        });

        test("when lastNotePlayed=null but inNoteBlock nonempty → fourth‐if sets default", () => {
            turtle.singer.lastNotePlayed = null;
            turtle.singer.inNoteBlock = [1];
            activity.logo.inMatrix = false;
            activity.logo.inMusicKeyboard = false;
            turtle.singer.justCounting = [];
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(turtle.singer.lastNotePlayed).toEqual(["G4", 4]);
        });

        test("numeric lastNotePlayed → frequencyToPitch branch", () => {
            turtle.singer.lastNotePlayed = [440];
            turtle.singer.inNoteBlock = [1];
            activity.logo.inMatrix = false;
            activity.logo.inMusicKeyboard = false;
            const spy = jest.spyOn(global, "frequencyToPitch");
            Singer.PitchActions.stepPitch(2, 0, blkId);
            expect(spy).toHaveBeenCalledWith(440);
        });

        test("in the Arpeggio widget, steps from the row before instead of G4", () => {
            activity.logo.inArpeggio = true;
            turtle.singer.inNoteBlock = [];
            turtle.singer.lastNotePlayed = ["E4", 4];
            Singer.addScalarTransposition.mockClear();
            Singer.PitchActions.stepPitch(1, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "E", 4, 1);
        });

        test("un-transposes semitone transposition before applying scalar step", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = -2;
            turtle.singer.lastNotePlayed = ["F4", 4]; // e.g. G4 transposed by -2
            const spyGetNote = jest.spyOn(global, "getNote").mockReturnValue(["G", 4]);
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);

            Singer.PitchActions.stepPitch(2, 0, blkId);

            // getNote should be called with -transposition = +2 to recover base pitch
            expect(spyGetNote).toHaveBeenCalledWith(
                "F",
                4,
                2,
                turtle.singer.keySignature,
                turtle.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            // Singer.addScalarTransposition should be called with un-transposed note "G4"
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "G", 4, 2);
        });

        test("un-transposes semitone transposition using real getNote and asserts resulting un-transposed pitch", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 2;
            turtle.singer.lastNoteTransposition = 2;
            turtle.singer.lastNotePlayed = ["F#4", 4];
            turtle.singer.keySignature = "C";

            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockImplementation((logo, tur, pitch, oct, val) => [
                pitch,
                oct
            ]);

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // Real getNote un-transposes F#4 by -2 semitones to E4 in C major
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "E", 4, 1);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "E", 4, 0, 0, blkId);
        });

        test("does not un-transpose when previous note was played outside transpose block", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.lastNotePlayed = ["C4", 4];
            turtle.singer.lastNoteTransposition = 0; // played outside clamp
            turtle.singer.transposition = 2; // currently inside transpose +2
            turtle.singer.keySignature = "C";

            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockImplementation((logo, tur, pitch, oct, val) => {
                if (pitch === "C" && oct === 4 && val === 1) return ["D", 4];
                return [pitch, oct];
            });

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // Must step from C4, NOT un-transposed to Bb3
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "C", 4, 1);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "D", 4, 0, 0, blkId);
        });

        test("un-transposes when stepping outside transpose block after note was played inside", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.lastNotePlayed = ["E4", 4]; // D4 transposed by +2 inside clamp
            turtle.singer.lastNoteTransposition = 2;
            turtle.singer.transposition = 0; // exited clamp

            const spyGetNote = jest.spyOn(global, "getNote").mockReturnValue(["D", 4]);
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockReturnValue(["E", 4]);

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // Should un-transpose by -lastNoteTransposition (-2)
            expect(spyGetNote).toHaveBeenCalledWith(
                "E",
                4,
                -2,
                turtle.singer.keySignature,
                turtle.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "D", 4, 1);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "E", 4, 0, 0, blkId);
        });

        test("un-transposes scalarTransposition before applying scalar step", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.scalarTransposition = 2;
            turtle.singer.lastNotePlayed = ["E4", 4]; // e.g. C4 scalar stepped by 2
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition
                .mockReturnValueOnce(["C", 4]) // un-step by -2
                .mockReturnValueOnce(["D", 4]); // step by 1

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // First call un-steps scalar transposition (-2)
            expect(Singer.addScalarTransposition).toHaveBeenNthCalledWith(
                1,
                activity.logo,
                0,
                "E",
                4,
                -2
            );
            // Second call steps by value (1) from un-stepped note "C4"
            expect(Singer.addScalarTransposition).toHaveBeenNthCalledWith(
                2,
                activity.logo,
                0,
                "C",
                4,
                1
            );
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "D", 4, 0, 0, blkId);
        });

        test("reverses both semitone and scalar transpositions when active together", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 2;
            turtle.singer.lastNoteTransposition = 2;
            turtle.singer.scalarTransposition = 1;
            turtle.singer.lastNoteScalarTransposition = 1;
            turtle.singer.lastNotePlayed = ["F#4", 4];

            const spyGetNote = jest.spyOn(global, "getNote").mockReturnValue(["E", 4]);
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition
                .mockReturnValueOnce(["D", 4]) // un-step scalar by -1 from E4
                .mockReturnValueOnce(["E", 4]); // step by 1 from D4

            Singer.PitchActions.stepPitch(1, 0, blkId);

            expect(spyGetNote).toHaveBeenCalledWith(
                "F#",
                4,
                -2,
                turtle.singer.keySignature,
                turtle.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            expect(Singer.addScalarTransposition).toHaveBeenNthCalledWith(
                1,
                activity.logo,
                0,
                "E",
                4,
                -1
            );
            expect(Singer.addScalarTransposition).toHaveBeenNthCalledWith(
                2,
                activity.logo,
                0,
                "D",
                4,
                1
            );
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "E", 4, 0, 0, blkId);
        });

        test("un-transposes semitone transposition before un-inverting invertList", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = -2;
            turtle.singer.invertList = [["C", 4, "even"]];
            turtle.singer.lastNotePlayed = ["F4", 4];

            const callOrder = [];
            const spyGetNote = jest
                .spyOn(global, "getNote")
                .mockImplementation((pitch, oct, trans) => {
                    callOrder.push({ fn: "getNote", trans });
                    return [pitch, oct];
                });
            Singer.calculateInvert.mockImplementation(() => {
                callOrder.push({ fn: "calculateInvert" });
                return 2;
            });
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // First getNote un-transposes -(-2) = 2
            expect(callOrder[0]).toEqual({ fn: "getNote", trans: 2 });
            // Then calculateInvert runs
            expect(callOrder[1]).toEqual({ fn: "calculateInvert" });
            // Then getNote un-inverts with 2 * delta = 4
            expect(callOrder[2]).toEqual({ fn: "getNote", trans: 4 });
        });

        test("scalar un-transposition combines with invertList in correct order", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 2;
            turtle.singer.lastNoteTransposition = 2;
            turtle.singer.invertList = [["C", 4, "even"]];
            turtle.singer.scalarTransposition = 1;
            turtle.singer.lastNoteScalarTransposition = 1;
            turtle.singer.lastNotePlayed = ["F#4", 4];

            const operations = [];
            const spyGetNote = jest
                .spyOn(global, "getNote")
                .mockImplementation((pitch, oct, trans) => {
                    operations.push({ op: "getNote", trans });
                    return [pitch, oct];
                });
            Singer.calculateInvert.mockImplementation(() => {
                operations.push({ op: "calculateInvert" });
                return 1;
            });
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockImplementation((logo, tur, pitch, oct, val) => {
                operations.push({ op: "addScalarTransposition", val });
                return [pitch, oct];
            });

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // Expected pipeline order:
            // 1. getNote with -2 (un-transpose semitone)
            // 2. calculateInvert & getNote with 2*delta = 2 (un-invert)
            // 3. addScalarTransposition with -1 (un-step scalar)
            // 4. addScalarTransposition with 1 (apply step value)
            expect(operations).toEqual([
                { op: "getNote", trans: -2 },
                { op: "calculateInvert" },
                { op: "getNote", trans: 2 },
                { op: "addScalarTransposition", val: -1 },
                { op: "addScalarTransposition", val: 1 }
            ]);
        });

        test("un-transposes nonzero transposition when lastNotePlayed is a numeric frequency", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 2;
            turtle.singer.lastNoteTransposition = 2;
            turtle.singer.lastNotePlayed = [440]; // 440 Hz -> A4

            const spyGetNote = jest.spyOn(global, "getNote").mockReturnValue(["G", 4]);
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            Singer.addScalarTransposition.mockReturnValue(["A", 4]);

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // frequencyToPitch(440) -> A4; un-transpose by -2
            expect(spyGetNote).toHaveBeenCalledWith(
                "A",
                4,
                -2,
                turtle.singer.keySignature,
                turtle.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "G", 4, 1);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "A", 4, 0, 0, blkId);
        });

        test("consecutive stepPitch calls under semitone transposition do not compound pitch drift", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 2;
            turtle.singer.keySignature = "C";

            // Step 1: from initial C4 (played outside clamp, lastNoteTransposition = 0)
            turtle.singer.lastNotePlayed = ["C4", 4];
            turtle.singer.lastNoteTransposition = 0;

            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockImplementation((logo, tur, pitch, oct, val) => {
                const diatonicScale = ["C", "D", "E", "F", "G", "A", "B"];
                const idx = diatonicScale.indexOf(pitch);
                return [diatonicScale[(idx + val) % diatonicScale.length], oct];
            });

            Singer.PitchActions.stepPitch(1, 0, blkId);
            // Base note stepped from C4 -> D4 (not Bb3)
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "D", 4, 0, 0, blkId);

            // Step 2: note was played inside transpose 2 (sounds as E4 = D4 + 2 semitones)
            turtle.singer.lastNotePlayed = ["E4", 4];
            turtle.singer.lastNoteTransposition = 2;

            Singer.PitchActions.stepPitch(1, 0, blkId);
            // E4 un-transposes by -2 to D4, then steps up 1 to E4
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "E", 4, 0, 0, blkId);

            // Step 3: note was played inside transpose 2 (sounds as F#4 = E4 + 2 semitones)
            turtle.singer.lastNotePlayed = ["F#4", 4];
            turtle.singer.lastNoteTransposition = 2;

            Singer.PitchActions.stepPitch(1, 0, blkId);
            // F#4 un-transposes by -2 to E4, then steps up 1 to F4
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "F", 4, 0, 0, blkId);

            // Each step advanced by exactly 1 diatonic degree without compounding (+2, +4, +6)
            expect(Singer.processPitch).toHaveBeenCalledTimes(3);
        });

        test("consecutive stepPitch calls under scalar transposition do not compound scalar steps", () => {
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 0;
            turtle.singer.scalarTransposition = 1;
            turtle.singer.keySignature = "C";

            // Step 1: from initial C4 (played outside clamp, lastNoteScalarTransposition = 0)
            turtle.singer.lastNotePlayed = ["C4", 4];
            turtle.singer.lastNoteScalarTransposition = 0;

            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockImplementation((logo, tur, pitch, oct, val) => {
                const diatonicScale = ["C", "D", "E", "F", "G", "A", "B"];
                let idx = diatonicScale.indexOf(pitch);
                let nextIdx = (idx + val) % diatonicScale.length;
                if (nextIdx < 0) nextIdx += diatonicScale.length;
                return [diatonicScale[nextIdx], oct];
            });

            Singer.PitchActions.stepPitch(1, 0, blkId);
            // Step 1 advances from C4 to D4
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "D", 4, 0, 0, blkId);

            // Step 2: note was played with scalarTransposition = 1 (sounds as E4 = D4 + 1 scalar step)
            turtle.singer.lastNotePlayed = ["E4", 4];
            turtle.singer.lastNoteScalarTransposition = 1;

            Singer.PitchActions.stepPitch(1, 0, blkId);
            // E4 un-steps by -1 to D4, then steps by 1 to E4
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "E", 4, 0, 0, blkId);

            // Step 3: note was played with scalarTransposition = 1 (sounds as F4 = E4 + 1 scalar step)
            turtle.singer.lastNotePlayed = ["F4", 4];
            turtle.singer.lastNoteScalarTransposition = 1;

            Singer.PitchActions.stepPitch(1, 0, blkId);
            // F4 un-steps by -1 to E4, then steps by 1 to F4
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "F", 4, 0, 0, blkId);

            expect(Singer.processPitch).toHaveBeenCalledTimes(3);
        });

        test("Music Keyboard with transposed lastNotePlayed steps from correct base pitch", () => {
            activity.logo.inMusicKeyboard = true;
            turtle.singer.transposition = 2;
            turtle.singer.keySignature = "C";
            // In C major: C4 transposed by +2 semitones was recorded as D4
            turtle.singer.lastNotePlayed = ["D4", 4];
            turtle.singer.lastNoteTransposition = 2;

            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockImplementation((logo, tur, pitch, oct, val) => {
                if (pitch === "C" && val === 1) return ["D", 4];
                return [pitch, oct];
            });

            Singer.PitchActions.stepPitch(1, 0, blkId);

            // D4 un-transposes by -2 back to C4, then steps by 1 to D4
            expect(Singer.processPitch).toHaveBeenLastCalledWith(activity, "D", 4, 0, 0, blkId);
        });

        test("undoes active semitone transposition before stepping so stepPitch does not double-transpose", () => {
            Singer.addScalarTransposition.mockClear();
            Singer.processPitch.mockClear();
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = -2;
            // Previous note C4 transposed down by -2 semitones played as A#3 / Bb3
            turtle.singer.lastNotePlayed = ["A#3", 4];

            Singer.PitchActions.stepPitch(2, 0, blkId);

            // Undoing -2 semitones recovers C4 before stepping by +2 scale steps
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "C", 4, 2);
            expect(Singer.processPitch).toHaveBeenCalledTimes(1);
        });

        test("undoes active scalar transposition before stepping so stepPitch does not double-step", () => {
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition
                .mockReturnValueOnce(["C", 4]) // undo scalarTransposition = -2 from A3
                .mockReturnValueOnce(["E", 4]); // stepPitch(+2) from C4
            Singer.processPitch.mockClear();
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 0;
            turtle.singer.scalarTransposition = -2;
            turtle.singer.lastNotePlayed = ["A3", 4];

            Singer.PitchActions.stepPitch(2, 0, blkId);

            expect(Singer.addScalarTransposition).toHaveBeenNthCalledWith(
                1,
                activity.logo,
                0,
                "A",
                3,
                2
            );
            expect(Singer.addScalarTransposition).toHaveBeenNthCalledWith(
                2,
                activity.logo,
                0,
                "C",
                4,
                2
            );
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "E", 4, 0, 0, blkId);

            // Restore default mock behavior for subsequent tests
            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
        });

        test.each([
            [1, "C5"],
            [-1, "C3"]
        ])(
            "undoes nonzero register=%i (%s -> C4) before stepping",
            (registerValue, recordedPitch) => {
                Singer.addScalarTransposition.mockReset();
                Singer.addScalarTransposition.mockReturnValueOnce(["E", 4]);
                Singer.processPitch.mockClear();
                turtle.singer.inNoteBlock = [1];
                turtle.singer.register = registerValue;
                turtle.singer.lastNotePlayed = [recordedPitch, 4];

                Singer.PitchActions.stepPitch(2, 0, blkId);

                expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                    activity.logo,
                    0,
                    "C",
                    4,
                    2
                );
                expect(Singer.processPitch).toHaveBeenCalledWith(activity, "E", 4, 0, 0, blkId);

                Singer.addScalarTransposition.mockReturnValue(["C", 4]);
            }
        );

        test("uses offsets recorded on lastNotePlayed when register changes between notes", () => {
            // Case 1: Note recorded at register 0, then register changes to 1 before stepPitch(0).
            // stepPitch must NOT subtract the new register 1 from C4; processPitch applies register 1 -> C5.
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockImplementation((_logo, _t, note, octave) => [
                note,
                octave
            ]);
            Singer.processPitch.mockClear();
            turtle.singer.inNoteBlock = [1];
            turtle.singer.register = 1;
            turtle.singer.lastNotePlayed = ["C4", 4];
            turtle.singer.lastNoteOffsets = {
                note: "C4",
                transposition: 0,
                register: 0,
                octaveInterval: 12,
                scalarTransposition: 0,
                temperament: "equal"
            };

            Singer.PitchActions.stepPitch(0, 0, blkId);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "C", 4, 0, 0, blkId);

            // Case 2: Note recorded at register 1 (C5), then register exits to 0 before stepPitch(2).
            // stepPitch must undo recorded register 1 (C5 -> C4) before stepping +2 to E4.
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValueOnce(["E", 4]);
            Singer.processPitch.mockClear();
            turtle.singer.register = 0;
            turtle.singer.lastNotePlayed = ["C5", 4];
            turtle.singer.lastNoteOffsets = {
                note: "C5",
                transposition: 0,
                register: 1,
                octaveInterval: 12,
                scalarTransposition: 0,
                temperament: "equal"
            };

            Singer.PitchActions.stepPitch(2, 0, blkId);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "C", 4, 2);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "E", 4, 0, 0, blkId);

            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
        });

        test("negates resolved EDO displacement in 19-EDO so asymmetric rounding does not drift", () => {
            activity.logo.synth.inTemperament = "equal19";
            const forward = musicUtils.getNote("C", 4, 6, "C", false, null, undefined, "equal19");
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockImplementation((_logo, _t, note, octave) => [
                note,
                octave
            ]);
            Singer.processPitch.mockClear();
            turtle.singer.inNoteBlock = [1];
            turtle.singer.transposition = 6;
            turtle.singer.lastNotePlayed = [forward[0] + forward[1], 4];

            Singer.PitchActions.stepPitch(0, 0, blkId);

            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "C", 4, 0);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "C", 4, 0, 0, blkId);

            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
        });

        test("restores recorded preScalar pitch instead of negating scalarTransposition when available", () => {
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockReturnValueOnce(["C", 4]);
            Singer.processPitch.mockClear();
            turtle.singer.inNoteBlock = [1];
            turtle.singer.scalarTransposition = 1;
            turtle.singer.lastNotePlayed = ["D4", 4];
            turtle.singer.lastNoteOffsets = {
                note: "D4",
                transposition: 0,
                register: 0,
                octaveInterval: 12,
                scalarTransposition: 1,
                temperament: "equal",
                preScalar: ["C♯", 4],
                postScalar: "D4"
            };

            Singer.PitchActions.stepPitch(-1, 0, blkId);

            // Should step -1 directly from restored preScalar C♯4 without calling addScalarTransposition(..., -1)
            expect(Singer.addScalarTransposition).toHaveBeenCalledTimes(1);
            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(
                activity.logo,
                0,
                "C♯",
                4,
                -1
            );
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "C", 4, 0, 0, blkId);

            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
        });

        test("uses lastNoteRegister fallback when lastNoteOffsets is absent and register changed", () => {
            Singer.addScalarTransposition.mockReset();
            Singer.addScalarTransposition.mockImplementation((_logo, _t, note, octave) => [
                note,
                octave
            ]);
            Singer.processPitch.mockClear();
            turtle.singer.inNoteBlock = [1];
            turtle.singer.register = 1;
            turtle.singer.lastNoteRegister = 0;
            turtle.singer.lastNotePlayed = ["C4", 4];

            Singer.PitchActions.stepPitch(0, 0, blkId);

            expect(Singer.addScalarTransposition).toHaveBeenCalledWith(activity.logo, 0, "C", 4, 0);
            expect(Singer.processPitch).toHaveBeenCalledWith(activity, "C", 4, 0, 0, blkId);

            Singer.addScalarTransposition.mockReturnValue(["C", 4]);
        });
    });

    describe("Tests for playNthModalPitch", () => {
        test("float rounding + negative arg + FLAT/SHARP adjustments", () => {
            turtle.singer.lastNotePlayed = ["C4", 4];
            global.keySignatureToMode = () => ["Db", "minor"];
            Singer.PitchActions.playNthModalPitch(-2.7, 3.1, 0, blkId);
        });

        test("playNthModalPitch covers SHARP adjustment branch", () => {
            global.keySignatureToMode = () => ["F#", "minor"];
            expect(() => {
                Singer.PitchActions.playNthModalPitch(5.2, 3, 0, blkId);
            }).not.toThrow();
        });

        // These use the real musicUtils.keySignatureToMode, not the per-test override used
        // above. Octave numbers change at C, as in the examples at the top of
        // playNthModalPitch: (-1, 4) --> ti 3, (7, 4) --> do 5.
        test("C major: exact scale-degree and octave-crossing boundaries", () => {
            global.keySignatureToMode = musicUtils.keySignatureToMode;
            turtle.singer.keySignature = "C major";
            const spy = jest.spyOn(Singer, "processPitch");
            const cases = [
                { number: 0, expected: ["C", 4] }, // identity: deltaOctave=0, deltaSemi=0
                { number: 7, expected: ["C", 5] }, // one full octave up (modeLength=7)
                { number: -1, expected: ["B", 3] }, // isNegativeArg branch, one step below C4
                { number: -7, expected: ["C", 3] } // one full octave down
            ];
            for (const { number, expected } of cases) {
                spy.mockClear();
                Singer.PitchActions.playNthModalPitch(number, 4, 0, blkId);
                expect([spy.mock.calls[0][1], spy.mock.calls[0][2]]).toEqual(expected);
            }
            spy.mockRestore();
        });

        test("G major: the octave goes up at C, not at the first step above the key note", () => {
            global.keySignatureToMode = musicUtils.keySignatureToMode;
            turtle.singer.keySignature = "G major";
            const spy = jest.spyOn(Singer, "processPitch");
            Singer.PitchActions.playNthModalPitch(1, 4, 0, blkId);
            expect([spy.mock.calls[0][1], spy.mock.calls[0][2]]).toEqual(["A", 4]);
            spy.mockRestore();
        });

        test.each([
            ["C major", [0, 1, 2, 3, 4, 5, 6, 7], "C4 D4 E4 F4 G4 A4 B4 C5"],
            ["C major", [0, -1, -2, -3, -4, -5, -6, -7], "C4 B3 A3 G3 F3 E3 D3 C3"],
            ["G major", [0, 1, 2, 3, 4, 5, 6, 7], "G4 A4 B4 C5 D5 E5 F#5 G5"],
            ["D major", [0, 1, 2, 3, 4, 5, 6, 7], "D4 E4 F#4 G4 A4 B4 C#5 D5"],
            ["F major", [0, 1, 2, 3, 4, 5, 6, 7], "F4 G4 A4 Bb4 C5 D5 E5 F5"],
            ["A minor", [0, 1, 2, 3, 4, 5, 6, 7], "A4 B4 C5 D5 E5 F5 G5 A5"],
            ["A minor", [0, -1, -2, -7], "A4 G4 F4 A3"],
            // B♯ and E♯ are written in the octave of their letter, so B♯4 sounds as C5.
            ["G♯ major pentatonic", [0, 1, 2, 3, 4, 5], "G#4 A#4 B#4 D#5 E#5 G#5"],
            // C♭5 sounds as B4: the note after A♭4, not an octave below it.
            ["D♭ minor pentatonic", [0, 1, 2, 3, 4, 5], "Db4 Fb4 Gb4 Ab4 Cb5 Db5"],
            ["C♭ major", [0, 1, 2, 7, -1], "Cb4 Db4 Eb4 Cb5 Bb3"],
            // C♭ and B♯ are written in the octave of their letter (#11198).
            ["G♭ major", [0, 1, 2, 3, 4, 7], "Gb4 Ab4 Bb4 Cb5 Db5 Gb5"],
            ["G♭ major", [0, -3, -4, -7], "Gb4 Db4 Cb4 Gb3"],
            ["C♯ major", [0, 5, 6, 7], "C#4 A#4 B#4 C#5"],
            ["C♯ major", [0, -1, -7], "C#4 B#3 C#3"]
        ])("%s scale in octave 4, degrees %j, plays %s", (keySignature, degrees, expected) => {
            global.keySignatureToMode = musicUtils.keySignatureToMode;
            turtle.singer.keySignature = keySignature;
            const spy = jest.spyOn(Singer, "processPitch");
            const played = degrees.map(number => {
                spy.mockClear();
                Singer.PitchActions.playNthModalPitch(number, 4, 0, blkId);
                const [, note, octave] = spy.mock.calls[0];
                return note.replace(SHARP, "#").replace(FLAT, "b") + octave;
            });
            expect(played.join(" ")).toBe(expected);
            spy.mockRestore();
        });
    });

    describe("playNthModalPitch outside 12 EDO and across octaves", () => {
        const play = (keySignature, temperament, degrees) => {
            global.keySignatureToMode = musicUtils.keySignatureToMode;
            // getModeLength reads the EDO from the global activity.
            global.globalActivity = activity;
            activity.logo.synth.inTemperament = temperament;
            turtle.singer.keySignature = keySignature;
            const spy = jest.spyOn(Singer, "processPitch");
            const played = degrees.map(number => {
                spy.mockClear();
                Singer.PitchActions.playNthModalPitch(number, 4, 0, blkId);
                const [, note, octave] = spy.mock.calls[0];
                return [note, octave];
            });
            spy.mockRestore();
            delete global.globalActivity;
            activity.logo.synth.inTemperament = "equal";
            return played;
        };

        test.each([
            [[-2, -1, 0], "B♯3 C♭4 C4"],
            [[29, 30, 31], "B♯4 C♭5 C5"]
        ])(
            "31 EDO C custom degrees %j approach C through C♭ in the same octave",
            (steps, expected) => {
                const played = play("C custom", "equal31", steps);
                expect(played.map(([note, octave]) => note + octave).join(" ")).toBe(expected);
            }
        );

        const degrees = Array.from({ length: 33 }, (_, i) => i - 16);
        test.each([
            ["equal", "G♭ major"],
            ["equal", "C♯ major"],
            ["equal", "D♭ minor"],
            ["equal", "C♭ major"],
            ["equal", "C♯ chromatic"],
            ["equal", "G♯ major pentatonic"],
            ["equal31", "G♭ major"],
            ["equal31", "C♯ major"],
            ["equal31", "C♭ major"],
            ["equal31", "D♭ minor"],
            ["equal31", "A♭ harmonic minor"],
            ["equal31", "C custom"],
            ["equal19", "G♭ major"],
            ["equal19", "C♯ major"]
        ])("%s %s rises at every step from degree -16 to 16", (temperament, keySignature) => {
            const played = play(keySignature, temperament, degrees).map(([note, octave]) => ({
                name: note + octave,
                number: musicUtils.pitchToNumber(note, octave, keySignature, temperament)
            }));
            const drops = [];
            played.forEach(({ name, number }, i) => {
                if (!Number.isFinite(number)) {
                    drops.push(`${degrees[i]}: ${name} is not a valid pitch`);
                } else if (i > 0 && number <= played[i - 1].number) {
                    drops.push(`${degrees[i]}: ${played[i - 1].name} -> ${name}`);
                }
            });
            expect(drops).toEqual([]);
        });
    });

    describe("Tests for playPitchNumber", () => {
        test("defineMode push", () => {
            turtle.singer.inDefineMode = true;
            Singer.PitchActions.playPitchNumber(7, 0, blkId);
            expect(turtle.singer.defineMode).toContain(7);
        });

        test("customTemperament error + else real play", () => {
            turtle.singer.inDefineMode = false;
            jest.spyOn(isCustomTemperament, "bind").mockReturnValue(true);
            Singer.PitchActions.playPitchNumber(5, 0, blkId);
            jest.spyOn(Singer, "processPitch");
            jest.spyOn(isCustomTemperament, "bind").mockReturnValue(false);
            Singer.PitchActions.playPitchNumber(5, 0, blkId);
            expect(Singer.processPitch).toHaveBeenCalled();
        });

        test("errorMsg called with correct localized string on custom temperament + nonzero transposition", () => {
            turtle.singer.inDefineMode = false;
            turtle.singer.scalarTransposition = 1;
            turtle.singer.transposition = 0;
            global.isCustomTemperament = () => true;
            const expected = _(
                "Scalar transpositions are equal to Semitone transpositions for custom temperament."
            );
            const spyErr = jest.spyOn(activity, "errorMsg");
            Singer.PitchActions.playPitchNumber(5, 0, blkId);
            expect(spyErr).toHaveBeenCalledWith(expected);
            spyErr.mockRestore();
        });

        test("no error when temperament is custom but transpositions net to zero", () => {
            turtle.singer.inDefineMode = false;
            turtle.singer.scalarTransposition = 0;
            turtle.singer.transposition = 0;
            global.isCustomTemperament = () => true;
            const spyErr = jest.spyOn(activity, "errorMsg");
            Singer.PitchActions.playPitchNumber(5, 0, blkId);
            expect(spyErr).not.toHaveBeenCalled();
            spyErr.mockRestore();
        });

        test("no error when temperament is not custom, even with non-zero transpositions", () => {
            turtle.singer.inDefineMode = false;
            turtle.singer.scalarTransposition = 1;
            turtle.singer.transposition = 0;
            global.isCustomTemperament = () => false;
            const spyErr = jest.spyOn(activity, "errorMsg");
            Singer.PitchActions.playPitchNumber(5, 0, blkId);
            expect(spyErr).not.toHaveBeenCalled();
            spyErr.mockRestore();
        });

        test("error fires from the sum of the transpositions, not their difference", () => {
            // scalarTransposition=1, transposition=1 → sum=2 (non-zero, should error);
            // a mutated subtraction would give 0 (would not error).
            turtle.singer.inDefineMode = false;
            turtle.singer.scalarTransposition = 1;
            turtle.singer.transposition = 1;
            global.isCustomTemperament = () => true;
            const spyErr = jest.spyOn(activity, "errorMsg");
            Singer.PitchActions.playPitchNumber(5, 0, blkId);
            expect(spyErr).toHaveBeenCalled();
            spyErr.mockRestore();
        });

        test("numberToPitch receives pitchNumber offset by addition, not subtraction", () => {
            turtle.singer.inDefineMode = false;
            turtle.singer.pitchNumberOffset = 5;
            global.isCustomTemperament = () => false;
            const spy = jest.spyOn(global, "numberToPitch");
            Singer.PitchActions.playPitchNumber(10, 0, blkId);
            expect(spy.mock.calls[0][0]).toBe(15); // 10 + 5
            spy.mockRestore();
        });
    });

    describe("playHertz NaN/Infinity guards", () => {
        it("should return early without processing if hertz is NaN or Infinity", () => {
            const processPitchSpy = jest.spyOn(Singer, "processPitch");

            Singer.PitchActions.playHertz(NaN, 0, blkId);
            expect(processPitchSpy).not.toHaveBeenCalled();

            Singer.PitchActions.playHertz(Infinity, 0, blkId);
            expect(processPitchSpy).not.toHaveBeenCalled();

            Singer.PitchActions.playHertz(-Infinity, 0, blkId);
            expect(processPitchSpy).not.toHaveBeenCalled();

            processPitchSpy.mockRestore();
        });
    });

    test("Tests for playHertz (symbolic/440Hz)", () => {
        turtle.singer.notePitches = { 1: [] };
        turtle.singer.noteOctaves = { 1: [] };
        turtle.singer.noteCents = { 1: [] };
        turtle.singer.inNoteBlock = [1];
        activity.logo.runningLilypond = true;

        // Mock processPitch to simulate adding a symbolic note (0 cents)
        Singer.processPitch.mockImplementation(() => {
            turtle.singer.notePitches[1].push("A");
            turtle.singer.noteOctaves[1].push(4);
            turtle.singer.noteCents[1].push(0);
        });

        jest.spyOn(activity.logo.notation, "notationMarkup");
        Singer.PitchActions.playHertz(440, 0, blkId);

        // Should NOT call markup for symbolic note
        expect(activity.logo.notation.notationMarkup).not.toHaveBeenCalled();
    });

    test("Tests for playHertz (microtonal/445Hz)", () => {
        turtle.singer.notePitches = { 1: [] };
        turtle.singer.noteOctaves = { 1: [] };
        turtle.singer.noteCents = { 1: [] };
        turtle.singer.inNoteBlock = [1];
        activity.logo.runningLilypond = true;

        // Mock processPitch to simulate adding a microtonal note (e.g. 20 cents)
        Singer.processPitch.mockImplementation(() => {
            turtle.singer.notePitches[1].push("A");
            turtle.singer.noteOctaves[1].push(4);
            turtle.singer.noteCents[1].push(20);
        });

        const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
        Singer.PitchActions.playHertz(445, 0, blkId);

        // Should call markup for microtonal note
        // transformedHertz calculated from A4 + 20 cents
        expect(spyMark).toHaveBeenCalled();
    });

    test("playHertz exports Hertz rounded to 2 decimal places for Lilypond", () => {
        turtle.singer.notePitches = { 1: [] };
        turtle.singer.noteOctaves = { 1: [] };
        turtle.singer.noteCents = { 1: [] };
        turtle.singer.inNoteBlock = [1];
        activity.logo.runningLilypond = true;

        // Simulate a microtonal pitch producing a long decimal frequency
        Singer.processPitch.mockImplementation(() => {
            turtle.singer.notePitches[1].push("A");
            turtle.singer.noteOctaves[1].push(4);
            turtle.singer.noteCents[1].push(23); // non-clean cents value
        });

        const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");

        Singer.PitchActions.playHertz(440, 0, blkId);

        expect(spyMark).toHaveBeenCalled();

        const exportedHertz = spyMark.mock.calls.at(-1)[1];

        // proves value is rounded to 2 decimal places
        expect(exportedHertz).toBe(Number(exportedHertz.toFixed(2)));

        spyMark.mockRestore();
    });

    test("playHertz notationMarkup occurs only when both inNoteBlock AND runningLilypond AND microtonal", () => {
        const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
        turtle.singer.inNoteBlock = [1];
        turtle.singer.notePitches = { 1: [] };
        turtle.singer.noteOctaves = { 1: [] };
        turtle.singer.noteCents = { 1: [] };

        // Microtonal setup
        Singer.processPitch.mockImplementation(() => {
            turtle.singer.notePitches[1].push("A");
            turtle.singer.noteOctaves[1].push(4);
            turtle.singer.noteCents[1].push(50);
        });

        activity.logo.runningLilypond = true;
        Singer.PitchActions.playHertz(440, 0, blkId); // 440 input doesn't matter, mock storage dictates 50 cents
        expect(spyMark).toHaveBeenCalled(); // Called because cents=50

        spyMark.mockClear();
        // Reset storage for next case
        turtle.singer.notePitches[1] = [];
        turtle.singer.noteOctaves[1] = [];
        turtle.singer.noteCents[1] = [];

        activity.logo.runningLilypond = false;
        Singer.PitchActions.playHertz(440, 0, blkId);
        expect(spyMark).not.toHaveBeenCalled();

        spyMark.mockClear();
        // Reset storage
        turtle.singer.notePitches[1] = [];
        turtle.singer.noteOctaves[1] = [];
        turtle.singer.noteCents[1] = [];

        turtle.singer.inNoteBlock = []; // No note block
        activity.logo.runningLilypond = true;
        Singer.PitchActions.playHertz(440, 0, blkId);
        expect(spyMark).not.toHaveBeenCalled();

        spyMark.mockRestore();
    });

    test.each([
        ["runningLilypond", 1],
        ["runningAbc", 1],
        ["runningMxml", 1],
        ["runningMIDI", 0]
    ])("playHertz while %s labels a microtonal note %i time(s)", (flag, count) => {
        const flags = ["runningLilypond", "runningAbc", "runningMxml", "runningMIDI"];
        const saved = flags.map(name => activity.logo[name]);
        flags.forEach(name => (activity.logo[name] = name === flag));
        turtle.singer.inNoteBlock = [1];
        turtle.singer.notePitches = { 1: [] };
        turtle.singer.noteOctaves = { 1: [] };
        turtle.singer.noteCents = { 1: [] };
        Singer.processPitch.mockImplementation(() => {
            turtle.singer.notePitches[1].push("A");
            turtle.singer.noteOctaves[1].push(4);
            turtle.singer.noteCents[1].push(20);
        });
        const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
        spyMark.mockClear();

        Singer.PitchActions.playHertz(445, 0, blkId);

        expect(spyMark).toHaveBeenCalledTimes(count);
        spyMark.mockRestore();
        flags.forEach((name, i) => (activity.logo[name] = saved[i]));
    });

    describe("playHertz Lilypond guard — individual condition checks", () => {
        // Each test keeps runningLilypond=true and inNoteBlock non-empty (so blockId !== null,
        // already covered above) and makes exactly one other guard term falsy, to prove each
        // term actually gates the export rather than the guard being effectively always-true.
        beforeEach(() => {
            turtle.singer.inNoteBlock = [blkId];
            activity.logo.runningLilypond = true;
            Singer.processPitch.mockImplementation(() => {});
        });

        test("notePitches missing entirely → guard short-circuits, no export", () => {
            delete turtle.singer.notePitches;
            turtle.singer.noteOctaves = { [blkId]: [] };
            turtle.singer.noteCents = { [blkId]: [] };
            const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
            Singer.PitchActions.playHertz(445, 0, blkId);
            expect(spyMark).not.toHaveBeenCalled();
            spyMark.mockRestore();
        });

        test("noteOctaves missing entirely → guard short-circuits, no export", () => {
            turtle.singer.notePitches = { [blkId]: [] };
            delete turtle.singer.noteOctaves;
            turtle.singer.noteCents = { [blkId]: [] };
            const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
            Singer.PitchActions.playHertz(445, 0, blkId);
            expect(spyMark).not.toHaveBeenCalled();
            spyMark.mockRestore();
        });

        test("noteCents missing entirely → guard short-circuits, no export", () => {
            turtle.singer.notePitches = { [blkId]: [] };
            turtle.singer.noteOctaves = { [blkId]: [] };
            delete turtle.singer.noteCents;
            const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
            Singer.PitchActions.playHertz(445, 0, blkId);
            expect(spyMark).not.toHaveBeenCalled();
            spyMark.mockRestore();
        });

        test("notePitches[blockId] missing (buffers initialized but not for this blockId) → no export", () => {
            turtle.singer.notePitches = {}; // no entry for blkId
            turtle.singer.noteOctaves = { [blkId]: [] };
            turtle.singer.noteCents = { [blkId]: [] };
            const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
            Singer.PitchActions.playHertz(445, 0, blkId);
            expect(spyMark).not.toHaveBeenCalled();
            spyMark.mockRestore();
        });

        test("notePitches[blockId].length not greater than startLength (processPitch pushed nothing new) → no export", () => {
            // startLength is captured from notePitches[blockId].length before processPitch runs;
            // a no-op processPitch (see beforeEach) leaves the length unchanged, so
            // "length > startLength" is false even though every other term is true.
            turtle.singer.notePitches = { [blkId]: ["existing"] };
            turtle.singer.noteOctaves = { [blkId]: [4] };
            turtle.singer.noteCents = { [blkId]: [0] };
            const spyMark = jest.spyOn(activity.logo.notation, "notationMarkup");
            Singer.PitchActions.playHertz(445, 0, blkId);
            expect(spyMark).not.toHaveBeenCalled();
            spyMark.mockRestore();
        });
    });

    test("playSynthFrequency preserves matrix row frequency", () => {
        activity.logo.inMatrix = true;
        activity.blocks.blockList[blkId] = { name: "square" };

        Singer.PitchActions.playSynthFrequency(440, 0, blkId);

        expect(activity.logo.phraseMaker.addRowBlock).toHaveBeenCalledWith(blkId);
        expect(activity.logo.phraseMaker.rowLabels).toContain("square");
        expect(activity.logo.phraseMaker.rowArgs).toContain(440);
        expect(activity.logo.pitchBlocks).toContain(blkId);
    });

    test("playSynthFrequency (matrix): does not duplicate an already-tracked pitchBlock", () => {
        activity.logo.inMatrix = true;
        activity.blocks.blockList[blkId] = { name: "square" };
        activity.logo.pitchBlocks = [blkId];

        Singer.PitchActions.playSynthFrequency(440, 0, blkId);

        expect(activity.logo.pitchBlocks).toEqual([blkId]);
    });

    test("playSynthFrequency (legoWidget): does not duplicate an already-tracked pitchBlock", () => {
        activity.logo.inLegoWidget = true;
        activity.blocks.blockList[blkId] = { name: "triangle" };
        activity.logo.pitchBlocks = [blkId];

        Singer.PitchActions.playSynthFrequency(440, 0, blkId);

        expect(activity.logo.pitchBlocks).toEqual([blkId]);
    });

    test("playSynthFrequency preserves pitch slider frequency", () => {
        activity.logo.inPitchSlider = true;
        activity.logo.pitchSlider.frequency = null;

        Singer.PitchActions.playSynthFrequency(440, 0, blkId);

        expect(activity.logo.pitchSlider.frequency).toBe(440);
    });

    describe("playSynthFrequency: legoWidget and default synth-push paths", () => {
        test("inLegoWidget path records row block, label, and args", () => {
            activity.logo.inLegoWidget = true;
            activity.logo.inMatrix = false;
            activity.blocks.blockList[blkId] = { name: "triangle" };

            Singer.PitchActions.playSynthFrequency(440, 0, blkId);

            expect(activity.logo.legoWidget.addRowBlock).toHaveBeenCalledWith(blkId);
            expect(activity.logo.legoWidget.rowLabels).toContain("triangle");
            expect(activity.logo.legoWidget.rowArgs).toContain(440);
            expect(activity.logo.pitchBlocks).toContain(blkId);
        });

        test("default synth-push path stores pitch/octave/cents/hertz/beat for a symbolic (0-cent) note", () => {
            turtle.singer.inNoteBlock = [blkId];
            turtle.singer.oscList = { [blkId]: [] };
            turtle.singer.notePitches = { [blkId]: [] };
            turtle.singer.noteOctaves = { [blkId]: [] };
            turtle.singer.noteCents = { [blkId]: [] };
            turtle.singer.noteHertz = { [blkId]: [] };
            turtle.singer.noteBeatValues = { [blkId]: [] };
            turtle.singer.beatFactor = 1.5;
            activity.blocks.blockList[blkId] = { name: "sine" };

            Singer.PitchActions.playSynthFrequency(440, 0, blkId); // 440Hz → A4, 0 cents

            expect(turtle.singer.oscList[blkId]).toContain("sine");
            expect(turtle.singer.noteCents[blkId]).toEqual([0]);
            expect(turtle.singer.noteHertz[blkId]).toEqual([0]);
            expect(turtle.singer.noteBeatValues[blkId]).toEqual([1.5]);
            expect(turtle.singer.pushedNote).toBe(true);
        });

        test("default synth-push path computes noteHertz for a microtonal (non-zero-cent) note", () => {
            turtle.singer.inNoteBlock = [blkId];
            turtle.singer.oscList = { [blkId]: [] };
            turtle.singer.notePitches = { [blkId]: [] };
            turtle.singer.noteOctaves = { [blkId]: [] };
            turtle.singer.noteCents = { [blkId]: [] };
            turtle.singer.noteHertz = { [blkId]: [] };
            turtle.singer.noteBeatValues = { [blkId]: [] };
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList[blkId] = { name: "sine" };

            Singer.PitchActions.playSynthFrequency(445, 0, blkId); // 445Hz → microtonal, non-zero cents

            const [pitch, octave, cents] = musicUtils.frequencyToPitch(445);
            const expectedHertz = musicUtils.pitchToFrequency(
                pitch,
                octave,
                cents,
                turtle.singer.keySignature,
                activity.logo.synth.inTemperament
            );
            expect(cents).not.toBe(0);
            expect(turtle.singer.noteCents[blkId]).toEqual([cents]);
            expect(turtle.singer.noteHertz[blkId]).toEqual([expectedHertz]);
            expect(turtle.singer.pushedNote).toBe(true);
        });
    });

    describe("Tests for setAccidental", () => {
        test("named accidental from ACCIDENTALNAMES applies its value", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            Singer.PitchActions.setAccidental(ACCIDENTALNAMES[1], 0, blkId);
            expect(turtle.singer.transposition).toBe(1);
            expect(dsp).toHaveBeenCalledWith(blkId, 0, "_accidental_0_" + blkId);
            dsp.mockRestore();
        });
        test("bare 'sharp' fallback applies +1 and registers a listener", () => {
            const listenerSpy = jest.spyOn(activity.logo, "setTurtleListener");
            Singer.PitchActions.setAccidental("sharp", 0, blkId);
            expect(turtle.singer.transposition).toBe(1);
            expect(listenerSpy).toHaveBeenCalledWith(
                0,
                "_accidental_0_" + blkId,
                expect.any(Function)
            );
        });
        test("bare 'flat' fallback applies -1", () => {
            Singer.PitchActions.setAccidental("flat", 0, blkId);
            expect(turtle.singer.transposition).toBe(-1);
        });
        test("invalid accidental → default case leaves transposition unchanged", () => {
            Singer.PitchActions.setAccidental("foo", 0, blkId);
            expect(turtle.singer.transposition).toBe(0);
        });
        test("blk defined but not in blockList → does not dispatch, only registers the turtle listener", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const tl = jest.spyOn(activity.logo, "setTurtleListener");
            Singer.PitchActions.setAccidental("sharp", 0, 999); // 999 is not a key in blockList
            expect(dsp).not.toHaveBeenCalled();
            expect(tl).toHaveBeenCalledWith(0, "_accidental_0_999", expect.any(Function));
            dsp.mockRestore();
            tl.mockRestore();
        });
        test("blk undefined and MusicBlocks.isRun false → dispatches to neither blockList nor Mouse listeners", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const fakeMouse = { MB: { listeners: [] } };
            const originalGetMouse = Mouse.getMouseFromTurtle;
            Mouse.getMouseFromTurtle = () => fakeMouse;
            MusicBlocks.isRun = false;
            Singer.PitchActions.setAccidental("sharp", 0);
            expect(dsp).not.toHaveBeenCalled();
            expect(fakeMouse.MB.listeners).not.toContain("_accidental_0_undefined");
            dsp.mockRestore();
            Mouse.getMouseFromTurtle = originalGetMouse;
        });
        test("invertList non-empty flips the applied sign, and the undo listener flips it back", () => {
            turtle.singer.invertList = [["C", 4, "even"]];
            const callbacks = [];
            activity.logo.setTurtleListener = (_t, _n, cb) => callbacks.push(cb);
            const before = turtle.singer.transposition;
            Singer.PitchActions.setAccidental("sharp", 0, blkId); // value=+1, flipped to -1 while inverted
            expect(turtle.singer.transposition).toBe(before - 1);
            callbacks[0]();
            expect(turtle.singer.transposition).toBe(before);
        });
    });

    describe("Tests for transpositions", () => {
        test("setScalarTranspose blockList path", () => {
            Singer.PitchActions.setScalarTranspose(1, 0, blkId);
            expect(turtle.singer.scalarTransposition).toBe(1);
            expect(turtle.singer.scalarTranspositionValues).toContain(1);
        });
        test("setScalarTranspose MusicBlocks.isRun path", () => {
            MusicBlocks.isRun = true;
            Singer.PitchActions.setScalarTranspose(1, 0);
            expect(turtle.singer.scalarTransposition).toBe(1);
            expect(turtle.singer.scalarTranspositionValues).toContain(1);
            MusicBlocks.isRun = false;
        });
        test("setScalarTranspose: blk defined but not in blockList → does not dispatch, only registers the turtle listener", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const tl = jest.spyOn(activity.logo, "setTurtleListener");
            Singer.PitchActions.setScalarTranspose(1, 0, 999); // 999 is not a key in blockList
            expect(dsp).not.toHaveBeenCalled();
            expect(tl).toHaveBeenCalledWith(0, "_scalar_transposition_0_999", expect.any(Function));
            dsp.mockRestore();
            tl.mockRestore();
        });
        test("setScalarTranspose: blk undefined and MusicBlocks.isRun false → dispatches to neither blockList nor Mouse listeners", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const fakeMouse = { MB: { listeners: [] } };
            const originalGetMouse = Mouse.getMouseFromTurtle;
            Mouse.getMouseFromTurtle = () => fakeMouse;
            MusicBlocks.isRun = false;
            Singer.PitchActions.setScalarTranspose(1, 0);
            expect(dsp).not.toHaveBeenCalled();
            expect(fakeMouse.MB.listeners).not.toContain("_scalar_transposition_0_undefined");
            dsp.mockRestore();
            Mouse.getMouseFromTurtle = originalGetMouse;
        });
        test("setScalarTranspose: invertList non-empty flips the applied sign, and the undo listener flips it back", () => {
            turtle.singer.invertList = [["C", 4, "even"]];
            const callbacks = [];
            activity.logo.setTurtleListener = (_t, _n, cb) => callbacks.push(cb);
            const before = turtle.singer.scalarTransposition;
            Singer.PitchActions.setScalarTranspose(3, 0, blkId); // flipped to -3 while inverted
            expect(turtle.singer.scalarTransposition).toBe(before - 3);
            callbacks[0]();
            expect(turtle.singer.scalarTransposition).toBe(before);
        });
        test("setSemitoneTranspose both paths", () => {
            Singer.PitchActions.setSemitoneTranspose(1, 0, blkId);
            MusicBlocks.isRun = true;
            Singer.PitchActions.setSemitoneTranspose(1, 0);
            MusicBlocks.isRun = false;
        });
        test("setSemitoneTranspose: blk defined but not in blockList → does not dispatch, only registers the turtle listener", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const tl = jest.spyOn(activity.logo, "setTurtleListener");
            Singer.PitchActions.setSemitoneTranspose(1, 0, 999);
            expect(dsp).not.toHaveBeenCalled();
            expect(tl).toHaveBeenCalledWith(0, "_transposition_0_999", expect.any(Function));
            dsp.mockRestore();
            tl.mockRestore();
        });
        test("setSemitoneTranspose: blk undefined and MusicBlocks.isRun false → dispatches to neither blockList nor Mouse listeners", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const fakeMouse = { MB: { listeners: [] } };
            const originalGetMouse = Mouse.getMouseFromTurtle;
            Mouse.getMouseFromTurtle = () => fakeMouse;
            MusicBlocks.isRun = false;
            Singer.PitchActions.setSemitoneTranspose(1, 0);
            expect(dsp).not.toHaveBeenCalled();
            expect(fakeMouse.MB.listeners).not.toContain("_transposition_0_undefined");
            dsp.mockRestore();
            Mouse.getMouseFromTurtle = originalGetMouse;
        });
        test("setSemitoneTranspose: invertList non-empty flips the applied sign, and the undo listener flips it back", () => {
            turtle.singer.invertList = [["C", 4, "even"]];
            const callbacks = [];
            activity.logo.setTurtleListener = (_t, _n, cb) => callbacks.push(cb);
            const before = turtle.singer.transposition;
            Singer.PitchActions.setSemitoneTranspose(4, 0, blkId); // flipped to -4 while inverted
            expect(turtle.singer.transposition).toBe(before - 4);
            callbacks[0]();
            expect(turtle.singer.transposition).toBe(before);
        });
        test("setRatioTranspose both paths", () => {
            Singer.PitchActions.setRatioTranspose(2, 0, blkId);
            expect(turtle.singer.transpositionRatios).toContain(2);
            MusicBlocks.isRun = true;
            Singer.PitchActions.setRatioTranspose(2, 0);
            expect(turtle.singer.transpositionRatios).toContain(2);
            MusicBlocks.isRun = false;
        });
        test("setRatioTranspose: blk defined but not in blockList → does not dispatch, only registers the turtle listener", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const tl = jest.spyOn(activity.logo, "setTurtleListener");
            Singer.PitchActions.setRatioTranspose(2, 0, 999);
            expect(dsp).not.toHaveBeenCalled();
            expect(tl).toHaveBeenCalledWith(0, "_transposition_ratio_0_999", expect.any(Function));
            dsp.mockRestore();
            tl.mockRestore();
        });
        test("setRatioTranspose: blk undefined and MusicBlocks.isRun false → dispatches to neither blockList nor Mouse listeners", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const fakeMouse = { MB: { listeners: [] } };
            const originalGetMouse = Mouse.getMouseFromTurtle;
            Mouse.getMouseFromTurtle = () => fakeMouse;
            MusicBlocks.isRun = false;
            Singer.PitchActions.setRatioTranspose(2, 0);
            expect(dsp).not.toHaveBeenCalled();
            expect(fakeMouse.MB.listeners).not.toContain("_transposition_ratio_0_undefined");
            dsp.mockRestore();
            Mouse.getMouseFromTurtle = originalGetMouse;
        });
        test("setRatioTranspose ignores zero, negative, non-finite, and non-number values", () => {
            const tl = jest.spyOn(activity.logo, "setTurtleListener");
            for (const bad of [0, -2, Infinity, -Infinity, NaN, null, "1.5"]) {
                Singer.PitchActions.setRatioTranspose(bad, 0, blkId);
            }
            expect(turtle.singer.transpositionRatios).toEqual([]);
            expect(tl).not.toHaveBeenCalled();
            tl.mockRestore();
        });
    });

    describe("Tests for setRegister", () => {
        test("floors the value", () => {
            Singer.PitchActions.setRegister(5.7, 0);
            expect(turtle.singer.register).toBe(5);
        });
        test("ignores Infinity, leaving the register unchanged", () => {
            Singer.PitchActions.setRegister(2, 0);
            Singer.PitchActions.setRegister(Infinity, 0);
            expect(turtle.singer.register).toBe(2);
        });
        test("ignores NaN, leaving the register unchanged", () => {
            Singer.PitchActions.setRegister(2, 0);
            Singer.PitchActions.setRegister(NaN, 0);
            expect(turtle.singer.register).toBe(2);
        });
        test("ignores -Infinity, leaving the register unchanged", () => {
            Singer.PitchActions.setRegister(2, 0);
            Singer.PitchActions.setRegister(-Infinity, 0);
            expect(turtle.singer.register).toBe(2);
        });
        test("ignores 1e308, leaving the register unchanged", () => {
            Singer.PitchActions.setRegister(2, 0);
            Singer.PitchActions.setRegister(1e308, 0);
            expect(turtle.singer.register).toBe(2);
        });
        test("ignores -1e308, leaving the register unchanged", () => {
            Singer.PitchActions.setRegister(2, 0);
            Singer.PitchActions.setRegister(-1e308, 0);
            expect(turtle.singer.register).toBe(2);
        });
        test("accepts 1000 but ignores 1001", () => {
            Singer.PitchActions.setRegister(1000, 0);
            expect(turtle.singer.register).toBe(1000);
            Singer.PitchActions.setRegister(1001, 0);
            expect(turtle.singer.register).toBe(1000);
        });
        test("accepts -1000 but ignores -1001", () => {
            Singer.PitchActions.setRegister(-1000, 0);
            expect(turtle.singer.register).toBe(-1000);
            Singer.PitchActions.setRegister(-1001, 0);
            expect(turtle.singer.register).toBe(-1000);
        });
    });

    describe("Tests for invert", () => {
        test("numeric mode normalization", () => {
            // 3 is odd (3 % 2 !== 0), so this exercises the "odd" branch specifically.
            Singer.PitchActions.invert("C", 4, 3, 0, blkId);
            const last = turtle.singer.invertList.pop();
            expect(last[2]).toBe("odd");
        });
        test("invalid mode ignored", () => {
            const before = turtle.singer.invertList.length;
            Singer.PitchActions.invert("C", 4, "nonsense", 0, blkId);
            expect(turtle.singer.invertList.length).toBe(before);
        });
        test("string 'odd' mode is accepted directly (not only via numeric normalization)", () => {
            Singer.PitchActions.invert("C", 4, "odd", 0, blkId);
            const last = turtle.singer.invertList.pop();
            expect(last[2]).toBe("odd");
        });
        test("blk defined but not in blockList → does not dispatch, only registers the turtle listener", () => {
            const dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            const tl = jest.spyOn(activity.logo, "setTurtleListener");
            Singer.PitchActions.invert("C", 4, "even", 0, 999);
            expect(dsp).not.toHaveBeenCalled();
            expect(tl).toHaveBeenCalledWith(0, "_invert_0_999", expect.any(Function));
            dsp.mockRestore();
            tl.mockRestore();
        });
    });

    describe("Tests for numToPitch", () => {
        test("valid number→returns pitch/octave", () => {
            expect(Singer.PitchActions.numToPitch(5, "pitch", 0)).toEqual(expect.any(String));
            expect(Singer.PitchActions.numToPitch(5, "octave", 0)).toEqual(expect.any(Number));
        });
        test("invalid input → throws", () => {
            expect(() => Singer.PitchActions.numToPitch(null, "pitch", 0)).toThrow("NoArgError");
        });
        test("undefined input also throws (distinguishes the guard from a null-only check)", () => {
            // number !== null is true for undefined, so this only throws correctly if the
            // typeof-number check is genuinely required too, not just the null check.
            expect(() => Singer.PitchActions.numToPitch(undefined, "pitch", 0)).toThrow(
                "NoArgError"
            );
        });
        test("numToPitch adds pitchNumberOffset (not subtracts) before converting", () => {
            turtle.singer.pitchNumberOffset = 5;
            const spy = jest.spyOn(global, "numberToPitch");
            Singer.PitchActions.numToPitch(10, "pitch", 0);
            expect(spy.mock.calls[0][0]).toBe(15); // Math.floor(10) + 5
            spy.mockRestore();
        });
    });

    describe("Tests for setPitchNumberOffset", () => {
        test("sets offset via calcOctave + pitchToNumber", () => {
            Singer.PitchActions.setPitchNumberOffset("D", 5, 0);
            expect(typeof turtle.singer.pitchNumberOffset).toBe("number");
        });
    });

    describe("Tests for deltaPitch", () => {
        test("no previousNote → returns 0", () => {
            turtle.singer.previousNotePlayed = null;
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(0);
        });
        test("scalar delta path", () => {
            turtle.singer.previousNotePlayed = ["C4", 4];
            turtle.singer.lastNotePlayed = ["E4", 4];
            const val = Singer.PitchActions.deltaPitch("deltascalarpitch", 0);
            // C4 → E4 is a 4-semitone gap (deltapitch=4) covered in 2 upward scalar steps (C -> D -> E).
            expect(val).toBe(2);
        });
        test("deltascalarpitch returns a negative count when last < previous", () => {
            turtle.singer.previousNotePlayed = ["D4", 4];
            turtle.singer.lastNotePlayed = ["C4", 4];
            const count = Singer.PitchActions.deltaPitch("deltascalarpitch", 0);
            // D4 → C4 is a 2-semitone gap covered in 1 downward scalar step (D -> C).
            expect(count).toBe(-1);
        });
        test("deltapitch/deltascalarpitch return 0 at the exact zero-delta boundary (same note)", () => {
            turtle.singer.previousNotePlayed = ["C4", 4];
            turtle.singer.lastNotePlayed = ["C4", 4];
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(0);
            expect(Singer.PitchActions.deltaPitch("deltascalarpitch", 0)).toBe(0);
        });
        test("scalar step follows the mode for a custom EDO temperament", () => {
            // No ratio table = equal division; step follows mode degrees (C -> D = 2).
            turtle.singer.previousNotePlayed = ["C4", 4];
            turtle.singer.lastNotePlayed = ["E4", 4];
            activity.logo.synth.inTemperament = "totally-not-a-real-temperament";
            expect(
                musicUtils.getStepSizeUp("C major", "C", 0, "totally-not-a-real-temperament")
            ).toBe(2);
            const result = Singer.PitchActions.deltaPitch("deltascalarpitch", 0);
            // C4 -> E4 in 2 upward scalar steps.
            expect(result).toBe(2);
        }, 10000);

        test("deltascalarpitch follows the mode in the downward direction for a custom EDO temperament", () => {
            turtle.singer.previousNotePlayed = ["E4", 4];
            turtle.singer.lastNotePlayed = ["C4", 4];
            activity.logo.synth.inTemperament = "totally-not-a-real-temperament";
            const result = Singer.PitchActions.deltaPitch("deltascalarpitch", 0);
            // E -> D -> C.
            expect(result).toBe(-2);
        }, 10000);

        test("reads a previous or last note played in Hertz", () => {
            // 450 Hz is closest to A4.
            turtle.singer.previousNotePlayed = ["G4", 4];
            turtle.singer.lastNotePlayed = [450, 4];
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(2);
            expect(Singer.PitchActions.deltaPitch("deltascalarpitch", 0)).toBe(1);

            turtle.singer.previousNotePlayed = [450, 4];
            turtle.singer.lastNotePlayed = ["A4", 4];
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(0);

            // 460 Hz is above the A4/A#4 midpoint, so it is closest to A#4.
            turtle.singer.previousNotePlayed = ["G4", 4];
            turtle.singer.lastNotePlayed = [460, 4];
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(3);

            // In 19-EDO, 450 Hz is closest to A#4, one step above A4.
            activity.logo.synth.inTemperament = "equal19";
            turtle.singer.previousNotePlayed = ["A4", 4];
            turtle.singer.lastNotePlayed = [450, 4];
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(1);
            activity.logo.synth.inTemperament = "equal";
        });
    });

    describe("Tests for consonantStepSize", () => {
        test("reads a last note played in Hertz", () => {
            turtle.singer.lastNotePlayed = ["A4", 4];
            const expectedUp = Singer.PitchActions.consonantStepSize("up", 0);
            const expectedDown = Singer.PitchActions.consonantStepSize("down", 0);

            turtle.singer.lastNotePlayed = [450, 4];
            expect(Singer.PitchActions.consonantStepSize("up", 0)).toEqual(expectedUp);
            expect(Singer.PitchActions.consonantStepSize("down", 0)).toEqual(expectedDown);

            // 460 Hz is above the A4/A#4 midpoint, so it reads as A#4.
            turtle.singer.lastNotePlayed = ["A#4", 4];
            const expectedSharpUp = Singer.PitchActions.consonantStepSize("up", 0);
            turtle.singer.lastNotePlayed = [460, 4];
            expect(Singer.PitchActions.consonantStepSize("up", 0)).toEqual(expectedSharpUp);
        });
        test("with lastNote → uses slice path", () => {
            turtle.singer.lastNotePlayed = ["F#4", 4];
            expect(Singer.PitchActions.consonantStepSize("down", 0)).toEqual(
                musicUtils.getStepSizeDown("C", "F#")
            );
        });
        test("no lastNote → default G", () => {
            turtle.singer.lastNotePlayed = null;
            expect(Singer.PitchActions.consonantStepSize("up", 0)).toEqual(
                musicUtils.getStepSizeUp("C", "G")
            );
        });
        test("with multi-digit and negative octaves → parses pitch name correctly", () => {
            turtle.singer.lastNotePlayed = ["C10", 4];
            expect(Singer.PitchActions.consonantStepSize("up", 0)).toEqual(
                musicUtils.getStepSizeUp("C", "C")
            );

            turtle.singer.lastNotePlayed = ["A-1", 4];
            expect(Singer.PitchActions.consonantStepSize("down", 0)).toEqual(
                musicUtils.getStepSizeDown("C", "A")
            );
        });
        test("follows the mode for a custom temperament with no ratios table", () => {
            // No ratios = equal division; F# steps down to F (-1) in C major.
            turtle.singer.lastNotePlayed = ["F#4", 4];
            activity.logo.synth.inTemperament = "totally-not-a-real-temperament";
            expect(
                musicUtils.getStepSizeDown("C", "F#", undefined, "totally-not-a-real-temperament")
            ).toBe(-1);
            expect(Singer.PitchActions.consonantStepSize("down", 0)).toBe(-1);
        });
    });

    describe("Tests for listener & dispatch registration", () => {
        test("invert pushes even/odd/scalar and ignores bad modes", () => {
            Singer.PitchActions.invert("C", 4, 2, 0, blkId);
            let last = turtle.singer.invertList.pop();
            expect(last[2]).toBe("even");
            Singer.PitchActions.invert("C", 4, "scalar", 0, blkId);
            last = turtle.singer.invertList.pop();
            expect(last[2]).toBe("scalar");

            const len = turtle.singer.invertList.length;
            Singer.PitchActions.invert("C", 4, "nope", 0, blkId);
            expect(turtle.singer.invertList.length).toBe(len);
        });

        test("deltaPitch returns actual semitone difference", () => {
            turtle.singer.previousNotePlayed = ["C4", 4];
            turtle.singer.lastNotePlayed = ["D4", 4];
            expect(Singer.PitchActions.deltaPitch("deltapitch", 0)).toBe(2);
        });
    });

    describe("transpose listener registration & value arrays", () => {
        let dsp, tl, fakeMouse;

        beforeEach(() => {
            dsp = jest.spyOn(activity.logo, "setDispatchBlock");
            tl = jest.spyOn(activity.logo, "setTurtleListener");
            fakeMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle = () => fakeMouse;
        });

        afterEach(() => {
            dsp.mockRestore();
            tl.mockRestore();
            MusicBlocks.isRun = false;
        });

        test("setScalarTranspose: blockList path", () => {
            Singer.PitchActions.setScalarTranspose(5, 0, blkId);
            expect(turtle.singer.scalarTranspositionValues.pop()).toBe(5);
            expect(dsp).toHaveBeenCalledWith(blkId, 0, "_scalar_transposition_0_1");
            expect(tl).toHaveBeenCalledWith(0, "_scalar_transposition_0_1", expect.any(Function));
        });

        test("setScalarTranspose: MusicBlocks.isRun path", () => {
            MusicBlocks.isRun = true;
            Singer.PitchActions.setScalarTranspose(2, 0);
            expect(fakeMouse.MB.listeners).toContain("_scalar_transposition_0_undefined");
            expect(tl).toHaveBeenCalledWith(
                0,
                "_scalar_transposition_0_undefined",
                expect.any(Function)
            );
        });

        test("setSemitoneTranspose: blockList path", () => {
            Singer.PitchActions.setSemitoneTranspose(3, 0, blkId);
            expect(turtle.singer.transpositionValues.pop()).toBe(3);
            expect(dsp).toHaveBeenCalledWith(blkId, 0, "_transposition_0_1");
            expect(tl).toHaveBeenCalledWith(0, "_transposition_0_1", expect.any(Function));
        });

        test("setSemitoneTranspose: MusicBlocks.isRun path", () => {
            MusicBlocks.isRun = true;
            Singer.PitchActions.setSemitoneTranspose(4, 0);
            expect(fakeMouse.MB.listeners).toContain("_transposition_0_undefined");
            expect(tl).toHaveBeenCalledWith(0, "_transposition_0_undefined", expect.any(Function));
        });

        test("setRatioTranspose: blockList path", () => {
            Singer.PitchActions.setRatioTranspose(7, 0, blkId);
            expect(turtle.singer.transpositionRatios.pop()).toBe(7);
            expect(dsp).toHaveBeenCalledWith(blkId, 0, "_transposition_ratio_0_1");
            expect(tl).toHaveBeenCalledWith(0, "_transposition_ratio_0_1", expect.any(Function));
        });

        test("setRatioTranspose: MusicBlocks.isRun path", () => {
            MusicBlocks.isRun = true;
            Singer.PitchActions.setRatioTranspose(9, 0);
            expect(fakeMouse.MB.listeners).toContain("_transposition_ratio_0_undefined");
            expect(tl).toHaveBeenCalledWith(
                0,
                "_transposition_ratio_0_undefined",
                expect.any(Function)
            );
        });
    });

    describe("low‑level listener callbacks for Accidental / Transpose / Invert", () => {
        let fakeMouse;

        beforeEach(() => {
            activity.logo.setTurtleListener = (_turtle, _name, cb) => cb();
            fakeMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle = () => fakeMouse;
        });

        afterEach(() => {
            MusicBlocks.isRun = false;
        });

        test('setAccidental fallback for _("sharp") applies delta and registers a reversing listener', () => {
            const callbacks = [];
            activity.logo.setTurtleListener = (_turtle, _name, cb) => callbacks.push(cb);
            const before = turtle.singer.transposition;
            Singer.PitchActions.setAccidental(_("sharp"), 0, blkId);
            expect(turtle.singer.transposition).toBe(before + 1);
            expect(callbacks).toHaveLength(1);
            callbacks[0]();
            expect(turtle.singer.transposition).toBe(before);
        });

        test("setAccidental run‑mode pushes listener and its callback reverses delta", () => {
            MusicBlocks.isRun = true;
            const before = turtle.singer.transposition;
            const acc = ACCIDENTALNAMES[0];
            Singer.PitchActions.setAccidental(acc, 0 /*turtle, /* blk undefined → run‑path */);
            expect(fakeMouse.MB.listeners).toContain("_accidental_0_undefined");
            expect(turtle.singer.transposition).toBe(before);
        });

        test("setScalarTranspose listener callback pops & reverses", () => {
            const before = turtle.singer.scalarTransposition;
            Singer.PitchActions.setScalarTranspose(4, 0, blkId);
            expect(turtle.singer.scalarTransposition).toBe(before);
        });

        test("setSemitoneTranspose listener callback pops & reverses", () => {
            const before = turtle.singer.transposition;
            Singer.PitchActions.setSemitoneTranspose(5, 0, blkId);
            expect(turtle.singer.transposition).toBe(before);
        });

        test("setRatioTranspose listener callback pops ratio", () => {
            turtle.singer.transpositionRatios = [];
            Singer.PitchActions.setRatioTranspose(7, 0, blkId);
            expect(turtle.singer.transpositionRatios).toHaveLength(0);
        });

        test("invert listener callback pops the pushed entry off invertList", () => {
            turtle.singer.invertList = [];
            Singer.PitchActions.invert("C", 4, "even", 0, blkId);
            expect(turtle.singer.invertList).toHaveLength(0);
        });

        test("setAccidental blockList listener callback reverses delta", () => {
            activity.logo.setTurtleListener = (_t, _n, cb) => cb();
            const before = turtle.singer.transposition;
            const acc = ACCIDENTALNAMES[0];
            Singer.PitchActions.setAccidental(acc, 0, blkId);
            expect(turtle.singer.transposition).toBe(before);
        });
    });

    describe("playNthModalPitch unicode FLAT/SHARP ref‑adjustment", () => {
        test("FLAT symbol branch", () => {
            global.keySignatureToMode = () => ["B" + FLAT, "major"];
            const spy = jest.spyOn(Singer, "processPitch");
            Singer.PitchActions.playNthModalPitch(4.5, 2, 0, blkId);
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });

        test("SHARP symbol branch", () => {
            global.keySignatureToMode = () => ["F" + SHARP, "minor"];
            const spy = jest.spyOn(Singer, "processPitch");
            Singer.PitchActions.playNthModalPitch(2.2, 3, 0, blkId);
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });
    });

    describe("invert: MusicBlocks.isRun listener path", () => {
        let fakeMouse;
        beforeEach(() => {
            MusicBlocks.isRun = true;
            fakeMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle = () => fakeMouse;
        });
        afterEach(() => {
            MusicBlocks.isRun = false;
        });
        test("pushes listenerName into Mouse.MB.listeners", () => {
            Singer.PitchActions.invert("C", 4, "even", 0 /*turtle*/ /*blk*/);
            expect(fakeMouse.MB.listeners).toContain("_invert_0_undefined");
        });
    });

    describe("default listener‑only path", () => {
        let tl;
        beforeEach(() => {
            MusicBlocks.isRun = false;
            tl = jest.spyOn(activity.logo, "setTurtleListener");
        });
        afterEach(() => {
            tl.mockRestore();
        });

        test("setAccidental registers listener only", () => {
            const acc = ACCIDENTALNAMES[0];
            Singer.PitchActions.setAccidental(acc, 0 /*turtle*/);
            expect(tl).toHaveBeenCalledWith(0, "_accidental_0_undefined", expect.any(Function));
        });

        test("setScalarTranspose registers listener only", () => {
            Singer.PitchActions.setScalarTranspose(3, 0);
            expect(tl).toHaveBeenCalledWith(
                0,
                "_scalar_transposition_0_undefined",
                expect.any(Function)
            );
        });

        test("setSemitoneTranspose registers listener only", () => {
            Singer.PitchActions.setSemitoneTranspose(2, 0);
            expect(tl).toHaveBeenCalledWith(0, "_transposition_0_undefined", expect.any(Function));
        });

        test("setRatioTranspose registers listener only", () => {
            Singer.PitchActions.setRatioTranspose(5, 0);
            expect(tl).toHaveBeenCalledWith(
                0,
                "_transposition_ratio_0_undefined",
                expect.any(Function)
            );
        });

        test("invert registers listener only", () => {
            Singer.PitchActions.invert("C", 4, "even", 0);
            expect(tl).toHaveBeenCalledWith(0, "_invert_0_undefined", expect.any(Function));
        });
    });

    describe("numToPitch temperament awareness", () => {
        test("default temperament works (12-EDO)", () => {
            const result = Singer.PitchActions.numToPitch(0, "pitch", 0);
            expect(result).toEqual(expect.any(String));
        });

        test("uses synth.inTemperament for numberToPitch call", () => {
            // activity.logo.synth.inTemperament is "equal" in the mock
            // Ensure no crash and returns valid pitch
            const pitch = Singer.PitchActions.numToPitch(39, "pitch", 0);
            const octave = Singer.PitchActions.numToPitch(39, "octave", 0);
            expect(typeof pitch).toBe("string");
            expect(typeof octave).toBe("number");
        });
    });

    describe("setPitchNumberOffset temperament awareness", () => {
        test("passes inTemperament to pitchToNumber", () => {
            const original = global.pitchToNumber;
            global.pitchToNumber = jest.fn(() => 0);
            Singer.PitchActions.setPitchNumberOffset("C", 4, 0);
            const callArgs = global.pitchToNumber.mock.calls[0];
            expect(callArgs.length).toBe(4);
            expect(callArgs[3]).toBe("equal");
            global.pitchToNumber = original;
        });
    });

    describe("deltaPitch temperament awareness", () => {
        test("uses inTemperament for getStepSizeUp/Down", () => {
            turtle.singer.previousNotePlayed = ["C4", 4];
            turtle.singer.lastNotePlayed = ["E4", 4];
            const originalUp = global.getStepSizeUp;
            const originalDown = global.getStepSizeDown;
            global.getStepSizeUp = jest.fn(() => 2);
            global.getStepSizeDown = jest.fn(() => -2);
            Singer.PitchActions.deltaPitch("deltascalarpitch", 0);
            const allCalls = [
                ...global.getStepSizeUp.mock.calls,
                ...global.getStepSizeDown.mock.calls
            ];
            const hasTemperament = allCalls.some(args => args[3] === "equal");
            expect(hasTemperament).toBe(true);
            global.getStepSizeUp = originalUp;
            global.getStepSizeDown = originalDown;
        });
    });

    describe("deltaPitch counts half steps in every temperament", () => {
        const change = (from, to, temperament) => {
            activity.logo.synth.inTemperament = temperament;
            turtle.singer.previousNotePlayed = [from, 4];
            turtle.singer.lastNotePlayed = [to, 4];
            return Singer.PitchActions.deltaPitch("deltapitch", 0);
        };

        test.each(["equal", "equal19", "equal31", "1/3 comma meantone", "just intonation"])(
            "%s",
            temperament => {
                expect(change("C4", "G4", temperament)).toBe(7);
                expect(change("C4", "C5", temperament)).toBe(12);
                expect(change("E4", "C4", temperament)).toBe(-4);
                expect(change("C4", "C4", temperament)).toBe(0);
            }
        );
    });

    describe("nested clamp isolation", () => {
        let callbacks;

        beforeEach(() => {
            callbacks = {};
            activity.logo.setTurtleListener = (_t, name, cb) => {
                callbacks[name] = cb;
            };
        });

        test("nested setScalarTranspose blocks have isolated listeners and pop in order", () => {
            Singer.PitchActions.setScalarTranspose(2, 0, 1);
            Singer.PitchActions.setScalarTranspose(3, 0, 2);
            expect(turtle.singer.scalarTransposition).toBe(5);
            expect(turtle.singer.scalarTranspositionValues).toEqual([2, 3]);

            callbacks["_scalar_transposition_0_2"]();
            expect(turtle.singer.scalarTransposition).toBe(2);
            expect(turtle.singer.scalarTranspositionValues).toEqual([2]);

            callbacks["_scalar_transposition_0_1"]();
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);
        });

        test("nested setScalarTranspose blocks restore correct state when outer clamp finishes before inner clamp", () => {
            Singer.PitchActions.setScalarTranspose(2, 0, 1);
            Singer.PitchActions.setScalarTranspose(3, 0, 2);
            expect(turtle.singer.scalarTransposition).toBe(5);
            expect(turtle.singer.scalarTranspositionValues).toEqual([2, 3]);

            callbacks["_scalar_transposition_0_1"]();
            expect(turtle.singer.scalarTransposition).toBe(3);
            expect(turtle.singer.scalarTranspositionValues).toEqual([3]);

            callbacks["_scalar_transposition_0_2"]();
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);
        });

        test("nested setScalarTranspose blocks with identical values clean up correctly out of order", () => {
            Singer.PitchActions.setScalarTranspose(2, 0, 1);
            Singer.PitchActions.setScalarTranspose(2, 0, 2);
            expect(turtle.singer.scalarTransposition).toBe(4);
            expect(turtle.singer.scalarTranspositionValues).toEqual([2, 2]);

            callbacks["_scalar_transposition_0_1"]();
            expect(turtle.singer.scalarTransposition).toBe(2);
            expect(turtle.singer.scalarTranspositionValues).toEqual([2]);

            callbacks["_scalar_transposition_0_2"]();
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);
        });

        test("nested setSemitoneTranspose blocks have isolated listeners and pop in order", () => {
            Singer.PitchActions.setSemitoneTranspose(4, 0, 1);
            Singer.PitchActions.setSemitoneTranspose(7, 0, 2);
            expect(turtle.singer.transposition).toBe(11);
            expect(turtle.singer.transpositionValues).toEqual([4, 7]);

            callbacks["_transposition_0_2"]();
            expect(turtle.singer.transposition).toBe(4);
            expect(turtle.singer.transpositionValues).toEqual([4]);

            callbacks["_transposition_0_1"]();
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.transpositionValues).toEqual([]);
        });

        test("nested setSemitoneTranspose blocks restore correct state when outer clamp finishes before inner clamp", () => {
            Singer.PitchActions.setSemitoneTranspose(4, 0, 1);
            Singer.PitchActions.setSemitoneTranspose(7, 0, 2);
            expect(turtle.singer.transposition).toBe(11);
            expect(turtle.singer.transpositionValues).toEqual([4, 7]);

            callbacks["_transposition_0_1"]();
            expect(turtle.singer.transposition).toBe(7);
            expect(turtle.singer.transpositionValues).toEqual([7]);

            callbacks["_transposition_0_2"]();
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.transpositionValues).toEqual([]);
        });

        test("nested setRatioTranspose blocks have isolated listeners and pop in order", () => {
            Singer.PitchActions.setRatioTranspose(1.5, 0, 1);
            Singer.PitchActions.setRatioTranspose(2.0, 0, 2);
            expect(turtle.singer.transpositionRatios).toEqual([1.5, 2.0]);

            callbacks["_transposition_ratio_0_2"]();
            expect(turtle.singer.transpositionRatios).toEqual([1.5]);

            callbacks["_transposition_ratio_0_1"]();
            expect(turtle.singer.transpositionRatios).toEqual([]);
        });

        test("nested setRatioTranspose blocks restore correct state when outer clamp finishes before inner clamp", () => {
            Singer.PitchActions.setRatioTranspose(1.5, 0, 1);
            Singer.PitchActions.setRatioTranspose(2.0, 0, 2);
            expect(turtle.singer.transpositionRatios).toEqual([1.5, 2.0]);

            callbacks["_transposition_ratio_0_1"]();
            expect(turtle.singer.transpositionRatios).toEqual([2.0]);

            callbacks["_transposition_ratio_0_2"]();
            expect(turtle.singer.transpositionRatios).toEqual([]);
        });

        test("nested invert blocks have isolated listeners and pop in order", () => {
            Singer.PitchActions.invert("C", 4, "even", 0, 1);
            Singer.PitchActions.invert("G", 4, "odd", 0, 2);
            expect(turtle.singer.invertList).toHaveLength(2);

            callbacks["_invert_0_2"]();
            expect(turtle.singer.invertList).toHaveLength(1);

            callbacks["_invert_0_1"]();
            expect(turtle.singer.invertList).toHaveLength(0);
        });

        test("nested invert blocks restore correct state when outer clamp finishes before inner clamp", () => {
            Singer.PitchActions.invert("C", 4, "even", 0, 1);
            Singer.PitchActions.invert("G", 4, "odd", 0, 2);
            expect(turtle.singer.invertList).toHaveLength(2);

            callbacks["_invert_0_1"]();
            expect(turtle.singer.invertList).toHaveLength(1);
            expect(turtle.singer.invertList[0]).toEqual(["G", 4, "odd"]);

            callbacks["_invert_0_2"]();
            expect(turtle.singer.invertList).toHaveLength(0);
        });

        test("listener callbacks are idempotent and ignore duplicate dispatches", () => {
            Singer.PitchActions.setScalarTranspose(2, 0, 1);
            callbacks["_scalar_transposition_0_1"]();
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);

            // Second dispatch should be a no-op
            callbacks["_scalar_transposition_0_1"]();
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);

            Singer.PitchActions.setSemitoneTranspose(3, 0, 2);
            callbacks["_transposition_0_2"]();
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.transpositionValues).toEqual([]);

            callbacks["_transposition_0_2"]();
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.transpositionValues).toEqual([]);

            Singer.PitchActions.setRatioTranspose(1.5, 0, 3);
            callbacks["_transposition_ratio_0_3"]();
            expect(turtle.singer.transpositionRatios).toEqual([]);

            callbacks["_transposition_ratio_0_3"]();
            expect(turtle.singer.transpositionRatios).toEqual([]);

            Singer.PitchActions.invert("C", 4, "even", 0, 4);
            callbacks["_invert_0_4"]();
            expect(turtle.singer.invertList).toHaveLength(0);

            callbacks["_invert_0_4"]();
            expect(turtle.singer.invertList).toHaveLength(0);
        });

        test("setSemitoneTranspose preserves applied delta if invertList changes before clamp exit", () => {
            turtle.singer.invertList = [["C", 4, "even"]];
            Singer.PitchActions.setSemitoneTranspose(3, 0, 1);
            expect(turtle.singer.transposition).toBe(-3);

            // Invert clamp finishes while semitone transpose is still active
            turtle.singer.invertList = [];

            // Semitone clamp finishes: should undo -3 (restoring 0) rather than dynamically subtracting +3
            callbacks["_transposition_0_1"]();
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.transpositionValues).toEqual([]);
        });

        test("invert with invalid mode does not push to invertList or pop existing entries on cleanup", () => {
            Singer.PitchActions.invert("C", 4, "even", 0, 1);
            Singer.PitchActions.invert("D", 4, "invalid_mode", 0, 2);
            expect(turtle.singer.invertList).toHaveLength(1);

            callbacks["_invert_0_2"]();
            expect(turtle.singer.invertList).toHaveLength(1);
            expect(turtle.singer.invertList[0]).toEqual(["C", 4, "even"]);

            callbacks["_invert_0_1"]();
            expect(turtle.singer.invertList).toHaveLength(0);
        });
    });

    describe("concurrent re-entry listener disambiguation (real setTurtleListener)", () => {
        beforeEach(() => {
            turtle.listeners = {};
            activity.stage = {
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
            activity.logo.stage = activity.stage;
            activity.logo.turtles = activity.turtles;
            activity.logo.setTurtleListener = (t, name, cb) => {
                const tur = activity.turtles.ithTurtle(t);
                if (name in tur.listeners) {
                    activity.stage.removeEventListener(name, tur.listeners[name], false);
                }
                tur.listeners[name] = cb;
                activity.stage.addEventListener(name, cb, false);
            };
        });

        test("concurrent setScalarTranspose with undefined blk allocates suffixed listener names and cleans up independently", () => {
            Singer.PitchActions.setScalarTranspose(2, 0, undefined);
            expect("_scalar_transposition_0_undefined" in turtle.listeners).toBe(true);

            Singer.PitchActions.setScalarTranspose(3, 0, undefined);
            expect("_scalar_transposition_0_undefined_1" in turtle.listeners).toBe(true);
            expect(turtle.singer.scalarTransposition).toBe(5);

            // Fire inner callback
            turtle.listeners["_scalar_transposition_0_undefined_1"]();
            expect(turtle.singer.scalarTransposition).toBe(2);
            expect("_scalar_transposition_0_undefined_1" in turtle.listeners).toBe(false);
            expect("_scalar_transposition_0_undefined" in turtle.listeners).toBe(true);

            // Fire outer callback
            turtle.listeners["_scalar_transposition_0_undefined"]();
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect("_scalar_transposition_0_undefined" in turtle.listeners).toBe(false);
        });

        test("concurrent setSemitoneTranspose with identical blk allocates suffixed listener names and cleans up independently", () => {
            Singer.PitchActions.setSemitoneTranspose(4, 0, 1);
            expect("_transposition_0_1" in turtle.listeners).toBe(true);

            Singer.PitchActions.setSemitoneTranspose(7, 0, 1);
            expect("_transposition_0_1_1" in turtle.listeners).toBe(true);
            expect(turtle.singer.transposition).toBe(11);

            // Fire outer callback first (out of order)
            turtle.listeners["_transposition_0_1"]();
            expect(turtle.singer.transposition).toBe(7);
            expect("_transposition_0_1" in turtle.listeners).toBe(false);
            expect("_transposition_0_1_1" in turtle.listeners).toBe(true);

            // Fire inner callback second
            turtle.listeners["_transposition_0_1_1"]();
            expect(turtle.singer.transposition).toBe(0);
            expect("_transposition_0_1_1" in turtle.listeners).toBe(false);
        });

        test("concurrent setRatioTranspose with undefined blk allocates suffixed listener names and cleans up independently", () => {
            Singer.PitchActions.setRatioTranspose(1.5, 0, undefined);
            expect("_transposition_ratio_0_undefined" in turtle.listeners).toBe(true);

            Singer.PitchActions.setRatioTranspose(2.0, 0, undefined);
            expect("_transposition_ratio_0_undefined_1" in turtle.listeners).toBe(true);
            expect(turtle.singer.transpositionRatios).toEqual([1.5, 2.0]);

            turtle.listeners["_transposition_ratio_0_undefined"]();
            expect(turtle.singer.transpositionRatios).toEqual([2.0]);
            expect("_transposition_ratio_0_undefined" in turtle.listeners).toBe(false);

            turtle.listeners["_transposition_ratio_0_undefined_1"]();
            expect(turtle.singer.transpositionRatios).toEqual([]);
            expect("_transposition_ratio_0_undefined_1" in turtle.listeners).toBe(false);
        });

        test("concurrent invert with identical blk allocates suffixed listener names and cleans up independently", () => {
            Singer.PitchActions.invert("C", 4, "even", 0, 1);
            expect("_invert_0_1" in turtle.listeners).toBe(true);

            Singer.PitchActions.invert("G", 4, "odd", 0, 1);
            expect("_invert_0_1_1" in turtle.listeners).toBe(true);
            expect(turtle.singer.invertList).toHaveLength(2);

            turtle.listeners["_invert_0_1"]();
            expect(turtle.singer.invertList).toHaveLength(1);
            expect(turtle.singer.invertList[0]).toEqual(["G", 4, "odd"]);
            expect("_invert_0_1" in turtle.listeners).toBe(false);

            turtle.listeners["_invert_0_1_1"]();
            expect(turtle.singer.invertList).toHaveLength(0);
            expect("_invert_0_1_1" in turtle.listeners).toBe(false);
        });
    });
});
