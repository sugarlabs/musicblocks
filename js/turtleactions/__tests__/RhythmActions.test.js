/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Shreya Saxena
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

const setupRhythmActions = require("../RhythmActions");
const { Logo } = require("../../logo");
const { getMeasurePosition, getMeterAnchor } = require("../../utils/musicutils-rhythm");

describe("setupRhythmActions", () => {
    let activity;
    let targetTurtle;

    beforeAll(() => {
        global._ = msg => msg;
        global.last = arr => arr[arr.length - 1];
        global.TONEBPM = 120;
        global.getMeasurePosition = getMeasurePosition;

        global.Singer = {
            processNote: jest.fn()
        };

        global.MusicBlocks = { isRun: false };
        global.Mouse = {
            getMouseFromTurtle: jest.fn(() => ({ MB: { listeners: [] } }))
        };
    });

    beforeEach(() => {
        targetTurtle = {
            id: 0,
            singer: {
                inNoteBlock: [],
                notesPlayed: [0, 1],
                pickup: 0.5,
                noteValuePerBeat: 1,
                beatsPerMeasure: 4,
                beatList: [],
                factorList: [],
                beatFactor: 1,
                beatFactorValues: [],
                dotCount: 0,
                currentBeat: null,
                currentMeasure: null,

                // below fields are touched later in function
                noteValue: {},
                multipleVoices: false,
                inNeighbor: [],
                neighborArgBeat: [],
                neighborArgCurrentBeat: [],
                oscList: {},
                noteBeat: {},
                noteBeatValues: {},
                notePitches: {},
                noteOctaves: {},
                noteCents: {},
                noteHertz: {},
                noteDrums: {},
                embeddedGraphics: {}
            }
        };

        activity = {
            turtles: {
                ithTurtle: jest.fn(() => targetTurtle)
            },
            blocks: {
                blockList: {}
            },
            stage: {
                dispatchEvent: jest.fn()
            },
            logo: {
                constructListenerName: Logo.constructListenerName,
                stage: {
                    removeEventListener: jest.fn()
                },
                clearNoteParams: jest.fn(),
                setDispatchBlock: jest.fn(),
                setTurtleListener: jest.fn(),
                notation: {
                    notationVoices: jest.fn()
                },
                pitchBlocks: [],
                drumBlocks: []
            }
        };

        setupRhythmActions(activity);
    });

    const getDotListenerName = (blk, occurrence = 0) => {
        const prefix = `_dot_0_${blk === undefined ? "none" : blk}_`;

        return activity.logo.setTurtleListener.mock.calls
            .map(call => call[1])
            .filter(
                name =>
                    typeof name === "string" &&
                    name.startsWith(prefix) &&
                    /^\d+$/.test(name.slice(prefix.length))
            )[occurrence];
    };

    it("sets beat and measure to 0 when pickup not crossed", () => {
        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(0);
        expect(targetTurtle.singer.currentMeasure).toBe(0);
    });

    it("sets correct beat and measure when pickup is crossed", () => {
        targetTurtle.singer.notesPlayed = [2, 1]; // pickup crossed
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.beatList = [];
        targetTurtle.singer.factorList = [];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(3);
        expect(targetTurtle.singer.currentMeasure).toBe(1);
    });

    it("dispatches beat events counted from the latest meter change", () => {
        // Three beats of 3/4, then the first note of 4/4.
        targetTurtle.singer.notesPlayed = [3, 4];
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 4;
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.meterAnchor = { wholeNotes: 0.75, measures: 1 };
        targetTurtle.singer.beatList = [1];
        targetTurtle.singer.factorList = [];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(1);
        expect(targetTurtle.singer.currentMeasure).toBe(2);
        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("__beat_1_0__");
    });

    // Each case plays one note per beat: an optional quarter-note pickup, then the first
    // meter, then the second. fired lists the beats after the pickup the event fires on.
    it.each([
        { from: [3, 4], to: [4, 4], pickup: 0, notes: [3, 8], every: 4, fired: [4, 8] },
        { from: [3, 4], to: [4, 4], pickup: 1 / 4, notes: [3, 8], every: 4, fired: [4, 8] },
        { from: [4, 4], to: [6, 8], pickup: 0, notes: [4, 12], every: 6, fired: [6, 12] },
        { from: [4, 4], to: [6, 8], pickup: 1 / 4, notes: [4, 12], every: 6, fired: [6, 12] },
        { from: [4, 4], to: [6, 8], pickup: 1 / 4, notes: [4, 12], every: 4, fired: [4, 8, 12, 16] }
    ])(
        "keeps 'every $every beats' counting the beats played from $from to $to, pickup $pickup",
        ({ from, to, pickup, notes, every, fired }) => {
            Object.assign(targetTurtle.singer, {
                pickup,
                beatsPerMeasure: from[0],
                noteValuePerBeat: from[1],
                meterAnchor: null,
                beatList: [],
                factorList: [every]
            });
            const durations = [
                ...(pickup ? [pickup] : []),
                ...Array(notes[0]).fill(1 / from[1]),
                ...Array(notes[1]).fill(1 / to[1])
            ];
            const firstBeat = pickup ? 1 : 0;
            const changeAt = firstBeat + notes[0];
            const firedOn = [];
            let wholeNotes = 0;
            durations.forEach((duration, n) => {
                targetTurtle.singer.notesPlayed = [wholeNotes * 64, 64];
                if (n === changeAt) {
                    targetTurtle.singer.meterAnchor = getMeterAnchor(targetTurtle.singer);
                    targetTurtle.singer.beatsPerMeasure = to[0];
                    targetTurtle.singer.noteValuePerBeat = to[1];
                }
                targetTurtle.singer.inNoteBlock = [];
                activity.stage.dispatchEvent.mockClear();

                Singer.RhythmActions.playNote(duration, "note", 0, 1);

                const calls = activity.stage.dispatchEvent.mock.calls;
                if (calls.some(call => call[0] === "__beat_" + every + "_0__")) {
                    firedOn.push(n + 1 - firstBeat);
                }
                wholeNotes += duration;
            });
            expect(firedOn).toEqual(fired);
        }
    );

    it("triggers everybeat event when beatList contains 'everybeat'", () => {
        targetTurtle.singer.notesPlayed = [1, 1]; // pickup crossed
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.beatList = ["everybeat"];
        targetTurtle.singer.factorList = [];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("__everybeat_0__");
    });

    it("triggers specific beat event when beatList contains current beat", () => {
        // setup so beat = 2
        targetTurtle.singer.notesPlayed = [1, 1]; // 1 beat played
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        targetTurtle.singer.beatList = [2];
        targetTurtle.singer.factorList = [];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(2);
        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("__beat_2_0__");
    });

    it("triggers offbeat event when beatList contains 'offbeat' and beat > 1", () => {
        // make beat = 2
        targetTurtle.singer.notesPlayed = [1, 1]; // beat = 1 → beatValue = 2
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        targetTurtle.singer.beatList = ["offbeat"];
        targetTurtle.singer.factorList = [];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(2);
        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("__offbeat_0__");
    });
    it("triggers factorList beat event when beat matches factor", () => {
        // beat = 2
        targetTurtle.singer.notesPlayed = [1, 1]; // beatValue = 2
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        targetTurtle.singer.beatList = [];
        targetTurtle.singer.factorList = [2];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("__beat_2_0__");
    });
    it("does not recompute beat/measure when already inside a note block", () => {
        targetTurtle.singer.inNoteBlock = [1];
        targetTurtle.singer.currentBeat = 7;
        targetTurtle.singer.currentMeasure = 9;

        Singer.RhythmActions.playNote(1, "note", 0, 2);

        expect(targetTurtle.singer.currentBeat).toBe(7);
        expect(targetTurtle.singer.currentMeasure).toBe(9);
    });

    it("divides (not multiplies) notesPlayed when checking whether pickup was crossed", () => {
        targetTurtle.singer.notesPlayed = [1, 4]; // 1/4 = 0.25 < 0.3 (not crossed); 1*4 = 4, not < 0.3
        targetTurtle.singer.pickup = 0.3;

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(0);
        expect(targetTurtle.singer.currentMeasure).toBe(0);
    });

    it("does not treat the pickup boundary itself as crossed", () => {
        targetTurtle.singer.notesPlayed = [1, 2]; // ratio === pickup
        targetTurtle.singer.pickup = 0.5;

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(1);
        expect(targetTurtle.singer.currentMeasure).toBe(1);
    });

    it("subtracts pickup (not adds) when computing beat", () => {
        targetTurtle.singer.notesPlayed = [3, 1];
        targetTurtle.singer.pickup = 1;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(3);
        expect(targetTurtle.singer.currentMeasure).toBe(1);
    });

    it("increments measureValue (not decrements) across multiple measures", () => {
        targetTurtle.singer.notesPlayed = [10, 1];
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.currentBeat).toBe(3);
        expect(targetTurtle.singer.currentMeasure).toBe(3);
    });

    it("computes thisBeat as beatValue plus (not minus) the prior-measures offset", () => {
        targetTurtle.singer.notesPlayed = [10, 1]; // beatValue=3, currentMeasure=3
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.noteValuePerBeat = 1;
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.factorList = [11]; // thisBeat = 3 + 4*(3-1) = 11

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("__beat_11_0__");
    });

    it("does not dispatch everybeat when beatList excludes it", () => {
        targetTurtle.singer.notesPlayed = [1, 1];
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.beatList = ["somethingelse"];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(activity.stage.dispatchEvent).not.toHaveBeenCalledWith(
            expect.stringContaining("everybeat")
        );
    });

    it("does not dispatch offbeat when beatValue is not greater than 1", () => {
        targetTurtle.singer.notesPlayed = [0, 1]; // beatValue = 1
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.beatList = ["offbeat"];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(activity.stage.dispatchEvent).not.toHaveBeenCalledWith("__offbeat_0__");
    });

    it("does not dispatch a factorList event for a factor that does not evenly divide the beat", () => {
        targetTurtle.singer.notesPlayed = [1, 1]; // beatValue = 2
        targetTurtle.singer.pickup = 0;
        targetTurtle.singer.beatsPerMeasure = 4;
        targetTurtle.singer.factorList = [3];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(activity.stage.dispatchEvent).not.toHaveBeenCalledWith(
            expect.stringContaining("__beat_3_")
        );
    });

    it("inverts value only for newnote blocks, not for note/osctime blocks", () => {
        Singer.RhythmActions.playNote(4, "newnote", 0, 1);
        expect(targetTurtle.singer.noteValue[1]).toBe(4);

        targetTurtle.singer.inNoteBlock = [];
        Singer.RhythmActions.playNote(4, "note", 0, 2);
        expect(targetTurtle.singer.noteValue[2]).toBe(0.25);
    });

    it("divides (not multiplies) by beatFactor when computing noteValue", () => {
        targetTurtle.singer.beatFactor = 2;

        Singer.RhythmActions.playNote(4, "note", 0, 1);

        expect(targetTurtle.singer.noteValue[1]).toBeCloseTo(0.125);
    });

    it.each([
        ["Dot", "doRhythmicDot", 1, 750],
        ["Multiply note value", "multiplyNoteValue", 2, 1000]
    ])("makes a Milliseconds note longer inside %s", (_name, action, factor, milliseconds) => {
        Singer.RhythmActions[action](factor, 0, 1);
        Singer.RhythmActions.playNote(500, "osctime", 0, 2);

        expect(1 / targetTurtle.singer.noteValue[2]).toBeCloseTo(milliseconds);
    });

    it("pushes to both neighbor beat arrays with correct values when nextBeat is valid", () => {
        targetTurtle.singer.inNeighbor = [1];
        targetTurtle.singer.neighborNoteValue = [0.25];
        targetTurtle.singer.beatFactor = 1;

        Singer.RhythmActions.playNote(1, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(targetTurtle.singer.neighborArgBeat).toEqual([4]);
        expect(targetTurtle.singer.neighborArgCurrentBeat).toEqual([2]);
    });

    it("keeps the neighbor beat arrays in sync when nextBeat is invalid", () => {
        targetTurtle.singer.inNeighbor = [1];
        targetTurtle.singer.neighborNoteValue = [1];
        targetTurtle.singer.beatFactor = 1;
        activity.errorMsg = jest.fn();

        Singer.RhythmActions.playNote(1, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Neighbor note value is too large for the current note duration.",
            1
        );
        expect(targetTurtle.singer.neighborArgBeat).toEqual([1]);
        expect(targetTurtle.singer.neighborArgCurrentBeat).toEqual([null]);
    });

    it("divides (not multiplies) by noteBeatValue when computing nextBeat", () => {
        targetTurtle.singer.inNeighbor = [1];
        targetTurtle.singer.neighborNoteValue = [0.1];
        targetTurtle.singer.beatFactor = 1;

        // noteBeatValue = 4 (blkName "note"); nextBeat = 1/4 - 0.2 = 0.05
        Singer.RhythmActions.playNote(4, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(targetTurtle.singer.neighborArgCurrentBeat[0]).toBeCloseTo(20);
    });

    it("treats a nextBeat of exactly 0 as invalid (boundary of the <= 0 check)", () => {
        targetTurtle.singer.inNeighbor = [1];
        targetTurtle.singer.neighborNoteValue = [0.5];
        targetTurtle.singer.beatFactor = 1;
        activity.errorMsg = jest.fn();

        // noteBeatValue = 1 ("note", value 1); nextBeat = 1/1 - 2*0.5 = 0
        Singer.RhythmActions.playNote(1, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(activity.errorMsg).toHaveBeenCalled();
        expect(targetTurtle.singer.neighborArgCurrentBeat).toEqual([null]);
    });

    it("skips the neighbor block and processNote when inNoteBlock is unwound before the listener fires", () => {
        Singer.RhythmActions.playNote(1, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];

        targetTurtle.singer.inNoteBlock = [];
        Singer.processNote.mockClear();

        listener();

        expect(Singer.processNote).not.toHaveBeenCalled();
    });

    it("does not touch neighbor arrays when inNeighbor is empty", () => {
        targetTurtle.singer.inNeighbor = [];

        Singer.RhythmActions.playNote(1, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(targetTurtle.singer.neighborArgBeat).toEqual([]);
        expect(targetTurtle.singer.neighborArgCurrentBeat).toEqual([]);
    });

    it("calls notationVoices with the outgoing inNoteBlock length and resets multipleVoices/pitchBlocks/drumBlocks only once fully unwound", () => {
        activity.logo.pitchBlocks = ["stale"];
        activity.logo.drumBlocks = ["stale"];

        Singer.RhythmActions.playNote(1, "note", 0, 10);
        const outerListener = activity.logo.setTurtleListener.mock.calls[0][2];

        Singer.RhythmActions.playNote(1, "note", 0, 20);
        const innerListener = activity.logo.setTurtleListener.mock.calls[1][2];

        expect(targetTurtle.singer.multipleVoices).toBe(true);

        innerListener();

        expect(activity.logo.notation.notationVoices).toHaveBeenCalledWith(0, 2);
        expect(activity.logo.notation.notationVoices).not.toHaveBeenCalledWith(0, 0);
        expect(targetTurtle.singer.multipleVoices).toBe(true);
        expect(activity.logo.pitchBlocks).toEqual(["stale"]);
        expect(activity.logo.drumBlocks).toEqual(["stale"]);

        outerListener();

        expect(activity.logo.notation.notationVoices).toHaveBeenCalledWith(0, 1);
        expect(activity.logo.notation.notationVoices).toHaveBeenCalledWith(0, 0);
        expect(targetTurtle.singer.multipleVoices).toBe(false);
        expect(activity.logo.pitchBlocks).toEqual([]);
        expect(activity.logo.drumBlocks).toEqual([]);
    });

    it("removes the last (not an arbitrary) entry from inNoteBlock on unwind", () => {
        targetTurtle.singer.inNoteBlock = [10, 20];
        targetTurtle.singer.noteValue = { 10: 1, 20: 1, 30: 1 };

        Singer.RhythmActions.playNote(1, "note", 0, 30);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(targetTurtle.singer.inNoteBlock).toEqual([10, 20]);
    });

    it("clears pitchBlocks and drumBlocks only once inNoteBlock is fully unwound", () => {
        activity.logo.pitchBlocks = ["stale"];
        activity.logo.drumBlocks = ["stale"];

        Singer.RhythmActions.playNote(1, "note", 0, 1);
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        expect(activity.logo.pitchBlocks).toEqual([]);
        expect(activity.logo.drumBlocks).toEqual([]);
    });

    it("adds rest note when inside a note block", () => {
        // setup: one active note block
        targetTurtle.singer.inNoteBlock = [1];
        targetTurtle.singer.beatFactor = 1;

        targetTurtle.singer.notePitches[1] = [];
        targetTurtle.singer.noteOctaves[1] = [];
        targetTurtle.singer.noteCents[1] = [];
        targetTurtle.singer.noteHertz[1] = [];
        targetTurtle.singer.noteBeatValues[1] = [];

        Singer.RhythmActions.playRest(0);

        expect(targetTurtle.singer.notePitches[1]).toContain("rest");
        expect(targetTurtle.singer.noteOctaves[1]).toContain(4);
        expect(targetTurtle.singer.noteCents[1]).toContain(0);
        expect(targetTurtle.singer.noteHertz[1]).toContain(0);
        expect(targetTurtle.singer.noteBeatValues[1]).toContain(1);
        expect(targetTurtle.singer.pushedNote).toBe(true);
    });
    it("does nothing when inNoteBlock is empty", () => {
        targetTurtle.singer.inNoteBlock = [];

        expect(() => Singer.RhythmActions.playRest(0)).not.toThrow();
        expect(targetTurtle.singer.pushedNote).toBeUndefined();
    });
    it("never pushes a rest when inNoteBlock is empty, even if notePitches has a matching stray entry", () => {
        targetTurtle.singer.inNoteBlock = [];
        targetTurtle.singer.notePitches = { undefined: [] };
        targetTurtle.singer.noteOctaves = { undefined: [] };
        targetTurtle.singer.noteCents = { undefined: [] };
        targetTurtle.singer.noteHertz = { undefined: [] };
        targetTurtle.singer.noteBeatValues = { undefined: [] };

        Singer.RhythmActions.playRest(0);

        expect(targetTurtle.singer.pushedNote).toBeUndefined();
        expect(targetTurtle.singer.notePitches.undefined).toEqual([]);
    });

    it("does not push a rest when the active note has no pitches array yet", () => {
        targetTurtle.singer.inNoteBlock = [7];
        targetTurtle.singer.notePitches = {};

        expect(() => Singer.RhythmActions.playRest(0)).not.toThrow();
        expect(targetTurtle.singer.pushedNote).toBeUndefined();
    });
    it("updates dotCount and beatFactor for valid dot value", () => {
        targetTurtle.singer.dotCount = 0;
        targetTurtle.singer.beatFactor = 1;

        Singer.RhythmActions.doRhythmicDot(1, 0, 1);

        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).not.toBe(1);
    });

    it("shows error when dot value is -1", () => {
        targetTurtle.singer.dotCount = 0;
        targetTurtle.singer.beatFactor = 1;

        activity.errorMsg = jest.fn();

        Singer.RhythmActions.doRhythmicDot(-1, 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "An argument of -1 results in a note value of 0.",
            1
        );
        expect(targetTurtle.singer.dotCount).toBe(0);
    });

    it("updates dotCount and beatFactor correctly for negative dot values (fractional dots)", () => {
        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, fn) => {
            listener = fn;
        });

        targetTurtle.singer.dotCount = 0;
        targetTurtle.singer.beatFactor = 1;

        // value = -2 means half dot, i.e., increase dotCount by -1 / -2 = 0.5
        Singer.RhythmActions.doRhythmicDot(-2, 0, 1);

        expect(targetTurtle.singer.dotCount).toBe(0.5);
        expect(targetTurtle.singer.beatFactor).not.toBe(1);

        // Call the listener to simulate the teardown
        listener();

        expect(targetTurtle.singer.dotCount).toBe(0);
        expect(targetTurtle.singer.beatFactor).toBe(1);
    });

    it("multiplies (not divides) beatFactor by currentDotFactor and round-trips through the listener", () => {
        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, fn) => {
            listener = fn;
        });

        targetTurtle.singer.dotCount = 1;
        targetTurtle.singer.beatFactor = 2;

        Singer.RhythmActions.doRhythmicDot(3, 0, 1);

        expect(targetTurtle.singer.dotCount).toBe(4);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1.5483870967741935);

        listener();

        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(2);
    });

    it("treats a dot value of exactly 0 as non-negative, leaving dotCount and beatFactor unchanged through the full lifecycle", () => {
        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, fn) => {
            listener = fn;
        });

        targetTurtle.singer.dotCount = 1;
        targetTurtle.singer.beatFactor = 2;

        Singer.RhythmActions.doRhythmicDot(0, 0, 1);

        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(2);

        listener();

        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(2);
    });

    it("rejects non-finite dot values (Infinity, -Infinity, NaN) and overflowing values (-Number.MIN_VALUE) without mutating rhythmic state or registering side effects", () => {
        const invalidValues = [
            Infinity,
            -Infinity,
            NaN,
            undefined,
            null,
            "invalid",
            -Number.MIN_VALUE
        ];

        const originalIsRun = global.MusicBlocks.isRun;
        try {
            invalidValues.forEach(val => {
                targetTurtle.singer.dotCount = 1;
                targetTurtle.singer.beatFactor = 2;

                activity.errorMsg = jest.fn();
                activity.logo.setDispatchBlock = jest.fn();
                activity.logo.setTurtleListener = jest.fn();
                activity.blocks.blockList = { 1: {} };

                const mockMouse = { MB: { listeners: [] } };
                global.MusicBlocks.isRun = true;
                global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

                Singer.RhythmActions.doRhythmicDot(val, 0, 1);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Dot value must be a finite number.",
                    1
                );
                expect(targetTurtle.singer.dotCount).toBe(1);
                expect(targetTurtle.singer.beatFactor).toBe(2);
                expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
                expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
                expect(mockMouse.MB.listeners).toHaveLength(0);
            });
        } finally {
            global.MusicBlocks.isRun = originalIsRun;
        }
    });

    it("rejects -Number.MIN_VALUE whose derived increment overflows to Infinity", () => {
        expect(Number.isFinite(-Number.MIN_VALUE)).toBe(true);
        expect(Number.isFinite(-1 / -Number.MIN_VALUE)).toBe(false);

        targetTurtle.singer.dotCount = 1;
        targetTurtle.singer.beatFactor = 2;

        activity.errorMsg = jest.fn();
        activity.logo.setDispatchBlock = jest.fn();
        activity.logo.setTurtleListener = jest.fn();
        activity.blocks.blockList = { 1: {} };

        const mockMouse = { MB: { listeners: [] } };
        const originalIsRun = global.MusicBlocks.isRun;
        global.MusicBlocks.isRun = true;
        global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

        try {
            Singer.RhythmActions.doRhythmicDot(-Number.MIN_VALUE, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith("Dot value must be a finite number.", 1);
            expect(targetTurtle.singer.dotCount).toBe(1);
            expect(targetTurtle.singer.beatFactor).toBe(2);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
            expect(mockMouse.MB.listeners).toHaveLength(0);
        } finally {
            global.MusicBlocks.isRun = originalIsRun;
        }
    });

    it("rejects finite input when resulting dotCount would overflow to Infinity", () => {
        targetTurtle.singer.dotCount = Number.MAX_VALUE;
        targetTurtle.singer.beatFactor = 1;

        activity.errorMsg = jest.fn();
        activity.logo.setDispatchBlock = jest.fn();
        activity.logo.setTurtleListener = jest.fn();
        activity.blocks.blockList = { 1: {} };

        Singer.RhythmActions.doRhythmicDot(Number.MAX_VALUE, 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith("Dot value must be a finite number.", 1);
        expect(targetTurtle.singer.dotCount).toBe(Number.MAX_VALUE);
        expect(targetTurtle.singer.beatFactor).toBe(1);
        expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("rejects valid dot input when computed candidate beatFactor overflows or is non-positive", () => {
        targetTurtle.singer.dotCount = 1;
        targetTurtle.singer.beatFactor = Number.MAX_VALUE;

        activity.errorMsg = jest.fn();
        activity.logo.setDispatchBlock = jest.fn();
        activity.logo.setTurtleListener = jest.fn();
        activity.blocks.blockList = { 1: {} };

        // dotCount 1 -> currentDotFactor = 1.5; newDotCount 2 -> newDotFactor = 1.75;
        // beatFactor * 1.5 overflows Number.MAX_VALUE to Infinity
        Singer.RhythmActions.doRhythmicDot(1, 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith("Dot value must be a finite number.", 1);
        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBe(Number.MAX_VALUE);
        expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("nested dot blocks: invalid inner dot block does not corrupt outer dot block state or its cleanup", () => {
        const listeners = {};
        activity.logo.setTurtleListener = jest.fn((_, name, cb) => {
            listeners[name] = cb;
        });
        activity.errorMsg = jest.fn();
        activity.blocks.blockList = { 1: {}, 2: {}, 3: {}, 4: {} };

        targetTurtle.singer.dotCount = 0;
        targetTurtle.singer.beatFactor = 1;

        // Valid outer block 1
        Singer.RhythmActions.doRhythmicDot(1, 0, 1);
        expect(targetTurtle.singer.dotCount).toBe(1);
        const outerBeatFactor = targetTurtle.singer.beatFactor;
        expect(outerBeatFactor).not.toBe(1);
        const outerListener = listeners[getDotListenerName(1)];
        expect(outerListener).toBeDefined();

        // Clear recorded listener so we can check if invalid inner block registers one
        delete listeners[getDotListenerName(1)];

        // Invalid inner block 2 with Infinity
        Singer.RhythmActions.doRhythmicDot(Infinity, 0, 2);
        expect(activity.errorMsg).toHaveBeenCalledWith("Dot value must be a finite number.", 2);
        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBe(outerBeatFactor);
        expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);

        // Invalid inner block 3 with NaN
        Singer.RhythmActions.doRhythmicDot(NaN, 0, 3);
        expect(activity.errorMsg).toHaveBeenCalledWith("Dot value must be a finite number.", 3);
        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBe(outerBeatFactor);
        expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);

        // Invalid inner block 4 with -Number.MIN_VALUE
        Singer.RhythmActions.doRhythmicDot(-Number.MIN_VALUE, 0, 4);
        expect(activity.errorMsg).toHaveBeenCalledWith("Dot value must be a finite number.", 4);
        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBe(outerBeatFactor);
        expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);

        // Teardown outer block
        outerListener();
        expect(targetTurtle.singer.dotCount).toBe(0);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
    });

    it("nested valid dot blocks preserve and restore dotCount and beatFactor through sequential teardown", () => {
        const listeners = {};
        activity.logo.setTurtleListener = jest.fn((_, name, cb) => {
            listeners[name] = cb;
        });

        targetTurtle.singer.dotCount = 1;
        targetTurtle.singer.beatFactor = 2;

        // Outer dot block: +1
        Singer.RhythmActions.doRhythmicDot(1, 0, 1);
        expect(targetTurtle.singer.dotCount).toBe(2);
        const intermediateBeatFactor = targetTurtle.singer.beatFactor;
        expect(listeners[getDotListenerName(1)]).toBeDefined();

        // Inner dot block: +2
        Singer.RhythmActions.doRhythmicDot(2, 0, 2);
        expect(targetTurtle.singer.dotCount).toBe(4);
        expect(listeners[getDotListenerName(2)]).toBeDefined();

        // Teardown inner dot block
        listeners[getDotListenerName(2)]();
        expect(targetTurtle.singer.dotCount).toBe(2);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(intermediateBeatFactor);

        // Teardown outer dot block
        listeners[getDotListenerName(1)]();
        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(2);
    });

    describe("nested dot blocks listener collision & clamp dispatch lifecycle", () => {
        let listeners;
        let stageEvents;
        let endOfClampSignals;

        beforeEach(() => {
            listeners = {};
            stageEvents = {};
            endOfClampSignals = {};

            targetTurtle.listeners = listeners;
            targetTurtle.endOfClampSignals = endOfClampSignals;
            targetTurtle.singer.dotCount = 0;
            targetTurtle.singer.beatFactor = 1;

            // Faithful implementation of logo.setTurtleListener from js/logo.js
            activity.logo.setTurtleListener = jest.fn(
                (turIdx, listenerName, listener, persistent = false) => {
                    if (listenerName in listeners) {
                        delete stageEvents[listenerName];
                        delete listeners[listenerName];
                    }
                    listener.persistent = persistent;
                    listeners[listenerName] = listener;
                    stageEvents[listenerName] = listener;
                }
            );

            // Faithful implementation of logo.setDispatchBlock from js/logo.js
            activity.logo.setDispatchBlock = jest.fn((blk, turIdx, listenerName) => {
                const block = activity.blocks.blockList[blk];
                if (!block || !block.connections) return;
                const nextBlock = block.connections[block.connections.length - 1];
                if (nextBlock !== null && nextBlock !== undefined) {
                    if (!endOfClampSignals[nextBlock]) {
                        endOfClampSignals[nextBlock] = [];
                    }
                    endOfClampSignals[nextBlock].push(listenerName);
                }
            });

            activity.logo.stage.removeEventListener.mockImplementation((name, callback) => {
                if (stageEvents[name] === callback) {
                    delete stageEvents[name];
                }
            });

            // Faithful implementation of stage.dispatchEvent
            activity.stage.dispatchEvent = jest.fn(signal => {
                if (typeof signal === "string" && stageEvents[signal]) {
                    stageEvents[signal]();
                }
            });
        });

        function triggerClampEnd(hiddenBlockId) {
            Logo.dispatchClampSignals(endOfClampSignals[hiddenBlockId], activity.stage, listeners);
        }

        it("assigns distinct block-specific listener names preventing callback overwriting and ensures each clamp executes its own cleanup once", () => {
            activity.blocks.blockList = {
                10: { connections: [null, 1, 2, 11] }, // outer Dot block (closing hidden block 11)
                20: { connections: [10, 3, 4, 21] } // inner Dot block (closing hidden block 21)
            };

            // Outer Dot block (blk 10): 1 dot
            Singer.RhythmActions.doRhythmicDot(1, 0, 10);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                10,
                0,
                getDotListenerName(10)
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                getDotListenerName(10),
                expect.any(Function)
            );
            expect(listeners[getDotListenerName(10)]).toBeDefined();
            expect(endOfClampSignals[11]).toEqual([getDotListenerName(10)]);
            expect(targetTurtle.singer.dotCount).toBe(1);
            const outerBeatFactor = targetTurtle.singer.beatFactor;

            // Inner Dot block (blk 20): 2 dots
            Singer.RhythmActions.doRhythmicDot(2, 0, 20);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                20,
                0,
                getDotListenerName(20)
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                getDotListenerName(20),
                expect.any(Function)
            );

            // CRITICAL: Outer listener must NOT be replaced/removed by inner listener registration
            expect(listeners[getDotListenerName(10)]).toBeDefined();
            expect(listeners[getDotListenerName(20)]).toBeDefined();
            expect(endOfClampSignals[21]).toEqual([getDotListenerName(20)]);
            expect(targetTurtle.singer.dotCount).toBe(3);

            // Trigger inner clamp end (block 21)
            triggerClampEnd(21);
            expect(activity.stage.dispatchEvent).toHaveBeenCalledWith(getDotListenerName(20));
            expect(targetTurtle.singer.dotCount).toBe(1);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(outerBeatFactor);

            // Outer listener must remain registered and intact
            expect(listeners[getDotListenerName(10)]).toBeDefined();

            // Trigger outer clamp end (block 11)
            triggerClampEnd(11);
            expect(activity.stage.dispatchEvent).toHaveBeenCalledWith(getDotListenerName(10));
            expect(targetTurtle.singer.dotCount).toBe(0);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
            expect(Number.isFinite(targetTurtle.singer.beatFactor)).toBe(true);
            expect(Number.isFinite(targetTurtle.singer.dotCount)).toBe(true);
        });

        it("demonstrates the listener-replacement collision if non-distinct names are used vs verified fix", () => {
            activity.blocks.blockList = {
                10: { connections: [null, 1, 2, 11] },
                20: { connections: [10, 3, 4, 21] }
            };

            // Both blocks executed
            Singer.RhythmActions.doRhythmicDot(1, 0, 10);
            Singer.RhythmActions.doRhythmicDot(2, 0, 20);

            // Names are distinct
            expect(Object.keys(listeners)).toContain(getDotListenerName(10));
            expect(Object.keys(listeners)).toContain(getDotListenerName(20));
            expect(Object.keys(listeners)).toHaveLength(2);

            // Dispatches are isolated: invoking inner signal does not invoke outer listener
            const outerName = getDotListenerName(10);
            const innerName = getDotListenerName(20);

            triggerClampEnd(21);
            expect(activity.stage.dispatchEvent.mock.calls).toEqual([[innerName]]);
            expect(listeners[innerName]).toBeUndefined();
            expect(listeners[outerName]).toBeDefined();

            triggerClampEnd(11);
            expect(activity.stage.dispatchEvent.mock.calls).toEqual([[innerName], [outerName]]);
            expect(listeners[outerName]).toBeUndefined();
        });

        it("unwinds deeply nested dot blocks (3 levels) sequentially restoring state at each level", () => {
            activity.blocks.blockList = {
                1: { connections: [null, null, null, 101] },
                2: { connections: [1, null, null, 102] },
                3: { connections: [2, null, null, 103] }
            };

            targetTurtle.singer.dotCount = 0;
            targetTurtle.singer.beatFactor = 1;

            // Level 1: +1 dot
            Singer.RhythmActions.doRhythmicDot(1, 0, 1);
            expect(targetTurtle.singer.dotCount).toBe(1);
            const level1BeatFactor = targetTurtle.singer.beatFactor;

            // Level 2: +1 dot
            Singer.RhythmActions.doRhythmicDot(1, 0, 2);
            expect(targetTurtle.singer.dotCount).toBe(2);
            const level2BeatFactor = targetTurtle.singer.beatFactor;

            // Level 3: +1 dot
            Singer.RhythmActions.doRhythmicDot(1, 0, 3);
            expect(targetTurtle.singer.dotCount).toBe(3);

            expect(Object.keys(listeners)).toEqual(
                expect.arrayContaining([
                    getDotListenerName(1),
                    getDotListenerName(2),
                    getDotListenerName(3)
                ])
            );

            // Unwind level 3
            triggerClampEnd(103);
            expect(targetTurtle.singer.dotCount).toBe(2);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(level2BeatFactor);

            // Unwind level 2
            triggerClampEnd(102);
            expect(targetTurtle.singer.dotCount).toBe(1);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(level1BeatFactor);

            // Unwind level 1
            triggerClampEnd(101);
            expect(targetTurtle.singer.dotCount).toBe(0);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
        });

        it("keeps the outer Dot active until the shared exit is revisited", () => {
            activity.blocks.blockList = {
                10: { connections: [null, 1, 2, 11] } // Dot block 10 with hidden clamp-end block 11
            };

            targetTurtle.singer.dotCount = 0;
            targetTurtle.singer.beatFactor = 1;

            // Outer execution of Dot block 10 (+1 dot)
            Singer.RhythmActions.doRhythmicDot(1, 0, 10);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                10,
                0,
                getDotListenerName(10)
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                getDotListenerName(10),
                expect.any(Function)
            );
            expect(listeners[getDotListenerName(10)]).toBeDefined();
            expect(endOfClampSignals[11]).toEqual([getDotListenerName(10)]);
            expect(targetTurtle.singer.dotCount).toBe(1);
            const outerBeatFactor = targetTurtle.singer.beatFactor;

            // Recursive re-entry into the SAME Dot block 10 (+2 dots) before outer clamp ends
            Singer.RhythmActions.doRhythmicDot(2, 0, 10);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                10,
                0,
                getDotListenerName(10, 1)
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                getDotListenerName(10, 1),
                expect.any(Function)
            );

            // CRITICAL: Both outer and inner listeners are retained; outer is NOT replaced
            expect(listeners[getDotListenerName(10)]).toBeDefined();
            expect(listeners[getDotListenerName(10, 1)]).toBeDefined();
            expect(endOfClampSignals[11]).toEqual([
                getDotListenerName(10),
                getDotListenerName(10, 1)
            ]);
            expect(targetTurtle.singer.dotCount).toBe(3);

            const outerName = getDotListenerName(10);
            const innerName = getDotListenerName(10, 1);
            triggerClampEnd(11);
            expect(endOfClampSignals[11]).toEqual([outerName]);
            expect(activity.stage.dispatchEvent.mock.calls).toEqual([[innerName]]);
            expect(listeners[innerName]).toBeUndefined();
            expect(listeners[outerName]).toBeDefined();
            expect(targetTurtle.singer.dotCount).toBe(1);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(outerBeatFactor);

            // Trigger clamp end of outer block
            triggerClampEnd(11);
            expect(endOfClampSignals[11]).toEqual([]);
            expect(activity.stage.dispatchEvent.mock.calls).toEqual([[innerName], [outerName]]);
            expect(listeners[outerName]).toBeUndefined();
            expect(targetTurtle.singer.dotCount).toBe(0);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
            expect(Number.isFinite(targetTurtle.singer.dotCount)).toBe(true);
            expect(Number.isFinite(targetTurtle.singer.beatFactor)).toBe(true);
        });

        it("restores one of three Dot activations per visit to the same exit", () => {
            activity.blocks.blockList = {
                5: { connections: [null, null, null, 55] }
            };

            targetTurtle.singer.dotCount = 0;
            targetTurtle.singer.beatFactor = 1;

            // Level 1: +1 dot on block 5
            Singer.RhythmActions.doRhythmicDot(1, 0, 5);
            expect(targetTurtle.singer.dotCount).toBe(1);
            const level1BeatFactor = targetTurtle.singer.beatFactor;

            // Level 2: +1 dot on block 5 (re-entry)
            Singer.RhythmActions.doRhythmicDot(1, 0, 5);
            expect(targetTurtle.singer.dotCount).toBe(2);
            const level2BeatFactor = targetTurtle.singer.beatFactor;

            // Level 3: +1 dot on block 5 (re-entry)
            Singer.RhythmActions.doRhythmicDot(1, 0, 5);
            expect(targetTurtle.singer.dotCount).toBe(3);

            expect(Object.keys(listeners)).toEqual(
                expect.arrayContaining([
                    getDotListenerName(5),
                    getDotListenerName(5, 1),
                    getDotListenerName(5, 2)
                ])
            );
            expect(endOfClampSignals[55]).toEqual([
                getDotListenerName(5),
                getDotListenerName(5, 1),
                getDotListenerName(5, 2)
            ]);

            // Unwind level 3
            triggerClampEnd(55);
            expect(targetTurtle.singer.dotCount).toBe(2);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(level2BeatFactor);

            // Unwind level 2
            triggerClampEnd(55);
            expect(targetTurtle.singer.dotCount).toBe(1);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(level1BeatFactor);

            // Unwind level 1
            triggerClampEnd(55);
            expect(targetTurtle.singer.dotCount).toBe(0);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
        });

        it("uses unique dot listener names when blk is omitted, without reusing completed names", () => {
            Singer.RhythmActions.doRhythmicDot(1, 0, undefined);
            Singer.RhythmActions.doRhythmicDot(1, 0, undefined);

            const first = getDotListenerName(undefined);
            const second = getDotListenerName(undefined, 1);

            expect(first).toBeDefined();
            expect(second).toBeDefined();
            expect(first).not.toBe(second);

            listeners[second]();
            listeners[first]();

            expect(Object.keys(listeners)).toHaveLength(0);
            expect(targetTurtle.singer.dotCount).toBe(0);

            Singer.RhythmActions.doRhythmicDot(1, 0, undefined);

            const third = getDotListenerName(undefined, 2);

            expect(third).toBeDefined();
            expect(new Set([first, second, third]).size).toBe(3);

            listeners[third]();

            expect(targetTurtle.singer.dotCount).toBe(0);
            expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
        });
    });

    it("preserves fractional-dot semantics (-2) with non-default initial state and restores on cleanup", () => {
        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, fn) => {
            listener = fn;
        });

        targetTurtle.singer.dotCount = 1;
        targetTurtle.singer.beatFactor = 2;

        Singer.RhythmActions.doRhythmicDot(-2, 0, 1);

        // value = -2 means half dot: increases dotCount by -1 / -2 = 0.5
        expect(targetTurtle.singer.dotCount).toBe(1.5);
        expect(targetTurtle.singer.beatFactor).not.toBe(2);

        listener();

        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(2);
    });

    it("subsequent note-duration calculations remain correct following invalid input", () => {
        const listeners = {};
        activity.logo.setTurtleListener = jest.fn((_, name, cb) => {
            listeners[name] = cb;
        });
        activity.errorMsg = jest.fn();
        activity.blocks.blockList = {
            1: {},
            2: {},
            3: {},
            4: {},
            5: {},
            6: {},
            7: {},
            8: {},
            9: {}
        };

        targetTurtle.singer.dotCount = 0;
        targetTurtle.singer.beatFactor = 1;

        // Standalone invalid dot inputs: state remains uncorrupted
        Singer.RhythmActions.doRhythmicDot(Infinity, 0, 1);
        Singer.RhythmActions.doRhythmicDot(NaN, 0, 2);
        Singer.RhythmActions.doRhythmicDot(-Infinity, 0, 3);
        Singer.RhythmActions.doRhythmicDot(-Number.MIN_VALUE, 0, 4);

        // Note duration calculation immediately following invalid input remains correct
        Singer.RhythmActions.playNote(2, "note", 0, 5);
        expect(targetTurtle.singer.noteValue[5]).toBeCloseTo(0.5);
        expect(Number.isFinite(targetTurtle.singer.noteValue[5])).toBe(true);

        // Nested context: valid outer dot, rejected inner dot, subsequent note calculation
        Singer.RhythmActions.doRhythmicDot(1, 0, 6);
        const outerListener = listeners[getDotListenerName(6)];
        expect(outerListener).toBeDefined();
        delete listeners[getDotListenerName(6)];

        Singer.RhythmActions.doRhythmicDot(NaN, 0, 7);
        expect(listeners[getDotListenerName(7)]).toBeUndefined();

        Singer.RhythmActions.playNote(1, "note", 0, 8);
        // beatFactor is 2/3 (for 1 dot, duration factor 1.5), noteValue is 1 / (1 * (2/3)) = 1.5
        expect(targetTurtle.singer.noteValue[8]).toBeCloseTo(1.5);
        expect(Number.isFinite(targetTurtle.singer.noteValue[8])).toBe(true);

        // Cleanup outer dot block
        outerListener();
        expect(targetTurtle.singer.dotCount).toBe(0);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);

        Singer.RhythmActions.playNote(1, "note", 0, 9);
        expect(targetTurtle.singer.noteValue[9]).toBeCloseTo(1);
        expect(Number.isFinite(targetTurtle.singer.noteValue[9])).toBe(true);
    });

    it("multiplies beatFactor correctly", () => {
        targetTurtle.singer.beatFactor = 2;

        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);

        expect(targetTurtle.singer.beatFactor).toBe(1);
    });

    it.each([
        [2, 3],
        [2, 0.5]
    ])("restores beatFactor after nesting multiply %p around multiply %p", (outer, inner) => {
        // Like the real logo, a nested clamp replaces the listener of the same name,
        // so the inner listener is the one that fires at both clamp ends.
        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, fn) => {
            listener = fn;
        });

        Singer.RhythmActions.multiplyNoteValue(outer, 0, 1);
        Singer.RhythmActions.multiplyNoteValue(inner, 0, 2);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1 / (outer * inner));

        listener();
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1 / outer);

        listener();
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
        expect(targetTurtle.singer.beatFactorValues).toEqual([]);
    });

    it("preserves beatFactor when multiply factor is zero or invalid", () => {
        [0, null, undefined, NaN, "invalid"].forEach(factor => {
            targetTurtle.singer.beatFactor = 2;
            Singer.RhythmActions.multiplyNoteValue(factor, 0, 1);
            expect(targetTurtle.singer.beatFactor).toBe(2);
        });
    });

    it("restores the next note's timing after a nonzero subnormal beat factor", () => {
        Singer.RhythmActions.multiplyNoteValue(1e200, 0, 1);
        Singer.RhythmActions.multiplyNoteValue(1e123, 0, 2);
        expect(targetTurtle.singer.beatFactor).toBe(1e-323);

        const exit = activity.logo.setTurtleListener.mock.calls[1][2];
        exit();
        expect(targetTurtle.singer.beatFactor).toBe(1e-200);
        exit();
        expect(targetTurtle.singer.beatFactor).toBe(1);
        expect(targetTurtle.singer.beatFactorValues).toEqual([]);

        Singer.RhythmActions.playNote(4, "note", 0, 3);
        expect(targetTurtle.singer.noteValue[3]).toBe(0.25);
    });

    it("preserves a Beat Factor edit made inside a multiplier", () => {
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);
        targetTurtle.singer.beatFactor = 0.75;
        activity.logo.setTurtleListener.mock.calls[0][2]();
        expect(targetTurtle.singer.beatFactor).toBe(1.5);
    });

    it.each([true, false])("restores timing when Stop closes Multiply first: %p", first => {
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);
        Singer.RhythmActions.doRhythmicDot(1, 0, 2);
        const [multiply, dot] = activity.logo.setTurtleListener.mock.calls.map(call => call[2]);
        const exits = first ? [multiply, dot] : [dot, multiply];
        for (const exit of exits) exit();

        expect(targetTurtle.singer.dotCount).toBe(0);
        expect(targetTurtle.singer.beatFactor).toBe(1);
        Singer.RhythmActions.playNote(4, "note", 0, 3);
        expect(targetTurtle.singer.noteValue[3]).toBe(0.25);
    });

    it("preserves a Beat Factor edit when a Dot exits before Multiply", () => {
        Singer.RhythmActions.doRhythmicDot(1, 0, 1);
        Singer.RhythmActions.multiplyNoteValue(2, 0, 2);
        const [dot, multiply] = activity.logo.setTurtleListener.mock.calls.map(call => call[2]);
        targetTurtle.singer.beatFactor = 0.25;
        dot();
        multiply();
        expect(targetTurtle.singer.beatFactor).toBe(0.75);
    });

    function setupStopMouse(exitBlocks, initial = 1) {
        const { singer } = targetTurtle;
        singer.beatFactor = initial;
        singer.backward = [];
        singer.dropPendingNotes = jest.fn();
        targetTurtle.endOfClampSignals = {};
        targetTurtle.butNotThese = {};
        targetTurtle.listeners = {};
        activity.blocks.blockList = {};
        exitBlocks.forEach((exit, index) => {
            activity.blocks.blockList[index + 1] = {
                connections: [index || null, null, index + 2, exit]
            };
        });
        Object.assign(activity.logo, {
            turtles: activity.turtles,
            blockList: activity.blocks.blockList,
            deps: { utils: { last: global.last } },
            stage: {
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                dispatchEvent: name => targetTurtle.listeners[name]()
            },
            stepQueue: {},
            _invalidateTurtleRun: jest.fn(),
            setDispatchBlock: Logo.prototype.setDispatchBlock,
            setTurtleListener: Logo.prototype.setTurtleListener,
            dispatchUnissuedSignals: Logo.prototype.dispatchUnissuedSignals
        });
        return singer;
    }

    function expectStopRestoresTiming(singer, initial = 1) {
        expect(singer.beatFactor).toBe(Number.MIN_VALUE);
        Logo.prototype.stopTurtleRun.call(activity.logo, 0);
        expect(singer.dotCount).toBe(0);
        expect(singer.beatFactorValues).toEqual([]);
        expect(singer.beatFactor).toBe(initial);
        Singer.RhythmActions.playNote(4, "note", 0, 5);
        expect(singer.noteValue[5]).toBe(1 / (4 * initial));
    }

    it.each([
        [10, 1],
        [10, 1.25],
        [30, 1],
        [50, 1]
    ])(
        "Stop Mouse restores timing with a half-dot exit at %i and initial beat factor %p",
        (dotExit, initial) => {
            const singer = setupStopMouse([dotExit, 40, 20], initial);
            Singer.RhythmActions.doRhythmicDot(0.5, 0, 1);
            Singer.RhythmActions.multiplyNoteValue(2 ** 600, 0, 2);
            Singer.RhythmActions.multiplyNoteValue(2 ** 474, 0, 3);
            expectStopRestoresTiming(singer, initial);
        }
    );

    it("Stop Mouse restores timing when two half-dots exit before both multipliers", () => {
        const singer = setupStopMouse([10, 20, 40, 30]);
        Singer.RhythmActions.doRhythmicDot(0.5, 0, 1);
        Singer.RhythmActions.doRhythmicDot(0.5, 0, 2);
        Singer.RhythmActions.multiplyNoteValue(2 ** 600, 0, 3);
        Singer.RhythmActions.multiplyNoteValue(2 ** 474, 0, 4);
        expectStopRestoresTiming(singer);
    });

    it("Stop Mouse restores timing when Multiply exits before an inner Dot at the minimum", () => {
        const singer = setupStopMouse([40, 30, 10, 20]);
        Singer.RhythmActions.multiplyNoteValue(2 ** 600, 0, 1);
        Singer.RhythmActions.multiplyNoteValue(2 ** 474, 0, 2);
        Singer.RhythmActions.multiplyNoteValue(0.625, 0, 3);
        expect(singer.beatFactor).toBe(2 * Number.MIN_VALUE);
        Singer.RhythmActions.doRhythmicDot(54, 0, 4);
        expectStopRestoresTiming(singer);
    });

    it("Stop Mouse preserves a Beat Factor edit when both multipliers exit before Dot", () => {
        const singer = setupStopMouse([10, 20, 30]);
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);
        Singer.RhythmActions.multiplyNoteValue(4, 0, 2);
        Singer.RhythmActions.doRhythmicDot(1, 0, 3);
        singer.beatFactor = 0.25;
        Logo.prototype.stopTurtleRun.call(activity.logo, 0);
        expect(singer.beatFactorValues).toEqual([]);
        expect(singer.dotCount).toBe(0);
        expect(singer.beatFactor).toBe(3);
    });

    it("ignores a repeated multiply exit after the saved beat factors are exhausted", () => {
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);
        const exit = activity.logo.setTurtleListener.mock.calls[0][2];
        exit();
        exit();
        expect(targetTurtle.singer.beatFactor).toBe(1);
    });

    it("rejects a nested multiplier that would round beatFactor to zero", () => {
        activity.errorMsg = jest.fn();
        activity.blocks.blockList = { 1: {}, 2: {} };
        Singer.RhythmActions.multiplyNoteValue(1e200, 0, 1);
        const outerExit = activity.logo.setTurtleListener.mock.calls[0][2];

        Singer.RhythmActions.multiplyNoteValue(1e200, 0, 2);

        expect(targetTurtle.singer.beatFactor).toBe(1e-200);
        expect(targetTurtle.singer.beatFactorValues).toHaveLength(1);
        expect(activity.logo.setDispatchBlock).toHaveBeenCalledTimes(1);
        expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "The number in the Multiply note value block is too large. Try a smaller number.",
            2
        );

        outerExit();
        expect(targetTurtle.singer.beatFactor).toBe(1);
        expect(targetTurtle.singer.beatFactorValues).toEqual([]);
        Singer.RhythmActions.playNote(4, "note", 0, 3);
        expect(targetTurtle.singer.noteValue[3]).toBe(0.25);
    });

    it("allows a multiplier that leaves the smallest positive beatFactor", () => {
        targetTurtle.singer.beatFactor = 2 * Number.MIN_VALUE;
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);
        expect(targetTurtle.singer.beatFactor).toBe(Number.MIN_VALUE);
        const exit = activity.logo.setTurtleListener.mock.calls[0][2];
        exit();
        expect(targetTurtle.singer.beatFactor).toBe(2 * Number.MIN_VALUE);
    });

    it("rejects a denormal factor that would make beatFactor Infinity", () => {
        activity.errorMsg = jest.fn();

        // 1 / 5e-324 overflows to Infinity, and the clamp-exit listener
        // could then never restore beatFactor (Infinity * 5e-324 is
        // still Infinity), poisoning the turtle clock permanently.
        Singer.RhythmActions.multiplyNoteValue(5e-324, 0, 1);

        expect(targetTurtle.singer.beatFactor).toBe(1);
        expect(targetTurtle.singer.beatFactorValues).toEqual([]);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "The number in the Multiply note value block is too small. Try a bigger number.",
            1
        );
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("rejects a tiny factor that would overflow ordinary note values", () => {
        activity.errorMsg = jest.fn();

        // 1 / 1e-308 leaves beatFactor at 1e308, where an ordinary
        // quarter note overflows (4 * 1e308 === Infinity) so its note
        // value reaches processNote as Infinity and the clock stalls.
        Singer.RhythmActions.multiplyNoteValue(1e-308, 0, 1);

        expect(targetTurtle.singer.beatFactor).toBe(1);
        expect(targetTurtle.singer.beatFactorValues).toEqual([]);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "The number in the Multiply note value block is too small. Try a bigger number.",
            1
        );

        // A quarter note played after the refused clamp still has a
        // finite note value and reaches processNote finite.
        Singer.RhythmActions.playNote(4, "note", 0, 1);
        expect(targetTurtle.singer.noteValue[1]).toBe(0.25);
        const callsBefore = global.Singer.processNote.mock.calls.length;
        const listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();
        expect(global.Singer.processNote.mock.calls).toHaveLength(callsBefore + 1);
        expect(global.Singer.processNote.mock.calls[callsBefore][1]).toBe(4);
    });

    it("still accepts a factor that leaves headroom for ordinary note values", () => {
        activity.errorMsg = jest.fn();

        Singer.RhythmActions.multiplyNoteValue(1e-300, 0, 1);

        expect(Number.isFinite(targetTurtle.singer.beatFactor)).toBe(true);
        expect(targetTurtle.singer.beatFactor).toBeGreaterThan(9.9e299);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("accepts a factor whose resulting beatFactor equals the cutoff exactly", () => {
        activity.errorMsg = jest.fn();

        // (MAX_VALUE / 512) / 2 is exactly Number.MAX_VALUE / 1024 (both
        // divisions are by powers of two, so nothing rounds): the guard
        // rejects only results strictly above the cutoff.
        targetTurtle.singer.beatFactor = Number.MAX_VALUE / 512;
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);

        expect(targetTurtle.singer.beatFactor).toBe(Number.MAX_VALUE / 1024);
        expect(targetTurtle.singer.beatFactorValues).toHaveLength(1);
        activity.logo.setTurtleListener.mock.calls[0][2]();
        expect(targetTurtle.singer.beatFactor).toBe(Number.MAX_VALUE / 512);
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);
    });

    it("rejects a factor whose resulting beatFactor is just above the cutoff", () => {
        activity.errorMsg = jest.fn();

        // The factor just below 2 pushes the result one step past
        // Number.MAX_VALUE / 1024, so the clamp is refused outright.
        targetTurtle.singer.beatFactor = Number.MAX_VALUE / 512;
        Singer.RhythmActions.multiplyNoteValue(2 - Number.EPSILON, 0, 1);

        expect(targetTurtle.singer.beatFactor).toBe(Number.MAX_VALUE / 512);
        expect(targetTurtle.singer.beatFactorValues).toEqual([]);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "The number in the Multiply note value block is too small. Try a bigger number.",
            1
        );
        expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("asks for a smaller Multiply note value when a Milliseconds note overflows", () => {
        activity.errorMsg = jest.fn();

        // Multiply note value 1e306 makes 500 ms longer than a number can hold.
        targetTurtle.singer.beatFactor = 1e-306;
        Singer.RhythmActions.playNote(500, "osctime", 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "This note is too long to play. Try fewer milliseconds, or use a smaller number in the Multiply note value block.",
            1
        );
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("rejects a note whose scaled value overflows at a huge beatFactor", () => {
        activity.errorMsg = jest.fn();

        // A beatFactor the multiply guard accepts (below its cutoff) can
        // still overflow a 1/2000 note: 2000 * 1.5e305 is
        // Infinity, which would store a note value of 1 / Infinity === 0
        // and hand processNote a zero beat duration.
        targetTurtle.singer.beatFactor = 1.5e305;
        Singer.RhythmActions.playNote(2000, "note", 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "This note is too long to play. Try a shorter note, or use a bigger number in the Multiply note value block.",
            1
        );
        expect(targetTurtle.singer.inNoteBlock).toEqual([]);
        expect(targetTurtle.singer.noteValue).toEqual({});
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();

        // The same note at an ordinary beatFactor is stored finite.
        targetTurtle.singer.beatFactor = 1;
        expect(Singer.RhythmActions.playNote(2000, "note", 0, 1)).toBe(true);
        expect(targetTurtle.singer.noteValue[1]).toBe(1 / 2000);
        expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);
    });

    it("dispatches no beat actions for a note the scaled-value guard rejects", () => {
        activity.errorMsg = jest.fn();

        // Same overflowing note as above, but with an everybeat stack
        // registered: validation runs before the beat dispatch, so a
        // rejected note triggers no beat actions and leaves the beat
        // position untouched.
        targetTurtle.singer.beatList = ["everybeat"];
        targetTurtle.singer.beatFactor = 1.5e305;
        Singer.RhythmActions.playNote(2000, "note", 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "This note is too long to play. Try a shorter note, or use a bigger number in the Multiply note value block.",
            1
        );
        expect(activity.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(activity.logo.clearNoteParams).not.toHaveBeenCalled();
        expect(targetTurtle.singer.currentBeat).toBeNull();
        expect(targetTurtle.singer.inNoteBlock).toEqual([]);
    });

    it("rejects a note whose stored reciprocal overflows when handed off", () => {
        activity.errorMsg = jest.fn();

        // 2048 * (MAX_VALUE / 2048) is exactly Number.MAX_VALUE: finite,
        // so a finiteness check alone accepts it. But the stored
        // reciprocal 1 / MAX_VALUE is subnormal, and reciprocating it
        // when the note is handed to processNote gives Infinity, which
        // converts back to a zero beat duration.
        targetTurtle.singer.beatFactor = Number.MAX_VALUE / 2048;
        Singer.RhythmActions.playNote(2048, "note", 0, 1);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "This note is too long to play. Try a shorter note, or use a bigger number in the Multiply note value block.",
            1
        );
        expect(targetTurtle.singer.inNoteBlock).toEqual([]);
        expect(targetTurtle.singer.noteValue).toEqual({});
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("rejects a note whose stored value is Infinity from a subnormal scaled value", () => {
        activity.errorMsg = jest.fn();

        // multiplyNoteValue accepts 1e308 (beatFactor becomes 1e-308,
        // inside the cap). A new note of value 4 then scales to
        // 0.25 * 1e-308 = 2.5e-309, subnormal, so the stored reciprocal
        // 1 / 2.5e-309 is Infinity. The reciprocal check alone misses
        // this: 1 / Infinity is 0, which is finite.
        Singer.RhythmActions.multiplyNoteValue(1e308, 0, 1);
        expect(targetTurtle.singer.beatFactor).toBe(1e-308);
        activity.logo.setTurtleListener.mockClear();
        expect(Singer.RhythmActions.playNote(4, "newnote", 0, 1)).toBe(false);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "This note is too long to play. Try a shorter note, or use a bigger number in the Multiply note value block.",
            1
        );
        expect(targetTurtle.singer.inNoteBlock).toEqual([]);
        expect(targetTurtle.singer.noteValue).toEqual({});
        expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("registers unique listeners for repeated swing activations", () => {
        targetTurtle.singer.suppressOutput = false;
        targetTurtle.singer.swing = [];
        targetTurtle.singer.swingTarget = [];

        Singer.RhythmActions.addSwing(1 / 24, 1 / 8, 0, 1);
        Singer.RhythmActions.addSwing(1 / 16, 1 / 8, 0, 1);

        const listeners = activity.logo.setTurtleListener.mock.calls;
        expect(listeners).toHaveLength(2);
        expect(listeners[0][1]).not.toBe(listeners[1][1]);
    });

    it("keeps the outer Swing active until the shared exit is revisited", () => {
        const singer = setupStopMouse([11]);
        singer.swing = [];
        singer.swingTarget = [];
        Singer.RhythmActions.addSwing(1 / 24, 1 / 8, 0, 1);
        Singer.RhythmActions.addSwing(1 / 16, 1 / 8, 0, 1);

        const signals = targetTurtle.endOfClampSignals[11];
        const [outerName, innerName] = signals;
        const outerListener = targetTurtle.listeners[outerName];
        const innerListener = targetTurtle.listeners[innerName];
        expect(singer.swing).toEqual([24, 16]);

        Logo.dispatchClampSignals(signals, activity.logo.stage, targetTurtle.listeners);
        innerListener();
        expect(signals).toEqual([outerName]);
        expect(singer.swing).toEqual([24]);
        expect(singer.swingTarget).toEqual([8]);
        expect(targetTurtle.listeners[innerName]).toBeUndefined();
        expect(targetTurtle.listeners[outerName]).toBe(outerListener);

        Logo.dispatchClampSignals(signals, activity.logo.stage, targetTurtle.listeners);
        expect(singer.swing).toEqual([]);
        expect(singer.swingTarget).toEqual([]);
        expect(targetTurtle.listeners).toEqual({});
        expect(activity.logo.stage.removeEventListener.mock.calls).toEqual([
            [innerName, innerListener, false],
            [outerName, outerListener, false]
        ]);
    });

    it.each([false, true])(
        "restores swing stacks and removes listeners when suppressOutput changes from %s",
        initiallySuppressed => {
            targetTurtle.singer.suppressOutput = initiallySuppressed;
            targetTurtle.singer.swing = [32];
            targetTurtle.singer.swingTarget = [8];
            targetTurtle.listeners = {};
            activity.logo.notation.notationSwing = jest.fn();
            activity.logo.setTurtleListener.mockImplementation((_, name, callback) => {
                targetTurtle.listeners[name] = callback;
            });

            Singer.RhythmActions.addSwing(1 / 24, 1 / 8, 0, 1);

            targetTurtle.singer.suppressOutput = !initiallySuppressed;

            const [, name, listener] = activity.logo.setTurtleListener.mock.calls[0];
            listener();
            listener();

            expect(targetTurtle.singer.swing).toEqual([32]);
            expect(targetTurtle.singer.swingTarget).toEqual([8]);
            expect(targetTurtle.listeners[name]).toBeUndefined();
            expect(activity.logo.stage.removeEventListener.mock.calls).toEqual([
                [name, listener, false]
            ]);
        }
    );

    it("cleans modern dot listeners exactly once", () => {
        targetTurtle.listeners = {};
        targetTurtle.singer.dotCount = 0;
        targetTurtle.singer.beatFactor = 1;

        activity.logo.setTurtleListener.mockImplementation((_, name, callback) => {
            targetTurtle.listeners[name] = callback;
        });

        Singer.RhythmActions.doRhythmicDot(1, 0, 10);
        const outerBeatFactor = targetTurtle.singer.beatFactor;
        Singer.RhythmActions.doRhythmicDot(2, 0, 10);

        const [, outerName, outerListener] = activity.logo.setTurtleListener.mock.calls[0];
        const [, innerName, innerListener] = activity.logo.setTurtleListener.mock.calls[1];

        expect(outerName).not.toBe(innerName);

        innerListener();
        innerListener();

        expect(targetTurtle.singer.dotCount).toBe(1);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(outerBeatFactor);
        expect(targetTurtle.listeners[innerName]).toBeUndefined();
        expect(targetTurtle.listeners[outerName]).toBe(outerListener);

        outerListener();

        expect(targetTurtle.singer.dotCount).toBe(0);
        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
        expect(Object.keys(targetTurtle.listeners)).toHaveLength(0);
        expect(activity.logo.stage.removeEventListener.mock.calls).toEqual([
            [innerName, innerListener, false],
            [outerName, outerListener, false]
        ]);
    });

    it.each(["swing", "dot"])("isolates concurrent %s listeners across two turtles", type => {
        const makeTurtle = () => ({
            listeners: {},
            singer: {
                suppressOutput: false,
                swing: [],
                swingTarget: [],
                swingCarryOver: 0,
                dotCount: 0,
                beatFactorValues: [],
                beatFactor: 1
            }
        });

        const turtles = [makeTurtle(), makeTurtle()];

        const stageEvents = new Map();
        const stage = {
            addEventListener: jest.fn((name, callback) => stageEvents.set(name, callback)),
            removeEventListener: jest.fn((name, callback, capture) => {
                if (capture === false && stageEvents.get(name) === callback) {
                    stageEvents.delete(name);
                }
            }),
            dispatchEvent: jest.fn(name => stageEvents.get(name)?.())
        };

        activity.stage = stage;
        activity.logo.stage = stage;
        activity.blocks.blockList = { 10: {} };
        activity.turtles.ithTurtle.mockImplementation(index => turtles[index]);
        activity.logo.setTurtleListener.mockImplementation(
            Logo.prototype.setTurtleListener.bind({ turtles: activity.turtles, stage })
        );

        const activate = index => {
            if (type === "swing") {
                Singer.RhythmActions.addSwing(1 / 24, 1 / 8, index, 10);
            } else {
                Singer.RhythmActions.doRhythmicDot(1, index, 10);
            }
        };

        activate(0);
        activate(1);

        const [firstName] = Object.keys(turtles[0].listeners);
        const [secondName] = Object.keys(turtles[1].listeners);

        expect(firstName).not.toBe(secondName);
        const firstListener = turtles[0].listeners[firstName];
        const secondListener = turtles[1].listeners[secondName];
        expect(activity.logo.setDispatchBlock.mock.calls).toEqual([
            [10, 0, firstName],
            [10, 1, secondName]
        ]);
        expect(stage.addEventListener.mock.calls).toEqual([
            [firstName, firstListener, false],
            [secondName, secondListener, false]
        ]);

        const secondSwing = [...turtles[1].singer.swing];
        const secondDotCount = turtles[1].singer.dotCount;
        const secondBeatFactor = turtles[1].singer.beatFactor;

        stage.dispatchEvent(firstName);
        expect(stageEvents.has(firstName)).toBe(false);
        expect(stageEvents.get(secondName)).toBe(secondListener);
        stage.dispatchEvent(firstName);

        expect(turtles[0].singer.swing).toEqual([]);
        expect(turtles[0].singer.dotCount).toBe(0);
        expect(turtles[0].singer.beatFactor).toBeCloseTo(1);
        expect(turtles[1].singer.swing).toEqual(secondSwing);
        expect(turtles[1].singer.dotCount).toBe(secondDotCount);
        expect(turtles[1].singer.beatFactor).toBe(secondBeatFactor);
        expect(turtles[1].listeners[secondName]).toBeDefined();

        stage.dispatchEvent(secondName);
        expect(stageEvents.size).toBe(0);
        expect(stage.removeEventListener.mock.calls).toEqual([
            [firstName, firstListener, false],
            [secondName, secondListener, false]
        ]);

        expect(turtles[1].singer.swing).toEqual([]);
        expect(turtles[1].singer.dotCount).toBe(0);
        expect(turtles[1].singer.beatFactor).toBeCloseTo(1);
        expect(Object.keys(turtles[0].listeners)).toHaveLength(0);
        expect(Object.keys(turtles[1].listeners)).toHaveLength(0);
    });

    it("adds swing when not suppressed", () => {
        targetTurtle.singer.suppressOutput = false;
        targetTurtle.singer.swing = [];
        targetTurtle.singer.swingTarget = [];

        Singer.RhythmActions.addSwing(2, 4, 0, 1);

        expect(targetTurtle.singer.swing).toContain(0.5);
        expect(targetTurtle.singer.swingTarget).toContain(0.25);
    });

    it("records notation swing and leaves swing arrays untouched when output is suppressed", () => {
        targetTurtle.singer.suppressOutput = true;
        activity.logo.runningMIDI = false;
        targetTurtle.singer.swing = [99];
        targetTurtle.singer.swingTarget = [99];
        activity.logo.notation.notationSwing = jest.fn();

        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
            listener = cb;
        });

        Singer.RhythmActions.addSwing(2, 4, 0, 1);

        expect(activity.logo.notation.notationSwing).toHaveBeenCalledWith(0);
        expect(targetTurtle.singer.swing).toEqual([99]);
        expect(targetTurtle.singer.swingTarget).toEqual([99]);

        listener();

        expect(targetTurtle.singer.swing).toEqual([99]);
        expect(targetTurtle.singer.swingTarget).toEqual([99]);
    });

    it("applies swing during a MIDI export even when output is suppressed", () => {
        targetTurtle.singer.suppressOutput = true;
        activity.logo.runningMIDI = true;
        targetTurtle.singer.swing = [99];
        targetTurtle.singer.swingTarget = [99];
        activity.logo.notation.notationSwing = jest.fn();

        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
            listener = cb;
        });

        Singer.RhythmActions.addSwing(2, 4, 0, 1);

        expect(activity.logo.notation.notationSwing).toHaveBeenCalledWith(0);
        expect(targetTurtle.singer.swing).toEqual([99, 0.5]);
        expect(targetTurtle.singer.swingTarget).toEqual([99, 0.25]);

        listener();

        expect(targetTurtle.singer.swing).toEqual([99]);
        expect(targetTurtle.singer.swingTarget).toEqual([99]);
    });

    it("preserves swing arrays when swing parameters are zero or invalid", () => {
        targetTurtle.singer.suppressOutput = false;
        [0, null, undefined, NaN, "invalid"].forEach(val => {
            targetTurtle.singer.swing = [];
            targetTurtle.singer.swingTarget = [];

            expect(Singer.RhythmActions.addSwing(val, 4, 0, 1)).toBe(false);
            expect(targetTurtle.singer.swing.length).toBe(0);

            expect(Singer.RhythmActions.addSwing(2, val, 0, 1)).toBe(false);
            expect(targetTurtle.singer.swing.length).toBe(0);
        });
    });
    it("removes swing on listener execution", () => {
        targetTurtle.singer.suppressOutput = false;
        targetTurtle.singer.swing = [];
        targetTurtle.singer.swingTarget = [];

        let listener;
        activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
            listener = cb;
        });

        Singer.RhythmActions.addSwing(2, 4, 0, 1);
        listener();

        expect(targetTurtle.singer.swing.length).toBe(0);
        expect(targetTurtle.singer.swingTarget.length).toBe(0);
    });

    it("returns note value from active note", () => {
        targetTurtle.singer.inNoteBlock = [1];
        targetTurtle.singer.noteValue = { 1: 0.25 };

        const value = Singer.RhythmActions.getNoteValue(0);

        expect(value).toBe(0.25);
    });
    it("falls back to lastNotePlayed when no active note", () => {
        targetTurtle.singer.inNoteBlock = [];
        targetTurtle.singer.lastNotePlayed = [null, 8];

        const value = Singer.RhythmActions.getNoteValue(0);

        expect(value).toBe(0.125);
    });
    it("returns 0 when no note info exists", () => {
        targetTurtle.singer.inNoteBlock = [];
        targetTurtle.singer.lastNotePlayed = null;

        const value = Singer.RhythmActions.getNoteValue(0);

        expect(value).toBe(0);
    });
    it("respects getNoteValue priority hierarchy", () => {
        // Simulate active note block
        targetTurtle.singer.inNoteBlock = [7];

        // Provide ALL possible sources
        targetTurtle.singer.noteValue = { 7: 0.25 }; // highest priority
        targetTurtle.singer.lastNotePlayed = [null, 8]; // second priority
        targetTurtle.singer.notePitches = { 7: ["C"] }; // third priority
        targetTurtle.singer.noteBeat = { 7: 4 };

        const value = Singer.RhythmActions.getNoteValue(0);

        // noteValue = 0.25 -> internally inverted twice -> returns 0.25
        expect(value).toBe(0.25);
    });
    it("falls back to noteBeat when noteValue and lastNotePlayed are absent", () => {
        targetTurtle.singer.inNoteBlock = [5];

        targetTurtle.singer.noteValue = {};
        targetTurtle.singer.lastNotePlayed = null;
        targetTurtle.singer.notePitches = { 5: ["C"] };
        targetTurtle.singer.noteBeat = { 5: 4 };

        const value = Singer.RhythmActions.getNoteValue(0);

        expect(value).toBe(0.25); // 1 / 4
    });
    it("falls back past noteValue when it is explicitly null", () => {
        // clearNoteParams() in logo.js sets noteValue[blk] = null before a note
        // is assigned a real value, so null is a realistic, not artificial, input.
        targetTurtle.singer.inNoteBlock = [3];
        targetTurtle.singer.noteValue = { 3: null };
        targetTurtle.singer.lastNotePlayed = [null, 8];

        const value = Singer.RhythmActions.getNoteValue(0);

        expect(value).toBe(0.125); // falls through to lastNotePlayed, same as null noteValue never happened
    });
    it("does not fall back to noteBeat when notePitches is an empty array", () => {
        targetTurtle.singer.inNoteBlock = [6];
        targetTurtle.singer.noteValue = {};
        targetTurtle.singer.lastNotePlayed = null;
        targetTurtle.singer.notePitches = { 6: [] };
        targetTurtle.singer.noteBeat = { 6: 4 };

        const value = Singer.RhythmActions.getNoteValue(0);

        expect(value).toBe(0);
    });

    describe("dispatch-block and mouse-listener registration", () => {
        // playNote, doRhythmicDot, multiplyNoteValue, and addSwing all share the
        // same "dispatch via blockList, else register with the running mouse"
        // setup that doTie's own describe block already exercises. These mirror
        // that pattern for the remaining four block methods.

        // Snapshot/restore, mirroring doTie's own beforeEach/afterEach below, so
        // MusicBlocks.isRun and Mouse.getMouseFromTurtle don't leak into tests
        // outside this describe block. Scoped here rather than at the top level
        // since no other tests in this file touch these two globals.
        let originalGetMouseFromTurtle;
        let originalIsRun;

        beforeEach(() => {
            originalGetMouseFromTurtle = global.Mouse.getMouseFromTurtle;
            originalIsRun = global.MusicBlocks.isRun;
        });

        afterEach(() => {
            global.MusicBlocks.isRun = originalIsRun;
            global.Mouse.getMouseFromTurtle = originalGetMouseFromTurtle;
        });

        it("playNote dispatches block listener when blk is present in blockList", () => {
            activity.blocks.blockList = { 5: {} };

            Singer.RhythmActions.playNote(1, "note", 0, 5);

            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(5, 0, "_playnote_0_5");
        });
        it("playNote does not dispatch or register a mouse listener when blk is absent from blockList and MusicBlocks is not running", () => {
            activity.blocks.blockList = {};
            global.MusicBlocks.isRun = false;

            Singer.RhythmActions.playNote(1, "note", 0, 99);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
        });
        it("playNote registers listener with mouse when MusicBlocks.isRun and blk is undefined", () => {
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

            Singer.RhythmActions.playNote(1, "note", 0, undefined);

            expect(mockMouse.MB.listeners).toContain("_playnote_0_undefined");
        });
        it("playNote does not throw or dispatch when MusicBlocks.isRun and mouse is null", () => {
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => null);

            expect(() => Singer.RhythmActions.playNote(1, "note", 0, undefined)).not.toThrow();
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        });

        it("doRhythmicDot dispatches block listener when blk is present in blockList", () => {
            activity.blocks.blockList = { 5: {} };

            Singer.RhythmActions.doRhythmicDot(1, 0, 5);

            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                5,
                0,
                getDotListenerName(5)
            );
        });
        it("doRhythmicDot does not dispatch or register a mouse listener when blk is absent from blockList and MusicBlocks is not running", () => {
            activity.blocks.blockList = {};
            global.MusicBlocks.isRun = false;

            Singer.RhythmActions.doRhythmicDot(1, 0, 99);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
        });
        it("doRhythmicDot registers listener with mouse when MusicBlocks.isRun and blk is undefined", () => {
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

            Singer.RhythmActions.doRhythmicDot(1, 0, undefined);

            expect(mockMouse.MB.listeners).toContain(getDotListenerName(undefined));
        });
        it("doRhythmicDot does not throw or dispatch when MusicBlocks.isRun and mouse is null", () => {
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => null);

            expect(() => Singer.RhythmActions.doRhythmicDot(1, 0, undefined)).not.toThrow();
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        });

        it("multiplyNoteValue dispatches block listener when blk is present in blockList", () => {
            activity.blocks.blockList = { 5: {} };

            Singer.RhythmActions.multiplyNoteValue(2, 0, 5);

            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(5, 0, "_multiplybeat_0");
        });
        it("multiplyNoteValue does not dispatch or register a mouse listener when blk is absent from blockList and MusicBlocks is not running", () => {
            activity.blocks.blockList = {};
            global.MusicBlocks.isRun = false;

            Singer.RhythmActions.multiplyNoteValue(2, 0, 99);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
        });
        it("multiplyNoteValue registers listener with mouse when MusicBlocks.isRun and blk is undefined", () => {
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

            expect(Singer.RhythmActions.multiplyNoteValue(2, 0, undefined)).toBe(true);

            expect(mockMouse.MB.listeners).toContain("_multiplybeat_0");
        });
        it.each([
            [107, 1000],
            [1, 0]
        ])(
            "keeps %i outer JavaScript multipliers active when rejecting %p",
            async (depth, factor) => {
                const RhythmBlocksAPI = require("../../js-export/API/RhythmBlocksAPI");
                const api = new RhythmBlocksAPI();
                const listeners = [];
                global.MusicBlocks.isRun = true;
                global.Mouse.getMouseFromTurtle = () => ({ MB: { listeners } });
                activity.errorMsg = jest.fn();
                api.turIndex = 0;
                api.runCommand = (name, args) => Singer.RhythmActions[name](...args);
                api.ENDFLOW = "ENDFLOW";
                Object.defineProperty(api, "ENDFLOWCOMMAND", { get: () => listeners.pop() });

                for (let i = 0; i < depth; i++) {
                    Singer.RhythmActions.multiplyNoteValue(1000, 0);
                }
                const outerBeat = targetTurtle.singer.beatFactor;
                expect(outerBeat).toBeGreaterThan(0);
                const flow = jest.fn();
                const originalInterface = global.JSInterface;
                global.JSInterface = { validateArgs: (_, args) => args };
                try {
                    const end = await api.multiplyNoteValue(factor, flow);
                    expect(listeners).toHaveLength(depth);
                    expect(end).toBe("ENDFLOW");
                } finally {
                    global.JSInterface = originalInterface;
                }
                expect(flow).toHaveBeenCalledTimes(1);
                expect(targetTurtle.singer.beatFactor).toBe(outerBeat);
                expect(targetTurtle.singer.beatFactorValues).toHaveLength(depth);
            }
        );

        it("multiplyNoteValue does not throw or dispatch when MusicBlocks.isRun and mouse is null", () => {
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => null);

            expect(() => Singer.RhythmActions.multiplyNoteValue(2, 0, undefined)).not.toThrow();
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        });

        it("registers independent nested exported swing listeners", () => {
            targetTurtle.singer.swing = [];
            targetTurtle.singer.swingTarget = [];

            const mouse = { MB: { listeners: [] } };

            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mouse);

            Singer.RhythmActions.addSwing(1 / 24, 1 / 8, 0, undefined);
            Singer.RhythmActions.addSwing(1 / 16, 1 / 8, 0, undefined);

            const [outerName, innerName] = mouse.MB.listeners;

            expect(mouse.MB.listeners).toHaveLength(2);
            expect(outerName).not.toBe(innerName);

            const callbacks = new Map(
                activity.logo.setTurtleListener.mock.calls.map(([, name, callback]) => [
                    name,
                    callback
                ])
            );

            callbacks.get(mouse.MB.listeners.pop())();
            expect(targetTurtle.singer.swing).toEqual([24]);

            callbacks.get(mouse.MB.listeners.pop())();
            expect(targetTurtle.singer.swing).toEqual([]);
            expect(targetTurtle.singer.swingTarget).toEqual([]);
            expect(mouse.MB.listeners).toEqual([]);
        });

        it("addSwing dispatches block listener when blk is present in blockList", () => {
            targetTurtle.singer.swing = [];
            targetTurtle.singer.swingTarget = [];
            activity.blocks.blockList = { 5: {} };

            Singer.RhythmActions.addSwing(2, 4, 0, 5);

            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                5,
                0,
                expect.stringMatching(/^_swing_0_5_\d+$/)
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                activity.logo.setDispatchBlock.mock.calls[0][2],
                expect.any(Function)
            );
        });
        it("addSwing does not dispatch or register a mouse listener when blk is absent from blockList and MusicBlocks is not running", () => {
            targetTurtle.singer.swing = [];
            targetTurtle.singer.swingTarget = [];
            activity.blocks.blockList = {};
            global.MusicBlocks.isRun = false;

            Singer.RhythmActions.addSwing(2, 4, 0, 99);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
        });
        it("addSwing registers listener with mouse when MusicBlocks.isRun and blk is undefined", () => {
            targetTurtle.singer.swing = [];
            targetTurtle.singer.swingTarget = [];
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

            Singer.RhythmActions.addSwing(2, 4, 0, undefined);

            expect(mockMouse.MB.listeners).toContainEqual(
                expect.stringMatching(/^_swing_0_none_\d+$/)
            );
        });
        it("addSwing does not throw or dispatch when MusicBlocks.isRun and mouse is null", () => {
            targetTurtle.singer.swing = [];
            targetTurtle.singer.swingTarget = [];
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => null);

            expect(() => Singer.RhythmActions.addSwing(2, 4, 0, undefined)).not.toThrow();
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        });
    });

    describe("doTie", () => {
        // Store original implementations to restore after tests
        let originalGetMouseFromTurtle;
        let originalIsRun;

        beforeEach(() => {
            // Store original values before each test
            originalGetMouseFromTurtle = global.Mouse.getMouseFromTurtle;
            originalIsRun = global.MusicBlocks.isRun;

            targetTurtle.singer.tie = false;
            targetTurtle.singer.tieNotePitches = [];
            targetTurtle.singer.tieNoteExtras = [];
            targetTurtle.singer.tieCarryOver = 0;
            targetTurtle.singer.tieFirstDrums = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.bpm = [];
            activity.logo.notation = {
                ...activity.logo.notation,
                notationRemoveTie: jest.fn(),
                notationStaging: { 0: [] }
            };
            activity.blocks.blockList = { 1: { name: "note" } };
        });

        afterEach(() => {
            // Restore MusicBlocks.isRun to its default value
            global.MusicBlocks.isRun = originalIsRun;

            // Restore Mouse.getMouseFromTurtle to its original implementation
            global.Mouse.getMouseFromTurtle = originalGetMouseFromTurtle;

            // Clear Jest mocks to avoid state leakage across tests
            jest.clearAllMocks();
        });

        it("initializes tie state correctly", () => {
            Singer.RhythmActions.doTie(0, 1);

            expect(targetTurtle.singer.tie).toBe(true);
            expect(targetTurtle.singer.tieNotePitches).toEqual([]);
            expect(targetTurtle.singer.tieNoteExtras).toEqual([]);
            expect(targetTurtle.singer.tieCarryOver).toBe(0);
            expect(targetTurtle.singer.tieFirstDrums).toEqual([]);
        });

        it("sets dispatch block when blk is in blockList", () => {
            expect(Singer.RhythmActions.doTie(0, 1)).toBe(true);

            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_tie_0");
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                "_tie_0",
                expect.any(Function)
            );
        });

        it("adds listener to mouse when MusicBlocks.isRun and blk undefined", () => {
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

            Singer.RhythmActions.doTie(0, undefined);

            expect(mockMouse.MB.listeners).toContain("_tie_0");
        });

        it("cleans up tie state on listener when tieCarryOver is 0", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });

            Singer.RhythmActions.doTie(0, 1);

            // Simulate some tie data that should be cleaned up
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 0]];
            targetTurtle.singer.tieNoteExtras = [1, [], [], [], []];
            targetTurtle.singer.tieCarryOver = 0;

            listener();

            expect(targetTurtle.singer.tie).toBe(false);
            expect(targetTurtle.singer.tieNotePitches).toEqual([]);
            expect(targetTurtle.singer.tieNoteExtras).toEqual([]);
        });

        it("plays remaining note when tieCarryOver > 0", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });

            // Mock doWait on turtle
            targetTurtle.doWait = jest.fn();

            // Add saveBlk to blockList so listener can access blockList[saveBlk].name
            activity.blocks.blockList[5] = { name: "note" };

            // Call doTie first - this initializes state and captures the listener
            Singer.RhythmActions.doTie(0, 1);

            // Now set up the tieCarryOver state AFTER doTie (since doTie resets tieCarryOver to 0)
            // The listener uses tur.singer.tieCarryOver which is a reference
            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [
                ["C", 4, 0, 261.63],
                ["E", 4, 0, 329.63]
            ];
            targetTurtle.singer.tieNoteExtras = [
                5, // saveBlk
                ["sine"], // oscList
                1, // noteBeat
                [1], // noteBeatValues
                [], // noteDrums
                undefined,
                false, // wasOsc
                2 // rawDurationValue
            ];
            targetTurtle.singer.bpm = [];
            targetTurtle.singer.turtleTime = 5;
            global.Singer.masterBPM = 60;

            listener();

            // bpmFactor = TONEBPM / masterBPM = 120 / 60 = 2
            expect(Singer.processNote).toHaveBeenCalledWith(activity, 2, false, 5, 0, undefined, 2);
            // processNote waits and advances turtleTime; doing it here too made the rest late.
            expect(targetTurtle.doWait).not.toHaveBeenCalled();
            expect(targetTurtle.singer.turtleTime).toBe(5);
            expect(targetTurtle.singer.tie).toBe(false);
            expect(targetTurtle.singer.tieNotePitches).toEqual([]);
            expect(targetTurtle.singer.tieNoteExtras).toEqual([]);
            expect(targetTurtle.singer.notePitches[5]).toBeUndefined();
        });

        it("does not double-advance turtleTime or overwrite lag-compensated doWait from processNote", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 4;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 4, 1];
            targetTurtle.singer.bpm = [];
            targetTurtle.singer.turtleTime = 0;

            // Simulate Singer.processNote advancing turtleTime by bpmFactor/duration (0.25)
            // and applying lag compensation (turtleLag = 0.25 -> doWait(0)).
            Singer.processNote.mockImplementationOnce(() => {
                targetTurtle.singer.turtleTime += 0.25;
                targetTurtle.doWait(0);
            });

            listener();

            expect(Singer.processNote).toHaveBeenCalledWith(activity, 4, false, 5, 0, undefined, 1);
            expect(targetTurtle.singer.turtleTime).toBeCloseTo(0.25);
            expect(targetTurtle.doWait).toHaveBeenCalledTimes(1);
            expect(targetTurtle.doWait).toHaveBeenCalledWith(0);
        });

        it("does not count the replayed carried-over note twice", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            // The half note was already counted when it was first played inside the tie.
            targetTurtle.singer.notesPlayed = [1, 2];
            targetTurtle.singer.tallyNotes = 1;
            // Like the real processNote, count the note again when it is replayed.
            Singer.processNote.mockImplementationOnce(() => {
                targetTurtle.singer.notesPlayed = [1, 1];
                targetTurtle.singer.tallyNotes = 2;
            });

            listener();

            expect(targetTurtle.singer.notesPlayed).toEqual([1, 2]);
            expect(targetTurtle.singer.tallyNotes).toBe(1);
        });

        it("uses last(bpm), not masterBPM, when the bpm stack is non-empty", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            targetTurtle.singer.bpm = [80];
            targetTurtle.singer.turtleTime = 0;
            global.Singer.masterBPM = 999; // should be ignored since bpm stack is non-empty

            listener();

            // bpmFactor = 120 / 80 = 1.5; passed to Singer.processNote without double-waiting here.
            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                2,
                false,
                5,
                0,
                undefined,
                1.5
            );
            expect(targetTurtle.doWait).not.toHaveBeenCalled();
            expect(targetTurtle.singer.turtleTime).toBe(0);
        });

        it("passes rawDuration and isOsc=true to processNote without double-waiting when tied note was osctime", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, true, 500];
            targetTurtle.singer.bpm = [];
            targetTurtle.singer.turtleTime = 0;

            listener();

            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                500,
                true,
                5,
                0,
                undefined,
                expect.any(Number)
            );
            expect(targetTurtle.doWait).not.toHaveBeenCalled();
            expect(targetTurtle.singer.turtleTime).toBe(0);
        });

        it("does not wait or advance turtleTime when output is suppressed", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            targetTurtle.singer.bpm = [];
            targetTurtle.singer.turtleTime = 5;
            targetTurtle.singer.suppressOutput = true;

            listener();

            expect(targetTurtle.doWait).not.toHaveBeenCalled();
            expect(targetTurtle.singer.turtleTime).toBe(5);
        });

        it("does not remove tie notation when lastNote is null, even if notePitches has a stray matching key", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = []; // last(inNoteBlock) === undefined
            // stray "undefined" key so a mutated `true && lastNote in notePitches` would be true too
            targetTurtle.singer.notePitches = { undefined: ["C"] };
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            targetTurtle.singer.bpm = [];

            listener();

            expect(activity.logo.notation.notationRemoveTie).not.toHaveBeenCalled();
        });

        it("does not remove tie notation when justCounting is non-empty", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [2];
            targetTurtle.singer.notePitches = { 2: ["C", "E"] };
            targetTurtle.singer.justCounting = [1];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            targetTurtle.singer.bpm = [];

            listener();

            expect(activity.logo.notation.notationRemoveTie).not.toHaveBeenCalled();
        });

        it("does not remove tie notation when lastNote is not a key of notePitches", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [42];
            targetTurtle.singer.notePitches = {}; // 42 not a key
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            targetTurtle.singer.bpm = [];

            listener();

            expect(activity.logo.notation.notationRemoveTie).not.toHaveBeenCalled();
        });

        it("rebuilds saveBlk's pitch/octave/cent/hertz arrays in tieNotePitches order", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            Singer.RhythmActions.doTie(0, 1);

            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [
                ["C", 4, 0, 261.63],
                ["E", 5, 1, 329.63]
            ];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 2];
            targetTurtle.singer.bpm = [];

            let capturedPitches, capturedOctaves, capturedCents, capturedHertz, capturedGraphics;
            Singer.processNote.mockImplementationOnce(() => {
                capturedPitches = [...targetTurtle.singer.notePitches[5]];
                capturedOctaves = [...targetTurtle.singer.noteOctaves[5]];
                capturedCents = [...targetTurtle.singer.noteCents[5]];
                capturedHertz = [...targetTurtle.singer.noteHertz[5]];
                capturedGraphics = [...targetTurtle.singer.embeddedGraphics[5]];
            });

            listener();

            expect(capturedPitches).toEqual(["C", "E"]);
            expect(capturedOctaves).toEqual([4, 5]);
            expect(capturedCents).toEqual([0, 1]);
            expect(capturedHertz).toEqual([261.63, 329.63]);
            expect(capturedGraphics).toEqual([]);
        });

        it("removes tie from notation when justCounting is empty and tieCarryOver > 0", () => {
            let listener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listener = cb;
            });

            // Add saveBlk to blockList so listener can access blockList[saveBlk].name
            activity.blocks.blockList[5] = { name: "note" };

            targetTurtle.doWait = jest.fn();

            // Call doTie first
            Singer.RhythmActions.doTie(0, 1);

            // Set up state AFTER doTie (since doTie resets tieCarryOver to 0)
            targetTurtle.singer.inNoteBlock = [2];
            targetTurtle.singer.notePitches = { 2: ["C", "E"] };
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.tieCarryOver = 2;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], []];
            targetTurtle.singer.bpm = [120];

            listener();

            expect(activity.logo.notation.notationRemoveTie).toHaveBeenCalledTimes(2);
        });

        it("does not add mouse listener when mouse is null", () => {
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => null);

            Singer.RhythmActions.doTie(0, undefined);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            // Assert exact arguments passed to setTurtleListener
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0, // turtle index
                "_tie_0", // listener name
                expect.any(Function) // callback
            );
        });

        it("does not dispatch when blk is defined but absent from blockList", () => {
            activity.blocks.blockList = {};

            Singer.RhythmActions.doTie(0, 99);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
        });

        it("preserves outer tie state and listeners when re-entrant inner doTie is executed (nested tie defense)", () => {
            let outerListener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                outerListener = cb;
            });

            // Outer Tie enters (block 10)
            activity.blocks.blockList[10] = { name: "tie" };
            activity.blocks.blockList[20] = { name: "tie" };
            Singer.RhythmActions.doTie(0, 10);

            expect(targetTurtle.singer.tie).toBe(true);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(10, 0, "_tie_0");
            expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);

            // Seed representative pending note state in outer tie (e.g., C4 duration 4)
            targetTurtle.singer.tieCarryOver = 4;
            targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
            targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 4];
            targetTurtle.singer.tieFirstDrums = ["snare"];

            // Re-entrant inner Tie enters (block 20) and sets up no listener of its own
            expect(Singer.RhythmActions.doTie(0, 20)).toBe(false);

            // Outer state must NOT be reset by inner doTie entry
            expect(targetTurtle.singer.tie).toBe(true);
            expect(targetTurtle.singer.tieCarryOver).toBe(4);
            expect(targetTurtle.singer.tieNotePitches).toEqual([["C", 4, 0, 261.63]]);
            expect(targetTurtle.singer.tieNoteExtras).toEqual([
                5,
                ["sine"],
                1,
                [1],
                [],
                undefined,
                false,
                4
            ]);
            expect(targetTurtle.singer.tieFirstDrums).toEqual(["snare"]);

            // Inner block 20 must NOT register a dispatch block or overwrite the listener
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalledWith(
                20,
                0,
                expect.anything()
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledTimes(1);

            // Outer listener must still be attached and functioning
            expect(typeof outerListener).toBe("function");

            // When outer listener executes on outer clamp exit, it flushes carryover and cleans up
            targetTurtle.singer.inNoteBlock = [];
            targetTurtle.singer.justCounting = [];
            targetTurtle.singer.bpm = [];
            targetTurtle.doWait = jest.fn();
            activity.blocks.blockList[5] = { name: "note" };

            outerListener();

            expect(targetTurtle.singer.tie).toBe(false);
            expect(targetTurtle.singer.tieCarryOver).toBe(0);
            expect(targetTurtle.singer.tieNotePitches).toEqual([]);
            expect(targetTurtle.singer.tieNoteExtras).toEqual([]);
            expect(Singer.processNote).toHaveBeenCalled();
        });

        it("handles sequential sibling ties independently without cross-talk", () => {
            const listeners = [];
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                listeners.push(cb);
            });

            activity.blocks.blockList[1] = { name: "tie" };
            activity.blocks.blockList[2] = { name: "tie" };

            // Tie 1 starts
            Singer.RhythmActions.doTie(0, 1);
            expect(targetTurtle.singer.tie).toBe(true);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_tie_0");

            // Tie 1 finishes
            listeners[0]();
            expect(targetTurtle.singer.tie).toBe(false);

            // Tie 2 starts
            Singer.RhythmActions.doTie(0, 2);
            expect(targetTurtle.singer.tie).toBe(true);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(2, 0, "_tie_0");

            // Tie 2 finishes
            listeners[1]();
            expect(targetTurtle.singer.tie).toBe(false);
        });

        it("maintains multi-turtle isolation during concurrent ties", () => {
            const turtle0 = targetTurtle;
            const turtle1 = {
                singer: {
                    tie: false,
                    tieNotePitches: [],
                    tieNoteExtras: [],
                    tieCarryOver: 0,
                    tieFirstDrums: [],
                    inNoteBlock: [],
                    justCounting: [],
                    bpm: []
                },
                doWait: jest.fn()
            };

            activity.turtles.ithTurtle = jest.fn(id => (id === 0 ? turtle0 : turtle1));
            activity.blocks.blockList[1] = { name: "tie" };
            activity.blocks.blockList[2] = { name: "tie" };

            // Turtle 0 enters tie
            Singer.RhythmActions.doTie(0, 1);
            expect(turtle0.singer.tie).toBe(true);
            expect(turtle1.singer.tie).toBe(false);

            // Turtle 1 enters tie
            Singer.RhythmActions.doTie(1, 2);
            expect(turtle1.singer.tie).toBe(true);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_tie_0");
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(2, 1, "_tie_1");

            // Turtle 0 exits tie, Turtle 1 remains in tie
            const turtle0Listener = activity.logo.setTurtleListener.mock.calls.find(
                call => call[0] === 0
            )[2];
            turtle0Listener();
            expect(turtle0.singer.tie).toBe(false);
            expect(turtle1.singer.tie).toBe(true);
        });

        it("does not push duplicate mouse listener when inner tie executes in isRun mode", () => {
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle = jest.fn(() => mockMouse);

            // Outer tie
            Singer.RhythmActions.doTie(0, undefined);
            expect(mockMouse.MB.listeners).toEqual(["_tie_0"]);

            // Inner tie
            Singer.RhythmActions.doTie(0, undefined);
            // Should not add a second listener
            expect(mockMouse.MB.listeners).toEqual(["_tie_0"]);
        });

        describe("real Logo.doStopTurtles lifecycle and restart", () => {
            const setupRealLogoEnvironment = extraTurtle => {
                targetTurtle.listeners = {};
                targetTurtle.endOfClampSignals = {};
                targetTurtle.unhighlightQueue = [];
                targetTurtle.delayTimeout = null;
                targetTurtle.doWait = jest.fn();
                targetTurtle.singer.turtleTime = 0;
                targetTurtle.singer.bpm = [];
                targetTurtle.singer.justCounting = [];

                const turtleList = extraTurtle ? [targetTurtle, extraTurtle] : [targetTurtle];

                const stageListeners = {};
                activity.stage = {
                    addEventListener: jest.fn((name, fn) => {
                        stageListeners[name] = fn;
                    }),
                    removeEventListener: jest.fn(name => {
                        delete stageListeners[name];
                    }),
                    dispatchEvent: jest.fn(name => {
                        if (stageListeners[name]) stageListeners[name]();
                    })
                };

                activity.turtles = {
                    ithTurtle: i => (extraTurtle && i === 1 ? extraTurtle : targetTurtle)
                };

                activity.logo.stage = activity.stage;
                activity.logo.activity = activity;
                activity.logo.notation = {
                    notationVoices: jest.fn(),
                    notationStaging: { 0: [], 1: [] },
                    notationRemoveTie: jest.fn()
                };
                activity.logo.turtles = {
                    turtleList,
                    ithTurtle: i => (extraTurtle && i === 1 ? extraTurtle : targetTurtle),
                    markAllAsStopped: jest.fn()
                };
                activity.logo._timerManager = { clearAll: jest.fn(() => 0) };
                activity.logo._cancelSpeech = jest.fn();
                activity.logo.blocks = {
                    clearLongPressTimeout: jest.fn(),
                    unhighlightAll: jest.fn(),
                    bringToTop: jest.fn(),
                    showBlocks: jest.fn(),
                    visible: false
                };
                activity.logo.clearTurtleListeners = Logo.prototype.clearTurtleListeners.bind(
                    activity.logo
                );
                activity.logo.doStopTurtles = Logo.prototype.doStopTurtles.bind(activity.logo);
                activity.logo._resetExportSteps = Logo.prototype._resetExportSteps.bind(
                    activity.logo
                );
                activity.logo.dispatchUnissuedSignals = Logo.prototype.dispatchUnissuedSignals.bind(
                    activity.logo
                );
                activity.logo._cleanupAfterCompletion = jest.fn();
                activity.logo.evalOnStopList = {};
                activity.logo.synth = { recorder: null };
                activity.logo.onStopTurtle = jest.fn();
                activity.logo.stepQueue = {};
                activity.logo._restoreConnections = jest.fn();
                activity.logo.deps = { config: { showBlocksAfterRun: false } };

                // Real setTurtleListener wiring into targetTurtle.listeners and activity.stage
                activity.logo.setTurtleListener = jest.fn(
                    (turtle, listenerName, cb, persistent = false) => {
                        cb.persistent = persistent;
                        const tur = activity.turtles.ithTurtle(turtle);
                        tur.listeners[listenerName] = cb;
                        activity.stage.addEventListener(listenerName, cb, false);
                    }
                );

                // Real setDispatchBlock registration
                activity.logo.setDispatchBlock = jest.fn((blk, turtle, listenerName) => {
                    const tur = activity.turtles.ithTurtle(turtle);
                    if (!tur.endOfClampSignals[blk]) {
                        tur.endOfClampSignals[blk] = [];
                    }
                    tur.endOfClampSignals[blk].push(listenerName);
                });
            };

            it("executes the full lifecycle: outer tie -> pending note -> nested tie -> real doStopTurtles() -> clean restart", () => {
                setupRealLogoEnvironment();

                activity.blocks.blockList[10] = { name: "tie" };
                activity.blocks.blockList[20] = { name: "tie" };
                activity.blocks.blockList[30] = { name: "tie" };

                // 1. Start outer Tie via actual Singer.RhythmActions.doTie()
                Singer.RhythmActions.doTie(0, 10);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.listeners["_tie_0"]).toBeDefined();
                expect(targetTurtle.endOfClampSignals[10]).toEqual(["_tie_0"]);
                expect(activity.stage.addEventListener).toHaveBeenCalledWith(
                    "_tie_0",
                    expect.any(Function),
                    false
                );

                // 2. Pending note state (as populated by processNote)
                targetTurtle.singer.tieCarryOver = 4;
                targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
                targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 4];
                targetTurtle.singer.tieFirstDrums = ["snare"];

                // 3. Enter inner Tie (defensive guard preserves outer state)
                Singer.RhythmActions.doTie(0, 20);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.singer.tieCarryOver).toBe(4);
                expect(targetTurtle.endOfClampSignals[20]).toBeUndefined();

                // 4. Stop execution through the REAL Logo.doStopTurtles()
                activity.logo.doStopTurtles();

                // 5. Inspect turtle's Singer state and listener registry after real stop
                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
                expect(targetTurtle.singer.tieNotePitches).toEqual([]);
                expect(targetTurtle.singer.tieNoteExtras).toEqual([]);
                expect(targetTurtle.singer.tieFirstDrums).toEqual([]);
                expect(targetTurtle.endOfClampSignals).toEqual({});
                expect(targetTurtle.listeners).toEqual({});
                expect(activity.stage.removeEventListener).toHaveBeenCalledWith(
                    "_tie_0",
                    expect.any(Function),
                    false
                );

                // 6. Start a new independent Tie on the same turtle
                Singer.RhythmActions.doTie(0, 30);

                // Subsequent Tie must NOT be ignored and must register its own cleanup
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.listeners["_tie_0"]).toBeDefined();
                expect(targetTurtle.endOfClampSignals[30]).toEqual(["_tie_0"]);
                expect(targetTurtle.singer.tieNotePitches).toEqual([]);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);

                // 7. Complete the new Tie normally
                targetTurtle.listeners["_tie_0"]();
                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
            });

            it("handles Stop while a note is pending in outer tie", () => {
                setupRealLogoEnvironment();

                Singer.RhythmActions.doTie(0, 10);
                targetTurtle.singer.tieCarryOver = 8;
                targetTurtle.singer.tieNotePitches = [["E", 4, 0, 329.63]];

                activity.logo.doStopTurtles();

                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
                expect(targetTurtle.singer.tieNotePitches).toEqual([]);
                expect(targetTurtle.endOfClampSignals).toEqual({});
            });

            it("handles Stop immediately before outer clamp finishes", () => {
                setupRealLogoEnvironment();

                Singer.RhythmActions.doTie(0, 10);
                Singer.RhythmActions.doTie(0, 20); // nested
                // notes paired, carryover back to 0
                targetTurtle.singer.tieCarryOver = 0;

                activity.logo.doStopTurtles();

                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.listeners["_tie_0"]).toBeUndefined();
            });

            it("repeated calls to real doStopTurtles() execute safely without errors", () => {
                setupRealLogoEnvironment();

                Singer.RhythmActions.doTie(0, 10);
                targetTurtle.singer.tieCarryOver = 4;

                expect(() => {
                    activity.logo.doStopTurtles();
                    activity.logo.doStopTurtles();
                    activity.logo.doStopTurtles();
                }).not.toThrow();

                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
                expect(targetTurtle.endOfClampSignals).toEqual({});
            });

            it("event-driven Tie execution defers signal while runningFromEvent and completes cleanly when timer fires", () => {
                setupRealLogoEnvironment();

                activity.blocks.blockList[10] = { name: "tie" };
                activity.blocks.blockList[20] = { name: "tie" };
                targetTurtle.butNotThese = {};

                // 1. Turtle executes Tie from an event handler
                targetTurtle.singer.runningFromEvent = true;
                Singer.RhythmActions.doTie(0, 10);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.endOfClampSignals[10]).toEqual(["_tie_0"]);

                // 2. Program reaches end of block stack while runningFromEvent is still true
                activity.logo.dispatchUnissuedSignals(targetTurtle);
                // Dispatch is deferred because runningFromEvent is true
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.endOfClampSignals[10]).toEqual(["_tie_0"]);

                // 3. Natural completion timeout fires: clears runningFromEvent, then dispatches unissued signals
                targetTurtle.singer.runningFromEvent = false;
                activity.logo.dispatchUnissuedSignals(targetTurtle);

                // Stage event dispatched the listener, which clears tie state
                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
                expect(targetTurtle.endOfClampSignals[10][0]).toBeNull();

                // 4. Subsequent Tie runs cleanly without being blocked by the guard
                Singer.RhythmActions.doTie(0, 20);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.endOfClampSignals[20]).toEqual(["_tie_0"]);
            });

            it("three-level nested Tie clamps preserve outermost state and listener through mid and inner exits", () => {
                setupRealLogoEnvironment();

                activity.blocks.blockList[10] = { name: "tie" };
                activity.blocks.blockList[20] = { name: "tie" };
                activity.blocks.blockList[30] = { name: "tie" };

                // 1. Level 1: Outer Tie
                Singer.RhythmActions.doTie(0, 10);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.listeners["_tie_0"]).toBeDefined();
                expect(targetTurtle.endOfClampSignals[10]).toEqual(["_tie_0"]);
                const outerListener = targetTurtle.listeners["_tie_0"];

                // Pending note accumulated in outer tie
                targetTurtle.singer.tieCarryOver = 4;
                targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
                targetTurtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 4];

                // 2. Level 2: Mid Tie
                Singer.RhythmActions.doTie(0, 20);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.listeners["_tie_0"]).toBe(outerListener);
                expect(targetTurtle.endOfClampSignals[20]).toBeUndefined();
                expect(targetTurtle.singer.tieCarryOver).toBe(4);

                // 3. Level 3: Inner Tie
                Singer.RhythmActions.doTie(0, 30);
                expect(targetTurtle.singer.tie).toBe(true);
                expect(targetTurtle.listeners["_tie_0"]).toBe(outerListener);
                expect(targetTurtle.endOfClampSignals[30]).toBeUndefined();
                expect(targetTurtle.singer.tieCarryOver).toBe(4);

                // Inner and mid have no registered listeners. Outer listener exits outermost clamp:
                targetTurtle.singer.tieCarryOver = 0;
                outerListener();
                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
            });

            it("multi-turtle Stop cleanup resets tie state and clamp signals for all turtles", () => {
                const turtle1 = {
                    id: 1,
                    listeners: {},
                    endOfClampSignals: {},
                    unhighlightQueue: [],
                    delayTimeout: null,
                    doWait: jest.fn(),
                    singer: {
                        tie: false,
                        tieCarryOver: 0,
                        tieNotePitches: [],
                        tieNoteExtras: [],
                        tieFirstDrums: [],
                        _unhighlightTimers: {}
                    }
                };
                setupRealLogoEnvironment(turtle1);

                activity.blocks.blockList[10] = { name: "tie" };
                activity.blocks.blockList[20] = { name: "tie" };

                // Turtle 0 enters Tie
                Singer.RhythmActions.doTie(0, 10);
                targetTurtle.singer.tieCarryOver = 4;
                targetTurtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];

                // Turtle 1 enters Tie
                Singer.RhythmActions.doTie(1, 20);
                turtle1.singer.tieCarryOver = 8;
                turtle1.singer.tieNotePitches = [["G", 4, 0, 392.0]];

                expect(targetTurtle.singer.tie).toBe(true);
                expect(turtle1.singer.tie).toBe(true);

                // Stop execution
                activity.logo.doStopTurtles();

                // Both turtles reset cleanly
                expect(targetTurtle.singer.tie).toBe(false);
                expect(targetTurtle.singer.tieCarryOver).toBe(0);
                expect(targetTurtle.singer.tieNotePitches).toEqual([]);
                expect(targetTurtle.endOfClampSignals).toEqual({});
                expect(targetTurtle.listeners).toEqual({});

                expect(turtle1.singer.tie).toBe(false);
                expect(turtle1.singer.tieCarryOver).toBe(0);
                expect(turtle1.singer.tieNotePitches).toEqual([]);
                expect(turtle1.endOfClampSignals).toEqual({});
                expect(turtle1.listeners).toEqual({});
            });
        });

        it("handles normal completion followed by repeated execution cleanly", () => {
            let capturedListener;
            activity.logo.setTurtleListener = jest.fn((_, __, cb) => {
                capturedListener = cb;
            });
            activity.blocks.blockList[1] = { name: "tie" };
            activity.blocks.blockList[2] = { name: "tie" };

            // Run 1
            Singer.RhythmActions.doTie(0, 1);
            expect(targetTurtle.singer.tie).toBe(true);
            capturedListener(); // normal clamp completion
            expect(targetTurtle.singer.tie).toBe(false);

            // Run 2 (repeated execution)
            Singer.RhythmActions.doTie(0, 2);
            expect(targetTurtle.singer.tie).toBe(true);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(2, 0, "_tie_0");
            capturedListener();
            expect(targetTurtle.singer.tie).toBe(false);
        });
    });

    it("restores beatFactor after dot and multiply lifecycle", () => {
        let dotListener, multiplyListener;

        activity.logo.setTurtleListener = jest.fn((_, name, cb) => {
            if (name.includes("_dot_")) dotListener = cb;
            if (name.includes("_multiplybeat_")) multiplyListener = cb;
        });

        targetTurtle.singer.beatFactor = 1;
        targetTurtle.singer.dotCount = 0;

        Singer.RhythmActions.doRhythmicDot(1, 0, 1);
        Singer.RhythmActions.multiplyNoteValue(2, 0, 1);

        const mutated = targetTurtle.singer.beatFactor;
        expect(mutated).not.toBe(1);

        multiplyListener();
        dotListener();

        expect(targetTurtle.singer.beatFactor).toBeCloseTo(1);
    });
    it("maintains stable beatFactor after repeated dots", () => {
        targetTurtle.singer.beatFactor = 1;
        targetTurtle.singer.dotCount = 0;

        Singer.RhythmActions.doRhythmicDot(1, 0, 1);
        Singer.RhythmActions.doRhythmicDot(1, 0, 1);

        expect(targetTurtle.singer.dotCount).toBe(2);
        expect(targetTurtle.singer.beatFactor).toBeGreaterThan(0);
    });
    it("treats osctime differently from note duration", () => {
        Singer.processNote.mockClear();

        Singer.RhythmActions.playNote(2, "note", 0, 1);
        let listener = activity.logo.setTurtleListener.mock.calls[0][2];
        listener();

        const noteCall = Singer.processNote.mock.calls[0];

        Singer.processNote.mockClear();

        Singer.RhythmActions.playNote(500, "osctime", 0, 1);
        listener = activity.logo.setTurtleListener.mock.calls[1][2];
        listener();

        const oscCall = Singer.processNote.mock.calls[0];

        expect(noteCall[2]).toBe(false);
        expect(oscCall[2]).toBe(true);
    });
    it("activates multipleVoices for nested notes", () => {
        targetTurtle.singer.inNoteBlock = [10];

        Singer.RhythmActions.playNote(1, "note", 0, 1);

        expect(targetTurtle.singer.multipleVoices).toBe(true);
    });
});
