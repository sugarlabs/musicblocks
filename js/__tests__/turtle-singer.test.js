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

global.DEFAULTVOLUME = 100;
global.TARGETBPM = 120;
global.TONEBPM = 60;
global.DEFAULTVOICE = "DEFAULTVOICE";
global.DEFAULTVOICES = ["DEFAULTVOICE"];
global.MIN_HIGHLIGHT_DURATION_MS = 100;
global.clampNumber = require("../utils/utils-logic").clampNumber;
const { saveMeterState, restoreMeterState } = require("../utils/musicutils-rhythm");
global.saveMeterState = saveMeterState;
global.restoreMeterState = restoreMeterState;

const Singer = require("../turtle-singer");
const { frequencyToPitch: realFrequencyToPitch } = require("../utils/musicutils-pitch");
const setupRhythmActions = require("../turtleactions/RhythmActions");

const mockGlobals = {
    getNote: jest.fn().mockReturnValue(["C", 4]),
    isCustomTemperament: jest.fn(),
    isEquallyTempered: jest.fn().mockReturnValue(true),
    temperamentHasRatios: jest.fn().mockReturnValue(false),
    isNonEDO: jest.fn().mockReturnValue(false),
    getStepSizeUp: jest.fn().mockReturnValue(1),
    getStepSizeDown: jest.fn().mockReturnValue(-1),
    numberToPitch: jest.fn().mockReturnValue(["C", 4]),
    pitchToNumber: jest.fn().mockReturnValue(60),
    getTemperament: jest.fn().mockReturnValue({ pitchNumber: 12 }),
    getCurrentEDO: jest.fn().mockReturnValue(12),
    getEdoNoteNamePosition: jest.fn().mockReturnValue(0),
    generateNoteNames: jest
        .fn()
        .mockReturnValue(["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]),
    parseNoteString: jest.fn().mockReturnValue(["C", 4]),
    getCachedPitchToFrequency: jest.fn().mockReturnValue(440),
    normalizeNoteAccidentals: jest.fn(note => note)
};

global.getNote = mockGlobals.getNote;
global.isCustomTemperament = mockGlobals.isCustomTemperament;
global.isEquallyTempered = mockGlobals.isEquallyTempered;
global.temperamentHasRatios = mockGlobals.temperamentHasRatios;
global.isNonEDO = mockGlobals.isNonEDO;
global.getStepSizeUp = mockGlobals.getStepSizeUp;
global.getStepSizeDown = mockGlobals.getStepSizeDown;
global.numberToPitch = mockGlobals.numberToPitch;
global.pitchToNumber = mockGlobals.pitchToNumber;
global.getTemperament = mockGlobals.getTemperament;
global.getCurrentEDO = mockGlobals.getCurrentEDO;
global.getEdoNoteNamePosition = mockGlobals.getEdoNoteNamePosition;
global.generateNoteNames = mockGlobals.generateNoteNames;
global.parseNoteString = mockGlobals.parseNoteString;
global.getCachedPitchToFrequency = mockGlobals.getCachedPitchToFrequency;
global.normalizeNoteAccidentals = mockGlobals.normalizeNoteAccidentals;
global.EDOBOUNDEXCEEDED = "Pitch index exceeds EDO range";

// addScalarTransposition's non-EDO branch looks up the mode's native EDO via
// these musicutils globals; provide them so the real function can run.
const musicUtils = require("../utils/musicutils");
global.keySignatureToMode = musicUtils.keySignatureToMode;
global.getSavedCustomModes = musicUtils.getSavedCustomModes;
global.SOLFEGENAMES1 = musicUtils.SOLFEGENAMES1;
global.NOTENAMES1 = musicUtils.NOTENAMES1;
const musicUtilsConstants = require("../utils/musicutils-constants");
global.FIXEDSOLFEGE = musicUtilsConstants.FIXEDSOLFEGE;
global.NOTESTEP = musicUtilsConstants.NOTESTEP;
global.SOLFATTRS = musicUtilsConstants.SOLFATTRS;
global.ACCIDENTALVALUES = musicUtilsConstants.ACCIDENTALVALUES;
global.ACCIDENTAL_SEMITONE_MAP = musicUtilsConstants.ACCIDENTAL_SEMITONE_MAP;
global.EQUIVALENTNATURALS = musicUtilsConstants.EQUIVALENTNATURALS;
global.getInterval = musicUtils.getInterval;
global.edoTransposition = musicUtils.edoTransposition;
global.edoTranspositionCents = musicUtils.edoTranspositionCents;
global.transposeInRatioTable = musicUtils.transposeInRatioTable;
global.noteIsSolfege = musicUtils.noteIsSolfege;
global.getSolfege = musicUtils.getSolfege;
global.last = array => (array && array.length > 0 ? array[array.length - 1] : null);
global.deepClone = value => {
    if (typeof structuredClone === "function") {
        return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value));
};

global.SEMITONES = 12;
global.pitchToFrequency = jest.fn().mockReturnValue(440);
global.rationalSum = jest.fn((a, b) => {
    return [[a[0] + b[0], a[1] + b[1]], null];
});

const createTurtleMock = () => ({
    turtles: [],
    singer: null,
    synthVolume: { DEFAULTVOICE: [100] },
    inNoteBlock: [0],
    notePitches: { 0: [] },
    noteOctaves: { 0: [] },
    noteCents: { 0: [] },
    noteHertz: { 0: [] }
});

const createActivityMock = turtleMock => {
    const activeHandles = new Set();
    return {
        stageDirty: false,
        stage: {},
        turtles: {
            ithTurtle: jest.fn().mockReturnValue(turtleMock),
            turtleList: [turtleMock]
        },
        blocks: {
            visible: true,
            unhighlight: jest.fn(),
            blockList: {
                mockBlk: {
                    connections: [0, 0]
                }
            }
        },
        logo: {
            synth: {
                setMasterVolume: jest.fn(),
                setVolume: jest.fn(),
                rampTo: jest.fn(),
                trigger: jest.fn()
            },
            pitchDrumMatrix: { addRowBlock: jest.fn() },
            notation: { notationInsertTie: jest.fn(), notationRemoveTie: jest.fn() },
            firstNoteTime: null,
            stopTurtle: false,
            _timerManager: {
                _handles: activeHandles,
                setGuardedTimeout: jest.fn((cb, delay, guard) => {
                    let id;
                    id = setTimeout(() => {
                        activeHandles.delete(id);
                        if (!guard || !guard()) cb();
                    }, delay);
                    activeHandles.add(id);
                    return id;
                }),
                setTimeout: jest.fn((cb, delay) => {
                    let id;
                    id = setTimeout(() => {
                        activeHandles.delete(id);
                        cb();
                    }, delay);
                    activeHandles.add(id);
                    return id;
                }),
                clearTimeout: jest.fn(id => {
                    activeHandles.delete(id);
                    clearTimeout(id);
                }),
                clearAll: jest.fn(() => {
                    let count = 0;
                    for (const id of activeHandles) {
                        clearTimeout(id);
                        count++;
                    }
                    activeHandles.clear();
                    return count;
                })
            },
            inPitchDrumMatrix: false,
            inMatrix: false,
            clearNoteParams: jest.fn(),
            doStopTurtles: jest.fn(() => {
                turtleMock.singer._unhighlightTimers = {};
            }),
            specialArgs: []
        }
    };
};

const createLogoMock = activityMock => ({
    activity: activityMock,
    synth: {
        setMasterVolume: jest.fn(),
        resetMasterVolume: jest.fn(),
        setVolume: jest.fn(),
        rampTo: jest.fn(),
        getFrequency: jest.fn(),
        getCustomFrequency: jest.fn()
    },
    inPitchDrumMatrix: false,
    inMatrix: false,
    clearNoteParams: jest.fn(),
    runWithoutNotation: jest.fn((_turtle, run) => run())
});

describe("Singer Class", () => {
    let turtleMock;
    let activityMock;
    let logoMock;
    let singer;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
        singer = new Singer(turtleMock);
    });

    test("should initialize with correct default values", () => {
        expect(singer.turtle).toBe(turtleMock);
        expect(singer.turtles).toBe(turtleMock.turtles);
        expect(singer.defaultNoteValue).toBe(4);
        expect(singer.register).toBe(0);
        expect(singer.beatFactor).toBe(1);
        expect(singer.currentOctave).toBe(4);
    });

    test("keeps representative music state isolated between turtles", () => {
        const secondSinger = new Singer(createTurtleMock());

        singer.currentOctave = 7;
        singer.swing = [0.5];
        singer.vibratoRate = [12];
        singer.suppressOutput = true;

        expect(secondSinger.currentOctave).toBe(4);
        expect(secondSinger.swing).toEqual([]);
        expect(secondSinger.vibratoRate).toEqual([]);
        expect(secondSinger.suppressOutput).toBe(false);
    });

    describe("reset()", () => {
        test("should restore all musical runtime state to canonical defaults", () => {
            singer.register = 3;
            singer.currentOctave = 7;
            singer.beatFactor = 4;
            singer.swing = [0.5];
            singer.tie = true;
            singer.staccato = [0.25];
            singer.instrumentNames = ["piano", "drum"];
            singer.inCrescendo = [true];
            singer.notesPlayed = [5, 10];
            singer.activeVoices.add("piano");

            singer.reset(false);

            expect(singer.register).toBe(0);
            expect(singer.currentOctave).toBe(4);
            expect(singer.beatFactor).toBe(1);
            expect(singer.swing).toEqual([]);
            expect(singer.tie).toBe(false);
            expect(singer.staccato).toEqual([]);
            expect(singer.instrumentNames).toEqual([]);
            expect(singer.inCrescendo).toEqual([]);
            expect(singer.notesPlayed).toEqual([0, 1]);
            expect(singer.activeVoices.size).toBe(0);
            expect(singer.suppressOutput).toBe(false);
        });

        test("should respect suppressOutput parameter when passed true", () => {
            singer.reset(true);
            expect(singer.suppressOutput).toBe(true);

            singer.reset(false);
            expect(singer.suppressOutput).toBe(false);
        });

        test("re-calling reset() produces isolated reference structures", () => {
            singer.reset(false);
            const notes1 = singer.notesPlayed;
            const instruments1 = singer.instrumentNames;

            singer.reset(false);
            expect(singer.notesPlayed).not.toBe(notes1);
            expect(singer.instrumentNames).not.toBe(instruments1);
            expect(singer.notesPlayed).toEqual([0, 1]);
        });

        test("should not invoke killAllVoices() during pure state reset", () => {
            singer.killAllVoices = jest.fn();
            singer.reset(false);
            expect(singer.killAllVoices).not.toHaveBeenCalled();
        });

        test("should preserve pre-configured synthVolume across reset()", () => {
            singer.synthVolume = { "guitar": [100], "electronic synth": [80] };
            singer.reset(false);
            expect(singer.synthVolume).toEqual({ "guitar": [100], "electronic synth": [80] });
        });

        test("should clear activeNoteEndAt on reset()", () => {
            singer.activeNoteEndAt = Date.now() + 5000;
            singer.reset(false);
            expect(singer.activeNoteEndAt).toBe(0);
        });
    });

    test("dropPendingNotes() forgets the notes it had started", () => {
        singer.inNoteBlock = [12, 14];
        singer.multipleVoices = true;
        singer.noteValue = { 12: 4, 14: 8 };
        singer.notePitches = { 12: ["G"], 14: ["A"] };
        singer.nestedNoteTime = [undefined, 1 / 8];
        singer.turtleTime = 3;

        singer.dropPendingNotes();

        expect(singer.inNoteBlock).toEqual([]);
        expect(singer.multipleVoices).toBe(false);
        expect(singer.noteValue).toEqual({});
        expect(singer.notePitches).toEqual({});
        expect(singer.nestedNoteTime).toEqual([]);
        expect(singer.turtleTime).toBe(3);
    });

    test("should correctly add scalar transposition", () => {
        const result = Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, 2);
        expect(result).toEqual(["C", 4]);
    });

    test("should return promptly for a huge finite step count instead of hanging", () => {
        const start = Date.now();
        const result = Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, 1e308);
        expect(Date.now() - start).toBeLessThan(5000);
        expect(result).toEqual(["C", 4]);
    });

    test("should clamp non-finite step counts instead of hanging", () => {
        // Under this suite's getNote mock every walk returns ["C", 4], so
        // the capped Infinity walks and the unchanged NaN both read the
        // same; the real-getNote suite below pins the actual notes.
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, Infinity)).toEqual([
            "C",
            4
        ]);
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, -Infinity)).toEqual([
            "C",
            4
        ]);
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, NaN)).toEqual(["C", 4]);
    });

    test("should correctly calculate scalar distance", () => {
        const result = Singer.scalarDistance(logoMock, turtleMock, 60, 62);
        expect(result).toBeGreaterThan(0);
    });

    describe("calculateInvert", () => {
        let originalGetNote;
        let originalPitchToNumber;

        beforeEach(() => {
            originalGetNote = global.getNote;
            originalPitchToNumber = global.pitchToNumber;
        });

        afterEach(() => {
            global.getNote = originalGetNote;
            global.pitchToNumber = originalPitchToNumber;
        });

        test("should return 0 when invertList is empty", () => {
            const result = Singer.calculateInvert(logoMock, turtleMock, "C", 4);
            expect(result).toBe(0);
        });

        test("should correctly calculate single even inversion delta", () => {
            const noteMap = { C: 39, D: 41, E: 43 };
            global.getNote = jest.fn((note, octave) => [note, octave]);
            global.pitchToNumber = jest.fn(
                (note, octave) => (noteMap[note] || 39) + (octave - 4) * 12
            );

            turtleMock.singer.pitchNumberOffset = 39;
            turtleMock.singer.invertList = [["D", 4, "even"]];

            // Invert C4 (0) around D4 (2): stepDelta = 2 - 0 = 2 -> delta = 2 (inverts to E4)
            const result = Singer.calculateInvert(logoMock, turtleMock, "C", 4);
            expect(result).toBe(2);
        });

        test("should correctly calculate single odd inversion delta", () => {
            const noteMap = { C: 39, D: 41, E: 43 };
            global.getNote = jest.fn((note, octave) => [note, octave]);
            global.pitchToNumber = jest.fn(
                (note, octave) => (noteMap[note] || 39) + (octave - 4) * 12
            );

            turtleMock.singer.pitchNumberOffset = 39;
            turtleMock.singer.invertList = [["C", 4, "odd"]];

            // Invert C4 (0) around C4 odd axis: stepDelta = 0 - 0 + 0.5 = 0.5 -> delta = 0.5
            const result = Singer.calculateInvert(logoMock, turtleMock, "C", 4);
            expect(result).toBe(0.5);
        });

        test("should calculate correct pitch for nested multiple inversions without corrupting intermediate pitch", () => {
            const noteMap = { C: 39, D: 41, E: 43 };
            global.getNote = jest.fn((note, octave) => [note, octave]);
            global.pitchToNumber = jest.fn(
                (note, octave) => (noteMap[note] || 39) + (octave - 4) * 12
            );

            turtleMock.singer.pitchNumberOffset = 39;
            // Nested inversions: outer is D4 (2), inner is E4 (4)
            turtleMock.singer.invertList = [
                ["D", 4, "even"],
                ["E", 4, "even"]
            ];

            // Inner inversion (E4=4): C4 (0) reflects around 4 -> 8 (G#4). stepDelta1 = 4 - 0 = 4.
            // Outer inversion (D4=2): 8 reflects around 2 -> -4 (G#3). stepDelta2 = 2 - 8 = -6.
            // Net delta = 4 + (-6) = -2 (transposition = 2 * delta = -4, taking C4 to -4).
            const result = Singer.calculateInvert(logoMock, turtleMock, "C", 4);
            expect(result).toBe(-2);
        });

        test("should correctly invert through three nested layers", () => {
            const noteMap = { C: 39, D: 41, E: 43 };
            global.getNote = jest.fn((note, octave) => [note, octave]);
            global.pitchToNumber = jest.fn(
                (note, octave) => (noteMap[note] || 39) + (octave - 4) * 12
            );

            turtleMock.singer.pitchNumberOffset = 39;
            // Three nested clamps: outer C4 (0), middle D4 (2), inner E4 (4)
            turtleMock.singer.invertList = [
                ["C", 4, "even"],
                ["D", 4, "even"],
                ["E", 4, "even"]
            ];

            // Inner E4: 0 -> 8, stepDelta = 4
            // Middle D4: 8 -> -4, stepDelta = -6
            // Outer C4: -4 -> 4, stepDelta = 4
            // Total delta = 4 + (-6) + 4 = 2 (transposition = 4, takes C4 to E4=4)
            const result = Singer.calculateInvert(logoMock, turtleMock, "C", 4);
            expect(result).toBe(2);
        });

        test("should resolve target note without forwarding cents and evaluate axis at 0", () => {
            global.getNote = jest.fn((note, octave, transposition) => [
                note,
                octave,
                transposition * 100
            ]);
            turtleMock.singer.invertList = [["D", 4, "even"]];

            Singer.calculateInvert(logoMock, turtleMock, "C", 4, 35);

            // Target-note lookup receives 0 cents; the original cents are applied separately
            // in the pitch calculation to avoid double-counting.
            expect(global.getNote).toHaveBeenNthCalledWith(
                1,
                "C",
                4,
                0,
                turtleMock.singer.keySignature,
                turtleMock.singer.movable,
                null,
                activityMock.errorMsg,
                activityMock.logo.synth.inTemperament
            );

            // Second call evaluates inversion center axis at 0 semitones
            expect(global.getNote).toHaveBeenNthCalledWith(
                2,
                "D",
                4,
                0,
                turtleMock.singer.keySignature,
                turtleMock.singer.movable,
                null,
                activityMock.errorMsg,
                activityMock.logo.synth.inTemperament
            );
        });

        test("should not double-count cents in equal19 inversion", () => {
            global.getNote = musicUtils.getNote;
            global.pitchToNumber = musicUtils.pitchToNumber;
            global.getCurrentEDO = () => 19;

            turtleMock.singer.keySignature = "C major";
            turtleMock.singer.movable = false;
            activityMock.logo.synth.inTemperament = "equal19";

            turtleMock.singer.pitchNumberOffset = musicUtils.pitchToNumber(
                "C",
                4,
                "C major",
                "equal19"
            );

            turtleMock.singer.invertList = [["C", 4, "even"]];

            const delta = Singer.calculateInvert(logoMock, turtleMock, "C", 4, 35);

            expect(delta).toBeCloseTo(-(35 * 19) / 1200, 6);
        });

        test("should preserve microtonal cents precision and calculate exact inversion delta with real getNote", () => {
            global.getNote = musicUtils.getNote;
            global.pitchToNumber = musicUtils.pitchToNumber;
            global.getCurrentEDO = () => 12;

            turtleMock.singer.pitchNumberOffset = 39;
            turtleMock.singer.keySignature = "C major";
            turtleMock.singer.movable = false;
            activityMock.logo.synth.inTemperament = "equal";

            // Invert C4 + 35 cents across D4 (even mode)
            // num1 = 39 - 39 + 0.35 = 0.35
            // num2 = 41 - 39 + 0 = 2.0
            // stepDelta = 2.0 - 0.35 = 1.65
            turtleMock.singer.invertList = [["D", 4, "even"]];
            const deltaPositive = Singer.calculateInvert(logoMock, turtleMock, "C", 4, 35);
            expect(deltaPositive).toBeCloseTo(1.65, 4);

            // Verify the inverted note resolved through real getNote with (2 * delta + cents / 100):
            // Transposition = 2 * 1.65 + 0.35 = 3.65 semitones above C4 (39 + 3.65 = 42.65 semitones = E4 - 35 cents)
            const invertedNote = musicUtils.getNote(
                "C",
                4,
                2 * deltaPositive + 0.35,
                "C major",
                false,
                null,
                () => {},
                "equal"
            );
            const invertedPitch =
                musicUtils.pitchToNumber(invertedNote[0], invertedNote[1], "C major", "equal") +
                invertedNote[2] / 100;
            expect(invertedPitch).toBeCloseTo(42.65, 4);

            // Invert C4 - 35 cents across D4 (even mode)
            // num1 = 39 - 39 - 0.35 = -0.35
            // num2 = 41 - 39 = 2.0
            // stepDelta = 2.0 - (-0.35) = 2.35
            const deltaNegative = Singer.calculateInvert(logoMock, turtleMock, "C", 4, -35);
            expect(deltaNegative).toBeCloseTo(2.35, 4);

            // Verify negative cents inverted note: 2 * 2.35 - 0.35 = 4.35 semitones above C4 (E4 + 35 cents)
            const invertedNegative = musicUtils.getNote(
                "C",
                4,
                2 * deltaNegative - 0.35,
                "C major",
                false,
                null,
                () => {},
                "equal"
            );
            const invertedNegativePitch =
                musicUtils.pitchToNumber(
                    invertedNegative[0],
                    invertedNegative[1],
                    "C major",
                    "equal"
                ) +
                invertedNegative[2] / 100;
            expect(invertedNegativePitch).toBeCloseTo(43.35, 4);
        });

        test("should preserve microtonal precision across nested multiple inversions", () => {
            global.getNote = musicUtils.getNote;
            global.pitchToNumber = musicUtils.pitchToNumber;
            global.getCurrentEDO = () => 12;

            turtleMock.singer.pitchNumberOffset = 39;
            turtleMock.singer.keySignature = "C major";
            turtleMock.singer.movable = false;
            activityMock.logo.synth.inTemperament = "equal";

            // Invert C4 + 20 cents:
            // 1st layer: Invert around D4 (even): num1 = 0.2, num2 = 2.0 -> stepDelta = 1.8, num1 becomes 3.8 (E4 - 20 cents)
            // 2nd layer: Invert around E4 (even): num2 = 4.0 -> stepDelta = 4.0 - 3.8 = 0.2, num1 becomes 4.2 (E4 + 20 cents)
            // Total delta = 1.8 + 0.2 = 2.0
            turtleMock.singer.invertList = [
                ["E", 4, "even"],
                ["D", 4, "even"]
            ];

            const delta = Singer.calculateInvert(logoMock, turtleMock, "C", 4, 20);
            expect(delta).toBeCloseTo(2.0, 4);
        });
    });

    test("should set master volume correctly", () => {
        Singer.setMasterVolume(logoMock, 50, "mockBlk");
        expect(logoMock.synth.setMasterVolume).toHaveBeenCalledWith(50, 0, 0);
    });

    test("should set synth volume correctly", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "noise1", 80, "mockBlk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(
            turtleMock,
            "noise1",
            80 / 25,
            "mockBlk"
        );
    });
});

describe("State initialization — note parameters", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize scalarTransposition to 0", () => {
        expect(singer.scalarTransposition).toBe(0);
    });

    test("should initialize transposition to 0", () => {
        expect(singer.transposition).toBe(0);
    });

    test("should initialize dotCount to 0", () => {
        expect(singer.dotCount).toBe(0);
    });

    test("should initialize register to 0", () => {
        expect(singer.register).toBe(0);
    });

    test("should initialize defaultNoteValue to 4", () => {
        expect(singer.defaultNoteValue).toBe(4);
    });

    test("should initialize beatFactor to 1", () => {
        expect(singer.beatFactor).toBe(1);
    });

    test("should initialize pitchNumberOffset to 39 (C4)", () => {
        // The offset is C4 counted in the current temperament; this file mocks
        // pitchToNumber, so count it with the real one.
        const mockedPitchToNumber = global.pitchToNumber;
        global.pitchToNumber = musicUtils.pitchToNumber;
        try {
            expect(singer.pitchNumberOffset).toBe(39);
        } finally {
            global.pitchToNumber = mockedPitchToNumber;
        }
    });

    test("should initialize currentOctave to 4", () => {
        expect(singer.currentOctave).toBe(4);
    });

    test("should initialize noteDirection to 0", () => {
        expect(singer.noteDirection).toBe(0);
    });

    test("should initialize lastNotePlayed to null", () => {
        expect(singer.lastNotePlayed).toBeNull();
    });

    test("should initialize previousNotePlayed to null", () => {
        expect(singer.previousNotePlayed).toBeNull();
    });

    test("should initialize noteStatus to null", () => {
        expect(singer.noteStatus).toBeNull();
    });
});

describe("State initialization — time signature and beats", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize beatsPerMeasure to 4", () => {
        expect(singer.beatsPerMeasure).toBe(4);
    });

    test("should initialize noteValuePerBeat to 4", () => {
        expect(singer.noteValuePerBeat).toBe(4);
    });

    test("should initialize currentBeat to 0", () => {
        expect(singer.currentBeat).toBe(0);
    });

    test("should initialize currentMeasure to 0", () => {
        expect(singer.currentMeasure).toBe(0);
    });

    test("should initialize pickup to 0", () => {
        expect(singer.pickup).toBe(0);
    });

    test("should initialize bpm as empty array", () => {
        expect(singer.bpm).toEqual([]);
    });

    test("should initialize turtleTime to 0", () => {
        expect(singer.turtleTime).toBe(0);
    });

    test("should initialize previousTurtleTime to 0", () => {
        expect(singer.previousTurtleTime).toBe(0);
    });
});

describe("State initialization — BPM and tempo", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize duplicateFactor to 1", () => {
        expect(singer.duplicateFactor).toBe(1);
    });

    test("should initialize skipFactor to 1", () => {
        expect(singer.skipFactor).toBe(1);
    });

    test("should initialize skipIndex to 0", () => {
        expect(singer.skipIndex).toBe(0);
    });

    test("should initialize dispatchFactor to 1", () => {
        expect(singer.dispatchFactor).toBe(1);
    });

    test("should initialize drift to 0", () => {
        expect(singer.drift).toBe(0);
    });

    test("should initialize maxLagCorrectionRatio to 0.25", () => {
        expect(singer.maxLagCorrectionRatio).toBe(0.25);
    });
});

describe("State initialization — musical properties", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize keySignature to 'C major'", () => {
        expect(singer.keySignature).toBe("C major");
    });

    test("should initialize movable to false (fixed solfege)", () => {
        expect(singer.movable).toBe(false);
    });

    test("should initialize notesPlayed to [0, 1]", () => {
        expect(singer.notesPlayed).toEqual([0, 1]);
    });

    test("should initialize whichNoteToCount to 1", () => {
        expect(singer.whichNoteToCount).toBe(1);
    });

    test("should initialize tallyNotes to 0", () => {
        expect(singer.tallyNotes).toBe(0);
    });

    test("should initialize tie to false", () => {
        expect(singer.tie).toBe(false);
    });

    test("should initialize swingCarryOver to 0", () => {
        expect(singer.swingCarryOver).toBe(0);
    });

    test("should initialize tieCarryOver to 0", () => {
        expect(singer.tieCarryOver).toBe(0);
    });

    test("should initialize glideOverride to 0", () => {
        expect(singer.glideOverride).toBe(0);
    });

    test("should initialize multipleVoices to false", () => {
        expect(singer.multipleVoices).toBe(false);
    });

    test("should initialize defaultStrongBeats to false", () => {
        expect(singer.defaultStrongBeats).toBe(false);
    });
});

describe("State initialization — empty arrays and objects", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize inNoteBlock as empty array", () => {
        expect(singer.inNoteBlock).toEqual([]);
    });

    test("should initialize instrumentNames as empty array", () => {
        expect(singer.instrumentNames).toEqual([]);
    });

    test("should initialize intervals as empty array", () => {
        expect(singer.intervals).toEqual([]);
    });

    test("should initialize semitoneIntervals as empty array", () => {
        expect(singer.semitoneIntervals).toEqual([]);
    });

    test("should initialize staccato as empty array", () => {
        expect(singer.staccato).toEqual([]);
    });

    test("should initialize glide as empty array", () => {
        expect(singer.glide).toEqual([]);
    });

    test("should initialize swing as empty array", () => {
        expect(singer.swing).toEqual([]);
    });

    test("should initialize voices as empty array", () => {
        expect(singer.voices).toEqual([]);
    });

    test("should initialize backward as empty array", () => {
        expect(singer.backward).toEqual([]);
    });

    test("should initialize invertList as empty array", () => {
        expect(singer.invertList).toEqual([]);
    });

    test("should initialize beatList as empty array", () => {
        expect(singer.beatList).toEqual([]);
    });

    test("should initialize factorList as empty array", () => {
        expect(singer.factorList).toEqual([]);
    });

    test("should initialize oscList as empty object", () => {
        expect(singer.oscList).toEqual({});
    });

    test("should initialize pitchDrumTable as empty object", () => {
        expect(singer.pitchDrumTable).toEqual({});
    });

    test("should initialize synthVolume as empty object", () => {
        expect(singer.synthVolume).toEqual({});
    });
});

describe("State initialization — fill and mode flags", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize pushedNote to false", () => {
        expect(singer.pushedNote).toBe(false);
    });

    test("should initialize inDefineMode to false", () => {
        expect(singer.inDefineMode).toBe(false);
    });

    test("should initialize suppressOutput to false", () => {
        expect(singer.suppressOutput).toBe(false);
    });
});

describe("State initialization — effects parameters", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize vibratoIntensity as empty array", () => {
        expect(singer.vibratoIntensity).toEqual([]);
    });

    test("should initialize vibratoRate as empty array", () => {
        expect(singer.vibratoRate).toEqual([]);
    });

    test("should initialize distortionAmount as empty array", () => {
        expect(singer.distortionAmount).toEqual([]);
    });

    test("should initialize tremoloFrequency as empty array", () => {
        expect(singer.tremoloFrequency).toEqual([]);
    });

    test("should initialize tremoloDepth as empty array", () => {
        expect(singer.tremoloDepth).toEqual([]);
    });

    test("should initialize panner to null", () => {
        expect(singer.panner).toBeNull();
    });

    test("should dispose the panner when a new run resets the singer", () => {
        const panner = { dispose: jest.fn() };
        singer.panner = panner;

        singer.reset();

        expect(panner.dispose).toHaveBeenCalled();
        expect(singer.panner).toBeNull();
    });
});

describe("State initialization — crescendo", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should initialize inCrescendo as empty array", () => {
        expect(singer.inCrescendo).toEqual([]);
    });

    test("should initialize crescendoDelta as empty array", () => {
        expect(singer.crescendoDelta).toEqual([]);
    });

    test("should initialize crescendoInitialVolume with DEFAULTVOICE at DEFAULTVOLUME", () => {
        expect(singer.crescendoInitialVolume).toEqual({
            DEFAULTVOICE: [100]
        });
    });
});

describe("inNoteBlock behavior", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should start with empty inNoteBlock array", () => {
        expect(singer.inNoteBlock).toEqual([]);
        expect(singer.inNoteBlock.length).toBe(0);
    });

    test("should be able to push note block IDs", () => {
        singer.inNoteBlock.push(1);
        expect(singer.inNoteBlock.length).toBe(1);
        expect(singer.inNoteBlock[0]).toBe(1);
    });

    test("should track multiple nested note blocks", () => {
        singer.inNoteBlock.push(1);
        singer.inNoteBlock.push(2);
        expect(singer.inNoteBlock.length).toBe(2);
    });

    test("should be able to pop note block IDs", () => {
        singer.inNoteBlock.push(1);
        singer.inNoteBlock.push(2);
        singer.inNoteBlock.pop();
        expect(singer.inNoteBlock.length).toBe(1);
        expect(singer.inNoteBlock[0]).toBe(1);
    });

    test("should report not in note block when array is empty", () => {
        expect(singer.inNoteBlock.length).toBe(0);
    });

    test("should report in note block when array has entries", () => {
        singer.inNoteBlock.push(5);
        expect(singer.inNoteBlock.length).toBeGreaterThan(0);
    });
});

describe("setMasterVolume edge cases", () => {
    let turtleMock;
    let activityMock;
    let logoMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
    });

    test("should clamp volume to 0 when negative", () => {
        Singer.setMasterVolume(logoMock, -10);
        expect(logoMock.synth.setMasterVolume).toHaveBeenCalledWith(0);
    });

    test("should clamp volume to 100 when above 100", () => {
        Singer.setMasterVolume(logoMock, 150);
        expect(logoMock.synth.setMasterVolume).toHaveBeenCalledWith(100);
    });

    test("should pass volume as-is when within range", () => {
        Singer.setMasterVolume(logoMock, 50);
        expect(logoMock.synth.setMasterVolume).toHaveBeenCalledWith(50);
    });

    test("should handle volume of exactly 0", () => {
        Singer.setMasterVolume(logoMock, 0);
        expect(logoMock.synth.setMasterVolume).toHaveBeenCalledWith(0);
    });

    test("should handle volume of exactly 100", () => {
        Singer.setMasterVolume(logoMock, 100);
        expect(logoMock.synth.setMasterVolume).toHaveBeenCalledWith(100);
    });

    test("should push volume to all turtle synthVolumes", () => {
        // setMasterVolume iterates over existing keys in synthVolume
        turtleMock.singer.synthVolume = { DEFAULTVOICE: [100] };
        Singer.setMasterVolume(logoMock, 75);
        expect(turtleMock.singer.synthVolume.DEFAULTVOICE).toContain(75);
    });

    test("should forget volumes asked for instruments that are not loaded yet", () => {
        logoMock.synth.clearRequestedVolumes = jest.fn();
        Singer.setMasterVolume(logoMock, 75);
        expect(logoMock.synth.clearRequestedVolumes).toHaveBeenCalled();
    });
});

describe("resetMasterVolume", () => {
    let turtleMock;
    let activityMock;
    let logoMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
    });

    test("should discard a level left behind by an interrupted clamp", () => {
        Singer.masterVolume.push(10);
        Singer.resetMasterVolume(logoMock);
        expect(Singer.masterVolume).toEqual([100]);
    });

    test("should discard every level when several were left behind", () => {
        Singer.masterVolume.push(30, 10);
        Singer.resetMasterVolume(logoMock);
        expect(Singer.masterVolume).toEqual([100]);
    });

    test("should restore the base level when it was overwritten in place", () => {
        Singer.masterVolume[0] = 10;
        Singer.resetMasterVolume(logoMock);
        expect(Singer.masterVolume).toEqual([100]);
    });

    test("should put the output back to its fresh load level", () => {
        Singer.masterVolume.push(0);
        Singer.resetMasterVolume(logoMock);
        expect(logoMock.synth.resetMasterVolume).toHaveBeenCalled();
    });

    test("should leave the output alone rather than ramping it to the default level", () => {
        Singer.masterVolume.push(10);
        Singer.resetMasterVolume(logoMock);
        expect(logoMock.synth.setMasterVolume).not.toHaveBeenCalled();
    });

    test("should return each synth to the default level", () => {
        turtleMock.singer.synthVolume = { "electronic synth": [30, 10] };
        Singer.resetMasterVolume(logoMock);
        expect(turtleMock.singer.synthVolume["electronic synth"]).toEqual([100, 100]);
    });

    test("should keep the synth stack depth so a pending clamp can still unwind", () => {
        turtleMock.singer.synthVolume = { "electronic synth": [30, 20, 10] };
        Singer.resetMasterVolume(logoMock);
        expect(turtleMock.singer.synthVolume["electronic synth"]).toHaveLength(3);
    });

    test("should forget volumes asked for instruments that are not loaded yet", () => {
        logoMock.synth.clearRequestedVolumes = jest.fn();
        Singer.resetMasterVolume(logoMock);
        expect(logoMock.synth.clearRequestedVolumes).toHaveBeenCalled();
    });
});

describe("setSynthVolume edge cases", () => {
    let turtleMock;
    let logoMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        const activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
    });

    test("should divide noise1 volume by 25", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "noise1", 100, "blk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(turtleMock, "noise1", 4, "blk");
    });

    test("should divide noise2 volume by 25", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "noise2", 50, "blk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(turtleMock, "noise2", 2, "blk");
    });

    test("should divide noise3 volume by 25", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "noise3", 75, "blk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(turtleMock, "noise3", 3, "blk");
    });

    test("should pass full volume for non-noise synths", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "piano", 80, "blk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(turtleMock, "piano", 80, "blk");
    });

    test("should clamp negative volume to 0", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "piano", -20, "blk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(turtleMock, "piano", 0, "blk");
    });

    test("should clamp volume above 100 to 100", () => {
        Singer.setSynthVolume(logoMock, turtleMock, "piano", 200, "blk");
        expect(logoMock.synth.setVolume).toHaveBeenCalledWith(turtleMock, "piano", 100, "blk");
    });
});

describe("Musical state mutability", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should allow updating keySignature", () => {
        singer.keySignature = "G major";
        expect(singer.keySignature).toBe("G major");
    });

    test("should allow updating beatsPerMeasure", () => {
        singer.beatsPerMeasure = 3;
        expect(singer.beatsPerMeasure).toBe(3);
    });

    test("should allow updating noteValuePerBeat", () => {
        singer.noteValuePerBeat = 8;
        expect(singer.noteValuePerBeat).toBe(8);
    });

    test("should allow updating currentBeat", () => {
        singer.currentBeat = 2;
        expect(singer.currentBeat).toBe(2);
    });

    test("should allow updating currentMeasure", () => {
        singer.currentMeasure = 5;
        expect(singer.currentMeasure).toBe(5);
    });

    test("should allow toggling tie", () => {
        singer.tie = true;
        expect(singer.tie).toBe(true);
        singer.tie = false;
        expect(singer.tie).toBe(false);
    });

    test("should allow updating register", () => {
        singer.register = 2;
        expect(singer.register).toBe(2);
    });

    test("should allow pushing to bpm array", () => {
        singer.bpm.push(120);
        expect(singer.bpm).toEqual([120]);
        singer.bpm.push(90);
        expect(singer.bpm).toEqual([120, 90]);
    });

    test("should allow pushing instruments", () => {
        singer.instrumentNames.push("piano");
        singer.instrumentNames.push("violin");
        expect(singer.instrumentNames).toEqual(["piano", "violin"]);
    });

    test("should allow updating scalarTransposition", () => {
        singer.scalarTransposition = 3;
        expect(singer.scalarTransposition).toBe(3);
    });

    test("should allow updating transposition", () => {
        singer.transposition = -2;
        expect(singer.transposition).toBe(-2);
    });

    test("should allow updating duplicateFactor", () => {
        singer.duplicateFactor = 3;
        expect(singer.duplicateFactor).toBe(3);
    });
});

describe("killAllVoices lifecycle safety", () => {
    let singer;

    beforeEach(() => {
        const turtleMock = createTurtleMock();
        singer = new Singer(turtleMock);
    });

    test("should stop, release, or disconnect all active voices and clear set", () => {
        const stopMock = jest.fn();
        const releaseMock = jest.fn();
        const disconnectMock = jest.fn();

        const voice1 = { stop: stopMock };
        const voice2 = { releaseAll: releaseMock };
        const voice3 = { disconnect: disconnectMock };

        singer.activeVoices.add(voice1);
        singer.activeVoices.add(voice2);
        singer.activeVoices.add(voice3);

        singer.killAllVoices();

        expect(stopMock).toHaveBeenCalled();
        expect(releaseMock).toHaveBeenCalled();
        expect(disconnectMock).toHaveBeenCalled();
        expect(singer.activeVoices.size).toBe(0);
    });

    test("should ignore errors from already stopped nodes", () => {
        const voice = {
            stop: jest.fn(() => {
                throw new Error("already stopped");
            })
        };

        singer.activeVoices.add(voice);

        expect(() => singer.killAllVoices()).not.toThrow();
        expect(singer.activeVoices.size).toBe(0);
    });
});

const NOTE_HISTORY_CASES = [
    ["both notes set", ["G4", 4], ["F4", 4]],
    ["no notes played yet", null, null],
    ["only a last note", ["G4", 4], null]
];

// Counted flows: one that plays notes, one that plays nothing, and one that
// reports an error part way through and then returns normally.
const countedFlows = (singer, errorMsg) => ({
    "steps up to B4": () => {
        singer.lastNotePlayed = ["B4", 4];
        singer.previousNotePlayed = ["A4", 4];
    },
    "plays nothing": () => {},
    "reports an error and returns": () => {
        singer.lastNotePlayed = ["A4", 4];
        errorMsg("counting failed");
    }
});

const NOTE_HISTORY_FLOWS = ["steps up to B4", "plays nothing", "reports an error and returns"];

describe("numberOfNotes — state restoration and tally logic", () => {
    let turtleMock;
    let activityMock;
    let logoMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);

        // Extend minimal state
        turtleMock.x = 10;
        turtleMock.y = 20;
        turtleMock.orientation = 90;
        turtleMock.endOfClampSignals = {};
        turtleMock.butNotThese = {};
        turtleMock.running = false;
        turtleMock.painter = {
            color: "red",
            value: 1,
            chroma: 2,
            stroke: 3,
            canvasAlpha: 1,
            penState: true,
            doPenUp: jest.fn(() => {
                turtleMock.painter.penState = false;
            }),
            doSetXY: jest.fn(),
            doSetHeading: jest.fn()
        };

        activityMock = {
            turtles: {
                ithTurtle: jest.fn().mockReturnValue(turtleMock),
                getTurtle: jest.fn().mockReturnValue({ queue: [] }),
                turtleList: [turtleMock]
            }
        };

        // numberOfNotes reads the saved state off the logo it is handed and
        // restores it onto activity.logo. Those are the same object at runtime,
        // so the mock has to share one object too.
        logoMock = {
            activity: activityMock,
            runFromBlockNow: jest.fn(() => {
                turtleMock.singer.tallyNotes += 5;
            }),
            runWithoutNotation: jest.fn((_turtle, run) => run()),
            boxes: {},
            turtleHeaps: { 0: [] },
            turtleDicts: { 0: {} }
        };
        activityMock.logo = logoMock;
    });

    test("should restore the font after counting", () => {
        turtleMock.painter._font = "sans-serif";
        // The counted stack runs Set font.
        logoMock.runFromBlockNow = jest.fn(() => {
            turtleMock.painter._font = "Courier";
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(logoMock.runFromBlockNow).toHaveBeenCalled();
        expect(turtleMock.painter._font).toBe("sans-serif");
    });

    test("should keep the counted stack out of the notation", () => {
        logoMock.runWithoutNotation = jest.fn();

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(logoMock.runWithoutNotation).toHaveBeenCalledWith(0, expect.any(Function));
        expect(logoMock.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("should return tally difference and restore state", () => {
        turtleMock.singer.tallyNotes = 2;

        const result = Singer.numberOfNotes(logoMock, 0, 123);

        expect(result).toBe(5);
        expect(turtleMock.singer.tallyNotes).toBe(2);
        expect(turtleMock.painter.doPenUp).toHaveBeenCalled();
        expect(turtleMock.painter.doSetXY).toHaveBeenCalledWith(10, 20);
        expect(turtleMock.painter.doSetHeading).toHaveBeenCalledWith(90);
        expect(turtleMock.painter.penState).toBe(true);
    });

    describe.each(NOTE_HISTORY_CASES)("note history with %s", (_label, last, previous) => {
        test.each(NOTE_HISTORY_FLOWS)(
            "should restore lastNotePlayed and previousNotePlayed when the counted flow %s",
            flow => {
                turtleMock.singer.lastNotePlayed = last;
                turtleMock.singer.previousNotePlayed = previous;
                const errorMsg = jest.fn();
                logoMock.runFromBlockNow = jest.fn(countedFlows(turtleMock.singer, errorMsg)[flow]);

                Singer.numberOfNotes(logoMock, 0, 123);

                expect(logoMock.runFromBlockNow).toHaveBeenCalled();
                expect(turtleMock.singer.lastNotePlayed).toEqual(last);
                expect(turtleMock.singer.previousNotePlayed).toEqual(previous);
            }
        );
    });

    test("should restore the time of the notes played so far inside a note", () => {
        turtleMock.singer.nestedNoteTime = [0, 1 / 4];
        logoMock.runFromBlockNow = jest.fn(() => {
            turtleMock.singer.nestedNoteTime[1] += 1 / 8;
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(turtleMock.singer.nestedNoteTime).toEqual([0, 1 / 4]);
    });

    test("should restore the last note's transposition after counting a transposed note", () => {
        turtleMock.singer.lastNotePlayed = ["G4", 4];
        turtleMock.singer.lastNoteTransposition = 0;
        turtleMock.singer.lastNoteScalarTransposition = 0;
        logoMock.runFromBlockNow = jest.fn(() => {
            turtleMock.singer.lastNotePlayed = ["G4", 4];
            turtleMock.singer.lastNoteTransposition = 2;
            turtleMock.singer.lastNoteScalarTransposition = 1;
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(turtleMock.singer.lastNotePlayed).toEqual(["G4", 4]);
        expect(turtleMock.singer.lastNoteTransposition).toBe(0);
        expect(turtleMock.singer.lastNoteScalarTransposition).toBe(0);
    });

    test("should leave the note history alone for an empty clamp", () => {
        turtleMock.singer.lastNotePlayed = ["G4", 4];
        turtleMock.singer.previousNotePlayed = null;
        logoMock.runFromBlockNow = jest.fn();

        expect(Singer.numberOfNotes(logoMock, 0, null)).toBe(0);

        expect(logoMock.runFromBlockNow).not.toHaveBeenCalled();
        expect(turtleMock.singer.lastNotePlayed).toEqual(["G4", 4]);
        expect(turtleMock.singer.previousNotePlayed).toBeNull();
    });

    test("should restore pen state when pen starts down and keep pen up during position restore", () => {
        turtleMock.painter.penState = true;
        let penStateDuringSetXY;
        turtleMock.painter.doSetXY = jest.fn(() => {
            penStateDuringSetXY = turtleMock.painter.penState;
        });

        const result = Singer.numberOfNotes(logoMock, 0, 123);

        expect(result).toBe(5);
        expect(penStateDuringSetXY).toBe(false);
        expect(turtleMock.painter.penState).toBe(true);
        expect(turtleMock.painter.doSetXY).toHaveBeenCalledWith(10, 20);
        expect(turtleMock.painter.doSetHeading).toHaveBeenCalledWith(90);
    });

    test("should keep pen up when pen starts up even if altered during counted run", () => {
        turtleMock.painter.penState = false;
        logoMock.runFromBlockNow = jest.fn(() => {
            turtleMock.singer.tallyNotes += 5;
            turtleMock.painter.penState = true;
            turtleMock.x = 42;
            turtleMock.y = 84;
            turtleMock.orientation = 180;
        });

        let penStateDuringSetXY;
        turtleMock.painter.doSetXY = jest.fn(() => {
            penStateDuringSetXY = turtleMock.painter.penState;
        });

        const result = Singer.numberOfNotes(logoMock, 0, 123);

        expect(result).toBe(5);
        expect(penStateDuringSetXY).toBe(false);
        expect(turtleMock.painter.penState).toBe(false);
        expect(turtleMock.painter.doSetXY).toHaveBeenCalledWith(10, 20);
        expect(turtleMock.painter.doSetHeading).toHaveBeenCalledWith(90);
    });

    test("should hold back the enclosing clamp signals by index", () => {
        turtleMock.endOfClampSignals = { 7: ["_transposition_0", "_multiplybeat_0"] };
        let skipped;
        logoMock.runFromBlockNow = jest.fn(() => {
            skipped = JSON.parse(JSON.stringify(turtleMock.butNotThese));
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(skipped).toEqual({ 7: [0, 1] });
        expect(turtleMock.butNotThese).toEqual({});
    });

    test("should isolate and restore enclosing clamp suppressions", () => {
        const original = { 5: [0], 7: [1] };
        turtleMock.butNotThese = original;
        turtleMock.endOfClampSignals = { 7: ["_transposition_0", "_multiplybeat_0"] };
        logoMock.runFromBlockNow = jest.fn(() => {
            expect(turtleMock.butNotThese).toEqual({ 5: [0], 7: [0, 1] });
            turtleMock.butNotThese[5].push(1);
            turtleMock.butNotThese[9] = [0];
            expect(original).toEqual({ 5: [0], 7: [1] });
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(turtleMock.butNotThese).toBe(original);
        expect(turtleMock.butNotThese).toEqual({ 5: [0], 7: [1] });
    });

    test("should restore an untouched heap as an array, not an object", () => {
        delete logoMock.turtleHeaps[0];
        // The counted run fills a heap the turtle did not have; restoring it
        // must leave an empty array behind, not an object.
        logoMock.runFromBlockNow = jest.fn(() => {
            turtleMock.singer.tallyNotes += 5;
            logoMock.turtleHeaps[0] = [8, 9];
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(logoMock.turtleHeaps[0]).toEqual([]);
        expect(Array.isArray(logoMock.turtleHeaps[0])).toBe(true);

        // An object fallback makes the next push block throw.
        logoMock.turtleHeaps[0].push(7);
        expect(logoMock.turtleHeaps[0]).toEqual([7]);
    });

    test("should undo heap mutations made during the counted run", () => {
        logoMock.turtleHeaps[0] = [1, 2, 3];
        // Mutate the heap in place and by reassignment so the assertion fails
        // if restoration is skipped.
        logoMock.runFromBlockNow = jest.fn(() => {
            turtleMock.singer.tallyNotes += 5;
            logoMock.turtleHeaps[0].push(99);
            logoMock.turtleHeaps[0][0] = -1;
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(logoMock.turtleHeaps[0]).toEqual([1, 2, 3]);
    });

    test("should restore the meter state along with notesPlayed", () => {
        const anchor = { wholeNotes: 0.75, measures: 1 };
        Object.assign(turtleMock.singer, {
            notesPlayed: [1, 1],
            beatsPerMeasure: 4,
            noteValuePerBeat: 4,
            meterAnchor: anchor,
            beatList: [1, 3],
            defaultStrongBeats: true
        });
        // The counted stack changes to 3/4 and stays there.
        logoMock.runFromBlockNow = jest.fn(() => {
            Object.assign(turtleMock.singer, {
                notesPlayed: [2, 1],
                beatsPerMeasure: 3,
                meterAnchor: { wholeNotes: 1, measures: 2 },
                beatList: [1]
            });
        });

        Singer.numberOfNotes(logoMock, 0, 123);

        expect(turtleMock.singer).toMatchObject({
            notesPlayed: [1, 1],
            beatsPerMeasure: 4,
            noteValuePerBeat: 4,
            meterAnchor: anchor,
            beatList: [1, 3],
            defaultStrongBeats: true
        });
    });
});

describe("processPitch — note block execution path", () => {
    let turtleMock;
    let activityMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);

        turtleMock.singer.inNoteBlock = [0];
        turtleMock.singer.notePitches = { 0: [] };
        turtleMock.singer.noteOctaves = { 0: [] };
        turtleMock.singer.noteCents = { 0: [] };
        turtleMock.singer.noteHertz = { 0: [] };
        turtleMock.singer.noteBeatValues = { 0: [] };

        turtleMock.singer.beatFactor = 1;
        turtleMock.singer.transposition = 0;
        turtleMock.singer.register = 0;
        turtleMock.singer.invertList = [];
        turtleMock.singer.intervals = [];
        turtleMock.singer.semitoneIntervals = [];
        turtleMock.singer.chordIntervals = [];
        turtleMock.singer.ratioIntervals = [];

        activityMock = {
            turtles: {
                ithTurtle: jest.fn().mockReturnValue(turtleMock)
            },
            logo: {
                synth: { inTemperament: false },
                clearNoteParams: jest.fn()
            }
        };
    });

    test("should push pitch data and mark note as pushed", () => {
        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.notePitches[0].length).toBe(1);
        expect(turtleMock.singer.noteOctaves[0].length).toBe(1);
        expect(turtleMock.singer.noteBeatValues[0].length).toBe(1);
        expect(turtleMock.singer.pushedNote).toBe(true);
    });
});

describe("processPitch intervals, chords and register by temperament", () => {
    let turtleMock;
    let activityMock;
    const saved = {};

    beforeEach(() => {
        for (const name of ["getNote", "getCurrentEDO", "getTemperament", "pitchToFrequency"]) {
            saved[name] = global[name];
            global[name] = musicUtils[name];
        }

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.inNoteBlock = [0];
        for (const key of ["notePitches", "noteOctaves", "noteCents", "noteHertz"]) {
            turtleMock.singer[key] = { 0: [] };
        }
        turtleMock.singer.noteBeatValues = { 0: [] };

        activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth.inTemperament = "equal19";
        activityMock.logo.clearNoteParams = jest.fn((tur, blk) => {
            for (const key of [
                "notePitches",
                "noteOctaves",
                "noteCents",
                "noteHertz",
                "noteBeatValues"
            ]) {
                tur.singer[key][blk] = [];
            }
        });
        jest.spyOn(Singer, "processNote").mockImplementation(() => {});
    });

    afterEach(() => {
        Object.assign(global, saved);
        jest.restoreAllMocks();
    });

    const played = blk =>
        turtleMock.singer.notePitches[blk].map(
            (pitch, i) => pitch + turtleMock.singer.noteOctaves[blk][i]
        );

    test("an interval of a third above C4 adds E4 in 19 EDO", () => {
        turtleMock.singer.intervals = [2];
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(played(0)).toEqual(["C4", "E4"]);
    });

    test("a root position triad on C4 adds E4 and G4 in 19 EDO", () => {
        turtleMock.singer.chordIntervals = [
            [2, 0],
            [4, 0]
        ];
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(played(0)).toEqual(["C4", "E4", "G4"]);
    });

    test("an arpeggio step of a third plays E4 for C4 in 19 EDO", () => {
        turtleMock.singer.arpeggio = [[2, 0]];
        turtleMock.singer.arpeggioIndex = 0;
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(played(0)).toEqual(["E4"]);
    });

    test.each([
        ["1/3 comma meantone", 0.5],
        ["1/3 comma meantone", 1.5],
        ["1/3 comma meantone", -0.5],
        ["1/4 comma meantone", 0.5]
    ])(
        "in %s, a transposition of %d semitones sounds exactly that far above C4",
        (temperament, semitones) => {
            activityMock.logo.synth.inTemperament = temperament;
            turtleMock.singer.transposition = semitones;
            Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
            const base = musicUtils.pitchToFrequency("C", 4, 0, "C major", temperament);
            expect(1200 * Math.log2(turtleMock.singer.noteHertz[0][0] / base)).toBeCloseTo(
                semitones * 100,
                6
            );
        }
    );

    test("half a semitone sounds 50 cents above C4 in 19 EDO", () => {
        turtleMock.singer.transposition = 0.5;
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        const base = musicUtils.pitchToFrequency("C", 4, 0, "C major", "equal19");
        expect(1200 * Math.log2(turtleMock.singer.noteHertz[0][0] / base)).toBeCloseTo(50, 6);
    });

    test("a whole semitone stays on its step in 19 EDO", () => {
        turtleMock.singer.transposition = 1;
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(turtleMock.singer.noteCents[0]).toEqual([0]);
    });

    test("a rest gets no cents from a fractional transposition", () => {
        turtleMock.singer.transposition = 0.5;
        Singer.processPitch(activityMock, "rest", 4, 0, 0, 0);
        expect(turtleMock.singer.noteCents[0]).toEqual([0]);
    });

    test("register 1 plays C4 as C5 in 19 EDO", () => {
        turtleMock.singer.register = 1;
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(played(0)).toEqual(["C5"]);
    });

    test("a pitch block on its own with an interval of a third adds E4 in 19 EDO", () => {
        turtleMock.singer.inNoteBlock = [];
        turtleMock.singer.intervals = [2];
        Singer.processPitch(activityMock, "C", 4, 0, 0, "pitchBlk");
        expect(played("pitchBlk")).toEqual(["C4", "E4"]);
    });

    test("a pitch block on its own with register -1 plays C3 in 19 EDO", () => {
        turtleMock.singer.inNoteBlock = [];
        turtleMock.singer.register = -1;
        Singer.processPitch(activityMock, "C", 4, 0, 0, "pitchBlk");
        expect(played("pitchBlk")).toEqual(["C3"]);
    });

    test("an interval of a third above C4 adds E4 in 12 EDO", () => {
        activityMock.logo.synth.inTemperament = "equal";
        turtleMock.singer.intervals = [2];
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(played(0)).toEqual(["C4", "E4"]);
    });

    test("a semitone interval of 4 above C4 adds E4 in 12 EDO", () => {
        activityMock.logo.synth.inTemperament = "equal";
        turtleMock.singer.semitoneIntervals = [[4, 0]];
        Singer.processPitch(activityMock, "C", 4, 0, 0, 0);
        expect(played(0)).toEqual(["C4", "E4"]);
    });
});

describe("processPitch — neighbor ornament step resolution", () => {
    let turtleMock;
    let activityMock;
    let savedGlobals;

    beforeEach(() => {
        savedGlobals = {
            getNote: global.getNote,
            getStepSizeUp: global.getStepSizeUp,
            getStepSizeDown: global.getStepSizeDown
        };
        global.getNote = musicUtils.getNote;
        global.getStepSizeUp = musicUtils.getStepSizeUp;
        global.getStepSizeDown = musicUtils.getStepSizeDown;

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.inNoteBlock = [0];
        turtleMock.singer.notePitches = { 0: [] };
        turtleMock.singer.noteOctaves = { 0: [] };
        turtleMock.singer.noteCents = { 0: [] };
        turtleMock.singer.noteHertz = { 0: [] };
        turtleMock.singer.noteBeatValues = { 0: [] };
        turtleMock.singer.beatFactor = 1;
        turtleMock.singer.transposition = 0;
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.movable = false;

        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        activityMock.logo = createLogoMock(activityMock);
        activityMock.logo.synth.inTemperament = false;
    });

    afterEach(() => {
        global.getNote = savedGlobals.getNote;
        global.getStepSizeUp = savedGlobals.getStepSizeUp;
        global.getStepSizeDown = savedGlobals.getStepSizeDown;
    });

    test("resolves neighbor pitch with active inner clamp interval when chromatic neighbor clamps are nested", () => {
        activityMock.blocks.blockList[10] = { name: "neighbor" };
        activityMock.blocks.blockList[20] = { name: "neighbor" };
        turtleMock.singer.inNeighbor = [10, 20];
        turtleMock.singer.neighborStepPitch = [1, 3];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.neighborArgNote1).toEqual(["C4"]);
        // Inner clamp interval 3 produces D♯4, resolving the active interval rather than outer clamp 1 (C♯4)
        expect(turtleMock.singer.neighborArgNote2).toEqual(["D♯4"]);
    });

    test("resolves neighbor pitch with active inner clamp interval when scalar neighbor2 clamps are nested", () => {
        activityMock.blocks.blockList[10] = { name: "neighbor2" };
        activityMock.blocks.blockList[20] = { name: "neighbor2" };
        turtleMock.singer.inNeighbor = [10, 20];
        turtleMock.singer.neighborStepPitch = [1, 2];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.neighborArgNote1).toEqual(["C4"]);
        // In C major, inner scalar step 2 from C4 produces E4, resolving active step rather than outer step 1 (D4)
        expect(turtleMock.singer.neighborArgNote2).toEqual(["E4"]);
    });

    test("resolves negative interval from active inner clamp", () => {
        activityMock.blocks.blockList[10] = { name: "neighbor" };
        activityMock.blocks.blockList[20] = { name: "neighbor" };
        turtleMock.singer.inNeighbor = [10, 20];
        turtleMock.singer.neighborStepPitch = [2, -1];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.neighborArgNote1).toEqual(["C4"]);
        // Inner clamp interval -1 produces B3, rather than outer clamp 2 (D4)
        expect(turtleMock.singer.neighborArgNote2).toEqual(["B3"]);
    });

    test("resolves neighbor pitch correctly for a single non-nested neighbor clamp", () => {
        activityMock.blocks.blockList[10] = { name: "neighbor" };
        turtleMock.singer.inNeighbor = [10];
        turtleMock.singer.neighborStepPitch = [2];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.neighborArgNote1).toEqual(["C4"]);
        expect(turtleMock.singer.neighborArgNote2).toEqual(["D4"]);
    });
});

describe("processPitch widget-row definition adds one row per visit", () => {
    // The Duplicate block re-queues each block in its clamp `factor` times
    // (see DuplicateBlock.flow), so a pitch block is already visited once per
    // duplicate. These guard against re-introducing a per-visit multiplier
    // here, which would add factor x factor rows.
    let turtleMock;
    let activityMock;
    let savedGlobals;

    beforeEach(() => {
        savedGlobals = {
            noteIsSolfege: global.noteIsSolfege,
            getSolfege: global.getSolfege,
            getNote: global.getNote
        };
        global.noteIsSolfege = jest.fn().mockReturnValue(false);
        global.getSolfege = jest.fn(note => note);
        // A fresh array per call: processPitch writes back into the returned
        // note (noteObj[0] = ...), which would otherwise mutate a shared mock
        // return value and leak into later suites.
        global.getNote = jest.fn(() => ["C", 4]);

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.inNoteBlock = [];
        turtleMock.singer.duplicateFactor = 3;

        activityMock = {
            turtles: { ithTurtle: jest.fn().mockReturnValue(turtleMock) },
            errorMsg: jest.fn(),
            logo: {
                synth: { inTemperament: false },
                clearNoteParams: jest.fn(),
                pitchBlocks: [],
                inPitchDrumMatrix: false,
                inMatrix: false,
                inLegoWidget: false,
                pitchDrumMatrix: {
                    addRowBlock: jest.fn(),
                    addColBlock: jest.fn(),
                    rowLabels: [],
                    rowArgs: [],
                    drums: []
                },
                phraseMaker: { addRowBlock: jest.fn(), rowLabels: [], rowArgs: [] },
                legoWidget: { addRowBlock: jest.fn(), rowLabels: [], rowArgs: [] }
            }
        };
    });

    afterEach(() => {
        global.noteIsSolfege = savedGlobals.noteIsSolfege;
        global.getSolfege = savedGlobals.getSolfege;
        global.getNote = savedGlobals.getNote;
    });

    test("pitch-drum matrix adds exactly one row while duplicateFactor is 3", () => {
        activityMock.logo.inPitchDrumMatrix = true;

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.pitchDrumMatrix.rowLabels).toHaveLength(1);
        expect(activityMock.logo.pitchDrumMatrix.rowArgs).toHaveLength(1);
    });

    test("pitch-drum matrix keeps the row as the last note, for Step Pitch", () => {
        activityMock.logo.inPitchDrumMatrix = true;
        global.getNote = jest.fn(() => ["D", 4]);
        turtleMock.singer.lastNotePlayed = ["C4", 4];

        Singer.processPitch(activityMock, "re", 4, 0, 0, 123);

        expect(turtleMock.singer.lastNotePlayed).toEqual(["D4", 4]);
        expect(turtleMock.singer.previousNotePlayed).toEqual(["C4", 4]);
    });

    test.each([
        ["a rest", "rest", []],
        ["a pitch inside Set Drum", "re", ["snare drum"]]
    ])("pitch-drum matrix keeps the last note for %s", (name, note, drumStyle) => {
        activityMock.logo.inPitchDrumMatrix = true;
        global.getNote = jest.fn(() => ["D", 4]);
        turtleMock.singer.drumStyle = drumStyle;
        turtleMock.singer.lastNotePlayed = ["C4", 4];
        turtleMock.singer.previousNotePlayed = ["B3", 4];

        Singer.processPitch(activityMock, note, 4, 0, 0, 123);

        expect(turtleMock.singer.lastNotePlayed).toEqual(["C4", 4]);
        expect(turtleMock.singer.previousNotePlayed).toEqual(["B3", 4]);
    });

    test("phrase maker adds exactly one row while duplicateFactor is 3", () => {
        activityMock.logo.inMatrix = true;

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.phraseMaker.rowLabels).toHaveLength(1);
        expect(activityMock.logo.phraseMaker.rowArgs).toHaveLength(1);
    });

    test("row count stays at one for a fractional duplicateFactor", () => {
        activityMock.logo.inMatrix = true;
        turtleMock.singer.duplicateFactor = 0.5;

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.phraseMaker.rowLabels).toHaveLength(1);
    });

    test("LEGO widget adds exactly one row while duplicateFactor is 3", () => {
        activityMock.logo.inLegoWidget = true;

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.legoWidget.rowLabels).toHaveLength(1);
        expect(activityMock.logo.legoWidget.rowArgs).toHaveLength(1);
    });

    test("LEGO widget row count stays at one for a fractional duplicateFactor", () => {
        activityMock.logo.inLegoWidget = true;
        turtleMock.singer.duplicateFactor = 0.5;

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.legoWidget.rowLabels).toHaveLength(1);
    });

    test.each([
        { name: "pitch-drum matrix", flag: "inPitchDrumMatrix", widget: "pitchDrumMatrix" },
        { name: "phrase maker", flag: "inMatrix", widget: "phraseMaker" },
        { name: "LEGO widget", flag: "inLegoWidget", widget: "legoWidget" }
    ])("$name consults the arpeggio once per visit", ({ flag, widget }) => {
        activityMock.logo[flag] = true;
        // Real entries are [scalar step, semitones] pairs from CHORDVALUES.
        turtleMock.singer.arpeggio = [
            [2, 0],
            [4, 0],
            [7, 0]
        ];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        // One visit, one note lookup, one row; later entries are unreachable
        // here because each duplicate is a separate visit. The transposition
        // value is deliberately not asserted: these branches add the raw pair
        // instead of decoding it like the note-block path does, a pre-existing
        // defect that is out of scope for this cleanup.
        expect(global.getNote).toHaveBeenCalledTimes(1);
        expect(activityMock.logo[widget].rowLabels).toHaveLength(1);
    });

    test("pitch staircase gets one complete stair per pitch, highest first", () => {
        const PitchStaircaseSteps = require("../widgets/PitchStaircaseSteps");
        activityMock.logo.inPitchStaircase = true;
        activityMock.logo.pitchStaircase = {
            Stairs: [],
            stairPitchBlocks: [],
            addStair: PitchStaircaseSteps.prototype.addStair
        };
        // Earlier tests may have cached C4; look both pitches up afresh.
        Singer.clearPitchToFrequencyCache();
        global.pitchToFrequency.mockReturnValueOnce(261.63).mockReturnValueOnce(392);
        global.getNote = jest.fn().mockReturnValueOnce(["C", 4]).mockReturnValueOnce(["G", 4]);

        Singer.processPitch(activityMock, "C", 4, 0, 0, 101);
        Singer.processPitch(activityMock, "G", 4, 0, 0, 102);

        expect(activityMock.logo.pitchStaircase.Stairs).toEqual([
            ["G", 4, 392, 1, 1, 392, 392],
            ["C", 4, 261.63, 1, 1, 261.63, 261.63]
        ]);
        // The higher pitch goes in front of the lower one, and its block is still recorded.
        expect(activityMock.logo.pitchStaircase.stairPitchBlocks).toEqual([101, 102]);
    });

    test("pitch staircase tunes a solfege pitch like its letter name", () => {
        const PitchStaircaseSteps = require("../widgets/PitchStaircaseSteps");
        activityMock.logo.inPitchStaircase = true;
        activityMock.logo.pitchStaircase = {
            Stairs: [],
            stairPitchBlocks: [],
            addStair: PitchStaircaseSteps.prototype.addStair
        };
        const synth = activityMock.logo.synth;
        Object.assign(synth, {
            inTemperament: "just intonation",
            startingPitch: "D4",
            changeInTemperament: false,
            // The synth knows letter names only: just intonation started on D tunes E4 here.
            getFrequency: jest.fn(note => ({ E4: 334.125 })[note])
        });
        global.temperamentHasRatios.mockReturnValue(true);
        global.isCustomTemperament.mockReturnValue(false);
        Singer.clearPitchToFrequencyCache();
        global.pitchToFrequency.mockReturnValue(330);
        global.getNote = jest.fn().mockReturnValue(["E", 4]);

        try {
            Singer.processPitch(activityMock, "mi", 4, 0, 0, 101);

            expect(activityMock.logo.pitchStaircase.Stairs[0][2]).toBeCloseTo(334.125, 6);
        } finally {
            delete synth.inTemperament;
            delete synth.startingPitch;
            delete synth.changeInTemperament;
            delete synth.getFrequency;
            global.temperamentHasRatios.mockReturnValue(false);
            global.isCustomTemperament.mockReset();
            global.pitchToFrequency.mockReturnValue(440);
            Singer.clearPitchToFrequencyCache();
        }
    });

    test("a setdrum clamp overrides the pitch-drum matrix row", () => {
        activityMock.logo.inPitchDrumMatrix = true;
        turtleMock.singer.drumStyle = ["kick drum"];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.pitchDrumMatrix.drums).toEqual(["kick drum"]);
        expect(activityMock.logo.pitchDrumMatrix.addColBlock).toHaveBeenCalledWith(123);
        expect(activityMock.logo.pitchDrumMatrix.rowLabels).toHaveLength(0);
    });

    test("a setdrum clamp overrides the phrase maker row", () => {
        activityMock.logo.inMatrix = true;
        turtleMock.singer.drumStyle = ["snare drum"];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.phraseMaker.rowLabels).toEqual(["snare drum"]);
        expect(activityMock.logo.phraseMaker.rowArgs).toEqual([-1]);
    });

    test("a setdrum clamp overrides the LEGO widget row", () => {
        activityMock.logo.inLegoWidget = true;
        turtleMock.singer.drumStyle = ["hi hat"];

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(activityMock.logo.legoWidget.rowLabels).toEqual(["hi hat"]);
        expect(activityMock.logo.legoWidget.rowArgs).toEqual([-1]);
    });

    test("converts the label to solfege in C major when the note is solfege", () => {
        activityMock.logo.inMatrix = true;
        turtleMock.singer.keySignature = ["C", "major"];
        global.noteIsSolfege.mockReturnValue(true);
        global.getSolfege.mockReturnValue("do");

        Singer.processPitch(activityMock, "do", 4, 0, 0, 123);

        expect(global.getSolfege).toHaveBeenCalled();
        expect(activityMock.logo.phraseMaker.rowLabels).toEqual(["do"]);
    });

    test("phrase maker records lastNotePlayed, lastNoteTransposition, and lastNoteScalarTransposition", () => {
        activityMock.logo.activity = activityMock;
        activityMock.logo.inMatrix = true;
        turtleMock.singer.transposition = 2;
        turtleMock.singer.scalarTransposition = 1;
        global.getNote = jest.fn().mockReturnValue(["D", 4]);

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.lastNotePlayed).toEqual(["D4", 4]);
        expect(turtleMock.singer.lastNoteTransposition).toBe(2);
        expect(turtleMock.singer.lastNoteScalarTransposition).toBe(1);
    });

    test("lego widget records lastNotePlayed, lastNoteTransposition, and lastNoteScalarTransposition", () => {
        activityMock.logo.activity = activityMock;
        activityMock.logo.inLegoWidget = true;
        turtleMock.singer.transposition = -2;
        turtleMock.singer.scalarTransposition = 0;
        global.getNote = jest.fn().mockReturnValue(["A#", 3]);

        Singer.processPitch(activityMock, "C", 4, 0, 0, 123);

        expect(turtleMock.singer.lastNotePlayed).toEqual(["A#3", 4]);
        expect(turtleMock.singer.lastNoteTransposition).toBe(-2);
        expect(turtleMock.singer.lastNoteScalarTransposition).toBe(0);
    });
});

describe("noteCounter regression behavior", () => {
    let turtleMock;
    let activityMock;
    let logoMock;
    let singer;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);

        turtleMock.painter = {
            color: 0,
            value: 0,
            chroma: 0,
            stroke: 1,
            canvasAlpha: 1,
            penState: true,
            doPenUp: jest.fn(),
            doSetXY: jest.fn(),
            doSetHeading: jest.fn()
        };

        turtleMock.x = 0;
        turtleMock.y = 0;
        turtleMock.orientation = 0;
        turtleMock.endOfClampSignals = {};
        turtleMock.butNotThese = {};
        activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
        activityMock.turtles.getTurtle = jest.fn().mockReturnValue({
            queue: []
        });
        logoMock.boxes = {};
        logoMock.turtleHeaps = { 0: [] };
        logoMock.turtleDicts = { 0: {} };
        activityMock.logo.runFromBlockNow = jest.fn();
        singer = turtleMock.singer;
    });

    test.each([null, { root: "outer", audioStart: 5 }])(
        "restores audible group timing after a counting run: %j",
        timing => {
            singer.noteGroupTiming = timing;
            activityMock.logo.runFromBlockNow = jest.fn(() => {
                singer.noteGroupTiming = { root: "outer", audioStart: null };
            });
            Singer.noteCounter(logoMock, 0, 1);
            expect(singer.noteGroupTiming).toBe(timing);
        }
    );

    test("should restore the font after counting", () => {
        turtleMock.painter._font = "sans-serif";
        // The counted stack runs Set font.
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            turtleMock.painter._font = "Courier";
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(activityMock.logo.runFromBlockNow).toHaveBeenCalled();
        expect(turtleMock.painter._font).toBe("sans-serif");
    });

    test("should keep the counted stack out of the notation", () => {
        logoMock.runWithoutNotation = jest.fn();

        Singer.noteCounter(logoMock, 0, 1);

        expect(logoMock.runWithoutNotation).toHaveBeenCalledWith(0, expect.any(Function));
        expect(activityMock.logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("should restore execution state after counting notes", () => {
        const originalSuppress = singer.suppressOutput;
        const originalTime = singer.turtleTime;
        const originalPrevTime = singer.previousTurtleTime;
        Singer.noteCounter(logoMock, 0, 1);
        expect(singer.suppressOutput).toBe(originalSuppress);
        expect(singer.turtleTime).toBe(originalTime);
        expect(singer.previousTurtleTime).toBe(originalPrevTime);
    });

    describe.each(NOTE_HISTORY_CASES)("note history with %s", (_label, last, previous) => {
        test.each(NOTE_HISTORY_FLOWS)(
            "should restore lastNotePlayed and previousNotePlayed when the counted flow %s",
            flow => {
                singer.lastNotePlayed = last;
                singer.previousNotePlayed = previous;
                const errorMsg = jest.fn();
                activityMock.logo.runFromBlockNow = jest.fn(countedFlows(singer, errorMsg)[flow]);

                Singer.noteCounter(logoMock, 0, 1);

                expect(activityMock.logo.runFromBlockNow).toHaveBeenCalled();
                expect(singer.lastNotePlayed).toEqual(last);
                expect(singer.previousNotePlayed).toEqual(previous);
            }
        );
    });

    test("should restore the last note's transposition after counting a transposed note", () => {
        singer.lastNotePlayed = ["G4", 4];
        singer.lastNoteTransposition = 0;
        singer.lastNoteScalarTransposition = 0;
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            singer.lastNotePlayed = ["G4", 4];
            singer.lastNoteTransposition = 2;
            singer.lastNoteScalarTransposition = 1;
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(singer.lastNotePlayed).toEqual(["G4", 4]);
        expect(singer.lastNoteTransposition).toBe(0);
        expect(singer.lastNoteScalarTransposition).toBe(0);
    });

    test("should leave the note history alone for an empty clamp", () => {
        singer.lastNotePlayed = ["G4", 4];
        singer.previousNotePlayed = null;
        activityMock.logo.runFromBlockNow = jest.fn();

        expect(Singer.noteCounter(logoMock, 0, null)).toBe(0);

        expect(activityMock.logo.runFromBlockNow).not.toHaveBeenCalled();
        expect(singer.lastNotePlayed).toEqual(["G4", 4]);
        expect(singer.previousNotePlayed).toBeNull();
    });

    test("should push and pop justCounting correctly", () => {
        const originalLength = singer.justCounting.length;
        Singer.noteCounter(logoMock, 0, 1);
        expect(singer.justCounting.length).toBe(originalLength);
    });

    test("should hold back the enclosing clamp signals by index", () => {
        // Logo compares numeric indices when the counted run ends; anything
        // else lets an enclosing transposition fire early and then again.
        turtleMock.endOfClampSignals = { 7: ["_transposition_0", "_multiplybeat_0"] };
        let skipped;
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            skipped = JSON.parse(JSON.stringify(turtleMock.butNotThese));
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(skipped).toEqual({ 7: [0, 1] });
        expect(turtleMock.butNotThese).toEqual({});
    });

    test("should isolate and restore enclosing clamp suppressions", () => {
        const original = { 5: [0], 7: [1] };
        turtleMock.butNotThese = original;
        turtleMock.endOfClampSignals = { 7: ["_transposition_0", "_multiplybeat_0"] };
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            expect(turtleMock.butNotThese).toEqual({ 5: [0], 7: [0, 1] });
            turtleMock.butNotThese[5].push(1);
            turtleMock.butNotThese[9] = [0];
            expect(original).toEqual({ 5: [0], 7: [1] });
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(turtleMock.butNotThese).toBe(original);
        expect(turtleMock.butNotThese).toEqual({ 5: [0], 7: [1] });
    });

    test("should restore an untouched heap as an array, not an object", () => {
        delete logoMock.turtleHeaps[0];
        // The counted run fills a heap the turtle did not have; restoring it
        // must leave an empty array behind, not an object.
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            logoMock.turtleHeaps[0] = [8, 9];
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(logoMock.turtleHeaps[0]).toEqual([]);
        expect(Array.isArray(logoMock.turtleHeaps[0])).toBe(true);

        // An object fallback makes the next push block throw.
        logoMock.turtleHeaps[0].push(7);
        expect(logoMock.turtleHeaps[0]).toEqual([7]);
    });

    test("should undo heap mutations made during the counted run", () => {
        logoMock.turtleHeaps[0] = [4, 5];
        // Mutate the heap in place and by reassignment so the assertion fails
        // if restoration is skipped.
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            logoMock.turtleHeaps[0].push(99);
            logoMock.turtleHeaps[0][0] = -1;
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(logoMock.turtleHeaps[0]).toEqual([4, 5]);
    });

    test("should not leave a meter change from the counted stack behind", () => {
        const { getMeasurePosition, getMeterAnchor } = require("../utils/musicutils-rhythm");
        // One quarter note played in 4/4.
        Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4, notesPlayed: [1, 4] });
        // The counted stack: 3/4, three quarter notes, 4/4.
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            singer.meterAnchor = getMeterAnchor(singer);
            singer.beatsPerMeasure = 3;
            singer.notesPlayed = [1, 1];
            singer.meterAnchor = getMeterAnchor(singer);
            singer.beatsPerMeasure = 4;
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(singer.notesPlayed).toEqual([1, 4]);
        expect(singer.meterAnchor).toBeNull();
        const { beat, measure } = getMeasurePosition(singer, 1 / 4);
        expect(beat).toBe(2);
        expect(measure).toBe(1);
    });

    test("should restore the meter when the counted stack ends in another meter", () => {
        const { getMeasurePosition } = require("../utils/musicutils-rhythm");
        Object.assign(singer, {
            beatsPerMeasure: 4,
            noteValuePerBeat: 4,
            notesPlayed: [1, 4],
            beatList: [1, 3],
            defaultStrongBeats: true
        });
        // The counted stack: a pickup, 6/8 and two eighth notes, left in 6/8.
        activityMock.logo.runFromBlockNow = jest.fn(() => {
            Object.assign(singer, {
                pickup: 1 / 8,
                beatsPerMeasure: 6,
                noteValuePerBeat: 8,
                meterAnchor: { wholeNotes: 1 / 4, measures: 1 },
                notesPlayed: [1, 2],
                beatList: [1, 4]
            });
        });

        Singer.noteCounter(logoMock, 0, 1);

        expect(singer).toMatchObject({
            beatsPerMeasure: 4,
            noteValuePerBeat: 4,
            pickup: 0,
            meterAnchor: null,
            beatList: [1, 3],
            defaultStrongBeats: true
        });
        const { beat, measure } = getMeasurePosition(singer, 1 / 4);
        expect(beat).toBe(2);
        expect(measure).toBe(1);
    });
});

describe("processNote regression behavior", () => {
    let turtleMock;
    let activityMock;
    let singer;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.specialArgs = [];
        activityMock.stage = {
            update: jest.fn()
        };
        singer = turtleMock.singer;
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("should not modify bpm stack during execution", () => {
        singer.bpm.push(120);
        const originalLength = singer.bpm.length;
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(singer.bpm.length).toBe(originalLength);
    });

    test("should execute without mutating bpm stack", () => {
        singer.bpm = [120];
        const before = [...singer.bpm];
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(singer.bpm).toEqual(before);
    });

    test("should execute callback exactly once per processNote call", () => {
        const callback = jest.fn();
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, callback);
        expect(callback).toHaveBeenCalledTimes(1);
    });

    test("should handle empty bpm without corrupting state", () => {
        const callback = jest.fn();
        singer.bpm = [];
        const beforeBpm = [...singer.bpm];
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, callback);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(singer.bpm).toEqual(beforeBpm);
    });

    test("should NOT schedule unhighlight timer under current test conditions (diagnostic)", () => {
        const setTimeoutSpy = jest.spyOn(global, "setTimeout");
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(setTimeoutSpy).not.toHaveBeenCalled();
    });

    test("shows an error when a weighted-partials clamp has no Partial blocks", () => {
        activityMock.errorMsg = jest.fn();
        singer.inHarmonic = ["mockBlk"];
        singer.partials = [[]];
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(activityMock.errorMsg).toHaveBeenCalledWith(
            "You must have at least one Partial block inside of a Weighted-partial block"
        );
    });

    test("inTimbre records lastNotePlayed, lastNoteTransposition, and lastNoteScalarTransposition", () => {
        singer.inNoteBlock = ["mockBlk"];
        singer.notePitches = { mockBlk: ["C"] };
        singer.noteOctaves = { mockBlk: [4] };
        singer.transposition = 2;
        singer.scalarTransposition = 1;
        activityMock.logo.inTimbre = true;
        activityMock.logo.timbre = { notesToPlay: [] };
        global.getNote = jest.fn().mockReturnValue(["C", 4]);

        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        expect(activityMock.logo.timbre.notesToPlay).toEqual([["C4", 0.25]]);
        expect(singer.lastNotePlayed).toEqual(["C4", 4]);
        expect(singer.lastNoteTransposition).toBe(2);
        expect(singer.lastNoteScalarTransposition).toBe(1);
    });

    test("inArpeggio collects notes only for the owning turtle and lets other turtles bypass", () => {
        const turtle0 = turtleMock;
        const turtle1 = createTurtleMock();
        turtle1.singer = new Singer(turtle1);
        turtle1.doWait = jest.fn();
        turtle1.blink = jest.fn();
        activityMock.turtles.turtleList = { 0: turtle0, 1: turtle1 };
        activityMock.turtles.ithTurtle = jest.fn(i => (i === 0 ? turtle0 : turtle1));

        activityMock.logo.inArpeggio = true;
        activityMock.logo.arpeggioTurtle = 0;
        activityMock.logo.arpeggio = { notesToPlay: [] };
        activityMock.logo.synth.start = jest.fn();
        activityMock.logo.dispatchTurtleSignals = jest.fn();

        turtle0.singer.inNoteBlock = ["blk0"];
        turtle0.singer.notePitches = { blk0: ["C"] };
        turtle0.singer.noteOctaves = { blk0: [4] };
        turtle0.singer.transposition = 1;
        turtle0.singer.scalarTransposition = 2;

        turtle1.singer.inNoteBlock = ["blk1"];
        turtle1.singer.notePitches = { blk1: ["E"] };
        turtle1.singer.noteOctaves = { blk1: [4] };
        turtle1.singer.noteCents = { blk1: [0] };
        turtle1.singer.noteHertz = { blk1: [0] };
        turtle1.singer.oscList = { blk1: false };
        turtle1.singer.noteBeat = { blk1: 1 };
        turtle1.singer.noteBeatValues = { blk1: 1 };
        turtle1.singer.noteDrums = { blk1: [] };
        turtle1.singer.embeddedGraphics = { blk1: [] };
        activityMock.blocks.blockList = {
            blk1: { name: "note", connections: [null] }
        };

        global.getNote = jest.fn().mockReturnValue(["C", 4]);

        // Turtle 0 (owner) plays a note -> collected into arpeggio.notesToPlay
        Singer.processNote(activityMock, 4, false, "blk0", 0, jest.fn());
        expect(activityMock.logo.arpeggio.notesToPlay).toEqual([["C4", 0.25]]);
        expect(turtle0.singer.lastNotePlayed).toEqual(["C4", 4]);
        expect(turtle0.singer.lastNoteTransposition).toBe(1);
        expect(turtle0.singer.lastNoteScalarTransposition).toBe(2);

        // Turtle 1 (non-owner) plays a note -> bypasses arpeggio.notesToPlay and plays through normal synth
        Singer.processNote(activityMock, 4, false, "blk1", 1, jest.fn());
        expect(activityMock.logo.arpeggio.notesToPlay).toHaveLength(1); // Still only turtle 0's note
        expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
    });

    test("does not show the partials error when the clamp has Partial blocks", () => {
        activityMock.errorMsg = jest.fn();
        singer.inHarmonic = ["mockBlk"];
        singer.partials = [[0, 1, 0]];
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(activityMock.errorMsg).not.toHaveBeenCalled();
    });
});

describe("processNote — nestedNoteTime reset on zero-duration tied notes (#8176)", () => {
    // nestedNoteTime holds seconds: a quarter note at the tempo processNote reads.
    const quarterSeconds = () =>
        TONEBPM /
        (singer.bpm.length > 0 ? singer.bpm[singer.bpm.length - 1] : Singer.masterBPM) /
        4;

    let turtleMock;
    let activityMock;
    let singer;

    // Populates all the per-block maps processNote reads via `saveBlk = last(inNoteBlock)`
    // when a tie is in progress, so the tie bookkeeping branch has real data to work with.
    const seedNoteBlockState = (singer, blk) => {
        singer.notePitches[blk] = ["C"];
        singer.noteOctaves[blk] = [4];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.oscList[blk] = false;
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 4;
        singer.noteDrums[blk] = [];
        singer.embeddedGraphics[blk] = [];
    };

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.specialArgs = [];
        activityMock.logo.synth.getFrequency = jest.fn().mockReturnValue(440);
        activityMock.logo.synth.getCustomFrequency = jest.fn().mockReturnValue(440);
        activityMock.logo.synth.start = jest.fn();
        activityMock.logo.dispatchTurtleSignals = jest.fn();
        activityMock.stage = { update: jest.fn() };
        turtleMock.doWait = jest.fn();
        turtleMock.blink = jest.fn();
        singer = turtleMock.singer;
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("clears nestedNoteTime when the outermost note of a group is the zero-duration first half of a Tie", () => {
        const outerBlk = "tieOuterBlk";
        seedNoteBlockState(singer, outerBlk);
        singer.suppressOutput = true; // isolate nestedNoteTime bookkeeping from audio side effects

        singer.tie = true;
        singer.tieCarryOver = 0; // this call is processing the FIRST note of the tie pair
        singer.inNoteBlock = [outerBlk]; // outermost note (length === 1)

        // A note nested inside this first-tied note has already been played.
        singer.nestedNoteTime = [undefined, 1 / 4];

        // A tied note's first half has its duration deferred (forced to 0 internally),
        // but it is still the outermost note in its group.
        Singer.processNote(activityMock, 4, false, outerBlk, 0, jest.fn());

        expect(singer.nestedNoteTime).toEqual([]);
    });

    test("does not leak a tied note's nestedNoteTime into a later, unrelated nested note's timing lookup", () => {
        const tiedOuterBlk = "tieOuterBlk";
        seedNoteBlockState(singer, tiedOuterBlk);
        singer.suppressOutput = true; // isolate nestedNoteTime bookkeeping from audio side effects

        singer.tie = true;
        singer.tieCarryOver = 0;
        singer.inNoteBlock = [tiedOuterBlk];
        singer.nestedNoteTime = [undefined, 1 / 4];

        Singer.processNote(activityMock, 4, false, tiedOuterBlk, 0, jest.fn());
        singer.tie = false;

        // Left with no notePitches entry, so __playnote() returns immediately and this
        // call exercises only the nestedNoteTime bookkeeping.
        const unrelatedOuterBlk = "unrelatedOuterBlk";
        const unrelatedNestedBlk = "unrelatedNestedBlk";
        singer.inNoteBlock = [unrelatedOuterBlk, unrelatedNestedBlk];

        Singer.processNote(activityMock, 4, false, unrelatedNestedBlk, 0, jest.fn());

        // Only its own quarter note is there, in seconds, not the time from the tied group.
        expect(singer.nestedNoteTime[1]).toBe(quarterSeconds());
    });

    test("still resets nestedNoteTime for a normal (non-tied) outermost note with positive duration", () => {
        // Deliberately leave notePitches[blk] unset: __playnote() returns immediately
        // for a block with no note data, so this exercises the nestedNoteTime reset in
        // isolation without needing to mock the full note-playing pipeline.
        const blk = "normalBlk";
        singer.inNoteBlock = [blk];
        singer.nestedNoteTime = [undefined, 1 / 4];

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        expect(singer.nestedNoteTime).toEqual([]);
    });

    test("does not clear nestedNoteTime while still inside a nested note (inNoteBlock.length > 1)", () => {
        const outerBlk = "outerBlk";
        const nestedBlk = "nestedBlk";
        singer.inNoteBlock = [outerBlk, nestedBlk]; // nested: length === 2
        singer.nestedNoteTime = [undefined, quarterSeconds()];

        Singer.processNote(activityMock, 4, false, nestedBlk, 0, jest.fn());

        // It adds its own length for the next note at its depth.
        expect(singer.nestedNoteTime[1]).toBe(2 * quarterSeconds());
    });

    test("publishes activeNoteEndAt before calling Singer.MeterActions.syncBeatInterval", () => {
        jest.useFakeTimers();
        const prevMeterActions = Singer.MeterActions;
        try {
            jest.setSystemTime(1000);
            const blk = "normalBlk";
            singer.inNoteBlock = [blk];
            singer.bpm = [];
            Singer.masterBPM = 120;
            Singer.defaultBPMFactor = 2;
            let observedEndAtDuringSync = null;
            Singer.MeterActions = {
                syncBeatInterval: jest.fn(() => {
                    observedEndAtDuringSync = singer.activeNoteEndAt;
                })
            };

            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

            expect(Singer.MeterActions.syncBeatInterval).toHaveBeenCalledWith(0);
            expect(observedEndAtDuringSync).toBeGreaterThan(1000);
            expect(observedEndAtDuringSync).toBe(singer.activeNoteEndAt);
        } finally {
            Singer.MeterActions = prevMeterActions;
            jest.useRealTimers();
        }
    });
});

describe("processNote — nested tie note pairing and duration semantics (MB-010)", () => {
    let turtleMock;
    let activityMock;
    let singer;
    let savedGetNote;

    const seedNoteBlock = (s, blk, pitch = "C", octave = 4, beatValue = 4, drums = []) => {
        s.notePitches[blk] = [pitch];
        s.noteOctaves[blk] = [octave];
        s.noteCents[blk] = [0];
        s.noteHertz[blk] = [0];
        s.oscList[blk] = false;
        s.noteBeat[blk] = 1;
        s.noteBeatValues[blk] = beatValue;
        s.noteDrums[blk] = drums;
        s.embeddedGraphics[blk] = [];
        activityMock.blocks.blockList[blk] = { name: "note", connections: [] };
    };

    const getScheduledEvents = () => {
        return activityMock.logo.synth.trigger.mock.calls.map(call => ({
            turtle: call[0],
            note: call[1],
            beatValue: call[2],
            instrument: call[3],
            paramsEffects: call[4],
            future: call[7]
        }));
    };

    beforeEach(() => {
        savedGetNote = global.getNote;
        global.getNote = jest.fn((p, oct) => [p, oct || 4]);

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.turtles = {
            ithTurtle: jest.fn(() => turtleMock)
        };
        activityMock.blocks = {
            blockList: {
                outerTie: { name: "tie" },
                innerTie: { name: "tie" },
                note1: { name: "note" },
                note2: { name: "note" },
                note3: { name: "note" },
                note4: { name: "note" },
                note5: { name: "note" },
                note6: { name: "note" }
            }
        };
        let listenerCounter = 0;
        activityMock.logo.constructListenerName = jest.fn(
            (prefix, blk, turtle) => `_${prefix}_${turtle}_${blk}_${listenerCounter++}`
        );
        activityMock.logo.setDispatchBlock = jest.fn();
        activityMock.logo.setTurtleListener = jest.fn();
        activityMock.logo.dispatchTurtleSignals = jest.fn();
        activityMock.logo.synth.getFrequency = jest.fn().mockReturnValue(261.63);
        activityMock.logo.synth.getCustomFrequency = jest.fn().mockReturnValue(261.63);
        activityMock.logo.synth.start = jest.fn();
        activityMock.logo.synth.trigger = jest.fn();
        activityMock.logo.notation = {
            notationRemoveTie: jest.fn(),
            notationInsertTie: jest.fn(),
            notationStaging: { 0: [] }
        };
        activityMock.errorMsg = jest.fn();
        activityMock.stage = { update: jest.fn() };
        turtleMock.doWait = jest.fn();
        turtleMock.blink = jest.fn();
        singer = turtleMock.singer;

        // Enable real scheduling pathway: suppressOutput = false, active instrument, BPM = 120, drift = 1 (no clock lag)
        singer.suppressOutput = false;
        singer.instrumentNames = ["synthLead"];
        singer.bpm = [120];
        singer.drift = 1;
        global.TONEBPM = 120;

        setupRhythmActions(activityMock);
    });

    afterEach(() => {
        global.getNote = savedGetNote;
        global.TONEBPM = 60;
    });

    test("plays a note at its stored frequency even with zero cents", () => {
        // A ratio can land exactly on a 12-EDO note: no cents, but a frequency of its own.
        seedNoteBlock(singer, "note1", "A", 4, 4);
        singer.noteHertz.note1 = [437.5];
        singer.inNoteBlock = ["note1"];

        const savedFrequencyToPitch = global.frequencyToPitch;
        global.frequencyToPitch = musicUtils.frequencyToPitch;
        try {
            Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        } finally {
            global.frequencyToPitch = savedFrequencyToPitch;
        }

        expect(getScheduledEvents()[0].note).toBe(437.5);
    });

    test("rejects an overflowing millisecond conversion and plays the next note", () => {
        const previousPosition = global.getMeasurePosition;
        global.getMeasurePosition = require("../utils/musicutils-rhythm").getMeasurePosition;
        const play = (blk, milliseconds) => {
            Singer.RhythmActions.playNote(milliseconds, "osctime", 0, blk);
            seedNoteBlock(singer, blk);
            const listener = activityMock.logo.setTurtleListener.mock.calls.at(-1)[2];
            listener();
        };

        try {
            const start = singer.turtleTime;
            play("note1", 1e-308);
            expect(activityMock.errorMsg).toHaveBeenCalledWith(expect.any(String), "note1");
            expect(singer.inNoteBlock).toEqual([]);
            expect(singer.turtleTime).toBe(start);
            expect(getScheduledEvents()).toHaveLength(0);

            play("note2", 200);
            expect(singer.turtleTime - start).toBeCloseTo(0.2);
            expect(getScheduledEvents()).toHaveLength(1);
        } finally {
            global.getMeasurePosition = previousPosition;
        }
    });

    test("counts a Milliseconds note as the note value it lasts at the current tempo", () => {
        const previousPosition = global.getMeasurePosition;
        const previousSum = global.rationalSum;
        global.getMeasurePosition = require("../utils/musicutils-rhythm").getMeasurePosition;
        global.rationalSum = require("../utils/utils-logic").rationalSum;
        global.TONEBPM = 240;
        const play = (blk, milliseconds) => {
            Singer.RhythmActions.playNote(milliseconds, "osctime", 0, blk);
            seedNoteBlock(singer, blk);
            const listener = activityMock.logo.setTurtleListener.mock.calls.at(-1)[2];
            listener();
        };
        const wholeNotesPlayed = () => singer.notesPlayed[0] / singer.notesPlayed[1];

        try {
            // 500 ms is a quarter note at 120 bpm.
            play("note1", 500);
            expect(wholeNotesPlayed()).toBeCloseTo(1 / 4);

            // and an eighth note at 60 bpm.
            singer.bpm = [60];
            play("note2", 500);
            expect(wholeNotesPlayed()).toBeCloseTo(3 / 8);
        } finally {
            global.getMeasurePosition = previousPosition;
            global.rationalSum = previousSum;
        }
    });

    test("a muted mouse keeps time and its Status but sends nothing to the synth", () => {
        const play = (blk, mute, drums = []) => {
            turtleMock.muted = mute;
            seedNoteBlock(singer, blk, "C", 4, 4, drums);
            singer.inNoteBlock = [blk];
            const before = singer.turtleTime;
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            return singer.turtleTime - before;
        };

        const mutedStep = play("note1", true);
        expect(getScheduledEvents()).toHaveLength(0);
        expect(singer.pitchStatus.map(sound => sound.notes)).toEqual([["C4"]]);
        play("note2", true, ["snare drum"]);
        expect(getScheduledEvents()).toHaveLength(0);

        const heardStep = play("note3", false);
        expect(getScheduledEvents()).toHaveLength(1);
        expect(mutedStep).toBeGreaterThan(0);
        expect(mutedStep).toBe(heardStep);
        // The same drum note is heard once the mouse is unmuted.
        play("note4", false, ["snare drum"]);
        expect(getScheduledEvents().length).toBeGreaterThan(1);
        expect(turtleMock.doWait).toHaveBeenCalledTimes(4);
    });

    test("unmuting mid-glide starts an audible attack for remaining glide duration", () => {
        // When a glide begins while muted, the initial note does not trigger a synth voice,
        // so glideOverride retains the remaining glissando duration instead of clearing to 0.
        // Unmuting on the next note starts an audible attack (setNote=false) before any
        // subsequent note glides with setNote=true.
        seedNoteBlock(singer, "note1", "C", 4, 4);
        seedNoteBlock(singer, "note2", "E", 4, 4);
        seedNoteBlock(singer, "note3", "G", 4, 4);
        singer.instrumentNames = ["piano"];
        singer.glide = [0.5];
        singer.glideOverride = 0.75; // three quarter notes
        turtleMock.muted = true;

        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        expect(getScheduledEvents()).toHaveLength(0);
        expect(singer.glideOverride).toBe(0.5);

        // Unmute before the second note in the glide
        turtleMock.muted = false;
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        const eventsAfterUnmute = getScheduledEvents();
        expect(eventsAfterUnmute).toHaveLength(1);
        expect(activityMock.logo.synth.trigger.mock.calls[0][6]).toBe(false);
        expect(eventsAfterUnmute[0].beatValue).toBe(0.5);
        expect(singer.glideOverride).toBe(0);

        // Third note now bends the active sustaining voice
        singer.inNoteBlock = ["note3"];
        Singer.processNote(activityMock, 4, false, "note3", 0, jest.fn());

        const allEvents = getScheduledEvents();
        expect(allEvents).toHaveLength(2);
        expect(activityMock.logo.synth.trigger.mock.calls[1][6]).toBe(true);
    });

    test.each([
        ["first note", true, false],
        ["second note", false, true],
        ["both notes", true, true]
    ])("MusicXML preserves tied lyrics: %s", (_, first, second) => {
        const Notation = require("../notation");
        const saveMxmlOutput = require("../mxml");
        const utils = require("../utils/musicutils");

        const previousDuration = global.durationToNoteValue;
        const previousFrequency = global.frequencyToPitch;

        global.durationToNoteValue = utils.durationToNoteValue;
        global.frequencyToPitch = utils.frequencyToPitch;

        try {
            const notation = new Notation(activityMock);
            notation.notationStaging = { 0: [] };
            notation.notationDrumStaging = { 0: [] };

            activityMock.logo.notation = notation;
            activityMock.logo.runningMxml = true;
            activityMock.logo.notationMIDI = jest.fn();

            activityMock.logo.updateNotation = jest.fn(
                (note, duration, turtle, chord, drum, split, continues, start, owner) =>
                    notation.doUpdateNotation(note, duration, turtle, chord, drum, continues, owner)
            );

            singer.suppressOutput = true;

            Singer.RhythmActions.doTie(0, "outerTie");

            seedNoteBlock(singer, "note1", "C", 4, 4);
            singer.inNoteBlock = ["note1"];

            if (first) {
                notation.queueLyric(0, "note1", {
                    number: "1",
                    syllabic: "single",
                    text: "FirstWord"
                });
            }

            Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

            seedNoteBlock(singer, "note2", "C", 4, 4);
            singer.inNoteBlock = ["note2"];

            if (second) {
                notation.queueLyric(0, "note2", {
                    number: "2",
                    syllabic: "single",
                    text: "SecondWord"
                });
            }

            Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

            const exit = activityMock.logo.setTurtleListener.mock.calls[0][2];
            exit();

            const output = saveMxmlOutput(activityMock.logo);

            expect((output.match(/FirstWord/g) || []).length).toBe(first ? 1 : 0);

            expect((output.match(/SecondWord/g) || []).length).toBe(second ? 1 : 0);

            expect(notation._pendingLyrics.size).toBe(0);
        } finally {
            global.durationToNoteValue = previousDuration;
            global.frequencyToPitch = previousFrequency;
        }
    });

    test("preserves four imported lyrics through note execution and MusicXML export", async () => {
        const Notation = require("../notation");
        const saveMxmlOutput = require("../mxml");
        const { setupActivityMxmlParser } = require("../activity/mxml-parser");
        const { setupExtrasBlocks } = require("../blocks/ExtrasBlocks");
        const rhythm = require("../utils/musicutils-rhythm");
        const logic = require("../utils/utils-logic");
        const prototypes = {};
        class BlockStub {
            constructor(name) {
                this.name = name;
            }
            setup() {
                prototypes[this.name] = this;
            }
            setPalette() {}
            setHelpString() {}
            beginnerBlock() {}
            formBlock() {}
            makeMacro() {}
            setCapability() {}
            updateDockValue() {}
        }
        const globals = {
            _: text => text,
            GCD: logic.GCD,
            convertFactor: rhythm.convertFactor,
            durationToNoteValue: musicUtils.durationToNoteValue,
            frequencyToPitch: musicUtils.frequencyToPitch,
            rationalSum: logic.rationalSum,
            getMeasurePosition: rhythm.getMeasurePosition,
            MIDI_INSTRUMENTS: musicUtilsConstants.MIDI_INSTRUMENTS,
            DRUM_MIDI_MAP: musicUtilsConstants.DRUM_MIDI_MAP,
            REVERSE_DRUM_MIDI_MAP: musicUtilsConstants.REVERSE_DRUM_MIDI_MAP,
            VOICENAMES: [],
            FlowBlock: BlockStub,
            LeftBlock: BlockStub,
            ValueBlock: BlockStub,
            StackClampBlock: BlockStub,
            ...require("../logoconstants")
        };
        const previous = Object.fromEntries(Object.keys(globals).map(key => [key, global[key]]));
        Object.assign(global, globals);
        try {
            const { Logo } = require("../logo");
            const expected = [
                ["C", "Hello"],
                ["D", "my"],
                ["E", "dear"],
                ["F", "friend"]
            ];
            const notes = expected
                .map(
                    ([pitch, word]) =>
                        `<note><pitch><step>${pitch}</step><octave>4</octave></pitch>` +
                        `<duration>1</duration><type>quarter</type>` +
                        `<lyric number="1"><syllabic>single</syllabic><text>${word}</text></lyric></note>`
                )
                .join("");
            activityMock.blocks.loadNewBlocks = jest.fn();
            setupActivityMxmlParser(activityMock);
            await activityMock.parseMXML(
                `<score-partwise version="3.1"><part-list><score-part id="P1">` +
                    `<part-name>Voice</part-name></score-part></part-list><part id="P1">` +
                    `<measure number="1"><attributes><divisions>1</divisions></attributes>` +
                    `${notes}</measure></part></score-partwise>`
            );
            expect(activityMock.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            const blocks = activityMock.blocks.loadNewBlocks.mock.calls[0][0];
            const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);
            const byId = new Map(blocks.map(block => [block[0], block]));
            setupExtrasBlocks(activityMock);
            const notation = new Notation(activityMock);
            notation.notationStaging = { 0: [] };
            notation.notationDrumStaging = { 0: [] };
            const logo = activityMock.logo;
            logo.notation = notation;
            logo.runningMxml = true;
            logo.notationMIDI = jest.fn();
            logo.turtles = activityMock.turtles;
            logo.deps = { utils: { getMeasurePosition: rhythm.getMeasurePosition } };
            logo.updateNotation = Logo.prototype.updateNotation;
            singer.suppressOutput = true;
            const noteBlocks = blocks.filter(block => nameOf(block) === "newnote");
            expect(noteBlocks).toHaveLength(4);
            for (const note of noteBlocks) {
                const owner = note[0];
                const print = byId.get(byId.get(note[4][2])[4][1]);
                const pitch = byId.get(print[4][2]);
                const text = byId.get(print[4][1]);
                const pitchName = byId.get(pitch[4][1])[1][1].value;
                const octave = byId.get(pitch[4][2])[1][1].value;
                const divide = byId.get(note[4][1]);
                const duration =
                    byId.get(divide[4][2])[1][1].value / byId.get(divide[4][1])[1][1].value;
                seedNoteBlock(singer, owner, pitchName, octave, duration);
                singer.inNoteBlock = [owner];
                activityMock.blocks.blockList[print[0]] = {
                    name: "print",
                    connections: print[4],
                    ...print[1][1]
                };
                prototypes.print.flow([text[1][1].value], logo, 0, print[0]);
                Singer.processNote(activityMock, duration, false, owner, 0, jest.fn());
            }
            const doc = new DOMParser().parseFromString(saveMxmlOutput(logo), "application/xml");
            expect(doc.querySelector("parsererror")).toBeNull();
            const exported = Array.from(doc.querySelectorAll("note"));
            expect(exported).toHaveLength(4);
            expect(doc.querySelectorAll("lyric")).toHaveLength(4);
            expect(
                exported.map(note => [
                    note.querySelector("pitch step").textContent,
                    note.querySelector("lyric text")?.textContent
                ])
            ).toEqual(expected);
            expect(notation._pendingLyrics.size).toBe(0);
        } finally {
            Object.assign(global, previous);
        }
    });

    test("a note reduced to zero by swing leaves no lyric for its next execution", () => {
        const Notation = require("../notation");
        const notation = new Notation(activityMock);
        notation.notationStaging = { 0: [] };
        notation.notationDrumStaging = { 0: [] };
        activityMock.logo.notation = notation;
        activityMock.logo.runningMxml = true;
        singer.suppressOutput = true;
        singer.swing = [4];
        singer.swingTarget = [4];
        singer.swingCarryOver = 4;
        seedNoteBlock(singer, "note1");
        singer.inNoteBlock = ["note1"];
        notation.queueLyric(0, "note1", { text: "Skipped" });

        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        expect(singer.swingCarryOver).toBe(0);
        expect(notation._pendingLyrics.size).toBe(0);
    });

    test("a tie spanning a tempo change schedules one sound with both tempo durations", () => {
        Singer.RhythmActions.doTie(0, "outerTie");
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        singer.bpm.push(60);
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].beatValue).toBeCloseTo(0.75);
        expect(turtleMock.doWait).toHaveBeenCalledWith(0.75);
        expect(activityMock.logo.dispatchTurtleSignals).toHaveBeenCalledWith(
            0,
            0.75,
            "note2",
            0.25
        );
    });

    test("staccato across a tempo change uses its onset tempo", () => {
        Singer.RhythmActions.doTie(0, "outerTie");
        singer.staccato = [32];
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        singer.bpm.push(60);
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());
        expect(getScheduledEvents()[0].beatValue).toBeCloseTo(1 / 32);
        expect(turtleMock.doWait).toHaveBeenCalledWith(0.75);
    });

    test("a mismatched tied note schedules its graphics after the pending note", () => {
        Singer.RhythmActions.doTie(0, "outerTie");
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        seedNoteBlock(singer, "note2", "D", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());
        expect(activityMock.logo.dispatchTurtleSignals).toHaveBeenCalledWith(0, 0.5, "note2", 0.25);
    });

    test.each(["C", "D"])(
        "a sustained note crossing two tempo changes and ending on %s",
        lastPitch => {
            Singer.RhythmActions.doTie(0, "outerTie");
            for (const [blk, bpm] of [
                ["note1", 120],
                ["note2", 60],
                ["note3", 90]
            ]) {
                seedNoteBlock(singer, blk, blk === "note3" ? lastPitch : "C");
                if (blk === "note2") {
                    Object.assign(activityMock.blocks.blockList, {
                        note2: {
                            name: "newnote",
                            abcTempoContinuation: true,
                            connections: ["before", null, null, "after"]
                        },
                        before: { name: "hidden", connections: ["tempo1", "note2"] },
                        after: { name: "hidden", connections: ["note2", "tempo2"] },
                        tempo1: { name: "setbpm3" },
                        tempo2: { name: "setbpm3", connections: ["after", null, null, "endTempo"] },
                        endTempo: { name: "hidden", connections: ["tempo2", "note3"] },
                        note3: { name: "newnote" }
                    });
                }
                singer.bpm.push(bpm);
                singer.inNoteBlock = [blk];
                Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            }

            const expected = lastPitch === "C" ? 1 / 4 + 1 / 2 + 1 / 3 : 1 / 4 + 1 / 2;
            expect(getScheduledEvents()).toHaveLength(1);
            expect(getScheduledEvents()[0].beatValue).toBeCloseTo(expected);
            expect(singer.turtleTime).toBeCloseTo(expected);
        }
    );

    test.each([
        [2, "meter"],
        [3, "meter"],
        [4, "meter"],
        [3, "setbpm3"]
    ])("a MIDI tie with %i fragments across %s has one attack", (count, change) => {
        Singer.RhythmActions.doTie(0, "outerTie");
        for (let i = 0; i < count; i++) {
            const blk = "midiNote" + i;
            seedNoteBlock(singer, blk, "C", 4, count);
            activityMock.blocks.blockList[blk] = {
                name: "newnote",
                midiMeterContinuation: i > 0 && i + 1 < count,
                connections: [null, null, null, "hidden" + i]
            };
            activityMock.blocks.blockList["hidden" + i] = {
                name: "hidden",
                connections: [blk, i + 1 < count ? "meter" + i : null]
            };
            activityMock.blocks.blockList["meter" + i] = {
                name: change,
                connections: ["hidden" + i, null, null, "key" + i]
            };
            activityMock.blocks.blockList["key" + i] = {
                name: "setkey2",
                connections: ["meter" + i, null, null, "space" + i]
            };
            activityMock.blocks.blockList["space" + i] = {
                name: "vspace",
                connections: ["key" + i, "midiNote" + (i + 1)]
            };
            if (i + 1 < count)
                activityMock.blocks.blockList["midiNote" + (i + 1)] = { name: "newnote" };
            singer.inNoteBlock = [blk];
            Singer.processNote(activityMock, count, false, blk, 0, jest.fn());
        }
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].beatValue).toBeCloseTo(1);
        expect(singer.turtleTime).toBeCloseTo(1);
    });

    test("ordinary tied notes remain pairwise when a meter follows", () => {
        Singer.RhythmActions.doTie(0, "outerTie");
        for (let i = 0; i < 3; i++) {
            const blk = "plain" + i;
            seedNoteBlock(singer, blk, "C", 4, 4);
            activityMock.blocks.blockList[blk] = {
                name: "newnote",
                connections: [null, null, null, "hiddenPlain" + i]
            };
            activityMock.blocks.blockList["hiddenPlain" + i] = {
                name: "hidden",
                connections: [blk, i === 1 ? "plainMeter" : null]
            };
            activityMock.blocks.blockList.plainMeter = {
                name: "meter",
                connections: [null, null, null, "plain2"]
            };
            if (i === 1) activityMock.blocks.blockList.plain2 = { name: "newnote" };
            singer.inNoteBlock = [blk];
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        }
        expect(getScheduledEvents()).toHaveLength(1);
        expect(singer.tieCarryOver).toBe(4);
    });

    test.each(["non-note boundary", "oscillator", "pitch mismatch"])(
        "handles MIDI meter continuation with %s",
        scenario => {
            Singer.RhythmActions.doTie(0, "outerTie");
            const pitches = scenario === "pitch mismatch" ? ["C", "C", "D", "D"] : ["C", "C"];
            pitches.forEach((pitch, i) => {
                const blk = `edge${i}`;
                seedNoteBlock(singer, blk, pitch, 4, 4);
                activityMock.blocks.blockList[blk] = {
                    name: "newnote",
                    midiMeterContinuation: i === 1,
                    connections: [null, null, null, `edgeMeter${i}`]
                };
                activityMock.blocks.blockList[`edgeMeter${i}`] = {
                    name: "meter",
                    connections: [
                        blk,
                        null,
                        null,
                        i === 1 && scenario === "non-note boundary" ? "edgePrint" : `edge${i + 1}`
                    ]
                };
                activityMock.blocks.blockList.edgePrint = { name: "print", connections: [] };
                if (i === 1 && scenario !== "non-note boundary") {
                    activityMock.blocks.blockList.edge2 = { name: "newnote" };
                }
                singer.inNoteBlock = [blk];
                Singer.processNote(
                    activityMock,
                    4,
                    i === 1 && scenario === "oscillator",
                    blk,
                    0,
                    jest.fn()
                );
            });
            const events = getScheduledEvents();
            if (scenario === "pitch mismatch") {
                expect(events.map(event => event.note)).toEqual(["C4", "D4"]);
                expect(events.map(event => event.beatValue)).toEqual([0.5, 0.5]);
                expect(activityMock.errorMsg).toHaveBeenCalledWith(
                    "You can only tie notes of the same pitch. Did you mean to use slur?",
                    "edge2"
                );
            } else {
                expect(events).toHaveLength(1);
                expect(events[0].note).toBe("C4");
                expect(events[0].beatValue).toBeCloseTo(scenario === "oscillator" ? 0.254 : 0.5);
            }
            expect(singer.tieCarryOver).toBe(0);
        }
    );

    test("ordinary ties separated by tempo blocks retain pairwise playback", () => {
        Singer.RhythmActions.doTie(0, "outerTie");
        for (const blk of ["note1", "note2", "note3", "note4"]) {
            seedNoteBlock(singer, blk, "C", 4, 4);
        }
        Object.assign(activityMock.blocks.blockList, {
            note2: { name: "newnote", connections: ["before", null, null, "after"] },
            before: { name: "hidden", connections: ["tempo1", "note2"] },
            after: { name: "hidden", connections: ["note2", "tempo2"] },
            tempo1: { name: "setbpm3" },
            tempo2: { name: "setbpm3", connections: ["after", null, null, "endTempo"] },
            endTempo: { name: "hidden", connections: ["tempo2", "note3"] },
            note3: { name: "newnote" }
        });
        for (const blk of ["note1", "note2", "note3", "note4"]) {
            singer.inNoteBlock = [blk];
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        }
        expect(getScheduledEvents()).toHaveLength(2);
        expect(getScheduledEvents().map(event => event.beatValue)).toEqual([0.5, 0.5]);
    });

    test("tie cleanup uses the tempo saved with its deferred note", () => {
        let cleanup;
        activityMock.logo.setTurtleListener = jest.fn((_, __, listener) => {
            cleanup = listener;
        });
        Singer.RhythmActions.doTie(0, "outerTie");
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        singer.inNoteBlock = [];
        singer.bpm.push(60);
        singer.inNoteBlock = []; // the note has ended by the time its Tie does
        cleanup();

        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].beatValue).toBeCloseTo(0.25);
        expect(turtleMock.doWait).toHaveBeenLastCalledWith(0.25);
        expect(singer.turtleTime).toBeCloseTo(0.25);
    });

    test("a Tie of different pitches inside a Note leaves the clock to that Note", () => {
        let endOfTie;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            endOfTie = cb;
        });
        Singer.RhythmActions.doTie(0, "outerTie");
        for (const [blk, pitch] of [
            ["note1", "C"],
            ["note2", "D"]
        ]) {
            seedNoteBlock(singer, blk, pitch, 4, 4);
            singer.inNoteBlock = ["outerNote", blk];
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        }
        // The Tie ends while the outer note is still open, and plays the second note.
        singer.inNoteBlock = ["outerNote"];
        endOfTie();

        expect(getScheduledEvents().map(event => [event.note, event.beatValue])).toEqual([
            ["C4", 0.25],
            ["D4", 0.25]
        ]);
        expect(singer.turtleTime).toBe(0);
        expect(turtleMock.doWait).not.toHaveBeenCalled();
    });

    test.each([
        ["shorter than", 1 / 16, 3 / 16],
        ["as long as", 1 / 8, 1 / 4],
        ["longer than", 1 / 4, 1 / 4]
    ])("a swing %s the note keeps the length of the pair", (_name, swing, firstNote) => {
        Singer.RhythmActions.addSwing(swing, 1 / 8, 0, "swing");
        const play = blk => {
            seedNoteBlock(singer, blk, "C", 4, 8);
            singer.inNoteBlock = [blk];
            Singer.processNote(activityMock, 8, false, blk, 0, jest.fn());
        };
        play("note1");
        expect(singer.turtleTime).toBeCloseTo(firstNote);
        play("note2");
        expect(singer.turtleTime).toBeCloseTo(1 / 4);
    });

    test("4-note nested arrangement: verifies exact effective half-note durations at synth scheduling boundary", () => {
        let outerCleanupListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            outerCleanupListener = cb;
        });

        // 1. Outer Tie starts
        Singer.RhythmActions.doTie(0, "outerTie");
        expect(singer.tie).toBe(true);

        // Note 1 (C4, quarter note: beatValue = 4, duration = 1/4 = 0.25)
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        // First note duration held in carryover; NO synth event scheduled yet
        expect(singer.tieCarryOver).toBe(4);
        expect(singer.tie).toBe(true);
        expect(getScheduledEvents()).toHaveLength(0);
        expect(turtleMock.doWait).not.toHaveBeenCalled();

        // 2. Inner Tie starts: defensive guard preserves outer state
        Singer.RhythmActions.doTie(0, "innerTie");
        expect(singer.tieCarryOver).toBe(4);
        expect(singer.tie).toBe(true);
        expect(getScheduledEvents()).toHaveLength(0);

        // Note 2 (C4, quarter note: beatValue = 4) inside inner Tie -> pairs with Note 1!
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        // Pair 1 scheduled! Combined duration: 1 / (1/4 + 1/4) = 2 (half note -> beatValue = 0.5s)
        expect(singer.tieCarryOver).toBe(0);
        expect(singer.lastNotePlayed).toEqual(["C4", 2]);
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0]).toEqual(
            expect.objectContaining({
                turtle: 0,
                note: "C4",
                beatValue: 0.5,
                instrument: "synthLead"
            })
        );
        expect(turtleMock.doWait).toHaveBeenCalledTimes(1);
        expect(turtleMock.doWait).toHaveBeenCalledWith(0.5);

        // Note 3 (C4, quarter note: beatValue = 4) inside inner Tie -> starts second pair
        seedNoteBlock(singer, "note3", "C", 4, 4);
        singer.inNoteBlock = ["note3"];
        Singer.processNote(activityMock, 4, false, "note3", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(4);
        expect(getScheduledEvents()).toHaveLength(1); // still only 1 scheduled call

        // Inner Tie exits (transparent non-owning scope: no cleanup listener registered)

        // Note 4 (C4, quarter note: beatValue = 4) in outer Tie -> pairs with Note 3!
        seedNoteBlock(singer, "note4", "C", 4, 4);
        singer.inNoteBlock = ["note4"];
        Singer.processNote(activityMock, 4, false, "note4", 0, jest.fn());

        // Pair 2 scheduled! Combined duration: half note -> beatValue = 0.5s
        expect(singer.tieCarryOver).toBe(0);
        expect(singer.lastNotePlayed).toEqual(["C4", 2]);
        expect(getScheduledEvents()).toHaveLength(2);
        expect(getScheduledEvents()[1]).toEqual(
            expect.objectContaining({
                turtle: 0,
                note: "C4",
                beatValue: 0.5,
                instrument: "synthLead"
            })
        );
        expect(turtleMock.doWait).toHaveBeenCalledTimes(2);
        expect(turtleMock.doWait).toHaveBeenLastCalledWith(0.5);

        // Total scheduled duration across both pairs = 0.5s + 0.5s = 1.0s (whole note)
        const totalDuration = getScheduledEvents().reduce((sum, e) => sum + e.beatValue, 0);
        expect(totalDuration).toBe(1.0);

        // Outer Tie exits
        outerCleanupListener();
        expect(singer.tie).toBe(false);
        expect(singer.tieCarryOver).toBe(0);
        expect(singer.tieNotePitches).toEqual([]);
        expect(singer.tieNoteExtras).toEqual([]);
    });

    test("two matching notes combine into half note duration at synth scheduling boundary", () => {
        Singer.RhythmActions.doTie(0, "outerTie");

        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        expect(getScheduledEvents()).toHaveLength(0);

        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].note).toBe("C4");
        expect(getScheduledEvents()[0].beatValue).toBe(0.5);
        expect(singer.lastNotePlayed).toEqual(["C4", 2]);
        expect(turtleMock.doWait).toHaveBeenCalledWith(0.5);
    });

    test("six matching notes across nested boundary pair sequentially into three half notes", () => {
        let outerCleanupListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            outerCleanupListener = cb;
        });

        Singer.RhythmActions.doTie(0, "outerTie");

        // Note 1 (outer)
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        // Inner tie starts
        Singer.RhythmActions.doTie(0, "innerTie");

        // Note 2 (inner) -> pairs with Note 1 (Pair 1)
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        // Note 3 (inner)
        seedNoteBlock(singer, "note3", "C", 4, 4);
        singer.inNoteBlock = ["note3"];
        Singer.processNote(activityMock, 4, false, "note3", 0, jest.fn());

        // Note 4 (inner) -> pairs with Note 3 (Pair 2)
        seedNoteBlock(singer, "note4", "C", 4, 4);
        singer.inNoteBlock = ["note4"];
        Singer.processNote(activityMock, 4, false, "note4", 0, jest.fn());

        // Note 5 (outer)
        seedNoteBlock(singer, "note5", "C", 4, 4);
        singer.inNoteBlock = ["note5"];
        Singer.processNote(activityMock, 4, false, "note5", 0, jest.fn());

        // Note 6 (outer) -> pairs with Note 5 (Pair 3)
        seedNoteBlock(singer, "note6", "C", 4, 4);
        singer.inNoteBlock = ["note6"];
        Singer.processNote(activityMock, 4, false, "note6", 0, jest.fn());

        outerCleanupListener();

        expect(getScheduledEvents()).toHaveLength(3);
        getScheduledEvents().forEach(evt => {
            expect(evt.note).toBe("C4");
            expect(evt.beatValue).toBe(0.5);
        });
        const totalDuration = getScheduledEvents().reduce((sum, e) => sum + e.beatValue, 0);
        expect(totalDuration).toBe(1.5);
    });

    test("odd-length sequence flushes remaining carried-over note without dropped duration on outer clamp exit", () => {
        let outerCleanupListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            outerCleanupListener = cb;
        });

        Singer.RhythmActions.doTie(0, "outerTie");

        // Note 1 (outer)
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        // Inner tie enters
        Singer.RhythmActions.doTie(0, "innerTie");

        // Note 2 (inner) -> pairs with Note 1 (half note)
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].beatValue).toBe(0.5);

        // Note 3 (inner) -> odd note, duration deferred into carryover
        seedNoteBlock(singer, "note3", "C", 4, 4);
        singer.inNoteBlock = ["note3"];
        Singer.processNote(activityMock, 4, false, "note3", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(4);

        // Outer clamp exits -> listener flushes Note 3 at its original quarter-note duration (0.25s)
        singer.inNoteBlock = []; // Note 3 has ended by the time its Tie does
        outerCleanupListener();

        expect(getScheduledEvents()).toHaveLength(2);
        expect(getScheduledEvents()[1]).toEqual(
            expect.objectContaining({
                note: "C4",
                beatValue: 0.25,
                instrument: "synthLead"
            })
        );
        expect(turtleMock.doWait).toHaveBeenCalledWith(0.25);

        // Total duration: 0.5s + 0.25s = 0.75s (three quarter notes exactly; 0 dropped duration)
        const totalDuration = getScheduledEvents().reduce((sum, e) => sum + e.beatValue, 0);
        expect(totalDuration).toBe(0.75);
        expect(singer.turtleTime).toBe(0.75);
        expect(singer.tie).toBe(false);
        expect(singer.tieCarryOver).toBe(0);
    });

    test("ties E♯4 to F4, which sound the same, without a warning", () => {
        Singer.RhythmActions.doTie(0, "outerTie");

        seedNoteBlock(singer, "note1", "E♯", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

        seedNoteBlock(singer, "note2", "F", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        expect(activityMock.errorMsg).not.toHaveBeenCalled();
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].beatValue).toBe(0.5);
    });

    test("keeps E♯4 and F4 apart in 19-EDO, where they sound different", () => {
        activityMock.logo.synth.inTemperament = "equal19";
        global.getTemperament.mockReturnValue({ pitchNumber: 19 });
        try {
            Singer.RhythmActions.doTie(0, "outerTie");

            seedNoteBlock(singer, "note1", "E♯", 4, 4);
            singer.inNoteBlock = ["note1"];
            Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

            seedNoteBlock(singer, "note2", "F", 4, 4);
            singer.inNoteBlock = ["note2"];
            Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());
        } finally {
            global.getTemperament.mockReturnValue({ pitchNumber: 12 });
        }

        expect(activityMock.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("You can only tie notes of the same pitch"),
            "note2"
        );
    });

    test.each([
        ["E♯", 4, "F", 4, "equal", true],
        ["B♯", 3, "C", 4, "just intonation", true],
        ["B♯", 4, "C", 4, "equal", false],
        ["F♯", 4, "G♭", 4, "equal", false],
        ["F♯", 4, "G♭", 4, "just intonation", false],
        ["E♯", 4, "F", 4, "custom1", false],
        ["E♯", 4, "E♯", 4, "custom1", true]
    ])(
        "tie of %s%i to %s%i in %s matches: %s",
        (first, octave1, second, octave2, temperament, ok) => {
            activityMock.logo.synth.inTemperament = temperament;
            global.isCustomTemperament.mockImplementation(musicUtils.isCustomTemperament);
            try {
                Singer.RhythmActions.doTie(0, "outerTie");

                seedNoteBlock(singer, "note1", first, octave1, 4);
                singer.inNoteBlock = ["note1"];
                Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());

                seedNoteBlock(singer, "note2", second, octave2, 4);
                singer.inNoteBlock = ["note2"];
                Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());
            } finally {
                global.isCustomTemperament.mockReset();
            }

            expect(activityMock.errorMsg).toHaveBeenCalledTimes(ok ? 0 : 1);
        }
    );

    test("pitch mismatch inside nested tie emits user warning and plays both notes without loss", () => {
        let outerCleanupListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            outerCleanupListener = cb;
        });

        Singer.RhythmActions.doTie(0, "outerTie");

        // Note 1: C4 (quarter note)
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(4);

        // Inner tie starts
        Singer.RhythmActions.doTie(0, "innerTie");

        // Note 2: D4 (quarter note, pitch mismatch)
        seedNoteBlock(singer, "note2", "D", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        // Error message emitted identifying mismatched note block
        expect(activityMock.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("You can only tie notes of the same pitch"),
            "note2"
        );

        // Note 1 (C4) was immediately played at its original duration (0.25s)
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].note).toBe("C4");
        expect(getScheduledEvents()[0].beatValue).toBe(0.25);
        expect(singer.previousNotePlayed).toEqual(["C4", 4]);

        // D4 is preserved in carryover as the first note for the next pair
        expect(singer.tieCarryOver).toBe(4);
        expect(singer.tieNotePitches).toEqual([["D", 4, 0, 0]]);

        // Outer clamp exits -> flushes D4 at its original duration (0.25s)
        outerCleanupListener();

        expect(getScheduledEvents()).toHaveLength(2);
        expect(getScheduledEvents()[1].note).toBe("D4");
        expect(getScheduledEvents()[1].beatValue).toBe(0.25);
        expect(singer.lastNotePlayed).toEqual(["D4", 4]);
        expect(singer.previousNotePlayed).toEqual(["D4", 0]);

        // Neither note was lost, both played at full quarter-note duration
        const totalDuration = getScheduledEvents().reduce((sum, e) => sum + e.beatValue, 0);
        expect(totalDuration).toBe(0.5);
    });

    test("combines different note durations: eighth note + quarter note -> 3/8 note (0.375s)", () => {
        Singer.RhythmActions.doTie(0, "outerTie");

        // Note 1: eighth note (beatValue = 8, raw duration = 1/8 = 0.125s)
        seedNoteBlock(singer, "note1", "C", 4, 8);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 8, false, "note1", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(8);

        // Inner tie enters
        Singer.RhythmActions.doTie(0, "innerTie");

        // Note 2: quarter note (beatValue = 4, raw duration = 1/4 = 0.25s)
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        // Combined beat value: 1 / (1/4 + 1/8) = 1 / 0.375 = 8/3 ≈ 2.6667
        // Scheduled duration: bpmFactor / noteBeatValue = 1 / (8/3) = 3/8 = 0.375s!
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].beatValue).toBeCloseTo(0.375, 4);
        expect(turtleMock.doWait).toHaveBeenCalledWith(expect.closeTo(0.375, 4));
    });

    test("carries drum metadata across tied notes so both drums play with combined note", () => {
        Singer.RhythmActions.doTie(0, "outerTie");

        // Note 1 has snare drum
        seedNoteBlock(singer, "note1", "C", 4, 4, ["snare"]);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        expect(singer.tieFirstDrums).toEqual(["snare"]);

        // Inner tie enters
        Singer.RhythmActions.doTie(0, "innerTie");

        // Note 2 has bassdrum
        seedNoteBlock(singer, "note2", "C", 4, 4, ["bassdrum"]);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        // Note 2 triggers synth with combined duration (0.5s) for pitched note and both drums
        expect(getScheduledEvents()).toHaveLength(3);
        expect(getScheduledEvents().map(e => e.instrument)).toEqual(
            expect.arrayContaining(["synthLead", "snare", "bassdrum"])
        );
        getScheduledEvents().forEach(e => {
            expect(e.beatValue).toBe(0.5);
        });

        // tieFirstDrums was consumed and reset
        expect(singer.tieFirstDrums).toEqual([]);
    });

    test("sequential sibling ties execute independently without cross-talk", () => {
        let capturedListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            capturedListener = cb;
        });

        // Sibling Tie 1: C4 + C4
        Singer.RhythmActions.doTie(0, "outerTie1");
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());
        capturedListener(); // clamp 1 exits
        expect(singer.tie).toBe(false);

        // Sibling Tie 2: D4 + D4
        Singer.RhythmActions.doTie(0, "outerTie2");
        expect(singer.tie).toBe(true);
        seedNoteBlock(singer, "note3", "D", 4, 4);
        singer.inNoteBlock = ["note3"];
        Singer.processNote(activityMock, 4, false, "note3", 0, jest.fn());
        seedNoteBlock(singer, "note4", "D", 4, 4);
        singer.inNoteBlock = ["note4"];
        Singer.processNote(activityMock, 4, false, "note4", 0, jest.fn());
        capturedListener(); // clamp 2 exits
        expect(singer.tie).toBe(false);

        expect(getScheduledEvents()).toHaveLength(2);
        expect(getScheduledEvents()[0].note).toBe("C4");
        expect(getScheduledEvents()[0].beatValue).toBe(0.5);
        expect(getScheduledEvents()[1].note).toBe("D4");
        expect(getScheduledEvents()[1].beatValue).toBe(0.5);
    });

    test("exact maintainer lifecycle: outer tie -> pending note -> inner tie enters & exits -> outer note executes & pairs -> outer tie exits", () => {
        let outerCleanupListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            outerCleanupListener = cb;
        });

        // 1. Enter outer Tie
        Singer.RhythmActions.doTie(0, "outerTie");
        expect(singer.tie).toBe(true);
        expect(singer.tieCarryOver).toBe(0);
        expect(singer.tieNotePitches).toEqual([]);
        expect(singer.tieNoteExtras).toEqual([]);
        expect(singer.tieFirstDrums).toEqual([]);
        expect(activityMock.logo.setDispatchBlock).toHaveBeenCalledWith("outerTie", 0, "_tie_0");

        // 2. Create a pending outer note: Note 1 (C4, quarter note: beatValue = 4)
        seedNoteBlock(singer, "note1", "C", 4, 4);
        singer.inNoteBlock = ["note1"];
        Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        expect(singer.tie).toBe(true);
        expect(singer.tieCarryOver).toBe(4);
        expect(singer.tieNotePitches).toEqual([["C", 4, 0, 0]]);
        expect(singer.tieNoteExtras[0]).toBe("note1");
        expect(getScheduledEvents()).toHaveLength(0);

        // 3. Enter nested inner Tie
        activityMock.logo.setDispatchBlock.mockClear();
        activityMock.logo.setTurtleListener.mockClear();
        Singer.RhythmActions.doTie(0, "innerTie");
        // Inner entry returned early: no dispatch block registered, no listener overwritten
        expect(activityMock.logo.setDispatchBlock).not.toHaveBeenCalled();
        expect(activityMock.logo.setTurtleListener).not.toHaveBeenCalled();
        expect(singer.tie).toBe(true);
        expect(singer.tieCarryOver).toBe(4);
        expect(singer.tieNotePitches).toEqual([["C", 4, 0, 0]]);
        expect(singer.tieNoteExtras[0]).toBe("note1");

        // 4. Exit the inner Tie clamp (non-owning: no cleanup listener fires because none was attached)
        // 5. Verify the outer Tie remains active
        expect(singer.tie).toBe(true);
        expect(singer.tieCarryOver).toBe(4);
        expect(singer.tieNotePitches).toEqual([["C", 4, 0, 0]]);
        expect(singer.tieNoteExtras[0]).toBe("note1");
        expect(getScheduledEvents()).toHaveLength(0);

        // 6. Execute the next outer note: Note 2 (C4, quarter note: beatValue = 4)
        seedNoteBlock(singer, "note2", "C", 4, 4);
        singer.inNoteBlock = ["note2"];
        Singer.processNote(activityMock, 4, false, "note2", 0, jest.fn());

        // 7. Verify correct note pairing and effective duration
        expect(singer.tieCarryOver).toBe(0);
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0]).toEqual(
            expect.objectContaining({
                turtle: 0,
                note: "C4",
                beatValue: 0.5, // half note (1/4 + 1/4)
                instrument: "synthLead"
            })
        );
        expect(turtleMock.doWait).toHaveBeenCalledWith(0.5);

        // 8. Exit the outer Tie clamp
        outerCleanupListener();

        // 9. Verify all Tie-related state is cleaned up
        expect(singer.tie).toBe(false);
        expect(singer.tieCarryOver).toBe(0);
        expect(singer.tieNotePitches).toEqual([]);
        expect(singer.tieNoteExtras).toEqual([]);
        expect(singer.tieFirstDrums).toEqual([]);
    });

    test("sequential sibling Ties execute independently with correct note pairing and duration calculation", () => {
        let currentListener;
        activityMock.logo.setTurtleListener = jest.fn((_, __, cb) => {
            currentListener = cb;
        });

        // --- Sibling Tie 1: Pair two C4 quarter notes -> half note (0.5s) ---
        Singer.RhythmActions.doTie(0, "tie1");
        expect(singer.tie).toBe(true);
        const tie1Cleanup = currentListener;

        seedNoteBlock(singer, "tie1_n1", "C", 4, 4);
        singer.inNoteBlock = ["tie1_n1"];
        Singer.processNote(activityMock, 4, false, "tie1_n1", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(4);

        seedNoteBlock(singer, "tie1_n2", "C", 4, 4);
        singer.inNoteBlock = ["tie1_n2"];
        Singer.processNote(activityMock, 4, false, "tie1_n2", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(0);

        tie1Cleanup();
        expect(singer.tie).toBe(false);
        expect(singer.tieCarryOver).toBe(0);
        expect(getScheduledEvents()).toHaveLength(1);
        expect(getScheduledEvents()[0].note).toBe("C4");
        expect(getScheduledEvents()[0].beatValue).toBe(0.5);

        // --- Sibling Tie 2: Pair two D4 eighth notes -> quarter note (0.25s) ---
        Singer.RhythmActions.doTie(0, "tie2");
        expect(singer.tie).toBe(true);
        const tie2Cleanup = currentListener;

        seedNoteBlock(singer, "tie2_n1", "D", 4, 8);
        singer.inNoteBlock = ["tie2_n1"];
        Singer.processNote(activityMock, 8, false, "tie2_n1", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(8);

        seedNoteBlock(singer, "tie2_n2", "D", 4, 8);
        singer.inNoteBlock = ["tie2_n2"];
        Singer.processNote(activityMock, 8, false, "tie2_n2", 0, jest.fn());
        expect(singer.tieCarryOver).toBe(0);

        tie2Cleanup();
        expect(singer.tie).toBe(false);
        expect(singer.tieCarryOver).toBe(0);

        expect(getScheduledEvents()).toHaveLength(2);
        expect(getScheduledEvents()[1].note).toBe("D4");
        expect(getScheduledEvents()[1].beatValue).toBe(0.25);
    });

    // pitchToFrequency gives 220 Hz for A3 and 226.45 Hz for A3 + 50 cents.
    test.each([
        // A note with cents, and a Hertz pitch, reach the synth as a frequency.
        ["a note with a stored frequency", 50, 226.45, 226.45 * 2],
        ["a ratio note that landed on a 12-EDO note", 0, 437.5, 437.5 * 2],
        ["a note with cents and no stored frequency", 50, 0, 226 * 2],
        ["a plain note", 0, 0, 220 * 2]
    ])("Harmonic multiplies %s by its partial", (_, cents, hertz, expected) => {
        seedNoteBlock(singer, "note1", "A", 3, 4);
        singer.noteCents.note1 = [cents];
        singer.noteHertz.note1 = [hertz];
        singer.inHarmonic = ["harmonic"];
        singer.partials = [[0, 1]];
        singer.inNoteBlock = ["note1"];

        const saved = {
            parseNoteString: global.parseNoteString,
            frequencyToPitch: global.frequencyToPitch,
            pitchToFrequency: global.pitchToFrequency
        };
        global.parseNoteString = musicUtils.parseNoteString;
        global.frequencyToPitch = musicUtils.frequencyToPitch;
        global.pitchToFrequency = jest.fn((pitch, octave, c) => (c === 50 ? 226.45 : 220));
        Singer.clearPitchToFrequencyCache();
        try {
            Singer.processNote(activityMock, 4, false, "note1", 0, jest.fn());
        } finally {
            Object.assign(global, saved);
            Singer.clearPitchToFrequencyCache();
        }

        expect(getScheduledEvents()[0].note).toBeCloseTo(expected, 6);
    });
});

describe("processNote notation and MIDI emission guards against non-positive durations", () => {
    let turtleMock;
    let activityMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.runningMIDI = true;
        activityMock.logo.notationMIDI = jest.fn();
        activityMock.logo.updateNotation = jest.fn();
        activityMock.logo.dispatchTurtleSignals = jest.fn();
        activityMock.logo.specialArgs = [];
        activityMock.logo.synth.getFrequency = jest.fn().mockReturnValue(440);
        activityMock.logo.synth.getCustomFrequency = jest.fn().mockReturnValue(440);
        activityMock.logo.synth.start = jest.fn();
        turtleMock.doWait = jest.fn();
        turtleMock.blink = jest.fn();
        turtleMock.singer.suppressOutput = true;
    });

    test("does not emit notationMIDI or updateNotation when calculated duration d <= 0", () => {
        const blk = "zeroNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };

        // When duration is 0, d is 0
        Singer.processNote(activityMock, 0, false, blk, 0, jest.fn());

        expect(activityMock.logo.notationMIDI).not.toHaveBeenCalled();
        expect(activityMock.logo.updateNotation).not.toHaveBeenCalled();
    });

    test("emits notationMIDI and updateNotation when calculated duration d > 0", () => {
        const blk = "validNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };

        turtleMock.singer.bpm = [90];
        turtleMock.singer.synthVolume = { piano: [50, 20] };

        turtleMock.singer.keySignature = "F major";

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
            ["C4"],
            [],
            4,
            0,
            90,
            "piano",
            [4, 4],
            { note: 20, drums: {} },
            "F major"
        );
        expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["C4"], 4, 0, -1, []);
    });

    // Plays a quarter note in a Neighbor of one step up, in sixteenths, and returns the
    // pitches, drums and note value of each note written to MIDI.
    const playInNeighbor = ({ pitches, octaves, drums = [], neighbors = ["D4"] }) => {
        const blk = "neighborNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: pitches };
        turtleMock.singer.noteOctaves = { [blk]: octaves };
        turtleMock.singer.noteCents = { [blk]: pitches.map(() => 0) };
        turtleMock.singer.noteHertz = { [blk]: pitches.map(() => 0) };
        turtleMock.singer.noteDrums = { [blk]: drums };
        turtleMock.singer.noteBeatValues = { [blk]: pitches.map(() => 1) };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];

        turtleMock.singer.inNeighbor = ["neighborBlk"];
        turtleMock.singer.neighborArgNote1 = neighbors.map(() => "C4");
        turtleMock.singer.neighborArgNote2 = [...neighbors];
        turtleMock.singer.neighborArgBeat = [16];
        turtleMock.singer.neighborArgCurrentBeat = [8];

        // Each pitch keeps its own name, so a chord stays a chord.
        const originalGetNote = global.getNote;
        global.getNote = jest.fn((note, octave) => [note, octave]);
        try {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        } finally {
            global.getNote = originalGetNote;
        }

        return activityMock.logo.notationMIDI.mock.calls.map(call => call.slice(0, 3));
    };

    test("writes a note in a Neighbor to MIDI as the three notes it plays", () => {
        expect(playInNeighbor({ pitches: ["C"], octaves: [4] })).toEqual([
            [["C4"], [], 16],
            [["D4"], [], 16],
            [["C4"], [], 8]
        ]);
        expect(activityMock.logo.updateNotation).toHaveBeenCalledTimes(1);
        expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["C4"], 4, 0, -1, []);
    });

    test("writes a rest in a Neighbor to MIDI as one rest", () => {
        expect(playInNeighbor({ pitches: ["rest"], octaves: [4], neighbors: [] })).toEqual([
            [["R"], [], 4]
        ]);
    });

    test("writes a silent note that still has a neighbor pitch to MIDI as one rest", () => {
        expect(playInNeighbor({ pitches: ["rest"], octaves: [4] })).toEqual([[["R"], [], 4]]);
    });

    test("writes a chord in a Neighbor to MIDI as the three chords it plays", () => {
        expect(
            playInNeighbor({ pitches: ["C", "E"], octaves: [4, 4], neighbors: ["D4", "F4"] })
        ).toEqual([
            [["C4", "E4"], [], 16],
            [["F4", "D4"], [], 16],
            [["C4", "E4"], [], 8]
        ]);
    });

    test("writes two equal pitches in a Neighbor to MIDI as the three notes they play", () => {
        expect(
            playInNeighbor({ pitches: ["C", "C"], octaves: [4, 4], neighbors: ["D4", "D4"] })
        ).toEqual([
            [["C4"], [], 16],
            [["D4"], [], 16],
            [["C4"], [], 8]
        ]);
    });

    test.each([
        ["an oscillator, with no neighbor", ["C"], [4], [], ["C4"]],
        ["an interval, with one neighbor for two pitches", ["C", "E"], [4, 4], ["D4"], ["C4", "E4"]]
    ])(
        "writes a note in a Neighbor from %s to MIDI as one note",
        (_case, pitches, octaves, neighbors, written) => {
            expect(playInNeighbor({ pitches, octaves, neighbors })).toEqual([[written, [], 4]]);
        }
    );

    test("writes a note in a Neighbor that Swing lengthens to MIDI as one note", () => {
        turtleMock.singer.swing = [8];
        turtleMock.singer.swingTarget = [null];
        turtleMock.singer.swingCarryOver = 0;
        expect(playInNeighbor({ pitches: ["C"], octaves: [4] })).toEqual([[["C4"], [], 8 / 3]]);
    });

    test("writes a note that Skip Notes silences in a Neighbor to MIDI as one rest", () => {
        turtleMock.singer.skipFactor = 2;
        turtleMock.singer.skipIndex = 1;
        expect(playInNeighbor({ pitches: ["C"], octaves: [4] })).toEqual([[["R"], [], 4]]);
    });

    test("writes a note with a drum in a Neighbor to MIDI as one note, for the drum", () => {
        const calls = playInNeighbor({
            pitches: ["C", "C"],
            octaves: [4, 2],
            drums: ["snare drum"]
        });
        expect(calls).toHaveLength(1);
        expect(calls[0].slice(1)).toEqual([["snare drum"], 4]);
    });

    // Runs a test with the real conversions between pitches and frequencies.
    const withRealPitches = play => {
        const saved = {
            parseNoteString: global.parseNoteString,
            frequencyToPitch: global.frequencyToPitch,
            pitchToFrequency: global.pitchToFrequency
        };
        global.parseNoteString = musicUtils.parseNoteString;
        global.frequencyToPitch = musicUtils.frequencyToPitch;
        global.pitchToFrequency = musicUtils.pitchToFrequency;
        Singer.clearPitchToFrequencyCache();
        try {
            return play();
        } finally {
            Object.assign(global, saved);
            Singer.clearPitchToFrequencyCache();
        }
    };

    // Plays a quarter note in a Harmonic and returns the pitches written to MIDI.
    const playInHarmonic = (harmonic, pitches, hertz = 0) => {
        const blk = "harmonicNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: pitches };
        turtleMock.singer.noteOctaves = { [blk]: pitches.map(() => 4) };
        turtleMock.singer.noteCents = { [blk]: pitches.map(() => (hertz ? 39 : 0)) };
        turtleMock.singer.noteHertz = { [blk]: pitches.map(() => hertz) };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: pitches.map(() => 1) };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];
        turtleMock.singer.inHarmonic = ["harmonicBlk"];
        turtleMock.singer.partials = [[...Array(harmonic).fill(0), 1]];

        const savedGetNote = global.getNote;
        global.getNote = jest.fn((note, octave) => [note, octave]);
        try {
            withRealPitches(() => Singer.processNote(activityMock, 4, false, blk, 0, jest.fn()));
        } finally {
            global.getNote = savedGetNote;
        }

        expect(activityMock.logo.notationMIDI).toHaveBeenCalledTimes(1);
        return activityMock.logo.notationMIDI.mock.calls[0][0];
    };

    test.each([
        ["Harmonic 0", 0, ["C"], 0, ["C4"]],
        ["Harmonic 1", 1, ["C"], 0, ["C5"]],
        ["Harmonic 2", 2, ["C"], 0, ["G5"]],
        ["Harmonic 1 around a chord", 1, ["C", "E"], 0, ["C5", "E5"]],
        ["Harmonic 1 around a hertz pitch", 1, ["A"], 450, ["A5"]],
        ["Harmonic 1 around a rest", 1, ["rest"], 0, ["R"]],
        // C4 times 101 is far above G9, the highest MIDI note.
        ["Harmonic 100", 100, ["C"], 0, ["G9"]]
    ])("writes the pitch that sounds in %s to MIDI", (_case, harmonic, pitches, hertz, written) => {
        expect(playInHarmonic(harmonic, pitches, hertz)).toEqual(written);
    });

    test("keeps the written pitch of a note in a Harmonic for sheet music", () => {
        playInHarmonic(1, ["C"]);
        expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["C4"], 4, 0, -1, []);
    });

    test("writes a Neighbor in a Harmonic to MIDI as the notes it plays, which are not raised", () => {
        turtleMock.singer.inHarmonic = ["harmonicBlk"];
        turtleMock.singer.partials = [[0, 1]];
        const written = withRealPitches(() => playInNeighbor({ pitches: ["C"], octaves: [4] }));
        expect(written).toEqual([
            [["C4"], [], 16],
            [["D4"], [], 16],
            [["C4"], [], 8]
        ]);
    });

    test("passes every drum in a note to the notation", () => {
        const blk = "twoDrumsNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C", "C"] };
        turtleMock.singer.noteOctaves = { [blk]: [2, 2] };
        turtleMock.singer.noteCents = { [blk]: [0, 0] };
        turtleMock.singer.noteHertz = { [blk]: [0, 0] };
        turtleMock.singer.noteDrums = { [blk]: ["kick drum", "snare drum"] };
        turtleMock.singer.noteBeatValues = { [blk]: [1, 1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        expect(activityMock.logo.updateNotation.mock.calls[0][4]).toEqual([
            "kick drum",
            "snare drum"
        ]);
    });

    test.each([
        ["a drum", ["rest"]],
        ["a chord and a drum", ["C", "C♯"]]
    ])("writes one rest and no drum when Skip notes silences %s", (_, pitches) => {
        const blk = "skippedDrumNoteBlk";
        Object.assign(turtleMock.singer, {
            inNoteBlock: [blk],
            notePitches: { [blk]: pitches },
            noteOctaves: { [blk]: pitches.map(() => 4) },
            noteCents: { [blk]: pitches.map(() => 0) },
            noteHertz: { [blk]: pitches.map(() => 0) },
            noteDrums: { [blk]: ["kick drum"] },
            noteBeatValues: { [blk]: pitches.map(() => 1) },
            instrumentNames: ["piano"],
            oscList: { [blk]: [] },
            bpm: [90],
            skipFactor: 2
        });

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        turtleMock.singer.inNoteBlock = [blk];
        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        const drums = activityMock.logo.updateNotation.mock.calls.map(call => call[4]);
        expect(drums).toEqual([["kick drum"], []]);
        expect(activityMock.logo.notationMIDI.mock.calls.map(call => call[1])).toEqual(drums);
        expect(activityMock.logo.updateNotation.mock.calls[1][0]).toEqual(["R"]);
        expect(activityMock.logo.notationMIDI.mock.calls[1][0]).toEqual(["R"]);
    });

    test("passes a hertz note to notationMIDI as its nearest note name", () => {
        const blk = "hertzNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["A"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [39] };
        turtleMock.singer.noteHertz = { [blk]: [450] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];

        const savedFrequencyToPitch = global.frequencyToPitch;
        global.frequencyToPitch = jest.fn(() => ["A", 4, 39.1]);
        try {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        } finally {
            global.frequencyToPitch = savedFrequencyToPitch;
        }

        expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
            ["A4"],
            [],
            4,
            0,
            90,
            "piano",
            [4, 4],
            expect.any(Object),
            "C major"
        );
        // The other notations read frequencies themselves.
        expect(activityMock.logo.updateNotation).toHaveBeenCalledWith([450], 4, 0, -1, []);
    });

    test("applies harmonic partial to a Hertz frequency", () => {
        const blk = "harmonicHertzBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["A"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [39] };
        turtleMock.singer.noteHertz = { [blk]: [450] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];
        turtleMock.singer.inHarmonic = ["harmonicBlk"];
        turtleMock.singer.partials = [[0, 1]];
        turtleMock.singer.suppressOutput = false;

        const savedFrequencyToPitch = global.frequencyToPitch;
        global.frequencyToPitch = realFrequencyToPitch;
        try {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        } finally {
            global.frequencyToPitch = savedFrequencyToPitch;
        }

        expect(activityMock.logo.synth.trigger.mock.calls[0][1]).toBe(900);
    });

    test("applies harmonic partial to a cents-derived frequency", () => {
        const blk = "harmonicCentsBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["A"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [50] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];
        turtleMock.singer.inHarmonic = ["harmonicBlk"];
        turtleMock.singer.partials = [[0, 1]];
        turtleMock.singer.suppressOutput = false;

        const savedGetNote = global.getNote;
        const savedFrequencyToPitch = global.frequencyToPitch;
        const savedPitchToFrequency = global.pitchToFrequency;

        global.frequencyToPitch = realFrequencyToPitch;
        global.getNote = jest.fn((pitch, octave) => [pitch, octave]);
        global.pitchToFrequency = jest.fn((pitch, octave, cents) => {
            return 440 * Math.pow(2, cents / 1200);
        });

        try {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        } finally {
            global.getNote = savedGetNote;
            global.frequencyToPitch = savedFrequencyToPitch;
            global.pitchToFrequency = savedPitchToFrequency;
        }

        expect(activityMock.logo.synth.trigger.mock.calls[0][1]).toBe(904);
    });

    test("does not add a courtesy natural to a hertz note in a chord with its sharp", () => {
        // A4 at 450 Hz (39 cents) with A♯4 in the same note gets a courtesy natural.
        const blk = "hertzChordBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["A", "A♯"] };
        turtleMock.singer.noteOctaves = { [blk]: [4, 4] };
        turtleMock.singer.noteCents = { [blk]: [39, 0] };
        turtleMock.singer.noteHertz = { [blk]: [450, 0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];

        const savedFrequencyToPitch = global.frequencyToPitch;
        global.frequencyToPitch = jest.fn(() => ["A", 4, 39.1]);
        try {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        } finally {
            global.frequencyToPitch = savedFrequencyToPitch;
        }

        const midiNotes = activityMock.logo.notationMIDI.mock.calls[0][0];
        expect(midiNotes[0]).toBe("A4");
        expect(midiNotes.some(note => String(note).includes("450"))).toBe(false);
        expect(activityMock.logo.updateNotation.mock.calls[0][0][0]).toBe(450);
    });

    describe("Issue #10423 — MIDI export in non-12-EDO and microtonal temperaments", () => {
        test.each([
            {
                temperament: "equal31",
                pitch: "D♯♯",
                octave: 4,
                freq: 307.67,
                expected12: "E♭4",
                desc: "maps 31-EDO D♯♯4 (307.67 Hz) to nearest 12-EDO pitch E♭4"
            },
            {
                temperament: "equal31",
                pitch: "E♭♭",
                octave: 4,
                freq: 314.62,
                expected12: "E♭4",
                desc: "maps 31-EDO E♭♭4 (314.62 Hz) to nearest 12-EDO pitch E♭4 rather than D4"
            },
            {
                temperament: "meantone",
                pitch: "F♭",
                octave: 4,
                freq: 336.87,
                expected12: "E4",
                desc: "maps meantone F♭4 (336.87 Hz) to nearest 12-EDO pitch E4"
            },
            {
                temperament: "meantone",
                pitch: "E♯",
                octave: 4,
                freq: 343.75,
                expected12: "F4",
                desc: "maps meantone E♯4 (343.75 Hz) to nearest 12-EDO pitch F4"
            }
        ])("$desc", ({ temperament, pitch, octave, freq, expected12 }) => {
            const blk = "microNoteBlk";
            turtleMock.singer.inNoteBlock = [blk];
            turtleMock.singer.notePitches = { [blk]: [pitch] };
            turtleMock.singer.noteOctaves = { [blk]: [octave] };
            turtleMock.singer.noteCents = { [blk]: [0] };
            turtleMock.singer.noteHertz = { [blk]: [0] };
            turtleMock.singer.noteDrums = { [blk]: [] };
            turtleMock.singer.noteBeatValues = { [blk]: [1] };
            turtleMock.singer.instrumentNames = ["piano"];
            turtleMock.singer.oscList = { [blk]: [] };
            turtleMock.singer.bpm = [90];
            turtleMock.singer.keySignature = "C major";

            activityMock.logo.synth.inTemperament = temperament;
            Singer.clearPitchToFrequencyCache();

            const savedParse = global.parseNoteString;
            const savedPitchToFreq = global.pitchToFrequency;
            const savedFreqToPitch = global.frequencyToPitch;

            global.parseNoteString = jest.fn(() => [pitch, octave]);
            global.pitchToFrequency = jest.fn((p, o, c, k, temp) => {
                if (temp === temperament && p === pitch && o === octave) {
                    return freq;
                }
                return 440;
            });

            const receivedFreqToPitchArgs = [];
            global.frequencyToPitch = jest.fn((f, t) => {
                receivedFreqToPitchArgs.push({ f, t });
                if (t === "equal") {
                    const match = expected12.match(/^([A-G][♯♭]?)([0-9]+)$/);
                    if (match) return [match[1], parseInt(match[2], 10), 0];
                }
                return ["A", 4, 0];
            });

            try {
                Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            } finally {
                global.parseNoteString = savedParse;
                global.pitchToFrequency = savedPitchToFreq;
                global.frequencyToPitch = savedFreqToPitch;
                activityMock.logo.synth.inTemperament = "equal";
                Singer.clearPitchToFrequencyCache();
            }

            expect(receivedFreqToPitchArgs).toEqual([{ f: freq, t: "equal" }]);
            expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
                [expected12],
                [],
                4,
                0,
                90,
                "piano",
                [4, 4],
                { note: 100, drums: {} },
                "C major"
            );
        });

        test("strips trailing courtesy natural before parsing a chord note for MIDI", () => {
            const blk = "courtesyNaturalBlk";
            turtleMock.singer.inNoteBlock = [blk];
            turtleMock.singer.notePitches = { [blk]: ["C", "C♯"] };
            turtleMock.singer.noteOctaves = { [blk]: [4, 4] };
            turtleMock.singer.noteCents = { [blk]: [0, 0] };
            turtleMock.singer.noteHertz = { [blk]: [0, 0] };
            turtleMock.singer.noteDrums = { [blk]: [] };
            turtleMock.singer.noteBeatValues = { [blk]: [1, 1] };
            turtleMock.singer.instrumentNames = ["piano"];
            turtleMock.singer.oscList = { [blk]: [] };
            turtleMock.singer.bpm = [90];
            turtleMock.singer.keySignature = "C major";

            activityMock.logo.synth.inTemperament = "equal31";
            Singer.clearPitchToFrequencyCache();

            const savedGetNote = global.getNote;
            const savedParse = global.parseNoteString;
            const savedPitchToFreq = global.pitchToFrequency;
            const savedFreqToPitch = global.frequencyToPitch;

            // Preserve input pitches in getNote so courtesy detection fires
            global.getNote = jest.fn((pitch, oct) => [pitch, oct]);

            const parseArgs = [];
            global.parseNoteString = jest.fn(n => {
                parseArgs.push(n);
                return [n.slice(0, -1), parseInt(n.slice(-1), 10)];
            });
            global.pitchToFrequency = jest.fn(() => 277.18);
            global.frequencyToPitch = jest.fn((freq, t) => {
                expect(t).toBe("equal");
                return ["C#", 4, 0];
            });

            try {
                Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            } finally {
                global.getNote = savedGetNote;
                global.parseNoteString = savedParse;
                global.pitchToFrequency = savedPitchToFreq;
                global.frequencyToPitch = savedFreqToPitch;
                activityMock.logo.synth.inTemperament = "equal";
                Singer.clearPitchToFrequencyCache();
            }

            // Courtesy natural is present in chordNotes for notation:
            expect(activityMock.logo.updateNotation).toHaveBeenCalled();
            const notationCall = activityMock.logo.updateNotation.mock.calls[0];
            expect(notationCall[0]).toContain("C4♮");

            // But MIDI conversion receives the stripped note:
            expect(parseArgs).toContain("C4");
            expect(parseArgs.some(arg => String(arg).includes("♮"))).toBe(false);
            expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
                ["C#4", "C#4"],
                [],
                4,
                expect.anything(),
                90,
                "piano",
                [4, 4],
                { note: 100, drums: {} },
                "C major"
            );
        });

        test("preserves standard 12-EDO note names without conversion when inTemperament is equal", () => {
            const blk = "standardNoteBlk";
            turtleMock.singer.inNoteBlock = [blk];
            turtleMock.singer.notePitches = { [blk]: ["C"] };
            turtleMock.singer.noteOctaves = { [blk]: [4] };
            turtleMock.singer.noteCents = { [blk]: [0] };
            turtleMock.singer.noteHertz = { [blk]: [0] };
            turtleMock.singer.noteDrums = { [blk]: [] };
            turtleMock.singer.noteBeatValues = { [blk]: [1] };
            turtleMock.singer.instrumentNames = ["piano"];
            turtleMock.singer.oscList = { [blk]: [] };
            turtleMock.singer.bpm = [90];

            activityMock.logo.synth.inTemperament = "equal";

            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

            expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
                ["C4"],
                [],
                4,
                0,
                90,
                "piano",
                [4, 4],
                { note: 100, drums: {} },
                "C major"
            );
        });
    });

    test.each([
        { bpm: [], masterBPM: 180, recorded: 180 },
        { bpm: [120], masterBPM: 180, recorded: 120 }
    ])(
        "records the note at the tempo it plays at (bpm $bpm, master $masterBPM) and the meter",
        ({ bpm, masterBPM, recorded }) => {
            const savedMasterBPM = Singer.masterBPM;
            Singer.masterBPM = masterBPM;
            const blk = "tempoNoteBlk";
            Object.assign(turtleMock.singer, {
                inNoteBlock: [blk],
                notePitches: { [blk]: ["C"] },
                noteOctaves: { [blk]: [4] },
                noteCents: { [blk]: [0] },
                noteHertz: { [blk]: [0] },
                noteDrums: { [blk]: [] },
                noteBeatValues: { [blk]: [1] },
                instrumentNames: ["piano"],
                oscList: { [blk]: [] },
                bpm,
                beatsPerMeasure: 6,
                noteValuePerBeat: 8
            });

            try {
                Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            } finally {
                Singer.masterBPM = savedMasterBPM;
            }

            expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
                ["C4"],
                [],
                4,
                0,
                recorded,
                "piano",
                [6, 8],
                expect.any(Object),
                "C major"
            );
        }
    );

    test.each([
        ["the default synth when no instrument is set", {}, "DEFAULTVOICE"],
        ["the voice when no instrument is set", { voices: ["flute"] }, "flute"],
        ["the oscillator of the note", { instrumentNames: ["piano"], osc: ["sine"] }, "sine"]
    ])(
        "records the volume of %s",
        (_label, { instrumentNames = [], voices = [], osc = [] }, synth) => {
            const blk = "playbackSynthBlk";
            turtleMock.singer.inNoteBlock = [blk];
            turtleMock.singer.notePitches = { [blk]: ["C"] };
            turtleMock.singer.noteOctaves = { [blk]: [4] };
            turtleMock.singer.noteCents = { [blk]: [0] };
            turtleMock.singer.noteHertz = { [blk]: [0] };
            turtleMock.singer.noteDrums = { [blk]: [] };
            turtleMock.singer.noteBeatValues = { [blk]: [1] };
            turtleMock.singer.instrumentNames = instrumentNames;
            turtleMock.singer.voices = voices;
            turtleMock.singer.oscList = { [blk]: osc };
            turtleMock.singer.bpm = [90];
            // Only the synth that plays the note has this volume.
            turtleMock.singer.synthVolume = { piano: [70], [synth]: [50, 30] };

            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

            expect(activityMock.logo.notationMIDI.mock.calls[0][7]).toEqual({
                note: 30,
                drums: {}
            });
        }
    );

    test("passes every drum in one Note to the MIDI recorder", () => {
        const blk = "drumNoteBlk";
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: ["kick drum", "snare drum"] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.instrumentNames = ["piano"];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.bpm = [90];
        // The snare drum has no volume of its own, so it plays at the default.
        turtleMock.singer.synthVolume = { "piano": [70], "kick drum": [50, 90] };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        expect(activityMock.logo.notationMIDI).toHaveBeenCalledWith(
            ["C4"],
            ["kick drum", "snare drum"],
            4,
            0,
            90,
            "piano",
            [4, 4],
            { note: 70, drums: { "kick drum": 90, "snare drum": DEFAULTVOLUME } },
            "C major"
        );
    });

    describe("inside Set Drum", () => {
        const blk = "setDrumNoteBlk";
        const recordNote = ({ pitches, drums = [], osc = [] }) => {
            Object.assign(turtleMock.singer, {
                inNoteBlock: [blk],
                notePitches: { [blk]: pitches },
                noteOctaves: { [blk]: pitches.map(() => 4) },
                noteCents: { [blk]: pitches.map(() => 0) },
                noteHertz: { [blk]: pitches.map(() => 0) },
                noteDrums: { [blk]: drums },
                noteBeatValues: { [blk]: [1] },
                instrumentNames: ["piano"],
                oscList: { [blk]: osc },
                drumStyle: ["snare drum"],
                bpm: [90]
            });
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            return activityMock.logo.notationMIDI.mock.calls[0].slice(0, 2);
        };

        // The note sits in the clamp of a setdrum block, with a settimbre block
        // between them when setTimbre is true.
        const nest = setTimbre => {
            const blockList = activityMock.blocks.blockList;
            blockList[blk] = { name: "newnote", connections: ["parentBlk"] };
            blockList.parentBlk = {
                name: setTimbre ? "settimbre" : "setdrum",
                connections: [setTimbre ? "setDrumBlk" : null]
            };
            blockList.setDrumBlk = { name: "setdrum", connections: [null] };
        };

        test("records the drum it plays instead of the pitch", () => {
            nest(false);
            expect(recordNote({ pitches: ["C"] })).toEqual([["R"], ["snare drum"]]);
        });

        test("records only the drum when the note has a drum of its own", () => {
            nest(false);
            expect(recordNote({ pitches: ["C"], drums: ["snare drum"] })).toEqual([
                ["R"],
                ["snare drum"]
            ]);
        });

        test("keeps the pitch that a Set Instrument inside it plays", () => {
            nest(true);
            expect(recordNote({ pitches: ["C"] })).toEqual([["C4"], []]);
        });

        test("keeps the pitch that an oscillator plays", () => {
            nest(false);
            expect(recordNote({ pitches: ["C"], osc: ["sine"] })).toEqual([["C4"], []]);
        });

        test.each([
            ["has no connections", { [blk]: { name: "newnote" } }],
            ["has a parent that is gone", { [blk]: { name: "newnote", connections: ["goneBlk"] } }],
            [
                "has a parent with no connections",
                {
                    [blk]: { name: "newnote", connections: ["vspaceBlk"] },
                    vspaceBlk: { name: "vspace" }
                }
            ]
        ])("records the drum when the note %s", (_case, blocks) => {
            Object.assign(activityMock.blocks.blockList, blocks);
            expect(recordNote({ pitches: ["C"] })).toEqual([["R"], ["snare drum"]]);
        });

        test("records a rest as a rest, with no drum", () => {
            nest(false);
            expect(recordNote({ pitches: ["rest"] })).toEqual([["R"], []]);
        });

        // Set Drum plays the pitch as its drum and the rest plays nothing, so
        // the chord sounds as one drum hit.
        test("records a chord of a rest and a pitch as the drum alone", () => {
            nest(false);
            expect(recordNote({ pitches: ["rest", "C"] })).toEqual([["R"], ["snare drum"]]);
            expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["R"], 4, 0, -1, [
                "snare drum"
            ]);
        });

        test("writes the drum it plays, not the pitch, to the notation", () => {
            nest(false);
            recordNote({ pitches: ["C"] });
            expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["R"], 4, 0, -1, [
                "snare drum"
            ]);
        });

        test("writes the pitch that a Set Instrument inside it plays to the notation", () => {
            nest(true);
            recordNote({ pitches: ["C"] });
            expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["C4"], 4, 0, -1, []);
        });
    });

    describe("a pitch that Map Pitch to Drum maps to a drum", () => {
        const blk = "mappedNoteBlk";
        const recordNote = ({ pitches, drums = [], osc = [], drumStyle = [] }) => {
            Object.assign(turtleMock.singer, {
                inNoteBlock: [blk],
                notePitches: { [blk]: pitches },
                noteOctaves: { [blk]: pitches.map(() => 4) },
                noteCents: { [blk]: pitches.map(() => 0) },
                noteHertz: { [blk]: pitches.map(() => 0) },
                noteDrums: { [blk]: drums },
                noteBeatValues: { [blk]: [1] },
                instrumentNames: ["piano"],
                oscList: { [blk]: osc },
                drumStyle,
                pitchDrumTable: { C4: "snare drum" },
                bpm: [90]
            });
            const savedGetNote = global.getNote;
            global.getNote = jest.fn((note, octave) => [note, octave]);
            try {
                Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            } finally {
                global.getNote = savedGetNote;
            }
            return activityMock.logo.notationMIDI.mock.calls[0].slice(0, 2);
        };

        test("records the drum it plays instead of the pitch", () => {
            turtleMock.singer.suppressOutput = false;
            expect(recordNote({ pitches: ["C"] })).toEqual([["R"], ["snare drum"]]);
            expect(activityMock.logo.synth.trigger.mock.calls[0][3]).toBe("snare drum");
            expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(["R"], 4, 0, -1, [
                "snare drum"
            ]);
        });

        test("keeps the pitches of the chord that are not mapped", () => {
            expect(recordNote({ pitches: ["C", "E"] })).toEqual([["E4"], ["snare drum"]]);
        });

        test("records the note's own drums with the drum it plays", () => {
            expect(recordNote({ pitches: ["C"], drums: ["hi hat"] })).toEqual([
                ["R"],
                ["snare drum", "hi hat"]
            ]);
        });

        test("records the drum it plays for the first note of a tie", () => {
            turtleMock.singer.tie = true;
            expect(recordNote({ pitches: ["C"] })).toEqual([["R"], ["snare drum"]]);
            expect(turtleMock.singer.tieCarryOver).toBe(4);
        });

        test("keeps the pitch that an oscillator plays", () => {
            expect(recordNote({ pitches: ["C"], osc: ["sine"] })).toEqual([["C4"], []]);
        });

        test("records the drum of a Set Drum around it instead", () => {
            activityMock.blocks.blockList[blk] = { name: "newnote", connections: [null] };
            expect(recordNote({ pitches: ["C"], drumStyle: ["kick drum"] })).toEqual([
                ["R"],
                ["kick drum"]
            ]);
        });
    });
});

describe("processNote playback path avoids discarded ratio computation", () => {
    let turtleMock;
    let activityMock;
    let savedGlobals;

    beforeEach(() => {
        savedGlobals = {
            rationalToFraction: global.rationalToFraction,
            getOctaveRatio: global.getOctaveRatio
        };
        global.rationalToFraction = jest.fn(() => [3, 2]);
        global.getOctaveRatio = jest.fn(() => 2);

        const blk = "mockBlk";
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.blink = jest.fn();
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.suppressOutput = true;
        turtleMock.singer.justCounting = [];
        turtleMock.singer.oscList = { [blk]: [] };

        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        Object.assign(activityMock.logo, {
            runningLilypond: false,
            runningMxml: false,
            runningAbc: false,
            runningMIDI: false,
            specialArgs: [],
            dispatchTurtleSignals: jest.fn()
        });
        Object.assign(activityMock.logo.synth, {
            inTemperament: "equal",
            changeInTemperament: false,
            startingPitch: "A0",
            getFrequency: jest.fn(() => [261.63]),
            getCustomFrequency: jest.fn(() => [261.63])
        });
        activityMock.stage = { update: jest.fn() };
    });

    afterEach(() => {
        global.rationalToFraction = savedGlobals.rationalToFraction;
        global.getOctaveRatio = savedGlobals.getOctaveRatio;
    });

    test("does not build per-note frequency ratios during playback", () => {
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        // Sanity: the pitched-note path actually ran.
        expect(global.getNote).toHaveBeenCalled();
        // The ratio/fraction results were never consumed anywhere, so the
        // hot per-note path must not pay for computing them.
        expect(global.rationalToFraction).not.toHaveBeenCalled();
    });

    test.each([
        ["sol𝄪", "G𝄪4"],
        ["mi𝄫", "E𝄫4"]
    ])("preserves %s through MusicXML staging", (pitch, expected) => {
        const originalGetNote = global.getNote;
        global.getNote = musicUtils.getNote;

        turtleMock.singer.notePitches.mockBlk = [];
        turtleMock.singer.noteOctaves.mockBlk = [];
        turtleMock.singer.noteCents.mockBlk = [];
        turtleMock.singer.noteHertz.mockBlk = [];
        turtleMock.singer.noteBeatValues.mockBlk = [];
        activityMock.logo.runningMxml = true;
        activityMock.logo.notationMIDI = jest.fn();
        activityMock.logo.updateNotation = jest.fn();

        try {
            Singer.processPitch(activityMock, pitch, 4, 0, 0, "pitchBlk");
            Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        } finally {
            global.getNote = originalGetNote;
        }

        expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(
            [expected],
            expect.any(Number),
            0,
            -1,
            [],
            undefined,
            false,
            undefined,
            "mockBlk"
        );
    });

    const stageNotation = (pitch, keySignature, movable = false, octave = 4, settings = {}) => {
        const originalGetNote = global.getNote;
        global.getNote = musicUtils.getNote;
        Object.assign(turtleMock.singer, settings);

        turtleMock.singer.notePitches.mockBlk = [];
        turtleMock.singer.noteOctaves.mockBlk = [];
        turtleMock.singer.noteCents.mockBlk = [];
        turtleMock.singer.noteHertz.mockBlk = [];
        turtleMock.singer.noteBeatValues.mockBlk = [];
        turtleMock.singer.keySignature = keySignature;
        turtleMock.singer.movable = movable;
        activityMock.logo.notationMIDI = jest.fn();
        activityMock.logo.updateNotation = jest.fn();

        try {
            Singer.processPitch(activityMock, pitch, octave, 0, 0, "pitchBlk");
            Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        } finally {
            global.getNote = originalGetNote;
        }

        return activityMock.logo.updateNotation.mock.calls[0][0];
    };

    test.each([
        ["runningLilypond", "E♯", "F♯ major", "E♯4"],
        ["runningAbc", "E♯", "F♯ major", "E♯4"],
        ["runningMxml", "E♯", "F♯ major", "E♯4"],
        ["runningLilypond", "B♯", "C♯ major", "B♯4"],
        ["runningLilypond", "C♭", "G♭ major", "C♭4"],
        ["runningAbc", "F𝄪", "C major", "F𝄪4"],
        ["runningLilypond", "F#", "G major", "F♯4"],
        ["runningLilypond", "Bb", "F major", "B♭4"],
        ["runningMxml", "fa#", "G major", "F♯4"],
        ["runningAbc", "mi♯", "F♯ major", "E♯4"],
        ["runningLilypond", "do♭", "G♭ major", "C♭4"],
        ["runningMxml", "B♭♭", "F major", "B𝄫4"],
        ["runningLilypond", "F##", "C major", "F𝄪4"],
        ["runningAbc", "solx", "C major", "G𝄪4"]
    ])("%s keeps %s as written in %s", (exporter, pitch, keySignature, expected) => {
        activityMock.logo[exporter] = true;
        expect(stageNotation(pitch, keySignature)).toEqual([expected]);
    });

    test.each(["runningLilypond", "runningAbc", "runningMxml"])(
        "%s writes the pitch movable Do plays",
        exporter => {
            activityMock.logo[exporter] = true;
            expect(stageNotation("sol", "D major", true)).toEqual(["A4"]);
        }
    );

    test("stages a name with an unknown suffix as a rest and reports it", () => {
        activityMock.logo.runningLilypond = true;
        activityMock.errorMsg = jest.fn();
        expect(stageNotation("Cconstructor", "C major")).toEqual(["R"]);
        expect(activityMock.errorMsg).toHaveBeenCalledWith("Not a valid pitch name", null);
    });
    test.each([
        ["runningLilypond", { register: 1 }, "F5"],
        ["runningAbc", { register: 1 }, "F5"],
        ["runningMxml", { register: -1 }, "F3"],
        ["runningLilypond", { transpositionRatios: [2] }, "F5"],
        ["runningMxml", { transpositionRatios: [0.5] }, "F3"]
    ])("%s with %j writes E♯ as the %s it plays", (exporter, settings, expected) => {
        const saved = {
            frequencyToPitch: global.frequencyToPitch,
            pitchToFrequency: global.pitchToFrequency
        };
        global.frequencyToPitch = realFrequencyToPitch;
        global.pitchToFrequency = musicUtils.pitchToFrequency;
        Singer.clearPitchToFrequencyCache();
        activityMock.logo[exporter] = true;
        try {
            expect(stageNotation("E♯", "F♯ major", false, 4, settings)).toEqual([expected]);
        } finally {
            Object.assign(global, saved);
            Singer.clearPitchToFrequencyCache();
        }
    });

    test.each([
        ["just intonation", "E♯4"],
        ["custom", "F4"]
    ])("in %s E♯ is written as %s", (temperament, expected) => {
        const saved = {
            frequencyToPitch: global.frequencyToPitch,
            pitchToFrequency: global.pitchToFrequency
        };
        global.frequencyToPitch = realFrequencyToPitch;
        global.pitchToFrequency = musicUtils.pitchToFrequency;
        global.isCustomTemperament.mockImplementation(musicUtils.isCustomTemperament);
        Singer.clearPitchToFrequencyCache();
        activityMock.logo.runningLilypond = true;
        activityMock.logo.synth.inTemperament = temperament;
        try {
            expect(stageNotation("E♯", "F♯ major")).toEqual([expected]);
        } finally {
            Object.assign(global, saved);
            global.isCustomTemperament.mockReset();
            Singer.clearPitchToFrequencyCache();
        }
    });

    test("keeps C♭1 as written, since it plays as B0", () => {
        activityMock.logo.runningLilypond = true;
        expect(stageNotation("C♭", "G♭ major", false, 1)).toEqual(["C♭1"]);
    });

    test.each([
        [0, "E♯4"],
        [1, "F♯4"]
    ])(
        "a stand-alone pitch transposed by %i semitones is written as %s",
        (transposition, expected) => {
            const originalGetNote = global.getNote;
            global.getNote = musicUtils.getNote;
            const processNote = jest.spyOn(Singer, "processNote").mockImplementation(() => {});

            const singer = turtleMock.singer;
            singer.inNoteBlock = [];
            singer.keySignature = "F♯ major";
            singer.movable = false;
            singer.transposition = transposition;
            activityMock.logo.runningLilypond = true;
            activityMock.logo.clearNoteParams = jest.fn((tur, blk) => {
                tur.singer.notePitches[blk] = [];
                tur.singer.noteOctaves[blk] = [];
                tur.singer.noteCents[blk] = [];
                tur.singer.noteHertz[blk] = [];
                tur.singer.noteBeatValues[blk] = [];
            });

            try {
                Singer.processPitch(activityMock, "E♯", 4, 0, 0, "pitchBlk");
            } finally {
                global.getNote = originalGetNote;
                processNote.mockRestore();
            }

            expect(singer.notePitches.pitchBlk[0] + singer.noteOctaves.pitchBlk[0]).toBe(expected);
        }
    );
});

describe("map pitch to drum with accidentals", () => {
    const blk = "noteBlk";
    let turtleMock;
    let activityMock;
    let savedGlobals;

    beforeEach(() => {
        savedGlobals = {
            getNote: global.getNote,
            normalizeNoteAccidentals: global.normalizeNoteAccidentals
        };
        global.getNote = musicUtils.getNote;
        global.normalizeNoteAccidentals = musicUtils.normalizeNoteAccidentals;

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.blink = jest.fn();
        turtleMock.doWait = jest.fn();
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.justCounting = [];

        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        Object.assign(activityMock.logo, {
            runningLilypond: false,
            runningMxml: false,
            runningAbc: false,
            runningMIDI: false,
            specialArgs: [],
            dispatchTurtleSignals: jest.fn()
        });
        Object.assign(activityMock.logo.synth, {
            inTemperament: "equal",
            changeInTemperament: false,
            startingPitch: "A0",
            start: jest.fn(),
            getFrequency: jest.fn(() => [261.63]),
            getCustomFrequency: jest.fn(() => [261.63])
        });
        activityMock.stage = { update: jest.fn() };
    });

    afterEach(() => {
        global.getNote = savedGlobals.getNote;
        global.normalizeNoteAccidentals = savedGlobals.normalizeNoteAccidentals;
    });

    test.each([
        ["sol", "G4"],
        ["F♯", "F#4"],
        ["B♭", "Bb4"]
    ])("plays the mapped drum for %s", (pitch, played) => {
        // map pitch to drum (snare drum) { pitch <pitch> 4 }
        turtleMock.singer.drumStyle = ["snare drum"];
        turtleMock.singer.inNoteBlock = [];
        Singer.processPitch(activityMock, pitch, 4, 0, 0, "mapPitchBlk");
        turtleMock.singer.drumStyle = [];

        // note 1/4 { pitch <pitch> 4 }
        Object.assign(turtleMock.singer, {
            inNoteBlock: [blk],
            notePitches: { [blk]: [] },
            noteOctaves: { [blk]: [] },
            noteCents: { [blk]: [] },
            noteHertz: { [blk]: [] },
            noteDrums: { [blk]: [] },
            noteBeatValues: { [blk]: [] },
            oscList: { [blk]: [] },
            instrumentNames: ["piano"]
        });
        Singer.processPitch(activityMock, pitch, 4, 0, 0, "notePitchBlk");
        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        const triggered = activityMock.logo.synth.trigger.mock.calls.map(c => [c[1], c[3]]);
        expect(triggered).toEqual([[played, "snare drum"]]);
    });

    test.each([
        ["F♯", "F#4"],
        ["B♭", "Bb4"]
    ])("maps %s to the drum when the pitch is inside a note", (pitch, played) => {
        // set drum (snare drum) { note 1/4 { pitch <pitch> 4 } }: the pitch is mapped
        // while the note block is open, then the note plays it.
        Object.assign(turtleMock.singer, {
            drumStyle: ["snare drum"],
            inNoteBlock: [blk],
            notePitches: { [blk]: [] },
            noteOctaves: { [blk]: [] },
            noteCents: { [blk]: [] },
            noteHertz: { [blk]: [] },
            noteDrums: { [blk]: [] },
            noteBeatValues: { [blk]: [] },
            oscList: { [blk]: [] },
            instrumentNames: ["piano"]
        });
        Singer.processPitch(activityMock, pitch, 4, 0, 0, "notePitchBlk");
        turtleMock.singer.drumStyle = [];
        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        const triggered = activityMock.logo.synth.trigger.mock.calls.map(c => [c[1], c[3]]);
        expect(triggered).toEqual([[played, "snare drum"]]);
    });
});

describe("record notation while playing", () => {
    let turtleMock;
    let activityMock;

    beforeEach(() => {
        const blk = "mockBlk";
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.blink = jest.fn();
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.suppressOutput = true;
        turtleMock.singer.justCounting = [];
        turtleMock.singer.oscList = { [blk]: [] };

        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        Object.assign(activityMock.logo, {
            runningLilypond: false,
            runningMxml: false,
            runningAbc: false,
            runningMIDI: false,
            specialArgs: [],
            dispatchTurtleSignals: jest.fn(),
            notationMIDI: jest.fn(),
            updateNotation: jest.fn()
        });
        Object.assign(activityMock.logo.synth, {
            inTemperament: "equal",
            changeInTemperament: false,
            startingPitch: "A0",
            getFrequency: jest.fn(() => [261.63]),
            getCustomFrequency: jest.fn(() => [261.63])
        });
        activityMock.stage = { update: jest.fn() };
    });

    test("starts every run with recording off", () => {
        turtleMock.singer.recordingNotation = true;
        turtleMock.singer.reset();
        expect(turtleMock.singer.recordingNotation).toBe(false);
    });

    test("does not stage notes while playing without recording", () => {
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(activityMock.logo.updateNotation).not.toHaveBeenCalled();
    });

    test("stages notes while playing once recording is on", () => {
        turtleMock.singer.recordingNotation = true;
        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());
        expect(activityMock.logo.updateNotation).toHaveBeenCalledWith(
            ["C4"],
            expect.any(Number),
            0,
            -1,
            []
        );
        // MIDI data is only collected for a MIDI export.
        expect(activityMock.logo.notationMIDI).not.toHaveBeenCalled();
    });
});

describe("scalarDistance edge cases", () => {
    let turtleMock;
    let activityMock;
    let logoMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
    });

    test("should return 0 when notes are equal", () => {
        const result = Singer.scalarDistance(logoMock, turtleMock, 60, 60);
        expect(result).toBe(0);
    });

    test("should return negative distance when lastNote < firstNote", () => {
        const result = Singer.scalarDistance(logoMock, turtleMock, 65, 60);
        expect(result).toBeLessThanOrEqual(0);
    });
});

describe("scalarDistance beyond 100 steps and boundary conditions", () => {
    let turtleMock;
    let activityMock;
    let logoMock;
    const saved = {};

    beforeEach(() => {
        for (const name of [
            "getStepSizeUp",
            "getStepSizeDown",
            "numberToPitch",
            "pitchToNumber",
            "getCurrentEDO",
            "getNote",
            "normalizeEDO"
        ]) {
            saved[name] = global[name];
            global[name] = musicUtils[name];
        }

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.pitchNumberOffset = 0;
        activityMock = createActivityMock(turtleMock);
        logoMock = createLogoMock(activityMock);
        activityMock.logo = logoMock;
        logoMock.synth.inTemperament = "equal";
        turtleMock.singer.keySignature = "C chromatic";
    });

    afterEach(() => {
        Object.assign(global, saved);
        jest.restoreAllMocks();
    });

    test.each([
        [100, 100, -100],
        [101, 101, -101],
        [102, 102, -102],
        [103, 103, -103],
        [108, 108, -108]
    ])(
        "calculates correct distance for %i scale steps in both directions",
        (steps, expectedAsc, expectedDesc) => {
            const pC1 = musicUtils.pitchToNumber("C", 1, "C chromatic", "equal");
            const targetPitch = pC1 + steps;

            const asc = Singer.scalarDistance(logoMock, turtleMock, pC1, targetPitch);
            const desc = Singer.scalarDistance(logoMock, turtleMock, targetPitch, pC1);

            expect(asc).toBe(expectedAsc);
            expect(desc).toBe(expectedDesc);
        }
    );

    test("calculates correct distance across 9 octaves in 19-EDO", () => {
        logoMock.synth.inTemperament = "equal19";
        activityMock.logo.synth.inTemperament = "equal19";

        // In 19-EDO C chromatic, each octave has 12 scale degrees spanning 19 EDO units.
        // Across 9 octaves (C1 to C10), the total pitch distance is 171 EDO units,
        // traversed in 9 * 12 = 108 scale steps.
        const pC1 = musicUtils.pitchToNumber("C", 1, "C chromatic", "equal19");
        const pC10 = musicUtils.pitchToNumber("C", 10, "C chromatic", "equal19");

        const dist = Singer.scalarDistance(logoMock, turtleMock, pC1, pC10);
        expect(dist).toBe(108);
    });

    describe("invalid step size handling", () => {
        test("stops immediately and returns 0 when getStepSizeUp returns 0", () => {
            global.getStepSizeUp = jest.fn().mockReturnValue(0);
            const dist = Singer.scalarDistance(logoMock, turtleMock, 60, 72);
            expect(dist).toBe(0);
            expect(global.getStepSizeUp).toHaveBeenCalledTimes(1);
        });

        test("stops immediately and returns 0 when getStepSizeUp returns a negative value", () => {
            global.getStepSizeUp = jest.fn().mockReturnValue(-2);
            const dist = Singer.scalarDistance(logoMock, turtleMock, 60, 72);
            expect(dist).toBe(0);
            expect(global.getStepSizeUp).toHaveBeenCalledTimes(1);
        });

        test("stops immediately and returns 0 when getStepSizeUp returns NaN", () => {
            global.getStepSizeUp = jest.fn().mockReturnValue(NaN);
            const dist = Singer.scalarDistance(logoMock, turtleMock, 60, 72);
            expect(dist).toBe(0);
            expect(global.getStepSizeUp).toHaveBeenCalledTimes(1);
        });

        test("stops immediately and returns 0 when getStepSizeUp returns Infinity", () => {
            global.getStepSizeUp = jest.fn().mockReturnValue(Infinity);
            const dist = Singer.scalarDistance(logoMock, turtleMock, 60, 72);
            expect(dist).toBe(0);
            expect(global.getStepSizeUp).toHaveBeenCalledTimes(1);
        });

        test("preserves completed step count when an invalid step follows a valid step (ascending)", () => {
            global.getStepSizeUp = jest.fn().mockReturnValueOnce(2).mockReturnValueOnce(0);

            const dist = Singer.scalarDistance(logoMock, turtleMock, 60, 72);
            expect(dist).toBe(1);
            expect(global.getStepSizeUp).toHaveBeenCalledTimes(2);
        });

        test("preserves completed step count when an invalid step follows a valid step (descending)", () => {
            global.getStepSizeUp = jest.fn().mockReturnValueOnce(2).mockReturnValueOnce(-1);

            const dist = Singer.scalarDistance(logoMock, turtleMock, 72, 60);
            expect(dist).toBe(-1);
            expect(global.getStepSizeUp).toHaveBeenCalledTimes(2);
        });
    });

    test("inversion across 108 steps calculates correct transposition", () => {
        turtleMock.singer.invertList = [["C", 1, "scalar", 0]];

        // Invert C10 around axis C1 in C chromatic:
        // C10 is pitch 111, C1 is pitch 3 (108 semitones apart).
        // The reflected note is below the range, so it is held at C0 (pitch -9).
        // Delta = (-9 - 111) / 2 = -60 semitones.
        const delta = Singer.calculateInvert(logoMock, turtleMock, "C", 10, 0);
        expect(delta).toBe(-60);
    });

    test("returns 0 for non-finite inputs", () => {
        expect(Singer.scalarDistance(logoMock, turtleMock, NaN, 60)).toBe(0);
        expect(Singer.scalarDistance(logoMock, turtleMock, 60, Infinity)).toBe(0);
    });

    test("caps runaway inputs at maxSteps without hanging", () => {
        const pC1 = musicUtils.pitchToNumber("C", 1, "C chromatic", "equal");
        const runaway = Singer.scalarDistance(logoMock, turtleMock, pC1, 1e308);
        expect(runaway).toBe(1000);
    });
});

describe("addScalarTransposition on non-EDO temperaments", () => {
    let turtleMock;
    let activityMock;
    let logoMock;
    let savedGlobals;

    beforeEach(() => {
        savedGlobals = {};
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        logoMock = createLogoMock(activityMock);
        logoMock.synth.inTemperament = "just intonation";
    });

    afterEach(() => {
        Object.keys(savedGlobals).forEach(name => {
            global[name] = savedGlobals[name];
        });
    });

    test("walks one scale degree per step via getStepSizeUp/Down", () => {
        const getStepSizeUp = jest.fn().mockReturnValue(2);
        const getStepSizeDown = jest.fn().mockReturnValue(-2);
        const getNote = jest.fn().mockImplementation(note => [note, 4]);
        ["getStepSizeUp", "getStepSizeDown", "getNote", "isNonEDO"].forEach(name => {
            savedGlobals[name] = global[name];
        });
        global.getStepSizeUp = getStepSizeUp;
        global.getStepSizeDown = getStepSizeDown;
        global.getNote = getNote;
        global.isNonEDO = jest.fn().mockReturnValue(true);

        Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, 3);

        expect(getStepSizeUp).toHaveBeenCalledTimes(3);
        // One application per step; slice(1) skips the initial offset-0
        // normalization getNote call.
        const loopCalls = getNote.mock.calls.slice(1);
        expect(loopCalls).toHaveLength(3);
        // The mode is counted in the temperament's own pitches, so every application
        // moves by those steps of its table (isAlreadyEdoSteps, getNote's 9th argument).
        expect(loopCalls.every(c => c[2] === 2 && c[8] === true)).toBe(true);
        expect(loopCalls.every(c => c[9] === false)).toBe(true);
    });
});

describe("addScalarTransposition with real getNote", () => {
    // The shared getNote mock always returns ["C", 4], so the mocked
    // tests cannot verify the musical result. These tests use the real
    // pitch resolver instead.
    let turtleMock;
    let activityMock;
    let logoMock;
    let savedGlobals;

    beforeEach(() => {
        savedGlobals = {
            getNote: global.getNote,
            getStepSizeUp: global.getStepSizeUp,
            getStepSizeDown: global.getStepSizeDown
        };
        global.getNote = musicUtils.getNote;
        global.getStepSizeUp = musicUtils.getStepSizeUp;
        global.getStepSizeDown = musicUtils.getStepSizeDown;

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.movable = false;
        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        logoMock = createLogoMock(activityMock);
        logoMock.synth.inTemperament = false;
    });

    afterEach(() => {
        global.getNote = savedGlobals.getNote;
        global.getStepSizeUp = savedGlobals.getStepSizeUp;
        global.getStepSizeDown = savedGlobals.getStepSizeDown;
    });

    test("1000 steps up from C4 in C major lands on B10", () => {
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, 1000)).toEqual([
            "B",
            10,
            0
        ]);
    });

    test("1001 steps is capped to the same 1000-step result", () => {
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, 1001)).toEqual([
            "B",
            10,
            0
        ]);
    });

    test("the cap is not musically neutral: an uncapped 1001-step walk lands on C10", () => {
        // Walk the same EDO loop without the cap, using the real resolver.
        let noteObj = musicUtils.getNote("C", 4, 0, "C major", false, null, jest.fn(), false);
        for (let i = 0; i < 1001; i++) {
            const stepEdo = musicUtils.getStepSizeUp("C major", noteObj[0], undefined, false, 12);
            noteObj = musicUtils.getNote(
                noteObj[0],
                noteObj[1],
                stepEdo,
                "C major",
                false,
                null,
                jest.fn(),
                false,
                true,
                false
            );
        }
        expect(noteObj).toEqual(["C", 10, 0]);
    });

    test("Infinity is handled like a huge finite value, NaN leaves the note unchanged", () => {
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, Infinity)).toEqual(
            Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, 1e308)
        );
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, Infinity)).toEqual([
            "B",
            10,
            0
        ]);
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, -Infinity)).toEqual(
            Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, -1e308)
        );
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, -Infinity)).toEqual([
            "D",
            0,
            // The resolver returns cents as -0 on the downward walk.
            -0
        ]);
        expect(Singer.addScalarTransposition(logoMock, turtleMock, "C", 4, NaN)).toEqual(["C", 4]);
    });
});

describe("processPitch music keyboard with movable Do", () => {
    const saved = {};

    beforeEach(() => {
        for (const name of ["getNote", "getSolfege", "noteIsSolfege"]) {
            saved[name] = global[name];
            global[name] = musicUtils[name];
        }
    });

    afterEach(() => {
        Object.assign(global, saved);
    });

    test.each([
        // [key, typed solfege, expected fixed-do name, expected octave]
        ["E in", "fa", "la", 4],
        ["G major", "do", "sol", 3],
        ["A aeolian", "la", "la", 4]
    ])("in %s, %s is stored as the fixed-do pitch the keyboard shows", (key, solf, name, oct) => {
        const turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.keySignature = key;
        turtleMock.singer.movable = true;
        const activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth = { inTemperament: "equal" };
        activityMock.logo.inMusicKeyboard = true;
        activityMock.logo.musicKeyboard = {
            instruments: [],
            noteNames: [],
            octaves: [],
            addRowBlock: jest.fn()
        };

        Singer.processPitch(activityMock, solf, 4, 0, 0, "blk");

        expect(activityMock.logo.musicKeyboard.noteNames).toEqual([name]);
        expect(activityMock.logo.musicKeyboard.octaves).toEqual([oct]);
    });

    test("routes the row to the turtle's own keyboard", () => {
        const turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        const activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth = { inTemperament: "equal" };
        activityMock.logo.inMusicKeyboard = true;
        const lastActive = {
            instruments: [],
            noteNames: [],
            octaves: [],
            addRowBlock: jest.fn()
        };
        const own = { instruments: [], noteNames: [], octaves: [], addRowBlock: jest.fn() };
        activityMock.logo.musicKeyboard = lastActive;
        activityMock.logo.musicKeyboardByTurtle = { 0: own };

        Singer.processPitch(activityMock, "C", 4, 0, 0, "blk");

        expect(own.noteNames).toEqual(["C"]);
        expect(lastActive.noteNames).toEqual([]);
    });

    test("inMusicKeyboard records transposed note in lastNotePlayed and saves lastNoteTransposition", () => {
        const turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.transposition = 2;
        turtleMock.singer.scalarTransposition = 0;
        const activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth = { inTemperament: "equal" };
        activityMock.logo.inMusicKeyboard = true;
        activityMock.logo.musicKeyboard = {
            instruments: [],
            noteNames: [],
            octaves: [],
            addRowBlock: jest.fn()
        };

        Singer.processPitch(activityMock, "C", 4, 0, 0, "blk");

        // C4 + 2 semitones is D4; lastNotePlayed must record "D4", not untransposed "C4"
        expect(turtleMock.singer.lastNotePlayed).toEqual(["D4", 4]);
        expect(turtleMock.singer.lastNoteTransposition).toBe(2);
        expect(turtleMock.singer.lastNoteScalarTransposition).toBe(0);
    });
});

describe("processPitch in the pitch-drum matrix", () => {
    const saved = {};

    beforeEach(() => {
        for (const name of ["getNote", "getSolfege", "noteIsSolfege"]) {
            saved[name] = global[name];
            global[name] = musicUtils[name];
        }
    });

    afterEach(() => {
        Object.assign(global, saved);
    });

    const setup = drumStyle => {
        const turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.drumStyle = drumStyle;
        const activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth = { inTemperament: "equal" };
        activityMock.logo.inPitchDrumMatrix = true;
        activityMock.logo.pitchBlocks = [];
        activityMock.logo.pitchDrumMatrix = {
            rowLabels: [],
            rowArgs: [],
            drums: [],
            addRowBlock: jest.fn(),
            addColBlock: jest.fn()
        };
        return activityMock;
    };

    test("a pitch becomes a row tied to its block", () => {
        const activityMock = setup([]);

        Singer.processPitch(activityMock, "sol", 4, 0, 0, "blk");

        const pdm = activityMock.logo.pitchDrumMatrix;
        expect(pdm.rowLabels).toEqual(["sol"]);
        expect(pdm.addRowBlock).toHaveBeenCalledWith("blk");
        expect(pdm.addColBlock).not.toHaveBeenCalled();
    });

    test("a rest written as R doesn't add a row block", () => {
        const activityMock = setup([]);

        Singer.processPitch(activityMock, "R", 4, 0, 0, "blk");

        expect(activityMock.logo.pitchDrumMatrix.addRowBlock).not.toHaveBeenCalled();
    });

    // A pitch inside Set Drum is a drum column, so it must not add a row block
    // (the rows would shift) and must add a column block (the columns would).
    test("a pitch inside Set Drum becomes a column tied to its block", () => {
        const activityMock = setup(["snare drum"]);

        Singer.processPitch(activityMock, "sol", 4, 0, 0, "blk");

        const pdm = activityMock.logo.pitchDrumMatrix;
        expect(pdm.drums).toEqual(["snare drum"]);
        expect(pdm.rowLabels).toEqual([]);
        expect(pdm.addColBlock).toHaveBeenCalledWith("blk");
        expect(pdm.addRowBlock).not.toHaveBeenCalled();
    });

    test("records lastNotePlayed, lastNoteTransposition, and lastNoteScalarTransposition in pitch-drum matrix", () => {
        const activityMock = setup([]);
        activityMock.logo.activity = activityMock;
        const tur = activityMock.turtles.ithTurtle(0);
        tur.singer.transposition = 3;
        tur.singer.scalarTransposition = 1;

        Singer.processPitch(activityMock, "C", 4, 0, 0, "blk");

        expect(tur.singer.lastNotePlayed).toEqual(["E4", 4]);
        expect(tur.singer.lastNoteTransposition).toBe(3);
        expect(tur.singer.lastNoteScalarTransposition).toBe(1);
    });
});

describe("processPitch internal addPitch behavior", () => {
    let turtleMock;
    let activityMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);

        const blk = "blk";
        turtleMock.singer.notePitches = { [blk]: [] };
        turtleMock.singer.noteOctaves = { [blk]: [] };
        turtleMock.singer.noteCents = { [blk]: [] };
        turtleMock.singer.noteHertz = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [] };
        turtleMock.singer.inNoteBlock = [];
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.clearNoteParams = jest.fn((tur, blkId) => {
            tur.singer.notePitches[blkId] = [];
            tur.singer.noteOctaves[blkId] = [];
            tur.singer.noteCents[blkId] = [];
            tur.singer.noteHertz[blkId] = [];
            tur.singer.noteBeatValues[blkId] = [];
        });

        // Prevent deep runtime execution
        // Mocking processNote to isolate pitch-processing behavior.
        // Full execution requires playback/scheduling subsystems,
        // which are outside the scope of this regression test.
        jest.spyOn(Singer, "processNote").mockImplementation(() => {});
    });
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("should push pitch data through internal addPitch", () => {
        const blk = "blk";
        Singer.processPitch(activityMock, "C", 4, 0, turtleMock, blk);
        expect(turtleMock.singer.notePitches[blk].length).toBe(1);
        expect(turtleMock.singer.noteOctaves[blk].length).toBe(1);
        expect(turtleMock.singer.noteCents[blk][0]).toBe(0);
        expect(turtleMock.singer.noteHertz[blk][0]).toBe(0);
        expect(turtleMock.singer.pushedNote).toBe(true);
    });

    test("should map pitch to drum when drumStyle is active", () => {
        const blk = "blk";
        turtleMock.singer.drumStyle = ["snare"];
        Singer.processPitch(activityMock, "C", 4, 0, turtleMock, blk);
        expect(Object.keys(turtleMock.singer.pitchDrumTable).length).toBe(1);
    });

    test("should compute hertz when cents is non-zero", () => {
        const blk = "blk";
        Singer.processPitch(activityMock, "C", 4, 50, turtleMock, blk);
        expect(turtleMock.singer.noteHertz[blk][0]).toBe(440);
    });

    test("should compute hertz when cents is negative", () => {
        const blk = "blk";
        Singer.processPitch(activityMock, "C", 4, -25, turtleMock, blk);
        expect(turtleMock.singer.noteHertz[blk][0]).toBe(440);
    });

    test("should store correct pitch-to-drum mapping", () => {
        const blk = "blk";
        turtleMock.singer.drumStyle = ["snare"];
        Singer.processPitch(activityMock, "C", 4, 0, turtleMock, blk);
        const mapping = turtleMock.singer.pitchDrumTable;
        expect(mapping["C4"]).toBe("snare");
    });

    it("should maintain consistent state relationships when updating pitch (invariant)", () => {
        const blk = "blk";
        Singer.processPitch(activityMock, "C", 4, 0, turtleMock, blk);

        const after = turtleMock.singer;

        // invariant: pitch should be added
        expect(after.notePitches[blk].length).toBeGreaterThan(0);

        // invariant: beat values align with number of pitches
        expect(after.noteBeatValues[blk].length).toBe(after.notePitches[blk].length);

        // invariant: octave + cents structure still valid
        expect(after.noteOctaves[blk].length).toBe(after.notePitches[blk].length);
        expect(after.noteCents[blk].length).toBe(after.notePitches[blk].length);
    });

    it("should not mutate previously computed pitch data across calls (regression)", () => {
        const blk = "blk";
        Singer.processPitch(activityMock, "C", 4, 0, turtleMock, blk);
        const firstState = [...turtleMock.singer.notePitches[blk]];
        Singer.processPitch(activityMock, "D", 4, 0, turtleMock, blk);

        // regression guard: previous data should not be overwritten unexpectedly
        expect(firstState.length).toBe(1);
        expect(turtleMock.singer.notePitches[blk].length).toBe(2);
    });
});

describe("processPitch shifts the notes of an interval only once", () => {
    const saved = {};
    let FreshSinger;
    let turtleMock;
    let activityMock;

    beforeAll(() => {
        // A fresh copy, so its pitch-to-frequency cache does not hold the
        // mocked 440 Hz values from the tests above.
        jest.isolateModules(() => {
            FreshSinger = require("../turtle-singer");
        });
    });

    beforeEach(() => {
        for (const name of ["getNote", "pitchToFrequency", "frequencyToPitch"]) {
            saved[name] = global[name];
            global[name] = musicUtils[name];
        }

        turtleMock = createTurtleMock();
        turtleMock.singer = new FreshSinger(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth = { inTemperament: "equal" };
    });

    afterEach(() => {
        Object.assign(global, saved);
        jest.restoreAllMocks();
    });

    const notesOf = (singer, blk) =>
        singer.notePitches[blk].map((pitch, i) => pitch + singer.noteOctaves[blk][i]);

    // Plays C4, or the given [note, octave, cents, hertz], inside a note block.
    const playC4 = (state, pitch = ["C", 4, 0]) => {
        const singer = turtleMock.singer;
        Object.assign(singer, state);
        singer.inNoteBlock = ["note"];
        singer.notePitches = { note: [] };
        singer.noteOctaves = { note: [] };
        singer.noteCents = { note: [] };
        singer.noteHertz = { note: [] };
        singer.noteBeatValues = { note: [] };

        const [note, octave, cents, hertz] = pitch;
        FreshSinger.processPitch(activityMock, note, octave, cents, 0, "pitch", hertz);
        return notesOf(singer, "note");
    };

    const majorChord = [
        [0, 4],
        [0, 7]
    ];

    test.each([
        ["a semi-tone interval of 4", { semitoneIntervals: [[4, 0]] }, ["C4", "E4"]],
        ["a major chord", { chordIntervals: majorChord }, ["C4", "E4", "G4"]],
        [
            "semi-tone transpose 2 and a semi-tone interval of 4",
            { transposition: 2, semitoneIntervals: [[4, 0]] },
            ["D4", "F♯4"]
        ],
        [
            "semi-tone transpose 2 and a major chord",
            { transposition: 2, chordIntervals: majorChord },
            ["D4", "F♯4", "A4"]
        ],
        [
            "semi-tone transpose 2 and interval 3",
            { transposition: 2, intervals: [3] },
            ["D4", "G4"]
        ],
        [
            "semi-tone transpose 2 and a ratio interval of 3/2",
            { transposition: 2, ratioIntervals: [1.5] },
            ["D4", "A4"]
        ],
        [
            "a sharp and a semi-tone interval of 4",
            { transposition: 1, semitoneIntervals: [[4, 0]] },
            ["C♯4", "F4"]
        ],
        [
            "register 1 and a semi-tone interval of 4",
            { register: 1, semitoneIntervals: [[4, 0]] },
            ["C5", "E5"]
        ],
        [
            "register 1 and a major chord",
            { register: 1, chordIntervals: majorChord },
            ["C5", "E5", "G5"]
        ],
        [
            "transpose by ratio 2 and a semi-tone interval of 4",
            { transpositionRatios: [2], semitoneIntervals: [[4, 0]] },
            ["C5", "E5"]
        ]
    ])("with %s", (_, state, expected) => {
        expect(playC4(state)).toEqual(expected);
    });

    test("keeps the cents of a fractional transposition on the interval note", () => {
        expect(playC4({ transposition: 2.5, semitoneIntervals: [[4, 0]] })).toEqual(["D4", "F♯4"]);

        const cents = turtleMock.singer.noteCents.note;
        expect(cents[0]).toBeCloseTo(50);
        expect(cents[1]).toBeCloseTo(50);
    });

    test("builds a ratio interval on the base note's cents", () => {
        playC4({ transposition: 2.5, ratioIntervals: [1.5] });

        const hertz = turtleMock.singer.noteHertz.note;
        expect(hertz[1] / hertz[0]).toBeCloseTo(1.5, 3);
    });

    describe("in a ratio temperament started away from C", () => {
        // Just intonation started on D: the synth tunes C4 to 260.74 Hz, not the table's 264.
        const tuned = { C4: 260.74, C5: 521.48, C6: 1042.96, G4: 391.11, A4: 445.5, A5: 891 };

        beforeEach(() => {
            global.temperamentHasRatios.mockImplementation(t => t === "just intonation");
            global.isCustomTemperament.mockReturnValue(false);
            activityMock.logo.synth = {
                inTemperament: "just intonation",
                startingPitch: "D4",
                changeInTemperament: false,
                getFrequency: jest.fn(note => tuned[note])
            };
            FreshSinger.clearPitchToFrequencyCache();
        });

        afterEach(() => {
            global.temperamentHasRatios.mockReset();
            global.temperamentHasRatios.mockReturnValue(false);
            global.isCustomTemperament.mockReset();
            FreshSinger.clearPitchToFrequencyCache();
        });

        test("a ratio transposition multiplies the tuned note", () => {
            playC4({ transpositionRatios: [2] });

            expect(turtleMock.singer.noteHertz.note[0]).toBeCloseTo(2 * tuned.C4, 6);
        });

        test("a ratio interval multiplies the tuned note", () => {
            playC4({ ratioIntervals: [1.5] });

            expect(turtleMock.singer.noteHertz.note[1]).toBeCloseTo(1.5 * tuned.C4, 6);
        });

        test("a ratio interval multiplies the transposed note", () => {
            playC4({ transpositionRatios: [2], ratioIntervals: [1.5] });

            expect(turtleMock.singer.noteHertz.note[1]).toBeCloseTo(3 * tuned.C4, 6);
        });

        test("keeps the frequency of a ratio that lands on a 12-EDO note", () => {
            playC4({ transpositionRatios: [440 / tuned.C4] });

            expect(notesOf(turtleMock.singer, "note")).toEqual(["A4"]);
            expect(turtleMock.singer.noteCents.note[0]).toBe(0);
            expect(turtleMock.singer.noteHertz.note[0]).toBeCloseTo(440, 6);
        });

        test.each([
            ["a semi-tone interval", { semitoneIntervals: [[12, 0]] }],
            ["a chord", { chordIntervals: [[0, 12]] }]
        ])("builds %s on the frequency a ratio set", (_, state) => {
            // 2 × C4 is C5 about 6 cents flat of 12-EDO, played at 521.48 Hz
            playC4({ transpositionRatios: [2], ...state });

            const hertz = turtleMock.singer.noteHertz.note;
            expect(hertz[0]).toBeCloseTo(2 * tuned.C4, 6);
            expect(hertz[1]).toBeCloseTo(4 * tuned.C4, 6);
        });

        test("builds an interval on a ratio that lands on a 12-EDO note", () => {
            // The ratio plays A4 at 440 Hz, so an octave up is 880 Hz, not the synth's A5
            playC4({ transpositionRatios: [440 / tuned.C4], semitoneIntervals: [[12, 0]] });

            expect(notesOf(turtleMock.singer, "note")).toEqual(["A4", "A5"]);
            expect(turtleMock.singer.noteHertz.note[1]).toBeCloseTo(880, 6);
        });

        // Plays a Hertz block asking for 450 Hz, which reaches processPitch as A4 + 38.9 cents.
        const play450Hz = state => {
            playC4(state, [...musicUtils.frequencyToPitch(450).slice(0, 3), 450]);
            return turtleMock.singer.noteHertz.note;
        };

        test("a Hertz block plays the frequency it asks for", () => {
            expect(play450Hz({})[0]).toBeCloseTo(450, 6);
        });

        test.each([
            ["an octave transposition", { transposition: 12 }, [900]],
            ["an octave interval", { semitoneIntervals: [[12, 0]] }, [450, 900]]
        ])("moves a Hertz block's frequency by %s", (_, state, expected) => {
            const hertz = play450Hz(state);
            expected.forEach((frequency, i) => expect(hertz[i]).toBeCloseTo(frequency, 6));
        });
    });

    test("uses one arpeggio step for the whole note, not one per interval note", () => {
        const state = {
            arpeggio: [[0, 0], ...majorChord],
            semitoneIntervals: [[4, 0]]
        };

        expect(playC4(state)).toEqual(["C4", "E4"]);
        expect(turtleMock.singer.arpeggioIndex).toBe(1);
    });

    test("shifts a stand-alone pitch block's interval note only once", () => {
        const singer = turtleMock.singer;
        singer.register = 1;
        singer.semitoneIntervals = [[4, 0]];
        activityMock.logo.clearNoteParams = jest.fn((tur, blk) => {
            tur.singer.notePitches[blk] = [];
            tur.singer.noteOctaves[blk] = [];
            tur.singer.noteCents[blk] = [];
            tur.singer.noteHertz[blk] = [];
            tur.singer.noteBeatValues[blk] = [];
        });
        jest.spyOn(FreshSinger, "processNote").mockImplementation(() => {});

        FreshSinger.processPitch(activityMock, "C", 4, 0, 0, "pitch");

        expect(notesOf(singer, "pitch")).toEqual(["C5", "E5"]);
    });
});

describe("processNote unhighlight timers", () => {
    let act;
    let tur;
    const blk = "mockBlk";

    beforeEach(() => {
        jest.useFakeTimers();
        tur = createTurtleMock();
        tur.singer = new Singer(tur);
        tur.blink = jest.fn();
        tur.singer.inNoteBlock = [blk];
        tur.singer.notePitches = { [blk]: ["C"] };
        tur.singer.noteOctaves = { [blk]: [4] };
        tur.singer.noteCents = { [blk]: [0] };
        tur.singer.noteHertz = { [blk]: [0] };
        tur.singer.noteDrums = { [blk]: [] };
        tur.singer.noteBeatValues = { [blk]: [1] };
        tur.singer.keySignature = "C major";
        tur.singer.suppressOutput = true;
        tur.singer.justCounting = [];
        tur.singer.oscList = { [blk]: [] };

        act = createActivityMock(tur);
        act.errorMsg = jest.fn();
        Object.assign(act.logo, {
            runningLilypond: false,
            runningMxml: false,
            runningAbc: false,
            runningMIDI: false,
            specialArgs: [],
            dispatchTurtleSignals: jest.fn()
        });
        Object.assign(act.logo.synth, {
            inTemperament: "equal",
            changeInTemperament: false,
            startingPitch: "A0",
            getFrequency: jest.fn(() => [261.63]),
            getCustomFrequency: jest.fn(() => [261.63])
        });
        act.stage = { update: jest.fn() };
        tur.activity = act;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("schedules unhighlight with setTimeout and unhighlights on fire", () => {
        Singer.processNote(act, 4, false, blk, 0, jest.fn());

        expect(act.logo._timerManager.setTimeout).toHaveBeenCalled();
        expect(tur.singer._unhighlightTimers[blk]).toBeDefined();

        // Advance timers past highlight duration
        jest.advanceTimersByTime(200);

        expect(act.blocks.unhighlight).toHaveBeenCalledWith(blk);
        expect(tur.singer._unhighlightTimers[blk]).toBeUndefined();
        expect(act.stageDirty).toBe(true);
    });

    test("cancels previously pending unhighlight timer for the same block", () => {
        Singer.processNote(act, 4, false, blk, 0, jest.fn());
        const firstTimer = tur.singer._unhighlightTimers[blk];

        Singer.processNote(act, 4, false, blk, 0, jest.fn());
        expect(act.logo._timerManager.clearTimeout).toHaveBeenCalledWith(firstTimer);
    });

    test("suppresses unhighlight but cleans up timer entry when stopTurtle is true", () => {
        Singer.processNote(act, 4, false, blk, 0, jest.fn());
        expect(tur.singer._unhighlightTimers[blk]).toBeDefined();

        act.logo.stopTurtle = true;
        jest.advanceTimersByTime(200);

        expect(act.blocks.unhighlight).not.toHaveBeenCalled();
        expect(tur.singer._unhighlightTimers[blk]).toBeUndefined();
    });

    test("clears unhighlight timers when doStopTurtles is called", () => {
        Singer.processNote(act, 4, false, blk, 0, jest.fn());
        expect(tur.singer._unhighlightTimers[blk]).toBeDefined();

        act.logo.doStopTurtles();
        expect(tur.singer._unhighlightTimers).toEqual({});
    });
});

describe("Singer.processNote tuplet and legoWidget handling", () => {
    let turtleMock;
    let activityMock;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.singer.beatFactor = 1;
        activityMock = createActivityMock(turtleMock);
    });

    it("should not duplicate or mutate tupletRhythms when rhythm block calls processNote in inLegoWidget mode", () => {
        activityMock.logo.inLegoWidget = true;
        activityMock.logo.inMatrix = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.tupletParams = { 0: [[1, 0.5]] };
        activityMock.logo.tupletRhythms = { 0: [["notes", 0, 4]] };
        activityMock.blocks.blockList["blkRhythm"] = { name: "rhythm" };
        turtleMock.singer.inNoteBlock = ["blkRhythm"];

        Singer.processNote(activityMock, 4, false, "blkRhythm", 0, jest.fn());

        expect(activityMock.logo.tupletRhythms[0]).toEqual([["notes", 0, 4]]);
    });

    it("should accumulate tupletRhythms for non-rhythm note producers (e.g. STupletBlock) in inLegoWidget mode", () => {
        activityMock.logo.inLegoWidget = true;
        activityMock.logo.inMatrix = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.tupletParams = { 0: [[1, 0.5]] };
        activityMock.logo.tupletRhythms = { 0: [["notes", 0]] };
        activityMock.logo.addingNotesToTuplet = { 0: true };
        activityMock.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
        turtleMock.singer.inNoteBlock = ["blkSTuplet"];

        Singer.processNote(activityMock, 4, false, "blkSTuplet", 0, jest.fn());

        expect(activityMock.logo.tupletRhythms[0]).toEqual([["notes", 0, 4]]);
    });

    it("should not apply beatFactor twice for STupletBlock with non-default beatFactor in inLegoWidget mode", () => {
        activityMock.logo.inLegoWidget = true;
        activityMock.logo.inMatrix = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.tupletParams = { 0: [[1, 0.5]] };
        activityMock.logo.tupletRhythms = { 0: [["notes", 0]] };
        activityMock.logo.addingNotesToTuplet = { 0: true };
        activityMock.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
        turtleMock.singer.inNoteBlock = ["blkSTuplet"];
        turtleMock.singer.beatFactor = 2.5;

        // NoteBeatValue was already scaled by beatFactor (4) by STupletBlock.flow before calling Singer.processNote
        Singer.processNote(activityMock, 4, false, "blkSTuplet", 0, jest.fn());

        // Value should remain 4, NOT 4 * 2.5 = 10
        expect(activityMock.logo.tupletRhythms[0]).toEqual([["notes", 0, 4]]);
    });

    it("should scale noteBeatValue by beatFactor for non-stuplet note blocks with non-default beatFactor in inLegoWidget mode", () => {
        activityMock.logo.inLegoWidget = true;
        activityMock.logo.inMatrix = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.tupletParams = { 0: [[1, 0.5]] };
        activityMock.logo.tupletRhythms = { 0: [["notes", 0]] };
        activityMock.logo.addingNotesToTuplet = { 0: true };
        activityMock.blocks.blockList["blkNote"] = { name: "note" };
        turtleMock.singer.inNoteBlock = ["blkNote"];
        turtleMock.singer.beatFactor = 2;

        Singer.processNote(activityMock, 3, false, "blkNote", 0, jest.fn());

        // Standard note blocks do not pre-scale, so 3 is scaled by beatFactor 2 -> 6
        expect(activityMock.logo.tupletRhythms[0]).toEqual([["notes", 0, 6]]);
    });

    it("should create new tuplet entry when addingNotesToTuplet is false in inLegoWidget mode", () => {
        activityMock.logo.inLegoWidget = true;
        activityMock.logo.inMatrix = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.tupletParams = { 0: [[1, 0.5]] };
        activityMock.logo.tupletRhythms = { 0: [] };
        activityMock.logo.addingNotesToTuplet = { 0: false };
        activityMock.blocks.blockList["blkNote"] = { name: "note" };
        turtleMock.singer.inNoteBlock = ["blkNote"];

        Singer.processNote(activityMock, 2, false, "blkNote", 0, jest.fn());

        expect(activityMock.logo.tupletRhythms[0]).toEqual([["notes", 0, 2]]);
        expect(activityMock.logo.addingNotesToTuplet[0]).toBe(true);

        // Also test legacy boolean format
        activityMock.logo.tuplet = true;
        activityMock.logo.addingNotesToTuplet = false;
        activityMock.logo.tupletParams = [[1, 0.5]];
        activityMock.logo.tupletRhythms = [];

        Singer.processNote(activityMock, 3, false, "blkNote", 0, jest.fn());
        expect(activityMock.logo.tupletRhythms).toEqual([["notes", 0, 3]]);
        expect(activityMock.logo.addingNotesToTuplet).toBe(true);
    });

    it("should push individual rhythm when isTuplet is false in inLegoWidget mode", () => {
        activityMock.logo.inLegoWidget = true;
        activityMock.logo.inMatrix = false;
        activityMock.logo.tuplet = { 0: false };
        activityMock.logo.tupletRhythms = { 0: [] };
        activityMock.blocks.blockList["blkNote"] = { name: "note" };
        turtleMock.singer.inNoteBlock = ["blkNote"];

        Singer.processNote(activityMock, 2, false, "blkNote", 0, jest.fn());

        expect(activityMock.logo.tupletRhythms[0]).toEqual([["", 1, 2]]);

        // Also test legacy array format
        activityMock.logo.tuplet = false;
        activityMock.logo.tupletRhythms = [];
        Singer.processNote(activityMock, 3, false, "blkNote", 0, jest.fn());
        expect(activityMock.logo.tupletRhythms).toEqual([["", 1, 3]]);
    });

    it("should handle tuplet in phraseMaker when tuplet is active per turtle", () => {
        activityMock.logo.inMatrix = true;
        activityMock.logo.inLegoWidget = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.pitchBlocks = ["pb1"];
        activityMock.logo.drumBlocks = ["db1"];
        activityMock.logo.phraseMaker = {
            addColBlock: jest.fn(),
            addNode: jest.fn(),
            blockNo: 5
        };
        turtleMock.singer.inNoteBlock = ["mockBlk"];

        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        expect(activityMock.logo.phraseMaker.addColBlock).toHaveBeenCalledWith("mockBlk", 1);
        expect(activityMock.logo.phraseMaker.addNode).toHaveBeenCalledWith("pb1", "mockBlk", 0, 5);
        expect(activityMock.logo.phraseMaker.addNode).toHaveBeenCalledWith("db1", "mockBlk", 0, 5);
    });

    it("should not invoke phraseMaker when tuplet is inactive for current turtle", () => {
        activityMock.logo.inMatrix = false;
        activityMock.logo.inLegoWidget = false;
        activityMock.logo.tuplet = { 0: false, 1: true };
        activityMock.logo.pitchBlocks = ["pb1"];
        activityMock.logo.drumBlocks = ["db1"];
        activityMock.logo.phraseMaker = {
            addColBlock: jest.fn(),
            addNode: jest.fn(),
            blockNo: 5
        };
        turtleMock.singer.inNoteBlock = ["mockBlk"];
        turtleMock.doWait = jest.fn();

        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        expect(activityMock.logo.phraseMaker.addColBlock).not.toHaveBeenCalled();
        expect(activityMock.logo.phraseMaker.addNode).not.toHaveBeenCalled();
    });

    it("should handle tuplet in phraseMaker when tuplet is legacy boolean", () => {
        activityMock.logo.inMatrix = true;
        activityMock.logo.inLegoWidget = false;
        activityMock.logo.tuplet = true;
        activityMock.logo.pitchBlocks = [];
        activityMock.logo.drumBlocks = [];
        activityMock.logo.phraseMaker = {
            addColBlock: jest.fn(),
            addNode: jest.fn(),
            blockNo: 5
        };
        turtleMock.singer.inNoteBlock = ["mockBlk"];

        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        expect(activityMock.logo.phraseMaker.addColBlock).toHaveBeenCalledWith("mockBlk", 1);
    });

    it("should not invoke phraseMaker when tuplet is active outside matrix mode", () => {
        activityMock.logo.inMatrix = false;
        activityMock.logo.inLegoWidget = false;
        activityMock.logo.tuplet = { 0: true };
        activityMock.logo.pitchBlocks = ["pb1"];
        activityMock.logo.drumBlocks = ["db1"];
        activityMock.logo.phraseMaker = {
            addColBlock: jest.fn(),
            addNode: jest.fn(),
            blockNo: 5
        };
        turtleMock.singer.inNoteBlock = ["mockBlk"];

        expect(() =>
            Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn())
        ).not.toThrow();
        expect(activityMock.logo.phraseMaker.addColBlock).not.toHaveBeenCalled();
        expect(activityMock.logo.phraseMaker.addNode).not.toHaveBeenCalled();

        activityMock.logo.phraseMaker = null;
        expect(() =>
            Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn())
        ).not.toThrow();
    });

    it("should store note cells under the phrase maker block when it is block 0", () => {
        const PhraseMakerGrid = require("../widgets/PhraseMakerGrid");
        activityMock.logo.inMatrix = true;
        activityMock.logo.inLegoWidget = false;
        activityMock.logo.pitchBlocks = ["pb1"];
        activityMock.logo.drumBlocks = ["db1"];
        const phraseMaker = {
            _blockMap: {},
            blockNo: 0,
            addColBlock: jest.fn(),
            addNode: (rowBlock, rhythmBlock, n, blk) =>
                PhraseMakerGrid.addNode(phraseMaker, rowBlock, rhythmBlock, n, blk)
        };
        activityMock.logo.phraseMaker = phraseMaker;
        turtleMock.singer.inNoteBlock = ["mockBlk"];

        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        expect(phraseMaker._blockMap[0]).toEqual([
            ["pb1", ["mockBlk", 0], 0],
            ["db1", ["mockBlk", 0], 0]
        ]);
        expect(phraseMaker._blockMap[-1]).toBeUndefined();
    });

    it("should restore volume for each synth using its own voice name when crescendo ends", () => {
        turtleMock.singer.inCrescendo = [true];
        turtleMock.singer.crescendoDelta = [];
        turtleMock.singer.synthVolume = {
            piano: [80],
            flute: [30]
        };
        const setSynthVolumeSpy = jest.spyOn(Singer, "setSynthVolume");

        Singer.processNote(activityMock, 4, false, "mockBlk", 0, jest.fn());

        expect(turtleMock.singer.inCrescendo).toHaveLength(0);
        expect(setSynthVolumeSpy).toHaveBeenCalledWith(activityMock.logo, 0, "piano", 80);
        expect(setSynthVolumeSpy).toHaveBeenCalledWith(activityMock.logo, 0, "flute", 30);
        setSynthVolumeSpy.mockRestore();
    });
});

describe("processNote — custom timbre effects normalization (#9043)", () => {
    let turtleMock;
    let activityMock;
    let singer;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.doWait = jest.fn();
        turtleMock.blink = jest.fn();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.inSetTimbre = true;
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.specialArgs = [];
        activityMock.logo.synth.trigger = jest.fn();
        activityMock.logo.synth.start = jest.fn();
        activityMock.logo.dispatchTurtleSignals = jest.fn();
        activityMock.stage = {
            update: jest.fn()
        };
        singer = turtleMock.singer;

        global.instrumentsEffects = {
            0: {
                customVoice: {
                    vibratoActive: true,
                    vibratoIntensity: 0.05,
                    vibratoRate: 16,
                    distortionActive: true,
                    distortionAmount: 0.4,
                    tremoloActive: true,
                    tremoloFrequency: 10,
                    tremoloDepth: 0.5,
                    chorusActive: true,
                    chorusRate: 1.5,
                    delayTime: 3.5,
                    chorusDepth: 0.7
                }
            }
        };
        global.instrumentsFilters = {
            0: {}
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("should pass normalized effect parameters from instrumentsEffects to synth.trigger", () => {
        const blk = "mockBlk";
        singer.inNoteBlock = [blk];
        singer.instrumentNames = ["customVoice"];
        singer.notePitches[blk] = ["C"];
        singer.noteOctaves[blk] = [4];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.oscList[blk] = false;
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 4;
        singer.noteDrums[blk] = [];
        singer.embeddedGraphics[blk] = [];

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
        const callArgs = activityMock.logo.synth.trigger.mock.calls[0];
        const paramsEffects = callArgs[4];
        expect(paramsEffects).toBeDefined();
        expect(paramsEffects.vibratoIntensity).toBe(0.05);
        expect(paramsEffects.vibratoFrequency).toBeGreaterThan(0);
        expect(paramsEffects.distortionAmount).toBe(0.4);
        expect(paramsEffects.tremoloDepth).toBe(0.5);
        expect(paramsEffects.tremoloFrequency).toBe(10);
        expect(paramsEffects.chorusDepth).toBe(0.7);
        expect(paramsEffects.chorusRate).toBe(1.5);
        expect(paramsEffects.delayTime).toBe(3.5);
    });

    it("should pass the turtle panner to synth.trigger", () => {
        const blk = "mockBlk";
        const panner = { name: "Panner" };
        singer.panner = panner;
        singer.inNoteBlock = [blk];
        singer.instrumentNames = ["customVoice"];
        singer.notePitches[blk] = ["C"];
        singer.noteOctaves[blk] = [4];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.oscList[blk] = false;
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 4;
        singer.noteDrums[blk] = [];
        singer.embeddedGraphics[blk] = [];

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

        const callArgs = activityMock.logo.synth.trigger.mock.calls[0];
        expect(callArgs[callArgs.length - 1]).toBe(panner);
    });
});

describe("Issue #9379 — Arpeggio Transposition and Widget Pitch Capture", () => {
    let turtleMock;
    let activityMock;
    let origGetNote;
    let origGetInterval;
    let origNoteIsSolfege;
    let origGetSolfege;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = {
            turtles: {
                ithTurtle: jest.fn().mockReturnValue(turtleMock)
            },
            errorMsg: jest.fn(),
            logo: {
                inPitchDrumMatrix: false,
                inMatrix: false,
                inLegoWidget: false,
                synth: {
                    inTemperament: 0
                },
                pitchBlocks: [],
                pitchDrumMatrix: {
                    addRowBlock: jest.fn(),
                    addColBlock: jest.fn(),
                    rowLabels: [],
                    rowArgs: [],
                    drums: []
                },
                phraseMaker: {
                    addRowBlock: jest.fn(),
                    rowLabels: [],
                    rowArgs: []
                },
                legoWidget: {
                    addRowBlock: jest.fn(),
                    rowLabels: [],
                    rowArgs: []
                }
            }
        };

        origGetNote = global.getNote;
        origGetInterval = global.getInterval;
        origNoteIsSolfege = global.noteIsSolfege;
        origGetSolfege = global.getSolfege;

        global.getNote = jest.fn((...args) => musicUtils.getNote(...args));
        global.getInterval = musicUtils.getInterval;
        global.noteIsSolfege = musicUtils.noteIsSolfege;
        global.getSolfege = musicUtils.getSolfege;
    });

    afterEach(() => {
        global.getNote = origGetNote;
        global.getInterval = origGetInterval;
        global.noteIsSolfege = origNoteIsSolfege;
        global.getSolfege = origGetSolfege;
    });

    describe("Singer.resolveArpeggio unit behavior", () => {
        test("returns 0 transposition and original note when arpeggio is empty", () => {
            turtleMock.singer.arpeggio = [];
            turtleMock.singer.arpeggioIndex = 0;

            const res = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res).toEqual({ arpeggioSteps: 0, arpeggioSemitones: 0, anote: "C" });
            expect(turtleMock.singer.arpeggioIndex).toBe(0);
        });

        test("decodes scalar intervals and advances index with wraparound", () => {
            turtleMock.singer.arpeggio = [
                [0, 0],
                [2, 0],
                [4, 0]
            ];
            turtleMock.singer.arpeggioIndex = 0;

            // Visit 1: [0, 0] -> 0 semitones
            const res1 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res1).toEqual({ arpeggioSteps: 0, arpeggioSemitones: 0, anote: "C" });
            expect(turtleMock.singer.arpeggioIndex).toBe(1);

            // Visit 2: [2, 0] -> 4 semitones (E)
            const res2 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res2).toEqual({ arpeggioSteps: 4, arpeggioSemitones: 0, anote: "C" });
            expect(turtleMock.singer.arpeggioIndex).toBe(2);

            // Visit 3: [4, 0] -> 7 semitones (G), wraps index to 0
            const res3 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res3).toEqual({ arpeggioSteps: 7, arpeggioSemitones: 0, anote: "C" });
            expect(turtleMock.singer.arpeggioIndex).toBe(0);

            // Visit 4: wraps back to [0, 0] -> 0 semitones
            const res4 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res4).toEqual({ arpeggioSteps: 0, arpeggioSemitones: 0, anote: "C" });
            expect(turtleMock.singer.arpeggioIndex).toBe(1);
        });

        test("applies semitone adjustments exactly once", () => {
            turtleMock.singer.arpeggio = [
                [2, 1],
                [2, -1]
            ];
            turtleMock.singer.arpeggioIndex = 0;

            // Scalar step 2 (4 semitones) + 1 semitone = 5 semitones (F)
            const res1 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res1).toEqual({ arpeggioSteps: 4, arpeggioSemitones: 1, anote: "C" });

            // Scalar step 2 (4 semitones) - 1 semitone = 3 semitones (Eb)
            const res2 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res2).toEqual({ arpeggioSteps: 4, arpeggioSemitones: -1, anote: "C" });
        });

        test("decodes negative scalar steps", () => {
            turtleMock.singer.arpeggio = [[-3, 0]];
            turtleMock.singer.arpeggioIndex = 0;

            // 3 scale steps down from C in C major is G3 (-5 semitones)
            const res = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res.arpeggioSteps).toBe(-5);
        });

        test("handles key signature context correctly (e.g. C minor)", () => {
            turtleMock.singer.keySignature = "C minor";
            turtleMock.singer.arpeggio = [[2, 0]]; // scale step 2 in C minor is Eb (3 semitones)
            turtleMock.singer.arpeggioIndex = 0;

            const res = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res.arpeggioSteps).toBe(3);
        });

        test("handles array keySignature representation gracefully", () => {
            turtleMock.singer.keySignature = ["C", "major"];
            turtleMock.singer.arpeggio = [[2, 0]];
            turtleMock.singer.arpeggioIndex = 0;

            const res = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res.arpeggioSteps).toBe(4);
        });

        test("handles rest sentinel [NaN, 0] by returning anote = 'rest'", () => {
            turtleMock.singer.arpeggio = [[NaN, 0]];
            turtleMock.singer.arpeggioIndex = 0;

            const res = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res).toEqual({ arpeggioSteps: 0, arpeggioSemitones: 0, anote: "rest" });
            expect(turtleMock.singer.arpeggioIndex).toBe(0);
        });

        test("safely resets out-of-bounds or non-number arpeggioIndex", () => {
            turtleMock.singer.arpeggio = [
                [0, 0],
                [2, 0]
            ];
            turtleMock.singer.arpeggioIndex = 99;

            const res = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 12);
            expect(res).toEqual({ arpeggioSteps: 0, arpeggioSemitones: 0, anote: "C" });
            expect(turtleMock.singer.arpeggioIndex).toBe(1);
        });

        test("counts scalar steps in steps of the temperament outside 12 EDO", () => {
            turtleMock.singer.keySignature = "C major";
            turtleMock.singer.arpeggio = [
                [2, 0],
                [4, 0]
            ];
            turtleMock.singer.arpeggioIndex = 0;

            // In 19 EDO a major third is 6 steps and a fifth is 11.
            const res1 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 19);
            expect(res1).toEqual({ arpeggioSteps: 6, arpeggioSemitones: 0, anote: "C" });
            const res2 = Singer.resolveArpeggio(activityMock, turtleMock, "C", 4, null, 19);
            expect(res2).toEqual({ arpeggioSteps: 11, arpeggioSemitones: 0, anote: "C" });
        });
    });

    describe.each([
        [
            "Pitch-Drum Matrix",
            logo => {
                logo.inPitchDrumMatrix = true;
            },
            logo => logo.pitchDrumMatrix
        ],
        [
            "Phrase Maker",
            logo => {
                logo.inMatrix = true;
            },
            logo => logo.phraseMaker
        ],
        [
            "LEGO widget",
            logo => {
                logo.inLegoWidget = true;
                logo.inMatrix = false;
            },
            logo => logo.legoWidget
        ]
    ])("Widget Path: %s", (name, setupFlags, getTargetWidget) => {
        beforeEach(() => {
            setupFlags(activityMock.logo);
        });

        test("passes numeric and finite transposition to getNote", () => {
            turtleMock.singer.arpeggio = [
                [0, 0],
                [2, 0],
                [4, 0]
            ];
            turtleMock.singer.arpeggioIndex = 1; // [2, 0] -> 4 semitones

            Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");

            // Inspect the final getNote call (the resolution call with calculated transposition)
            const lastCall = global.getNote.mock.calls[global.getNote.mock.calls.length - 1];
            const transpositionArg = lastCall[2];

            expect(typeof transpositionArg).toBe("number");
            expect(Number.isFinite(transpositionArg)).toBe(true);
            expect(transpositionArg).toBe(4);
            expect(isNaN(transpositionArg)).toBe(false);
            // Ensure no array-to-string concatenation occurred
            expect(typeof transpositionArg).not.toBe("string");
        });

        test("captures successive chord tones C4, E4, G4 across visits", () => {
            turtleMock.singer.arpeggio = [
                [0, 0],
                [2, 0],
                [4, 0]
            ];
            turtleMock.singer.arpeggioIndex = 0;

            // Visit 1
            Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");
            // Visit 2
            Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");
            // Visit 3
            Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");

            const widget = getTargetWidget(activityMock.logo);
            expect(widget.rowLabels).toEqual(["C", "E", "G"]);
            expect(widget.rowArgs).toEqual([4, 4, 4]);
            expect(turtleMock.singer.arpeggioIndex).toBe(0); // Wrapped around
        });

        test("wraps around to the first chord tone on visit 4", () => {
            turtleMock.singer.arpeggio = [
                [0, 0],
                [2, 0],
                [4, 0]
            ];
            turtleMock.singer.arpeggioIndex = 0;

            for (let i = 0; i < 4; i++) {
                Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");
            }

            const widget = getTargetWidget(activityMock.logo);
            expect(widget.rowLabels).toEqual(["C", "E", "G", "C"]);
            expect(widget.rowArgs).toEqual([4, 4, 4, 4]);
        });

        test("composes base transposition and accidental cents correctly", () => {
            turtleMock.singer.transposition = 2; // D
            turtleMock.singer.arpeggio = [[2, 0]]; // E (+4 semitones)
            turtleMock.singer.arpeggioIndex = 0;

            Singer.processPitch(activityMock, "C", 4, 50, turtleMock, "mockBlk");

            const lastCall = global.getNote.mock.calls[global.getNote.mock.calls.length - 1];
            const transpositionArg = lastCall[2];

            // 2 (base transposition) + 0.5 (50 cents) + 4 (arpeggio interval) = 6.5
            expect(transpositionArg).toBeCloseTo(6.5, 5);
        });

        test("composes negative cents adjustment correctly", () => {
            turtleMock.singer.transposition = 2; // D
            turtleMock.singer.arpeggio = [[2, 0]]; // E (+4 semitones)
            turtleMock.singer.arpeggioIndex = 0;

            Singer.processPitch(activityMock, "C", 4, -50, turtleMock, "mockBlk");

            const lastCall = global.getNote.mock.calls[global.getNote.mock.calls.length - 1];
            const transpositionArg = lastCall[2];

            // 2 (base transposition) - 0.5 (-50 cents) + 4 (arpeggio interval) = 5.5
            expect(transpositionArg).toBeCloseTo(5.5, 5);
        });

        test("handles rest entry [NaN, 0] in arpeggio chord", () => {
            turtleMock.singer.arpeggio = [[NaN, 0]];
            turtleMock.singer.arpeggioIndex = 0;

            Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");

            const widget = getTargetWidget(activityMock.logo);
            expect(widget.rowLabels).toEqual(["R"]);
            expect(widget.rowArgs).toEqual([""]);
        });

        test("preserves normal capture when arpeggio is empty", () => {
            turtleMock.singer.arpeggio = [];
            turtleMock.singer.arpeggioIndex = 0;

            Singer.processPitch(activityMock, "C", 4, 0, turtleMock, "mockBlk");

            const widget = getTargetWidget(activityMock.logo);
            expect(widget.rowLabels).toEqual(["C"]);
        });
    });
});

describe("processNote — drum mode parent block traversal null and cycle safety", () => {
    let turtleMock;
    let activityMock;
    let singer;

    beforeEach(() => {
        turtleMock = createTurtleMock();
        turtleMock.doWait = jest.fn();
        turtleMock.blink = jest.fn();
        turtleMock.singer = new Singer(turtleMock);
        activityMock = createActivityMock(turtleMock);
        activityMock.logo.synth.start = jest.fn();
        activityMock.logo.synth.triggerDrum = jest.fn();
        activityMock.logo.synth.trigger = jest.fn();
        activityMock.logo.dispatchTurtleSignals = jest.fn();
        activityMock.stage = { update: jest.fn() };
        singer = turtleMock.singer;
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("does not throw when note block has null parent connection in drum mode", () => {
        const blk = "rootNoteBlk";
        singer.drumStyle = ["acoustic"];
        singer.inNoteBlock = [blk];
        singer.notePitches[blk] = ["C"];
        singer.noteOctaves[blk] = [4];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.oscList[blk] = false;
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 4;
        singer.noteDrums[blk] = [];
        singer.embeddedGraphics[blk] = [];

        activityMock.blocks.blockList = {
            [blk]: { name: "note", connections: [null] }
        };

        expect(() => {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        }).not.toThrow();
        expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
        const callArgs = activityMock.logo.synth.trigger.mock.calls[0];
        expect(callArgs[3]).toBe("acoustic");
    });

    it("terminates safely without infinite loop when parent block connections contain a cycle", () => {
        const blk = "cyclicNoteBlk";
        singer.drumStyle = ["acoustic"];
        singer.inNoteBlock = [blk];
        singer.notePitches[blk] = ["C"];
        singer.noteOctaves[blk] = [4];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.oscList[blk] = false;
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 4;
        singer.noteDrums[blk] = [];
        singer.embeddedGraphics[blk] = [];

        activityMock.blocks.blockList = {
            [blk]: { name: "note", connections: ["parentA"] },
            parentA: { name: "repeat", connections: ["parentB"] },
            parentB: { name: "action", connections: ["parentA"] }
        };

        expect(() => {
            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        }).not.toThrow();
        expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
        const callArgs = activityMock.logo.synth.trigger.mock.calls[0];
        expect(callArgs[3]).toBe("acoustic");
    });

    it("detects settimbre inside setdrum and sets hasSetTimbreInSetDrum so drum is not triggered", () => {
        const blk = "timbreInDrumNoteBlk";
        singer.drumStyle = ["acoustic"];
        singer.inNoteBlock = [blk];
        singer.notePitches[blk] = ["C"];
        singer.noteOctaves[blk] = [4];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.oscList[blk] = false;
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 4;
        singer.noteDrums[blk] = [];
        singer.embeddedGraphics[blk] = [];

        activityMock.blocks.blockList = {
            [blk]: { name: "note", connections: ["timbreBlk"] },
            timbreBlk: { name: "settimbre", connections: ["drumBlk"] },
            drumBlk: { name: "setdrum", connections: [null] }
        };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
        const callArgs = activityMock.logo.synth.trigger.mock.calls[0];
        expect(callArgs[3]).toBe(DEFAULTVOICE);
        expect(
            activityMock.logo.synth.trigger.mock.calls.some(call => call[3] === "acoustic")
        ).toBe(false);
    });

    describe("pitchStatus - active note duration and drum filtering", () => {
        it("records sounding duration using beatValue for staccato notes", () => {
            const blk = "staccatoNoteBlk";
            singer.inNoteBlock = [blk];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 1;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];
            singer.previousTurtleTime = 0;
            singer.turtleTime = 0;
            singer.bpm = [60];
            singer.staccato = [4];

            activityMock.blocks.blockList = {
                [blk]: { name: "note", connections: [null] }
            };

            jest.spyOn(Date, "now").mockReturnValue(5000);
            Singer.processNote(activityMock, 1, false, blk, 0, jest.fn());
            expect(singer.pitchStatus).toEqual([
                { notes: ["C4"], start: 0, startsAt: 5000, endsAt: 5250 }
            ]);
            expect(singer.turtleTime).toBe(1);
        });

        it("records sounding duration using beatValueOverride when glideOverride is set", () => {
            const blk = "glideNoteBlk";
            singer.inNoteBlock = [blk];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 1;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];
            singer.previousTurtleTime = 0;
            singer.turtleTime = 0;
            singer.bpm = [60];
            singer.instrumentNames = ["flute"];
            singer.glide = [1];
            singer.glideOverride = 2;

            activityMock.blocks.blockList = {
                [blk]: { name: "note", connections: [null] }
            };

            jest.spyOn(Date, "now").mockReturnValue(5000);
            Singer.processNote(activityMock, 1, false, blk, 0, jest.fn());
            expect(singer.pitchStatus).toEqual([
                { notes: ["C4"], start: 0, startsAt: 5000, endsAt: 7000 }
            ]);
            expect(singer.glideOverride).toBe(0);
        });

        it("does not record the zero-length first half of a tie", () => {
            const blk = "tiedNoteBlk";
            const previous = [{ notes: ["G4"], start: 0, startsAt: 1000, endsAt: 2000 }];
            singer.pitchStatus = previous;
            singer.tie = true;
            singer.tieCarryOver = 0;
            singer.inNoteBlock = [blk];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 1;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];

            activityMock.blocks.blockList = {
                [blk]: { name: "note", connections: [null] }
            };

            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
            expect(singer.tieCarryOver).toBe(4);
            expect(singer.pitchStatus).toBe(previous);
        });

        it("filters out notes played in drumStyle without settimbre", () => {
            const blk = "drumOnlyNoteBlk";
            singer.drumStyle = ["acoustic"];
            singer.inNoteBlock = [blk];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 1;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];

            activityMock.blocks.blockList = {
                [blk]: { name: "note", connections: [null] }
            };

            Singer.processNote(activityMock, 1, false, blk, 0, jest.fn());
            expect(singer.pitchStatus).toEqual([]);
        });

        it("filters out notes present in pitchDrumTable", () => {
            const blk = "pitchDrumBlk";
            singer.pitchDrumTable = { C4: "snare" };
            singer.inNoteBlock = [blk];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 1;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];

            activityMock.blocks.blockList = {
                [blk]: { name: "note", connections: [null] }
            };

            Singer.processNote(activityMock, 1, false, blk, 0, jest.fn());
            expect(singer.pitchStatus).toEqual([]);
        });

        it("does not update pitchStatus during note-counting passes", () => {
            const blk = "countingBlk";
            singer.justCounting = [1];
            singer.pitchStatus = null;
            singer.inNoteBlock = [blk];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 1;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];

            activityMock.blocks.blockList = {
                [blk]: { name: "note", connections: [null] }
            };

            Singer.processNote(activityMock, 1, false, blk, 0, jest.fn());
            expect(singer.pitchStatus).toBeNull();
        });

        it.each([
            [0, 0],
            [0.1, 0],
            [0.5, 0.2]
        ])("plays nested chord voices with shared clock correction %s", (correction, elapsed) => {
            singer.bpm = [60];
            activityMock.blocks.blockList = {};
            const voices = [
                ["outer", "C", 2],
                ["middle", "E", 4],
                ["inner", "G", 8]
            ];
            for (const [blk, pitch] of voices) {
                singer.notePitches[blk] = [pitch];
                singer.noteOctaves[blk] = [4];
                singer.noteCents[blk] = [0];
                singer.noteHertz[blk] = [0];
                singer.oscList[blk] = false;
                singer.noteBeat[blk] = 1;
                singer.noteBeatValues[blk] = 1;
                singer.noteDrums[blk] = [];
                singer.embeddedGraphics[blk] = [];
                activityMock.blocks.blockList[blk] = { name: "newnote", connections: [null] };
            }
            let processingTime = 0;
            jest.spyOn(Date, "now").mockImplementation(() => 5000 + processingTime * 1000);
            const originalTone = global.Tone;
            global.Tone = { now: () => 1 + processingTime };
            activityMock.logo.firstNoteAudioTime = 1;
            singer.turtleTime = correction;
            for (let i = voices.length - 1; i >= 0; i--) {
                const [blk, pitch, value] = voices[i];
                singer.inNoteBlock = voices.slice(0, i + 1).map(voice => voice[0]);
                global.getNote.mockImplementationOnce(() => [pitch, 4]);
                Singer.processNote(activityMock, value, false, blk, 0, jest.fn());
                processingTime = elapsed;
            }
            expect(singer.pitchStatus.map(note => [note.notes, note.start, note.endsAt])).toEqual([
                [["G4"], correction, 5125 + correction * 1000],
                [["E4"], correction, 5250 + correction * 1000],
                [["C4"], correction, 5500 + correction * 1000]
            ]);
            expect(singer.turtleTime).toBeCloseTo(0.5 + correction);
            expect(singer.noteGroupTiming).toBeNull();
            global.Tone = originalTone;
        });

        it("keeps a note nested in another note, which starts at the same time", () => {
            const setUpNote = (blk, pitch) => {
                singer.notePitches[blk] = [pitch];
                singer.noteOctaves[blk] = [4];
                singer.noteCents[blk] = [0];
                singer.noteHertz[blk] = [0];
                singer.oscList[blk] = false;
                singer.noteBeat[blk] = 1;
                singer.noteBeatValues[blk] = 1;
                singer.noteDrums[blk] = [];
                singer.embeddedGraphics[blk] = [];
            };
            setUpNote("outerBlk", "C");
            setUpNote("innerBlk", "E");
            singer.bpm = [60];
            activityMock.blocks.blockList = {
                outerBlk: { name: "note", connections: [null] },
                innerBlk: { name: "note", connections: ["outerBlk"] }
            };
            jest.spyOn(Date, "now").mockReturnValue(5000);

            // The nested note is played first, then the note around it.
            singer.inNoteBlock = ["outerBlk", "innerBlk"];
            global.getNote.mockImplementationOnce(() => ["E", 4]);
            Singer.processNote(activityMock, 4, false, "innerBlk", 0, jest.fn());
            singer.inNoteBlock = ["outerBlk"];
            Singer.processNote(activityMock, 2, false, "outerBlk", 0, jest.fn());

            expect(singer.pitchStatus).toEqual([
                { notes: ["E4"], start: 0, startsAt: 5000, endsAt: 5250 },
                { notes: ["C4"], start: 0, startsAt: 5000, endsAt: 5500 }
            ]);

            // The next note group replaces both.
            singer.inNoteBlock = ["outerBlk"];
            Singer.processNote(activityMock, 2, false, "outerBlk", 0, jest.fn());
            expect(singer.pitchStatus).toEqual([
                { notes: ["C4"], start: 0.5, startsAt: 5000, endsAt: 5500 }
            ]);
        });

        describe("notes played one after another inside another note", () => {
            const setUpNote = (blk, pitch) => {
                singer.notePitches[blk] = [pitch];
                singer.noteOctaves[blk] = [4];
                singer.noteCents[blk] = [0];
                singer.noteHertz[blk] = [0];
                singer.oscList[blk] = [];
                singer.noteBeat[blk] = 1;
                singer.noteBeatValues[blk] = [1];
                singer.noteDrums[blk] = [];
                singer.embeddedGraphics[blk] = [];
            };
            // Plays a note and returns how long after the outer note it starts, in ms.
            const play = (path, pitch, value, isOsc = false) => {
                const blk = path.at(-1);
                setUpNote(blk, pitch);
                singer.inNoteBlock = ["outer", ...path];
                global.getNote.mockImplementation((note, octave) => [note, octave]);
                Singer.processNote(activityMock, value, isOsc, blk, 0, jest.fn());
                return singer.pitchStatus?.at(-1)?.startsAt - 5000;
            };

            beforeEach(() => {
                singer.bpm = [60];
                activityMock.blocks.blockList = {};
                jest.spyOn(Date, "now").mockReturnValue(5000);
            });

            it("starts each one when the one before it ends", () => {
                expect(play(["first"], "C", 4)).toBe(0);
                expect(play(["second"], "E", 4)).toBe(250);
            });

            it("moves a repeated block on each time", () => {
                expect([1, 2, 3].map(() => play(["same"], "C", 4))).toEqual([0, 250, 500]);
            });

            it("keeps the length the notes before a tempo change played at", () => {
                expect(play(["first"], "C", 4)).toBe(0);
                // Half the tempo: the quarter note before still lasted 250 ms.
                singer.bpm = [30];
                expect(play(["second"], "E", 4)).toBe(250);
                expect(play(["third"], "G", 4)).toBe(750);
            });

            it("counts a Milliseconds note by its length", () => {
                expect(play(["first"], "C", 125, true)).toBe(0);
                expect(play(["second"], "E", 4)).toBe(125);
            });

            it("starts a tied pair where its first note is", () => {
                play(["before"], "G", 4);
                singer.tie = true;
                singer.tieCarryOver = 0;
                play(["first"], "C", 4);
                expect(play(["second"], "C", 4)).toBe(250);
                singer.tie = false;
                expect(play(["after"], "E", 4)).toBe(750);
            });

            it("keeps the first note of a Tie with two pitches in its place", () => {
                activityMock.errorMsg = jest.fn();
                activityMock.logo.notation = { notationRemoveTie: jest.fn() };
                singer.tie = true;
                singer.tieCarryOver = 0;
                play(["before"], "G", 4);
                play(["first"], "C", 4);
                play(["second"], "E", 4);
                // The held C is played when E arrives, in its own place after G.
                const starts = singer.pitchStatus.map(p => [p.notes[0], p.startsAt - 5000]);
                expect(starts).toEqual([
                    ["G4", 0],
                    ["C4", 250]
                ]);
                // E is now the held note, played when the Tie ends, after G and C.
                expect(singer.tieNotePitches.map(p => p[0])).toEqual(["E"]);
                expect(singer.nestedNoteTime[1]).toBe(1 / 2);
            });

            it("counts a depth with no note yet as no time", () => {
                // Spreading an array with a hole at depth 0 reads it as undefined.
                const withHole = [];
                withHole[1] = 1 / 4;
                singer.nestedNoteTime = [...withHole];
                expect(play(["second"], "E", 4)).toBe(250);
            });

            it("places notes two levels down after the notes before their parent", () => {
                expect(play(["first"], "C", 4)).toBe(0);
                expect(play(["parent", "inner1"], "D", 8)).toBe(250);
                expect(play(["parent", "inner2"], "E", 8)).toBe(375);
                expect(play(["parent"], "F", 4)).toBe(250);
                expect(play(["last"], "G", 4)).toBe(500);
            });
        });
    });
});

describe("Singer.resolveNoteEffects — isolate note effect resolution from playback", () => {
    describe("resolveNoteEffects unit rules", () => {
        it("returns disabled defaults when turtle state and instrument settings are empty", () => {
            const resolved = Singer.resolveNoteEffects({}, {});
            expect(resolved).toEqual({
                doVibrato: false,
                vibratoRate: 0,
                vibratoIntensity: 0,
                doDistortion: false,
                distortionAmount: 0,
                doTremolo: false,
                tremoloFrequency: 0,
                tremoloDepth: 0,
                doPhaser: false,
                rate: 0,
                octaves: 0,
                baseFrequency: 0,
                doChorus: false,
                chorusRate: 0,
                delayTime: 0,
                chorusDepth: 0
            });
        });

        it("applies instrument settings when no overriding block exists", () => {
            const turtleState = {
                singer: {
                    vibratoRate: [],
                    vibratoIntensity: [],
                    distortionAmount: [],
                    tremoloDepth: [],
                    tremoloFrequency: [],
                    rate: [],
                    octaves: [],
                    baseFrequency: [],
                    chorusRate: [],
                    delayTime: [],
                    chorusDepth: []
                }
            };
            const instrumentSettings = {
                vibratoActive: true,
                vibratoRate: 16,
                vibratoIntensity: 0.05,
                distortionActive: true,
                distortionAmount: 0.4,
                tremoloActive: true,
                tremoloFrequency: 10,
                tremoloDepth: 0.5,
                phaserActive: true,
                rate: 2,
                octaves: 3,
                baseFrequency: 350,
                chorusActive: true,
                chorusRate: 1.5,
                delayTime: 3.5,
                chorusDepth: 0.7
            };

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentSettings);
            expect(resolved).toEqual({
                doVibrato: true,
                vibratoRate: 16,
                vibratoIntensity: 0.05,
                doDistortion: true,
                distortionAmount: 0.4,
                doTremolo: true,
                tremoloFrequency: 10,
                tremoloDepth: 0.5,
                doPhaser: true,
                rate: 2,
                octaves: 3,
                baseFrequency: 350,
                doChorus: true,
                chorusRate: 1.5,
                delayTime: 3.5,
                chorusDepth: 0.7
            });
        });

        it("ensures inner effect blocks override outer ones", () => {
            const turtleState = {
                singer: {
                    distortionAmount: [0.2, 0.5, 0.8],
                    tremoloFrequency: [4, 8],
                    tremoloDepth: [0.3, 0.6],
                    rate: [1, 3],
                    octaves: [2, 4],
                    baseFrequency: [200, 400],
                    chorusRate: [1.0, 2.5],
                    delayTime: [2.0, 4.0],
                    chorusDepth: [0.4, 0.9],
                    vibratoRate: [8, 16],
                    vibratoIntensity: [0.1, 0.2]
                }
            };

            const resolved = Singer.resolveNoteEffects(turtleState, null);
            expect(resolved.doDistortion).toBe(true);
            expect(resolved.distortionAmount).toBe(0.8);

            expect(resolved.doTremolo).toBe(true);
            expect(resolved.tremoloFrequency).toBe(8);
            expect(resolved.tremoloDepth).toBe(0.6);

            expect(resolved.doPhaser).toBe(true);
            expect(resolved.rate).toBe(3);
            expect(resolved.octaves).toBe(4);
            expect(resolved.baseFrequency).toBe(400);

            expect(resolved.doChorus).toBe(true);
            expect(resolved.chorusRate).toBe(2.5);
            expect(resolved.delayTime).toBe(4.0);
            expect(resolved.chorusDepth).toBe(0.9);

            expect(resolved.doVibrato).toBe(true);
            expect(resolved.vibratoRate).toBe(16);
            expect(resolved.vibratoIntensity).toBe(0.2);
        });

        it("treats zero as a valid override", () => {
            const turtleState = {
                singer: {
                    distortionAmount: [0]
                }
            };
            const instrumentSettings = {
                distortionActive: true,
                distortionAmount: 0.4,
                chorusActive: true,
                chorusRate: 1.5,
                delayTime: 3.5,
                chorusDepth: 0.7
            };

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentSettings);
            expect(resolved.doDistortion).toBe(true);
            expect(resolved.distortionAmount).toBe(0);

            // Chorus remains enabled from instrument
            expect(resolved.doChorus).toBe(true);
            expect(resolved.chorusRate).toBe(1.5);
            expect(resolved.delayTime).toBe(3.5);
            expect(resolved.chorusDepth).toBe(0.7);
        });

        it("overriding one effect preserves unrelated effects", () => {
            const turtleState = {
                singer: {
                    distortionAmount: [0.1]
                }
            };
            const instrumentSettings = {
                distortionActive: true,
                distortionAmount: 0.4,
                chorusActive: true,
                chorusRate: 1.5,
                delayTime: 3.5,
                chorusDepth: 0.7,
                tremoloActive: true,
                tremoloFrequency: 6,
                tremoloDepth: 0.3
            };

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentSettings);
            // Overridden effect
            expect(resolved.doDistortion).toBe(true);
            expect(resolved.distortionAmount).toBe(0.1);

            // Preserved unrelated effects from instrument
            expect(resolved.doChorus).toBe(true);
            expect(resolved.chorusRate).toBe(1.5);
            expect(resolved.delayTime).toBe(3.5);
            expect(resolved.chorusDepth).toBe(0.7);

            expect(resolved.doTremolo).toBe(true);
            expect(resolved.tremoloFrequency).toBe(6);
            expect(resolved.tremoloDepth).toBe(0.3);

            // Unset effect remains disabled
            expect(resolved.doVibrato).toBe(false);
            expect(resolved.doPhaser).toBe(false);
        });

        it("ensures different turtles retain independent settings", () => {
            const turtle0 = {
                singer: {
                    distortionAmount: [0.2],
                    chorusRate: [1.2]
                }
            };
            const turtle1 = {
                singer: {
                    distortionAmount: [0.8],
                    chorusRate: [3.4]
                }
            };
            const instSettings0 = {
                tremoloActive: true,
                tremoloFrequency: 5,
                tremoloDepth: 0.2
            };
            const instSettings1 = {
                tremoloActive: true,
                tremoloFrequency: 15,
                tremoloDepth: 0.8
            };

            const resolved0 = Singer.resolveNoteEffects(turtle0, instSettings0);
            const resolved1 = Singer.resolveNoteEffects(turtle1, instSettings1);

            expect(resolved0.distortionAmount).toBe(0.2);
            expect(resolved0.chorusRate).toBe(1.2);
            expect(resolved0.tremoloFrequency).toBe(5);
            expect(resolved0.tremoloDepth).toBe(0.2);

            expect(resolved1.distortionAmount).toBe(0.8);
            expect(resolved1.chorusRate).toBe(3.4);
            expect(resolved1.tremoloFrequency).toBe(15);
            expect(resolved1.tremoloDepth).toBe(0.8);
        });

        it("ensures original settings and stacks remain unchanged", () => {
            const distortionStack = [0.2, 0.6];
            const chorusRateStack = [1.5];
            const turtleState = {
                singer: {
                    distortionAmount: distortionStack,
                    chorusRate: chorusRateStack
                }
            };
            const instrumentSettings = Object.freeze({
                distortionActive: true,
                distortionAmount: 0.4,
                vibratoActive: true,
                vibratoRate: 10,
                vibratoIntensity: 0.2
            });

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentSettings);
            expect(resolved.distortionAmount).toBe(0.6);

            // Verify stacks were not popped or altered
            expect(turtleState.singer.distortionAmount).toEqual([0.2, 0.6]);
            expect(turtleState.singer.distortionAmount).toBe(distortionStack);
            expect(turtleState.singer.chorusRate).toEqual([1.5]);
            expect(turtleState.singer.chorusRate).toBe(chorusRateStack);
            expect(instrumentSettings.distortionAmount).toBe(0.4);
        });

        it("resolves instrument settings from a map of instruments matching turtle active instrument name", () => {
            const turtleState = {
                singer: {
                    instrumentNames: ["customFlute"],
                    distortionAmount: []
                }
            };
            const instrumentsMap = {
                leadGuitar: {
                    distortionActive: true,
                    distortionAmount: 0.9
                },
                customFlute: {
                    chorusActive: true,
                    chorusRate: 1.8,
                    delayTime: 2.2,
                    chorusDepth: 0.6
                }
            };

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentsMap);
            expect(resolved.doChorus).toBe(true);
            expect(resolved.chorusRate).toBe(1.8);
            expect(resolved.delayTime).toBe(2.2);
            expect(resolved.chorusDepth).toBe(0.6);
            expect(resolved.doDistortion).toBe(false);
        });

        it("resolves vibratoRate and vibratoIntensity fallback when only vibratoFrequency is present", () => {
            const turtleState = {
                singer: {
                    vibratoRate: [],
                    vibratoIntensity: []
                }
            };
            const instrumentSettings = {
                vibratoActive: true,
                vibratoFrequency: 0.0625
            };

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentSettings);
            expect(resolved.doVibrato).toBe(true);
            expect(resolved.vibratoRate).toBe(16);
            expect(resolved.vibratoIntensity).toBe(0.05);
        });

        it("preserves finite zero vibratoIntensity without overriding with fallback", () => {
            const turtleState = {
                singer: {
                    vibratoRate: [],
                    vibratoIntensity: []
                }
            };
            const instrumentSettings = {
                vibratoActive: true,
                vibratoFrequency: 0.0625,
                vibratoIntensity: 0
            };

            const resolved = Singer.resolveNoteEffects(turtleState, instrumentSettings);
            expect(resolved.doVibrato).toBe(true);
            expect(resolved.vibratoRate).toBe(16);
            expect(resolved.vibratoIntensity).toBe(0);
        });
    });

    describe("Singer.processNote playback integration", () => {
        let turtleMock;
        let activityMock;
        let singer;

        beforeEach(() => {
            turtleMock = createTurtleMock();
            turtleMock.doWait = jest.fn();
            turtleMock.blink = jest.fn();
            turtleMock.singer = new Singer(turtleMock);
            turtleMock.inSetTimbre = true;
            activityMock = createActivityMock(turtleMock);
            activityMock.logo.specialArgs = [];
            activityMock.logo.synth.trigger = jest.fn();
            activityMock.logo.synth.start = jest.fn();
            activityMock.logo.dispatchTurtleSignals = jest.fn();
            activityMock.stage = {
                update: jest.fn()
            };
            singer = turtleMock.singer;

            global.instrumentsEffects = {
                0: {
                    synthLead: {
                        distortionActive: true,
                        distortionAmount: 0.4,
                        chorusActive: true,
                        chorusRate: 1.5,
                        delayTime: 3.5,
                        chorusDepth: 0.7,
                        vibratoActive: true,
                        vibratoRate: 10,
                        vibratoIntensity: 0.05
                    }
                }
            };
            global.instrumentsFilters = {
                0: {}
            };
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("synthesizer receives the same final parameters as before with instrument settings and block overrides", () => {
            const blk = "playbackBlock";
            singer.inNoteBlock = [blk];
            singer.instrumentNames = ["synthLead"];
            singer.notePitches[blk] = ["C"];
            singer.noteOctaves[blk] = [4];
            singer.noteCents[blk] = [0];
            singer.noteHertz[blk] = [0];
            singer.oscList[blk] = false;
            singer.noteBeat[blk] = 1;
            singer.noteBeatValues[blk] = 4;
            singer.noteDrums[blk] = [];
            singer.embeddedGraphics[blk] = [];

            // Override distortion to 0% via active block stack
            singer.distortionAmount = [0];

            Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());

            expect(activityMock.logo.synth.trigger).toHaveBeenCalledTimes(1);
            const callArgs = activityMock.logo.synth.trigger.mock.calls[0];
            const paramsEffects = callArgs[4];

            // Distortion overridden to 0
            expect(paramsEffects.doDistortion).toBe(true);
            expect(paramsEffects.distortionAmount).toBe(0);

            // Chorus preserved from instrument
            expect(paramsEffects.doChorus).toBe(true);
            expect(paramsEffects.chorusRate).toBe(1.5);
            expect(paramsEffects.delayTime).toBe(3.5);
            expect(paramsEffects.chorusDepth).toBe(0.7);

            // Vibrato preserved and converted with note duration
            expect(paramsEffects.doVibrato).toBe(true);
            expect(paramsEffects.vibratoIntensity).toBe(0.05);
            expect(paramsEffects.vibratoFrequency).toBeGreaterThan(0);
        });
    });
});

describe("processNote neighbor effect when the neighbor note value was rejected", () => {
    const blk = "mockBlk";
    let turtleMock;
    let activityMock;
    let savedGlobals;

    beforeEach(() => {
        jest.useFakeTimers();
        savedGlobals = {
            rationalToFraction: global.rationalToFraction,
            getOctaveRatio: global.getOctaveRatio
        };
        global.rationalToFraction = jest.fn(() => [3, 2]);
        global.getOctaveRatio = jest.fn(() => 2);

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.blink = jest.fn();
        turtleMock.doWait = jest.fn();
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.notePitches = { [blk]: ["C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [1] };
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.suppressOutput = false;
        turtleMock.singer.justCounting = [];
        turtleMock.singer.oscList = { [blk]: [] };
        turtleMock.singer.inNeighbor = ["neighborBlk"];
        turtleMock.singer.neighborArgNote1 = ["C4"];
        turtleMock.singer.neighborArgNote2 = ["D4"];
        turtleMock.singer.neighborArgBeat = [1];

        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        Object.assign(activityMock.logo, {
            runningLilypond: false,
            runningMxml: false,
            runningAbc: false,
            runningMIDI: false,
            specialArgs: [],
            dispatchTurtleSignals: jest.fn()
        });
        Object.assign(activityMock.logo.synth, {
            start: jest.fn(),
            inTemperament: "equal",
            changeInTemperament: false,
            startingPitch: "A0",
            getFrequency: jest.fn(() => [261.63]),
            getCustomFrequency: jest.fn(() => [261.63])
        });
        activityMock.stage = { update: jest.fn() };
    });

    afterEach(() => {
        jest.useRealTimers();
        global.rationalToFraction = savedGlobals.rationalToFraction;
        global.getOctaveRatio = savedGlobals.getOctaveRatio;
    });

    const effectsSentToSynth = () => {
        for (const call of activityMock.logo.synth.trigger.mock.calls) {
            const effects = call.find(arg => arg && typeof arg === "object" && "doNeighbor" in arg);
            if (effects) {
                return effects;
            }
        }
        return null;
    };

    test("plays the neighbor effect when the neighbor beats are valid", () => {
        turtleMock.singer.neighborArgCurrentBeat = [2];

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(effectsSentToSynth().doNeighbor).toBe(true);
    });

    test("plays the plain note when the neighbor note value was rejected", () => {
        turtleMock.singer.neighborArgCurrentBeat = [null];

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(effectsSentToSynth().doNeighbor).toBe(false);
    });
});

describe("getCachedPitchToFrequency follows Set temperament's starting pitch", () => {
    // Just intonation's table, rooted on C: E4 is 330 Hz. Started on D, the synth builds the
    // scale up from D (297 Hz), so it plays E4 a pure 9/8 above D, at 334.125 Hz.
    const table = { E: 330, A: 440 };
    const tuned = { E4: 334.125, A4: 445.5 };
    const centsRatio = cents => Math.pow(2, cents / 1200);
    let synth;

    beforeEach(() => {
        Singer.clearPitchToFrequencyCache();
        global.pitchToFrequency = jest.fn((p, o, c) => table[p] * centsRatio(c));
        global.temperamentHasRatios.mockImplementation(t => t === "just intonation");
        global.isCustomTemperament.mockReturnValue(false);
        synth = {
            inTemperament: "just intonation",
            startingPitch: "D4",
            changeInTemperament: false,
            getFrequency: jest.fn(note => tuned[note])
        };
    });

    afterEach(() => {
        global.pitchToFrequency = jest.fn().mockReturnValue(440);
        global.temperamentHasRatios.mockReset();
        global.temperamentHasRatios.mockReturnValue(false);
        global.isCustomTemperament.mockReset();
        Singer.clearPitchToFrequencyCache();
    });

    test("tunes a note with cents from where the synth plays the note", () => {
        expect(Singer.getCachedPitchToFrequency("E", 4, 50, "C major", synth)).toBeCloseTo(
            334.125 * centsRatio(50),
            6
        );
        expect(synth.getFrequency).toHaveBeenCalledWith("E4", false);
    });

    test("tunes a note without cents to the synth's frequency", () => {
        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBeCloseTo(445.5, 6);
    });

    test("keeps a separate cached value for each starting pitch", () => {
        Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth);
        synth.startingPitch = "C4";
        synth.getFrequency.mockReturnValue(440);
        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBeCloseTo(440, 6);
    });

    test.each([undefined, NaN])("keeps the table frequency when the synth returns %s", value => {
        synth.getFrequency.mockReturnValue(value);
        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBe(440);
    });

    test("caches the value looked up while the synth rebuilds its scale", () => {
        // A pending temperament change makes the synth rebuild its scale and clear this cache
        // in the middle of the lookup.
        synth.changeInTemperament = true;
        synth.getFrequency.mockImplementation(() => {
            Singer.clearPitchToFrequencyCache();
            synth.changeInTemperament = false;
            return 445.5;
        });

        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBeCloseTo(445.5);
        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBeCloseTo(445.5);
        expect(synth.getFrequency).toHaveBeenCalledTimes(1);
        expect(synth.getFrequency).toHaveBeenCalledWith("A4", true);
    });

    test("leaves equal temperament and custom temperaments to the table", () => {
        synth.inTemperament = "equal";
        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBe(440);

        global.isCustomTemperament.mockReturnValue(true);
        synth.inTemperament = "just intonation";
        synth.startingPitch = "D3";
        expect(Singer.getCachedPitchToFrequency("A", 4, 0, "C major", synth)).toBe(440);
        expect(synth.getFrequency).not.toHaveBeenCalled();
    });
});

describe("processNote rest stripping keeps parallel note arrays aligned", () => {
    const blk = "restChordBlk";
    let turtleMock;
    let activityMock;
    let savedGlobals;

    beforeEach(() => {
        jest.useFakeTimers();
        savedGlobals = {
            rationalToFraction: global.rationalToFraction,
            getOctaveRatio: global.getOctaveRatio,
            getNote: global.getNote,
            frequencyToPitch: global.frequencyToPitch
        };
        global.rationalToFraction = jest.fn(() => [1, 1]);
        global.getOctaveRatio = jest.fn(() => 2);
        global.getNote = jest.fn((pitch, octave) => [pitch, octave]);
        global.frequencyToPitch = realFrequencyToPitch;

        turtleMock = createTurtleMock();
        turtleMock.singer = new Singer(turtleMock);
        turtleMock.blink = jest.fn();
        turtleMock.doWait = jest.fn();
        turtleMock.singer.inNoteBlock = [blk];
        turtleMock.singer.noteDrums = { [blk]: [] };
        turtleMock.singer.keySignature = "C major";
        turtleMock.singer.suppressOutput = false;
        turtleMock.singer.justCounting = [];
        turtleMock.singer.oscList = { [blk]: [] };

        activityMock = createActivityMock(turtleMock);
        activityMock.errorMsg = jest.fn();
        Object.assign(activityMock.logo, {
            runningLilypond: false,
            runningMxml: false,
            runningAbc: false,
            runningMIDI: false,
            specialArgs: [],
            dispatchTurtleSignals: jest.fn()
        });
        Object.assign(activityMock.logo.synth, {
            start: jest.fn(),
            inTemperament: "equal",
            changeInTemperament: false,
            startingPitch: "A0",
            getFrequency: jest.fn(() => [523.25]),
            getCustomFrequency: jest.fn(() => [523.25])
        });
        activityMock.stage = { update: jest.fn() };
    });

    afterEach(() => {
        jest.useRealTimers();
        global.getNote = savedGlobals.getNote;
        global.frequencyToPitch = savedGlobals.frequencyToPitch;
        global.rationalToFraction = savedGlobals.rationalToFraction;
        global.getOctaveRatio = savedGlobals.getOctaveRatio;
    });

    test("preserves octave, cents, hertz, and per-block beatValue when a rest precedes a pitch", () => {
        turtleMock.singer.notePitches = { [blk]: ["rest", "C"] };
        turtleMock.singer.noteOctaves = { [blk]: [4, 5] };
        turtleMock.singer.noteCents = { [blk]: [0, 12] };
        turtleMock.singer.noteHertz = { [blk]: [0, 523.25] };
        turtleMock.singer.noteBeatValues = { [blk]: [4] };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(turtleMock.singer.notePitches[blk]).toEqual(["C"]);
        expect(turtleMock.singer.noteOctaves[blk]).toEqual([5]);
        expect(turtleMock.singer.noteCents[blk]).toEqual([12]);
        expect(turtleMock.singer.noteHertz[blk]).toEqual([523.25]);
        expect(turtleMock.singer.noteBeatValues[blk]).toEqual([4]);
        expect(activityMock.logo.synth.trigger).toHaveBeenCalledWith(
            0,
            523.25,
            expect.any(Number),
            "DEFAULTVOICE",
            expect.any(Object),
            null,
            false,
            0,
            null
        );
    });

    test("keeps parallel arrays aligned when removing multiple rests among pitches", () => {
        turtleMock.singer.notePitches = { [blk]: ["rest", "D", "rest", "G"] };
        turtleMock.singer.noteOctaves = { [blk]: [4, 3, 4, 6] };
        turtleMock.singer.noteCents = { [blk]: [0, 0, 0, 0] };
        turtleMock.singer.noteHertz = { [blk]: [0, 0, 0, 0] };
        turtleMock.singer.noteBeatValues = { [blk]: [4] };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(turtleMock.singer.notePitches[blk]).toEqual(["D", "G"]);
        expect(turtleMock.singer.noteOctaves[blk]).toEqual([3, 6]);
        expect(turtleMock.singer.noteCents[blk]).toEqual([0, 0]);
        expect(turtleMock.singer.noteHertz[blk]).toEqual([0, 0]);
        expect(turtleMock.singer.noteBeatValues[blk]).toEqual([4]);
        expect(global.getNote).toHaveBeenCalledWith(
            "D",
            3,
            0,
            expect.anything(),
            expect.anything(),
            null,
            expect.anything(),
            expect.anything()
        );
        expect(global.getNote).toHaveBeenCalledWith(
            "G",
            6,
            0,
            expect.anything(),
            expect.anything(),
            null,
            expect.anything(),
            expect.anything()
        );
    });

    test("keeps parallel arrays length 1 when all entries in a note block are rests", () => {
        turtleMock.singer.notePitches = { [blk]: ["rest", "rest"] };
        turtleMock.singer.noteOctaves = { [blk]: [3, 5] };
        turtleMock.singer.noteCents = { [blk]: [10, 20] };
        turtleMock.singer.noteHertz = { [blk]: [110, 220] };
        turtleMock.singer.noteBeatValues = { [blk]: [4] };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(turtleMock.singer.notePitches[blk]).toEqual(["rest"]);
        expect(turtleMock.singer.noteOctaves[blk]).toEqual([4]);
        expect(turtleMock.singer.noteCents[blk]).toEqual([0]);
        expect(turtleMock.singer.noteHertz[blk]).toEqual([0]);
        expect(turtleMock.singer.noteBeatValues[blk]).toEqual([4]);
    });

    test("populates matching rest defaults when all parallel arrays start empty", () => {
        turtleMock.singer.notePitches = { [blk]: [] };
        turtleMock.singer.noteOctaves = { [blk]: [] };
        turtleMock.singer.noteCents = { [blk]: [] };
        turtleMock.singer.noteHertz = { [blk]: [] };
        turtleMock.singer.noteBeatValues = { [blk]: [4] };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(turtleMock.singer.notePitches[blk]).toEqual(["rest"]);
        expect(turtleMock.singer.noteOctaves[blk]).toEqual([4]);
        expect(turtleMock.singer.noteCents[blk]).toEqual([0]);
        expect(turtleMock.singer.noteHertz[blk]).toEqual([0]);
        expect(turtleMock.singer.noteBeatValues[blk]).toEqual([4]);
    });

    test("preserves a single rest entry unchanged", () => {
        turtleMock.singer.notePitches = { [blk]: ["rest"] };
        turtleMock.singer.noteOctaves = { [blk]: [4] };
        turtleMock.singer.noteCents = { [blk]: [0] };
        turtleMock.singer.noteHertz = { [blk]: [0] };
        turtleMock.singer.noteBeatValues = { [blk]: [4] };

        Singer.processNote(activityMock, 4, false, blk, 0, jest.fn());
        jest.runAllTimers();

        expect(turtleMock.singer.notePitches[blk]).toEqual(["rest"]);
        expect(turtleMock.singer.noteOctaves[blk]).toEqual([4]);
        expect(turtleMock.singer.noteCents[blk]).toEqual([0]);
        expect(turtleMock.singer.noteHertz[blk]).toEqual([0]);
        expect(turtleMock.singer.noteBeatValues[blk]).toEqual([4]);
    });
});
