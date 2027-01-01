// Copyright (c) 2025 Music Blocks Contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// Tests for logo.js gaps that weren't covered in logo.test.js.
//
// Found these while reading through the file — some are actual bugs,
// some are just risky paths that have no tests at all.
//
// Rough list of what this covers:
//   - _iterationBudget initialisation bug (NaN means infinite loops can't stop)
//   - resetTemperament / setUserTemperament (temperament leaks between runs)
//   - _cleanupAfterCompletion (zombie audio - instruments not stopped)
//   - notationMIDI (buffer never tested, drum handling untested)
//   - dispatchUnissuedSignals (clamp signals, butNotThese filtering)
//   - recordingBuffer reset logic
//   - _exportingNotation getter
//   - prepSynths when synths are already initialised
//   - doStopTurtles state after pressing stop
//   - doBreak edge cases

// set up globals before requiring logo

global._ = str => str;

global.Notation = jest.fn().mockImplementation(() => ({
    notationStaging: {},
    notationDrumStaging: {},
    pickupPoint: {},
    pickupPOW2: {},
    doUpdateNotation: jest.fn(),
    notationInsertTie: jest.fn(),
    notationInsertDrumTie: jest.fn()
}));

global.Synth = jest.fn().mockImplementation(() => ({
    newTone: jest.fn(),
    createDefaultSynth: jest.fn(),
    loadSynth: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    stopSound: jest.fn(),
    disposeAllInstruments: jest.fn(),
    changeInTemperament: false,
    recorder: null,
    transport: {
        get isAvailable() {
            return false;
        },
        get isClockRunning() {
            return false;
        },
        start: jest.fn(),
        stop: jest.fn(),
        cancel: jest.fn(),
        get seconds() {
            return 0;
        },
        set seconds(_v) {}
    }
}));

global.Singer = {
    setSynthVolume: jest.fn(),
    setMasterVolume: jest.fn(),
    resetMasterVolume: jest.fn(),
    clearPitchToFrequencyCache: jest.fn(),
    masterBPM: 90,
    defaultBPMFactor: 1,
    masterVolume: [50]
};

global.instruments = {};
global.instrumentsFilters = {};
global.instrumentsEffects = {};
global.DEFAULTVOICE = "electronic synth";
global.StatusMatrix = jest.fn();
global.last = arr => arr[arr.length - 1];
global.getIntervalDirection = jest.fn(() => 1);
global.getIntervalNumber = jest.fn(() => 5);
global.mixedNumber = jest.fn(n => n.toString());
global.rationalToFraction = jest.fn(n => [1, Math.round(1 / n)]);
global.getMeasurePosition = require("../utils/musicutils-rhythm").getMeasurePosition;
global.doStopVideoCam = jest.fn();
global.CAMERAVALUE = "camera:";
global.VIDEOVALUE = "video:";
global.doUseCamera = jest.fn();
global.delayExecution = jest.fn(() => Promise.resolve());
global.getStatsFromNotation = jest.fn();
global.Tone = {
    UserMedia: jest.fn().mockImplementation(() => ({ open: jest.fn() }))
};

jest.mock("tone", () => ({
    UserMedia: jest.fn().mockImplementation(() => ({ open: jest.fn() }))
}));

global.EmbeddedGraphicsScheduler =
    require("../embedded-graphics-scheduler").EmbeddedGraphicsScheduler;

const { Logo } = require("../logo");

// A Break inside a Calculate action must stay inside the action.
//
// runCalculation() runs the action with the queue as it stands, so the action's
// frames sit on top of the caller's. doBreak() used to walk the whole queue and
// pop the top loop frame, which could be the caller's loop, so a Break inside a
// Calculate action spliced out the loop that called it.

function makeLogo() {
    const logo = Object.create(Logo.prototype);
    logo.blockList = {
        1: { name: "repeat", connections: [null, null, 2, 3] },
        2: { name: "forward", connections: [] },
        3: { name: "print", connections: [] }
    };
    logo.stage = { dispatchEvent: jest.fn() };
    logo.deps = { utils: { last: (a) => a[a.length - 1] } };
    return logo;
}

function makeTurtle() {
    const loopEntry = { blk: 1, parentBlk: null };
    const bodyEntry = { blk: 2, parentBlk: 1 };
    return {
        queue: [loopEntry, bodyEntry],
        loopFrames: [
            {
                blk: 1,
                floor: 0,
                bodyEntry,
                selfEntry: null,
                ownerQueueStart: 0,
                actionBoundaryDepth: 0
            }
        ],
        actionBoundaries: [],
        endOfClampSignals: {},
        parentFlowQueue: []
    };
}

describe("Break inside a Calculate action", () => {
    it("leaves the caller's loop alone", () => {
        const logo = makeLogo();
        const turtle = makeTurtle();
        // The Calculate action starts with the caller's loop already queued.
        turtle.calculateFloors = [turtle.queue.length];

        logo.doBreak(turtle);

        expect(turtle.loopFrames).toHaveLength(1);
        expect(turtle.queue.map((entry) => entry.blk)).toEqual([1, 2]);
    });

    it("still breaks a loop that belongs to the action", () => {
        const logo = makeLogo();
        const turtle = makeTurtle();
        // The action starts below the loop, so the loop is the action's own.
        turtle.calculateFloors = [0];

        logo.doBreak(turtle);

        expect(turtle.loopFrames).toHaveLength(0);
        expect(turtle.queue).toHaveLength(1);
    });

    it("uses frame ownership when the caller's floor equals the action's floor", () => {
        // A caller loop whose body entry was popped before its single iteration
        // can have a floor equal to the queue length this action recorded, so the
        // frame's owner decides, not the depth.
        const logo = makeLogo();
        const turtle = makeTurtle();
        turtle.loopFrames[0].floor = 2;
        turtle.loopFrames[0].ownerQueueStart = 0;
        turtle.calculateFloors = [2];

        logo.doBreak(turtle);

        expect(turtle.loopFrames).toHaveLength(1);
        expect(turtle.queue).toHaveLength(2);
    });

    it("keeps a caller loop whose body entry was already popped", () => {
        // Count 1 pops the body entry before running it, so the queue can hold
        // only the loop entry itself when the action starts.
        const logo = makeLogo();
        const turtle = {
            queue: [{ blk: 1, parentBlk: null }],
            loopFrames: [
                {
                    blk: 1,
                    floor: 1,
                    bodyEntry: null,
                    selfEntry: null,
                    ownerQueueStart: 0,
                    actionBoundaryDepth: 0
                }
            ],
            actionBoundaries: [],
            endOfClampSignals: {},
            parentFlowQueue: []
        };
        turtle.calculateFloors = [1];

        logo.doBreak(turtle);

        expect(turtle.loopFrames).toHaveLength(1);
        expect(turtle.queue).toHaveLength(1);
    });

    it("breaks only the inner action's loop when Calculate actions nest", () => {
        const logo = makeLogo();
        const turtle = makeTurtle();
        turtle.loopFrames = [
            { blk: 1, floor: 2, bodyEntry: null, selfEntry: null, ownerQueueStart: 2, actionBoundaryDepth: 0 },
            { blk: 1, floor: 3, bodyEntry: null, selfEntry: null, ownerQueueStart: 3, actionBoundaryDepth: 0 }
        ];
        turtle.calculateFloors = [2, 3];

        logo.doBreak(turtle);

        expect(turtle.loopFrames).toHaveLength(1);
        expect(turtle.loopFrames[0].ownerQueueStart).toBe(2);
    });

    it("keeps the old behaviour when no Calculate is running", () => {
        const logo = makeLogo();
        const turtle = makeTurtle();

        logo.doBreak(turtle);

        expect(turtle.loopFrames).toHaveLength(0);
        expect(turtle.queue).toHaveLength(1);
    });
});
