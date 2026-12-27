// Copyright (c) 2026 Music Blocks Contributors
//
// This program is free software; you can redistribute it and/or modify
// it under the terms of the The GNU Affero General Public License as published
// by the Free Software Foundation; either version 3 of the License, or
// (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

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

const createTransportMock = () => ({
    get isAvailable() {
        return typeof global.Tone !== "undefined" && !!global.Tone.Transport;
    },
    get isClockRunning() {
        return (
            this.isAvailable &&
            typeof global.Tone.context !== "undefined" &&
            global.Tone.context.state === "running" &&
            global.Tone.Transport.state === "started"
        );
    },
    start() {
        if (this.isAvailable) global.Tone.Transport.start();
    },
    stop() {
        if (this.isAvailable) global.Tone.Transport.stop();
    },
    cancel() {
        if (this.isAvailable && typeof global.Tone.Transport.cancel === "function") {
            global.Tone.Transport.cancel();
        }
    },
    clear(id) {
        if (this.isAvailable && typeof global.Tone.Transport.clear === "function") {
            global.Tone.Transport.clear(id);
        }
    },
    schedule(callback, time) {
        if (this.isAvailable && typeof global.Tone.Transport.schedule === "function") {
            return global.Tone.Transport.schedule(callback, time);
        }
        return null;
    },
    get seconds() {
        if (this.isAvailable) return global.Tone.Transport.seconds;
        return 0;
    },
    set seconds(v) {
        if (this.isAvailable) global.Tone.Transport.seconds = v;
    },
    getSecondsAtTime(time) {
        if (this.isAvailable && typeof global.Tone.Transport.getSecondsAtTime === "function") {
            return global.Tone.Transport.getSecondsAtTime(time);
        }
        return this.seconds;
    }
});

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
    transport: createTransportMock()
}));

global.Queue = {
    obtain: jest.fn((blk, count, parentBlk, args) => ({ blk, count, parentBlk, args })),
    recycle: jest.fn()
};

global.Singer = {
    masterBPM: 90,
    defaultBPMFactor: 1,
    resetMasterVolume: jest.fn(),
    clearPitchToFrequencyCache: jest.fn(),
    onTurtleLoad: jest.fn()
};

global.ManagedTimer = require("../utils/ManagedTimer");
global.LogoDependencies = require("../LogoDependencies");
global.EmbeddedGraphicsScheduler = jest.fn().mockImplementation(() => ({
    cancelAll: jest.fn(),
    schedule: jest.fn()
}));
global.widgetWindows = { isOpen: jest.fn(() => false) };

global.TARGETBPM = 90;
global.TONEBPM = 120;
global.TURTLESTEP = -1;
global.DEFAULTDRUM = "snare";
global.DEFAULTVOICE = "piano";
global.MIN_HIGHLIGHT_DURATION_MS = 100;
global.NOACTIONERRORMSG = "No action";
global.DEFAULT_TEMPERAMENT = "equal";

const { Logo } = require("../logo");

function createMockTurtle(id = 0) {
    const tur = {
        id,
        name: String(id),
        x: 0,
        y: 0,
        container: { x: 0, y: 0 },
        running: false,
        inTrash: false,
        waitTime: 0,
        queue: [],
        parentFlowQueue: [],
        unhighlightQueue: [],
        parameterQueue: [],
        actionBoundaries: [],
        endOfClampSignals: {},
        butNotThese: {},
        delayTimeout: null,
        delayParameters: null,
        _transportTime: null,
        _transportEventId: null,
        runGeneration: 0,
        embeddedGraphicsPending: 0,
        embeddedGraphicsGeneration: 0,
        companionTurtle: null,
        doWait(ms) {
            tur.waitTime = ms;
        },
        initTurtle: jest.fn(() => {
            if (tur.delayTimeout !== null) {
                clearTimeout(tur.delayTimeout);
                tur.delayTimeout = null;
            }
        }),
        singer: {
            justCounting: [],
            suppressOutput: false,
            tieCarryOver: 0,
            runningFromEvent: false,
            killAllVoices: jest.fn(),
            dropPendingNotes: jest.fn(),
            instrumentNames: ["piano"]
        }
    };
    return tur;
}

function createMockActivity(turtleOrList, blockList = []) {
    const turtleList = Array.isArray(turtleOrList) ? turtleOrList : [turtleOrList];
    const getByIndex = i => turtleList[Number(i)];
    return {
        blocks: {
            blockList,
            stackList: blockList.map((_, i) => i),
            findStacks: jest.fn(),
            restoreConnections: jest.fn(),
            unhighlightAll: jest.fn(),
            bringToTop: jest.fn(),
            clearParameterBlocks: jest.fn(),
            visible: true,
            unhighlight: jest.fn()
        },
        turtles: {
            turtleList,
            turtleCount: jest.fn(() => turtleList.length),
            getTurtleCount: jest.fn(() => turtleList.length),
            getTurtle: jest.fn(getByIndex),
            ithTurtle: jest.fn(getByIndex),
            addTurtle: jest.fn(),
            turtleX2screenX: jest.fn(x => x),
            turtleY2screenY: jest.fn(y => y),
            running: jest.fn(() => turtleList.some(t => t.running)),
            markAllAsStopped: jest.fn(() => {
                for (const t of turtleList) {
                    t.running = false;
                    t.runGeneration += 1;
                }
            })
        },
        stage: { dispatchEvent: jest.fn() },
        onRunTurtle: jest.fn(),
        onStopTurtle: jest.fn(),
        errorMsg: jest.fn(),
        refreshCanvas: jest.fn(),
        markStageDirty: jest.fn(),
        hideMsgs: jest.fn(),
        saveLocally: jest.fn(),
        loadInstrument: jest.fn(),
        instruments: { 0: {} },
        widgetWindows: { isOpen: jest.fn(() => false) },
        utils: { last: arr => arr[arr.length - 1] }
    };
}

describe("Logo runGeneration race conditions", () => {
    let turtle0;
    let logo;

    beforeEach(() => {
        jest.useFakeTimers();
        delete global.Tone;
        turtle0 = createMockTurtle();
    });

    afterEach(() => {
        jest.useRealTimers();
        delete global.Tone;
        jest.restoreAllMocks();
    });

    function setupToneTransport() {
        const scheduledCallbacks = [];
        global.Tone = {
            context: { state: "running" },
            Transport: {
                state: "started",
                seconds: 10,
                start: jest.fn(),
                stop: jest.fn(),
                cancel: jest.fn(),
                clear: jest.fn(),
                getSecondsAtTime: jest.fn(() => 10.5),
                schedule: jest.fn(cb => {
                    scheduledCallbacks.push(cb);
                    return `evt-${scheduledCallbacks.length}`;
                })
            }
        };
        return scheduledCallbacks;
    }

    test("runLogoCommands cancels pending Transport event and guards stale Transport callbacks", () => {
        const scheduledCallbacks = setupToneTransport();

        const activity = createMockActivity(turtle0, [
            { name: "start", value: 0, trash: false },
            { name: "newnote", value: 0, trash: false }
        ]);
        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlockNow = jest.fn();

        // Run #1 schedules block 10 via Tone.Transport
        logo.turtleDelay = 0;
        turtle0.waitTime = 500;
        turtle0._transportTime = 10;
        logo.runFromBlock(logo, 0, 10, 1, null);

        expect(scheduledCallbacks).toHaveLength(1);
        expect(turtle0._transportEventId).toBe("evt-1");

        // User clicks another block stack on canvas -> runLogoCommands(1, null) without doStopTurtles()
        logo.runLogoCommands(1, null);

        expect(global.Tone.Transport.clear).toHaveBeenCalledWith("evt-1");

        // Even if the already-queued Transport callback from Run #1 fires, it must not execute block 10
        scheduledCallbacks[0](10.5);
        expect(logo.runFromBlockNow).not.toHaveBeenCalledWith(logo, 0, 10, 1, null);
    });

    test("runFromBlock Transport callback delivers once when generation matches", () => {
        const scheduledCallbacks = setupToneTransport();

        const activity = createMockActivity(turtle0);
        logo = new Logo(activity);
        logo.runFromBlockNow = jest.fn();

        logo.turtleDelay = 0;
        turtle0.waitTime = 500;
        turtle0._transportTime = 10;
        logo.runFromBlock(logo, 0, 10, 1, "arg-1");

        expect(scheduledCallbacks).toHaveLength(1);
        scheduledCallbacks[0](10.5);

        expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 10, 1, "arg-1");
    });

    test("initTurtle cancels pending Transport event and invalidates stale callbacks for direct restarts", () => {
        const scheduledCallbacks = setupToneTransport();

        const activity = createMockActivity(turtle0);
        logo = new Logo(activity);
        logo.runFromBlockNow = jest.fn();

        logo.turtleDelay = 0;
        turtle0.waitTime = 500;
        turtle0._transportTime = 10;
        logo.runFromBlock(logo, 0, 10, 1, null);

        // Simulate RunBlockBlock.flow calling logo.initTurtle(0) directly before runFromBlock
        const prevGen = turtle0.runGeneration;
        logo.initTurtle(0);

        expect(turtle0.runGeneration).toBe(prevGen + 1);
        expect(global.Tone.Transport.clear).toHaveBeenCalledWith("evt-1");
        expect(turtle0._transportEventId).toBeNull();

        scheduledCallbacks[0](10.5);
        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("runFromBlock setGuardedTimeout does not fire after tur.runGeneration advances", () => {
        const activity = createMockActivity(turtle0);
        logo = new Logo(activity);
        logo.runFromBlockNow = jest.fn();

        logo.turtleDelay = 50;
        logo.runFromBlock(logo, 0, 10, 1, null);

        // Another run starts on this turtle without setting logo.stopTurtle = true
        turtle0.runGeneration += 1;

        jest.advanceTimersByTime(100);
        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("runFromBlock setGuardedTimeout delivers once when generation matches", () => {
        const activity = createMockActivity(turtle0);
        logo = new Logo(activity);
        logo.runFromBlockNow = jest.fn();

        logo.turtleDelay = 50;
        logo.runFromBlock(logo, 0, 10, 1, "arg-2");

        jest.advanceTimersByTime(50);
        expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 10, 1, "arg-2");
    });

    test("runLogoCommands startBlocks delayed timeout does not fire after a newer runLogoCommands call", () => {
        const blockList = [
            { name: "status", value: 0, trash: false },
            { name: "start", value: 0, trash: false },
            { name: "newnote", value: 0, trash: false }
        ];
        const activity = createMockActivity(turtle0, blockList);
        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlock = jest.fn();

        // Run #1 has a status block so start blocks are deferred by 250ms
        logo.runLogoCommands(null, null);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, null);

        logo.runFromBlock.mockClear();

        // Within 250ms, user clicks block 2 directly on the canvas (Run #2)
        logo.runLogoCommands(2, null);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 2, 0, null);

        logo.runFromBlock.mockClear();

        // Advancing past 250ms must NOT fire Run #1's deferred start block (block 1)
        jest.advanceTimersByTime(300);
        expect(logo.runFromBlock).not.toHaveBeenCalled();
    });

    test("runLogoCommands startBlocks delayed timeout dispatches at 250ms when generation matches", () => {
        const blockList = [
            { name: "status", value: 0, trash: false },
            { name: "start", value: 0, trash: false }
        ];
        const activity = createMockActivity(turtle0, blockList);
        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlock = jest.fn();

        logo.runLogoCommands(null, null);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, null);

        logo.runFromBlock.mockClear();

        jest.advanceTimersByTime(249);
        expect(logo.runFromBlock).not.toHaveBeenCalled();

        jest.advanceTimersByTime(1);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 1, 0, null);
    });

    test("runLogoCommands startBlocks skips only turtles superseded by initTurtle while keeping others", () => {
        const turtle1 = createMockTurtle(1);
        const blockList = [
            { name: "status", value: 0, trash: false },
            { name: "start", value: 0, trash: false },
            { name: "start", value: 1, trash: false }
        ];
        const activity = createMockActivity([turtle0, turtle1], blockList);

        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlock = jest.fn();

        logo.runLogoCommands(null, null);
        logo.runFromBlock.mockClear();

        // Simulate RunBlockBlock.flow restarting turtle 0 before the 250ms timer fires
        logo.initTurtle(0);
        turtle0.queue = [{ blk: 99 }];
        turtle0.parentFlowQueue = [98];

        jest.advanceTimersByTime(250);

        // Turtle 0 was superseded so its queues are untouched and block 1 does not run;
        // Turtle 1 was not superseded so block 2 still runs.
        expect(turtle0.queue).toEqual([{ blk: 99 }]);
        expect(turtle0.parentFlowQueue).toEqual([98]);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 1, 2, 0, null);
    });

    test("runLogoCommands(startHere) only invalidates the target turtle and leaves other turtles playing", () => {
        const scheduledCallbacks = setupToneTransport();
        const turtle1 = createMockTurtle(1);
        const blockList = [
            { name: "start", value: 0, trash: false },
            { name: "start", value: 1, trash: false }
        ];
        const activity = createMockActivity([turtle0, turtle1], blockList);

        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlockNow = jest.fn();

        // Both turtle 0 and turtle 1 have pending Transport events
        logo.turtleDelay = 0;
        turtle0.waitTime = 500;
        turtle0._transportTime = 10;
        turtle1.waitTime = 500;
        turtle1._transportTime = 10;
        logo.runFromBlock(logo, 0, 10, 1, null);
        logo.runFromBlock(logo, 1, 20, 1, null);

        const prevGen0 = turtle0.runGeneration;
        const prevGen1 = turtle1.runGeneration;

        // Clicking stack 1 (for turtle 1) must NOT invalidate turtle 0
        logo.runLogoCommands(1, null);

        expect(turtle1.runGeneration).toBe(prevGen1 + 1);
        expect(turtle0.runGeneration).toBe(prevGen0);
        expect(global.Tone.Transport.clear).toHaveBeenCalledWith("evt-2");
        expect(global.Tone.Transport.clear).not.toHaveBeenCalledWith("evt-1");

        // Turtle 0's pending Transport event still executes normally
        scheduledCallbacks[0](10.5);
        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 10, 1, null);
    });

    test("runLogoCommands startBlocks does not call onRunTurtle when all delayed starts are superseded", () => {
        const blockList = [
            { name: "status", value: 0, trash: false },
            { name: "start", value: 0, trash: false }
        ];
        const activity = createMockActivity(turtle0, blockList);
        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlock = jest.fn();

        logo.runLogoCommands(null, null);
        activity.onRunTurtle.mockClear();

        // Supersede turtle 0 before the 250ms timer fires
        logo.initTurtle(0);
        jest.advanceTimersByTime(250);

        expect(activity.onRunTurtle).not.toHaveBeenCalled();
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1); // only the status block ran
    });

    test("runLogoCommands(startHere) for turtle 1 preserves turtle 0 pending start at 250ms and skips missing turtles", () => {
        const turtle1 = createMockTurtle(1);
        const blockList = [
            { name: "status", value: 0, trash: false },
            { name: "start", value: 0, trash: false },
            { name: "start", value: 99, trash: false },
            { name: "start", value: 1, trash: false }
        ];
        const activity = createMockActivity([turtle0, turtle1], blockList);
        logo = new Logo(activity);
        logo.prepSynths = jest.fn();
        logo.runFromBlock = jest.fn();

        logo.runLogoCommands(null, null);
        logo.runFromBlock.mockClear();

        // Explicit restart on turtle 1 must not cancel turtle 0's pending start at 250ms
        logo.runLogoCommands(3, null);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 1, 3, 0, null);
        logo.runFromBlock.mockClear();

        jest.advanceTimersByTime(250);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 1, 0, null);
    });
});
