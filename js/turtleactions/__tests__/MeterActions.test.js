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

const setupMeterActions = require("../MeterActions");
const { getMeasurePosition, getMeterAnchor } = require("../../utils/musicutils-rhythm");

describe("setupMeterActions", () => {
    let activity;
    let targetTurtle;

    beforeAll(() => {
        global.Singer = {
            MeterActions: {},
            RhythmActions: {
                getNoteValue: jest.fn(() => 1)
            }
        };
        global.TONEBPM = 240;
        global.getMeasurePosition = getMeasurePosition;
        global.getMeterAnchor = getMeterAnchor;
        global.Queue = jest.fn((action, duration, blk) => ({ action, duration, blk }));
        global.last = jest.fn(array => array[array.length - 1]);
        global.clampNumber = require("../../utils/utils-logic").clampNumber;
        global._ = jest.fn(msg => msg);
        global.rationalToFraction = jest.fn(value => [value * 4, 4]);
    });

    beforeEach(() => {
        activity = {
            turtles: {
                ithTurtle: jest.fn(),
                turtleList: [],
                addTurtle: jest.fn(),
                getTurtle: jest.fn(id => targetTurtle),
                getTurtleCount: jest.fn(() => 1)
            },
            blocks: {
                blockList: { 1: {} }
            },
            logo: {
                actions: { testAction: "testAction" },
                setDispatchBlock: jest.fn(),
                setTurtleListener: jest.fn(),
                initTurtle: jest.fn(),
                prepSynths: jest.fn(),
                runFromBlockNow: jest.fn(),
                stopTurtle: false,
                _timerManager: {
                    clearInterval: jest.fn(() => true),
                    setGuardedInterval: jest.fn(() => "guarded-id")
                },
                notation: {
                    notationMeter: jest.fn(),
                    notationPickup: jest.fn()
                }
            },
            errorMsg: jest.fn(),
            stage: {
                dispatchEvent: jest.fn()
            }
        };

        targetTurtle = {
            id: 0,
            singer: {
                beatsPerMeasure: 0,
                noteValuePerBeat: 0,
                beatList: [],
                factorList: [],
                defaultStrongBeats: false,
                bpm: [],
                notesPlayed: [0, 1],
                pickup: 0,
                drift: 0
            },
            queue: [],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: []
        };

        activity.turtles.ithTurtle.mockReturnValue(targetTurtle);
        setupMeterActions(activity);
    });

    it("should set the meter correctly", () => {
        Singer.MeterActions.setMeter(4, 4, 0);
        expect(targetTurtle.singer.beatsPerMeasure).toBe(4);
        expect(targetTurtle.singer.noteValuePerBeat).toBe(1 / 4);
        expect(activity.logo.notation.notationMeter).toHaveBeenCalledWith(0, 4, 1 / 4);
    });

    it("defaults fractional beat counts instead of creating fractional meters", () => {
        Singer.MeterActions.setMeter(3.5, 1 / 4, 0);
        expect(targetTurtle.singer.beatsPerMeasure).toBe(4);
        expect(activity.logo.notation.notationMeter).toHaveBeenCalledWith(0, 4, 4);
    });

    it("falls back to the default meter for a huge beat count", () => {
        // A power block can produce 1e308, which is finite; the Rhythm
        // Ruler would then loop once per beat and hang the tab. Counts
        // above the meter wheel's cap of 16 get the default meter.
        Singer.MeterActions.setMeter(1e308, 1 / 4, 0);
        expect(targetTurtle.singer.beatsPerMeasure).toBe(4);
    });

    it("accepts a beat count of 16 but defaults above it", () => {
        Singer.MeterActions.setMeter(16, 1 / 4, 0);
        expect(targetTurtle.singer.beatsPerMeasure).toBe(16);
        Singer.MeterActions.setMeter(17, 1 / 4, 0);
        expect(targetTurtle.singer.beatsPerMeasure).toBe(4);
    });

    it("keeps ordinary beat counts unchanged", () => {
        Singer.MeterActions.setMeter(7, 1 / 4, 0);
        expect(targetTurtle.singer.beatsPerMeasure).toBe(7);
    });

    it("falls back to 4 when the note value is too small to invert", () => {
        // 1 / 5e-324 overflows to Infinity, which would poison every
        // measure-duration computation downstream.
        Singer.MeterActions.setMeter(4, 5e-324, 0);
        expect(targetTurtle.singer.noteValuePerBeat).toBe(4);
    });

    test.each([
        [5, 6],
        [7, 6],
        [10, 12]
    ])("getNotesPlayed returns a whole number after %i notes of value 1/%i", (count, value) => {
        targetTurtle.singer.notesPlayed = [count, value];
        expect(Singer.MeterActions.getNotesPlayed(1 / value, 0)).toBe(count);
    });

    describe("default strong beats for various time signatures", () => {
        test.each([
            [4, 1 / 4, [1, 3]],
            [2, 1 / 4, [1]],
            [3, 1 / 4, [1]],
            [6, 1 / 8, [1, 4]]
        ])("should set default strong beats for %i/%f time", (beats, noteValue, expectedBeats) => {
            targetTurtle.singer.beatList = [];
            Singer.MeterActions.setMeter(beats, noteValue, 0);
            expectedBeats.forEach(b => expect(targetTurtle.singer.beatList).toContain(b));
            expect(targetTurtle.singer.defaultStrongBeats).toBe(true);
        });
    });

    it("should handle non-standard time signatures without adding default beats", () => {
        targetTurtle.singer.beatList = [];
        Singer.MeterActions.setMeter(5, 1 / 4, 0);
        expect(targetTurtle.singer.beatList.length).toBe(0);
        expect(targetTurtle.singer.defaultStrongBeats).toBe(false);
    });

    describe("strong beats chosen with on strong beat", () => {
        beforeEach(() => {
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            Singer.MeterActions.onStrongBeatDo(2, "testAction", false, null, 0, 1);
            Singer.MeterActions.onWeakBeatDo("testAction", false, null, 0, 1);
        });

        it("replace the default strong beats", () => {
            expect(targetTurtle.singer.beatList).toEqual([2, "offbeat"]);
        });

        it("survive later meter changes", () => {
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            expect(targetTurtle.singer.beatList).toEqual([2, "offbeat"]);
            expect(targetTurtle.singer.defaultStrongBeats).toBe(false);
        });

        it("survive a change to a meter with different defaults", () => {
            Singer.MeterActions.setMeter(6, 1 / 8, 0);
            expect(targetTurtle.singer.beatList).toEqual([2, "offbeat"]);
        });
    });

    describe("weak beat chosen with on weak beat alone", () => {
        beforeEach(() => {
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            Singer.MeterActions.onWeakBeatDo("testAction", false, null, 0, 1);
        });

        // Weak beats are determined by exclusion from beatList (beatValue > 1 and
        // !beatList.includes(beatValue)), so default strong beats must return for
        // the new meter to distinguish strong beats from weak beats.
        it("restores default strong beats for the new meter while preserving offbeat", () => {
            Singer.MeterActions.setMeter(6, 1 / 8, 0);
            expect(targetTurtle.singer.beatList).toEqual(["offbeat", 1, 4]);
            expect(targetTurtle.singer.defaultStrongBeats).toBe(true);
        });

        it("restores default strong beats across multiple meter changes", () => {
            Singer.MeterActions.setMeter(6, 1 / 8, 0);
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            expect(targetTurtle.singer.beatList).toEqual(["offbeat", 1, 3]);
            expect(targetTurtle.singer.defaultStrongBeats).toBe(true);
        });
    });

    it("keeps a strong beat past the end of the measure from bringing the defaults back", () => {
        Singer.MeterActions.setMeter(4, 1 / 4, 0);
        Singer.MeterActions.onStrongBeatDo(9, "testAction", false, null, 0, 1);
        Singer.MeterActions.setMeter(4, 1 / 4, 0);
        expect(targetTurtle.singer.factorList).toEqual([9]);
        expect(targetTurtle.singer.beatList).toEqual([]);
    });

    it("should not clear manually-set beats when defaultStrongBeats is false", () => {
        targetTurtle.singer.beatList = [2, 5];
        targetTurtle.singer.defaultStrongBeats = false;
        Singer.MeterActions.setMeter(7, 1 / 4, 0);
        expect(targetTurtle.singer.beatList).toEqual([2, 5]);
    });

    describe("time signatures that only partially match a default pattern", () => {
        test.each([
            [4, 1 / 8, "4/4 pattern needs noteValuePerBeat===4, not just beatsPerMeasure===4"],
            [2, 1 / 8, "4/2 pattern needs noteValuePerBeat===4, not just beatsPerMeasure===2"],
            [3, 1 / 8, "4/3 pattern needs noteValuePerBeat===4, not just beatsPerMeasure===3"],
            [5, 1 / 8, "8/6 pattern needs beatsPerMeasure===6, not just noteValuePerBeat===8"],
            [6, 1 / 4, "8/6 pattern needs noteValuePerBeat===8, not just beatsPerMeasure===6"]
        ])("should not set default strong beats: %s", (beats, noteValue) => {
            targetTurtle.singer.beatList = [];
            Singer.MeterActions.setMeter(beats, noteValue, 0);
            expect(targetTurtle.singer.beatList.length).toBe(0);
            expect(targetTurtle.singer.defaultStrongBeats).toBe(false);
        });
    });

    describe("setPickup", () => {
        test.each([
            [2, 0, 2, true],
            [-2, 0, 0, false]
        ])("setPickup(%i, %i) should result in pickup %i", (pickup, blk, expected, valid) => {
            Singer.MeterActions.setPickup(pickup, blk);
            expect(targetTurtle.singer.pickup).toBe(expected);
            if (valid) {
                expect(activity.logo.notation.notationPickup).toHaveBeenCalledWith(blk, pickup);
            }
        });
    });

    describe("BPM settings", () => {
        test.each([
            [120, 0.25, [], 120, undefined],
            [10, 0.25, ["1/4 beats per minute must be greater than 30"], 30, 1],
            [5000, 0.25, ["maximum 1/4 beats per minute is 1000"], 1000, 1],
            [30, 0.25, [], 30, undefined],
            [1000, 0.25, [], 1000, undefined]
        ])("setBPM(%i) should handle %s range", (bpm, factor, errors, expected, errBlk) => {
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(bpm, factor, 0, errBlk);
            if (errors.length) {
                errors.forEach(msg => expect(activity.errorMsg).toHaveBeenCalledWith(msg, errBlk));
            } else {
                expect(activity.errorMsg).not.toHaveBeenCalled();
            }
            expect(targetTurtle.singer.bpm).toContain(expected);
        });

        test("rounds floating-point precision leakage in lower bound error message", () => {
            rationalToFraction.mockReturnValueOnce([3, 11]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(10, 3 / 11, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "3/11 beats per minute must be greater than 27.5",
                1
            );
        });

        test("rounds floating-point precision leakage in upper bound error message", () => {
            rationalToFraction.mockReturnValueOnce([3, 10]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(5000, 0.3, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "maximum 3/10 beats per minute is 833.33",
                1
            );
        });

        test("formats fractional thresholds correctly for 1/3 and 2/3 beat values", () => {
            rationalToFraction.mockReturnValueOnce([1, 3]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(20, 1 / 3, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "1/3 beats per minute must be greater than 22.5",
                1
            );

            rationalToFraction.mockReturnValueOnce([1, 3]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(800, 1 / 3, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "maximum 1/3 beats per minute is 750",
                1
            );

            rationalToFraction.mockReturnValueOnce([2, 3]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(10, 2 / 3, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "2/3 beats per minute must be greater than 11.25",
                1
            );

            rationalToFraction.mockReturnValueOnce([2, 3]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(400, 2 / 3, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "maximum 2/3 beats per minute is 375",
                1
            );
        });

        test("does not trigger errors at exact min and max boundaries for fractional beats", () => {
            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(22.5, 1 / 3, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();

            activity.errorMsg.mockClear();
            Singer.MeterActions.setBPM(750, 1 / 3, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        test.each([
            [5000, 0.25, 1000],
            [10, 0.25, 30],
            [120, 0.5, 120],
            [600, 0.5, 500],
            [10, 0.5, 15]
        ])("setBPM(%s, %s) returns the tempo in use, %s, in its beat value", (bpm, beat, used) => {
            expect(Singer.MeterActions.setBPM(bpm, beat, 0, 1)).toBe(used);
        });

        // --- NaN / zero / negative / Infinity guard ---
        // These inputs must be rejected before any arithmetic so that a zero
        // or NaN value never enters singer.bpm and hangs the audio scheduler.
        test.each([
            ["NaN", NaN],
            ["zero", 0],
            ["negative", -60],
            ["Infinity", Infinity],
            ["-Infinity", -Infinity]
        ])("setBPM(%s) shows an error and does not push to bpm", (label, badBpm) => {
            activity.errorMsg.mockClear();
            const bpmBefore = [...targetTurtle.singer.bpm];
            expect(Singer.MeterActions.setBPM(badBpm, 0.25, 0, 1)).toBeNull();
            expect(activity.errorMsg).toHaveBeenCalledWith("BPM must be a positive number.", 1);
            // bpm stack must be unchanged — no bad value was stored
            expect(targetTurtle.singer.bpm).toEqual(bpmBefore);
        });

        test.each([
            ["NaN", NaN],
            ["zero", 0],
            ["negative", -0.5],
            ["Infinity", Infinity],
            ["-Infinity", -Infinity]
        ])(
            "setBPM with bad beatValue (%s) shows an error and does not push to bpm",
            (label, badBeatVal) => {
                activity.errorMsg.mockClear();
                const bpmBefore = [...targetTurtle.singer.bpm];
                expect(Singer.MeterActions.setBPM(120, badBeatVal, 0, 1)).toBeNull();
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Beat value must be a positive number.",
                    1
                );
                expect(targetTurtle.singer.bpm).toEqual(bpmBefore);
            }
        );
    });

    describe("master BPM settings", () => {
        test.each([
            [100, [], 100],
            [500, [], 500],
            [10, ["1/4 beats per minute must be greater than 30"], 30],
            [5000, ["maximum 1/4 beats per minute is 1000"], 1000],
            [30, [], 30],
            [1000, [], 1000]
        ])("setMasterBPM(%i) should result in masterBPM %i", (bpm, errors, expected) => {
            activity.errorMsg.mockClear();
            Singer.MeterActions.setMasterBPM(bpm, 0.25, 1);
            if (errors.length) {
                errors.forEach(msg => expect(activity.errorMsg).toHaveBeenCalledWith(msg, 1));
            } else {
                expect(activity.errorMsg).not.toHaveBeenCalled();
            }
            expect(Singer.masterBPM).toBe(expected);
            if (!errors.length) expect(Singer.defaultBPMFactor).toBe(TONEBPM / expected);
        });

        test("rounds floating-point precision leakage in master BPM lower bound error message", () => {
            rationalToFraction.mockReturnValueOnce([3, 11]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setMasterBPM(10, 3 / 11, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "3/11 beats per minute must be greater than 27.5",
                1
            );
        });

        test("rounds floating-point precision leakage in master BPM upper bound error message", () => {
            rationalToFraction.mockReturnValueOnce([3, 10]);
            activity.errorMsg.mockClear();
            Singer.MeterActions.setMasterBPM(5000, 0.3, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "maximum 3/10 beats per minute is 833.33",
                1
            );
        });

        test.each([
            [5000, 0.25, 1000],
            [10, 0.25, 30],
            [120, 0.5, 120],
            [600, 0.5, 500]
        ])(
            "setMasterBPM(%s, %s) returns the tempo in use, %s, in its beat value",
            (bpm, beat, used) => {
                expect(Singer.MeterActions.setMasterBPM(bpm, beat, 1)).toBe(used);
            }
        );

        test.each([
            ["NaN", NaN],
            ["zero", 0],
            ["negative", -60],
            ["Infinity", Infinity],
            ["-Infinity", -Infinity]
        ])("setMasterBPM(%s) shows an error and does not mutate masterBPM", (label, badBpm) => {
            activity.errorMsg.mockClear();
            const masterBpmBefore = Singer.masterBPM;
            const factorBefore = Singer.defaultBPMFactor;

            expect(Singer.MeterActions.setMasterBPM(badBpm, 0.25, 1)).toBeNull();

            expect(activity.errorMsg).toHaveBeenCalledWith("BPM must be a positive number.", 1);
            expect(Singer.masterBPM).toBe(masterBpmBefore);
            expect(Singer.defaultBPMFactor).toBe(factorBefore);
        });

        test.each([
            ["NaN", NaN],
            ["zero", 0],
            ["negative", -0.25],
            ["Infinity", Infinity],
            ["-Infinity", -Infinity]
        ])(
            "setMasterBPM with bad beatValue (%s) shows an error and does not mutate masterBPM",
            (label, badBeatValue) => {
                activity.errorMsg.mockClear();
                const masterBpmBefore = Singer.masterBPM;
                const factorBefore = Singer.defaultBPMFactor;

                expect(Singer.MeterActions.setMasterBPM(120, badBeatValue, 1)).toBeNull();

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Beat value must be a positive number.",
                    1
                );
                expect(Singer.masterBPM).toBe(masterBpmBefore);
                expect(Singer.defaultBPMFactor).toBe(factorBefore);
            }
        );
    });

    describe("setMeter handles NaN and invalid inputs gracefully", () => {
        test.each([
            ["NaN beatCount", NaN, 1 / 4, 4, 4],
            ["zero beatCount", 0, 1 / 4, 4, 4],
            ["negative beatCount", -3, 1 / 4, 4, 4],
            ["NaN noteValue", 4, NaN, 4, 4],
            ["zero noteValue", 4, 0, 4, 4],
            ["negative noteValue", 4, -4, 4, 4],
            ["both NaN", NaN, NaN, 4, 4]
        ])("should sanitize %s: setMeter(%s, %s)", (desc, beats, noteVal, expBeats, expNoteVal) => {
            Singer.MeterActions.setMeter(beats, noteVal, 0);
            expect(targetTurtle.singer.beatsPerMeasure).toBe(expBeats);
            expect(targetTurtle.singer.noteValuePerBeat).toBe(expNoteVal);
        });
    });

    describe("setPickup handles NaN and non-finite inputs gracefully", () => {
        test.each([
            ["NaN", NaN, 0],
            ["Infinity", Infinity, 0],
            ["-Infinity", -Infinity, 0],
            ["negative", -5, 0],
            ["valid positive", 3, 3]
        ])("setPickup with %s (%s) should result in pickup %i", (label, val, expected) => {
            Singer.MeterActions.setPickup(val, 0);
            expect(targetTurtle.singer.pickup).toBe(expected);
        });
    });

    it("should set a listener for every beat", () => {
        activity.turtles.turtleList = [{ companionTurtle: null }];
        activity.turtles.addTurtle = jest.fn();
        activity.logo.prepSynths = jest.fn();
        targetTurtle.id = 0;

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(activity.turtles.addTurtle).toHaveBeenCalled();
        expect(activity.logo.prepSynths).toHaveBeenCalled();
        expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
            1,
            "__everybeat_1__",
            expect.any(Function)
        );
    });

    it("should reuse a companion turtle at index 0", () => {
        const ownerTurtle = {
            ...targetTurtle,
            id: 1,
            companionTurtle: 0
        };
        const companionTurtle = {
            ...targetTurtle,
            id: 0,
            running: false
        };
        activity.turtles.getTurtle.mockImplementation(id =>
            id === 1 ? ownerTurtle : companionTurtle
        );
        activity.turtles.ithTurtle.mockImplementation(id =>
            id === 1 ? ownerTurtle : companionTurtle
        );
        activity.turtles.getTurtleCount.mockReturnValue(2);

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 1, 1);

        expect(activity.turtles.addTurtle).not.toHaveBeenCalled();
        expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
            0,
            "__everybeat_0__",
            expect.any(Function)
        );
    });

    it("should create a companion when the reference is undefined", () => {
        delete targetTurtle.companionTurtle;

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(activity.turtles.addTurtle).toHaveBeenCalledTimes(1);
        expect(targetTurtle.companionTurtle).toBe(1);
    });

    it("should handle running turtle in onEveryBeatDo listener", () => {
        targetTurtle.id = 0;
        targetTurtle.companionTurtle = 1;

        const companionTurtle = {
            id: 1,
            running: true,
            singer: { bpm: [] },
            queue: [],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: []
        };

        activity.turtles.ithTurtle.mockImplementation(id => {
            return id === 0 ? targetTurtle : companionTurtle;
        });

        global.setInterval = jest.fn(() => 12345);

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(activity.turtles.addTurtle).not.toHaveBeenCalled();
        // Registering invalidates the run that was in flight (queues are
        // reset), so the new block's action starts on its first beat
        // instead of queueing behind that run, and the companion reads
        // as running again.
        expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        expect(companionTurtle.running).toBe(true);
        expect(companionTurtle.queue.length).toBe(0);

        const listenerFunc = activity.logo.setTurtleListener.mock.calls[0][2];
        listenerFunc();

        // While that run is active, later beats queue behind it.
        expect(companionTurtle.queue.length).toBe(1);
        expect(companionTurtle.parentFlowQueue).toContain(1);
    });

    it("should handle non-running turtle in onEveryBeatDo listener", () => {
        targetTurtle.id = 0;
        targetTurtle.companionTurtle = 1;

        const companionTurtle = {
            id: 1,
            running: false,
            singer: { bpm: [] },
            queue: [],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: []
        };

        activity.turtles.ithTurtle.mockImplementation(id => {
            return id === 0 ? targetTurtle : companionTurtle;
        });

        global.setInterval = jest.fn(() => 12345);

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        // The new block's action runs for its first beat, and starting
        // it marks the companion as running.
        expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        expect(companionTurtle.running).toBe(true);

        const listenerFunc = activity.logo.setTurtleListener.mock.calls[0][2];
        listenerFunc();

        // A beat landing while that run is still active queues behind
        // it instead of starting a competing run on the same queue.
        expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        expect(companionTurtle.queue.length).toBe(1);

        // Once the flow ends Logo clears the flag, and the next beat
        // starts a fresh run.
        companionTurtle.running = false;
        listenerFunc();

        expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(2);
        expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
            activity.logo,
            1,
            "testAction",
            false,
            null
        );
    });

    describe("the tempo and key the every-beat action plays in", () => {
        let companionTurtle;
        let listener;

        const setUp = () => {
            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            listener = activity.logo.setTurtleListener.mock.calls[0][2];
        };

        beforeEach(() => {
            targetTurtle.companionTurtle = 1;
            // A mouse at 180 bpm (inside a Beats per minute block) in G major with movable Do.
            Object.assign(targetTurtle.singer, {
                bpm: [100, 180],
                keySignature: "G major",
                movable: true
            });
            // logo.initTurtle() resets the companion to the defaults. runFromBlockNow does
            // not mark it running, so every beat takes the runFromBlockNow path.
            companionTurtle = {
                id: 1,
                running: false,
                singer: { bpm: [], keySignature: "C major", movable: false },
                queue: [],
                parentFlowQueue: [],
                unhighlightQueue: [],
                parameterQueue: []
            };
            activity.turtles.ithTurtle.mockImplementation(id =>
                id === 0 ? targetTurtle : companionTurtle
            );
        });

        it("starts the action with its mouse's tempo, key and movable Do", () => {
            const atStart = [];
            activity.logo.runFromBlockNow.mockImplementation(() => {
                const { bpm, keySignature, movable } = companionTurtle.singer;
                atStart.push({ bpm: [...bpm], keySignature, movable });
            });
            setUp();

            listener();

            expect(atStart).toEqual([{ bpm: [180], keySignature: "G major", movable: true }]);
        });

        it("keeps a key and tempo the action set for itself when the next beat comes", () => {
            setUp();
            listener();
            // The action, still playing, sets its own key and enters a Beats per minute 60.
            companionTurtle.singer.keySignature = "D major";
            companionTurtle.singer.bpm.push(60);

            listener();

            expect(companionTurtle.singer.keySignature).toBe("D major");
            expect(companionTurtle.singer.bpm).toEqual([180, 60]);
        });

        it("puts a new tempo of the mouse under the action's own tempo", () => {
            setUp();
            listener();
            companionTurtle.singer.bpm.push(60);
            targetTurtle.singer.bpm.push(200);

            listener();
            expect(companionTurtle.singer.bpm).toEqual([200, 60]);

            // The action's Beats per minute block ends and pops its own tempo.
            companionTurtle.singer.bpm.pop();
            expect(companionTurtle.singer.bpm).toEqual([200]);
        });

        it("leaves the companion on the master tempo when its mouse has no tempo of its own", () => {
            targetTurtle.singer.bpm = [];
            setUp();

            listener();

            expect(companionTurtle.singer.bpm).toEqual([]);
        });

        it("drops the mouse's tempo from under the action's when the mouse's tempo ends", () => {
            targetTurtle.singer.bpm = [180];
            setUp();
            listener();
            companionTurtle.singer.bpm.push(60);
            // The mouse leaves its Beats per minute block.
            targetTurtle.singer.bpm = [];

            listener();
            expect(companionTurtle.singer.bpm).toEqual([60]);

            // The action's own Beats per minute block ends: back to the master tempo.
            companionTurtle.singer.bpm.pop();
            expect(companionTurtle.singer.bpm).toEqual([]);
        });
    });

    it("should clear existing interval when setting up a new one", () => {
        targetTurtle.companionTurtle = 1;

        const companionTurtle = {
            id: 1,
            interval: 12345,
            singer: { bpm: [] },
            queue: [],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: []
        };

        activity.turtles.ithTurtle.mockImplementation(id => {
            return id === 0 ? targetTurtle : companionTurtle;
        });

        activity.logo._timerManager.clearInterval = jest.fn(() => true);
        activity.logo._timerManager.setGuardedInterval = jest.fn(() => 54321);

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(activity.logo._timerManager.clearInterval).toHaveBeenCalledWith(12345);
        expect(activity.logo._timerManager.setGuardedInterval).toHaveBeenCalled();
    });

    it("should not attempt to clear an interval before one has been set", () => {
        targetTurtle.companionTurtle = 1;

        const companionTurtle = {
            id: 1,
            singer: { bpm: [] },
            queue: [],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: []
        };

        activity.turtles.ithTurtle.mockImplementation(id => {
            return id === 0 ? targetTurtle : companionTurtle;
        });

        global.clearInterval = jest.fn();
        global.setInterval = jest.fn(() => 1);

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(clearInterval).not.toHaveBeenCalled();
    });

    it("should reset the companion turtle's queue-related arrays", () => {
        targetTurtle.companionTurtle = 1;

        const companionTurtle = {
            id: 1,
            singer: { bpm: [] },
            queue: ["stale"],
            parentFlowQueue: ["stale"],
            unhighlightQueue: ["stale"],
            parameterQueue: ["stale"]
        };

        activity.turtles.ithTurtle.mockImplementation(id => {
            return id === 0 ? targetTurtle : companionTurtle;
        });

        global.setInterval = jest.fn(() => 1);

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(companionTurtle.queue).toEqual([]);
        expect(companionTurtle.parentFlowQueue).toEqual([]);
        expect(companionTurtle.unhighlightQueue).toEqual([]);
        expect(companionTurtle.parameterQueue).toEqual([]);
    });

    it("should use ManagedTimer for both clearing the previous interval and scheduling the next", () => {
        targetTurtle.companionTurtle = 1;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.bpm = [];
        Singer.masterBPM = 60;

        const companionTurtle = {
            id: 1,
            interval: 777,
            singer: { bpm: [] },
            queue: [],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: []
        };

        activity.turtles.ithTurtle.mockImplementation(id => {
            return id === 0 ? targetTurtle : companionTurtle;
        });

        activity.logo._timerManager = {
            clearInterval: jest.fn(() => true),
            setGuardedInterval: jest.fn(() => "guarded-id")
        };
        activity.logo.stopTurtle = jest.fn();
        global.clearInterval = jest.fn();

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(activity.logo._timerManager.clearInterval).toHaveBeenCalledWith(777);
        expect(clearInterval).not.toHaveBeenCalled();

        expect(activity.logo._timerManager.setGuardedInterval).toHaveBeenCalledWith(
            expect.any(Function),
            4000,
            expect.any(Function)
        );

        const [tickFn, , abortedFn] = activity.logo._timerManager.setGuardedInterval.mock.calls[0];
        activity.stage.dispatchEvent.mockClear();
        tickFn();
        expect(activity.stage.dispatchEvent).toHaveBeenCalled();
        expect(abortedFn()).toBe(activity.logo.stopTurtle);
        expect(companionTurtle.interval).toBe("guarded-id");
    });

    it("should fall back to masterBPM for the interval duration when no turtle-specific BPM is set", () => {
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.bpm = [];
        Singer.masterBPM = 60;

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

        expect(activity.logo._timerManager.setGuardedInterval).toHaveBeenCalledWith(
            expect.any(Function),
            4000,
            expect.any(Function)
        );
    });

    it("should set a listener for every note", () => {
        Singer.MeterActions.onEveryNoteDo("testAction", false, null, 0, 1);
        expect(activity.logo.setTurtleListener).toHaveBeenCalled();
        expect(targetTurtle.singer.beatList).toContain("everybeat");
    });

    it("should setup listener for strong beat", () => {
        targetTurtle.id = 0;
        targetTurtle.singer.beatsPerMeasure = 4;
        Singer.MeterActions.onStrongBeatDo(1, "testAction", false, null, 0, 1);

        expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
            0,
            "__beat_1_0__",
            expect.any(Function)
        );
        expect(targetTurtle.singer.beatList).toContain(1);
    });

    it("should clear default strong beats when adding custom strong beat", () => {
        targetTurtle.singer.defaultStrongBeats = true;
        targetTurtle.singer.beatList = [1, 3, 5, "everybeat", "offbeat"];
        targetTurtle.singer.beatsPerMeasure = 6;

        Singer.MeterActions.onStrongBeatDo(2, "testAction", false, null, 0, 1);

        expect(targetTurtle.singer.beatList).not.toContain(1);
        expect(targetTurtle.singer.beatList).not.toContain(3);
        expect(targetTurtle.singer.beatList).not.toContain(5);
        expect(targetTurtle.singer.beatList).toContain("everybeat");
        expect(targetTurtle.singer.beatList).toContain("offbeat");
        expect(targetTurtle.singer.beatList).toContain(2);
        expect(targetTurtle.singer.defaultStrongBeats).toBe(false);
    });

    it("should handle beat greater than beatsPerMeasure", () => {
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.factorList = [];

        Singer.MeterActions.onStrongBeatDo(5, "testAction", false, null, 0, 1);

        expect(targetTurtle.singer.factorList).toContain(5);
        expect(targetTurtle.singer.beatList).not.toContain(5);
    });

    it("should treat a beat equal to beatsPerMeasure as within the measure", () => {
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.factorList = [];
        targetTurtle.singer.beatList = [];

        Singer.MeterActions.onStrongBeatDo(4, "testAction", false, null, 0, 1);

        expect(targetTurtle.singer.beatList).toContain(4);
        expect(targetTurtle.singer.factorList).not.toContain(4);
    });

    it("should set up listener for weak beat", () => {
        targetTurtle.id = 0;
        Singer.MeterActions.onWeakBeatDo("testAction", false, null, 0, 1);

        expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
            0,
            "__offbeat_0__",
            expect.any(Function)
        );
        expect(targetTurtle.singer.beatList).toContain("offbeat");
    });

    it("should increment drift counter and set up listener", () => {
        targetTurtle.singer.drift = 0;
        global.clearInterval = jest.fn();

        Singer.MeterActions.setNoClock(0, 1);

        expect(targetTurtle.singer.drift).toBe(1);
        expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_drift_0_1");
        const listenerFunc = activity.logo.setTurtleListener.mock.calls[0][2];
        targetTurtle.singer.drift = 2;
        listenerFunc();
        expect(targetTurtle.singer.drift).toBe(1);
    });

    it("should not decrement drift below zero", () => {
        targetTurtle.singer.drift = 0;

        Singer.MeterActions.setNoClock(0, 1);
        expect(targetTurtle.singer.drift).toBe(1);

        const listenerFunc = activity.logo.setTurtleListener.mock.calls[0][2];
        listenerFunc();
        expect(targetTurtle.singer.drift).toBe(0);

        listenerFunc();
        expect(targetTurtle.singer.drift).toBe(0);
    });

    it("should not dispatch via blk-based listener when blk is not in blockList", () => {
        activity.logo.setDispatchBlock.mockClear();
        global.MusicBlocks = { isRun: false };

        Singer.MeterActions.setNoClock(0, 99);

        expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
    });

    it("should not access MusicBlocks when it is undefined", () => {
        delete global.MusicBlocks;
        activity.logo.setDispatchBlock.mockClear();

        expect(() => Singer.MeterActions.setNoClock(0)).not.toThrow();
        expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();

        global.MusicBlocks = { isRun: false };
    });

    it("should handle MusicBlocks.isRun condition", () => {
        global.MusicBlocks = { isRun: true };
        const mockMouse = { MB: { listeners: [] } };
        global.Mouse = {
            getMouseFromTurtle: jest.fn(() => mockMouse)
        };

        Singer.MeterActions.setNoClock(0);

        expect(mockMouse.MB.listeners).toContain("_drift_0_undefined");
    });

    test.each([
        [null],
        [0],
        [undefined],
        [NaN],
        [-1],
        [-0.25],
        [Infinity],
        [-Infinity],
        ["invalid"]
    ])("should return 0 when noteValue is %p", noteValue => {
        const result = Singer.MeterActions.getNotesPlayed(noteValue, 0);
        expect(result).toBe(0);
    });

    it("should calculate notes played correctly", () => {
        targetTurtle.singer.notesPlayed = [12, 3];
        const result = Singer.MeterActions.getNotesPlayed(2, 0);
        expect(result).toBe(2);
        expect(Singer.MeterActions.getNotesPlayed(0.25, 0)).toBe(16);
    });

    it("should calculate whole notes played correctly", () => {
        targetTurtle.singer.notesPlayed = [9, 3];
        const wholeNotes = Singer.MeterActions.getWholeNotesPlayed(0);
        expect(wholeNotes).toBe(3);
    });

    it("should return 0 when notes played is less than pickup", () => {
        targetTurtle.singer.notesPlayed = [1, 1];
        targetTurtle.singer.pickup = 2;
        const result = Singer.MeterActions.getBeatCount(0);
        expect(result).toBe(0);
    });

    it("should calculate beat count correctly", () => {
        targetTurtle.singer.notesPlayed = [5, 1];
        targetTurtle.singer.pickup = 1;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        const result = Singer.MeterActions.getBeatCount(0);
        expect(result).toBe(1);
    });

    it("should return 0 for measure count when notes played is less than pickup", () => {
        targetTurtle.singer.notesPlayed = [1, 1];
        targetTurtle.singer.pickup = 2;
        const result = Singer.MeterActions.getMeasureCount(0);
        expect(result).toBe(0);
    });

    it("should calculate measure count correctly", () => {
        targetTurtle.singer.notesPlayed = [9, 1];
        targetTurtle.singer.pickup = 1;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        const result = Singer.MeterActions.getMeasureCount(0);
        expect(result).toBe(3);
    });

    it("should not treat notesPlayed exactly equal to pickup as below pickup", () => {
        targetTurtle.singer.notesPlayed = [1, 1];
        targetTurtle.singer.pickup = 1;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        expect(Singer.MeterActions.getBeatCount(0)).toBe(1);
        expect(Singer.MeterActions.getMeasureCount(0)).toBe(1);
    });

    it("should use the notesPlayed ratio, not the product, for the pickup guard", () => {
        targetTurtle.singer.notesPlayed = [3, 2];
        targetTurtle.singer.pickup = 2;

        expect(Singer.MeterActions.getBeatCount(0)).toBe(0);
        expect(Singer.MeterActions.getMeasureCount(0)).toBe(0);
    });

    it("should compute beat/measure counts from the played ratio, not the product, with the correct sign", () => {
        targetTurtle.singer.notesPlayed = [4, 2];
        targetTurtle.singer.pickup = 1;
        targetTurtle.singer.noteValuePerBeat = 5;
        targetTurtle.singer.beatsPerMeasure = 4;

        expect(Singer.MeterActions.getBeatCount(0)).toBe(2);
        expect(Singer.MeterActions.getMeasureCount(0)).toBe(2);
    });

    describe("after a meter change", () => {
        const expectPosition = (notesPlayed, beat, measure) => {
            targetTurtle.singer.notesPlayed = notesPlayed;
            expect(Singer.MeterActions.getBeatCount(0)).toBe(beat);
            expect(Singer.MeterActions.getMeasureCount(0)).toBe(measure);
        };

        it("counts measures in the new meter from where it starts", () => {
            Singer.MeterActions.setMeter(3, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [3, 4];
            Singer.MeterActions.setMeter(4, 1 / 4, 0);

            expectPosition([3, 4], 1, 2);
            expectPosition([5, 4], 3, 2);
            expectPosition([7, 4], 1, 3);
        });

        it("counts beats in the new beat value", () => {
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [1, 1];
            Singer.MeterActions.setMeter(6, 1 / 8, 0);

            expectPosition([11, 8], 4, 2);
            expectPosition([7, 4], 1, 3);
        });

        it("starts a new measure when the meter changes mid-measure", () => {
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [1, 2];
            Singer.MeterActions.setMeter(3, 1 / 4, 0);

            expectPosition([1, 2], 1, 2);
            expectPosition([5, 4], 1, 3);
        });

        it("keeps counting across several meter changes", () => {
            Singer.MeterActions.setMeter(3, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [3, 4];
            Singer.MeterActions.setMeter(2, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [5, 4];
            Singer.MeterActions.setMeter(4, 1 / 4, 0);

            expectPosition([5, 4], 1, 3);
            expectPosition([9, 4], 1, 4);
        });

        it("counts from the end of the pickup", () => {
            targetTurtle.singer.pickup = 1 / 4;
            Singer.MeterActions.setMeter(3, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [1, 1];
            Singer.MeterActions.setMeter(4, 1 / 4, 0);

            expectPosition([1, 1], 1, 2);
            expectPosition([2, 1], 1, 3);
        });

        it("does not restart the measure when the same meter is set again", () => {
            Singer.MeterActions.setMeter(4, 1 / 4, 0);
            targetTurtle.singer.notesPlayed = [1, 2];
            Singer.MeterActions.setMeter(4, 1 / 4, 0);

            expect(targetTurtle.singer.meterAnchor).toBeNull();
            expectPosition([1, 2], 3, 1);
        });
    });

    test.each([
        [[], 80, 80],
        [[80, 120], undefined, 120]
    ])("getBPM with singer.bpm %p and masterBPM %p returns %p", (bpmArray, _, expected) => {
        targetTurtle.singer.bpm = bpmArray;
        Singer.masterBPM = 80;
        const result = Singer.MeterActions.getBPM(0);
        expect(result).toBe(expected);
    });

    it("should return the correct beat factor", () => {
        targetTurtle.singer.noteValuePerBeat = 0.25;
        const factor = Singer.MeterActions.getBeatFactor(0);
        expect(factor).toBe(0.25);
    });

    it("should return the correct meter format", () => {
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.noteValuePerBeat = 1;

        const meter = Singer.MeterActions.getCurrentMeter(0);
        expect(meter).toBe("4:1");
    });

    describe("invalid inputs and dispatch behaviors", () => {
        beforeEach(() => {
            targetTurtle.singer.beatList = [];
            activity.logo.setDispatchBlock.mockClear();
            activity.stage.dispatchEvent.mockClear();
            global.MusicBlocks = { isRun: false };
            delete activity.turtles.ithTurtle(0).companionTurtle;
        });

        test.each([
            [0, 1 / 4, "beatsPerMeasure", 4],
            [4, 0, "noteValuePerBeat", 4]
        ])("setMeter(%p, %p) defaults %s to %i", (beats, noteValue, prop, expected) => {
            Singer.MeterActions.setMeter(beats, noteValue, 0);
            expect(targetTurtle.singer[prop]).toBe(expected);
        });

        it("immediately runs the new block's action once", () => {
            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledWith(
                activity.logo,
                1,
                "testAction",
                false,
                null
            );
            // Dispatching the event would also run blocks registered earlier.
            expect(activity.stage.dispatchEvent).not.toHaveBeenCalled();
        });

        it("handles setNoClock without blk and isRun=false", () => {
            Singer.MeterActions.setNoClock(0);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                "_drift_0_undefined",
                expect.any(Function)
            );
        });
    });

    describe("listener invocation", () => {
        beforeEach(() => {
            targetTurtle.queue = [];
            targetTurtle.parentFlowQueue = [];
        });

        test.each([
            [
                "every note",
                "onEveryNoteDo",
                ["testAction", false, null, 0, 1],
                "__everybeat_0__",
                1
            ],
            [
                "strong beat",
                "onStrongBeatDo",
                [2, "testAction", false, null, 0, 3],
                "__beat_2_0__",
                3
            ],
            ["weak beat", "onWeakBeatDo", ["testAction", false, null, 0, 4], "__offbeat_0__", 4]
        ])("should enqueue action on %s listener", (_desc, method, args, eventName, blk) => {
            Singer.MeterActions[method](...args);
            const listener = activity.logo.setTurtleListener.mock.calls.find(
                c => c[1] === eventName
            )[2];
            listener();
            expect(targetTurtle.parentFlowQueue).toContain(blk);
            expect(targetTurtle.queue[0].action).toBe("testAction");
        });
    });

    describe("multiple beat blocks for the same beat", () => {
        beforeEach(() => {
            targetTurtle.queue = [];
            targetTurtle.parentFlowQueue = [];
            targetTurtle.listeners = {};
            targetTurtle.singer.beatsPerMeasure = 4;
            activity.logo.actions = { actionA: "actionA", actionB: "actionB" };
            // Mirror Logo.setTurtleListener: a same-name listener replaces
            // the one stored on the turtle.
            activity.logo.setTurtleListener.mockImplementation((turtle, name, listener) => {
                targetTurtle.listeners[name] = listener;
            });
        });

        test.each([
            [
                "on strong beat",
                blk => Singer.MeterActions.onStrongBeatDo(1, "actionA", false, null, 0, blk),
                blk => Singer.MeterActions.onStrongBeatDo(1, "actionB", false, null, 0, blk),
                "__beat_1_0__"
            ],
            [
                "on weak beat",
                blk => Singer.MeterActions.onWeakBeatDo("actionA", false, null, 0, blk),
                blk => Singer.MeterActions.onWeakBeatDo("actionB", false, null, 0, blk),
                "__offbeat_0__"
            ],
            [
                "on every note",
                blk => Singer.MeterActions.onEveryNoteDo("actionA", false, null, 0, blk),
                blk => Singer.MeterActions.onEveryNoteDo("actionB", false, null, 0, blk),
                "__everybeat_0__"
            ]
        ])("runs both actions from two %s blocks", (_desc, first, second, eventName) => {
            first(11);
            second(12);
            targetTurtle.listeners[eventName]();
            // Logo pops actions from the end of tur.queue, so pop order is
            // execution order: first registered runs first.
            const queued = [targetTurtle.queue.pop(), targetTurtle.queue.pop()];
            expect(queued.map(entry => entry.action)).toEqual(["actionA", "actionB"]);
            // Marked as event runs, so a return in the first action
            // does not drop the second same-beat action.
            expect(queued.every(entry => entry.fromEvent)).toBe(true);
            expect(targetTurtle.parentFlowQueue).toEqual([12, 11]);
        });

        it("re-registering the same block does not run its action twice", () => {
            Singer.MeterActions.onStrongBeatDo(1, "actionA", false, null, 0, 11);
            Singer.MeterActions.onStrongBeatDo(1, "actionB", false, null, 0, 12);
            // The first block runs again, e.g. inside a repeat.
            Singer.MeterActions.onStrongBeatDo(1, "actionA", false, null, 0, 11);
            targetTurtle.listeners["__beat_1_0__"]();
            expect([targetTurtle.queue.pop().action, targetTurtle.queue.pop().action]).toEqual([
                "actionB",
                "actionA"
            ]);
            expect(targetTurtle.queue).toEqual([]);
        });

        it("keeps both JS registrations for the same beat, which pass no block", () => {
            Singer.MeterActions.onStrongBeatDo(1, "actionA", false, null, 0, undefined);
            Singer.MeterActions.onStrongBeatDo(1, "actionB", false, null, 0, undefined);
            targetTurtle.listeners["__beat_1_0__"]();
            expect([targetTurtle.queue.pop().action, targetTurtle.queue.pop().action]).toEqual([
                "actionA",
                "actionB"
            ]);
        });

        it("registering a second every-beat block does not run the first again", () => {
            // Mirror the stage: dispatching an event runs its listener.
            activity.stage.dispatchEvent.mockImplementation(eventName => {
                targetTurtle.listeners[eventName]?.();
            });
            Singer.MeterActions.onEveryBeatDo("actionA", false, null, 0, 11);
            // The first block's opening action has finished, so the
            // companion is idle when the second block registers.
            targetTurtle.running = false;
            Singer.MeterActions.onEveryBeatDo("actionB", false, null, 0, 12);
            // Each block runs once, on its own first beat.
            expect(activity.logo.runFromBlockNow.mock.calls.map(call => call[2])).toEqual([
                "actionA",
                "actionB"
            ]);

            // On later beats both run, in registration order. When the
            // companion is idle only the first action starts a run; the
            // second is queued behind it (marked fromEvent, so a return
            // in the first action cannot drop it) and the same run
            // consumes it next, so multi-block actions cannot overlap.
            // Starting a batch marks the companion running until Logo
            // clears it at the end of the flow.
            expect(targetTurtle.running).toBe(true);
            targetTurtle.running = false;
            activity.logo.runFromBlockNow.mockClear();
            targetTurtle.queue = [];
            targetTurtle.listeners["__everybeat_1__"]();
            expect(activity.logo.runFromBlockNow.mock.calls.map(call => call[2])).toEqual([
                "actionA"
            ]);
            expect(targetTurtle.queue).toHaveLength(1);
            expect(targetTurtle.queue[0].action).toBe("actionB");
            expect(targetTurtle.queue[0].fromEvent).toBe(true);

            targetTurtle.running = true;
            targetTurtle.queue = [];
            targetTurtle.listeners["__everybeat_1__"]();
            const queued = [targetTurtle.queue.pop(), targetTurtle.queue.pop()];
            expect(queued.map(entry => entry.action)).toEqual(["actionA", "actionB"]);
            expect(queued.every(entry => entry.fromEvent)).toBe(true);
        });

        it("does not start a second run while an every-beat batch is waiting", () => {
            Singer.MeterActions.onEveryBeatDo("actionA", false, null, 0, 11);
            Singer.MeterActions.onEveryBeatDo("actionB", false, null, 0, 12);
            // The registration beats are done; the companion is idle.
            targetTurtle.running = false;
            targetTurtle.queue = [];
            activity.logo.runFromBlockNow.mockClear();

            // First tick: actionA starts, actionB queues behind it. The
            // batch is still waiting (e.g. actionA is playing a note), so
            // the companion must read as running.
            targetTurtle.listeners["__everybeat_1__"]();
            expect(activity.logo.runFromBlockNow.mock.calls.map(call => call[2])).toEqual([
                "actionA"
            ]);
            expect(targetTurtle.running).toBe(true);
            expect(targetTurtle.queue.map(entry => entry.action)).toEqual(["actionB"]);

            // Next tick lands before the batch finishes: it must queue
            // behind the active run, not start a competing run that
            // consumes the same queue.
            targetTurtle.listeners["__everybeat_1__"]();
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(targetTurtle.queue).toHaveLength(3);
            expect(targetTurtle.queue.every(entry => entry.fromEvent)).toBe(true);
            // The earlier batch's remaining action pops (runs) before
            // the new batch, which then runs in registration order.
            expect([targetTurtle.queue.pop().action, targetTurtle.queue.pop().action]).toEqual([
                "actionB",
                "actionA"
            ]);

            // Re-registering while a batch is marked running invalidates
            // that run, so the replacement action starts instead of
            // queueing behind a run that will never consume it.
            activity.logo.runFromBlockNow.mockClear();
            Singer.MeterActions.onEveryBeatDo("actionB", false, null, 0, 12);
            expect(activity.logo.runFromBlockNow.mock.calls.map(call => call[2])).toEqual([
                "actionB"
            ]);
            expect(targetTurtle.running).toBe(true);
        });

        it("keeps later every-beat batches behind the earlier batch", () => {
            Singer.MeterActions.onEveryBeatDo("actionA", false, null, 0, 11);
            Singer.MeterActions.onEveryBeatDo("actionB", false, null, 0, 12);
            targetTurtle.running = false;
            targetTurtle.queue = [];
            activity.logo.runFromBlockNow.mockClear();

            // Beat 1 starts actionA; actionB waits in the queue while
            // actionA outlasts the beat, so beat 2 lands mid-batch.
            targetTurtle.listeners["__everybeat_1__"]();
            expect(activity.logo.runFromBlockNow.mock.calls.map(call => call[2])).toEqual([
                "actionA"
            ]);
            targetTurtle.listeners["__everybeat_1__"]();
            // Beat 3 also lands before the first batch finishes.
            targetTurtle.listeners["__everybeat_1__"]();

            // Logo pops from the end, so pop order is run order: each
            // batch finishes before the next batch starts.
            const runOrder = [];
            while (targetTurtle.queue.length > 0) {
                runOrder.push(targetTurtle.queue.pop().action);
            }
            expect(runOrder).toEqual(["actionB", "actionA", "actionB", "actionA", "actionB"]);
        });

        it("skips an unresolved action instead of blocking the valid one", () => {
            activity.logo.actions = { valid: "valid" };
            Singer.MeterActions.onEveryBeatDo("missing", false, null, 0, 11);
            Singer.MeterActions.onEveryBeatDo("valid", false, null, 0, 12);
            targetTurtle.running = false;
            targetTurtle.queue = [];
            activity.logo.runFromBlockNow.mockClear();

            // Idle beat: the unresolved first registration must not
            // stop the valid action from starting.
            targetTurtle.listeners["__everybeat_1__"]();
            expect(activity.logo.runFromBlockNow.mock.calls.map(call => call[2])).toEqual([
                "valid"
            ]);
            expect(targetTurtle.queue).toEqual([]);
            expect(targetTurtle.running).toBe(true);

            // While that run is active, the next beat queues only the
            // valid action.
            targetTurtle.listeners["__everybeat_1__"]();
            expect(targetTurtle.queue.map(entry => entry.action)).toEqual(["valid"]);
        });

        it("keeps saved queue depths valid when a batch inserts below them", () => {
            Singer.MeterActions.onEveryBeatDo("actionA", false, null, 0, 11);
            targetTurtle.running = false;
            Singer.MeterActions.onEveryBeatDo("actionB", false, null, 0, 12);
            targetTurtle.running = false;
            targetTurtle.queue = [];
            activity.logo.runFromBlockNow.mockClear();

            // Beat 1 starts actionA and queues actionB behind it.
            targetTurtle.listeners["__everybeat_1__"]();
            // actionA calls a nested action, so Logo queues its
            // continuation above actionB and records the return
            // boundary as the queue length. A loop frame and a
            // backward-clamp boundary hold depths into the same queue.
            targetTurtle.queue.push({ action: "actionA-continuation" });
            targetTurtle.actionBoundaries = [targetTurtle.queue.length];
            targetTurtle.loopFrames = [{ floor: 1, ownerQueueStart: 0 }];
            targetTurtle._backwardClampBoundaries = [
                { boundary: targetTurtle.queue.length, listenerName: "x", runDepth: 0 }
            ];

            // Beat 2 lands while the nested action waits: its batch
            // inserts below the waiting entries, which shifts them up,
            // so every saved depth above the insertion must shift too.
            targetTurtle.listeners["__everybeat_1__"]();
            expect(targetTurtle.actionBoundaries).toEqual([4]);
            expect(targetTurtle._backwardClampBoundaries[0].boundary).toBe(4);
            expect(targetTurtle.loopFrames[0].floor).toBe(3);

            // The nested action returns: Logo unwinds to the boundary,
            // preserving event entries. The caller's continuation must
            // survive and run next, then the rest in batch order.
            const boundary = targetTurtle.actionBoundaries.pop();
            const queuedEvents = [];
            while (targetTurtle.queue.length > boundary) {
                const popped = targetTurtle.queue.pop();
                if (popped?.fromEvent) {
                    queuedEvents.unshift(popped);
                }
            }
            targetTurtle.queue.push(...queuedEvents);
            const runOrder = [];
            while (targetTurtle.queue.length > 0) {
                runOrder.push(targetTurtle.queue.pop().action);
            }
            expect(runOrder).toEqual(["actionA-continuation", "actionB", "actionA", "actionB"]);
        });

        it("registering a second every-beat block keeps the first opening action", () => {
            Singer.MeterActions.onEveryBeatDo("actionA", false, null, 0, 11);
            // actionA is still waiting on its first note, with its
            // remaining blocks queued as a continuation.
            expect(targetTurtle.running).toBe(true);
            targetTurtle.queue = [{ action: "actionA-continuation" }];
            activity.logo.initTurtle.mockClear();
            activity.logo.runFromBlockNow.mockClear();

            Singer.MeterActions.onEveryBeatDo("actionB", false, null, 0, 12);

            // The active run is not reset, and actionB's opening action
            // queues behind actionA's remaining blocks instead of
            // starting in the middle of them.
            expect(activity.logo.initTurtle).not.toHaveBeenCalled();
            expect(activity.logo.runFromBlockNow).not.toHaveBeenCalled();
            expect(targetTurtle.running).toBe(true);
            const runOrder = [];
            while (targetTurtle.queue.length > 0) {
                runOrder.push(targetTurtle.queue.pop().action);
            }
            expect(runOrder).toEqual(["actionA-continuation", "actionB"]);
        });
    });

    it("should return last BPM value when turtle-specific BPM is set", () => {
        targetTurtle.singer.bpm = [80, 120];
        const result = Singer.MeterActions.getBPM(0);
        expect(last).toHaveBeenCalledWith([80, 120]);
        expect(result).toBe(120);
    });

    it("should dispatch event on every‑beat interval callback", () => {
        let intervalCallback;
        activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms, guard) => {
            intervalCallback = cb;
            return 555;
        });
        activity.stage.dispatchEvent.mockClear();
        targetTurtle.id = 0;
        delete activity.turtles.getTurtle(0).companionTurtle;
        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        // The first beat runs the new block directly, without dispatching.
        expect(activity.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(activity.logo._timerManager.setGuardedInterval).toHaveBeenCalled();
        activity.stage.dispatchEvent.mockClear();
        intervalCallback();
        const turbo = activity.turtles.getTurtle(0).companionTurtle;
        const expectedEvent = `__everybeat_${turbo}__`;
        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith(expectedEvent);
    });

    it("should use turtle-specific BPM for interval timer", () => {
        let intervalMs;
        activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms, guard) => {
            intervalMs = ms;
            return 999;
        });
        targetTurtle.singer.noteValuePerBeat = 4;
        targetTurtle.singer.bpm = [30, 120];
        Singer.masterBPM = 60;
        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        expect(last).toHaveBeenCalledWith([30, 120]);
        expect(intervalMs).toBe(500);
    });

    it("should reschedule onEveryBeatDo interval when setBPM changes", () => {
        const durations = [];
        let nextId = 100;
        const owner = {
            ...targetTurtle,
            id: 0,
            companionTurtle: 1,
            singer: { ...targetTurtle.singer, bpm: [120], noteValuePerBeat: 4 }
        };
        const companion = { ...targetTurtle, id: 1, interval: undefined };
        activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms) => {
            durations.push(ms);
            return nextId++;
        });
        activity.logo._timerManager.clearInterval = jest.fn();

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        Singer.MeterActions.setBPM(240, 0.25, 0, 1);

        expect(durations).toEqual([500, 250]);
        expect(activity.logo._timerManager.clearInterval).toHaveBeenCalledWith(100);
    });

    it("should reschedule onEveryBeatDo interval when setMasterBPM changes", () => {
        const durations = [];
        let nextId = 200;
        const masterOwner = {
            ...targetTurtle,
            id: 0,
            companionTurtle: 1,
            singer: { ...targetTurtle.singer, bpm: [], noteValuePerBeat: 4 }
        };
        const customOwner = {
            ...targetTurtle,
            id: 2,
            companionTurtle: 3,
            singer: { ...targetTurtle.singer, bpm: [120], noteValuePerBeat: 4 }
        };
        const masterCompanion = { ...targetTurtle, id: 1, interval: undefined };
        const customCompanion = { ...targetTurtle, id: 3, interval: undefined };
        const byId = [masterOwner, masterCompanion, customOwner, customCompanion];
        activity.turtles.turtleList = byId;
        activity.turtles.getTurtle.mockImplementation(i => byId[i]);
        activity.turtles.ithTurtle.mockImplementation(i => byId[i]);
        activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms) => {
            durations.push(ms);
            return nextId++;
        });
        activity.logo._timerManager.clearInterval = jest.fn();
        Singer.masterBPM = 120;

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 2, 1);
        activity.logo._timerManager.clearInterval.mockClear();
        durations.length = 0;

        Singer.MeterActions.setMasterBPM(240, 0.25, 1);

        expect(durations).toEqual([250]);
        expect(activity.logo._timerManager.clearInterval).toHaveBeenCalledWith(200);
    });

    it("should reschedule onEveryBeatDo interval only when meter beat value changes", () => {
        const durations = [];
        let nextId = 300;
        const owner = {
            ...targetTurtle,
            id: 0,
            companionTurtle: 1,
            singer: {
                ...targetTurtle.singer,
                bpm: [120],
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                beatList: [],
                factorList: []
            }
        };
        const companion = { ...targetTurtle, id: 1, interval: undefined };
        activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms) => {
            durations.push(ms);
            return nextId++;
        });
        activity.logo._timerManager.clearInterval = jest.fn();

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        Singer.MeterActions.setMeter(3, 0.25, 0);
        Singer.MeterActions.setMeter(6, 0.125, 0);

        expect(durations).toEqual([500, 250]);
        expect(activity.logo._timerManager.clearInterval).toHaveBeenCalledTimes(1);
        expect(activity.logo._timerManager.clearInterval).toHaveBeenCalledWith(300);
    });

    it("should preserve beat progress and avoid starving ticks during rapid tempo changes", () => {
        jest.useFakeTimers();
        try {
            jest.setSystemTime(0);
            const timers = new Map();
            let nextId = 1;
            activity.logo._timerManager = {
                setGuardedInterval: (cb, ms, guard) => {
                    const id = nextId++;
                    const handle = setInterval(() => {
                        if (!guard()) cb();
                    }, ms);
                    timers.set(id, { type: "interval", handle });
                    return id;
                },
                clearInterval: id => {
                    const entry = timers.get(id);
                    if (entry && entry.type === "interval") {
                        clearInterval(entry.handle);
                        timers.delete(id);
                    }
                },
                setGuardedTimeout: (cb, ms, guard) => {
                    const id = nextId++;
                    const handle = setTimeout(() => {
                        timers.delete(id);
                        if (!guard()) cb();
                    }, ms);
                    timers.set(id, { type: "timeout", handle });
                    return id;
                },
                clearTimeout: id => {
                    const entry = timers.get(id);
                    if (entry && entry.type === "timeout") {
                        clearTimeout(entry.handle);
                        timers.delete(id);
                    }
                }
            };

            const owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: { ...targetTurtle.singer, bpm: [120], noteValuePerBeat: 4 }
            };
            const companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.stage.dispatchEvent.mockClear();

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            // First beat runs the new block directly, without dispatching.
            expect(activity.logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(activity.stage.dispatchEvent).not.toHaveBeenCalled();

            // Alternate 120 <-> 240 BPM every 100ms (faster than a 250-500ms beat).
            jest.advanceTimersByTime(100);
            Singer.MeterActions.setBPM(240, 0.25, 0, 1);
            jest.advanceTimersByTime(100);
            Singer.MeterActions.setBPM(120, 0.25, 0, 1);
            jest.advanceTimersByTime(100);
            Singer.MeterActions.setBPM(240, 0.25, 0, 1);
            jest.advanceTimersByTime(100);

            expect(activity.stage.dispatchEvent.mock.calls.length).toBeGreaterThanOrEqual(1);
        } finally {
            jest.useRealTimers();
        }
    });

    it("should keep the existing beat interval when a meter change produces an out-of-range delay", () => {
        const owner = {
            ...targetTurtle,
            id: 0,
            companionTurtle: 1,
            singer: {
                ...targetTurtle.singer,
                bpm: [120],
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                beatList: [],
                factorList: []
            }
        };
        const companion = { ...targetTurtle, id: 1, interval: undefined };
        activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.logo._timerManager.setGuardedInterval = jest.fn(() => 400);
        activity.logo._timerManager.clearInterval = jest.fn();

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        activity.logo._timerManager.clearInterval.mockClear();
        activity.logo._timerManager.setGuardedInterval.mockClear();

        // Lower bound: 1e-12 yields 2e-9 ms (< 1 ms).
        Singer.MeterActions.setMeter(4, 1e-12, 0);
        // Upper bound: 1e7 yields 20,000,000,000 ms (> 2,147,483,647 ms).
        Singer.MeterActions.setMeter(4, 1e7, 0);

        expect(activity.logo._timerManager.clearInterval).not.toHaveBeenCalled();
        expect(activity.logo._timerManager.setGuardedInterval).not.toHaveBeenCalled();
    });

    it("should preserve beat phase with exact dispatch times when slowing from 120 to 60 BPM mid-beat", () => {
        jest.useFakeTimers();
        try {
            jest.setSystemTime(0);
            const timers = new Map();
            const dispatchTimes = [];
            let nextId = 1;
            activity.logo._timerManager = {
                setGuardedInterval: (cb, ms, guard) => {
                    const id = nextId++;
                    const handle = setInterval(() => {
                        if (!guard()) cb();
                    }, ms);
                    timers.set(id, { type: "interval", handle });
                    return id;
                },
                clearInterval: id => {
                    const entry = timers.get(id);
                    if (entry && entry.type === "interval") {
                        clearInterval(entry.handle);
                        timers.delete(id);
                    }
                },
                setGuardedTimeout: (cb, ms, guard) => {
                    const id = nextId++;
                    const handle = setTimeout(() => {
                        timers.delete(id);
                        if (!guard()) cb();
                    }, ms);
                    timers.set(id, { type: "timeout", handle });
                    return id;
                },
                clearTimeout: id => {
                    const entry = timers.get(id);
                    if (entry && entry.type === "timeout") {
                        clearTimeout(entry.handle);
                        timers.delete(id);
                    }
                }
            };

            const owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: { ...targetTurtle.singer, bpm: [120], noteValuePerBeat: 4 }
            };
            const companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.stage.dispatchEvent = jest.fn(() => {
                dispatchTimes.push(Date.now());
            });
            // The first beat runs the new block directly, not by dispatch.
            activity.logo.runFromBlockNow = jest.fn(() => {
                dispatchTimes.push(Date.now());
            });

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            jest.advanceTimersByTime(250);
            Singer.MeterActions.setBPM(60, 0.25, 0, 1);
            // Half of the 120 BPM beat elapsed (250/500), so 500 ms of 60 BPM remains -> fires at 750 ms, then 1750 ms.
            jest.advanceTimersByTime(1500);

            expect(dispatchTimes).toEqual([0, 750, 1750]);
        } finally {
            jest.useRealTimers();
        }
    });

    it("should honor a synchronous BPM change made inside the transition timeout dispatch", () => {
        jest.useFakeTimers();
        try {
            jest.setSystemTime(0);
            const timers = new Map();
            const dispatchTimes = [];
            let nextId = 1;
            activity.logo._timerManager = {
                setGuardedInterval: (cb, ms, guard) => {
                    const id = nextId++;
                    const handle = setInterval(() => {
                        if (!guard()) cb();
                    }, ms);
                    timers.set(id, { type: "interval", handle });
                    return id;
                },
                clearInterval: id => {
                    const entry = timers.get(id);
                    if (entry && entry.type === "interval") {
                        clearInterval(entry.handle);
                        timers.delete(id);
                    }
                },
                setGuardedTimeout: (cb, ms, guard) => {
                    const id = nextId++;
                    const handle = setTimeout(() => {
                        timers.delete(id);
                        if (!guard()) cb();
                    }, ms);
                    timers.set(id, { type: "timeout", handle });
                    return id;
                },
                clearTimeout: id => {
                    const entry = timers.get(id);
                    if (entry && entry.type === "timeout") {
                        clearTimeout(entry.handle);
                        timers.delete(id);
                    }
                }
            };

            const owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: { ...targetTurtle.singer, bpm: [120], noteValuePerBeat: 4 }
            };
            const companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            let changedInsideDispatch = false;
            // The first beat runs the new block directly, not by dispatch.
            activity.logo.runFromBlockNow = jest.fn(() => {
                dispatchTimes.push(Date.now());
            });
            activity.stage.dispatchEvent = jest.fn(() => {
                const now = Date.now();
                dispatchTimes.push(now);
                if (now === 300 && !changedInsideDispatch) {
                    changedInsideDispatch = true;
                    Singer.MeterActions.setBPM(120, 0.25, 0, 1);
                }
            });

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            jest.advanceTimersByTime(100);
            Singer.MeterActions.setBPM(240, 0.25, 0, 1);
            // Remaining beat fires at 300 ms and restores 120 BPM (500 ms), so next tick must be at 800 ms (not 550 ms).
            jest.advanceTimersByTime(700);

            expect(dispatchTimes).toEqual([0, 300, 800]);
        } finally {
            jest.useRealTimers();
        }
    });

    it("should recover when onEveryBeatDo starts with an out-of-range delay and a later valid meter is set", () => {
        const owner = {
            ...targetTurtle,
            id: 0,
            companionTurtle: 1,
            singer: {
                ...targetTurtle.singer,
                bpm: [120],
                beatsPerMeasure: 4,
                noteValuePerBeat: 1e12,
                beatList: [],
                factorList: []
            }
        };
        const companion = { ...targetTurtle, id: 1, interval: undefined };
        activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.logo._timerManager.setGuardedInterval = jest.fn(() => 500);
        activity.logo._timerManager.clearInterval = jest.fn();

        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        expect(activity.logo._timerManager.setGuardedInterval).not.toHaveBeenCalled();

        Singer.MeterActions.setMeter(4, 0.25, 0);
        expect(activity.logo._timerManager.setGuardedInterval).toHaveBeenCalledTimes(1);
    });

    it("should reset stale beat metadata when reusing a companion across runs", () => {
        const owner = {
            ...targetTurtle,
            id: 0,
            companionTurtle: 1,
            singer: {
                ...targetTurtle.singer,
                bpm: [120],
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                beatList: [],
                factorList: []
            }
        };
        const companion = { ...targetTurtle, id: 1, interval: undefined };
        activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
        activity.logo._timerManager.setGuardedInterval = jest.fn(() => 600);
        activity.logo._timerManager.clearInterval = jest.fn();

        // First run stores everyBeatDurationMs = 500 ms.
        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        expect(companion.everyBeatDurationMs).toBe(500);
        activity.logo._timerManager.setGuardedInterval.mockClear();

        // Second run starts with an invalid delay; stale 500 ms metadata must be cleared
        // so recovering to 120 BPM / 4-4 (also 500 ms) still schedules an interval.
        owner.singer.noteValuePerBeat = 1e12;
        Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
        expect(activity.logo._timerManager.setGuardedInterval).not.toHaveBeenCalled();

        Singer.MeterActions.setMeter(4, 0.25, 0);
        expect(activity.logo._timerManager.setGuardedInterval).toHaveBeenCalledTimes(1);
    });

    it("should defer master BPM resync while a voice is mid-note and apply it on syncBeatInterval", () => {
        jest.useFakeTimers();
        try {
            jest.setSystemTime(0);
            const durations = [];
            let nextId = 1;
            const owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: {
                    ...targetTurtle.singer,
                    bpm: [],
                    noteValuePerBeat: 4,
                    activeNoteEndAt: 2000
                }
            };
            const companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.turtleList = [owner, companion];
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms) => {
                durations.push(ms);
                return nextId++;
            });
            activity.logo._timerManager.clearInterval = jest.fn();
            Singer.masterBPM = 120;

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            expect(durations).toEqual([500]);

            // Another voice changes master BPM while owner's 2000 ms note is still active.
            jest.setSystemTime(500);
            Singer.MeterActions.setMasterBPM(90, 0.25, 1);
            expect(durations).toEqual([500]);
            expect(companion.everyBeatSyncPending).toBe(true);

            // When owner starts its next note at 2000 ms, sync applies the new 90 BPM duration.
            jest.setSystemTime(2000);
            owner.singer.activeNoteEndAt = 0;
            Singer.MeterActions.syncBeatInterval(0);
            expect(durations).toHaveLength(2);
            expect(durations[1]).toBeCloseTo((60 / 90) * 1000, 5);
            expect(companion.everyBeatSyncPending).toBe(false);
        } finally {
            jest.useRealTimers();
        }
    });

    it("should apply deferred master BPM sync at active note deadline without another note", () => {
        jest.useFakeTimers();
        let owner;
        let companion;
        try {
            jest.setSystemTime(0);
            const beatTimes = [];
            owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: {
                    ...targetTurtle.singer,
                    bpm: [],
                    noteValuePerBeat: 4,
                    activeNoteEndAt: 2000
                }
            };
            companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.turtleList = [owner, companion];
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.stage.dispatchEvent = jest.fn(() => {
                beatTimes.push(Date.now());
            });
            // The first beat runs the new block directly, not by dispatch.
            activity.logo.runFromBlockNow = jest.fn(() => {
                beatTimes.push(Date.now());
            });
            activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms, guard) =>
                setInterval(() => {
                    if (!guard || !guard()) {
                        cb();
                    }
                }, ms)
            );
            activity.logo._timerManager.clearInterval = jest.fn(id => {
                clearInterval(id);
                return true;
            });
            activity.logo._timerManager.setGuardedTimeout = jest.fn((cb, ms, guard) =>
                setTimeout(() => {
                    if (!guard || !guard()) {
                        cb();
                    }
                }, ms)
            );
            activity.logo._timerManager.clearTimeout = jest.fn(id => {
                clearTimeout(id);
                return true;
            });
            Singer.masterBPM = 120;

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

            jest.advanceTimersByTime(500);
            Singer.MeterActions.setMasterBPM(60, 0.25, 1);
            expect(companion.everyBeatSyncPending).toBe(true);
            expect(companion.everyBeatPendingSyncTimeout).toBeDefined();

            // Advance past the 2000 ms note deadline with no subsequent note.
            jest.advanceTimersByTime(3000);

            expect(beatTimes).toEqual([0, 500, 1000, 1500, 2000, 3000]);
            expect(companion.everyBeatSyncPending).toBe(false);
            expect(companion.everyBeatPendingSyncTimeout).toBeUndefined();
            expect(companion.everyBeatDurationMs).toBe(1000);
        } finally {
            if (companion?.interval !== undefined) {
                clearInterval(companion.interval);
            }
            if (companion?.everyBeatTimeout !== undefined) {
                clearTimeout(companion.everyBeatTimeout);
            }
            if (companion?.everyBeatPendingSyncTimeout !== undefined) {
                clearTimeout(companion.everyBeatPendingSyncTimeout);
            }
            jest.useRealTimers();
        }
    });

    it("should replace, revert, and cancel pending note-end beat sync timeouts cleanly", () => {
        jest.useFakeTimers();
        let companion;
        try {
            jest.setSystemTime(0);
            const durations = [];
            const owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: {
                    ...targetTurtle.singer,
                    bpm: [],
                    noteValuePerBeat: 4,
                    activeNoteEndAt: 2000
                }
            };
            companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.turtleList = [owner, companion];
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms, guard) => {
                durations.push(ms);
                return setInterval(() => {
                    if (!guard || !guard()) {
                        cb();
                    }
                }, ms);
            });
            activity.logo._timerManager.clearInterval = jest.fn(id => {
                clearInterval(id);
                return true;
            });
            activity.logo._timerManager.setGuardedTimeout = jest.fn((cb, ms, guard) =>
                setTimeout(() => {
                    if (!guard || !guard()) {
                        cb();
                    }
                }, ms)
            );
            activity.logo._timerManager.clearTimeout = jest.fn(id => {
                clearTimeout(id);
                return true;
            });
            Singer.masterBPM = 120;

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            expect(durations).toEqual([500]);

            // First mid-note change schedules pending sync timeout.
            jest.advanceTimersByTime(500);
            Singer.MeterActions.setMasterBPM(60, 0.25, 1);
            const firstTimeoutId = companion.everyBeatPendingSyncTimeout;
            expect(firstTimeoutId).toBeDefined();

            // Reverting master BPM back to 120 clears the pending timeout without waiting for note end.
            jest.advanceTimersByTime(200);
            Singer.MeterActions.setMasterBPM(120, 0.25, 1);
            expect(activity.logo._timerManager.clearTimeout).toHaveBeenCalledWith(firstTimeoutId);
            expect(companion.everyBeatSyncPending).toBe(false);
            expect(companion.everyBeatPendingSyncTimeout).toBeUndefined();

            // Two consecutive changes mid-note replace the previous pending timeout cleanly.
            jest.advanceTimersByTime(100);
            Singer.MeterActions.setMasterBPM(60, 0.25, 1);
            const secondTimeoutId = companion.everyBeatPendingSyncTimeout;
            jest.advanceTimersByTime(200);
            Singer.MeterActions.setMasterBPM(90, 0.25, 1);
            const thirdTimeoutId = companion.everyBeatPendingSyncTimeout;
            expect(activity.logo._timerManager.clearTimeout).toHaveBeenCalledWith(secondTimeoutId);
            expect(thirdTimeoutId).toBeDefined();
            expect(thirdTimeoutId).not.toBe(secondTimeoutId);

            // Stopping execution before deadline prevents any post-deadline resync.
            companion.everyBeatActive = false;
            activity.logo.stopTurtle = true;
            jest.advanceTimersByTime(1500);
            expect(durations).toEqual([500]);
        } finally {
            if (companion?.interval !== undefined) {
                clearInterval(companion.interval);
            }
            if (companion?.everyBeatTimeout !== undefined) {
                clearTimeout(companion.everyBeatTimeout);
            }
            if (companion?.everyBeatPendingSyncTimeout !== undefined) {
                clearTimeout(companion.everyBeatPendingSyncTimeout);
            }
            jest.useRealTimers();
        }
    });

    it("cancels pending note-end timeout on block reuse while other turtles keep running (stopTurtle false)", () => {
        jest.useFakeTimers();
        let companion;
        try {
            jest.setSystemTime(0);
            const durations = [];
            const owner = {
                ...targetTurtle,
                id: 0,
                companionTurtle: 1,
                singer: {
                    ...targetTurtle.singer,
                    bpm: [],
                    noteValuePerBeat: 4,
                    activeNoteEndAt: 2000
                }
            };
            companion = { ...targetTurtle, id: 1, interval: undefined };
            activity.turtles.turtleList = [owner, companion];
            activity.turtles.getTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.turtles.ithTurtle.mockImplementation(i => (i === 0 ? owner : companion));
            activity.logo.stopTurtle = false;
            activity.logo._timerManager.setGuardedInterval = jest.fn((cb, ms, guard) => {
                durations.push(ms);
                return setInterval(() => {
                    if (!guard || !guard()) {
                        cb();
                    }
                }, ms);
            });
            activity.logo._timerManager.clearInterval = jest.fn(id => {
                clearInterval(id);
                return true;
            });
            activity.logo._timerManager.setGuardedTimeout = jest.fn((cb, ms, guard) =>
                setTimeout(() => {
                    if (!guard || !guard()) {
                        cb();
                    }
                }, ms)
            );
            activity.logo._timerManager.clearTimeout = jest.fn(id => {
                clearTimeout(id);
                return true;
            });
            Singer.masterBPM = 120;

            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);
            jest.advanceTimersByTime(500);
            Singer.MeterActions.setMasterBPM(60, 0.25, 1);
            const pendingId = companion.everyBeatPendingSyncTimeout;
            expect(pendingId).toBeDefined();
            expect(companion.everyBeatSyncPending).toBe(true);

            // Re-invoking onEveryBeatDo while another turtle is still active (stopTurtle === false)
            // resets the pending timeout handle and clears stale state cleanly.
            owner.singer.activeNoteEndAt = 0;
            Singer.masterBPM = 120;
            Singer.MeterActions.onEveryBeatDo("testAction", false, null, 0, 1);

            expect(activity.logo.stopTurtle).toBe(false);
            expect(activity.logo._timerManager.clearTimeout).toHaveBeenCalledWith(pendingId);
            expect(companion.everyBeatPendingSyncTimeout).toBeUndefined();
            expect(companion.everyBeatSyncPending).toBe(false);

            jest.advanceTimersByTime(2000);
            expect(durations).toEqual([500, 500]);
        } finally {
            if (companion?.interval !== undefined) {
                clearInterval(companion.interval);
            }
            if (companion?.everyBeatTimeout !== undefined) {
                clearTimeout(companion.everyBeatTimeout);
            }
            if (companion?.everyBeatPendingSyncTimeout !== undefined) {
                clearTimeout(companion.everyBeatPendingSyncTimeout);
            }
            jest.useRealTimers();
        }
    });

    it("should set listener when Mouse.getMouseFromTurtle returns null", () => {
        global.MusicBlocks = { isRun: true };
        global.Mouse.getMouseFromTurtle = jest.fn(() => null);
        Singer.MeterActions.setNoClock(0);
        expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
            0,
            "_drift_0_undefined",
            expect.any(Function)
        );
    });

    it("should register onStrongBeatDo listener via setTurtleListener and allow stage unbinding", () => {
        targetTurtle.id = 0;
        targetTurtle.listeners = {};
        activity.logo.setTurtleListener = jest.fn((turtle, name, fn) => {
            targetTurtle.listeners[name] = fn;
        });

        Singer.MeterActions.onStrongBeatDo(1, "testAction", false, null, 0, 1);

        const eventName = "__beat_1_0__";
        expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
            0,
            eventName,
            expect.any(Function)
        );
        expect(targetTurtle.listeners[eventName]).toEqual(expect.any(Function));
    });

    describe("nested drift clamp isolation", () => {
        it("nested setNoClock clamps register distinct block-scoped listeners and decrement drift on listener invocation", () => {
            activity.blocks.blockList["outer"] = {};
            activity.blocks.blockList["inner"] = {};
            targetTurtle.singer.drift = 0;

            Singer.MeterActions.setNoClock(0, "outer");
            expect(targetTurtle.singer.drift).toBe(1);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                "outer",
                0,
                "_drift_0_outer"
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                "_drift_0_outer",
                expect.any(Function)
            );

            Singer.MeterActions.setNoClock(0, "inner");
            expect(targetTurtle.singer.drift).toBe(2);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                "inner",
                0,
                "_drift_0_inner"
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                "_drift_0_inner",
                expect.any(Function)
            );

            const calls = activity.logo.setTurtleListener.mock.calls;
            const outerListener = calls.find(c => c[1] === "_drift_0_outer")[2];
            const innerListener = calls.find(c => c[1] === "_drift_0_inner")[2];

            innerListener();
            expect(targetTurtle.singer.drift).toBe(1);

            outerListener();
            expect(targetTurtle.singer.drift).toBe(0);
        });

        it("nested setNoClock clamps preserve both listeners in turtle listeners dictionary", () => {
            targetTurtle.listeners = {};
            activity.logo.setTurtleListener = jest.fn((tur, name, fn) => {
                targetTurtle.listeners[name] = fn;
            });
            activity.blocks.blockList["clamp1"] = {};
            activity.blocks.blockList["clamp2"] = {};
            targetTurtle.singer.drift = 0;

            Singer.MeterActions.setNoClock(0, "clamp1");
            Singer.MeterActions.setNoClock(0, "clamp2");

            expect(typeof targetTurtle.listeners["_drift_0_clamp1"]).toBe("function");
            expect(typeof targetTurtle.listeners["_drift_0_clamp2"]).toBe("function");
            expect(targetTurtle.singer.drift).toBe(2);

            targetTurtle.listeners["_drift_0_clamp2"]();
            expect(targetTurtle.singer.drift).toBe(1);

            targetTurtle.listeners["_drift_0_clamp1"]();
            expect(targetTurtle.singer.drift).toBe(0);
        });
    });
});
