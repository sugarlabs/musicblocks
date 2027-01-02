/**
 * MusicBlocks v3.6.2
 *
 * @author Alok Dangre
 *
 * @copyright 2025 Alok Dangre
 *
 * @license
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

global._ = jest.fn(str => str);
global._THIS_IS_TURTLE_BLOCKS_ = false;
global.DEFAULTDRUM = "drum";

const { setupRhythmBlockPaletteBlocks } = require("../RhythmBlockPaletteBlocks");
const setupRhythmActions = require("../../turtleactions/RhythmActions");
const ManagedTimer = require("../../utils/ManagedTimer");

class DummyFlowBlock {
    constructor(name, displayName) {
        this.name = name;
        this.displayName = displayName;
        DummyFlowBlock.createdBlocks[name] = this;
    }
    setPalette(palette, activity) {
        this.palette = palette;
        return this;
    }
    beginnerBlock(flag) {
        this.isBeginner = flag;
        return this;
    }
    setHelpString(helpArray) {
        this.help = helpArray;
        return this;
    }
    formBlock(params) {
        this.blockParams = params;
        return this;
    }
    makeMacro(macroFunc) {
        this.macro = macroFunc;
        return this;
    }
    setup(activity) {
        return this;
    }
}
DummyFlowBlock.createdBlocks = {};

class DummyFlowClampBlock extends DummyFlowBlock {}
class DummyLeftBlock extends DummyFlowBlock {}

global.FlowBlock = DummyFlowBlock;
global.FlowClampBlock = DummyFlowClampBlock;
global.LeftBlock = DummyLeftBlock;

global.last = arr => arr[arr.length - 1];
global.NOINPUTERRORMSG = "No input provided";
global.TONEBPM = 120;
global._THIS_IS_MUSIC_BLOCKS_ = true;
global.rhythmBlockPalette = "widgets";

global.localStorage = { languagePreference: "en" };

global.Singer = {
    processNote: jest.fn((activity, beat, flag, blk, turtle, callback) => {
        if (callback) callback();
    }),
    masterBPM: 100,
    bpm: [100]
};

global.isAppleBrowser = jest.fn(() => false);

function createDummyTurtle() {
    return {
        id: "T1",
        container: { x: 50, y: 100, visible: true },
        singer: {
            beatFactor: 1,
            bpm: [100],
            drumStyle: [],
            inNoteBlock: [],
            justCounting: [],
            notePitches: {},
            noteOctaves: {},
            noteCents: {},
            noteDrums: {}
        },
        doWait: jest.fn()
    };
}

const dummyActivity = {
    errorMsg: jest.fn(),
    textMsg: jest.fn(),
    blocks: { blockList: {} },
    refreshCanvas: jest.fn()
};
dummyActivity.turtles = {
    turtleObjs: {},
    getTurtle(turtle) {
        if (!this.turtleObjs[turtle]) {
            this.turtleObjs[turtle] = createDummyTurtle();
        }
        return this.turtleObjs[turtle];
    },
    ithTurtle(turtle) {
        return this.getTurtle(turtle);
    }
};

const dummyLogo = {
    inMatrix: false,
    inRhythmRuler: false,
    tuplet: false,
    tupletParams: [],
    tupletRhythms: [],
    phraseMaker: { addColBlock: jest.fn() },
    clearNoteParams: jest.fn(),
    clearTurtleRun: jest.fn(),
    setDispatchBlock: jest.fn(),
    setTurtleListener: jest.fn(),
    addingNotesToTuplet: false,
    _currentDrumBlock: "dummyDrum",
    stopTurtle: false,
    _timerManager: {
        setGuardedTimeout: jest.fn((cb, delay, guard) => {
            return setTimeout(() => {
                if (!guard()) cb();
            }, delay);
        }),
        clearTimeout: jest.fn(id => clearTimeout(id)),
        clearAll: jest.fn(() => 0)
    }
};

describe("setupRhythmBlockPaletteBlocks", () => {
    let activity, logo, turtleIndex;

    beforeEach(() => {
        DummyFlowBlock.createdBlocks = {};
        dummyActivity.errorMsg.mockClear();
        dummyActivity.textMsg.mockClear();
        Singer.processNote = jest.fn((act, beat, flag, blk, turtle, callback) => {
            if (callback) callback();
        });
        dummyActivity.blocks.blockList = {};
        dummyActivity.turtles.turtleObjs = {};
        activity = dummyActivity;
        logo = { ...dummyLogo };
        activity.logo = logo;
        turtleIndex = 0;
        setupRhythmBlockPaletteBlocks(activity);
        setupRhythmActions(activity);
    });

    describe("RhythmBlock", () => {
        it("should call errorMsg and use defaults if arguments are invalid", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };
            rhythmBlock.flow([null, null], logo, turtleIndex, "blkRhythm");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkRhythm");
        });

        it("should process rhythm in matrix mode", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo.inMatrix = true;
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };
            logo.phraseMaker.addColBlock = jest.fn();
            rhythmBlock.flow([4, 0.25], logo, turtleIndex, "blkRhythm");
            expect(logo.phraseMaker.addColBlock).toHaveBeenCalledWith("blkRhythm", 4);
            expect(Singer.processNote).toHaveBeenCalledTimes(4);
        });

        it("cancels scheduled notes when Logo stops", () => {
            jest.useFakeTimers();

            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo._timerManager = new ManagedTimer();
            logo.stopTurtle = false;
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            rhythmBlock.flow([4, 0.25], logo, turtleIndex, "blkRhythm");
            expect(logo._timerManager.activeTimeoutCount).toBe(4);

            logo.stopTurtle = true;
            logo._timerManager.clearAll();
            jest.runAllTimers();

            expect(Singer.processNote).not.toHaveBeenCalled();
            jest.useRealTimers();
        });

        it("stages its notes before the next block runs in a notation export", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo._timerManager = new ManagedTimer();
            logo._exportingNotation = true;
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            rhythmBlock.flow([3, 0.25], logo, turtleIndex, "blkRhythm");

            // An export runs on its own clock, so a timer would fire after the next block.
            expect(logo._timerManager.activeTimeoutCount).toBe(0);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
            expect(activity.turtles.ithTurtle(turtleIndex).singer.inNoteBlock).not.toContain(
                "blkRhythm"
            );
        });

        it("plays its notes now and does not wait in a counting run", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo._timerManager = new ManagedTimer();
            logo._exportingNotation = false;
            const tur = activity.turtles.ithTurtle(turtleIndex);
            // Note counter, Sum note values and Glide count the notes in a silent run
            tur.singer.justCounting = [true];
            tur.singer.suppressOutput = true;
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            rhythmBlock.flow([3, 0.25], logo, turtleIndex, "blkRhythm");

            // The counter reads its result as soon as the run returns, so a timer would fire
            // too late to be counted and would then play the note out loud.
            expect(logo._timerManager.activeTimeoutCount).toBe(0);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
            expect(tur.singer.inNoteBlock).not.toContain("blkRhythm");
            expect(tur.doWait).not.toHaveBeenCalled();
        });

        it("rejects non-finite note counts", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            logo._timerManager = new ManagedTimer();
            rhythmBlock.flow([NaN, 0.25], logo, turtleIndex, "blkRhythm");

            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkRhythm");
            expect(logo._timerManager.activeTimeoutCount).toBe(3);
            logo._timerManager.clearAll();
        });

        it("rejects Infinity note counts", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            logo._timerManager = new ManagedTimer();
            rhythmBlock.flow([Infinity, 0.25], logo, turtleIndex, "blkRhythm");

            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkRhythm");
            expect(logo._timerManager.activeTimeoutCount).toBe(3);
            logo._timerManager.clearAll();
        });

        it("caps oversized note counts", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            logo._timerManager = new ManagedTimer();
            rhythmBlock.flow([129, 0.25], logo, turtleIndex, "blkRhythm");

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Maximum number of notes is 128.",
                "blkRhythm"
            );
            expect(logo._timerManager.activeTimeoutCount).toBe(128);
            logo._timerManager.clearAll();
        });

        it("accepts the maximum note count", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            logo._timerManager = new ManagedTimer();
            rhythmBlock.flow([128, 0.25], logo, turtleIndex, "blkRhythm");

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(logo._timerManager.activeTimeoutCount).toBe(128);
            logo._timerManager.clearAll();
        });

        it("normalizes fractional note counts", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            logo._timerManager = new ManagedTimer();
            rhythmBlock.flow([2.5, 0.25], logo, turtleIndex, "blkRhythm");

            expect(logo._timerManager.activeTimeoutCount).toBe(2);
            logo._timerManager.clearAll();
        });

        it("shows a clear message for a note count below 1", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            for (const tooSmall of [0, -1, 0.5]) {
                activity.errorMsg.mockClear();
                logo._timerManager = new ManagedTimer();
                rhythmBlock.flow([tooSmall, 0.25], logo, turtleIndex, "blkRhythm");

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Number of notes must be at least 1.",
                    "blkRhythm"
                );
                expect(activity.errorMsg).not.toHaveBeenCalledWith(
                    "No input provided",
                    "blkRhythm"
                );
                expect(logo._timerManager.activeTimeoutCount).toBe(3);
                logo._timerManager.clearAll();
            }
        });

        it("shows a clear message for a note value of 0 or less", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            for (const tooSmall of [0, -0.25]) {
                activity.errorMsg.mockClear();
                logo._timerManager = new ManagedTimer();
                rhythmBlock.flow([2, tooSmall], logo, turtleIndex, "blkRhythm");

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Note value must be greater than 0.",
                    "blkRhythm"
                );
                expect(activity.errorMsg).not.toHaveBeenCalledWith(
                    "No input provided",
                    "blkRhythm"
                );
                logo._timerManager.clearAll();
            }
        });

        it("shows the missing-input message for a NaN or Infinity note value", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            for (const notFinite of [NaN, Infinity, -Infinity]) {
                activity.errorMsg.mockClear();
                logo._timerManager = new ManagedTimer();
                rhythmBlock.flow([2, notFinite], logo, turtleIndex, "blkRhythm");

                expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkRhythm");
                logo._timerManager.clearAll();
            }
        });

        it("should process rhythm inside tuplet with legacy non-object state", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo.inMatrix = false;
            logo.tuplet = true;
            logo.addingNotesToTuplet = false;
            logo.tupletParams = [[1, 0.5]];
            logo.tupletRhythms = [];
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            rhythmBlock.flow([2, 0.25], logo, turtleIndex, "blkRhythm");

            expect(logo.addingNotesToTuplet).toBe(true);
            expect(logo.tupletRhythms).toEqual([["notes", 0, 0.25, 0.25]]);
        });

        it("routes notes to rhythm ruler when inRhythmRuler is true without calling Singer.processNote", () => {
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo.inRhythmRuler = true;
            logo.rhythmRulerMeasure = null;
            logo._currentDrumBlock = "drum1";
            logo.rhythmRuler = {
                Drums: ["drum1"],
                Rulers: [[[], []]]
            };
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            Singer.processNote.mockClear();
            rhythmBlock.flow([3, 0.25], logo, turtleIndex, "blkRhythm");

            expect(Singer.processNote).not.toHaveBeenCalled();
            expect(logo.rhythmRulerMeasure).toBe(3 / 0.25);
            expect(logo.rhythmRuler.Rulers[0][0]).toEqual([0.25, 0.25, 0.25]);
        });

        it("calls Singer.processNote normally when inRhythmRuler is false", () => {
            jest.useFakeTimers();
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo.inRhythmRuler = false;
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            Singer.processNote.mockClear();
            rhythmBlock.flow([2, 0.25], logo, turtleIndex, "blkRhythm");

            jest.runAllTimers();

            expect(Singer.processNote).toHaveBeenCalledTimes(2);
            jest.useRealTimers();
        });

        it("stops recording into rhythmRuler and resumes Singer.processNote after inRhythmRuler resets to false", () => {
            jest.useFakeTimers();
            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo.inRhythmRuler = true;
            logo.rhythmRulerMeasure = null;
            logo._currentDrumBlock = "drum1";
            logo.rhythmRuler = {
                Drums: ["drum1"],
                Rulers: [[[], []]]
            };
            activity.blocks.blockList["blkRhythm1"] = { name: "rhythm", connections: [] };
            activity.blocks.blockList["blkRhythm2"] = { name: "rhythm", connections: [] };

            Singer.processNote.mockClear();
            rhythmBlock.flow([2, 0.25], logo, turtleIndex, "blkRhythm1");
            jest.runAllTimers();

            expect(Singer.processNote).not.toHaveBeenCalled();
            expect(logo.rhythmRuler.Rulers[0][0]).toEqual([0.25, 0.25]);
            expect(logo.rhythmRulerMeasure).toBe(2 / 0.25);

            // Simulate Rhythm Maker clamp completion resetting the flag
            logo.inRhythmRuler = false;

            rhythmBlock.flow([2, 0.25], logo, turtleIndex, "blkRhythm2");
            jest.runAllTimers();

            expect(Singer.processNote).toHaveBeenCalledTimes(2);
            expect(logo.rhythmRuler.Rulers[0][0]).toEqual([0.25, 0.25]);
            expect(logo.rhythmRulerMeasure).toBe(2 / 0.25);
            jest.useRealTimers();
        });

        it("should set noteValue for getNoteValue() when processing quarter note rhythm", () => {
            jest.useFakeTimers();

            const rhythmBlock = DummyFlowBlock.createdBlocks["rhythm"];
            logo._timerManager = new ManagedTimer();
            logo.stopTurtle = false;
            activity.blocks.blockList["blkRhythm"] = { name: "rhythm", connections: [] };

            const tur = activity.turtles.ithTurtle(turtleIndex);
            tur.singer.noteDrums = {};
            tur.singer.noteValue = {};
            tur.singer.lastNotePlayed = null;

            // rhythm with quarter note (denominator 4) -> noteBeatValue = 4
            rhythmBlock.flow([1, 4], logo, turtleIndex, "blkRhythm");

            // For rhythm quarter note: noteBeatValue = 4, beatFactor = 1
            // storedNoteValue = 1 / (4 * 1) = 0.25
            expect(tur.singer.noteValue["blkRhythm"]).toBeCloseTo(0.25);

            // Verify getNoteValue returns the beat value (fraction of whole note)
            const noteValue = Singer.RhythmActions.getNoteValue(turtleIndex);
            expect(noteValue).toBeCloseTo(0.25);

            jest.runAllTimers();
            jest.useRealTimers();
        });
    });

    describe("Rhythm2Block", () => {
        it("should have extraWidth of 10 and be hidden", () => {
            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];
            expect(rhythm2Block.extraWidth).toEqual(10);
            expect(rhythm2Block.hidden).toBe(true);
        });

        it("should set noteValue for getNoteValue() when processing quarter note rhythm2", () => {
            jest.useFakeTimers();

            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];
            logo._timerManager = new ManagedTimer();
            logo.stopTurtle = false;
            activity.blocks.blockList["blkRhythm2"] = { name: "rhythm2", connections: [] };

            // Get the turtle and initialize required singer properties
            const tur = activity.turtles.ithTurtle(turtleIndex);
            tur.singer.noteDrums = {};
            tur.singer.noteValue = {};
            tur.singer.lastNotePlayed = null;

            // rhythm2 receives the note value as a fraction (1/4 = 0.25 for a quarter note)
            // which flow() normalizes to noteBeatValue = 1 / 0.25 = 4
            rhythm2Block.flow([1, 0.25], logo, turtleIndex, "blkRhythm2");

            // Verify noteValue was set for the rhythm2 block immediately after flow
            // storedNoteValue = 1 / (4 * 1) = 0.25
            expect(tur.singer.noteValue["blkRhythm2"]).toBeCloseTo(0.25);

            // Verify getNoteValue returns the beat value (fraction of whole note)
            // The block is still in inNoteBlock at this point
            const noteValue = Singer.RhythmActions.getNoteValue(turtleIndex);
            expect(noteValue).toBeCloseTo(0.25);

            // Advance timers to trigger processNote and clean up
            jest.runAllTimers();
            expect(tur.singer.noteValue["blkRhythm2"]).toBeUndefined();

            jest.useRealTimers();
        });

        it.each([
            [0.5, 1, 0.5],
            [0.25, 1, 0.25],
            [0.125, 1, 0.125],
            [0.25, 2, 0.125]
        ])(
            "should set noteValue for rhythm2 arg %p and beatFactor %p to %p",
            (fraction, beatFactor, expected) => {
                jest.useFakeTimers();

                const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];
                logo._timerManager = new ManagedTimer();
                logo.stopTurtle = false;
                activity.blocks.blockList["blkRhythm2Case"] = {
                    name: "rhythm2",
                    connections: []
                };

                const tur = activity.turtles.ithTurtle(turtleIndex);
                tur.singer.noteDrums = {};
                tur.singer.noteValue = {};
                tur.singer.lastNotePlayed = null;
                tur.singer.beatFactor = beatFactor;

                rhythm2Block.flow([2, fraction], logo, turtleIndex, "blkRhythm2Case");

                expect(tur.singer.noteValue["blkRhythm2Case"]).toBeCloseTo(expected);
                expect(Singer.RhythmActions.getNoteValue(turtleIndex)).toBeCloseTo(expected);

                jest.runAllTimers();
                expect(tur.singer.noteValue["blkRhythm2Case"]).toBeUndefined();

                jest.useRealTimers();
            }
        );

        it.each([
            ["rhythm2", 0.25, 2 / 3, 8 / 3, 0.45, 0.375],
            ["rhythm2", 0.25, 0.5, 2, 0.6, 0.5],
            ["rhythm2", 0.25, 2, 8, 0.15, 0.125],
            ["rhythm2", 0.25, 0, 4, 0.3, 0.25],
            ["rhythm2", 0.25, -1, 4, 0.3, 0.25],
            ["rhythm2", 0.25, NaN, 4, 0.3, 0.25],
            ["rhythm2", 0.25, Infinity, 4, 0.3, 0.25],
            ["rhythm2", 0.25, undefined, 4, 0.3, 0.25],
            ["rhythm", 4, 2 / 3, 8 / 3, 0.45, 0.375]
        ])(
            "scales scheduling, doWait, and processNote by beatFactor for %s (%p, beatFactor=%p)",
            (blockName, noteArg, beatFactor, expectedBeat, expectedWait, expectedNoteValue) => {
                jest.useFakeTimers();
                try {
                    const block = DummyFlowBlock.createdBlocks[blockName];
                    const scheduledDelays = [];
                    const processNoteBeats = [];
                    const blkId = `blkScale_${blockName}`;
                    activity.blocks.blockList[blkId] = { name: blockName, connections: [] };

                    const tur = activity.turtles.ithTurtle(turtleIndex);
                    tur.singer.noteDrums = {};
                    tur.singer.noteValue = {};
                    tur.singer.lastNotePlayed = null;
                    tur.singer.bpm = [100];
                    tur.singer.beatFactor = beatFactor;
                    tur.doWait.mockClear();

                    logo.inMatrix = false;
                    logo.tuplet = false;
                    logo.inRhythmRuler = false;
                    logo._exportingNotation = false;
                    logo.stopTurtle = false;
                    logo._timerManager = {
                        setGuardedTimeout: jest.fn((cb, delay, guard) => {
                            scheduledDelays.push(delay);
                            return setTimeout(() => {
                                if (!guard()) cb();
                            }, delay);
                        }),
                        clearTimeout: jest.fn(id => clearTimeout(id)),
                        clearAll: jest.fn(() => 0)
                    };

                    Singer.processNote = jest.fn((act, beat, flag, b, t, callback) => {
                        processNoteBeats.push(beat);
                        if (callback) callback();
                    });

                    block.flow([2, noteArg], logo, turtleIndex, blkId);

                    expect(tur.singer.noteValue[blkId]).toBeCloseTo(expectedNoteValue);
                    expect(scheduledDelays).toHaveLength(2);
                    expect(scheduledDelays[0]).toBe(0);
                    expect(scheduledDelays[1]).toBeCloseTo(expectedWait * 1000);
                    expect(tur.doWait).toHaveBeenCalledTimes(1);
                    expect(tur.doWait.mock.calls[0][0]).toBeCloseTo(expectedWait);

                    jest.runAllTimers();

                    expect(processNoteBeats).toHaveLength(2);
                    expect(processNoteBeats[0]).toBeCloseTo(expectedBeat);
                    expect(processNoteBeats[1]).toBeCloseTo(expectedBeat);
                    expect(tur.singer.noteValue[blkId]).toBeUndefined();
                } finally {
                    jest.useRealTimers();
                }
            }
        );

        it("scales tupletRhythms and processNote by beatFactor in matrix mode", () => {
            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];
            activity.blocks.blockList["blkRhythm2Matrix"] = { name: "rhythm2", connections: [] };
            const tur = activity.turtles.ithTurtle(turtleIndex);
            tur.singer.beatFactor = 2 / 3;

            const processNoteBeats = [];
            Singer.processNote = jest.fn((act, beat) => {
                processNoteBeats.push(beat);
            });

            logo.inMatrix = true;
            logo.tuplet = false;
            logo.tupletRhythms = [];
            logo.phraseMaker.addColBlock = jest.fn();

            rhythm2Block.flow([2, 0.25], logo, turtleIndex, "blkRhythm2Matrix");

            expect(logo.tupletRhythms).toEqual([
                ["individual", 1, 8 / 3],
                ["individual", 1, 8 / 3]
            ]);
            expect(processNoteBeats).toEqual([8 / 3, 8 / 3]);
        });

        it.each([
            ["overflowing scaled value (rhythm2)", "rhythm2", 1e-308, 100],
            ["overflowing scaled value (rhythm)", "rhythm", 1e308, 100],
            ["underflowing scaled value (rhythm2)", "rhythm2", 0.25, 1e-320],
            ["underflowing scaled value (rhythm)", "rhythm", 1e-308, 1e-20],
            ["overflowing tempo-scaled beatValue", "rhythm2", 1e308, 1],
            ["overflowing millisecond timeout delay", "rhythm", 1e-306, 1]
        ])(
            "rejects %s without scheduling notes, waits, or creating note state",
            (_label, blockName, noteArg, beatFactor) => {
                const block = DummyFlowBlock.createdBlocks[blockName];
                const blkId = `blkReject_${blockName}`;
                activity.blocks.blockList[blkId] = { name: blockName, connections: [] };

                const tur = activity.turtles.ithTurtle(turtleIndex);
                tur.singer.noteDrums = {};
                tur.singer.noteValue = {};
                tur.singer.bpm = [100];
                tur.singer.beatFactor = beatFactor;
                tur.doWait.mockClear();

                logo.inMatrix = false;
                logo.tuplet = false;
                logo.inRhythmRuler = false;
                logo._exportingNotation = false;
                logo.stopTurtle = false;
                logo.clearNoteParams = jest.fn();
                logo._timerManager = {
                    setGuardedTimeout: jest.fn(),
                    clearTimeout: jest.fn(),
                    clearAll: jest.fn(() => 0)
                };

                block.flow([2, noteArg], logo, turtleIndex, blkId);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "This note is too long to play. Try a shorter note, or use a bigger number in the Multiply note value block.",
                    blkId
                );
                expect(logo._timerManager.setGuardedTimeout).not.toHaveBeenCalled();
                expect(Singer.processNote).not.toHaveBeenCalled();
                expect(tur.doWait).not.toHaveBeenCalled();
                expect(logo.clearNoteParams).not.toHaveBeenCalled();
                expect(tur.singer.inNoteBlock).toEqual([]);
                expect(tur.singer.noteValue[blkId]).toBeUndefined();
                expect(tur.singer.notePitches[blkId]).toBeUndefined();
                expect(tur.singer.noteOctaves[blkId]).toBeUndefined();
                expect(tur.singer.noteCents[blkId]).toBeUndefined();
            }
        );

        it("compares scaled durations with tolerance in rhythm ruler polyphonic warning", () => {
            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];
            activity.blocks.blockList["blkRuler1"] = { name: "rhythm2", connections: [] };
            activity.blocks.blockList["blkRuler2"] = { name: "rhythm2", connections: [] };
            activity.blocks.blockList["blkRuler3"] = { name: "rhythm2", connections: [] };

            const tur = activity.turtles.ithTurtle(turtleIndex);
            logo.inRhythmRuler = true;
            logo.rhythmRulerMeasure = null;
            logo._currentDrumBlock = "drum1";
            logo.rhythmRuler = {
                Drums: ["drum1"],
                Rulers: [[[], []]]
            };

            // 3 * 0.1 / (1/3) = 0.9, matched with minor floating-point difference
            tur.singer.beatFactor = 1 / 3;
            rhythm2Block.flow([3, 0.1], logo, turtleIndex, "blkRuler1");
            tur.singer.beatFactor = 1;
            rhythm2Block.flow([9, 0.1], logo, turtleIndex, "blkRuler2");
            expect(activity.textMsg).not.toHaveBeenCalled();

            // Differing scaled duration triggers polyphonic rhythm warning
            tur.singer.beatFactor = 2 / 3;
            rhythm2Block.flow([2, 0.25], logo, turtleIndex, "blkRuler3");
            expect(activity.textMsg).toHaveBeenCalledWith("polyphonic rhythm");
        });
    });

    describe("SixtyFourthNoteBlock", () => {
        it("should be defined and have displayName containing '1/64 note'", () => {
            const sixtyFourthNoteBlock = DummyFlowBlock.createdBlocks["sixtyfourthNote"];
            expect(sixtyFourthNoteBlock).toBeDefined();
            expect(sixtyFourthNoteBlock.displayName).toContain("1/64 note");
        });
    });

    describe("ThirtySecondNoteBlock", () => {
        it("should be defined and have a macro function", () => {
            const thirtySecondNoteBlock = DummyFlowBlock.createdBlocks["thirtysecondNote"];
            expect(thirtySecondNoteBlock).toBeDefined();
            expect(typeof thirtySecondNoteBlock.macro).toEqual("function");
        });
    });

    describe("SixteenthNoteBlock", () => {
        it("should be defined", () => {
            const sixteenthNoteBlock = DummyFlowBlock.createdBlocks["sixteenthNote"];
            expect(sixteenthNoteBlock).toBeDefined();
        });
    });

    describe("EighthNoteBlock", () => {
        it("should be defined", () => {
            const eighthNoteBlock = DummyFlowBlock.createdBlocks["eighthNote"];
            expect(eighthNoteBlock).toBeDefined();
        });
    });

    describe("QuarterNoteBlock", () => {
        it("should be defined", () => {
            const quarterNoteBlock = DummyFlowBlock.createdBlocks["quarterNote"];
            expect(quarterNoteBlock).toBeDefined();
        });
    });

    describe("HalfNoteBlock", () => {
        it("should be defined", () => {
            const halfNoteBlock = DummyFlowBlock.createdBlocks["halfNote"];
            expect(halfNoteBlock).toBeDefined();
        });
    });

    describe("WholeNoteBlock", () => {
        it("should be defined", () => {
            const wholeNoteBlock = DummyFlowBlock.createdBlocks["wholeNote"];
            expect(wholeNoteBlock).toBeDefined();
        });
    });

    describe("Tuplet2Block", () => {
        it("should push tuplet parameters and set dispatch in matrix mode", () => {
            logo.inMatrix = true;
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkTuplet2"] = { name: "tuplet2" };
            const tuplet2Block = DummyFlowBlock.createdBlocks["tuplet2"];
            logo.tupletParams = [];
            const ret = tuplet2Block.flow([3, 4, 99], logo, turtleIndex, "blkTuplet2");
            expect(logo.tupletParams.length).toEqual(1);
            expect(ret).toEqual([99, 1]);
            expect(logo.setDispatchBlock).toHaveBeenCalled();
            expect(logo.setTurtleListener).toHaveBeenCalled();
        });
    });

    describe("Tuplet3Block", () => {
        it("should behave like Tuplet2Block and be hidden", () => {
            logo.inMatrix = true;
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkTuplet3"] = { name: "tuplet3" };
            const tuplet3Block = DummyFlowBlock.createdBlocks["tuplet3"];
            logo.tupletParams = [];
            const ret = tuplet3Block.flow([2, 8, 77], logo, turtleIndex, "blkTuplet3");
            expect(logo.tupletParams.length).toEqual(1);
            expect(ret).toEqual([77, 1]);
            expect(tuplet3Block.hidden).toBe(true);
        });
    });

    describe("Tuplet4Block", () => {
        it("should return undefined if second argument is undefined", () => {
            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const ret = tuplet4Block.flow([1, undefined], logo, turtleIndex, "blkTuplet4");
            expect(ret).toBeUndefined();
        });
        it("should call errorMsg and use default when first argument is invalid", () => {
            activity.blocks.blockList["blkTuplet4_invalid"] = { name: "tuplet4" };
            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            tuplet4Block.flow([null, 4], logo, turtleIndex, "blkTuplet4_invalid");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "No input provided",
                "blkTuplet4_invalid"
            );
        });
        it("should process tuplet in non-matrix mode", () => {
            logo.inMatrix = false;
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkTuplet4"] = { name: "tuplet4" };
            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const ret = tuplet4Block.flow([2, 4, 88], logo, turtleIndex, "blkTuplet4");
            expect(logo.tupletParams.length).toBeGreaterThan(0);
            expect(logo.setDispatchBlock).toHaveBeenCalled();
            expect(logo.setTurtleListener).toHaveBeenCalled();
            expect(ret).toEqual([4, 1]);
        });
        it("should not throw ReferenceError for totalBeats when the dispatch listener runs", () => {
            logo.inMatrix = false;
            logo.tupletRhythms = [["notes", 0, 4, 4]];
            logo.tupletParams = [[1, 1]];
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkTuplet4"] = { name: "tuplet4" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            tuplet4Block.flow([2, 4, 88], logo, turtleIndex, "blkTuplet4");

            const listener = logo.setTurtleListener.mock.calls[0][2];

            expect(() => listener()).not.toThrow();
            expect(turtle.doWait).toHaveBeenCalledWith(0);
        });
        it("should isolate tuplet state across concurrent turtles without wiping in-progress data", () => {
            logo.inMatrix = false;
            logo.tuplet = {};
            logo.tupletParams = {};
            logo.tupletRhythms = {};
            logo.addingNotesToTuplet = {};

            const turtle0 = activity.turtles.ithTurtle(0);
            turtle0.singer.beatFactor = 1;
            const turtle1 = activity.turtles.ithTurtle(1);
            turtle1.singer.beatFactor = 1;

            activity.blocks.blockList["blkTuplet4_0"] = { name: "tuplet4" };
            activity.blocks.blockList["blkTuplet4_1"] = { name: "tuplet4" };
            activity.blocks.blockList["blkRhythm0"] = { name: "rhythm2" };
            activity.blocks.blockList["blkRhythm1"] = { name: "rhythm2" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];

            // 1. Turtle 0 enters Tuplet4Block (duration 1/2)
            tuplet4Block.flow([2, 4, 88], logo, 0, "blkTuplet4_0");
            expect(logo.tuplet[0]).toBe(true);
            expect(logo.tupletParams[0]).toEqual([[1, 0.5]]);

            // 2. Turtle 0 runs an internal rhythm block before yielding
            rhythm2Block.flow([2, 8], logo, 0, "blkRhythm0");
            expect(logo.tupletRhythms[0]).toEqual([["notes", 0, 1 / 8, 1 / 8]]);
            expect(logo.addingNotesToTuplet[0]).toBe(true);

            // 3. Turtle 1 enters its own Tuplet4Block concurrently (duration 1/4)
            tuplet4Block.flow([4, 4, 99], logo, 1, "blkTuplet4_1");
            expect(logo.tuplet[1]).toBe(true);
            expect(logo.tupletParams[1]).toEqual([[1, 0.25]]);

            // Assert turtle 0's tuplet state survived turtle 1's entry
            expect(logo.tuplet[0]).toBe(true);
            expect(logo.tupletParams[0]).toEqual([[1, 0.5]]);
            expect(logo.tupletRhythms[0]).toEqual([["notes", 0, 1 / 8, 1 / 8]]);
            expect(logo.addingNotesToTuplet[0]).toBe(true);

            // 4. Turtle 1 runs an internal rhythm block
            rhythm2Block.flow([2, 16], logo, 1, "blkRhythm1");
            expect(logo.tupletRhythms[1]).toEqual([["notes", 0, 1 / 16, 1 / 16]]);
            expect(logo.addingNotesToTuplet[1]).toBe(true);

            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                1 / 8,
                false,
                "blkRhythm0",
                0
            );
            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                1 / 16,
                false,
                "blkRhythm1",
                1
            );

            // 5. Turtle 0's clamp ends and its dispatch listener runs
            const listener0 = logo.setTurtleListener.mock.calls.find(call => call[0] === 0)[2];
            listener0();

            // Turtle 0's state reset, but Turtle 1 is STILL inside its clamp
            expect(logo.tuplet[0]).toBe(false);
            expect(logo.addingNotesToTuplet[0]).toBe(false);
            expect(logo.tuplet[1]).toBe(true);
            expect(logo.addingNotesToTuplet[1]).toBe(true);
            expect(turtle0.doWait).toHaveBeenCalledWith(1.2);

            // 6. Turtle 1 finishes its clamp and its listener runs
            const listener1 = logo.setTurtleListener.mock.calls.find(call => call[0] === 1)[2];
            listener1();

            expect(logo.tuplet[1]).toBe(false);
            expect(logo.addingNotesToTuplet[1]).toBe(false);
            expect(turtle1.doWait).toHaveBeenCalledWith(2.4);
        });
        it("should isolate tuplet state when turtle 1 finishes before turtle 0 (reverse interleaving)", () => {
            logo.inMatrix = false;
            logo.tuplet = {};
            logo.tupletParams = {};
            logo.tupletRhythms = {};
            logo.addingNotesToTuplet = {};

            const turtle0 = activity.turtles.ithTurtle(0);
            turtle0.singer.beatFactor = 1;
            turtle0.doWait.mockClear();
            const turtle1 = activity.turtles.ithTurtle(1);
            turtle1.singer.beatFactor = 1;
            turtle1.doWait.mockClear();

            activity.blocks.blockList["blkTuplet4_0"] = { name: "tuplet4" };
            activity.blocks.blockList["blkTuplet4_1"] = { name: "tuplet4" };
            activity.blocks.blockList["blkRhythm0"] = { name: "rhythm2" };
            activity.blocks.blockList["blkRhythm1"] = { name: "rhythm2" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];

            // Turtle 0 enters Tuplet4Block
            tuplet4Block.flow([2, 4, 88], logo, 0, "blkTuplet4_0");
            rhythm2Block.flow([2, 8], logo, 0, "blkRhythm0");

            // Turtle 1 enters Tuplet4Block
            tuplet4Block.flow([4, 4, 99], logo, 1, "blkTuplet4_1");
            rhythm2Block.flow([2, 16], logo, 1, "blkRhythm1");

            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                1 / 8,
                false,
                "blkRhythm0",
                0
            );
            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                1 / 16,
                false,
                "blkRhythm1",
                1
            );

            // Reverse interleaving: Turtle 1 finishes FIRST
            const listener1 = logo.setTurtleListener.mock.calls.find(call => call[0] === 1)[2];
            listener1();

            // Turtle 1 state reset, but Turtle 0 is STILL inside its clamp
            expect(logo.tuplet[1]).toBe(false);
            expect(logo.addingNotesToTuplet[1]).toBe(false);
            expect(turtle1.doWait).toHaveBeenCalledWith(2.4);
            expect(turtle0.doWait).not.toHaveBeenCalled();

            expect(logo.tuplet[0]).toBe(true);
            expect(logo.addingNotesToTuplet[0]).toBe(true);
            expect(logo.tupletParams[0]).toEqual([[1, 0.5]]);
            expect(logo.tupletRhythms[0]).toEqual([["notes", 0, 1 / 8, 1 / 8]]);

            // Turtle 0 finishes SECOND
            const listener0 = logo.setTurtleListener.mock.calls.find(call => call[0] === 0)[2];
            listener0();

            expect(logo.tuplet[0]).toBe(false);
            expect(logo.addingNotesToTuplet[0]).toBe(false);
            expect(turtle0.doWait).toHaveBeenCalledWith(1.2);
        });
        it("should not duplicate tupletRhythms when rhythm block runs inside LEGO tuplet", () => {
            logo.inLegoWidget = true;
            logo.inMatrix = false;
            logo.tuplet = {};
            logo.tupletParams = {};
            logo.tupletRhythms = {};
            logo.addingNotesToTuplet = {};

            const turtle0 = activity.turtles.ithTurtle(0);
            turtle0.singer.beatFactor = 1;
            turtle0.doWait.mockClear();

            activity.blocks.blockList["blkTuplet4_lego"] = { name: "tuplet4" };
            activity.blocks.blockList["blkRhythm_lego"] = { name: "rhythm2" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const rhythm2Block = DummyFlowBlock.createdBlocks["rhythm2"];

            tuplet4Block.flow([2, 4, 88], logo, 0, "blkTuplet4_lego");
            rhythm2Block.flow([2, 8], logo, 0, "blkRhythm_lego");

            // Verify only two entries are recorded, without duplicate note values
            expect(logo.tupletRhythms[0]).toEqual([["notes", 0, 1 / 8, 1 / 8]]);

            const listener = logo.setTurtleListener.mock.calls.find(call => call[0] === 0)[2];
            listener();

            // Duration is computed correctly from two note values (1.2 beats, not duplicated/distorted)
            expect(turtle0.doWait).toHaveBeenCalledWith(1.2);
            expect(logo.tuplet[0]).toBe(false);
            expect(logo.addingNotesToTuplet[0]).toBe(false);
        });
        it("should record tupletRhythms when STupletBlock runs inside LEGO tuplet", () => {
            logo.inLegoWidget = true;
            logo.inMatrix = false;
            logo.tuplet = {};
            logo.tupletParams = {};
            logo.tupletRhythms = {};
            logo.addingNotesToTuplet = {};

            const turtle0 = activity.turtles.ithTurtle(0);
            turtle0.singer.beatFactor = 1;
            turtle0.doWait.mockClear();
            Singer.processNote.mockClear();

            // Simulate Singer.processNote accumulation for STupletBlock in LEGO tuplet
            Singer.processNote.mockImplementation((act, beat, flag, blk, turtle, callback) => {
                const rhythms = act.logo.tupletRhythms[turtle];
                if (rhythms && rhythms.length > 0) {
                    rhythms[rhythms.length - 1].push(beat);
                }
                if (callback) callback();
            });

            activity.blocks.blockList["blkTuplet4_lego"] = { name: "tuplet4" };
            activity.blocks.blockList["blkSTuplet_lego"] = { name: "stuplet" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            tuplet4Block.flow([2, 4, 88], logo, 0, "blkTuplet4_lego");
            stupletBlock.flow([3, 0.5], logo, 0, "blkSTuplet_lego");

            // arg0 = 3 notes, arg1 = 0.5 => noteBeatValue = (1 / 0.5) * 1 = 2
            expect(logo.tupletRhythms[0]).toEqual([["notes", 0, 2, 2, 2]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                2,
                false,
                "blkSTuplet_lego",
                0
            );

            const listener = logo.setTurtleListener.mock.calls.find(call => call[0] === 0)[2];
            listener();

            // Total wait: 3 notes of beatValue 0.8 -> totalBeats (2.4) - last beatValue (0.8) = 1.6
            expect(turtle0.doWait).toHaveBeenCalledWith(1.6);
            expect(logo.tuplet[0]).toBe(false);
            expect(logo.addingNotesToTuplet[0]).toBe(false);

            // Restore default mock
            Singer.processNote.mockImplementation((act, beat, flag, blk, turtle, callback) => {
                if (callback) callback();
            });
        });
        it("should not square beatFactor for STupletBlock inside LEGO tuplet with non-default beatFactor", () => {
            logo.inLegoWidget = true;
            logo.inMatrix = false;
            logo.tuplet = {};
            logo.tupletParams = {};
            logo.tupletRhythms = {};
            logo.addingNotesToTuplet = {};

            const turtle0 = activity.turtles.ithTurtle(0);
            turtle0.singer.beatFactor = 2;
            turtle0.doWait.mockClear();
            Singer.processNote.mockClear();

            Singer.processNote.mockImplementation((act, beat, flag, blk, turtle, callback) => {
                const rhythms = act.logo.tupletRhythms[turtle];
                if (rhythms && rhythms.length > 0) {
                    rhythms[rhythms.length - 1].push(beat);
                }
                if (callback) callback();
            });

            activity.blocks.blockList["blkTuplet4_lego2"] = { name: "tuplet4" };
            activity.blocks.blockList["blkSTuplet_lego2"] = { name: "stuplet" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            tuplet4Block.flow([2, 4, 88], logo, 0, "blkTuplet4_lego2");
            stupletBlock.flow([3, 0.5], logo, 0, "blkSTuplet_lego2");

            // arg0 = 3 notes, arg1 = 0.5, beatFactor = 2 => noteBeatValue = (1 / 0.5) * 2 = 4
            // STupletBlock passes 4 to Singer.processNote; it should not be multiplied by beatFactor again
            expect(logo.tupletRhythms[0]).toEqual([["notes", 0, 4, 4, 4]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                4,
                false,
                "blkSTuplet_lego2",
                0
            );

            const listener = logo.setTurtleListener.mock.calls.find(call => call[0] === 0)[2];
            listener();

            // Total wait: 3 notes of beatValue 0.4 -> totalBeats (1.2) - last beatValue (0.4) = 0.8
            expect(turtle0.doWait).toHaveBeenCalledWith(0.8);
            expect(logo.tuplet[0]).toBe(false);
            expect(logo.addingNotesToTuplet[0]).toBe(false);

            // Restore default mock and beatFactor
            turtle0.singer.beatFactor = 1;
            Singer.processNote.mockImplementation((act, beat, flag, blk, turtle, callback) => {
                if (callback) callback();
            });
        });
        it("should handle legacy non-object tuplet state on flow and dispatch listener", () => {
            logo.inMatrix = false;
            logo.tuplet = false;
            logo.addingNotesToTuplet = false;
            logo.tupletParams = [];
            logo.tupletRhythms = [["notes", 0, 4, 4]];
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkTuplet4_legacy"] = { name: "tuplet4" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            tuplet4Block.flow([2, 4, 88], logo, turtleIndex, "blkTuplet4_legacy");

            expect(logo.tuplet).toBe(true);
            expect(logo.addingNotesToTuplet).toBe(false);
            expect(logo.tupletParams.length).toBe(1);

            const lastCall =
                logo.setTurtleListener.mock.calls[logo.setTurtleListener.mock.calls.length - 1];
            const listener = lastCall[2];
            listener();

            expect(turtle.doWait).toHaveBeenCalledWith(0);
            expect(logo.tuplet).toBe(false);
            expect(logo.addingNotesToTuplet).toBe(false);
        });
        it("should handle empty tuplet clamp without producing NaN in doWait", () => {
            logo.inMatrix = false;
            logo.tuplet = {};
            logo.tupletParams = {};
            logo.tupletRhythms = {};
            logo.addingNotesToTuplet = {};

            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            turtle.doWait.mockClear();
            activity.blocks.blockList["blkTuplet4_empty"] = { name: "tuplet4" };

            const tuplet4Block = DummyFlowBlock.createdBlocks["tuplet4"];
            tuplet4Block.flow([2, 4, 88], logo, turtleIndex, "blkTuplet4_empty");

            const lastCall =
                logo.setTurtleListener.mock.calls[logo.setTurtleListener.mock.calls.length - 1];
            const listener = lastCall[2];
            listener();

            expect(turtle.doWait).toHaveBeenCalledWith(0);
            expect(logo.tuplet[turtleIndex]).toBe(false);
            expect(logo.addingNotesToTuplet[turtleIndex]).toBe(false);
        });
    });

    describe("SeptupletBlock", () => {
        it("should be defined and have a macro function", () => {
            const septupletBlock = DummyFlowBlock.createdBlocks["stuplet7"];
            expect(septupletBlock).toBeDefined();
            expect(typeof septupletBlock.macro).toEqual("function");
        });
    });

    describe("QuintupletBlock", () => {
        it("should be defined and have a macro function", () => {
            const quintupletBlock = DummyFlowBlock.createdBlocks["stuplet5"];
            expect(quintupletBlock).toBeDefined();
            expect(typeof quintupletBlock.macro).toEqual("function");
        });
    });

    describe("TripletBlock", () => {
        it("should be defined and have a macro function", () => {
            const tripletBlock = DummyFlowBlock.createdBlocks["stuplet3"];
            expect(tripletBlock).toBeDefined();
            expect(typeof tripletBlock.macro).toEqual("function");
        });
    });

    describe("STupletBlock", () => {
        it("should call errorMsg and use defaults for invalid arguments", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { connections: [null, null] };
            stupletBlock.flow([null, null], logo, turtleIndex, "blkSTuplet");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkSTuplet");
        });
        it("should process a simple tuplet flow in matrix mode", () => {
            logo.inMatrix = true;
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            logo.tupletRhythms = [];
            const ret = stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");
            expect(logo.tupletRhythms.length).toBeGreaterThan(0);
            expect(ret).toBeUndefined();
        });

        it("plays its notes now and does not wait in a counting run", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            logo._timerManager = new ManagedTimer();
            logo._exportingNotation = false;
            const tur = activity.turtles.ithTurtle(turtleIndex);
            tur.singer.justCounting = [true];
            tur.singer.suppressOutput = true;

            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo._timerManager.activeTimeoutCount).toBe(0);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
            expect(tur.singer.inNoteBlock).not.toContain("blkSTuplet");
            expect(tur.doWait).not.toHaveBeenCalled();
        });

        it("caps oversized note counts before scheduling notes", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            logo._timerManager = new ManagedTimer();

            stupletBlock.flow([129, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Maximum number of notes is 128.",
                "blkSTuplet"
            );
            expect(logo._timerManager.activeTimeoutCount).toBe(128);
            logo._timerManager.clearAll();
        });

        it("stages its notes before the next block runs in a notation export", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            logo._timerManager = new ManagedTimer();
            logo._exportingNotation = true;

            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo._timerManager.activeTimeoutCount).toBe(0);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
            expect(activity.turtles.ithTurtle(turtleIndex).singer.inNoteBlock).not.toContain(
                "blkSTuplet"
            );
        });

        it("shows a clear message for a note count below 1", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };

            for (const tooSmall of [0, -1, 0.5]) {
                activity.errorMsg.mockClear();
                logo._timerManager = new ManagedTimer();
                stupletBlock.flow([tooSmall, 0.5], logo, turtleIndex, "blkSTuplet");

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Number of notes must be at least 1.",
                    "blkSTuplet"
                );
                expect(activity.errorMsg).not.toHaveBeenCalledWith(
                    "No input provided",
                    "blkSTuplet"
                );
                expect(logo._timerManager.activeTimeoutCount).toBe(3);
                logo._timerManager.clearAll();
            }
        });

        it("shows a clear message for a note value of 0 or less", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };

            for (const tooSmall of [0, -0.5]) {
                activity.errorMsg.mockClear();
                logo._timerManager = new ManagedTimer();
                stupletBlock.flow([3, tooSmall], logo, turtleIndex, "blkSTuplet");

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Note value must be greater than 0.",
                    "blkSTuplet"
                );
                expect(activity.errorMsg).not.toHaveBeenCalledWith(
                    "No input provided",
                    "blkSTuplet"
                );
                logo._timerManager.clearAll();
            }
        });

        it("shows the missing-input message for a NaN or Infinity note value", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };

            for (const notFinite of [NaN, Infinity, -Infinity]) {
                activity.errorMsg.mockClear();
                logo._timerManager = new ManagedTimer();
                stupletBlock.flow([3, notFinite], logo, turtleIndex, "blkSTuplet");

                expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkSTuplet");
                logo._timerManager.clearAll();
            }
        });

        it("accepts the maximum note count", () => {
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            logo._timerManager = new ManagedTimer();

            stupletBlock.flow([128, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(logo._timerManager.activeTimeoutCount).toBe(128);
            logo._timerManager.clearAll();
        });

        it("should process a simple tuplet inside a tuplet clamp (isTuplet is true) with per-turtle state", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = { [turtleIndex]: true };
            logo.addingNotesToTuplet = { [turtleIndex]: false };
            logo.tupletRhythms = { [turtleIndex]: [] };
            logo.tupletParams = { [turtleIndex]: [] };

            Singer.processNote.mockClear();
            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo.addingNotesToTuplet[turtleIndex]).toBe(true);
            expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0, 6, 6, 6]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
        });

        it("should process a simple tuplet inside a tuplet clamp when already adding notes", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = { [turtleIndex]: true };
            logo.addingNotesToTuplet = { [turtleIndex]: true };
            logo.tupletRhythms = { [turtleIndex]: [["notes", 0]] };
            logo.tupletParams = { [turtleIndex]: [] };

            Singer.processNote.mockClear();
            stupletBlock.flow([2, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0, 4, 4]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(2);
        });

        it("should process a simple tuplet inside a tuplet clamp with legacy non-object state", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = true;
            logo.addingNotesToTuplet = false;
            logo.tupletRhythms = [];
            logo.tupletParams = [];

            Singer.processNote.mockClear();
            stupletBlock.flow([2, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo.addingNotesToTuplet).toBe(true);
            expect(logo.tupletRhythms).toEqual([["notes", 0, 4, 4]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(2);
        });

        it("should process a simple tuplet in matrix mode with per-turtle state", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = { [turtleIndex]: false };
            logo.tupletParams = { [turtleIndex]: [] };
            logo.tupletRhythms = { [turtleIndex]: [] };

            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo.tupletParams[turtleIndex].length).toBe(1);
            expect(logo.tupletRhythms[turtleIndex][0][0]).toBe("simple");
        });

        it("assigns distinct tupletParams indices across multiple simple tuplets in matrix mode", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = { [turtleIndex]: false };
            logo.tupletParams = { [turtleIndex]: [] };
            logo.tupletRhythms = { [turtleIndex]: [] };

            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");
            stupletBlock.flow([5, 0.25], logo, turtleIndex, "blkSTuplet");

            expect(logo.tupletParams[turtleIndex]).toEqual([
                [1, 2],
                [1, 4]
            ]);
            expect(logo.tupletRhythms[turtleIndex]).toEqual([
                ["simple", 0, 2, 2, 2],
                ["simple", 1, 4, 4, 4, 4, 4]
            ]);
        });

        it("assigns distinct tupletParams indices in matrix mode with legacy array state", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = false;
            logo.tupletParams = [];
            logo.tupletRhythms = [];

            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");
            stupletBlock.flow([5, 0.25], logo, turtleIndex, "blkSTuplet");

            expect(logo.tupletParams).toEqual([
                [1, 2],
                [1, 4]
            ]);
            expect(logo.tupletRhythms).toEqual([
                ["simple", 0, 2, 2, 2],
                ["simple", 1, 4, 4, 4, 4, 4]
            ]);
        });

        it("uses the active tupletParams index when inside a subsequent tuplet clamp", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = true;
            logo.tuplet = { [turtleIndex]: true };
            logo.addingNotesToTuplet = { [turtleIndex]: false };
            logo.tupletParams = {
                [turtleIndex]: [
                    [1, 2],
                    [1, 4]
                ]
            };
            logo.tupletRhythms = { [turtleIndex]: [] };

            Singer.processNote.mockClear();
            stupletBlock.flow([2, 0.25], logo, turtleIndex, "blkSTuplet");

            expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 1, 8, 8]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(2);
        });

        it("works inside tuplet4 outside PhraseMaker and records finite beat values", () => {
            jest.useFakeTimers();
            try {
                const turtle = activity.turtles.ithTurtle(turtleIndex);
                turtle.singer.beatFactor = 1;
                turtle.singer.noteDrums = {};
                const recordedBeats = [];
                Singer.processNote = jest.fn((act, beat, flag, blk, tur, callback) => {
                    recordedBeats.push(beat);
                    if (callback) callback();
                });

                logo.inLegoWidget = false;
                logo.inMatrix = false;
                logo.phraseMaker = null;
                logo.tuplet = {};
                logo.tupletParams = {};
                logo.tupletRhythms = {};
                logo.addingNotesToTuplet = {};
                logo.setTurtleListener.mockClear();

                activity.blocks.blockList["blkTuplet4"] = { name: "tuplet4", connections: [] };
                activity.blocks.blockList["blkSTuplet"] = { name: "stuplet", connections: [] };
                activity.blocks.blockList["blkRhythm2"] = { name: "rhythm2", connections: [] };

                DummyFlowBlock.createdBlocks["tuplet4"].flow(
                    [0.5, 88],
                    logo,
                    turtleIndex,
                    "blkTuplet4"
                );
                DummyFlowBlock.createdBlocks["stuplet"].flow(
                    [3, 0.5],
                    logo,
                    turtleIndex,
                    "blkSTuplet"
                );
                expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0, 6, 6, 6]]);

                DummyFlowBlock.createdBlocks["rhythm2"].flow(
                    [1, 0.5],
                    logo,
                    turtleIndex,
                    "blkRhythm2"
                );
                expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0, 6, 6, 6, 2]]);

                recordedBeats.length = 0;
                const listener = logo.setTurtleListener.mock.calls.find(
                    c => c[0] === turtleIndex
                )[2];
                listener();
                jest.runAllTimers();

                // triplet(1/2) and single 1/2 note share tuplet4(1/2) -> 3x 1/12 + 1x 1/4 = 1/2
                expect(recordedBeats).toEqual([12, 12, 12, 4]);
            } finally {
                jest.useRealTimers();
            }
        });

        it("records each nested STupletBlock beat once across Phrase Maker, LEGO, and standalone modes", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet", connections: [] };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];
            const addColBlock = jest.fn();

            const resetTuplet = () => {
                logo.tuplet = { [turtleIndex]: true };
                logo.tupletParams = { [turtleIndex]: [[1, 0.5]] };
                logo.tupletRhythms = { [turtleIndex]: [] };
                logo.addingNotesToTuplet = { [turtleIndex]: false };
                Singer.processNote.mockClear();
                addColBlock.mockClear();
            };

            // 1. Phrase Maker mode
            logo.inMatrix = true;
            logo.inLegoWidget = false;
            logo.phraseMaker = { addColBlock };
            resetTuplet();
            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");
            expect(addColBlock).toHaveBeenCalledWith("blkSTuplet", 3);
            expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0, 6, 6, 6]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);

            // 2. Switch to LEGO widget mode (Singer.processNote owns appending beats)
            logo.inMatrix = false;
            logo.inLegoWidget = true;
            logo.phraseMaker = null;
            resetTuplet();
            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");
            expect(addColBlock).not.toHaveBeenCalled();
            expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);

            // 3. Switch back outside both widgets with no phraseMaker
            logo.inMatrix = false;
            logo.inLegoWidget = false;
            logo.phraseMaker = null;
            resetTuplet();
            stupletBlock.flow([3, 0.5], logo, turtleIndex, "blkSTuplet");
            expect(addColBlock).not.toHaveBeenCalled();
            expect(logo.tupletRhythms[turtleIndex]).toEqual([["notes", 0, 6, 6, 6]]);
            expect(Singer.processNote).toHaveBeenCalledTimes(3);
        });

        it("should process a simple tuplet outside matrix and outside tuplet clamp", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.beatFactor = 1;
            turtle.singer.drumStyle = ["customDrum"];
            activity.blocks.blockList["blkSTuplet"] = { name: "stuplet" };
            const stupletBlock = DummyFlowBlock.createdBlocks["stuplet"];

            logo.inMatrix = false;
            logo.tuplet = { [turtleIndex]: false };

            stupletBlock.flow([2, 0.5], logo, turtleIndex, "blkSTuplet");

            expect(logo.clearNoteParams).toHaveBeenCalledWith(turtle, "blkSTuplet", ["customDrum"]);
            expect(turtle.doWait).toHaveBeenCalledWith(0.3);
        });

        it("does not remove unrelated inNoteBlock entries if cleanup runs after blk was cleared", () => {
            jest.useFakeTimers();
            try {
                const turtle = activity.turtles.ithTurtle(turtleIndex);
                turtle.singer.beatFactor = 1;
                turtle.singer.noteDrums = {};
                const callbacks = [];
                Singer.processNote = jest.fn((act, beat, flag, blk, tur, callback) => {
                    if (callback) callbacks.push(callback);
                });
                logo.inMatrix = false;
                logo.tuplet = { [turtleIndex]: false };
                logo.inRhythmRuler = false;

                for (const [blockName, args, blkId] of [
                    ["rhythm", [2, 0.5], "blkRhythm"],
                    ["stuplet", [2, 0.5], "blkSTuplet"]
                ]) {
                    callbacks.length = 0;
                    activity.blocks.blockList[blkId] = { name: blockName, connections: [] };
                    DummyFlowBlock.createdBlocks[blockName].flow(args, logo, turtleIndex, blkId);
                    jest.runAllTimers();
                    expect(callbacks.length).toBeGreaterThan(0);

                    turtle.singer.inNoteBlock = ["activeOtherBlock"];
                    callbacks[callbacks.length - 1]();
                    expect(turtle.singer.inNoteBlock).toEqual(["activeOtherBlock"]);
                }

                // Cover Tuplet4Block listener path
                callbacks.length = 0;
                logo.setTurtleListener.mockClear();
                logo.tuplet = {};
                logo.tupletParams = {};
                logo.tupletRhythms = {};
                logo.addingNotesToTuplet = {};
                activity.blocks.blockList["blkTuplet4"] = { name: "tuplet4", connections: [] };
                activity.blocks.blockList["blkRhythmInT"] = { name: "rhythm2", connections: [] };
                DummyFlowBlock.createdBlocks["tuplet4"].flow(
                    [2, 4, 88],
                    logo,
                    turtleIndex,
                    "blkTuplet4"
                );
                DummyFlowBlock.createdBlocks["rhythm2"].flow(
                    [2, 8],
                    logo,
                    turtleIndex,
                    "blkRhythmInT"
                );
                const listener = logo.setTurtleListener.mock.calls.find(
                    c => c[0] === turtleIndex
                )[2];
                listener();
                jest.runAllTimers();
                expect(callbacks.length).toBeGreaterThan(0);

                turtle.singer.inNoteBlock = ["activeOtherBlock"];
                callbacks[callbacks.length - 1]();
                expect(turtle.singer.inNoteBlock).toEqual(["activeOtherBlock"]);
            } finally {
                jest.useRealTimers();
            }
        });
    });
});
