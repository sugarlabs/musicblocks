/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Music Blocks Contributors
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

// Setup global mocks BEFORE requiring the module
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
    transport: createTransportMock()
}));

/**
 * Returns a transport mock that mirrors the wrapper in synthutils.js.
 * Centralised here so both the Synth mock and test-local overrides stay in sync.
 */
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
    UserMedia: jest.fn().mockImplementation(() => ({
        open: jest.fn()
    }))
};

// Mock Tone.js
jest.mock("tone", () => ({
    UserMedia: jest.fn().mockImplementation(() => ({
        open: jest.fn()
    }))
}));

global.EmbeddedGraphicsScheduler =
    require("../embedded-graphics-scheduler").EmbeddedGraphicsScheduler;

// Now require the module after globals are set up
const {
    Queue,
    Logo,
    DEFAULTVOLUME,
    PREVIEWVOLUME,
    DEFAULTDELAY,
    OSCVOLUMEADJUSTMENT,
    TONEBPM,
    TARGETBPM,
    TURTLESTEP,
    NOTEDIV,
    NOMICERRORMSG,
    NANERRORMSG,
    NOSTRINGERRORMSG,
    NOBOXERRORMSG,
    NOACTIONERRORMSG,
    NOINPUTERRORMSG,
    NOSQRTERRORMSG,
    ZERODIVIDEERRORMSG,
    EMPTYHEAPERRORMSG,
    POSNUMBER
} = require("../logo");

// Expose constants that logo.js references as bare globals at runtime
// (e.g. TURTLESTEP in runFromBlock, NOTEDIV in dispatchTurtleSignals).
const logoconstants = require("../logoconstants");
Object.assign(global, logoconstants);

// ─── Shared helpers ───────────────────────────────────────────────────────────

function makeSynth() {
    return {
        stop: jest.fn(),
        stopSound: jest.fn(),
        disposeAllInstruments: jest.fn(),
        recorder: null,
        transport: {
            get isAvailable() {
                return false;
            },
            cancel: jest.fn(),
            get seconds() {
                return 0;
            },
            set seconds(v) {}
        }
    };
}

function createMockTurtle(overrides = {}) {
    const defaults = {
        singer: {
            synthVolume: {},
            backward: [],
            notesPlayed: [5, 1],
            pickup: 0,
            noteValuePerBeat: 1,
            beatsPerMeasure: 4,
            inNoteBlock: [],
            justCounting: [],
            suppressOutput: false,
            dispatchFactor: 1,
            embeddedGraphics: {},
            runningFromEvent: false,
            killAllVoices: jest.fn(),
            dropPendingNotes: jest.fn(),
            noteDirection: 0
        },
        painter: {
            color: 50,
            penState: true,
            closeSVG: jest.fn(),
            doPenUp: jest.fn(),
            doPenDown: jest.fn(),
            doSetColor: jest.fn(),
            doSetHue: jest.fn(),
            doSetValue: jest.fn(),
            doSetPenAlpha: jest.fn(),
            doSetChroma: jest.fn(),
            doSetPensize: jest.fn(),
            doSetXY: jest.fn(),
            doSetHeading: jest.fn(),
            doRight: jest.fn(),
            doForward: jest.fn(),
            doArc: jest.fn(),
            doScrollXY: jest.fn(),
            doBezier: jest.fn(),
            doStartFill: jest.fn(),
            doEndFill: jest.fn(),
            doStartHollowLine: jest.fn(),
            doEndHollowLine: jest.fn(),
            doClear: jest.fn()
        }
    };
    return {
        ...defaults,
        ...overrides,
        singer: { ...defaults.singer, ...(overrides.singer || {}) },
        painter: { ...defaults.painter, ...(overrides.painter || {}) },
        queue: [],
        parentFlowQueue: [],
        unhighlightQueue: [],
        parameterQueue: [],
        actionBoundaries: [],
        listeners: {},
        endOfClampSignals: {},
        butNotThese: {},
        calculating: 0,
        embeddedGraphicsPending: 0,
        embeddedGraphicsGeneration: 0,
        running: false,
        inTrash: false,
        waitTime: 0,
        doWait: jest.fn(),
        delayTimeout: null,
        delayParameters: null,
        _transportTime: null,
        _transportEventId: null,
        container: { x: 0, y: 0 },
        x: 0,
        y: 0,
        companionTurtle: null,
        initTurtle: jest.fn(),
        doShowImage: jest.fn(),
        doShowURL: jest.fn(),
        doShowText: jest.fn(),
        // Re-apply scalar overrides that would have been clobbered by the spread above
        ...Object.fromEntries(
            Object.entries(overrides).filter(([k]) => k !== "singer" && k !== "painter")
        )
    };
}

function createMockActivity(turtle) {
    const mockTurtle = turtle || createMockTurtle();
    return {
        blocks: {
            blockList: [],
            findStacks: jest.fn(),
            stackList: [],
            unhighlightAll: jest.fn(),
            bringToTop: jest.fn(),
            showBlocks: jest.fn(),
            unhighlight: jest.fn(),
            highlight: jest.fn(),
            clearParameterBlocks: jest.fn(),
            updateParameterBlock: jest.fn(),
            sameGeneration: jest.fn(() => false),
            visible: true
        },
        turtles: {
            turtleList: [mockTurtle],
            ithTurtle: jest.fn(() => mockTurtle),
            getTurtle: jest.fn(() => mockTurtle),
            getTurtleCount: jest.fn(() => 1),
            turtleCount: jest.fn(() => 1),
            turtleX2screenX: jest.fn(x => x),
            turtleY2screenY: jest.fn(y => y),
            add: jest.fn(),
            addTurtle: jest.fn(),
            markAllAsStopped: jest.fn(),
            running: jest.fn(() => false)
        },
        stage: {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(),
            update: jest.fn()
        },
        errorMsg: jest.fn(),
        textMsg: jest.fn(),
        hideMsgs: jest.fn(),
        saveLocally: jest.fn(),
        refreshCanvas: jest.fn(),
        showBlocksAfterRun: false,
        onStopTurtle: jest.fn(),
        onRunTurtle: jest.fn(),
        save: {
            afterSaveLilypond: jest.fn(),
            afterSaveAbc: jest.fn(),
            afterSaveMxml: jest.fn(),
            afterSaveMIDI: jest.fn()
        },
        statsWindow: { displayInfo: jest.fn() }
    };
}

function createTwoTurtleActivity(turtle0, turtle1) {
    const activity = createMockActivity(turtle0);
    activity.turtles.turtleList = [turtle0, turtle1];
    activity.turtles.ithTurtle = jest.fn(i => (String(i) === "1" ? turtle1 : turtle0));
    activity.turtles.getTurtle = jest.fn(i => (String(i) === "1" ? turtle1 : turtle0));
    activity.turtles.getTurtleCount = jest.fn(() => 2);
    activity.turtles.turtleCount = jest.fn(() => 2);
    return activity;
}

// Centralised per-test environment reset – call at the top of every beforeEach.
// Avoids repeating six identical lines in every describe block.
function setupLogoEnv({ withFlute = false } = {}) {
    jest.clearAllMocks();
    if (withFlute) {
        global.instruments = { 0: { flute: {} } };
        global.instrumentsFilters = { 0: { flute: ["lp"] } };
        global.instrumentsEffects = { 0: { flute: { reverb: 0.5 } } };
    } else {
        global.instruments = { 0: {} };
        global.instrumentsFilters = { 0: {} };
        global.instrumentsEffects = { 0: {} };
    }
    global.window.widgetWindows = { isOpen: jest.fn(() => false) };
    global.document.getElementById = jest.fn(() => ({ style: { color: "" } }));
}

// Block fixtures — reduce repetitive blockList construction in tests
function makeFlowBlock(name = "print", flowReturn = null) {
    return {
        name,
        protoblock: { args: 0, dockTypes: ["flow"], flow: jest.fn(() => flowReturn) },
        connections: [null],
        isValueBlock: () => false,
        isArgBlock: () => false
    };
}

function makeNumArgBlock(name, value = null) {
    return {
        name,
        value,
        connections: [],
        protoblock: { parameter: false, dockTypes: ["numberout"] },
        isValueBlock: () => false
    };
}

// ─── Queue ────────────────────────────────────────────────────────────────────

describe("Queue Class", () => {
    beforeEach(() => {
        Queue._pool = [];
    });

    test("constructor initializes all properties correctly", () => {
        const queue = new Queue(1, 5, 0, ["arg1", "arg2"]);

        expect(queue.blk).toBe(1);
        expect(queue.count).toBe(5);
        expect(queue.parentBlk).toBe(0);
        expect(queue.args).toEqual(["arg1", "arg2"]);
    });

    test("constructor handles null arguments", () => {
        const queue = new Queue(null, 0, null, null);

        expect(queue.blk).toBeNull();
        expect(queue.count).toBe(0);
        expect(queue.parentBlk).toBeNull();
        expect(queue.args).toBeNull();
    });

    test("constructor handles empty array args", () => {
        const queue = new Queue(10, 3, 5, []);

        expect(queue.args).toEqual([]);
    });

    test("obtain allocates when pool is empty", () => {
        const queue = Queue.obtain(1, 5, 0, ["arg1"]);

        expect(queue).toBeInstanceOf(Queue);
        expect(queue.blk).toBe(1);
        expect(queue.count).toBe(5);
        expect(queue.parentBlk).toBe(0);
        expect(queue.args).toEqual(["arg1"]);
    });

    test("recycle adds instance to pool and obtain reuses it", () => {
        const queue1 = Queue.obtain(1, 5, 0, ["a"]);
        Queue.recycle(queue1);

        expect(Queue._pool.length).toBe(1);

        const queue2 = Queue.obtain(2, 10, 1, ["b"]);
        expect(queue2).toBe(queue1);
        expect(queue2.blk).toBe(2);
        expect(queue2.count).toBe(10);
        expect(queue2.parentBlk).toBe(1);
        expect(queue2.args).toEqual(["b"]);
        expect(Queue._pool.length).toBe(0);
    });

    test("a reused entry is not marked as an event run", () => {
        const queue1 = new Queue(1, 1, 0, null);
        queue1.fromEvent = true;
        Queue.recycle(queue1);

        expect(Queue.obtain(2, 1, 0, null).fromEvent).toBe(false);
    });

    test("recycle ignores invalid items and caps pool at 512", () => {
        Queue.recycle(null);
        Queue.recycle({});
        expect(Queue._pool.length).toBe(0);

        for (let i = 0; i < 520; i++) {
            Queue.recycle(new Queue(i, 1, 0, null));
        }
        expect(Queue._pool.length).toBe(512);
    });
});

// ─── Logo constants ───────────────────────────────────────────────────────────

describe("Logo Constants", () => {
    test("audio and timing constants have correct values", () => {
        expect(DEFAULTVOLUME).toBe(50);
        expect(PREVIEWVOLUME).toBe(80);
        expect(DEFAULTDELAY).toBe(500);
        expect(OSCVOLUMEADJUSTMENT).toBe(1.5);
    });

    test("playback and execution constants have correct values", () => {
        expect(TONEBPM).toBe(240);
        expect(TARGETBPM).toBe(90);
        expect(TURTLESTEP).toBe(-1);
        expect(NOTEDIV).toBe(8);
    });

    test("Error messages are defined correctly", () => {
        expect(NOMICERRORMSG).toBe("The microphone is not available.");
        expect(NANERRORMSG).toBe("Not a number.");
        expect(NOSTRINGERRORMSG).toBe("Not a string.");
        expect(NOBOXERRORMSG).toBe("Cannot find box");
        expect(NOACTIONERRORMSG).toBe("Cannot find action.");
        expect(NOINPUTERRORMSG).toBe("Missing argument.");
        expect(NOSQRTERRORMSG).toBe("Cannot take square root of negative number.");
        expect(ZERODIVIDEERRORMSG).toBe("Cannot divide by zero.");
        expect(EMPTYHEAPERRORMSG).toBe("empty heap.");
        expect(POSNUMBER).toBe("Argument must be a positive number");
    });
});

// ─── Logo constructor ─────────────────────────────────────────────────────────

describe("Logo constructor", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv();
        global.document.body.style.cursor = "default";
        mockActivity = createMockActivity();
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("initializes activity reference", () => {
        expect(logo.activity).toBe(mockActivity);
    });

    test("activity reference identity is preserved when constructed with an Activity object", () => {
        const freshLogo = new Logo(mockActivity);
        expect(freshLogo.activity).toBe(mockActivity);
    });

    test("initializes default volume-related properties", () => {
        expect(logo.stopTurtle).toBe(false);
        expect(logo.time).toBe(0);
        expect(logo.firstNoteTime).toBeNull();
    });

    test("initializes iteration budget and maximum iterations", () => {
        expect(logo._MAX_ITERATIONS).toBe(1000000);
        expect(logo._iterationBudget).toBe(1000001);
    });

    test("initializes widget properties to null/false", () => {
        expect(logo.reflection).toBeNull();
        expect(logo.phraseMaker).toBeNull();
        expect(logo.inMatrix).toBe(false);
        expect(logo.inPitchDrumMatrix).toBe(false);
        expect(logo.inRhythmRuler).toBe(false);
    });

    test("initializes empty dictionaries", () => {
        expect(logo.boxes).toEqual({});
        expect(logo.actions).toEqual({});
        expect(logo.returns).toEqual({});
        expect(logo.turtleHeaps).toEqual({});
        expect(logo.turtleDicts).toEqual({});
    });

    test("initializes notation object", () => {
        expect(logo.notation).toBeDefined();
    });

    test("initializes synth", () => {
        expect(logo.synth).toBeDefined();
    });

    test("deps.blocks and deps.turtles reference activity members", () => {
        expect(logo.deps.blocks).toBe(mockActivity.blocks);
        expect(logo.deps.turtles).toBe(mockActivity.turtles);
    });

    test("activity facade errorMsg delegates to activity.errorMsg", () => {
        logo.deps.errorHandler("test-error", 5);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith("test-error", 5);
    });

    test("activity facade hideMsgs delegates to activity.hideMsgs", () => {
        logo.deps.messageHandler.hide();
        expect(mockActivity.hideMsgs).toHaveBeenCalled();
    });

    test("activity facade saveLocally delegates to activity.saveLocally", () => {
        logo.deps.storage.saveLocally();
        expect(mockActivity.saveLocally).toHaveBeenCalled();
    });

    test("initializes plugin registries as empty objects", () => {
        expect(logo.evalFlowDict).toEqual({});
        expect(logo.evalArgDict).toEqual({});
        expect(logo.evalOnStartList).toEqual({});
        expect(logo.evalOnStopList).toEqual({});
    });

    test("supports explicit dependency object mode", () => {
        const deps = {
            blocks: mockActivity.blocks,
            turtles: mockActivity.turtles,
            stage: mockActivity.stage,
            errorHandler: jest.fn(),
            messageHandler: { hide: jest.fn() },
            storage: { saveLocally: jest.fn() },
            config: { showBlocksAfterRun: false },
            callbacks: { onStopTurtle: jest.fn(), onRunTurtle: jest.fn() },
            classes: {
                Notation: jest.fn(() => ({})),
                Synth: jest.fn(() => ({}))
            }
        };

        const depLogo = new Logo(deps);

        expect(depLogo.activity.blocks).toBe(mockActivity.blocks);
        expect(depLogo.activity.turtles).toBe(mockActivity.turtles);
        expect(depLogo.activity.stage).toBe(mockActivity.stage);
    });
});

// ─── Logo getters and setters ─────────────────────────────────────────────────

describe("Logo getters and setters", () => {
    let logo;

    beforeEach(() => {
        setupLogoEnv();
        global.document.body.style.cursor = "default";
        logo = new Logo(createMockActivity());
    });

    afterEach(() => jest.restoreAllMocks());

    test("onStopTurtle getter and setter work correctly", () => {
        const mockCallback = jest.fn();
        logo.onStopTurtle = mockCallback;
        expect(logo.onStopTurtle).toBe(mockCallback);
    });

    test("onRunTurtle getter and setter work correctly", () => {
        const mockCallback = jest.fn();
        logo.onRunTurtle = mockCallback;
        expect(logo.onRunTurtle).toBe(mockCallback);
    });

    test("turtleDelay getter and setter work correctly", () => {
        logo.turtleDelay = 100;
        expect(logo.turtleDelay).toBe(100);
    });

    test("notation getter returns notation object", () => {
        expect(logo.notation).toBeDefined();
        expect(logo.notation).not.toBeNull();
    });

    test("setCameraID sets cameraID property", () => {
        logo.setCameraID("camera123");
        expect(logo.cameraID).toBe("camera123");
    });
});

// ─── Logo clearNoteParams ─────────────────────────────────────────────────────

describe("Logo clearNoteParams", () => {
    let logo;
    let noteTurtle;

    beforeEach(() => {
        setupLogoEnv();
        logo = new Logo(createMockActivity());
        noteTurtle = {
            singer: {
                oscList: {},
                noteBeat: {},
                noteBeatValues: {},
                noteValue: {},
                notePitches: {},
                noteOctaves: {},
                noteCents: {},
                noteHertz: {},
                embeddedGraphics: {},
                noteDrums: {}
            }
        };
    });

    afterEach(() => jest.restoreAllMocks());

    test("clears all note parameters for a turtle", () => {
        logo.clearNoteParams(noteTurtle, 0, null);

        expect(noteTurtle.singer.oscList[0]).toEqual([]);
        expect(noteTurtle.singer.noteBeat[0]).toEqual([]);
        expect(noteTurtle.singer.noteValue[0]).toBeNull();
        expect(noteTurtle.singer.notePitches[0]).toEqual([]);
        expect(noteTurtle.singer.noteDrums[0]).toEqual([]);
    });

    test("uses provided drums array when not null", () => {
        logo.clearNoteParams(noteTurtle, 0, ["kick", "snare"]);

        expect(noteTurtle.singer.noteDrums[0]).toEqual(["kick", "snare"]);
    });

    test("resets all note fields for given block index", () => {
        noteTurtle.singer.oscList = { 3: ["old"] };
        noteTurtle.singer.noteBeat = { 3: [1] };
        noteTurtle.singer.noteBeatValues = { 3: [0.5] };
        noteTurtle.singer.noteValue = { 3: 0.25 };
        noteTurtle.singer.notePitches = { 3: ["G4"] };
        noteTurtle.singer.noteOctaves = { 3: [4] };
        noteTurtle.singer.noteCents = { 3: [0] };
        noteTurtle.singer.noteHertz = { 3: [392] };
        noteTurtle.singer.embeddedGraphics = { 3: [5] };
        noteTurtle.singer.noteDrums = { 3: ["kick"] };

        logo.clearNoteParams(noteTurtle, 3, null);

        expect(noteTurtle.singer.oscList[3]).toEqual([]);
        expect(noteTurtle.singer.noteBeat[3]).toEqual([]);
        expect(noteTurtle.singer.noteValue[3]).toBeNull();
        expect(noteTurtle.singer.notePitches[3]).toEqual([]);
        expect(noteTurtle.singer.embeddedGraphics[3]).toEqual([]);
        expect(noteTurtle.singer.noteDrums[3]).toEqual([]);
    });
});

// ─── Logo setTurtleListener ───────────────────────────────────────────────────

describe("Logo setTurtleListener", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv();
        mockActivity = createMockActivity();
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("adds event listener to stage", () => {
        const listener = jest.fn();
        mockActivity.turtles.ithTurtle = jest.fn(() => ({ listeners: {} }));

        logo.setTurtleListener(0, "testListener", listener);

        expect(mockActivity.stage.addEventListener).toHaveBeenCalledWith(
            "testListener",
            listener,
            false
        );
    });

    test("removes existing listener before adding new one", () => {
        const oldListener = jest.fn();
        const newListener = jest.fn();
        mockActivity.turtles.ithTurtle = jest.fn(() => ({
            listeners: { testListener: oldListener }
        }));

        logo.setTurtleListener(0, "testListener", newListener);

        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "testListener",
            oldListener,
            false
        );
    });

    test("defaults a listener to non-persistent", () => {
        const listener = jest.fn();
        mockActivity.turtles.ithTurtle = jest.fn(() => ({ listeners: {} }));

        logo.setTurtleListener(0, "testListener", listener);

        expect(listener.persistent).toBe(false);
    });

    test("marks a listener persistent when requested", () => {
        const listener = jest.fn();
        mockActivity.turtles.ithTurtle = jest.fn(() => ({ listeners: {} }));

        logo.setTurtleListener(0, "testListener", listener, true);

        expect(listener.persistent).toBe(true);
    });
});

// ─── Logo clearTurtleListeners ─────────────────────────────────────────────────

describe("Logo clearTurtleListeners", () => {
    let logo;
    let mockActivity;
    let turtle;

    beforeEach(() => {
        setupLogoEnv();
        turtle = createMockTurtle();
        mockActivity = createMockActivity(turtle);
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("abandons unfinished widget collections before removing their listeners", () => {
        const abort = jest.fn(() => {
            logo.instrumentCaptures = [];
        });
        logo.instrumentCaptures = [{ abort }];
        logo.clearTurtleListeners(true);
        expect(abort).toHaveBeenCalledTimes(1);
        logo.clearTurtleListeners();
        expect(abort).toHaveBeenCalledTimes(1);
    });

    test("removes every listener when preservePersistent is not set", () => {
        const persistentListener = jest.fn();
        persistentListener.persistent = true;
        const ephemeralListener = jest.fn();
        turtle.listeners = { clickListener: persistentListener, beatListener: ephemeralListener };

        logo.clearTurtleListeners();

        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "clickListener",
            persistentListener,
            false
        );
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "beatListener",
            ephemeralListener,
            false
        );
        expect(turtle.listeners).toEqual({});
    });

    test("preserves persistent listeners when preservePersistent is true", () => {
        const persistentListener = jest.fn();
        persistentListener.persistent = true;
        const ephemeralListener = jest.fn();
        turtle.listeners = { clickListener: persistentListener, beatListener: ephemeralListener };

        logo.clearTurtleListeners(true);

        expect(mockActivity.stage.removeEventListener).not.toHaveBeenCalledWith(
            "clickListener",
            persistentListener,
            false
        );
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "beatListener",
            ephemeralListener,
            false
        );
        expect(turtle.listeners).toEqual({ clickListener: persistentListener });
    });

    test("does nothing when a turtle has no listeners object", () => {
        mockActivity.turtles.turtleList = [null, { listeners: null }];

        expect(() => logo.clearTurtleListeners()).not.toThrow();
    });
});

// ─── Logo initTurtle ─────────────────────────────────────────────────────────

describe("Logo initTurtle", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv();
        mockActivity = createMockActivity();
        mockActivity.turtles.ithTurtle = jest.fn(() => ({ initTurtle: jest.fn() }));
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("initializes independent per-turtle state for each index", () => {
        logo.initTurtle(0);
        logo.initTurtle(1);

        expect(logo.connectionStore[0]).toEqual({});
        expect(logo.connectionStore[1]).toEqual({});
        expect(logo.returns[0]).toEqual([]);
        expect(logo.returns[1]).toEqual([]);
    });

    test("delegates turtle-owned initialization to Turtle.initTurtle", () => {
        const turtleInit = jest.fn();
        mockActivity.turtles.ithTurtle.mockReturnValue({ initTurtle: turtleInit });

        logo.initTurtle(3);

        expect(mockActivity.turtles.ithTurtle).toHaveBeenCalledWith(3);
        expect(turtleInit).toHaveBeenCalledWith(false);
    });
});

// ─── Logo step ───────────────────────────────────────────────────────────────

describe("Logo step", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv();
        mockActivity = createMockActivity();
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("processes step queue for each turtle", () => {
        logo.stepQueue = { 0: [{ blk: 1, isflow: 0, receivedArg: null }] };
        logo._unhighlightStepQueue = { 0: 5 };
        logo.runFromBlockNow = jest.fn();
        mockActivity.blocks.visible = true;

        logo.step();

        expect(mockActivity.blocks.unhighlight).toHaveBeenCalledWith(5);
    });

    test("Step preserves the invocation and action arguments queued for each block", () => {
        const env = [{ type: "multisample", name: "Passed value" }];
        logo.turtleDelay = TURTLESTEP;
        logo.runFromBlockNow = jest.fn();
        logo.runFromBlock(logo, 0, 1, 0, env);
        logo.step();
        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, "0", 1, 0, env);
    });

    test("Step stops iterating when a source failure clears every turtle queue", () => {
        logo.stepQueue = {
            0: [{ blk: 1, isflow: 0, receivedArg: null }],
            1: [{ blk: 2, isflow: 0, receivedArg: null }]
        };
        logo.runFromBlockNow = jest.fn(() => logo.doStopTurtles());
        expect(() => logo.step()).not.toThrow();
        expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
    });

    test("handles empty step queue", () => {
        logo.stepQueue = { 0: [] };
        logo.runFromBlockNow = jest.fn();

        logo.step();

        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("null block in stepQueue does not call runFromBlockNow", () => {
        logo.runFromBlockNow = jest.fn();
        logo.stepQueue = { 0: [null] };
        logo._unhighlightStepQueue = {};

        logo.step();

        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("processes step queue in FIFO order (shift instead of pop)", () => {
        const executionOrder = [];
        logo.stepQueue = { 0: [{ blk: 1 }, { blk: 2 }, { blk: 3 }] };
        logo.runFromBlockNow = jest.fn((self, turtle, blk) => {
            executionOrder.push(blk);
        });

        logo.step();
        expect(executionOrder).toEqual([1]);
        expect(logo.stepQueue[0]).toEqual([{ blk: 2 }, { blk: 3 }]);

        logo.step();
        expect(executionOrder).toEqual([1, 2]);
        expect(logo.stepQueue[0]).toEqual([{ blk: 3 }]);

        logo.step();
        expect(executionOrder).toEqual([1, 2, 3]);
        expect(logo.stepQueue[0]).toEqual([]);
    });

    test("forwards isflow and receivedArg from queued stepItem into runFromBlockNow", () => {
        logo.stepQueue = {
            0: [
                {
                    blk: 42,
                    isflow: 1,
                    receivedArg: 100
                }
            ]
        };
        logo.runFromBlockNow = jest.fn();

        logo.step();

        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, "0", 42, 1, 100);
    });

    test("handles primitive numbers in stepQueue for backward compatibility", () => {
        logo.stepQueue = { 0: [10] };
        logo.runFromBlockNow = jest.fn();

        logo.step();

        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, "0", 10, 0, null);
    });

    test("runFromBlock enqueues object with blk, isflow, and receivedArg in TURTLESTEP mode", () => {
        const mockTurtle = createMockTurtle();
        mockActivity.turtles.ithTurtle = jest.fn().mockReturnValue(mockTurtle);
        logo.turtleDelay = TURTLESTEP;
        logo.stopTurtle = false;
        logo.stepQueue = {};

        logo.runFromBlock(logo, 0, 12, 1, "test-arg");

        expect(logo.stepQueue[0]).toEqual([
            {
                blk: 12,
                isflow: 1,
                receivedArg: "test-arg"
            }
        ]);
    });

    test("pools and recycles stepQueue item objects in TURTLESTEP mode", () => {
        Logo._stepItemPool = [];
        const item1 = Logo._obtainStepItem(1, 1, "arg");
        expect(item1).toEqual({ blk: 1, isflow: 1, receivedArg: "arg" });

        Logo._recycleStepItem(item1);
        expect(Logo._stepItemPool.length).toBe(1);

        const item2 = Logo._obtainStepItem(2, 0, null);
        expect(item2).toBe(item1);
        expect(item2.blk).toBe(2);
        expect(item2.isflow).toBe(0);
        expect(item2.receivedArg).toBeNull();
        expect(Logo._stepItemPool.length).toBe(0);
    });
});

// ─── Logo _restoreConnections ─────────────────────────────────────────────────

describe("Logo _restoreConnections", () => {
    let logo;

    beforeEach(() => {
        setupLogoEnv();
        logo = new Logo(createMockActivity());
    });

    afterEach(() => jest.restoreAllMocks());

    test("restores broken connections", () => {
        const mockBlock0 = { connections: [null, 2] };
        const mockBlock2 = { connections: [null] };
        logo.blockList = [mockBlock0, null, mockBlock2];
        logo.connectionStore = {
            0: {
                5: [[0, 1, 2]]
            }
        };

        logo._restoreConnections();

        expect(mockBlock0.connections[1]).toBe(2);
        expect(mockBlock2.connections[0]).toBe(0);
    });

    test("handles empty connection store", () => {
        logo.connectionStore = {};

        expect(() => logo._restoreConnections()).not.toThrow();
    });
});

// ─── Logo getRestoredConnections ──────────────────────────────────────────────

describe("Logo getRestoredConnections", () => {
    let logo;

    // A duplicate notes clamp (0) holding note 1 -> hidden 2 -> note 3 ->
    // hidden 4, broken apart as it is while the clamp plays.
    const playingClamp = () => [
        { connections: [null, 5, 1, 6] },
        { connections: [0, 2] },
        { connections: [1, null] },
        { connections: [null, 4] },
        { connections: [3, null] }
    ];
    const clampStore = () => [
        [2, 1, 3],
        [4, 1, null]
    ];

    beforeEach(() => {
        setupLogoEnv();
        logo = new Logo(createMockActivity());
        logo.blockList = playingClamp();
        logo.connectionStore = { 0: { 0: clampStore() } };
    });

    afterEach(() => jest.restoreAllMocks());

    test("returns the connections _restoreConnections will put back", () => {
        const restored = logo.getRestoredConnections();

        expect([...restored.keys()].sort()).toEqual([2, 3, 4]);
        logo._restoreConnections();
        for (const [blk, connections] of restored) {
            expect(connections).toEqual(logo.blockList[blk].connections);
        }
    });

    test("leaves the playing clamp broken", () => {
        logo.getRestoredConnections();

        expect(logo.blockList).toEqual(playingClamp());
        expect(logo.connectionStore[0][0]).toEqual(clampStore());
    });

    test("merges turtles that play the same clamp", () => {
        logo.connectionStore[1] = { 0: clampStore() };

        const restored = logo.getRestoredConnections();

        expect(restored.size).toBe(3);
        expect(restored.get(2)).toEqual([1, 3]);
    });

    test("is empty when no clamp is playing", () => {
        logo.connectionStore = { 0: {} };

        expect(logo.getRestoredConnections().size).toBe(0);
    });
});

// ─── Logo doBreak ─────────────────────────────────────────────────────────────

describe("Logo doBreak", () => {
    let logo;

    beforeEach(() => {
        setupLogoEnv();
        logo = new Logo(createMockActivity());
    });

    afterEach(() => jest.restoreAllMocks());

    test("pops from queue when no parent loop found", () => {
        const mockTurtle = {
            queue: [{ blk: 0, parentBlk: 1 }],
            parentFlowQueue: []
        };
        logo.blockList = [{ name: "print" }, { name: "print" }];

        logo.doBreak(mockTurtle);

        expect(mockTurtle.queue.length).toBe(0);
    });

    test("handles while-loop parent and enqueues child flow", () => {
        const tur = { queue: [{ blk: 0, parentBlk: 0 }], parentFlowQueue: [] };
        logo.blockList = [
            { name: "while", connections: [null, 3] },
            { name: "print" },
            { name: "print" },
            { name: "print" }
        ];

        logo.doBreak(tur);

        expect(tur.parentFlowQueue).toEqual([0]);
        expect(tur.queue[0].blk).toBe(3);
    });

    test("handles queue entries with null parentBlk or null blk without throwing TypeError", () => {
        const tur = {
            queue: [
                { blk: 0, parentBlk: null },
                { blk: null, parentBlk: 0 },
                { blk: null, parentBlk: null },
                null
            ],
            parentFlowQueue: []
        };
        logo.blockList = [{ name: "print" }];

        expect(() => logo.doBreak(tur)).not.toThrow();
        expect(tur.queue).toEqual([
            { blk: 0, parentBlk: null },
            { blk: null, parentBlk: 0 }
        ]);
    });

    test("removes malformed entries before loop break and no-loop pop", () => {
        logo.blockList = [
            { name: "repeat", connections: [null, 1, 2] },
            { name: "if", connections: [0, 2] },
            { name: "print" }
        ];

        const loopTurtle = {
            queue: [new Queue(9, 1, 99), null, new Queue(1, 1, 0)],
            parentFlowQueue: [0]
        };
        logo.doBreak(loopTurtle);
        expect(loopTurtle.queue).toEqual([expect.objectContaining({ blk: 9, parentBlk: 99 })]);

        const noLoopTurtle = {
            queue: [new Queue(2, 1, 1), undefined],
            parentFlowQueue: []
        };
        logo.doBreak(noLoopTurtle);
        expect(noLoopTurtle.queue).toEqual([]);
    });

    test("handles out-of-bounds or missing block indices without throwing", () => {
        const tur = {
            queue: [{ blk: 999, parentBlk: 888 }],
            parentFlowQueue: []
        };
        logo.blockList = [{ name: "print" }];

        expect(() => logo.doBreak(tur)).not.toThrow();
        expect(tur.queue).toEqual([]);
    });

    test("breaks repeat loop immediately, preserving post-loop blocks and dropping pending iteration blocks", () => {
        Queue._pool.length = 0;
        const postLoop = new Queue(9, 1, 99);
        const ifEntry = new Queue(1, 1, 0);
        const noteEntry = new Queue(2, 1, 1);
        const tur = {
            queue: [postLoop, ifEntry, noteEntry],
            parentFlowQueue: [0, 1]
        };
        logo.blockList = [
            { name: "repeat", connections: [null, 1, 2] },
            { name: "if", connections: [0, 2] },
            { name: "note" }
        ];

        logo.doBreak(tur);

        expect(tur.queue).toEqual([expect.objectContaining({ blk: 9, parentBlk: 99 })]);
        expect(Queue._pool).toEqual(expect.arrayContaining([ifEntry, noteEntry]));
        expect(tur.parentFlowQueue).toEqual([]);
    });

    test("ends only the inner run of a clamp when a break drops its end block", () => {
        logo.stage = { dispatchEvent: jest.fn() };
        const tur = {
            queue: [new Queue(9, 1, 99), new Queue(2, 1, 0)],
            parentFlowQueue: [0],
            // Block 5 runs twice, so both runs end at block 2.
            endOfClampSignals: { 2: ["_vibrato_0_5_1", "_vibrato_0_5_2"] },
            listeners: {
                _vibrato_0_5_1: Object.assign(jest.fn(), { clampBlock: 5 }),
                _vibrato_0_5_2: Object.assign(jest.fn(), { clampBlock: 5 })
            }
        };
        logo.blockList = [{ name: "repeat", connections: [null, 1, 2] }];

        logo.doBreak(tur);

        expect(logo.stage.dispatchEvent.mock.calls).toEqual([["_vibrato_0_5_2"]]);
        expect(tur.endOfClampSignals[2]).toEqual(["_vibrato_0_5_1"]);
    });

    test("dispatches endOfClampSignals for blocks dropped by immediate loop break", () => {
        const signalSpy = jest.fn();
        logo.stage = { dispatchEvent: signalSpy };
        const tur = {
            queue: [
                { blk: 1, parentBlk: 0 },
                { blk: 2, parentBlk: 1 }
            ],
            endOfClampSignals: {
                2: ["end-of-clamp-signal"]
            },
            parentFlowQueue: []
        };
        logo.blockList = [
            { name: "repeat", connections: [null, 1, 2] },
            { name: "if" },
            { name: "note" }
        ];

        logo.doBreak(tur);

        expect(tur.queue).toEqual([]);
        expect(signalSpy).toHaveBeenCalledWith("end-of-clamp-signal");
    });

    test("breaks forever loop identified by parentBlk and flushes from queue", () => {
        const tur = {
            queue: [{ blk: 1, parentBlk: 0 }],
            parentFlowQueue: []
        };
        logo.blockList = [{ name: "forever", connections: [null, 1] }, { name: "print" }];

        logo.doBreak(tur);

        expect(tur.queue.length).toBe(0);
    });

    test("handles until-loop parent and enqueues child flow", () => {
        const tur = { queue: [{ blk: 0, parentBlk: null }], parentFlowQueue: [] };
        logo.blockList = [
            { name: "until", connections: [null, 1, 2, 3] },
            { name: "boolean" },
            { name: "print" },
            { name: "forward" }
        ];

        logo.doBreak(tur);

        expect(tur.parentFlowQueue).toEqual([0]);
        expect(tur.queue[0].blk).toBe(3);
    });

    test("returns safely when turtle or turtle.queue is null or undefined", () => {
        expect(() => logo.doBreak(null)).not.toThrow();
        expect(() => logo.doBreak({})).not.toThrow();
        expect(() => logo.doBreak({ queue: null })).not.toThrow();
    });

    test("keeps an action that On event queued while the loop was running", () => {
        logo.blockList = [
            { name: "repeat", connections: [null, 1, 2] },
            { name: "if", connections: [0, 2] },
            { name: "print" }
        ];
        const eventRun = new Queue(7, 1, 5);
        eventRun.fromEvent = true;
        const tur = {
            queue: [new Queue(9, 1, 99), new Queue(1, 1, 0), eventRun],
            parentFlowQueue: [0]
        };

        logo.doBreak(tur);

        expect(tur.queue).toEqual([
            expect.objectContaining({ blk: 9, parentBlk: 99 }),
            expect.objectContaining({ blk: 7, parentBlk: 5, fromEvent: true })
        ]);
    });

    test("keeps a queued On event action when the loop is found through loopFrames", () => {
        logo.blockList = [
            { name: "forever", connections: [null, 1, null] },
            { name: "wait", connections: [0, null] }
        ];
        const bodyEntry = new Queue(1, 1, 0);
        const eventRun = new Queue(7, 1, 5);
        eventRun.fromEvent = true;
        const tur = {
            queue: [new Queue(9, 1, 99), bodyEntry, eventRun],
            loopFrames: [{ blk: 0, bodyEntry, floor: 1 }],
            parentFlowQueue: [0]
        };

        logo.doBreak(tur);

        expect(tur.queue).toEqual([
            expect.objectContaining({ blk: 9, parentBlk: 99 }),
            expect.objectContaining({ blk: 7, fromEvent: true })
        ]);
    });

    test("stops the child flow under a queued On event action when no loop is found", () => {
        logo.blockList = [{ name: "if" }, { name: "print" }, { name: "print" }];
        const eventRun = new Queue(7, 1, 5);
        eventRun.fromEvent = true;
        const tur = { queue: [new Queue(2, 1, 0), eventRun], parentFlowQueue: [] };

        logo.doBreak(tur);

        expect(tur.queue).toEqual([expect.objectContaining({ blk: 7, fromEvent: true })]);
    });

    test("does not take a queued On event action that starts with while as the loop", () => {
        logo.blockList = [
            { name: "if" },
            { name: "print" },
            { name: "while", connections: [null, 3, 4, 5] },
            { name: "boolean", value: true },
            { name: "stop" },
            { name: "print" }
        ];
        const eventRun = new Queue(2, 1, null);
        eventRun.fromEvent = true;
        const tur = { queue: [new Queue(1, 1, 0), eventRun], parentFlowQueue: [] };

        logo.doBreak(tur);

        expect(tur.queue).toEqual([expect.objectContaining({ blk: 2, fromEvent: true })]);
    });

    test("preserves post-loop continuation whose parentBlk is repeat on Repeat 1 and final iteration", () => {
        // Real RepeatBlock connections: [parent, countArg, bodyStart, postLoopOutflow]
        logo.blockList = [
            { name: "repeat", connections: [null, 1, 2, 4] },
            { name: "number", value: 1 },
            { name: "if", connections: [0, 3, 5, null] },
            { name: "boolean", value: true },
            { name: "print" },
            { name: "stop" }
        ];

        // Repeat 1: body entry (count === 1) already popped before Stop runs, leaving only post-loop entry.
        const repeatOneTurtle = {
            queue: [new Queue(4, 1, 0)],
            parentFlowQueue: [0, 2]
        };
        logo.doBreak(repeatOneTurtle);
        expect(repeatOneTurtle.queue).toEqual([expect.objectContaining({ blk: 4, parentBlk: 0 })]);

        // Repeat > 1 final iteration with an inner sibling still queued above the post-loop entry.
        const finalIterTurtle = {
            queue: [new Queue(4, 1, 0), new Queue(5, 1, 2)],
            parentFlowQueue: [0, 2]
        };
        logo.doBreak(finalIterTurtle);
        expect(finalIterTurtle.queue).toEqual([expect.objectContaining({ blk: 4, parentBlk: 0 })]);
    });

    describe("runtime runFromBlockNow integration", () => {
        let mockActivity;
        let turtle0;

        beforeEach(() => {
            setupLogoEnv();
            turtle0 = createMockTurtle();
            mockActivity = createMockActivity(turtle0);
            logo = new Logo(mockActivity);
            logo.turtleDelay = 0;
            mockActivity.logo = logo;
        });

        const makeStep = (name, connections, onFlow) => ({
            name,
            connections,
            isValueBlock: () => false,
            isArgBlock: () => false,
            protoblock: {
                args: 0,
                dockTypes: ["flow"],
                flow: (args, lg, turIdx, blk) => (onFlow ? onFlow(lg, turIdx, blk) : null)
            }
        });

        test("preserves post-loop continuation on Repeat 1 when Stop runs inside the body", () => {
            const log = [];
            // 0: start -> 1: repeat(1) [2: if -> 3: stop; 4: printInside] -> 5: printOutside
            const blocks = [
                makeStep("start", [null, 1]),
                makeStep("repeat", [0, null, 2, 5], () => [2, 1]),
                makeStep("if", [1, null, 3, 4], () => [3, 1]),
                makeStep("stop", [2, null], (lg, t) => lg.doBreak(lg.turtles.ithTurtle(t))),
                makeStep("print", [2, null], () => {
                    log.push("inside");
                }),
                makeStep("print", [1, null], () => {
                    log.push("outside");
                })
            ];
            logo.blockList = blocks;
            mockActivity.blocks.blockList = blocks;

            logo.runFromBlockNow(logo, 0, 0, true, null, 0);

            expect(log).toEqual(["outside"]);
            expect(turtle0.loopFrames).toEqual([]);
        });

        test("preserves post-loop continuation when breaking on final iteration of Repeat 2", () => {
            const log = [];
            let iter = 0;
            // 0: start -> 1: repeat(2) [2: if(iter === 2) -> 3: stop; 4: printInside] -> 5: printOutside
            const blocks = [
                makeStep("start", [null, 1]),
                makeStep("repeat", [0, null, 2, 5], () => [2, 2]),
                makeStep("if", [1, null, 3, 4], () => {
                    iter += 1;
                    return iter === 2 ? [3, 1] : null;
                }),
                makeStep("stop", [2, null], (lg, t) => lg.doBreak(lg.turtles.ithTurtle(t))),
                makeStep("print", [2, null], () => {
                    log.push(`inside-${iter}`);
                }),
                makeStep("print", [1, null], () => {
                    log.push("outside");
                })
            ];
            logo.blockList = blocks;
            mockActivity.blocks.blockList = blocks;

            logo.runFromBlockNow(logo, 0, 0, true, null, 0);

            expect(log).toEqual(["inside-1", "outside"]);
            expect(turtle0.loopFrames).toEqual([]);
        });

        test("breaking inner Repeat 1 keeps outer Repeat 2 and after-inner blocks running", () => {
            const log = [];
            // 0: start -> 1: repeat(2) [2: repeat(1) [3: stop] -> 4: afterInner] -> 5: afterOuter
            const blocks = [
                makeStep("start", [null, 1]),
                makeStep("repeat", [0, null, 2, 5], () => [2, 2]),
                makeStep("repeat", [1, null, 3, 4], () => [3, 1]),
                makeStep("stop", [2, null], (lg, t) => lg.doBreak(lg.turtles.ithTurtle(t))),
                makeStep("print", [2, null], () => {
                    log.push("afterInner");
                }),
                makeStep("print", [1, null], () => {
                    log.push("afterOuter");
                })
            ];
            logo.blockList = blocks;
            mockActivity.blocks.blockList = blocks;

            logo.runFromBlockNow(logo, 0, 0, true, null, 0);

            expect(log).toEqual(["afterInner", "afterInner", "afterOuter"]);
            expect(turtle0.loopFrames).toEqual([]);
        });

        test("drops actionBoundaries from discarded inner actions while keeping outer action boundary for Return", () => {
            const log = [];
            // 0: start -> 1: do(outer) -> 9: afterOuterStart
            // outer: 2: repeat(1) [3: do(inner) -> 6: skippedAfterInner] -> 7: return -> 8: skippedAfterReturn
            // inner: 4: stop -> 5: skippedAfterStopInInner
            const blocks = [
                makeStep("start", [null, 1]),
                makeStep("do", [0, null, 2, 9], () => [2, 1]),
                makeStep("repeat", [1, null, 3, 7], () => [3, 1]),
                makeStep("do", [2, null, 4, 6], () => [4, 1]),
                makeStep("stop", [3, null], (lg, t) => lg.doBreak(lg.turtles.ithTurtle(t))),
                makeStep("print", [4, null], () => {
                    log.push("skippedAfterStopInInner");
                }),
                makeStep("print", [3, null], () => {
                    log.push("skippedAfterInner");
                }),
                makeStep("return", [2, null], () => [null, 0, true]),
                makeStep("print", [7, null], () => {
                    log.push("skippedAfterReturn");
                }),
                makeStep("print", [1, null], () => {
                    log.push("afterOuter");
                })
            ];
            logo.blockList = blocks;
            mockActivity.blocks.blockList = blocks;

            logo.runFromBlockNow(logo, 0, 0, true, null, 0);

            expect(log).toEqual(["afterOuter"]);
            expect(turtle0.actionBoundaries).toEqual([]);
            expect(turtle0.loopFrames).toEqual([]);
        });
    });
});

// ─── Logo setDispatchBlock ────────────────────────────────────────────────────

describe("Logo setDispatchBlock", () => {
    let logo;
    let mockActivity;
    let turtle0;

    beforeEach(() => {
        setupLogoEnv();
        turtle0 = createMockTurtle();
        mockActivity = createMockActivity(turtle0);
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("adds clamp signal for normal and backward traversal", () => {
        turtle0.endOfClampSignals = {};
        logo.blockList = [
            { name: "forward", connections: [2, null, 2] },
            { name: "backward", connections: [null, 0] },
            { name: "print", connections: [null] }
        ];

        logo.setDispatchBlock(0, 0, "sig-a");
        expect(turtle0.endOfClampSignals[2]).toEqual(["sig-a"]);

        turtle0.singer.backward = [1];
        mockActivity.blocks.sameGeneration.mockReturnValue(true);
        logo.setDispatchBlock(0, 0, "sig-b");
        expect(turtle0.endOfClampSignals[2]).toEqual(["sig-a", "sig-b"]);
    });

    test("ends a note in a Backward clamp at the block above it", () => {
        logo.blockList = [
            { name: "backward", connections: [null, 1, null] },
            { name: "hidden", connections: [0, 2] },
            { name: "newnote", connections: [1, null, null, 3] },
            { name: "hidden", connections: [2, null] }
        ];
        mockActivity.blocks.sameGeneration.mockImplementation(first => first === 1);
        turtle0.singer.backward = [0];

        logo.setDispatchBlock(2, 0, "_playnote");
        expect(turtle0.endOfClampSignals).toEqual({ 1: ["_playnote"] });
    });
});

// ─── Logo synth lifecycle ─────────────────────────────────────────────────────

describe("Logo synth lifecycle", () => {
    let logo;
    let mockActivity;
    let turtle0;
    let turtle1;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        turtle0 = createMockTurtle();
        turtle1 = createMockTurtle();
        mockActivity = createTwoTurtleActivity(turtle0, turtle1);
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("prepSynths initializes synths and copies instruments per turtle", () => {
        logo.prepSynths();

        expect(logo.synth.newTone).toHaveBeenCalled();
        expect(logo.synth.createDefaultSynth).toHaveBeenCalled();
        expect(logo.synth.loadSynth).toHaveBeenCalledWith("1", "flute");
        expect(global.instrumentsFilters[1].flute).toEqual(["lp"]);
        expect(global.instrumentsEffects[1].flute).toEqual({ reverb: 0.5 });
        expect(Singer.setSynthVolume).toHaveBeenCalledWith(logo, "0", "electronic synth", 50);
    });

    test("prepSynths leaves the master volume alone so a mid-project call cannot reset it", () => {
        logo.prepSynths();

        expect(Singer.resetMasterVolume).not.toHaveBeenCalled();
    });

    test("prepSynths re-initialization uses current masterVolume for new turtles", () => {
        logo.prepSynths();
        jest.clearAllMocks();

        Singer.masterVolume = [80];

        const newTurtle = createMockTurtle();
        mockActivity.turtles.turtleList.push(newTurtle);
        mockActivity.turtles.ithTurtle = jest.fn(i => {
            if (String(i) === "2") return newTurtle;
            if (String(i) === "1") return turtle1;
            return turtle0;
        });
        mockActivity.turtles.getTurtle = jest.fn(i => {
            if (String(i) === "2") return newTurtle;
            if (String(i) === "1") return turtle1;
            return turtle0;
        });
        mockActivity.turtles.getTurtleCount = jest.fn(() => 3);
        mockActivity.turtles.turtleCount = jest.fn(() => 3);

        logo.prepSynths();

        expect(newTurtle.singer.synthVolume["electronic synth"]).toEqual([80]);
        expect(newTurtle.singer.synthVolume.noise1).toEqual([80]);
        expect(newTurtle.singer.synthVolume.noise2).toEqual([80]);
        expect(newTurtle.singer.synthVolume.noise3).toEqual([80]);
        expect(newTurtle.singer.synthVolume[DEFAULTVOICE]).toEqual([80]);
        expect(Singer.setSynthVolume).toHaveBeenCalledWith(logo, "2", "electronic synth", 80);
    });

    test("resetSynth creates default synth, resets volumes, and starts synth engine", () => {
        turtle0.singer.synthVolume = { "electronic synth": [40], "flute": [22] };
        turtle1.singer.synthVolume = { "electronic synth": [50] };

        logo.resetSynth(0);

        expect(logo.synth.createDefaultSynth).toHaveBeenCalledWith(0);
        expect(Singer.resetMasterVolume).toHaveBeenCalledWith(logo);
        expect(Singer.setSynthVolume).toHaveBeenCalledWith(logo, "0", "electronic synth", 50);
        expect(Singer.setSynthVolume).toHaveBeenCalledWith(logo, "0", "flute", 50);
        expect(logo.synth.start).toHaveBeenCalled();
    });
});

// ─── Logo doStopTurtles ───────────────────────────────────────────────────────

describe("Logo doStopTurtles", () => {
    let logo;
    let turtle;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv();
        turtle = createMockTurtle();
        mockActivity = createMockActivity(turtle);
        logo = new Logo(mockActivity);
        logo.sounds = [];
        logo.synth = makeSynth();
        logo._restoreConnections = jest.fn();
        logo.deps.instruments = { 0: {} };
    });

    afterEach(() => jest.restoreAllMocks());

    test("sets stopTurtle to true", () => {
        logo.doStopTurtles();

        expect(logo.stopTurtle).toBe(true);
    });

    test("ends the run generation so callbacks from the stopped run can tell", () => {
        const run = logo.runGeneration;

        logo.doStopTurtles();

        expect(logo.runGeneration).not.toBe(run);
    });

    test("marks all turtles as stopped", () => {
        logo.doStopTurtles();

        expect(mockActivity.turtles.markAllAsStopped).toHaveBeenCalled();
    });

    test("stops all sounds", () => {
        const mockSound = { stop: jest.fn() };
        logo.sounds = [mockSound];

        logo.doStopTurtles();

        expect(mockSound.stop).toHaveBeenCalled();
        expect(logo.sounds).toEqual([]);
    });

    test("clears step queue", () => {
        logo.stepQueue = { 0: [1, 2, 3] };

        logo.doStopTurtles();

        expect(logo.stepQueue).toEqual({});
    });

    test("clears blocks long-press timeout if available", () => {
        logo.blocks = {
            clearLongPressTimeout: jest.fn(),
            bringToTop: jest.fn()
        };

        logo.doStopTurtles();

        expect(logo.blocks.clearLongPressTimeout).toHaveBeenCalledTimes(1);
    });

    test("executes ONSTOP plugin hooks", () => {
        logo.evalOnStopList = {
            firstHook: "code-first",
            secondHook: "code-second"
        };
        logo.safePluginExecute = jest.fn();

        logo.doStopTurtles();

        expect(logo.safePluginExecute).toHaveBeenCalledTimes(2);
        expect(logo.safePluginExecute).toHaveBeenNthCalledWith(1, "code-first", logo);
        expect(logo.safePluginExecute).toHaveBeenNthCalledWith(2, "code-second", logo);
    });

    test("preserves the drawing on explicit Stop (#8154 follow-up)", () => {
        logo.doStopTurtles();

        // Stopping a run must not wipe the canvas: the artwork drawn so far
        // stays on screen, and the next Run clears it via
        // ToolbarController._clearAllTurtles().
        expect(turtle.painter.doClear).not.toHaveBeenCalled();
    });

    test("clears delayTimeout for turtles with a pending timer", () => {
        const TIMER_ID = 456;
        const clearTimeoutSpy = jest.spyOn(global, "clearTimeout").mockImplementation(() => {});
        turtle.delayTimeout = TIMER_ID;

        logo.doStopTurtles();

        expect(clearTimeoutSpy).toHaveBeenCalledWith(TIMER_ID);
    });

    test("clears start blocks left pending behind a status block on stop", () => {
        logo._startBlocksPending = true;

        logo.doStopTurtles();

        expect(logo._startBlocksPending).toBe(false);
    });

    test("timerManager.clearAll is invoked during stop", () => {
        const clearAllSpy = jest.spyOn(logo.timerManager, "clearAll");

        logo.doStopTurtles();

        expect(clearAllSpy).toHaveBeenCalled();
    });

    test("clears unhighlight timers on turtle.singer on stop", () => {
        turtle.singer = { _unhighlightTimers: { blk1: 123 } };

        logo.doStopTurtles();

        expect(turtle.singer._unhighlightTimers).toEqual({});
    });

    test("resets tie state and pending carryover on turtle.singer and clears endOfClampSignals on stop", () => {
        turtle.singer = {
            _unhighlightTimers: {},
            tie: true,
            tieCarryOver: 4,
            tieNotePitches: [["C", 4, 0, 261.63]],
            tieNoteExtras: [5, ["sine"], 1, [1], [], undefined, false, 4],
            tieFirstDrums: ["snare"]
        };
        turtle.endOfClampSignals = { 5: ["_tie_0"] };

        logo.doStopTurtles();

        expect(turtle.singer.tie).toBe(false);
        expect(turtle.singer.tieCarryOver).toBe(0);
        expect(turtle.singer.tieNotePitches).toEqual([]);
        expect(turtle.singer.tieNoteExtras).toEqual([]);
        expect(turtle.singer.tieFirstDrums).toEqual([]);
        expect(turtle.endOfClampSignals).toEqual({});
    });

    test("Stop resets pending tie state, clamp signals, and tie listeners", () => {
        // 1. Turtle in middle of outer tie with pending note state
        turtle.singer.tie = true;
        turtle.singer.tieCarryOver = 4;
        turtle.singer.tieNotePitches = [["C", 4, 0, 261.63]];
        turtle.singer.tieNoteExtras = [5, ["sine"], 1, [1], [], undefined, false, 4];
        turtle.singer.tieFirstDrums = ["snare"];
        turtle.endOfClampSignals = { 10: ["_tie_0"] };

        const mockListener = jest.fn();
        turtle.listeners = { _tie_0: mockListener };

        // 2. Stop using real Logo.prototype.doStopTurtles
        logo.doStopTurtles();

        // 3. Verify all tie state has been reset to clean defaults
        expect(turtle.singer.tie).toBe(false);
        expect(turtle.singer.tieCarryOver).toBe(0);
        expect(turtle.singer.tieNotePitches).toEqual([]);
        expect(turtle.singer.tieNoteExtras).toEqual([]);
        expect(turtle.singer.tieFirstDrums).toEqual([]);
        expect(turtle.endOfClampSignals).toEqual({});
        expect(turtle.listeners).toEqual({});
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_tie_0",
            mockListener,
            false
        );
    });

    test("doStopTurtles restores painter.wrap baseline and clears _wrapStack", () => {
        turtle.painter.wrap = true;
        turtle.painter._wrapStack = [null, false];
        const wrapListener = jest.fn();
        turtle.listeners = { _wrap_0_10: wrapListener };

        logo.doStopTurtles();

        expect(turtle.painter.wrap).toBeNull();
        expect(turtle.painter._wrapStack).toEqual([]);
        expect(turtle.listeners).toEqual({});

        turtle.painter.wrap = false;
        turtle.painter._wrapStack = [true];
        logo.doStopTurtles();

        expect(turtle.painter.wrap).toBe(true);
        expect(turtle.painter._wrapStack).toEqual([]);
    });

    test("unhighlights all blocks on stop when blocks are visible", () => {
        mockActivity.blocks.visible = true;
        mockActivity.blocks.unhighlightAll = jest.fn();

        logo.doStopTurtles();

        expect(mockActivity.blocks.unhighlightAll).toHaveBeenCalled();
    });

    test("removes active turtle listeners from stage and clears listeners object on stop", () => {
        const mockListener = jest.fn();
        turtle.listeners = { __beat_1_0__: mockListener };

        logo.doStopTurtles();

        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "__beat_1_0__",
            mockListener,
            false
        );
        expect(turtle.listeners).toEqual({});
    });

    test("keeps a persistent listener attached on stop (#8367)", () => {
        // A listener set up by a Listen block is marked persistent so it keeps
        // responding to its event (e.g. a click) after Stop is pressed, the
        // same way it did before #8244 started sweeping all listeners here.
        const persistentListener = jest.fn();
        persistentListener.persistent = true;
        const ephemeralListener = jest.fn();
        turtle.listeners = {
            clickListener: persistentListener,
            __beat_1_0__: ephemeralListener
        };

        logo.doStopTurtles();

        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "__beat_1_0__",
            ephemeralListener,
            false
        );
        expect(mockActivity.stage.removeEventListener).not.toHaveBeenCalledWith(
            "clickListener",
            persistentListener,
            false
        );
        expect(turtle.listeners).toEqual({ clickListener: persistentListener });
    });

    test("clears endOfClampSignals across representative non-Tie clamp actions (intervals, volume, articulation) on stop", () => {
        const intervalListener = jest.fn();
        const volumeListener = jest.fn();
        const articulationListener = jest.fn();

        turtle.listeners = {
            _interval_0: intervalListener,
            _volume_0: volumeListener,
            _articulation_0_20: articulationListener
        };
        turtle.endOfClampSignals = {
            10: ["_interval_0"],
            20: ["_volume_0", "_articulation_0_20"]
        };

        logo.doStopTurtles();

        // Stale listeners removed from stage
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_interval_0",
            intervalListener,
            false
        );
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_volume_0",
            volumeListener,
            false
        );
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_articulation_0_20",
            articulationListener,
            false
        );
        expect(turtle.listeners).toEqual({});

        // All pending clamp signals purged on stop
        expect(turtle.endOfClampSignals).toEqual({});

        // Stale signals cannot be dispatched later by dispatchUnissuedSignals
        mockActivity.stage.dispatchEvent.mockClear();
        logo.dispatchUnissuedSignals(turtle);
        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalled();
    });

    test("normal clamp completion preserves dispatchUnissuedSignals and cleans up normally", () => {
        turtle.endOfClampSignals = { 10: ["_interval_0"] };
        turtle.butNotThese = {};
        turtle.singer = { runningFromEvent: false };

        logo.dispatchUnissuedSignals(turtle);

        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_interval_0");
        expect(turtle.endOfClampSignals[10][0]).toBeNull();
    });

    test("dispatchUnissuedSignals defers dispatching while turtle is running from event", () => {
        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.butNotThese = {};
        turtle.singer = { runningFromEvent: true };

        logo.dispatchUnissuedSignals(turtle);

        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(turtle.endOfClampSignals[10][0]).toBe("_tie_0");
    });

    test("event completion path dispatches deferred clamp signals once runningFromEvent is cleared via production runFromBlockNow", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.butNotThese = {};
        turtle.queue = [];
        turtle.parentFlowQueue = [];
        turtle.running = true;
        turtle.singer.runningFromEvent = true;
        turtle.singer.suppressOutput = false;
        turtle.singer.justCounting = [];
        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.turtleList = [turtle];
        logo.turtles.getTurtleCount = () => 1;
        logo.turtles.getTurtle = () => turtle;
        logo.turtles.ithTurtle = () => turtle;
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        // 1. Run through production Logo.prototype.runFromBlockNow on terminal block (0)
        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);

        // dispatchUnissuedSignals was called during runFromBlockNow, but deferred because runningFromEvent is true
        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(turtle.endOfClampSignals[10]).toEqual(["_tie_0"]);

        // First timer scheduled is __checkCompletionState (100ms)
        expect(scheduledTimeouts.length).toBeGreaterThanOrEqual(1);
        const checkCompletionState = scheduledTimeouts[0];
        checkCompletionState();

        // checkCompletionState scheduled _lastNoteTimeout (1000ms)
        expect(scheduledTimeouts.length).toBeGreaterThanOrEqual(2);
        const lastNoteCallback = scheduledTimeouts[1];

        // 2. Fire the production _lastNoteTimeout callback
        lastNoteCallback();

        // Verified: runningFromEvent cleared and deferred clamp signals dispatched through production path
        expect(turtle.singer.runningFromEvent).toBe(false);
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
        expect(turtle.endOfClampSignals[10][0]).toBeNull();
        expect(logo._cleanupAfterCompletion).toHaveBeenCalled();
    });

    test("clears runningFromEvent and dispatches deferred signals for all finished turtles on event completion", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        const turtle2 = createMockTurtle();
        turtle2.singer.runningFromEvent = true;
        turtle2.singer.suppressOutput = false;
        turtle2.singer.justCounting = [];
        turtle2.endOfClampSignals = { 20: ["_tie_1"] };
        turtle2.butNotThese = {};
        turtle2.queue = [];
        turtle2.parentFlowQueue = [];
        turtle2.running = false;

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.butNotThese = {};
        turtle.queue = [];
        turtle.parentFlowQueue = [];
        turtle.running = true;
        turtle.singer.runningFromEvent = true;
        turtle.singer.suppressOutput = false;
        turtle.singer.justCounting = [];

        logo.turtles.turtleList = [turtle, turtle2];
        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.getTurtle = i => (i === 0 ? turtle : turtle2);
        logo.turtles.ithTurtle = i => (i === 0 ? turtle : turtle2);
        logo.turtles.getTurtleCount = () => 2;
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);

        // Run check completion, then last note timeout
        scheduledTimeouts[0]();
        scheduledTimeouts[1]();

        expect(turtle.singer.runningFromEvent).toBe(false);
        expect(turtle2.singer.runningFromEvent).toBe(false);
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_1");
    });

    test("stops recorder and resets recording flag when _lastNoteTimeout fires on completion", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        const recorderStop = jest.fn();
        logo.synth = makeSynth();
        logo.synth.recorder = { state: "recording", stop: recorderStop };
        logo.recording = true;

        turtle.butNotThese = {};
        turtle.queue = [];
        turtle.parentFlowQueue = [];
        turtle.running = true;
        turtle.singer.runningFromEvent = false;
        turtle.singer.suppressOutput = true;
        turtle.singer.justCounting = [];
        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.turtleList = [turtle];
        logo.turtles.getTurtleCount = () => 1;
        logo.turtles.getTurtle = () => turtle;
        logo.turtles.ithTurtle = () => turtle;
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);

        scheduledTimeouts[0]();
        scheduledTimeouts[1]();

        expect(recorderStop).toHaveBeenCalled();
        expect(logo.recording).toBe(false);
        expect(turtle.singer.suppressOutput).toBe(false);
    });

    test("does not flush signals or clear runningFromEvent if a turtle resumed running before _lastNoteTimeout fires", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.butNotThese = {};
        turtle.queue = [];
        turtle.parentFlowQueue = [];
        turtle.running = true;
        turtle.singer.runningFromEvent = true;
        turtle.singer.suppressOutput = false;
        turtle.singer.justCounting = [];

        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.turtleList = [turtle];
        logo.turtles.getTurtleCount = () => 1;
        logo.turtles.getTurtle = () => turtle;
        logo.turtles.ithTurtle = () => turtle;
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);

        // Run __checkCompletionState (100ms) to schedule _lastNoteTimeout
        scheduledTimeouts[0]();

        // Simulate an event starting or a turtle resuming execution before _lastNoteTimeout fires
        logo.turtles.running.mockReturnValue(true);

        // Fire _lastNoteTimeout (1000ms)
        scheduledTimeouts[1]();

        // Must not clear runningFromEvent, must not flush deferred signals, and must not clean up
        expect(turtle.singer.runningFromEvent).toBe(true);
        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(turtle.endOfClampSignals[10]).toEqual(["_tie_0"]);
        expect(logo._cleanupAfterCompletion).not.toHaveBeenCalled();
    });

    test("asynchronous multi-turtle completion: Turtle A defers signals while Turtle B is active, both flush when Turtle B finishes", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        const turtleB = createMockTurtle();
        turtleB.singer.runningFromEvent = true;
        turtleB.endOfClampSignals = { 20: ["_tie_1"] };
        turtleB.running = true;

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.singer.runningFromEvent = true;
        turtle.running = false; // Turtle A has finished

        let bIsRunning = true;
        logo.turtles.running = jest.fn(() => bIsRunning);
        logo.turtles.turtleList = [turtle, turtleB];
        logo.turtles.getTurtleCount = () => 2;
        logo.turtles.getTurtle = i => (i === 0 ? turtle : turtleB);
        logo.turtles.ithTurtle = i => (i === 0 ? turtle : turtleB);
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        // 1. Turtle A calls dispatchUnissuedSignals while runningFromEvent: deferred!
        logo.dispatchUnissuedSignals(turtle);
        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(turtle.endOfClampSignals[10]).toEqual(["_tie_0"]);

        // 2. Turtle B completes now:
        bIsRunning = false;
        turtleB.running = false;

        // Turtle B triggers terminal flow in runFromBlockNow
        logo.runFromBlockNow(logo, 1, 0, 0, null, 0);

        // Run __checkCompletionState (100ms)
        expect(scheduledTimeouts.length).toBeGreaterThanOrEqual(1);
        scheduledTimeouts[0]();

        // Run _lastNoteTimeout (1000ms)
        expect(scheduledTimeouts.length).toBeGreaterThanOrEqual(2);
        scheduledTimeouts[1]();

        // Both turtles' deferred signals must have flushed now that all turtles finished
        expect(turtle.singer.runningFromEvent).toBe(false);
        expect(turtleB.singer.runningFromEvent).toBe(false);
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_1");
        expect(turtle.endOfClampSignals[10][0]).toBeNull();
        expect(turtleB.endOfClampSignals[20][0]).toBeNull();
        expect(logo._cleanupAfterCompletion).toHaveBeenCalled();
    });

    test("cancels pending _lastNoteTimeout when a new execution begins via runFromBlockNow", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });
        const clearTimeoutSpy = jest.spyOn(logo._timerManager, "clearTimeout");

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.singer.runningFromEvent = true;
        turtle.running = true;
        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.turtleList = [turtle];
        logo.turtles.ithTurtle = () => turtle;
        logo.blockList = [makeFlowBlock("print")];

        // Step 1: Run terminal block to schedule completion timers
        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);
        scheduledTimeouts[0](); // __checkCompletionState schedules _lastNoteTimeout
        expect(logo._lastNoteTimeout).not.toBeNull();

        // Step 2: New execution starts before _lastNoteTimeout fires
        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);

        // Pending timeout was cancelled on entry
        expect(clearTimeoutSpy).toHaveBeenCalled();
    });

    test("resets tur.singer.suppressOutput when logo.recording is active on event completion", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.butNotThese = {};
        turtle.queue = [];
        turtle.parentFlowQueue = [];
        turtle.running = true;
        turtle.singer.runningFromEvent = true;
        turtle.singer.suppressOutput = true;
        turtle.singer.justCounting = [];
        logo.recording = true;

        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.turtleList = [turtle];
        logo.turtles.getTurtleCount = () => 1;
        logo.turtles.getTurtle = () => turtle;
        logo.turtles.ithTurtle = () => turtle;
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);
        scheduledTimeouts[0](); // __checkCompletionState schedules _lastNoteTimeout
        scheduledTimeouts[1](); // _lastNoteTimeout fires

        expect(turtle.singer.suppressOutput).toBe(false);
        expect(logo._cleanupAfterCompletion).toHaveBeenCalled();
    });

    test("cancels previous pending _lastNoteTimeout when a second turtle finishes and schedules completion", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });
        const clearTimeoutSpy = jest.spyOn(logo._timerManager, "clearTimeout");

        const turtle2 = createMockTurtle();
        turtle2.singer.runningFromEvent = true;
        turtle2.singer.suppressOutput = false;
        turtle2.singer.justCounting = [];
        turtle2.endOfClampSignals = { 20: ["_tie_1"] };
        turtle2.butNotThese = {};
        turtle2.queue = [];
        turtle2.parentFlowQueue = [];
        turtle2.running = true;

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.butNotThese = {};
        turtle.queue = [];
        turtle.parentFlowQueue = [];
        turtle.running = true;
        turtle.singer.runningFromEvent = true;
        turtle.singer.suppressOutput = false;
        turtle.singer.justCounting = [];

        logo.turtles.turtleList = [turtle, turtle2];
        logo.turtles.running = jest.fn().mockReturnValue(false);
        logo.turtles.getTurtle = i => (i === 0 ? turtle : turtle2);
        logo.turtles.ithTurtle = i => (i === 0 ? turtle : turtle2);
        logo.turtles.getTurtleCount = () => 2;
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        // Both turtles finish and queue __checkCompletionState before any timeout runs
        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);
        logo.runFromBlockNow(logo, 1, 0, 0, null, 0);

        // First turtle's __checkCompletionState runs -> schedules _lastNoteTimeout
        scheduledTimeouts[0]();
        const firstTimeoutId = logo._lastNoteTimeout;
        expect(firstTimeoutId).not.toBeNull();

        // Second turtle's __checkCompletionState runs while first timeout is active -> cancels it and reschedules
        scheduledTimeouts[1]();
        expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimeoutId);
    });

    test("aborts signal dispatch and completion cleanup if an event resumed a turtle during the dispatch loop", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        const turtleB = createMockTurtle();
        turtleB.singer.runningFromEvent = true;
        turtleB.endOfClampSignals = { 20: ["_tie_1"] };
        turtleB.running = false;

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.singer.runningFromEvent = true;
        turtle.running = false;

        let resumedRunning = false;
        logo.turtles.running = jest.fn(() => resumedRunning);
        logo.turtles.turtleList = [turtle, turtleB];
        logo.turtles.getTurtleCount = () => 2;
        logo.turtles.getTurtle = i => (i === 0 ? turtle : turtleB);
        logo.turtles.ithTurtle = i => (i === 0 ? turtle : turtleB);
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        // Simulate Turtle A's signal triggering an event listener that resumes execution
        mockActivity.stage.dispatchEvent.mockImplementation(signal => {
            if (signal === "_tie_0") {
                resumedRunning = true;
                turtleB.running = true;
            }
        });

        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);
        scheduledTimeouts[0](); // __checkCompletionState
        scheduledTimeouts[1](); // _lastNoteTimeout fires

        // Turtle A's signals dispatched
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
        expect(turtle.singer.runningFromEvent).toBe(false);

        // Resumed flow: Turtle B's deferred signals MUST NOT be dispatched, runningFromEvent kept
        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalledWith("_tie_1");
        expect(turtleB.singer.runningFromEvent).toBe(true);
        expect(turtleB.endOfClampSignals[20]).toEqual(["_tie_1"]);

        // Cleanup after completion MUST NOT be called because execution resumed
        expect(logo._cleanupAfterCompletion).not.toHaveBeenCalled();
    });

    test("aborts completion cleanup if the last turtle's signal resumes execution", () => {
        const scheduledTimeouts = [];
        jest.spyOn(logo._timerManager, "setTimeout").mockImplementation(cb => {
            scheduledTimeouts.push(cb);
            return scheduledTimeouts.length;
        });

        const turtleB = createMockTurtle();
        turtleB.singer.runningFromEvent = true;
        turtleB.endOfClampSignals = { 20: ["_tie_1"] };
        turtleB.running = false;

        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        turtle.singer.runningFromEvent = true;
        turtle.running = false;

        let resumedRunning = false;
        logo.turtles.running = jest.fn(() => resumedRunning);
        logo.turtles.turtleList = [turtle, turtleB];
        logo.turtles.getTurtleCount = () => 2;
        logo.turtles.getTurtle = i => (i === 0 ? turtle : turtleB);
        logo.turtles.ithTurtle = i => (i === 0 ? turtle : turtleB);
        logo._cleanupAfterCompletion = jest.fn();
        logo.blockList = [makeFlowBlock("print")];

        // Simulate the last turtle's signal resuming execution
        mockActivity.stage.dispatchEvent.mockImplementation(signal => {
            if (signal === "_tie_1") {
                resumedRunning = true;
            }
        });

        logo.runFromBlockNow(logo, 0, 0, 0, null, 0);
        scheduledTimeouts[0](); // __checkCompletionState
        scheduledTimeouts[1](); // _lastNoteTimeout fires

        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_1");
        expect(turtle.singer.runningFromEvent).toBe(false);
        expect(turtleB.singer.runningFromEvent).toBe(false);

        // Cleanup after completion MUST NOT be called because execution resumed after the loop
        expect(logo._cleanupAfterCompletion).not.toHaveBeenCalled();
    });

    test("global Stop clears interrupted Glides before another mouse can reuse the singer", () => {
        const other = createMockTurtle();
        logo.turtles.turtleList = [turtle, other];
        other.singer.glide = [1 / 16, 1 / 8];
        other.singer.glideOverride = 3;
        other.endOfClampSignals = { 20: ["outer", "inner"] };
        other.listeners = { outer: jest.fn(), inner: jest.fn() };

        logo.doStopTurtles();

        expect(other.singer.glide).toEqual([]);
        expect(other.singer.glideOverride).toBe(0);
        expect(other.endOfClampSignals).toEqual({});
        expect(other.listeners).toEqual({});
    });

    test("multi-turtle cleanup on stop: resets tie state and clamp signals across all turtles", () => {
        const turtleB = createMockTurtle();
        turtleB.singer = {
            _unhighlightTimers: {},
            tie: true,
            tieCarryOver: 8,
            tieNotePitches: [["G", 4, 0, 392.0]],
            tieNoteExtras: [6, ["sawtooth"], 1, [2], [], undefined, false, 8],
            tieFirstDrums: ["kick"]
        };
        turtleB.endOfClampSignals = { 20: ["_tie_1"] };
        const mockListenerB = jest.fn();
        turtleB.listeners = { _tie_1: mockListenerB };

        turtle.singer = {
            _unhighlightTimers: {},
            tie: true,
            tieCarryOver: 4,
            tieNotePitches: [["C", 4, 0, 261.63]],
            tieNoteExtras: [5, ["sine"], 1, [1], [], undefined, false, 4],
            tieFirstDrums: ["snare"]
        };
        turtle.endOfClampSignals = { 10: ["_tie_0"] };
        const mockListenerA = jest.fn();
        turtle.listeners = { _tie_0: mockListenerA };

        logo.turtles.turtleList = [turtle, turtleB];

        logo.doStopTurtles();

        // Turtle A verified reset
        expect(turtle.singer.tie).toBe(false);
        expect(turtle.singer.tieCarryOver).toBe(0);
        expect(turtle.singer.tieNotePitches).toEqual([]);
        expect(turtle.singer.tieNoteExtras).toEqual([]);
        expect(turtle.singer.tieFirstDrums).toEqual([]);
        expect(turtle.endOfClampSignals).toEqual({});
        expect(turtle.listeners).toEqual({});
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_tie_0",
            mockListenerA,
            false
        );

        // Turtle B verified reset
        expect(turtleB.singer.tie).toBe(false);
        expect(turtleB.singer.tieCarryOver).toBe(0);
        expect(turtleB.singer.tieNotePitches).toEqual([]);
        expect(turtleB.singer.tieNoteExtras).toEqual([]);
        expect(turtleB.singer.tieFirstDrums).toEqual([]);
        expect(turtleB.endOfClampSignals).toEqual({});
        expect(turtleB.listeners).toEqual({});
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_tie_1",
            mockListenerB,
            false
        );
    });

    test("doStopTurtles clears all notation export flags and restores default cursor", () => {
        logo.runningMIDI = true;
        logo.runningLilypond = true;
        logo.runningAbc = true;
        logo.runningMxml = true;
        logo.collectingStats = true;
        document.body.style.cursor = "wait";

        logo.doStopTurtles();

        expect(logo.runningMIDI).toBe(false);
        expect(logo.runningLilypond).toBe(false);
        expect(logo.runningAbc).toBe(false);
        expect(logo.runningMxml).toBe(false);
        expect(logo.collectingStats).toBe(false);
        expect(logo._exportingNotation).toBe(false);
        expect(document.body.style.cursor).toBe("default");
    });

    test("setTurtleListener replaces existing listener and detaches previous listener from stage", () => {
        const oldListener = jest.fn();
        const newListener = jest.fn();

        logo.setTurtleListener(0, "_tie_0", oldListener);
        expect(turtle.listeners["_tie_0"]).toBe(oldListener);
        expect(mockActivity.stage.addEventListener).toHaveBeenCalledWith(
            "_tie_0",
            oldListener,
            false
        );

        // Replace with new listener under same name
        logo.setTurtleListener(0, "_tie_0", newListener);
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "_tie_0",
            oldListener,
            false
        );
        expect(mockActivity.stage.addEventListener).toHaveBeenCalledWith(
            "_tie_0",
            newListener,
            false
        );
        expect(turtle.listeners["_tie_0"]).toBe(newListener);
    });

    test("clearTurtleListeners preserves persistent listeners when flag is true and removes all when false", () => {
        const standardListener = jest.fn();
        const persistentListener = jest.fn();

        logo.setTurtleListener(0, "standard", standardListener, false);
        logo.setTurtleListener(0, "persistent", persistentListener, true);

        // Preserve persistent
        logo.clearTurtleListeners(true);
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "standard",
            standardListener,
            false
        );
        expect(turtle.listeners["standard"]).toBeUndefined();
        expect(turtle.listeners["persistent"]).toBe(persistentListener);

        // Clear all
        logo.clearTurtleListeners(false);
        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "persistent",
            persistentListener,
            false
        );
        expect(turtle.listeners["persistent"]).toBeUndefined();
    });

    describe("constructListenerName", () => {
        test("generates unique names for repeated calls with identical arguments", () => {
            const first = logo.constructListenerName("crescendo", 5, 0);
            const second = logo.constructListenerName("crescendo", 5, 0);
            const third = Logo.constructListenerName("crescendo", 5, 0);

            expect(first).toMatch(/^_crescendo_0_5_\d+$/);
            expect(second).toMatch(/^_crescendo_0_5_\d+$/);
            expect(third).toMatch(/^_crescendo_0_5_\d+$/);
            expect(new Set([first, second, third]).size).toBe(3);
        });

        test("differentiates block numbers, turtle numbers, and action prefixes", () => {
            const blk1 = logo.constructListenerName("crescendo", 1, 0);
            const blk2 = logo.constructListenerName("crescendo", 2, 0);
            const tur1 = logo.constructListenerName("crescendo", 1, 1);
            const art = logo.constructListenerName("articulation", 1, 0);

            expect(blk1).toMatch(/^_crescendo_0_1_\d+$/);
            expect(blk2).toMatch(/^_crescendo_0_2_\d+$/);
            expect(tur1).toMatch(/^_crescendo_1_1_\d+$/);
            expect(art).toMatch(/^_articulation_0_1_\d+$/);
            expect(new Set([blk1, blk2, tur1, art]).size).toBe(4);
        });

        test("preserves block number 0 and turtle number 0", () => {
            const name = logo.constructListenerName("crescendo", 0, 0);
            expect(name).toMatch(/^_crescendo_0_0_\d+$/);
        });

        test("normalizes undefined and null block numbers to 'none' and supports omitted turtle", () => {
            const undefBlk = logo.constructListenerName("articulation", undefined, 0);
            const nullBlk = logo.constructListenerName("articulation", null, 0);
            const noTurtle = logo.constructListenerName("crescendo", 5);

            expect(undefBlk).toMatch(/^_articulation_0_none_\d+$/);
            expect(nullBlk).toMatch(/^_articulation_0_none_\d+$/);
            expect(noTurtle).toMatch(/^_crescendo_5_\d+$/);
            expect(undefBlk).not.toBe(nullBlk);
        });

        test("shares a single authoritative monotonic counter across multiple Logo instances", () => {
            const secondLogo = new Logo(mockActivity);
            const name1 = logo.constructListenerName("crescendo", 3, 0);
            const name2 = secondLogo.constructListenerName("crescendo", 3, 0);
            const id1 = Number(name1.split("_").pop());
            const id2 = Number(name2.split("_").pop());

            expect(name1).not.toBe(name2);
            expect(id2).toBeGreaterThan(id1);
        });

        test("counter never resets across clearTurtleListeners, stopTurtleRun, or doStopTurtles", () => {
            const before = logo.constructListenerName("crescendo", 1, 0);
            const beforeId = Number(before.split("_").pop());

            logo.setTurtleListener(0, before, jest.fn());
            logo.clearTurtleListeners(false);
            logo.stopTurtleRun(0);
            logo.doStopTurtles();

            const after = logo.constructListenerName("crescendo", 1, 0);
            const afterId = Number(after.split("_").pop());

            expect(after).not.toBe(before);
            expect(afterId).toBeGreaterThan(beforeId);
        });

        test("preserves the _playnote_ prefix invariant and avoids __...__ pub-sub channels", () => {
            const playnoteName = logo.constructListenerName("playnote", 7, 0);
            const strippedName = logo.constructListenerName("_playnote_", 7, 0);

            expect(playnoteName.startsWith("_playnote_")).toBe(true);
            expect(strippedName.startsWith("_playnote_")).toBe(true);
            expect(playnoteName).not.toMatch(/^__(everybeat|beat|offbeat)_.*__$/);
        });
    });

    describe("with Transport and audio streams", () => {
        let turtle0;
        let turtle1;
        let twoTurtleActivity;
        let savedTone;

        beforeEach(() => {
            savedTone = global.Tone;
            global.instruments = { 0: { flute: {} }, 1: { piano: {} } };
            global.instrumentsFilters = { 0: { flute: ["lp"] }, 1: { piano: [] } };
            global.instrumentsEffects = { 0: {}, 1: {} };
            turtle0 = createMockTurtle();
            turtle1 = createMockTurtle();
            twoTurtleActivity = createTwoTurtleActivity(turtle0, turtle1);
            twoTurtleActivity.showBlocksAfterRun = true;
            logo = new Logo(twoTurtleActivity);
            logo.deps.instruments = { 0: { flute: {} }, 1: { piano: {} } };
            logo.sounds = [{ stop: jest.fn() }];
            logo._restoreConnections = jest.fn();
            logo.cameraID = "cam-1";
            turtle0.singer.killAllVoices = jest.fn();
            turtle0.companionTurtle = 1;
            turtle1.interval = 888;
            logo.synth = {
                stop: jest.fn(),
                stopSound: jest.fn(),
                disposeAllInstruments: jest.fn(),
                recorder: { state: "recording", stop: jest.fn() },
                transport: createTransportMock()
            };
        });

        afterEach(() => {
            global.Tone = savedTone;
        });

        test("cancels Transport, clears intervals, stops recorder, handles camera and companion", () => {
            const clearIntervalSpy = jest
                .spyOn(global, "clearInterval")
                .mockImplementation(() => {});
            const cancelSpy = jest.fn();
            let transportSeconds = 42;
            global.Tone = {
                ...savedTone,
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    cancel: cancelSpy,
                    getSecondsAtTime: jest.fn(() => 0),
                    get seconds() {
                        return transportSeconds;
                    },
                    set seconds(v) {
                        transportSeconds = v;
                    }
                }
            };
            turtle0._transportTime = 15;
            turtle1._transportTime = 25;
            turtle0._transportEventId = "evt-1";
            turtle1._transportEventId = "evt-2";
            logo.recording = true;

            logo.doStopTurtles();

            expect(cancelSpy).toHaveBeenCalled();
            expect(transportSeconds).toBe(0);
            expect(turtle0.singer.killAllVoices).toHaveBeenCalled();
            expect(logo.synth.stopSound).toHaveBeenCalledWith("0", "flute");
            expect(logo.synth.stopSound).toHaveBeenCalledWith("1", "piano");
            expect(clearIntervalSpy).toHaveBeenCalledWith(888);
            expect(logo.synth.recorder.stop).toHaveBeenCalled();
            expect(logo.recording).toBe(false);
            expect(doStopVideoCam).toHaveBeenCalledWith("cam-1", logo.setCameraID);
            expect(twoTurtleActivity.blocks.showBlocks).toHaveBeenCalled();
            expect(document.getElementById).toHaveBeenCalledWith("stop");

            clearIntervalSpy.mockRestore();
        });

        test("stops companion turtle and clears interval when companion index is zero", () => {
            const clearIntervalSpy = jest
                .spyOn(global, "clearInterval")
                .mockImplementation(() => {});
            turtle0.companionTurtle = null;
            turtle1.companionTurtle = 0;
            turtle0.interval = 888;
            turtle0.running = true;

            logo.doStopTurtles();

            expect(turtle0.running).toBe(false);
            expect(clearIntervalSpy).toHaveBeenCalledWith(888);
            expect(turtle0.interval).toBeUndefined();

            clearIntervalSpy.mockRestore();
        });
    });
});

// ─── Logo stopTurtle set by a block ──────────────────────────────────────────

describe("Logo stopTurtle set by a block", () => {
    let logo;
    let turtle;
    let mockActivity;

    beforeEach(() => {
        jest.useFakeTimers();
        setupLogoEnv();
        turtle = createMockTurtle();
        mockActivity = createMockActivity(turtle);
        logo = new Logo(mockActivity);
        mockActivity.logo = logo;
        logo.sounds = [];
        logo.synth = makeSynth();
        logo._restoreConnections = jest.fn();
        logo.deps.instruments = { 0: {} };
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    const startRun = () => {
        logo.stopTurtle = false;
        logo._alreadyRunning = true;
        turtle.running = true;
        mockActivity.turtles.running.mockReturnValue(true);
    };

    test("ends the run the way Stop does once the block returns", () => {
        startRun();
        const stop = jest.spyOn(logo, "doStopTurtles");

        logo.stopTurtle = true;
        expect(stop).not.toHaveBeenCalled();

        jest.runOnlyPendingTimers();

        expect(stop).toHaveBeenCalledTimes(1);
        expect(logo._alreadyRunning).toBe(false);
        expect(mockActivity.turtles.markAllAsStopped).toHaveBeenCalled();
        expect(mockActivity.onStopTurtle).toHaveBeenCalled();
    });

    test("ends the run once when several blocks stop it", () => {
        startRun();
        const stop = jest.spyOn(logo, "doStopTurtles");

        logo.stopTurtle = true;
        logo.stopTurtle = true;
        logo.stopTurtle = true;
        jest.runOnlyPendingTimers();

        expect(stop).toHaveBeenCalledTimes(1);
    });

    test("ends a run whose turtles are still running after Play was released", () => {
        startRun();
        logo._alreadyRunning = false;
        const stop = jest.spyOn(logo, "doStopTurtles");

        logo.stopTurtle = true;
        jest.runOnlyPendingTimers();

        expect(stop).toHaveBeenCalledTimes(1);
    });

    test("does nothing when the run already ended", () => {
        logo.stopTurtle = false;
        const stop = jest.spyOn(logo, "doStopTurtles");

        logo.stopTurtle = true;
        jest.runOnlyPendingTimers();

        expect(stop).not.toHaveBeenCalled();
    });

    test("leaves a new run alone if Play starts one before the stop is handled", () => {
        startRun();
        const stop = jest.spyOn(logo, "doStopTurtles");

        logo.stopTurtle = true;
        logo.stopTurtle = false;
        jest.runOnlyPendingTimers();

        expect(stop).not.toHaveBeenCalled();
        expect(logo._alreadyRunning).toBe(true);
    });

    test("does not stop a second time after the Stop button", () => {
        startRun();
        mockActivity.turtles.markAllAsStopped.mockImplementation(() => {
            turtle.running = false;
            mockActivity.turtles.running.mockReturnValue(false);
        });
        const stop = jest.spyOn(logo, "doStopTurtles");

        logo.doStopTurtles();
        jest.runOnlyPendingTimers();

        expect(stop).toHaveBeenCalledTimes(1);
        expect(logo.stopTurtle).toBe(true);
    });

    test("frees Play and shows the blocks after a block reports an error", () => {
        const next = makeFlowBlock("print");
        const failing = makeFlowBlock("broken");
        failing.connections = [null, 1];
        failing.protoblock.flow = jest.fn(() => {
            mockActivity.errorMsg("Cannot divide by zero.", 0);
            logo.stopTurtle = true;
        });
        logo.blockList = [failing, next];
        logo.deps.config.showBlocksAfterRun = true;
        startRun();

        logo.runFromBlockNow(logo, 0, 0, 1, null);
        jest.runOnlyPendingTimers();

        expect(next.protoblock.flow).not.toHaveBeenCalled();
        expect(logo._alreadyRunning).toBe(false);
        expect(mockActivity.turtles.markAllAsStopped).toHaveBeenCalled();
        expect(mockActivity.blocks.showBlocks).toHaveBeenCalled();
    });
});

// ─── Logo runLogoCommands ─────────────────────────────────────────────────────

describe("Logo runLogoCommands", () => {
    let logo;
    let mockActivity;
    let turtle0;
    let turtle1;
    let timeoutSpy;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        global.document.body.style.cursor = "pointer";
        turtle0 = createMockTurtle();
        turtle1 = createMockTurtle();
        mockActivity = createTwoTurtleActivity(turtle0, turtle1);
        logo = new Logo(mockActivity);
        mockActivity.logo = logo;
        logo.prepSynths = jest.fn();
        logo.initTurtle = jest.fn();
    });

    afterEach(() => {
        if (timeoutSpy) {
            timeoutSpy.mockRestore();
            timeoutSpy = null;
        }
        jest.restoreAllMocks();
    });

    describe("performance mode detection from the URL", () => {
        // window.location cannot be reassigned in this jsdom, so drive the query
        // string through history.replaceState, which jsdom does support.
        const withSearch = (search, fn) => {
            const before = window.location.search;
            window.history.replaceState({}, "", search || "/");
            try {
                fn();
            } finally {
                window.history.replaceState({}, "", before || "/");
            }
        };

        const trackerRequestedFor = search => {
            const requirejsSpy = jest.fn();
            const originalRequirejs = global.requirejs;
            const savedTracker = global.performanceTracker;
            global.requirejs = requirejsSpy;
            // The lazy-load branch only runs when the tracker is not yet loaded,
            // which is the situation this URL check exists to decide.
            delete global.performanceTracker;
            logo._restoreConnections = jest.fn();
            logo.runFromBlock = jest.fn();
            logo.blockList = [];
            try {
                withSearch(search, () => logo.runLogoCommands(null, null));
            } finally {
                global.requirejs = originalRequirejs;
                global.performanceTracker = savedTracker;
            }
            return requirejsSpy.mock.calls.some(
                call => Array.isArray(call[0]) && call[0].includes("utils/performanceTracker")
            );
        };

        test("loads the tracker for ?performance=true", () => {
            expect(trackerRequestedFor("?performance=true")).toBe(true);
        });

        test("loads the tracker when the parameter is not first", () => {
            expect(trackerRequestedFor("?a=1&performance=true")).toBe(true);
        });

        test("ignores a parameter that merely ends in performance=true", () => {
            // A substring search matches "?noperformance=true", which asks for
            // no such thing.
            expect(trackerRequestedFor("?noperformance=true")).toBe(false);
        });

        test("ignores a value that merely starts with true", () => {
            expect(trackerRequestedFor("?performance=truex")).toBe(false);
        });

        test("ignores performance=false and an absent parameter", () => {
            expect(trackerRequestedFor("?performance=false")).toBe(false);
            expect(trackerRequestedFor("")).toBe(false);
        });
    });

    test("a turtle added because every turtle is in the trash gets its synth set up", () => {
        // With the start block trashed, clicking a lone stack adds a fresh
        // turtle. It must exist before prepSynths() runs, or its first note
        // has no instrument to play on.
        const newTurtle = createMockTurtle();
        const seenByPrepSynths = [];
        mockActivity.turtles.turtleCount = jest.fn(() => 0);
        mockActivity.turtles.addTurtle = jest.fn(() => {
            mockActivity.turtles.turtleList.push(newTurtle);
        });
        logo.prepSynths = jest.fn(() => {
            seenByPrepSynths.push(...mockActivity.turtles.turtleList);
        });
        logo._restoreConnections = jest.fn();
        logo.runFromBlock = jest.fn();
        logo.blockList = [{ name: "newnote", trash: false, connections: [null] }];

        logo.runLogoCommands(0, null);

        expect(mockActivity.turtles.addTurtle).toHaveBeenCalledTimes(1);
        expect(seenByPrepSynths).toContain(newTurtle);
    });

    describe("the Stop button is shown however a project is started", () => {
        // walterbender asked how #8494 was tested, given the many ways a run
        // can begin. These drive runLogoCommands the way each of those ways
        // does, and assert the activity callback that lights the Stop button
        // actually fires -- rather than calling onRunTurtle() directly, which
        // would prove only that the handler works when something calls it.
        const startWith = (startHere, blockList) => {
            logo._restoreConnections = jest.fn();
            logo.runFromBlock = jest.fn();
            logo.blockList = blockList;
            logo.runLogoCommands(startHere, null);
            return mockActivity.onRunTurtle;
        };

        test("clicking a single Start block", () => {
            // block.js -> logo.runLogoCommands(topBlock), the path a click takes.
            const onRun = startWith(0, [
                { name: "start", value: 0, trash: false, connections: [] }
            ]);
            expect(onRun).toHaveBeenCalled();
        });

        test("a project holding several Start blocks", () => {
            // The case in the screenshot: more than one stack, started together.
            const onRun = startWith(null, [
                { name: "start", value: 0, trash: false, connections: [] },
                { name: "start", value: 1, trash: false, connections: [] },
                { name: "start", value: 2, trash: false, connections: [] }
            ]);
            expect(onRun).toHaveBeenCalled();
        });

        test("the toolbar play button, with no block singled out", () => {
            // toolbar-controller.js -> runLogoCommands(null, env).
            const onRun = startWith(null, [
                { name: "start", value: 0, trash: false, connections: [] }
            ]);
            expect(onRun).toHaveBeenCalled();
        });

        test("an action stack rather than a Start block", () => {
            const onRun = startWith(0, [
                { name: "action", value: 0, trash: false, connections: [] }
            ]);
            expect(onRun).toHaveBeenCalled();
        });

        test("a project with no blocks at all", () => {
            const onRun = startWith(null, []);
            expect(onRun).toHaveBeenCalled();
        });
    });

    test("executes startHere path", () => {
        logo._restoreConnections = jest.fn();
        logo.runFromBlock = jest.fn();
        logo.blockList = [{ name: "start", value: 0, trash: false, connections: [] }, null];

        logo.runLogoCommands(0, { test: true });

        expect(logo._restoreConnections).toHaveBeenCalled();
        expect(mockActivity.saveLocally).toHaveBeenCalled();
        expect(logo.prepSynths).toHaveBeenCalled();
        expect(logo.initTurtle).toHaveBeenCalledWith("0");
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, { test: true });
        expect(mockActivity.refreshCanvas).toHaveBeenCalled();
    });

    test("an active instrument editor blocks Play, selected stacks and Step before side effects", () => {
        const { MultisampleEditor } = require("../widgets/multisample");
        mockActivity.multisampleEditor = Object.assign(Object.create(MultisampleEditor.prototype), {
            activity: mockActivity
        });
        logo.runFromBlock = jest.fn();
        logo.synth.releaseMultisamples = jest.fn();
        logo.runLogoCommands(null);
        logo.runLogoCommands(0);
        logo.step();
        expect(mockActivity.errorMsg).toHaveBeenCalledTimes(3);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            "Finish or cancel instrument editing first."
        );
        expect(mockActivity.saveLocally).not.toHaveBeenCalled();
        expect(logo.synth.releaseMultisamples).not.toHaveBeenCalled();
        expect(logo.runFromBlock).not.toHaveBeenCalled();
    });

    test("Stop in a startup action prevents clocks and dispatch from restarting", () => {
        logo.safePluginExecute = jest.fn(() => logo.doStopTurtles());
        logo.evalOnStartList = { first: "stop", second: "obsolete" };
        logo.runFromBlock = jest.fn();
        logo.blockList = [{ name: "start", value: 0, connections: [] }, null];
        logo.runLogoCommands(0);
        expect(logo.safePluginExecute).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).not.toHaveBeenCalled();
        expect(logo.stopTurtle).toBe(true);
    });

    test.each([null, 0])(
        "a delayed prior startup cannot dispatch while stack %s prepares",
        start => {
            const dispatches = [];
            jest.spyOn(logo._timerManager, "setGuardedTimeout").mockImplementation(fn => {
                dispatches.push(fn);
            });
            logo.runFromBlock = jest.fn();
            logo.blockList = [
                { name: "start", value: 0, connections: [] },
                { name: "status", connections: [] }
            ];
            mockActivity.blocks.stackList = [0, 1];
            logo.runLogoCommands();
            logo.runFromBlock.mockClear();
            logo.blockList.push({ name: "multisample", value: {}, trash: false });
            logo.synth.registerMultisample = jest.fn(() => "voice");
            logo.synth.loadSynth = jest.fn(() => new Promise(() => {}));
            logo.runLogoCommands(start);
            expect(logo.synth.loadSynth).toHaveBeenCalledWith(0, "voice");
            dispatches[0]();
            expect(logo.runFromBlock).not.toHaveBeenCalled();
        }
    );

    test("Stop prevents synchronous notation dispatch", () => {
        logo.runningLilypond = true;
        logo.stopTurtle = true;
        logo.runFromBlockNow = jest.fn();
        logo.runFromBlock(logo, 0, 0, 0, "stopped");
        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("Stop abandons silent export intent so ordinary retry prepares audio", () => {
        logo.runningLilypond = true;
        logo.runningAbc = true;
        logo.runningMxml = true;
        logo.runningMIDI = true;
        logo.collectingStats = true;
        logo.doStopTurtles();
        expect(logo._exportingNotation).toBe(false);
        expect(logo.collectingStats).toBe(false);
    });

    test.each(
        [false, true].flatMap(started =>
            ["runningLilypond", "runningAbc", "runningMxml", "runningMIDI", "collectingStats"].map(
                mode => [started, mode]
            )
        )
    )(
        "preserves incoming %s/%s intent while cancelling the previous audio run",
        (started, mode) => {
            logo._executionRequest = { owners: [{}], started };
            mockActivity.turtles.running = jest.fn(() => started);
            logo[mode] = true;
            if (mode === "collectingStats") logo.runningLilypond = true;
            logo.synth.registerMultisample = jest.fn();
            logo._restoreConnections = jest.fn();
            logo.blockList = [
                { name: "start", value: 0, connections: [] },
                { name: "multisample", value: {}, trash: false }
            ];
            logo.runFromBlock = jest.fn(() => {
                expect(logo._exportingNotation).toBe(true);
                expect(logo[mode]).toBe(true);
            });

            logo.runLogoCommands(0);

            expect(mockActivity.turtles.markAllAsStopped).toHaveBeenCalled();
            expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
            expect(logo.synth.registerMultisample).not.toHaveBeenCalled();
            expect(logo.synth.loadSynth).not.toHaveBeenCalled();
        }
    );

    test("a synchronous silent failure does not leave later starts running", async () => {
        logo.runningLilypond = true;
        mockActivity.turtles.markAllAsStopped.mockImplementation(() => {
            turtle0.running = false;
            turtle1.running = false;
        });
        logo.blockList = [
            { name: "start", value: 0, connections: [] },
            { name: "start", value: 1, connections: [] }
        ];
        mockActivity.blocks.stackList = [0, 1];
        logo.runFromBlock = jest.fn(() => logo.doStopTurtles());
        logo.runLogoCommands();
        await new Promise(resolve => setTimeout(resolve, 10));
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(turtle0.running).toBe(false);
        expect(turtle1.running).toBe(false);
    });

    test("a bare stack prepares for the fresh turtle when every previous turtle is trashed", async () => {
        turtle0.inTrash = true;
        turtle1.inTrash = true;
        const turtles = mockActivity.turtles;
        turtles.ithTurtle = jest.fn(i => turtles.turtleList[i]);
        turtles.getTurtle = turtles.ithTurtle;
        turtles.turtleCount = jest.fn(() => turtles.turtleList.filter(t => !t.inTrash).length);
        turtles.getTurtleCount = jest.fn(() => turtles.turtleList.length);
        turtles.addTurtle = jest.fn(() => turtles.turtleList.push(createMockTurtle()));
        logo.synth.registerMultisample = jest.fn(() => "voice");
        logo.synth.loadSynth = jest.fn(async () => ({}));
        logo.runFromBlock = jest.fn();
        logo.blockList = [
            { name: "settimbre", connections: [] },
            { name: "multisample", value: {}, trash: false }
        ];
        logo.runLogoCommands(0, "kept");
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(logo.synth.loadSynth).toHaveBeenCalledWith(2, "voice");
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 2, 0, 0, "kept");
    });

    test.each(["runningLilypond", "runningAbc", "runningMxml", "runningMIDI"])(
        "%s starts without registering or preparing saved audio",
        flag => {
            logo[flag] = true;
            logo.synth.registerMultisample = jest.fn(() => "voice");
            logo.synth.loadSynth = jest.fn(() => new Promise(() => {}));
            logo.runFromBlock = jest.fn();
            logo.blockList = [
                { name: "start", value: 0, connections: [] },
                { name: "multisample", value: {}, trash: false }
            ];
            logo.runLogoCommands(0, "silent");
            expect(logo.synth.registerMultisample).not.toHaveBeenCalled();
            expect(logo.synth.loadSynth).not.toHaveBeenCalled();
            expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, "silent");
        }
    );

    test("retains one Step during preparation until ordinary queues are populated", async () => {
        let ready;
        logo.synth.registerMultisample = jest.fn(() => "voice");
        logo.synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    ready = resolve;
                })
        );
        logo.blockList = [
            { name: "start", value: 0, connections: [] },
            { name: "multisample", value: {}, trash: false }
        ];
        mockActivity.blocks.stackList = [0];
        logo.turtleDelay = TURTLESTEP;
        logo.runFromBlockNow = jest.fn();
        logo.runLogoCommands(null, "initial");
        logo.step();
        logo.step();
        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
        ready();
        await new Promise(resolve => setTimeout(resolve, 10));
        expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, "0", 0, 0, "initial");
    });

    test.each(["ready", "stop", "failure"])(
        "WAV startup follows bank preparation: %s",
        async state => {
            let resolve, reject;
            logo.synth.registerMultisample = jest.fn(() => "bank");
            logo.synth.loadSynth = jest.fn(
                () =>
                    new Promise((yes, no) => {
                        resolve = yes;
                        reject = no;
                    })
            );
            logo.blockList = [
                { name: "start", value: 0, trash: false, connections: [] },
                { name: "multisample", value: {}, trash: false }
            ];
            logo.runFromBlock = jest.fn();
            const startRecording = jest.fn(() => true);
            logo.runLogoCommands(0, null, startRecording);
            expect(startRecording).not.toHaveBeenCalled();
            if (state === "stop") logo.doStopTurtles();
            if (state === "failure") reject(new Error("bad recording"));
            else resolve();
            await new Promise(done => setTimeout(done, 0));
            expect(startRecording).toHaveBeenCalledTimes(state === "ready" ? 1 : 0);
            expect(logo.runFromBlock).toHaveBeenCalledTimes(state === "ready" ? 1 : 0);
            if (state === "ready")
                expect(startRecording.mock.invocationCallOrder[0]).toBeLessThan(
                    logo.runFromBlock.mock.invocationCallOrder[0]
                );
        }
    );

    test.each(["trash", "replace"])(
        "a selected bare stack cannot resume after %s",
        async change => {
            const selected = { name: "forward", trash: false, connections: [] };
            logo.blockList = [selected, { name: "multisample", value: {}, trash: false }];
            logo.synth.registerMultisample = jest.fn(() => "bank");
            let finish;
            logo.synth.loadSynth = jest.fn(
                () =>
                    new Promise(resolve => {
                        finish = resolve;
                    })
            );
            logo.runFromBlock = jest.fn();
            logo.runLogoCommands(0);
            if (change === "trash") {
                logo.invalidateMultisampleRun(selected);
                selected.trash = true;
                expect(logo._executionRequest).toBeNull();
            } else {
                logo.blockList[0] = { ...selected };
            }
            finish();
            await new Promise(done => setTimeout(done, 0));
            expect(logo.runFromBlock).not.toHaveBeenCalled();
            expect(logo._executionRequest).toBeNull();
        }
    );

    test("limits concurrent preparations and never starts queued pairs after Stop", async () => {
        const pending = [];
        logo.synth.loadSynth = jest.fn(() => new Promise(resolve => pending.push(resolve)));
        const request = {
            participants: [{ index: 0 }, { index: 1 }],
            owners: ["a", "b", "c"].map(alias => ({ alias }))
        };
        logo._executionRequest = request;
        const done = logo._loadMultisamplePairs(request);
        expect(pending).toHaveLength(4);
        pending.shift()();
        await Promise.resolve();
        expect(logo.synth.loadSynth).toHaveBeenLastCalledWith(1, "b");
        logo.doStopTurtles();
        for (const resolve of pending) resolve();
        await done;
        expect(logo.synth.loadSynth).toHaveBeenCalledTimes(5);
    });

    test("prepares saved values before startup and resumes the original invocation once", async () => {
        let ready;
        logo.synth.registerMultisample = jest.fn(() => "prepared voice");
        logo.synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    ready = resolve;
                })
        );
        logo.runFromBlock = jest.fn();
        logo.safePluginExecute = jest.fn();
        logo.evalOnStartList = { first: "startup" };
        const instrument = { type: "multisample", version: 1 };
        logo.blockList = [
            { name: "start", value: 1, trash: false, connections: [] },
            { name: "multisample", value: instrument, trash: false }
        ];
        const env = { argument: "kept" };
        logo.runLogoCommands(0, env);
        expect(mockActivity.saveLocally).toHaveBeenCalledTimes(1);
        expect(logo.prepSynths).toHaveBeenCalled();
        expect(logo.safePluginExecute).not.toHaveBeenCalled();
        expect(logo.runFromBlock).not.toHaveBeenCalled();
        expect(logo.synth.loadSynth).toHaveBeenCalledWith(1, "prepared voice");
        ready();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(logo.safePluginExecute).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 1, 0, 0, env);
    });

    test.each(["resolve", "reject"])(
        "Stop and immediate retry ignore late decode %s",
        async outcome => {
            const held = [];
            logo.synth.registerMultisample = jest.fn(() => "voice");
            logo.synth.loadSynth = jest.fn(
                () => new Promise((resolve, reject) => held.push({ resolve, reject }))
            );
            logo.runFromBlock = jest.fn();
            logo.blockList = [
                { name: "start", value: 0, trash: false, connections: [] },
                { name: "multisample", value: {}, trash: false }
            ];
            logo.runLogoCommands(0, "old");
            logo.doStopTurtles();
            logo.runLogoCommands(0, "fresh");
            held[1].resolve();
            await new Promise(resolve => setTimeout(resolve, 0));
            held[0][outcome](new Error("old decoder"));
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(logo.runFromBlock).toHaveBeenCalledTimes(1);
            expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, "fresh");
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
            expect(logo.stopTurtle).toBe(false);
        }
    );

    test("owner invalidation stops preparation without implicitly restarting", async () => {
        let ready;
        logo.synth.registerMultisample = jest.fn(() => "voice");
        logo.synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    ready = resolve;
                })
        );
        logo.runFromBlock = jest.fn();
        const owner = { name: "multisample", value: {}, trash: false };
        logo.blockList = [{ name: "start", value: 0, connections: [] }, owner];
        logo.runLogoCommands(0);
        logo.invalidateMultisampleRun(owner);
        ready();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(logo.stopTurtle).toBe(true);
        expect(logo.runFromBlock).not.toHaveBeenCalled();
    });

    test("an audio epoch change before resume cannot dispatch a prepared run", async () => {
        let ready;
        logo.synth._instrumentEpoch = 0;
        logo.synth.registerMultisample = jest.fn(() => "voice");
        logo.synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    ready = resolve;
                })
        );
        logo.runFromBlock = jest.fn();
        logo.blockList = [
            { name: "start", value: 0, connections: [] },
            { name: "multisample", value: {}, trash: false }
        ];
        logo.runLogoCommands(0);
        ready();
        logo.synth._instrumentEpoch++;
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(logo.runFromBlock).not.toHaveBeenCalled();
        expect(logo.stopTurtle).toBe(true);
    });

    test.each(["success", "failure"])(
        "Stop prevents late startup module %s from restarting",
        outcome => {
            const previous = global.requirejs;
            const debug = window.DEBUG_PERFORMANCE;
            let callbacks;
            global.requirejs = jest.fn((modules, success, failure) => {
                callbacks = { success, failure };
            });
            window.DEBUG_PERFORMANCE = true;
            logo.runFromBlock = jest.fn();
            try {
                logo.runLogoCommands(0, "obsolete");
                logo.doStopTurtles();
                callbacks[outcome]();
                expect(logo.runFromBlock).not.toHaveBeenCalled();
                expect(mockActivity.saveLocally).not.toHaveBeenCalled();
                expect(logo.stopTurtle).toBe(true);
            } finally {
                global.requirejs = previous;
                window.DEBUG_PERFORMANCE = debug;
            }
        }
    );

    test("executes startBlocks branch including delayed non-status stacks", () => {
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
            fn();
            return 1;
        });
        logo.runFromBlock = jest.fn();
        mockActivity.blocks.stackList = [0, 1];
        logo.blockList = [
            { name: "status", value: 0, trash: false, connections: [] },
            { name: "start", value: 1, trash: false, connections: [] }
        ];

        logo.runLogoCommands(null, null);

        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, null);
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 1, 1, 0, null);
    });

    test("marks the start blocks as pending until the status block's delay ends", () => {
        let delayed;
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
            delayed = fn;
            return 1;
        });
        const pendingWhenRun = [];
        logo.runFromBlock = jest.fn((l, turtle) =>
            pendingWhenRun.push([turtle, logo._startBlocksPending])
        );
        mockActivity.blocks.stackList = [0, 1];
        logo.blockList = [
            { name: "status", value: 0, trash: false, connections: [] },
            { name: "start", value: 1, trash: false, connections: [] }
        ];

        logo.runLogoCommands(null, null);

        expect(logo._startBlocksPending).toBe(true);

        delayed();

        expect(logo._startBlocksPending).toBe(false);
        expect(pendingWhenRun).toEqual([
            [0, true],
            [1, false]
        ]);
    });

    test("leaves no start blocks pending when there is no status block", () => {
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(() => 1);
        logo.runFromBlock = jest.fn();
        mockActivity.blocks.stackList = [0];
        logo.blockList = [{ name: "start", value: 0, trash: false, connections: [] }];

        logo.runLogoCommands(null, null);

        expect(logo._startBlocksPending).toBe(false);
    });

    test("leaves no start blocks pending when a status block is the only stack", () => {
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(() => 1);
        logo.runFromBlock = jest.fn();
        mockActivity.blocks.stackList = [0];
        logo.blockList = [{ name: "status", value: 0, trash: false, connections: [] }];

        logo.runLogoCommands(null, null);

        // Nothing is launched after the delay, so the status stack's own
        // completion check has to be able to finish the run.
        expect(logo.runFromBlock).toHaveBeenCalledWith(logo, 0, 0, 0, null);
        expect(logo._startBlocksPending).toBe(false);
    });

    test("stops recording BPM blocks for the Tempo widget left from the last run", () => {
        // A run stopped inside a Tempo block never reaches the block's listener.
        logo.inTempo = true;
        mockActivity.blocks.stackList = [];
        logo.blockList = [];

        logo.runLogoCommands(null, null);

        expect(logo.inTempo).toBe(false);
    });

    test("starts a new run generation", () => {
        mockActivity.blocks.stackList = [];
        logo.blockList = [];
        const run = logo.runGeneration;

        logo.runLogoCommands(null, null);

        expect(logo.runGeneration).not.toBe(run);
    });

    test("falls back to default cursor when no start stacks", () => {
        mockActivity.blocks.stackList = [];
        logo.blockList = [];

        logo.runLogoCommands(null, null);

        expect(document.body.style.cursor).toBe("default");
    });

    test("widget capture modes left on by an earlier run are cleared", () => {
        // A run stopped inside a widget clamp never reaches the listener that
        // turns its mode off, so the next run must not inherit it.
        mockActivity.blocks.stackList = [];
        logo.blockList = [];
        const modes = [
            "inSample",
            "inTempo",
            "inPitchSlider",
            "inPitchStaircase",
            "inReflectionMatrix",
            "inOscilloscope"
        ];
        for (const mode of modes) logo[mode] = true;

        logo.runLogoCommands(null, null);

        for (const mode of modes) expect(logo[mode]).toBe(false);
    });

    describe("temperament carried over from an earlier run", () => {
        beforeEach(() => {
            mockActivity.blocks.stackList = [];
            logo._userTemperament = "just intonation";
            logo.temperamentSelected = ["just intonation"];
            logo.synth.startingPitch = "D4";
        });

        test("is dropped even while the project still has a set temperament block", () => {
            logo.blockList = [{ name: "settemperament", trash: false, connections: [] }];

            logo.runLogoCommands(null, null);

            expect(logo.synth.inTemperament).toBe("equal");
            expect(logo.synth.startingPitch).toBe("C4");
        });

        test("is dropped once no set temperament block is left", () => {
            logo.blockList = [
                { name: "start", value: 0, trash: false, connections: [] },
                { name: "settemperament", trash: true, connections: [] }
            ];

            logo.runLogoCommands(null, null);

            expect(logo.synth.inTemperament).toBe("equal");
            expect(logo.synth.startingPitch).toBe("C4");
            expect(logo._userTemperament).toBeNull();
            expect(logo.temperamentSelected).toEqual([]);
        });
    });

    test("executes each evalOnStartList plugin at run startup", () => {
        const effects = [];
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        logo.evalOnStartList = {
            hook1: () => effects.push("hook1"),
            hook2: () => effects.push("hook2")
        };

        logo.runLogoCommands(null, null);

        expect(effects).toContain("hook1");
        expect(effects).toContain("hook2");
    });

    test("removes existing turtle listeners from stage before running", () => {
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        const oldListener = jest.fn();
        turtle0.listeners = { noteEvent: oldListener };

        logo.runLogoCommands(null, null);

        expect(mockActivity.stage.removeEventListener).toHaveBeenCalledWith(
            "noteEvent",
            oldListener,
            false
        );
    });

    test("resets the master volume on every run", () => {
        logo.blockList = [];
        mockActivity.blocks.stackList = [];

        logo.runLogoCommands(null, null);

        expect(Singer.resetMasterVolume).toHaveBeenCalledWith(logo);
    });

    test("clears all notation export flags and restores default cursor when there are no start blocks", () => {
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        logo.runningMIDI = true;
        logo.runningLilypond = true;
        logo.runningAbc = true;
        logo.runningMxml = true;
        logo.collectingStats = true;
        document.body.style.cursor = "wait";

        logo.runLogoCommands(null, null);

        expect(logo.runningMIDI).toBe(false);
        expect(logo.runningLilypond).toBe(false);
        expect(logo.runningAbc).toBe(false);
        expect(logo.runningMxml).toBe(false);
        expect(logo.collectingStats).toBe(false);
        expect(logo._exportingNotation).toBe(false);
        expect(document.body.style.cursor).toBe("default");
    });

    test("says there is nothing to run and resets the Stop button without a Start block", () => {
        jest.useFakeTimers();
        logo.blockList = [];
        mockActivity.blocks.stackList = [];

        const prepSynths = jest.spyOn(logo, "prepSynths");

        logo.runLogoCommands(null, null);
        jest.runOnlyPendingTimers();

        expect(mockActivity.textMsg).toHaveBeenCalledWith(
            "There is nothing to run. Add a Start block."
        );
        expect(prepSynths).not.toHaveBeenCalled();
        expect(mockActivity.blocks.findStacks).toHaveBeenCalledTimes(1);
        expect(mockActivity.onStopTurtle).toHaveBeenCalled();
        jest.useRealTimers();
    });

    test.each([
        ["sets up audio for a Start block", false, 1],
        ["skips audio setup when the only Start block is in the trash", true, 0]
    ])("%s", (_name, trash, calls) => {
        jest.useFakeTimers();
        logo.blockList = [{ name: "start", trash, value: 0, connections: [null, null, null] }];
        mockActivity.blocks.stackList = [0];
        const prepSynths = jest.spyOn(logo, "prepSynths").mockImplementation(() => {});
        const runFromBlock = jest.spyOn(logo, "runFromBlock").mockImplementation(() => {});

        logo.runLogoCommands(null, null);
        jest.runOnlyPendingTimers();

        expect(prepSynths).toHaveBeenCalledTimes(calls);
        expect(runFromBlock).toHaveBeenCalledTimes(calls);
        expect(mockActivity.blocks.findStacks).toHaveBeenCalledTimes(1);
        jest.useRealTimers();
    });

    test("clears all notation export flags and restores default cursor when there are no turtles", () => {
        mockActivity.turtles.turtleCount.mockReturnValue(0);
        logo.runningMIDI = true;
        logo.runningLilypond = true;
        logo.runningAbc = true;
        logo.runningMxml = true;
        logo.collectingStats = true;
        document.body.style.cursor = "wait";

        logo.runLogoCommands(null, null);

        expect(logo.runningMIDI).toBe(false);
        expect(logo.runningLilypond).toBe(false);
        expect(logo.runningAbc).toBe(false);
        expect(logo.runningMxml).toBe(false);
        expect(logo.collectingStats).toBe(false);
        expect(logo._exportingNotation).toBe(false);
        expect(document.body.style.cursor).toBe("default");
    });

    test("resets the master volume on a restart with no stop in between", () => {
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        // prepSynths() bails out early in this state, so the reset cannot live in there.
        logo._synthsInitialized = true;

        logo.runLogoCommands(null, null);

        expect(Singer.resetMasterVolume).toHaveBeenCalledWith(logo);
    });

    test("aborts recorder, resets recording flag, and dispatches errorHandler when startBlocks is empty and recording is active", () => {
        const abortRecorder = jest.fn();
        logo.synth.abortRecorder = abortRecorder;
        logo.synth.recorder = { state: "recording" };
        logo.recording = true;
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        logo.deps.errorHandler = jest.fn();

        logo.runLogoCommands(null, null);

        expect(abortRecorder).toHaveBeenCalled();
        expect(logo.recording).toBe(false);
        expect(logo.deps.errorHandler).toHaveBeenCalledWith("Cannot find action.", null, "start");
    });

    test("does not dispatch errorHandler when startBlocks is empty and recording is false", () => {
        const abortRecorder = jest.fn();
        logo.synth.abortRecorder = abortRecorder;
        logo.synth.recorder = { state: "recording" };
        logo.recording = false;
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        logo.deps.errorHandler = jest.fn();

        logo.runLogoCommands(null, null);

        expect(abortRecorder).toHaveBeenCalled();
        expect(logo.recording).toBe(false);
        expect(logo.deps.errorHandler).not.toHaveBeenCalled();
    });

    test("drum block is included in startBlocks", () => {
        logo.runFromBlock = jest.fn();
        mockActivity.blocks.stackList = [0];
        logo.blockList = [{ name: "drum", value: 0, trash: false, connections: [] }];

        logo.runLogoCommands(null, null);

        expect(logo.prepSynths).toHaveBeenCalled();
    });

    test("handles already-running state and status widget initialization", () => {
        const clearManagedTimerSpy = jest
            .spyOn(logo._timerManager, "clearTimeout")
            .mockReturnValue(true);
        logo._alreadyRunning = true;
        logo._runningBlock = 7;
        logo._lastNoteTimeout = 99;
        logo.statusFields = [[2, "currentpitch"]];
        logo.blockList = [];
        mockActivity.blocks.stackList = [];
        window.widgetWindows.isOpen.mockReturnValue(true);
        const statusInit = jest.fn();
        global.StatusMatrix.mockImplementation(() => ({ init: statusInit }));

        logo.runLogoCommands(null, null);

        expect(clearManagedTimerSpy).toHaveBeenCalledWith(99);
        expect(statusInit).toHaveBeenCalledWith(mockActivity);
        expect(logo.statusFields).toEqual([[2, "currentpitch"]]);
        clearManagedTimerSpy.mockRestore();
    });

    test("builds actions dictionary from action stack", () => {
        mockActivity.blocks.stackList = [0];
        logo.blockList = [
            { name: "action", connections: [null, 1, 2], trash: false },
            {
                name: "number",
                value: "my-action",
                protoblock: { parameter: false },
                isValueBlock: () => true
            },
            { name: "print", connections: [null] }
        ];

        logo.runLogoCommands(null, null);

        expect(logo.actions["my-action"]).toBe(2);
    });

    test("ends the run when an action name stops it", () => {
        mockActivity.blocks.stackList = [0, 3];
        logo.blockList = [
            { name: "action", connections: [null, 1, 2], trash: false },
            { name: "divide" },
            { name: "print", connections: [null] },
            { name: "start", value: 0, trash: false, connections: [] }
        ];
        logo.parseArg = jest.fn(() => {
            logo.stopTurtle = true;
        });
        logo.runFromBlock = jest.fn();
        const stop = jest.spyOn(logo, "doStopTurtles");
        jest.useFakeTimers();

        logo.runLogoCommands(null, null);
        jest.runOnlyPendingTimers();
        jest.useRealTimers();

        expect(stop).toHaveBeenCalledTimes(1);
        expect(mockActivity.onStopTurtle).toHaveBeenCalled();
        expect(mockActivity.onRunTurtle).not.toHaveBeenCalled();
        expect(logo.runFromBlock).not.toHaveBeenCalled();
    });

    test("does not stop again when Stop ends the run first", () => {
        mockActivity.blocks.stackList = [0];
        logo.blockList = [
            { name: "action", connections: [null, 1, 2], trash: false },
            { name: "divide" },
            { name: "print", connections: [null] }
        ];
        logo.parseArg = jest.fn(() => {
            logo.stopTurtle = true;
        });
        const stop = jest.spyOn(logo, "doStopTurtles");
        jest.useFakeTimers();

        logo.runLogoCommands(null, null);
        logo.doStopTurtles();
        jest.runOnlyPendingTimers();
        jest.useRealTimers();

        expect(stop).toHaveBeenCalledTimes(1);
    });

    test("fires _cleanupAfterCompletion when _lastNoteTimeout is cancelled on re-run", () => {
        logo._lastNoteTimeout = 42;
        logo._cleanupAfterCompletion = jest.fn();
        logo._synthsInitialized = true;

        logo.runLogoCommands(null, null);

        expect(logo._cleanupAfterCompletion).toHaveBeenCalled();
        expect(logo._lastNoteTimeout).toBeNull();
    });

    test("pending _lastNoteTimeout triggers full synth teardown on re-run", () => {
        const savedTone = global.Tone;
        global.Tone = {
            Transport: { cancel: jest.fn(), seconds: 0, start: jest.fn(), stop: jest.fn() },
            UserMedia: savedTone.UserMedia
        };

        const stopSpy = jest.spyOn(logo.synth, "stop");
        const disposeSpy = jest.spyOn(logo.synth, "disposeAllInstruments");
        const cancelSpy = jest.spyOn(logo.synth.transport, "cancel");

        logo._lastNoteTimeout = 77;
        logo._synthsInitialized = true;

        logo.runLogoCommands(null, null);

        expect(stopSpy).toHaveBeenCalled();
        expect(disposeSpy).toHaveBeenCalled();
        expect(cancelSpy).toHaveBeenCalled();
        expect(logo._synthsInitialized).toBe(false);

        global.Tone = savedTone;
    });

    test("second _cleanupAfterCompletion call is a no-op when synths already disposed", () => {
        const savedTone = global.Tone;
        global.Tone = {
            Transport: { cancel: jest.fn(), seconds: 0, start: jest.fn(), stop: jest.fn() },
            UserMedia: savedTone.UserMedia
        };

        const stopSpy = jest.spyOn(logo.synth, "stop");
        const disposeSpy = jest.spyOn(logo.synth, "disposeAllInstruments");

        logo._synthsInitialized = true;

        logo._cleanupAfterCompletion();
        expect(stopSpy).toHaveBeenCalledTimes(1);
        expect(disposeSpy).toHaveBeenCalledTimes(1);
        expect(logo._synthsInitialized).toBe(false);

        logo._cleanupAfterCompletion();
        expect(stopSpy).toHaveBeenCalledTimes(1);
        expect(disposeSpy).toHaveBeenCalledTimes(1);

        global.Tone = savedTone;
    });

    test("two turtles finishing far apart do not double-dispose instruments", () => {
        const savedTone = global.Tone;
        global.Tone = {
            Transport: { cancel: jest.fn(), seconds: 0, start: jest.fn(), stop: jest.fn() },
            UserMedia: savedTone.UserMedia
        };

        const disposeSpy = jest.spyOn(logo.synth, "disposeAllInstruments");

        logo._synthsInitialized = true;
        logo._cleanupAfterCompletion();
        expect(disposeSpy).toHaveBeenCalledTimes(1);
        expect(logo._synthsInitialized).toBe(false);

        logo._synthsInitialized = false;
        logo._cleanupAfterCompletion();
        expect(disposeSpy).toHaveBeenCalledTimes(1);

        global.Tone = savedTone;
    });

    test("keeps a persistent listener attached after natural playback completion (#8367)", () => {
        // Before #8244, a Listen block's click listener stayed on the stage once
        // a project finished playing on its own. _cleanupAfterCompletion() now
        // runs clearTurtleListeners() automatically, so listeners marked
        // persistent must survive this path too, not just an explicit Stop.
        const persistentListener = jest.fn();
        persistentListener.persistent = true;
        turtle0.listeners = { clickListener: persistentListener };

        logo._cleanupAfterCompletion();

        expect(mockActivity.stage.removeEventListener).not.toHaveBeenCalledWith(
            "clickListener",
            persistentListener,
            false
        );
        expect(turtle0.listeners).toEqual({ clickListener: persistentListener });
    });

    describe("performance instrumentation", () => {
        let savedTracker;
        let savedDebugFlag;

        beforeEach(() => {
            savedTracker = global.performanceTracker;
            savedDebugFlag = window.DEBUG_PERFORMANCE;
            global.performanceTracker = {
                enable: jest.fn(),
                disable: jest.fn(),
                startRun: jest.fn()
            };
            mockActivity.blocks.stackList = [];
            logo.blockList = [];
        });

        afterEach(() => {
            global.performanceTracker = savedTracker;
            window.DEBUG_PERFORMANCE = savedDebugFlag;
        });

        test("disables the tracker when performance mode is off", () => {
            logo.runLogoCommands(null, null);

            expect(global.performanceTracker.disable).toHaveBeenCalled();
            expect(global.performanceTracker.enable).not.toHaveBeenCalled();
            expect(global.performanceTracker.startRun).toHaveBeenCalled();
        });

        test("enables the tracker when performance mode is on", () => {
            window.DEBUG_PERFORMANCE = true;

            logo.runLogoCommands(null, null);

            expect(global.performanceTracker.enable).toHaveBeenCalled();
            expect(global.performanceTracker.disable).not.toHaveBeenCalled();
            expect(global.performanceTracker.startRun).toHaveBeenCalled();
        });
    });
});

// ─── Logo runFromBlock ────────────────────────────────────────────────────────

describe("Logo runFromBlock", () => {
    let logo;
    let mockActivity;
    let turtle0;
    let timeoutSpy;
    let savedTone;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        savedTone = global.Tone;
        turtle0 = createMockTurtle();
        mockActivity = createMockActivity(turtle0);
        logo = new Logo(mockActivity);
    });

    afterEach(() => {
        global.Tone = savedTone;
        if (timeoutSpy) {
            timeoutSpy.mockRestore();
            timeoutSpy = null;
        }
        jest.restoreAllMocks();
    });

    describe("step-mode scheduling", () => {
        test("queues step mode when turtle delay is TURTLESTEP", () => {
            turtle0.waitTime = 30;
            logo.turtleDelay = TURTLESTEP;
            logo.stopTurtle = false;

            logo.runFromBlock(logo, 0, 9, 0, ["arg"]);

            expect(turtle0.doWait).toHaveBeenCalledWith(0);
        });
    });

    describe("timeout scheduling", () => {
        test("schedules runFromBlockNow through mocked setTimeout", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 5;
            });
            logo.runFromBlockNow = jest.fn();
            logo.turtleDelay = 25;
            logo.stopTurtle = false;
            turtle0.waitTime = 10;

            logo.runFromBlock(logo, 0, 3, 1, "x");

            expect(timeoutSpy).toHaveBeenCalled();
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 3, 1, "x");
        });
    });

    describe("Transport scheduling", () => {
        test("uses Transport.schedule when available and clock is running", () => {
            const getSecondsAtTimeMock = jest.fn(t => t + 1);
            let scheduledCallback = null;
            const scheduleSpy = jest.fn((fn, time) => {
                scheduledCallback = fn;
                return "evt-1";
            });
            global.Tone = {
                ...savedTone,
                context: { state: "running" },
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    schedule: scheduleSpy,
                    cancel: jest.fn(),
                    getSecondsAtTime: getSecondsAtTimeMock,
                    get seconds() {
                        return 0;
                    },
                    set seconds(v) {},
                    get state() {
                        return "started";
                    }
                }
            };

            logo.runFromBlockNow = jest.fn();
            logo.turtleDelay = 0;
            logo.stopTurtle = false;
            turtle0.waitTime = 200;
            turtle0._transportTime = 10;

            logo.runFromBlock(logo, 0, 3, 1, "x");

            expect(scheduleSpy).toHaveBeenCalledWith(expect.any(Function), 10 + 200 / 1000);
            expect(logo.runFromBlockNow).not.toHaveBeenCalled();

            scheduledCallback(5.5);
            expect(getSecondsAtTimeMock).toHaveBeenCalledWith(5.5);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 3, 1, "x");
        });

        test("falls back to setTimeout when Transport is unavailable", () => {
            global.Tone = { ...savedTone, Transport: undefined };
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 5;
            });

            logo.runFromBlockNow = jest.fn();
            logo.turtleDelay = 0;
            logo.stopTurtle = false;
            turtle0.waitTime = 200;

            logo.runFromBlock(logo, 0, 3, 1, "x");

            expect(timeoutSpy).toHaveBeenCalled();
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 3, 1, "x");
        });

        test("falls back to setTimeout when AudioContext is suspended", () => {
            global.Tone = {
                ...savedTone,
                context: { state: "suspended" },
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    schedule: jest.fn(),
                    cancel: jest.fn(),
                    getSecondsAtTime: jest.fn(() => 0),
                    get seconds() {
                        return 5;
                    },
                    set seconds(v) {},
                    get state() {
                        return "started";
                    }
                }
            };
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 5;
            });

            logo.runFromBlockNow = jest.fn();
            logo.turtleDelay = 0;
            logo.stopTurtle = false;
            turtle0.waitTime = 200;
            turtle0._transportTime = 10;

            logo.runFromBlock(logo, 0, 3, 1, "x");

            expect(global.Tone.Transport.schedule).not.toHaveBeenCalled();
            expect(timeoutSpy).toHaveBeenCalled();
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 3, 1, "x");
        });

        test("falls back to setTimeout when Transport clock is stopped", () => {
            global.Tone = {
                ...savedTone,
                context: { state: "running" },
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    schedule: jest.fn(),
                    cancel: jest.fn(),
                    getSecondsAtTime: jest.fn(() => 0),
                    get seconds() {
                        return 3;
                    },
                    set seconds(v) {},
                    get state() {
                        return "stopped";
                    }
                }
            };
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 5;
            });

            logo.runFromBlockNow = jest.fn();
            logo.turtleDelay = 0;
            logo.stopTurtle = false;
            turtle0.waitTime = 200;
            turtle0._transportTime = 10;

            logo.runFromBlock(logo, 0, 3, 1, "x");

            expect(global.Tone.Transport.schedule).not.toHaveBeenCalled();
            expect(timeoutSpy).toHaveBeenCalled();
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 3, 1, "x");
        });

        test("clamps transportTime to prevent scheduling in the past", () => {
            const scheduleSpy = jest.fn((fn, time) => "evt-clamp");
            global.Tone = {
                ...savedTone,
                context: { state: "running" },
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    schedule: scheduleSpy,
                    cancel: jest.fn(),
                    getSecondsAtTime: jest.fn(t => t),
                    get seconds() {
                        return 20;
                    },
                    set seconds(v) {},
                    get state() {
                        return "started";
                    }
                }
            };

            logo.runFromBlockNow = jest.fn();
            logo.turtleDelay = 0;
            logo.stopTurtle = false;
            turtle0.waitTime = 100;
            turtle0._transportTime = 10;

            logo.runFromBlock(logo, 0, 3, 1, "x");

            const computedTime = 10 + 100 / 1000;
            expect(computedTime).toBeLessThan(20);
            expect(scheduleSpy).toHaveBeenCalledWith(expect.any(Function), 20);
        });
    });

    describe("notation export scheduling", () => {
        let turtle1;
        let ran;

        beforeEach(() => {
            jest.useFakeTimers();
            turtle1 = createMockTurtle();
            for (const tur of [turtle0, turtle1]) {
                tur.singer.turtleTime = 0;
                tur.runGeneration = 0;
            }
            mockActivity.turtles.turtleList = [turtle0, turtle1];
            mockActivity.turtles.ithTurtle = jest.fn(i => (String(i) === "1" ? turtle1 : turtle0));
            ran = [];
            logo.runFromBlockNow = jest.fn((l, turtle, blk) => ran.push([turtle, blk]));
            logo.turtleDelay = 25;
            logo.stopTurtle = false;
            logo.runningAbc = true;
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test("queues the block and runs it on the next tick, without the turtle delay", () => {
            turtle0.waitTime = 10;

            logo.runFromBlock(logo, 0, 3, 1, "x");
            expect(logo.runFromBlockNow).not.toHaveBeenCalled();

            jest.advanceTimersByTime(0);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 3, 1, "x");
        });

        test("runs the turtle that is earliest in the music first", () => {
            turtle0.singer.turtleTime = 2;
            turtle1.singer.turtleTime = 1;

            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runFromBlock(logo, 1, 7, 0, null);
            jest.runAllTimers();

            expect(ran).toEqual([
                [1, 7],
                [0, 3]
            ]);
        });

        test("takes turns between turtles at the same time, in queue order", () => {
            turtle0.singer.turtleTime = 1;
            turtle1.singer.turtleTime = 1;
            logo.runFromBlockNow = jest.fn((l, turtle, blk) => {
                ran.push([turtle, blk]);
                if (blk < 3) logo.runFromBlock(logo, turtle, blk + 1, 0, null);
            });

            logo.runFromBlock(logo, 0, 1, 0, null);
            logo.runFromBlock(logo, 1, 1, 0, null);
            jest.runAllTimers();

            expect(ran).toEqual([
                [0, 1],
                [1, 1],
                [0, 2],
                [1, 2],
                [0, 3],
                [1, 3]
            ]);
        });

        test("moves a turtle on by a wait its notes do not cover", () => {
            turtle1.singer.turtleTime = 0.25;
            turtle0.waitTime = 500;

            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runFromBlock(logo, 1, 7, 0, null);
            jest.runAllTimers();

            expect(turtle0.doWait).toHaveBeenCalledWith(0);
            expect(ran).toEqual([
                [1, 7],
                [0, 3]
            ]);
        });

        test("counts a wait once when it also moves the turtle time", () => {
            turtle0.singer.turtleTime = 1;
            turtle1.singer.turtleTime = 1.5;
            turtle0.waitTime = 1000;

            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runFromBlock(logo, 1, 7, 0, null);
            jest.runAllTimers();

            expect(ran).toEqual([
                [0, 3],
                [1, 7]
            ]);
        });

        test("yields every _EXPORT_YIELD_AFTER_SYNC_RUNS steps", () => {
            const steps = logo._EXPORT_YIELD_AFTER_SYNC_RUNS + 5;
            for (let i = 0; i < steps; i++) {
                logo.runFromBlock(logo, 0, i, 0, null);
            }

            jest.advanceTimersByTime(0);
            expect(ran).toHaveLength(logo._EXPORT_YIELD_AFTER_SYNC_RUNS);

            jest.runAllTimers();
            expect(ran).toHaveLength(steps);
        });

        test("skips queued export steps when the play request has changed", () => {
            logo.runFromBlock(logo, 0, 3, 0, null);
            logo._executionRequest = { owners: [] };

            jest.runAllTimers();

            expect(ran).toEqual([]);
        });

        test("stops draining export steps when a block replaces the play request", () => {
            logo.runFromBlockNow.mockImplementationOnce(() => {
                ran.push([0, 3]);
                logo._executionRequest = { owners: [] };
            });

            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runFromBlock(logo, 1, 7, 0, null);
            jest.runAllTimers();

            expect(ran).toEqual([[0, 3]]);
        });

        test("keeps running the other turtles when a block throws", () => {
            logo.runFromBlockNow = jest.fn((l, turtle, blk) => {
                ran.push([turtle, blk]);
                if (turtle === 0) throw new Error("bad block");
            });

            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runFromBlock(logo, 1, 7, 0, null);
            expect(() => jest.advanceTimersByTime(0)).toThrow("bad block");
            jest.runAllTimers();

            expect(ran).toEqual([
                [0, 3],
                [1, 7]
            ]);
        });

        test("drops the steps of a mouse that was stopped", () => {
            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runFromBlock(logo, 1, 7, 0, null);
            turtle1.runGeneration += 1;
            jest.runAllTimers();

            expect(ran).toEqual([[0, 3]]);
        });

        test("drops the queued steps when the run is reset", () => {
            logo.runFromBlock(logo, 0, 3, 0, null);
            logo._resetExportSteps();
            jest.runAllTimers();

            expect(ran).toEqual([]);
        });

        test("leaves the steps of a new run to its own timer", () => {
            logo.runFromBlock(logo, 0, 3, 0, null);
            logo.runGeneration += 1;
            logo._resetExportSteps();
            for (let i = 0; i < logo._EXPORT_YIELD_AFTER_SYNC_RUNS + 5; i++) {
                logo.runFromBlock(logo, 1, i, 0, null);
            }

            jest.advanceTimersByTime(0);
            expect(ran).toHaveLength(logo._EXPORT_YIELD_AFTER_SYNC_RUNS);
        });

        test("_exportingNotation is false outside exports", () => {
            logo.runningLilypond = false;
            logo.runningAbc = false;
            logo.runningMxml = false;
            logo.runningMIDI = false;
            expect(logo._exportingNotation).toBe(false);
        });
    });
});

// ─── Logo runFromBlockNow ─────────────────────────────────────────────────────

describe("Logo runFromBlockNow", () => {
    let logo;
    let mockActivity;
    let turtle0;
    let timeoutSpy;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        turtle0 = createMockTurtle();
        mockActivity = createMockActivity(turtle0);
        logo = new Logo(mockActivity);
        mockActivity.logo = logo;
    });

    afterEach(() => {
        if (timeoutSpy) {
            timeoutSpy.mockRestore();
            timeoutSpy = null;
        }
        jest.restoreAllMocks();
    });

    describe("flow block execution", () => {
        test("highlights block when executing a flow block", () => {
            logo.blockList = [makeFlowBlock()];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.blocks.highlight).toHaveBeenCalledWith(0, false);
        });

        test("arg block with null value stops without error message", () => {
            logo.blockList = [
                {
                    name: "myargblock",
                    value: null,
                    protoblock: { args: 0, dockTypes: ["numberout"] },
                    connections: [null],
                    isValueBlock: () => true,
                    isArgBlock: () => true
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
            expect(logo.stopTurtle).toBe(true);
        });

        test("arg-block path prints and stops turtle", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 6;
            });
            logo.parseArg = jest.fn(() => 77);
            logo.blockList = [
                {
                    name: "width",
                    value: 77,
                    protoblock: { args: 0, dockTypes: ["numberout"] },
                    connections: [],
                    isValueBlock: () => false,
                    isArgBlock: () => true
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.textMsg).toHaveBeenCalledWith("width: 77");
            expect(logo.stopTurtle).toBe(true);
        });

        test("a value clamp block with no flow() shows its value instead of throwing", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 6;
            });
            logo.parseArg = jest.fn(() => 3);
            logo.blockList = [
                {
                    name: "notecounter",
                    value: 3,
                    protoblock: { args: 1, dockTypes: ["anyout", "in"], arg: jest.fn() },
                    connections: [null, null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                }
            ];

            expect(() => logo.runFromBlockNow(logo, 0, 0, 0, null)).not.toThrow();
            expect(mockActivity.textMsg).toHaveBeenCalledWith("3");
        });

        test("a graphics block in a Note keeps the value of a box but not of the mouse", () => {
            const value = (name, arg) => ({
                name,
                protoblock: { args: 0, dockTypes: ["anyout"], arg },
                connections: [1],
                isValueBlock: () => true
            });
            let box = 10;
            let x = 1;
            const graphics = [];
            turtle0.singer.inNoteBlock = [9];
            turtle0.singer.embeddedGraphics = { 9: graphics };
            logo.blockList = [
                {
                    name: "forward",
                    protoblock: {
                        args: 1,
                        dockTypes: ["out", "numberin", "in"],
                        flow: () => void graphics.push(0)
                    },
                    connections: [null, 1, null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                },
                {
                    name: "plus",
                    protoblock: {
                        args: 2,
                        dockTypes: ["anyout", "anyin", "anyin"],
                        arg: () => logo.parseArg(logo, 0, 2, 1) + logo.parseArg(logo, 0, 3, 1)
                    },
                    connections: [0, 2, 3],
                    isValueBlock: () => false
                },
                value("namedbox", () => box),
                value("x", () => x)
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            box = 40;
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            box = 70;
            x = 2;

            expect(graphics.map(entry => entry.blk)).toEqual([0, 0]);
            const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
            const scheduler = new EmbeddedGraphicsScheduler(logo);
            // The box as it was, x as it is when the note plays.
            expect(graphics.map(entry => scheduler._parseArg(0, entry, 1))).toEqual([12, 42]);
            // Outside the scheduler the box reads as usual.
            expect(logo.parseArg(logo, 0, 1, 0)).toBe(72);
        });

        test("a graphics block in a Note keeps action arguments, heap entries and Calculate's arguments", () => {
            const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
            const scheduler = new EmbeddedGraphicsScheduler(logo);
            const value = (name, arg) => ({
                name,
                protoblock: { args: 0, dockTypes: ["anyout"], arg },
                connections: [0],
                isValueBlock: () => true
            });
            const heap = [30, 20, 10];
            const graphics = [];
            const forward = child => {
                logo.blockList = [
                    {
                        name: "forward",
                        protoblock: {
                            args: 1,
                            dockTypes: ["out", "numberin", "in"],
                            flow: () => void graphics.push(0)
                        },
                        connections: [null, 1, null],
                        isValueBlock: () => false,
                        isArgBlock: () => false
                    },
                    ...child
                ];
                graphics.length = 0;
                logo.runFromBlockNow(logo, 0, 0, 0, [1]);
                logo.runFromBlockNow(logo, 0, 0, 0, [2]);
                logo.receivedArg = null;
                return graphics.map(entry => scheduler._parseArg(0, entry, 1));
            };
            turtle0.singer.inNoteBlock = [9];
            turtle0.singer.embeddedGraphics = { 9: graphics };
            const namedarg = value("namedarg", (l, turtle, blk, received) => received?.[0]);

            expect(forward([namedarg])).toEqual([1, 2]);

            // Playing the note does not take more from the heap.
            expect(forward([value("pop", () => heap.pop())])).toEqual([10, 20]);
            expect(heap).toEqual([30]);

            // The heap and its empty check are the ones the block saw.
            const later = [[1], [1, 2], [1, 2, 3]];
            expect(forward([value("heap", () => JSON.stringify(later.shift()))])).toEqual([
                "[1]",
                "[1,2]"
            ]);
            const empty = [true, false, true];
            expect(forward([value("heapEmpty", () => empty.shift())])).toEqual([true, false]);

            const calculate = {
                name: "namedcalcArg",
                protoblock: {
                    args: 0,
                    dockTypes: ["anyout", "anyin"],
                    arg: (l, turtle, blk, received) =>
                        logo.parseArg(logo, turtle, 2, blk, received) +
                        logo.parseArg(logo, turtle, 3, blk, received)
                },
                connections: [0, 2, 3],
                isValueBlock: () => false,
                isArgClamp: () => true
            };
            expect(forward([calculate, namedarg, { ...namedarg }])).toEqual([2, 4]);
        });

        test("a graphics block that Calculate runs again keeps the value of each run", () => {
            const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
            const scheduler = new EmbeddedGraphicsScheduler(logo);
            const graphics = [];
            let box = 2;
            logo.returns = { 0: [] };
            logo.returned = {};
            turtle0.singer.inNoteBlock = [9];
            turtle0.singer.embeddedGraphics = { 9: graphics };
            const value = (name, arg) => ({
                name,
                protoblock: { args: 0, dockTypes: ["anyout"], arg },
                connections: [0],
                isValueBlock: () => true
            });
            logo.blockList = [
                {
                    name: "setxy",
                    protoblock: {
                        args: 2,
                        dockTypes: ["out", "numberin", "numberin", "in"],
                        flow: () => void graphics.push(0)
                    },
                    connections: [null, 1, 2, null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                },
                value("namedbox", () => box),
                // Runs the Set XY block once more with the box at 1.
                value("namedcalc", (l, turtle, blk, received) => {
                    if (box === 2) {
                        box = 1;
                        logo.runCalculation(0, 0, ["inner"]);
                        box = 2;
                    }
                    return received[0];
                })
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, ["outer"]);
            box = 5;
            logo.receivedArg = ["later"];

            expect(graphics.map(entry => scheduler._parseArg(0, entry, 1))).toEqual([1, 2]);
            expect(graphics.map(entry => scheduler._parseArg(0, entry, 2))).toEqual([
                "inner",
                "outer"
            ]);
        });

        test("a graphics block in a Note keeps a box read before its notes are counted", () => {
            const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
            const scheduler = new EmbeddedGraphicsScheduler(logo);
            const graphics = [];
            let box = 10;
            let counts = 0;
            logo.notation.setStagingAside = jest.fn();
            logo.notation.restoreStaging = jest.fn();
            turtle0.singer.inNoteBlock = [9];
            turtle0.singer.embeddedGraphics = { 9: graphics };
            const value = (name, arg) => ({
                name,
                protoblock: { args: 0, dockTypes: ["anyout"], arg },
                connections: [0],
                isValueBlock: () => true
            });
            const flow = (name, args, run) => ({
                name,
                protoblock: { args, dockTypes: ["out", "numberin", "numberin", "in"], flow: run },
                connections: [null, 1, 2, null].slice(0, args + 1).concat(null),
                isValueBlock: () => false,
                isArgBlock: () => false
            });
            logo.blockList = [
                flow("setxy", 2, () => void graphics.push(0)),
                value("namedbox", () => box),
                value("notecounter", () => {
                    logo.runWithoutNotation(0, () => logo.runFromBlockNow(logo, 0, 3, 1, null));
                    return ++counts;
                }),
                flow("wait", 0, () => {})
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            box = 50;

            expect(scheduler._parseArg(0, graphics[0], 1)).toBe(10);

            // The counted blocks read their own values while the note plays.
            logo._keptValues = new Map([[1, 10]]);
            let counted;
            logo.runWithoutNotation(0, () => (counted = logo.parseArg(logo, 0, 1, 0)));
            expect(counted).toBe(50);
            expect(logo.parseArg(logo, 0, 1, 0)).toBe(10);
        });

        test.each([
            ["the mouse that set the beat", 0],
            ["the beat's own mouse", 1]
        ])(
            "a beat action keeps the value of a box for a graphics block in a Note of %s",
            (_, to) => {
                const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
                const scheduler = new EmbeddedGraphicsScheduler(logo);
                const graphics = [];
                let box = 10;
                const turtle1 = createMockTurtle();
                const receiver = [turtle0, turtle1][to];
                logo.turtles.ithTurtle = jest.fn(i => [turtle0, turtle1][i]);
                turtle0.companionTurtle = 1;
                logo.turtles.turtleList = [turtle0, turtle1];
                receiver.singer.inNoteBlock = [9];
                receiver.singer.embeddedGraphics = { 9: graphics };
                logo.blockList = [
                    {
                        name: "forward",
                        protoblock: {
                            args: 1,
                            dockTypes: ["out", "numberin", "in"],
                            flow: () => void graphics.push(0)
                        },
                        connections: [null, 1, null],
                        isValueBlock: () => false,
                        isArgBlock: () => false
                    },
                    {
                        name: "namedbox",
                        protoblock: { args: 0, dockTypes: ["anyout"], arg: () => box },
                        connections: [0],
                        isValueBlock: () => true
                    }
                ];

                logo.runFromBlockNow(logo, 1, 0, 0, null);
                box = 50;

                expect(graphics).toHaveLength(1);
                expect(scheduler._parseArg(to, graphics[0], 1)).toBe(10);
            }
        );

        test("a graphics block that fails in a Note leaves no value for its repeats or the next Note", async () => {
            const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
            const scheduler = new EmbeddedGraphicsScheduler(logo);
            const value = (name, arg) => ({
                name,
                protoblock: { args: 0, dockTypes: ["anyout"], arg },
                connections: [1],
                isValueBlock: () => true
            });
            let box = 0;
            let fails = false;
            const embedded = { 8: [], 9: [] };
            const inNote = note => {
                turtle0.singer.inNoteBlock = [note];
                logo.runFromBlockNow(logo, 0, 0, 0, null);
            };
            logo.blockList = [
                {
                    name: "setcolor",
                    protoblock: {
                        args: 1,
                        dockTypes: ["out", "numberin", "in"],
                        flow: () => void embedded[last(turtle0.singer.inNoteBlock)].push(0)
                    },
                    connections: [null, 1, null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                },
                {
                    name: "plus",
                    protoblock: {
                        args: 2,
                        dockTypes: ["anyout", "anyin", "anyin"],
                        arg: () => logo.parseArg(logo, 0, 2, 1) + logo.parseArg(logo, 0, 3, 1)
                    },
                    connections: [0, 2, 3],
                    isValueBlock: () => false
                },
                value("namedbox", () => box),
                value("x", () => {
                    if (fails) throw new Error("bad input");
                    return 0;
                })
            ];
            turtle0.singer.embeddedGraphics = embedded;
            turtle0.singer.suppressOutput = false;
            turtle0.painter.doSetColor = jest.fn();

            // The same block twice in one Note, then once in the next.
            for (const [note, amount] of [
                [8, 10],
                [8, 40],
                [9, 70]
            ]) {
                box = amount;
                inNote(note);
            }
            box = 100;

            const timers = [];
            logo._timerManager.setGuardedTimeout = jest.fn(fn => timers.push(fn));
            logo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());
            await scheduler.schedule(0, 0.5, 8, 0);
            await scheduler.schedule(0, 0.5, 9, 0);
            const [first, second, next] = timers;

            fails = true;
            expect(first).toThrow("bad input");
            expect(logo._keptValues).toBeNull();
            fails = false;
            expect(logo.parseArg(logo, 0, 1, 0)).toBe(100);

            second();
            next();
            expect(turtle0.painter.doSetColor.mock.calls).toEqual([[40], [70]]);
        });

        test("standalone arg-block echo forwards the real receivedArg, not a stale logo.receivedArg (#8690)", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 6;
            });
            // logo.receivedArg is left holding a leftover value from some
            // earlier, unrelated call so a bug that reads that field instead
            // of the receivedArg passed into this call would be caught.
            logo.receivedArg = ["stale"];
            const argSpy = jest.fn((_, __, ___, receivedArg) =>
                receivedArg ? receivedArg[0] : "MISSING"
            );
            logo.blockList = [
                {
                    name: "myarg",
                    value: null,
                    protoblock: { args: 0, dockTypes: ["anyout"], arg: argSpy },
                    connections: [],
                    isValueBlock: () => false,
                    isArgBlock: () => true
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, ["fresh"]);

            expect(argSpy).toHaveBeenCalledWith(logo, 0, 0, ["fresh"]);
            expect(mockActivity.textMsg).toHaveBeenCalledWith("fresh");
        });

        test("a second value display within 3s extends the valueBarVisible window instead of being cut short", () => {
            jest.useFakeTimers();
            logo.parseArg = jest.fn(() => 77);
            const widthBlock = {
                name: "width",
                value: 77,
                protoblock: { args: 0, dockTypes: ["numberout"] },
                connections: [],
                isValueBlock: () => false,
                isArgBlock: () => true
            };
            logo.blockList = [widthBlock];

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.valueBarVisible).toBe(true);

            jest.advanceTimersByTime(2000);
            logo.stopTurtle = false;
            logo.runFromBlockNow(logo, 0, 0, 0, null); // second display, 2s into the first window

            jest.advanceTimersByTime(2000); // 4s since first display, but only 2s since second
            expect(mockActivity.valueBarVisible).toBe(true);

            jest.advanceTimersByTime(1000); // 3s since the second display
            expect(mockActivity.valueBarVisible).toBe(false);

            jest.useRealTimers();
        });

        test("a value block with an input ends its run without a full stop", () => {
            jest.useFakeTimers();
            logo.parseArg = jest.fn(() => 3);
            logo.blockList = [
                {
                    name: "plus",
                    value: 3,
                    protoblock: { args: 2, dockTypes: ["numberout", "numberin", "numberin"] },
                    connections: [null, 1, 2],
                    isValueBlock: () => false,
                    isArgBlock: () => true
                },
                { name: "number", value: 1, connections: [0] },
                { name: "number", value: 2, connections: [0] }
            ];
            const stop = jest.spyOn(logo, "doStopTurtles");
            logo._alreadyRunning = true;
            turtle0.running = true;

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            jest.advanceTimersByTime(0);
            expect(mockActivity.valueBarVisible).toBe(true);
            jest.advanceTimersByTime(2999);
            expect(mockActivity.valueBarVisible).toBe(true);
            jest.advanceTimersByTime(1);
            expect(mockActivity.valueBarVisible).toBe(false);
            jest.useRealTimers();

            expect(mockActivity.textMsg).toHaveBeenCalledWith("3");
            expect(stop).not.toHaveBeenCalled();
            expect(turtle0.queue).toHaveLength(0);
            expect(logo._alreadyRunning).toBe(false);
            expect(turtle0.running).toBe(false);
        });

        test("doStopTurtles resets valueBarVisible even if it interrupts the window", () => {
            jest.useFakeTimers();
            logo.parseArg = jest.fn(() => 77);
            const widthBlock = {
                name: "width",
                value: 77,
                protoblock: { args: 0, dockTypes: ["numberout"] },
                connections: [],
                isValueBlock: () => false,
                isArgBlock: () => true
            };
            logo.blockList = [widthBlock];

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.valueBarVisible).toBe(true);

            logo.doStopTurtles();
            expect(mockActivity.valueBarVisible).toBe(false);

            // A new value display 2s after stop starts its own 3s window,
            // due to end at t=5000 (relative to the run above).
            jest.advanceTimersByTime(2000);
            logo.stopTurtle = false;
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.valueBarVisible).toBe(true);

            // t=3000: this is when the FIRST (stopped) display's original
            // timer would have fired, if doStopTurtles() had failed to
            // cancel it via _timerManager. If that stale callback fires here,
            // it wrongly clears valueBarVisible mid-way through the second
            // display's own window - this is what actually proves
            // cancellation happened, not just that doStopTurtles() sets the
            // flag directly.
            jest.advanceTimersByTime(1000);
            expect(mockActivity.valueBarVisible).toBe(true);

            // t=5000: the second display's own timer fires on schedule.
            jest.advanceTimersByTime(2000);
            expect(mockActivity.valueBarVisible).toBe(false);

            jest.useRealTimers();
        });
    });

    describe("profiling", () => {
        let originalPerformance;
        let originalPerformanceTracker;

        beforeEach(() => {
            originalPerformance = global.performance;
            originalPerformanceTracker = global.performanceTracker;
        });

        afterEach(() => {
            global.performance = originalPerformance;
            global.performanceTracker = originalPerformanceTracker;
        });

        test("profiling off does not record block timings", () => {
            global.performanceTracker = {
                isEnabled: () => false,
                enterBlock: jest.fn(),
                exitBlock: jest.fn(),
                disable: jest.fn()
            };
            global.performance = { now: jest.fn(() => 100) };
            mockActivity.blocks.visible = false;
            logo.blockList = [
                {
                    name: "noop",
                    protoblock: {
                        args: 0,
                        dockTypes: [],
                        flow: jest.fn(() => [null, null, true])
                    },
                    connections: [null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(global.performanceTracker.enterBlock).not.toHaveBeenCalled();
        });

        test("profiling on increments call count", () => {
            let now = 0;
            global.performanceTracker = {
                isEnabled: () => true,
                enterBlock: jest.fn(),
                exitBlock: jest.fn(),
                disable: jest.fn()
            };
            global.performance = {
                now: jest.fn(() => {
                    now += 5;
                    return now;
                })
            };
            mockActivity.blocks.visible = false;
            logo.blockList = [
                {
                    name: "noop",
                    protoblock: {
                        args: 0,
                        dockTypes: [],
                        flow: jest.fn(() => [null, null, true])
                    },
                    connections: [null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(global.performanceTracker.enterBlock).toHaveBeenCalledTimes(1);
        });

        test("profiling exits the block when the iteration-budget guard trips", () => {
            let now = 0;
            global.performanceTracker = {
                isEnabled: () => true,
                enterBlock: jest.fn(),
                exitBlock: jest.fn(),
                disable: jest.fn()
            };
            global.performance = {
                now: jest.fn(() => {
                    now += 5;
                    return now;
                })
            };

            logo._iterationBudget = 1;
            logo.blockList = [makeFlowBlock("noop")];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.errorMsg).toHaveBeenCalled();
            expect(global.performanceTracker.enterBlock).toHaveBeenCalledTimes(1);
            expect(global.performanceTracker.exitBlock).toHaveBeenCalledTimes(1);
        });

        test("profiling on exits the block when the flow does not return early", () => {
            global.performanceTracker = {
                isEnabled: () => true,
                enterBlock: jest.fn(),
                exitBlock: jest.fn(),
                disable: jest.fn()
            };
            global.performance = { now: jest.fn(() => 100) };
            mockActivity.blocks.visible = false;
            logo.blockList = [
                {
                    name: "noop",
                    protoblock: {
                        args: 0,
                        dockTypes: [],
                        flow: jest.fn(() => undefined)
                    },
                    connections: [null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(global.performanceTracker.enterBlock).toHaveBeenCalledTimes(1);
            expect(global.performanceTracker.exitBlock).toHaveBeenCalledTimes(1);
        });
    });

    describe("limits and plugin dispatch", () => {
        test("stops execution and reports error when MAX_ITERATIONS exceeded", () => {
            logo._iterationBudget = 1;
            logo.blockList = [makeFlowBlock("noop")];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.errorMsg).toHaveBeenCalled();
            expect(logo.stopTurtle).toBe(true);
        });

        test("evalFlowDict plugin executes when block name matches", () => {
            const effects = [];
            logo.evalFlowDict = { widgetblock: () => effects.push("ran") };
            logo.pluginReturnValue = null;
            logo.blockList = [
                {
                    name: "widgetblock",
                    protoblock: { args: 0, dockTypes: ["flow"] },
                    connections: [null],
                    isValueBlock: () => false,
                    isArgBlock: () => false
                }
            ];

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(effects).toContain("ran");
        });
    });

    describe("completion callbacks", () => {
        beforeEach(() => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 11;
            });
            logo.blockList = [makeFlowBlock()];
        });

        test("triggers afterSaveMIDI and clears flag when runningMIDI is set", () => {
            logo.runningMIDI = true;

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.save.afterSaveMIDI).toHaveBeenCalled();
            expect(logo.runningMIDI).toBe(false);
        });

        test("handles lilypond stats and notation buffering", () => {
            logo.runningLilypond = true;
            logo.collectingStats = true;
            logo.notationOutput = ["n1"];
            logo.notationNotes = { a: 1 };
            logo.notation.notationStaging[0] = ["st0"];
            logo.notation.notationDrumStaging[0] = ["dr0"];
            logo.recordingBuffer = {
                hasData: false,
                notationOutput: null,
                notationNotes: null,
                notationStaging: {},
                notationDrumStaging: {}
            };

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(getStatsFromNotation).toHaveBeenCalledWith(mockActivity);
            expect(mockActivity.statsWindow.displayInfo).toHaveBeenCalled();
            expect(logo.runningLilypond).toBe(false);

            logo._exportNotationFinished = false;
            logo.runningLilypond = false;
            logo.collectingStats = false;
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(logo.recordingBuffer.hasData).toBe(true);
        });

        test("does not finish an export while start blocks wait behind a status block", () => {
            const queued = [];
            timeoutSpy.mockImplementation(fn => {
                queued.push(fn);
                return 11;
            });
            const runQueued = () => queued.splice(0).forEach(fn => fn());
            logo.runningLilypond = true;
            logo.collectingStats = false;
            logo._startBlocksPending = true;

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            runQueued();
            runQueued();

            expect(mockActivity.save.afterSaveLilypond).not.toHaveBeenCalled();
            expect(logo.runningLilypond).toBe(true);

            // The delayed launch starts no stack, e.g. its start block was deleted.
            // The completion check is still scheduled, so the export finishes.
            logo._startBlocksPending = false;
            runQueued();

            expect(mockActivity.save.afterSaveLilypond).toHaveBeenCalledTimes(1);
            expect(logo.runningLilypond).toBe(false);
        });

        test("finishes an export stopped by an error before the start blocks launch", () => {
            const queued = [];
            timeoutSpy.mockImplementation(fn => {
                queued.push(fn);
                return 11;
            });
            const runQueued = () => queued.splice(0).forEach(fn => fn());
            logo.runningLilypond = true;
            logo.collectingStats = false;
            logo._startBlocksPending = true;

            logo.runFromBlockNow(logo, 0, 0, 0, null);
            runQueued();

            expect(mockActivity.save.afterSaveLilypond).not.toHaveBeenCalled();

            // An unknown block at the end of the status stack sets stopTurtle,
            // which suppresses the delayed launch that would clear the flag.
            logo.stopTurtle = true;
            runQueued();

            expect(mockActivity.save.afterSaveLilypond).toHaveBeenCalledTimes(1);
            expect(logo._startBlocksPending).toBe(false);
            expect(logo.runningLilypond).toBe(false);
        });

        test("does not buffer notation on interactive completion if staging is empty", () => {
            logo._exportNotationFinished = false;
            logo.runningLilypond = false;
            logo.runningAbc = false;
            logo.runningMxml = false;
            logo.runningMIDI = false;
            logo.notationOutput = "leftover_export_text";
            logo.notation.notationStaging = {};
            logo.recordingBuffer = {
                hasData: false,
                notationOutput: "",
                notationNotes: {},
                notationStaging: {},
                notationDrumStaging: {}
            };

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo.recordingBuffer.hasData).toBe(false);
        });

        test("triggers afterSaveAbc, afterSaveMxml, and playback-ready message", () => {
            logo.runningAbc = true;
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.save.afterSaveAbc).toHaveBeenCalled();

            logo._exportNotationFinished = false;
            logo.runningMxml = true;
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.save.afterSaveMxml).toHaveBeenCalled();

            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            mockActivity.save.afterSaveMxml.mockImplementationOnce(() => {
                throw new Error("MXML boom");
            });
            logo._exportNotationFinished = false;
            logo.runningMxml = true;
            document.body.style.cursor = "wait";
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("MXML boom"),
                undefined
            );
            expect(logo.runningMxml).toBe(false);
            expect(document.body.style.cursor).toBe("default");
            consoleSpy.mockRestore();

            logo._exportNotationFinished = false;
            turtle0.singer.suppressOutput = true;
            logo.recording = false;
            logo.runFromBlockNow(logo, 0, 0, 0, null);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith("Playback is ready.", undefined);
        });

        test("does not execute evalOnStopList on natural completion", () => {
            logo.evalOnStopList = {
                hookA: "code-a",
                hookB: "code-b"
            };
            logo.safePluginExecute = jest.fn();

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo.safePluginExecute).not.toHaveBeenCalled();
        });

        test("clears stale sounds array on natural completion", () => {
            const mockSound = { stop: jest.fn() };
            logo.sounds = [mockSound];
            logo.safePluginExecute = jest.fn();

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo.sounds).toEqual([]);
        });

        test("does not execute evalOnStopList when turtles are still running", () => {
            logo.safePluginExecute = jest.fn();
            logo.evalOnStopList = { hookA: "code-a" };
            mockActivity.turtles.running.mockReturnValue(true);

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo.safePluginExecute).not.toHaveBeenCalled();
        });

        test("does not clear sounds when turtles are still running", () => {
            logo.safePluginExecute = jest.fn();
            logo.sounds = [{ stop: jest.fn() }];
            mockActivity.turtles.running.mockReturnValue(true);

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo.sounds).toHaveLength(1);
        });

        test("a standalone value that sets stopTurtle still releases prepared audio", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 11;
            });
            logo.synth = makeSynth();
            logo._synthsInitialized = true;
            logo._stopTurtle = true;
            logo._executionRequest = { queuesReady: true };
            logo._finishTurtle(logo, 0, 0);
            expect(logo._synthsInitialized).toBe(false);
        });

        test("natural completion cleans up audio but preserves drawing", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 11;
            });
            logo.sounds = [{ stop: jest.fn() }];
            logo.synth = makeSynth();
            logo._synthsInitialized = true;

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo.sounds).toEqual([]);
            expect(logo._synthsInitialized).toBe(false);
            expect(turtle0.painter.doClear).not.toHaveBeenCalled();
        });

        test("stops companion turtle and clears interval on natural completion when companion index is zero", () => {
            const turtle1 = createMockTurtle();
            const twoTurtleActivity = createTwoTurtleActivity(turtle0, turtle1);
            logo = new Logo(twoTurtleActivity);
            logo.blockList = [makeFlowBlock()];
            const clearIntervalSpy = jest
                .spyOn(global, "clearInterval")
                .mockImplementation(() => {});

            turtle1.companionTurtle = 0;
            turtle0.interval = 888;
            turtle0.running = true;

            logo.runFromBlockNow(logo, 1, 0, 0, null);

            expect(turtle0.running).toBe(false);
            expect(clearIntervalSpy).toHaveBeenCalledWith(888);
            expect(turtle0.interval).toBeUndefined();

            clearIntervalSpy.mockRestore();
        });

        test("!logo.turtles.running() guard skips cleanup during active run", () => {
            timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
                fn();
                return 12;
            });
            logo._cleanupAfterCompletion = jest.fn();
            mockActivity.turtles.running.mockReturnValue(true);

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(logo._cleanupAfterCompletion).not.toHaveBeenCalled();
        });

        test("a note counter's silent run does not end the turtle's run", () => {
            logo._cleanupAfterCompletion = jest.fn();
            logo.onStopTurtle = jest.fn();
            turtle0.running = true;
            turtle0.singer.justCounting = [true];
            turtle0.endOfClampSignals = { 7: ["_transposition_0", "_tie_0"] };
            turtle0.butNotThese = { 7: [0] };

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
            expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalledWith("_transposition_0");
            expect(turtle0.running).toBe(true);
            expect(logo.onStopTurtle).not.toHaveBeenCalled();
            expect(logo._cleanupAfterCompletion).not.toHaveBeenCalled();
        });

        test("dispatchUnissuedSignals does not double-dispatch previously issued signals", () => {
            turtle0.endOfClampSignals = { 7: ["_transposition_0", "_tie_0"] };
            turtle0.butNotThese = { 7: [0] };

            logo.dispatchUnissuedSignals(turtle0);

            expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledTimes(1);
            expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_tie_0");
            expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalledWith("_transposition_0");

            mockActivity.stage.dispatchEvent.mockClear();

            // When dispatchUnissuedSignals is called again (e.g. at turtle completion
            // after butNotThese is restored), _tie_0 must not fire again.
            turtle0.butNotThese = {};
            logo.dispatchUnissuedSignals(turtle0);

            expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledTimes(1);
            expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_transposition_0");
            expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalledWith("_tie_0");
        });

        test("a note counter's silent run keeps its signals on a premature restart", () => {
            logo._prematureRestart = true;
            turtle0.singer.justCounting = [true];
            turtle0.endOfClampSignals = { 7: ["_tie_0"] };

            logo.runFromBlockNow(logo, 0, 0, 0, null);

            expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalledWith("_tie_0");
        });

        test("_cleanupAfterCompletion does not stop WAV recorder", () => {
            const recorderStop = jest.fn();
            logo.synth = makeSynth();
            logo.synth.recorder = { state: "recording", stop: recorderStop };

            logo._cleanupAfterCompletion();

            expect(recorderStop).not.toHaveBeenCalled();
            expect(logo.synth.recorder).not.toBeNull();
        });

        test("doStopTurtles stops project WAV recorder on explicit Stop", () => {
            const recorderStop = jest.fn();
            logo.synth = makeSynth();
            logo.synth.recorder = { state: "recording", stop: recorderStop };

            logo.doStopTurtles();

            expect(recorderStop).toHaveBeenCalledTimes(1);
        });

        test("doStopTurtles stops active Sampler microphone recording and resets Sampler UI", async () => {
            logo.synth = makeSynth();
            logo.synth.micRecorder = { state: "started" };
            logo.synth.mic = { close: jest.fn() };
            logo.synth.stopRecording = jest
                .fn()
                .mockResolvedValue("blob:http://localhost/new-audio");

            const img = document.createElement("img");
            img.src = "header-icons/record.svg";
            const btn = document.createElement("button");
            btn.appendChild(img);

            const playbackBtn = document.createElement("button");
            playbackBtn.classList.add("disabled");

            logo.sample = {
                is_recording: true,
                _recordBtn: btn,
                _playbackBtn: playbackBtn,
                drawVisualIDs: { 0: 42 }
            };

            const cancelSpy = jest.spyOn(global, "cancelAnimationFrame");

            logo.doStopTurtles();
            await Promise.resolve();

            expect(logo.synth.stopRecording).toHaveBeenCalledTimes(1);
            expect(logo.sample.is_recording).toBe(false);
            expect(logo.sample.recordingURL).toBe("blob:http://localhost/new-audio");
            expect(playbackBtn.classList.contains("disabled")).toBe(false);
            expect(img.src).toContain("header-icons/mic.svg");
            expect(cancelSpy).toHaveBeenCalledWith(42);
            expect(logo.sample.drawVisualIDs[0]).toBeNull();

            cancelSpy.mockRestore();
        });

        test("project WAV recorder and Sampler recorder have independent ownership and do not overwrite", () => {
            logo.synth = makeSynth();
            const projectRecorder = { state: "recording", stop: jest.fn() };
            const micRecorder = { state: "started", stop: jest.fn() };

            logo.synth.recorder = projectRecorder;
            logo.synth.micRecorder = micRecorder;
            logo.synth.stopRecording = jest.fn();

            // Natural completion does not stop either
            logo._cleanupAfterCompletion();
            expect(projectRecorder.stop).not.toHaveBeenCalled();
            expect(micRecorder.stop).not.toHaveBeenCalled();
            expect(logo.synth.recorder).toBe(projectRecorder);
            expect(logo.synth.micRecorder).toBe(micRecorder);

            // Explicit Stop stops both independently
            logo.doStopTurtles();
            expect(projectRecorder.stop).toHaveBeenCalledTimes(1);
            expect(logo.synth.stopRecording).toHaveBeenCalledTimes(1);
        });

        test("explicit Stop cancels pending in-flight Sampler startup and resets UI", () => {
            logo.synth = makeSynth();
            logo.synth.isRecordingStarting = jest.fn(() => true);
            logo.synth.stopRecording = jest.fn();

            const img = document.createElement("img");
            img.src = "header-icons/record.svg";
            const btn = document.createElement("button");
            btn.appendChild(img);

            logo.sample = {
                is_recording: false,
                is_recording_starting: true,
                _recordBtn: btn,
                drawVisualIDs: { 0: 99 }
            };

            const cancelSpy = jest.spyOn(global, "cancelAnimationFrame");

            logo.doStopTurtles();

            expect(logo.synth.stopRecording).toHaveBeenCalledTimes(1);
            expect(logo.sample.is_recording).toBe(false);
            expect(logo.sample.is_recording_starting).toBe(false);
            expect(img.src).toContain("header-icons/mic.svg");
            expect(cancelSpy).toHaveBeenCalledWith(99);
            expect(logo.sample.drawVisualIDs[0]).toBeNull();

            cancelSpy.mockRestore();
        });
    });

    test("dispatches end-of-clamp signals and updates status matrix", () => {
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
            fn();
            return 31;
        });
        logo.statusMatrix = { isOpen: true, updateAll: jest.fn() };
        logo.blockList = [
            makeFlowBlock("print", [5, 2, null]),
            null,
            null,
            null,
            null,
            makeFlowBlock()
        ];
        turtle0.endOfClampSignals = { 0: ["sig1", "sig2"] };
        turtle0.butNotThese = { 0: [1] };
        turtle0.parameterQueue = [10];
        logo.turtleDelay = 10;

        logo.runFromBlockNow(logo, 0, 0, 0, null);

        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("sig1");
        expect(logo.statusMatrix.updateAll).toHaveBeenCalled();
        expect(mockActivity.blocks.updateParameterBlock).toHaveBeenCalledWith(logo, 0, 10);
    });

    test("refreshes slow execution only when a parameter display changes", () => {
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(() => 32);
        logo.blockList = [
            {
                ...makeFlowBlock("print"),
                connections: [null, 1]
            },
            makeFlowBlock()
        ];
        turtle0.parameterQueue = [10];
        logo.turtleDelay = 10;

        mockActivity.blocks.updateParameterBlock.mockReturnValue(false);
        logo.runFromBlockNow(logo, 0, 0, 0, null);
        expect(mockActivity.refreshCanvas).not.toHaveBeenCalled();

        mockActivity.blocks.updateParameterBlock.mockClear();
        mockActivity.blocks.updateParameterBlock.mockReturnValue(true);
        logo.runFromBlockNow(logo, 0, 0, 0, null);

        expect(mockActivity.blocks.updateParameterBlock).toHaveBeenCalledWith(logo, 0, 10);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
    });

    test("updates parameter displays after the last block of the program", () => {
        timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(() => 33);
        // A flow block with nothing below it, like the last print in a start stack.
        logo.blockList = [makeFlowBlock("print")];
        turtle0.parameterQueue = [10];
        logo.turtleDelay = 10;
        mockActivity.blocks.updateParameterBlock.mockReturnValue(true);

        logo.runFromBlockNow(logo, 0, 0, 0, null);

        expect(mockActivity.blocks.updateParameterBlock).toHaveBeenCalledWith(logo, 0, 10);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
    });
});

// ─── Logo runCalculation ──────────────────────────────────────────────────────

describe("Logo runCalculation", () => {
    let logo;
    let mockActivity;
    let turtle0;

    const returnBlock = (value, next = null) => {
        const block = makeFlowBlock("return");
        block.connections = [null, null, next];
        block.protoblock.flow = jest.fn(() => {
            logo.returns[0].push(value);
            logo.returned[0] = true;
            return [null, null, true];
        });
        return block;
    };

    beforeEach(() => {
        setupLogoEnv();
        turtle0 = createMockTurtle({ running: true });
        mockActivity = createMockActivity(turtle0);
        logo = new Logo(mockActivity);
        mockActivity.logo = logo;
        logo.returns = { 0: [] };
        logo.returned = { 0: false };
        logo.onStopTurtle = jest.fn();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("returns the value given by the action's Return block", () => {
        logo.blockList = [returnBlock(0.25)];

        expect(logo.runCalculation(0, 0, [])).toBe(0.25);
        expect(logo.returns[0]).toEqual([]);
    });

    test("does not return a value left by an action run with Do", () => {
        logo.returns[0] = [7];
        logo.blockList = [makeFlowBlock("print")];

        expect(logo.runCalculation(0, 0, [])).toBeUndefined();
        expect(logo.returns[0]).toEqual([7]);
    });

    test("returns its own value even when an earlier value is on the stack", () => {
        logo.returns[0] = [7];
        logo.blockList = [returnBlock(3)];

        expect(logo.runCalculation(0, 0, [])).toBe(3);
        expect(logo.returns[0]).toEqual([7]);
    });

    test("drops extra values pushed while the action runs", () => {
        jest.spyOn(logo, "runFromBlockNow").mockImplementation(() => {
            logo.returns[0].push(4, 5);
            logo.returned[0] = true;
        });

        expect(logo.runCalculation(0, 0, [])).toBe(5);
        expect(logo.returns[0]).toEqual([]);
    });

    test("returns its value when the action reads an old value with returnValue first", () => {
        logo.returns[0] = [7];
        jest.spyOn(logo, "runFromBlockNow").mockImplementation(() => {
            // returnValue pops the 7, then Return pushes 3: [7] -> [] -> [3]
            logo.returns[0].pop();
            logo.returns[0].push(3);
            logo.returned[0] = true;
        });

        expect(logo.runCalculation(0, 0, [])).toBe(3);
        expect(logo.returns[0]).toEqual([]);
    });

    test("does not return an old value when a nested Do's value is read with returnValue", () => {
        logo.returns[0] = [7];
        jest.spyOn(logo, "runFromBlockNow").mockImplementation(() => {
            // A Do inside the action returns 3 (its Return doesn't mark this
            // Calculate), then returnValue reads it: [7] -> [7, 3] -> [7]
            logo.returns[0].push(3);
            logo.returns[0].pop();
        });

        expect(logo.runCalculation(0, 0, [])).toBeUndefined();
        expect(logo.returns[0]).toEqual([7]);
    });

    test("does not count a Return reached by a nested Calculate", () => {
        logo.blockList = [makeFlowBlock("print"), returnBlock(3)];
        jest.spyOn(logo, "runFromBlockNow").mockImplementation((_, turtle, blk) => {
            if (blk === 0) {
                expect(logo.runCalculation(turtle, 1, [])).toBe(3);
            } else {
                logo.blockList[blk].protoblock.flow();
            }
        });

        expect(logo.runCalculation(0, 0, [])).toBeUndefined();
        expect(logo.returns[0]).toEqual([]);
    });

    test("returns after nested Do calls that end together", () => {
        // A: Do B; Return 100. B: Do C. C: Print 1.
        // B and C end at the same time, so both of their boundaries must go
        // before A's Return runs, or the Return is taken as one of theirs.
        const doB = { ...makeFlowBlock("do", [1, 1]), connections: [null, null, 2] };
        const doC = { ...makeFlowBlock("do", [3, 1]), connections: [null, null, null] };
        const ret100 = returnBlock(100);
        ret100.connections = [0, null, null];
        ret100.protoblock.flow = jest.fn(() => {
            logo.returns[0].push(100);
            if (turtle0.actionBoundaries.length === 0) {
                logo.returned[0] = true;
            }
            return [null, null, true];
        });
        const print1 = { ...makeFlowBlock("print"), connections: [1, null, null] };
        logo.blockList = [doB, doC, ret100, print1];

        expect(logo.runCalculation(0, 0, [])).toBe(100);
        expect(print1.protoblock.flow).toHaveBeenCalled();
        expect(logo.returns[0]).toEqual([]);
    });

    test("restores the Return flag after it runs", () => {
        logo.returned[0] = true;
        logo.blockList = [returnBlock(3)];

        logo.runCalculation(0, 0, []);
        expect(logo.returned[0]).toBe(true);
    });

    test("passes the action args to the action", () => {
        const spy = jest.spyOn(logo, "runFromBlockNow").mockImplementation(() => {
            logo.returns[0].push(1);
        });

        logo.runCalculation(0, 3, [7, 8]);

        expect(spy).toHaveBeenCalledWith(logo, 0, 3, true, [7, 8], 0);
    });

    test("a Return in the action leaves the caller's queue and action boundaries alone", () => {
        const after = makeFlowBlock("after");
        logo.blockList = [returnBlock(1, 1), after];
        const caller = [new Queue(5, 1, null, null), new Queue(6, 3, 5, null)];
        turtle0.queue = [...caller];
        turtle0.actionBoundaries = [1];

        expect(logo.runCalculation(0, 0, [])).toBe(1);

        expect(after.protoblock.flow).not.toHaveBeenCalled();
        expect(turtle0.queue).toEqual(caller);
        expect(turtle0.actionBoundaries).toEqual([1]);
    });

    test("leaves the caller's clamps open but closes the ones the action left open", () => {
        const action = makeFlowBlock("settransposition");
        action.protoblock.flow = jest.fn(() => {
            turtle0.endOfClampSignals[7].push("_transposition_0");
        });
        logo.blockList = [action];
        turtle0.endOfClampSignals = { 7: ["_settimbre_3"] };

        logo.runCalculation(0, 0, []);

        expect(mockActivity.stage.dispatchEvent).toHaveBeenCalledWith("_transposition_0");
        expect(mockActivity.stage.dispatchEvent).not.toHaveBeenCalledWith("_settimbre_3");
        expect(turtle0.endOfClampSignals[7]).toEqual(["_settimbre_3", null]);
        expect(turtle0.butNotThese).toEqual({});
    });

    test("does not finish the turtle when the action ends", () => {
        logo.blockList = [returnBlock(2)];
        logo._alreadyRunning = true;

        logo.runCalculation(0, 0, []);

        expect(turtle0.running).toBe(true);
        expect(logo._alreadyRunning).toBe(true);
        expect(turtle0.painter.closeSVG).not.toHaveBeenCalled();
        expect(logo.onStopTurtle).not.toHaveBeenCalled();
        expect(turtle0.calculating).toBe(0);
    });

    test("runs the whole action even when the engine is due to yield", () => {
        const first = makeFlowBlock("print");
        first.connections = [null, 1];
        const last = returnBlock(3);
        last.connections = [0, null, null];
        logo.blockList = [first, last];
        logo._syncCounter = logo._YIELD_AFTER_SYNC_RUNS - 1;
        const yieldSpy = jest.spyOn(logo._timerManager, "setGuardedTimeout");

        expect(logo.runCalculation(0, 0, [])).toBe(3);
        expect(yieldSpy).not.toHaveBeenCalled();
        expect(turtle0.calculating).toBe(0);
    });

    test("restores the caller's state if the action throws", () => {
        const actionBoundaries = [1];
        const butNotThese = { 4: [0] };
        turtle0.actionBoundaries = actionBoundaries;
        turtle0.butNotThese = butNotThese;
        jest.spyOn(logo, "runFromBlockNow").mockImplementation(() => {
            throw new Error("bad action");
        });

        expect(() => logo.runCalculation(0, 0, [])).toThrow("bad action");
        expect(turtle0.calculating).toBe(0);
        expect(turtle0.actionBoundaries).toBe(actionBoundaries);
        expect(turtle0.butNotThese).toBe(butNotThese);
    });
});

describe("Logo counted runs", () => {
    let logo;
    let turtle0;

    beforeEach(() => {
        setupLogoEnv();
        turtle0 = createMockTurtle({ running: true });
        const activity = createMockActivity(turtle0);
        logo = new Logo(activity);
        activity.logo = logo;
        const first = makeFlowBlock("print");
        first.connections = [null, 1];
        const last = makeFlowBlock("print");
        last.connections = [0, null];
        logo.blockList = [first, last];
        logo._syncCounter = logo._YIELD_AFTER_SYNC_RUNS - 1;
    });

    afterEach(() => jest.restoreAllMocks());

    test.each([
        ["runs the whole stack while counting", [true], 1, 0],
        ["still yields otherwise", [], 0, 1]
    ])("%s when the engine is due to yield", (_label, justCounting, ran, yields) => {
        turtle0.singer.justCounting = justCounting;
        const yieldSpy = jest
            .spyOn(logo._timerManager, "setGuardedTimeout")
            .mockImplementation(() => {});

        logo.runFromBlockNow(logo, 0, 0, true, [], 0);

        expect(logo.blockList[1].protoblock.flow).toHaveBeenCalledTimes(ran);
        expect(yieldSpy).toHaveBeenCalledTimes(yields);
    });
});

// ─── Logo clearTurtleRun ──────────────────────────────────────────────────────

describe("Logo clearTurtleRun", () => {
    let logo;
    let mockActivity;
    let turtle0;

    beforeEach(() => {
        setupLogoEnv();
        turtle0 = createMockTurtle();
        mockActivity = createMockActivity(turtle0);
        logo = new Logo(mockActivity);
        logo.runFromBlockNow = jest.fn();
    });

    afterEach(() => jest.restoreAllMocks());

    test("cancels the managed timeout and resumes execution", () => {
        const clearTimeoutSpy = jest.spyOn(logo.timerManager, "clearTimeout").mockReturnValue(true);
        turtle0.delayTimeout = 123;
        turtle0.delayParameters = { blk: 4, flow: 1, arg: ["p"] };

        logo.clearTurtleRun(0);

        expect(clearTimeoutSpy).toHaveBeenCalledWith(123);
        expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 4, 1, ["p"]);
    });

    test("removes a cancelled delay timeout from the managed timer set", () => {
        const pendingCallback = jest.fn();
        turtle0.delayTimeout = logo.timerManager.setGuardedTimeout(
            pendingCallback,
            60000,
            () => false
        );
        turtle0.delayParameters = { blk: 4, flow: 1, arg: ["p"] };

        expect(logo.timerManager.activeTimeoutCount).toBe(1);

        logo.clearTurtleRun(0);

        expect(logo.timerManager.activeTimeoutCount).toBe(0);
        expect(logo.timerManager.getStats().cancelled).toBe(1);
    });

    describe("with Transport", () => {
        let savedTone;

        beforeEach(() => {
            savedTone = global.Tone;
        });

        afterEach(() => {
            global.Tone = savedTone;
        });

        test("cancels Transport-scheduled event and resumes execution", () => {
            const clearSpy = jest.fn();
            global.Tone = {
                ...savedTone,
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    cancel: jest.fn(),
                    clear: clearSpy,
                    getSecondsAtTime: jest.fn(() => 42),
                    get seconds() {
                        return 42;
                    },
                    set seconds(v) {}
                }
            };
            turtle0._transportEventId = "evt-3";
            turtle0.delayParameters = { blk: 7, flow: 0, arg: null };
            turtle0._transportTime = 50;

            logo.clearTurtleRun(0);

            expect(clearSpy).toHaveBeenCalledWith("evt-3");
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, 7, 0, null);
        });
    });

    test("is no-op when no pending delay or Transport event", () => {
        logo.clearTurtleRun(0);

        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });
});

// ─── Logo stopTurtleRun ───────────────────────────────────────────────────────

describe("Logo stopTurtleRun", () => {
    let logo;
    let turtle0;

    beforeEach(() => {
        jest.useFakeTimers();
        setupLogoEnv();
        turtle0 = createMockTurtle({ runGeneration: 0 });
        logo = new Logo(createMockActivity(turtle0));
        logo.runFromBlockNow = jest.fn();
        logo._finishTurtle = jest.fn();
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    test("cancels the pending timeout so the next block never runs", () => {
        logo.turtleDelay = 50;
        turtle0.queue = [{ blk: 9 }];
        logo.runFromBlock(logo, 0, 4, 0, null);

        logo.stopTurtleRun(0);
        jest.runAllTimers();

        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
        expect(turtle0.delayTimeout).toBeNull();
        expect(turtle0.queue).toEqual([]);
        expect(logo.timerManager.activeTimeoutCount).toBe(0);
    });

    test("drops a wake-up the turtle had already queued to yield", () => {
        logo.runningMIDI = true;
        logo._syncCounter = logo._EXPORT_YIELD_AFTER_SYNC_RUNS - 1;
        logo.runFromBlock(logo, 0, 4, 0, null);

        logo.stopTurtleRun(0);
        jest.runAllTimers();

        expect(logo.runFromBlockNow).not.toHaveBeenCalled();
    });

    test("drops its step-mode block", () => {
        logo.stepQueue = { 0: [{ blk: 4 }] };

        logo.stopTurtleRun(0);

        expect(logo.stepQueue[0]).toBeUndefined();
    });

    test("does not play the notes it had not reached", () => {
        logo._finishTurtle = Logo.prototype._finishTurtle;
        turtle0.running = true;
        turtle0.endOfClampSignals = { 5: ["_playnote_0_5", "_playnote_0_6"] };
        turtle0.butNotThese = { 5: [0] };

        logo.stopTurtleRun(0);

        expect(logo.stage.dispatchEvent).not.toHaveBeenCalled();
        expect(turtle0.singer.dropPendingNotes).toHaveBeenCalledTimes(1);
        expect(turtle0.endOfClampSignals).toEqual({});
        expect(turtle0.butNotThese).toEqual({});
    });

    test("ends the clamps it was inside", () => {
        logo._finishTurtle = Logo.prototype._finishTurtle;
        turtle0.running = true;
        turtle0.endOfClampSignals = {
            3: ["_settimbre_0_3"],
            5: ["_volume_0_5", "_playnote_0_6", "_duplicate_0_7"]
        };
        turtle0.butNotThese = { 5: [2] };

        logo.stopTurtleRun(0);

        expect(logo.stage.dispatchEvent.mock.calls).toEqual([["_settimbre_0_3"], ["_volume_0_5"]]);
    });

    test("ends the clamps of a mouse started by an event", () => {
        turtle0.running = true;
        turtle0.singer.runningFromEvent = true;
        turtle0.endOfClampSignals = { 5: ["_volume_0_5"] };

        logo.stopTurtleRun(0);

        expect(logo.stage.dispatchEvent).toHaveBeenCalledWith("_volume_0_5");
        expect(turtle0.singer.runningFromEvent).toBe(false);
    });

    test("does not play the rest of a tied note", () => {
        turtle0.singer.tieCarryOver = 0.25;

        logo.stopTurtleRun(0);

        expect(turtle0.singer.tieCarryOver).toBe(0);
    });

    test("finishes a running turtle once", () => {
        turtle0.running = true;
        logo.stopTurtleRun(0);
        expect(logo._finishTurtle).toHaveBeenCalledWith(logo, 0, 0);

        turtle0.running = false;
        logo.stopTurtleRun(0);
        expect(logo._finishTurtle).toHaveBeenCalledTimes(1);
    });

    describe("with Transport", () => {
        let savedTone;

        beforeEach(() => {
            savedTone = global.Tone;
        });

        afterEach(() => {
            global.Tone = savedTone;
        });

        test("clears its Transport-scheduled event", () => {
            const clearSpy = jest.fn();
            global.Tone = {
                ...savedTone,
                Transport: {
                    start: jest.fn(),
                    stop: jest.fn(),
                    cancel: jest.fn(),
                    clear: clearSpy,
                    getSecondsAtTime: jest.fn(() => 42),
                    get seconds() {
                        return 42;
                    },
                    set seconds(v) {}
                }
            };
            turtle0._transportEventId = "evt-5";

            logo.stopTurtleRun(0);

            expect(clearSpy).toHaveBeenCalledWith("evt-5");
            expect(turtle0._transportEventId).toBeNull();
        });
    });
});

// ─── Logo parseArg ────────────────────────────────────────────────────────────

describe("Logo parseArg", () => {
    let logo;
    let mockActivity;
    let mockTurtle;

    beforeEach(() => {
        setupLogoEnv();
        mockTurtle = createMockTurtle();
        mockTurtle.painter.color = 75;
        mockActivity = createMockActivity(mockTurtle);
        logo = new Logo(mockActivity);
        logo.returns = { 0: [] };
        logo.statusFields = [];
        logo.inStatusMatrix = false;
    });

    afterEach(() => jest.restoreAllMocks());

    describe("value resolution", () => {
        test("returns null for null block", () => {
            const result = logo.parseArg(logo, 0, null, 0, null);

            expect(result).toBeNull();
            expect(mockActivity.errorMsg).toHaveBeenCalled();
        });

        test("handles value blocks", () => {
            logo.blockList = [
                {
                    name: "number",
                    value: 42,
                    protoblock: { parameter: false },
                    isValueBlock: () => true
                }
            ];

            const result = logo.parseArg(logo, 0, 0, null, null);

            expect(result).toBe(42);
        });

        test("handles interval name blocks", () => {
            logo.blockList = [
                {
                    name: "intervalname",
                    value: "fifth",
                    protoblock: { parameter: false },
                    isValueBlock: () => false
                }
            ];

            logo.parseArg(logo, 0, 0, null, null);

            expect(getIntervalNumber).toHaveBeenCalledWith("fifth");
        });

        test("handles non-string interval name blocks safely", () => {
            logo.blockList = [
                {
                    name: "intervalname",
                    value: null,
                    protoblock: { parameter: false },
                    isValueBlock: () => false
                }
            ];

            const result = logo.parseArg(logo, 0, 0, null, null);
            expect(result).toBe(0);
        });
    });

    describe("block type branches", () => {
        test.each([
            ["dectofrac", null, "0.5"],
            ["dectofrac", 99, "0.5"],
            ["hue", null, 75],
            ["hue", 99, 75]
        ])("evaluates %s in status mode with no parent block (%s)", (name, parent, expected) => {
            logo.inStatusMatrix = true;
            logo.blockList = [
                {
                    name,
                    connections: name === "dectofrac" ? [parent, 1] : [parent],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                },
                {
                    name: "number",
                    value: 0.5,
                    protoblock: { parameter: false },
                    isValueBlock: () => true
                }
            ];

            expect(logo.parseArg(logo, 0, 0, null, null)).toBe(expected);
            expect(logo.statusFields).toEqual([]);
        });

        test("covers dectofrac, hue status mode, and returnValue branches", () => {
            logo.statusFields = [];
            logo.inStatusMatrix = false;
            logo.returns[0] = [1234];
            logo.blockList = [
                {
                    name: "dectofrac",
                    value: null,
                    connections: [3, 1],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                },
                {
                    name: "number",
                    value: 0.5,
                    protoblock: { parameter: false },
                    isValueBlock: () => true
                },
                {
                    name: "hue",
                    value: null,
                    connections: [3],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                },
                { name: "print" },
                {
                    name: "returnValue",
                    value: null,
                    connections: [],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                }
            ];

            expect(logo.parseArg(logo, 0, 0, null, null)).toBe("0.5");
            logo.inStatusMatrix = true;
            logo.parseArg(logo, 0, 2, null, null);
            expect(logo.statusFields).toContainEqual([2, "color"]);
            expect(logo.parseArg(logo, 0, 4, null, null)).toBe(1234);
        });

        test("covers arg-function, non-string interval, and fallback id branches", () => {
            logo.blockList = [
                {
                    name: "dynamic",
                    value: 0,
                    protoblock: { parameter: true, arg: jest.fn(() => 88) },
                    isValueBlock: () => false
                },
                {
                    name: "intervalname",
                    value: 42,
                    protoblock: { parameter: false },
                    isValueBlock: () => false
                },
                {
                    name: "flowblk",
                    value: null,
                    protoblock: { parameter: false, dockTypes: ["flow"] },
                    isValueBlock: () => false
                }
            ];

            expect(logo.parseArg(logo, 0, 0, null, null)).toBe(88);
            expect(mockTurtle.parameterQueue).toContain(0);
            expect(logo.parseArg(logo, 0, 1, null, null)).toBe(0);
            expect(logo.parseArg(logo, 0, 2, null, null)).toBe(2);
        });
    });

    describe("error and edge cases", () => {
        test("dectofrac with null child block shows NOINPUTERRORMSG and sets value to 0", () => {
            logo.blockList = [
                { name: "print", connections: [null, 1] },
                {
                    name: "dectofrac",
                    value: 99,
                    connections: [0, null],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                }
            ];

            const result = logo.parseArg(logo, 0, 1, 0, null);

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 1);
            expect(logo.blockList[1].value).toBe(0);
            expect(result).toBe(0);
        });

        test("dectofrac with non-number child shows NANERRORMSG and sets value to 0", () => {
            logo.blockList = [
                { name: "print", connections: [null, 1] },
                {
                    name: "dectofrac",
                    value: 99,
                    connections: [0, 2],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                },
                {
                    name: "text",
                    value: "notanumber",
                    protoblock: { parameter: false },
                    isValueBlock: () => true
                }
            ];

            const result = logo.parseArg(logo, 0, 1, 0, null);

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
            expect(logo.blockList[1].value).toBe(0);
        });

        test("hue block outside status matrix returns current turtle color", () => {
            logo.blockList = [
                { name: "print", connections: [null, 1] },
                {
                    name: "hue",
                    value: null,
                    connections: [0],
                    protoblock: { parameter: false, dockTypes: ["numberout"] },
                    isValueBlock: () => false
                }
            ];

            const result = logo.parseArg(logo, 0, 1, 0, null);

            expect(result).toBe(75);
            expect(logo.blockList[1].value).toBe(75);
        });

        test("returnValue with empty returns stack returns 0", () => {
            logo.returns[0] = [];
            logo.blockList = [makeNumArgBlock("returnValue")];

            const result = logo.parseArg(logo, 0, 0, null, null);

            expect(result).toBe(0);
        });

        test("returnValue pops value from non-empty returns stack", () => {
            logo.returns[0] = [77];
            logo.blockList = [makeNumArgBlock("returnValue")];

            const result = logo.parseArg(logo, 0, 0, null, null);

            expect(result).toBe(77);
            expect(logo.returns[0].length).toBe(0);
        });
    });

    describe("plugin integration", () => {
        test("evalArgDict plugin result is reflected in parseArg return value", () => {
            logo.evalArgDict = {
                customplugin: (l, _turtle, blk) => {
                    l.blockList[blk].value = 555;
                }
            };
            logo.blockList = [{ ...makeNumArgBlock("customplugin", 0) }];

            const result = logo.parseArg(logo, 0, 0, null, null);

            expect(result).toBe(555);
        });

        test("unknown anyout block not in evalArgDict logs console error", () => {
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            logo.evalArgDict = {};
            logo.blockList = [makeNumArgBlock("unknownwidget")];

            logo.parseArg(logo, 0, 0, null, null);

            expect(errorSpy).toHaveBeenCalled();
        });
    });
});

// ─── Logo safePluginExecute ───────────────────────────────────────────────────

describe("Logo safePluginExecute", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv();
        mockActivity = createMockActivity();
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("executes function code and returns its result", () => {
        const result = logo.safePluginExecute(() => 42, logo, 0, 0, null);
        expect(result).toBe(42);
    });

    test("catches function execution errors and returns undefined", () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const crashFn = () => {
            throw new Error("plugin crash");
        };
        const result = logo.safePluginExecute(crashFn, logo, 0, 0, null);
        expect(errorSpy).toHaveBeenCalled();
        expect(result).toBeUndefined();
    });

    test("returns undefined for non-string non-function code", () => {
        expect(logo.safePluginExecute(null, logo, 0, 0, null)).toBeUndefined();
        expect(logo.safePluginExecute(42, logo, 0, 0, null)).toBeUndefined();
        expect(logo.safePluginExecute([], logo, 0, 0, null)).toBeUndefined();
    });

    test("executes whitelisted unary math pattern (sin)", () => {
        logo.blockList = [{ name: "sin", value: null, connections: [null, 1] }];
        logo.parseArg = jest.fn(() => 0);
        const code =
            "const mathBlock = globalActivity.logo.blockList[blk];" +
            "const conns = mathBlock.connections;" +
            "mathBlock.value = Math.sin(logo.parseArg(logo, turtle, conns[1]));";
        const result = logo.safePluginExecute(code, logo, 0, 0, null);
        expect(result).toBe(Math.sin(0));
        expect(logo.blockList[0].value).toBe(Math.sin(0));
    });

    test("executes whitelisted unary math pattern (sqrt)", () => {
        logo.blockList = [{ name: "sqrt", value: null, connections: [null, 1] }];
        logo.parseArg = jest.fn(() => 4);
        const code =
            "const mathBlock = globalActivity.logo.blockList[blk];" +
            "const conns = mathBlock.connections;" +
            "mathBlock.value = Math.sqrt(logo.parseArg(logo, turtle, conns[1]));";
        const result = logo.safePluginExecute(code, logo, 0, 0, null);
        expect(result).toBe(2);
    });

    test("executes whitelisted binary math pattern (pow)", () => {
        logo.blockList = [{ name: "pow", value: null, connections: [null, 1, 2] }];
        logo.parseArg = jest.fn().mockReturnValueOnce(2).mockReturnValueOnce(3);
        const code =
            "const mathBlock = globalActivity.logo.blockList[blk];" +
            "const conns = mathBlock.connections;" +
            "var base = logo.parseArg(logo, turtle, conns[1]);" +
            "var exp  = logo.parseArg(logo, turtle, conns[2]);" +
            "mathBlock.value = Math.pow(base, exp);";
        const result = logo.safePluginExecute(code, logo, 0, 0, null);
        expect(result).toBe(8);
        expect(logo.blockList[0].value).toBe(8);
    });

    test("executes whitelisted math constant pattern (PI)", () => {
        logo.blockList = [{ name: "pi", value: null, connections: [null] }];
        const code =
            "const mathBlock = globalActivity.logo.blockList[blk];" +
            "const conns = mathBlock.connections;" +
            "mathBlock.value = Math.PI;";
        const result = logo.safePluginExecute(code, logo, 0, 0, null);
        expect(result).toBe(Math.PI);
        expect(logo.blockList[0].value).toBe(Math.PI);
    });

    test("executes whitelisted parameter plugin pattern (E)", () => {
        logo.blockList = [{ name: "e", value: null, connections: [null] }];
        const code = "logo.blockList[blk].value = Math.E;";
        const result = logo.safePluginExecute(code, logo, 0, 0, null);
        expect(result).toBe(Math.E);
        expect(logo.blockList[0].value).toBe(Math.E);
    });

    test("executes whitelisted unit conversion pattern (degrees)", () => {
        logo.blockList = [{ name: "degrees", value: null, connections: [null, 1] }];
        logo.parseArg = jest.fn((lg, tur, cblk, parentBlk, receivedArg) => {
            expect(receivedArg).toBe("testArg");
            return Math.PI;
        });
        const code =
            "const mathBlock = globalActivity.logo.blockList[blk];" +
            "const conns = mathBlock.connections;" +
            "mathBlock.value = logo.parseArg(logo, turtle, conns[1]) * (180/Math.PI);";
        const result = logo.safePluginExecute(code, logo, 0, 0, null, "testArg");
        expect(result).toBeCloseTo(180);
        expect(logo.blockList[0].value).toBeCloseTo(180);
    });

    test("executes whitelisted unit conversion pattern (radians)", () => {
        logo.blockList = [{ name: "radians", value: null, connections: [null, 1] }];
        logo.parseArg = jest.fn(() => 180);
        const code =
            "const mathBlock = globalActivity.logo.blockList[blk];" +
            "const conns = mathBlock.connections;" +
            "mathBlock.value = logo.parseArg(logo, turtle, conns[1]) * (Math.PI/180);";
        const result = logo.safePluginExecute(code, logo, 0, 0, null);
        expect(result).toBeCloseTo(Math.PI);
        expect(logo.blockList[0].value).toBeCloseTo(Math.PI);
    });

    test("blocks arbitrary string code and emits console warning", () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const result = logo.safePluginExecute("eval('alert(1)')", logo, 0, 0, null);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("Blocked"), expect.anything());
        expect(result).toBeUndefined();
    });
});

// ─── Logo dispatchTurtleSignals ───────────────────────────────────────────────

describe("Logo dispatchTurtleSignals", () => {
    let logo;
    let mockActivity;
    let mockTurtle;

    beforeEach(() => {
        setupLogoEnv();
        mockTurtle = createMockTurtle();
        mockActivity = createMockActivity(mockTurtle);
        logo = new Logo(mockActivity);
        logo.parseArg = jest.fn(() => 5);
        logo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());
        // setcolor is not a motion block, so extendedGraphicsCounter stays 0
        logo.blockList = [null, { name: "setcolor", connections: [null, 1] }];
        mockTurtle.singer.embeddedGraphics = { 1: [1] };
    });

    afterEach(() => jest.restoreAllMocks());

    test("delegates to EmbeddedGraphicsScheduler", async () => {
        logo._graphicsScheduler.schedule = jest.fn();

        await logo.dispatchTurtleSignals(0, 1, 2, 3);

        expect(logo._graphicsScheduler.schedule).toHaveBeenCalledWith(0, 1, 2, 3);
    });

    // stepTime = Math.max(0, (beatValue - delay) * 995) / NOTEDIV; NOTEDIV=8
    test.each([
        // [beatValue, delay, expectedFactor, label]
        [1.3, 0, NOTEDIV / 16, "stepTime ~162 (> 100)"],
        [0.55, 0, NOTEDIV / 8, "stepTime ~68 (> 50, ≤ 100)"],
        [0.28, 0, NOTEDIV / 4, "stepTime ~35 (> 25, ≤ 50)"],
        [0.14, 0, NOTEDIV / 2, "stepTime ~17 (> 12.5, ≤ 25)"],
        [0.05, 0, NOTEDIV, "stepTime ~6 (≤ 12.5)"],
        [0.1, 0.5, NOTEDIV, "negative raw stepTime clamped to zero → NOTEDIV"]
    ])(
        "beatValue=%s delay=%s → dispatchFactor %s (%s)",
        async (beatValue, delay, expectedFactor) => {
            await logo.dispatchTurtleSignals(0, beatValue, 1, delay);
            expect(mockTurtle.singer.dispatchFactor).toBe(expectedFactor);
        }
    );
});

// ─── Logo timerManager ────────────────────────────────────────────────────────

describe("Logo timerManager getter and shim", () => {
    let logo;

    beforeEach(() => {
        setupLogoEnv();
        jest.useFakeTimers();
        logo = new Logo(createMockActivity());
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    test("timerManager exposes clearAll, getStats, and setGuardedTimeout", () => {
        expect(typeof logo.timerManager.clearAll).toBe("function");
        expect(typeof logo.timerManager.getStats).toBe("function");
        expect(typeof logo.timerManager.setGuardedTimeout).toBe("function");
    });

    test("clearAll returns a number", () => {
        const count = logo.timerManager.clearAll();
        expect(typeof count).toBe("number");
    });

    test("getStats returns an object with numeric active count", () => {
        const stats = logo.timerManager.getStats();
        expect(typeof stats).toBe("object");
        expect(stats).not.toBeNull();
        expect(typeof stats.active).toBe("number");
    });

    test("setGuardedTimeout fires callback when guard returns false", () => {
        const cb = jest.fn();
        logo.timerManager.setGuardedTimeout(cb, 50, () => false);
        jest.runAllTimers();
        expect(cb).toHaveBeenCalled();
    });

    test("setGuardedTimeout suppresses callback when guard returns true", () => {
        const cb = jest.fn();
        logo.timerManager.setGuardedTimeout(cb, 50, () => true);
        jest.runAllTimers();
        expect(cb).not.toHaveBeenCalled();
    });
});

// ─── Logo notation ────────────────────────────────────────────────────────────

describe("Logo updateNotation", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        mockActivity = createMockActivity();
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("delegates without split and splits across measure boundaries", () => {
        logo.notation.notationDrumStaging[0] = [];

        logo.updateNotation(["C4"], 4, 0, false, null, false);
        expect(logo.notation.doUpdateNotation).toHaveBeenCalled();

        logo.notation.doUpdateNotation.mockClear();
        logo.updateNotation(["C4"], 0.5, 0, false, null, true);
        expect(logo.notation.notationInsertTie).toHaveBeenCalledWith(0);
        expect(logo.notation.doUpdateNotation).toHaveBeenCalled();
    });

    test("finds barlines from the latest meter change", () => {
        const singer = mockActivity.turtles.ithTurtle().singer;
        logo.notation.notationDrumStaging[0] = [];
        // Three beats of 3/4, then a whole note starting on the downbeat of 4/4.
        Object.assign(singer, {
            notesPlayed: [7, 4],
            pickup: 0,
            noteValuePerBeat: 4,
            beatsPerMeasure: 4,
            meterAnchor: { wholeNotes: 0.75, measures: 1 }
        });

        logo.updateNotation(["C4"], 1, 0, false, null, true);

        expect(logo.notation.notationInsertTie).not.toHaveBeenCalled();
        expect(logo.notation.doUpdateNotation).toHaveBeenCalledTimes(1);
    });

    describe("notes longer than the rest of the measure", () => {
        const { rationalToFraction } = require("../utils/utils-logic");
        let singer;

        // Plays a note of `wholeNotes` starting at `start` and returns the staged pieces
        // (in whole notes) and the number of ties.
        const stage = (note, start, wholeNotes) => {
            singer.notesPlayed = [start + wholeNotes, 1];
            logo.updateNotation(note, 1 / wholeNotes, 0, false, null, true);
            return {
                pieces: logo.notation.doUpdateNotation.mock.calls.map(call => 1 / call[1]),
                ties: logo.notation.notationInsertTie.mock.calls.length
            };
        };

        beforeEach(() => {
            logo.deps.utils.rationalToFraction = rationalToFraction;
            logo.notation.notationDrumStaging[0] = [];
            singer = mockActivity.turtles.ithTurtle().singer;
            Object.assign(singer, { pickup: 0, meterAnchor: null });
        });

        test("splits at every barline the note crosses", () => {
            // 2/4, a whole note starting on beat 2
            Object.assign(singer, { beatsPerMeasure: 2, noteValuePerBeat: 4 });
            expect(stage(["C4"], 0.25, 1)).toEqual({ pieces: [0.25, 0.5, 0.25], ties: 2 });
        });

        test("splits after a pickup", () => {
            // 3/4 with a 1/8 pickup, a whole note from the start
            Object.assign(singer, { beatsPerMeasure: 3, noteValuePerBeat: 4, pickup: 0.125 });
            expect(stage(["C4"], 0, 1)).toEqual({ pieces: [0.125, 0.75, 0.125], ties: 2 });
        });

        test("writes one full measure per measure spanned", () => {
            // 4/4, a note of two whole notes from a downbeat
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            expect(stage(["C4"], 1, 2)).toEqual({ pieces: [1, 1], ties: 1 });
        });

        test("does not split a note that ends on the barline", () => {
            // 4/4, the last of six 1/6 notes: 1 - 1/6 leaves 0.16666666666666663,
            // a hair less than the note's 0.16666666666666666.
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], 5 / 6, 1 / 6);
            expect(pieces).toHaveLength(1);
            expect(pieces[0]).toBeCloseTo(1 / 6);
            expect(ties).toBe(0);
        });

        test("does not split the last of five 1/5 notes in 4/4", () => {
            // 1 - 4/5 leaves 0.19999999999999996, a hair less than 1/5.
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], 4 / 5, 1 / 5);
            expect(pieces).toHaveLength(1);
            expect(pieces[0]).toBeCloseTo(1 / 5);
            expect(ties).toBe(0);
        });

        test("does not tie rests", () => {
            Object.assign(singer, { beatsPerMeasure: 2, noteValuePerBeat: 4 });
            expect(stage(["R"], 0.25, 1)).toEqual({ pieces: [0.25, 0.5, 0.25], ties: 0 });
        });

        test("splits a note at up to 1000 barlines", () => {
            // 4/4, a note of 1001 whole notes from a downbeat
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], 0, 1001);
            expect(pieces).toHaveLength(1001);
            expect(ties).toBe(1000);
        });

        test("splits a note at exactly 1000 barlines despite rounding", () => {
            // A 1/11 note in a 1/11011 measure crosses 1000 barlines, but the
            // ratio rounds to 1000.0000000000001.
            Object.assign(singer, { beatsPerMeasure: 1, noteValuePerBeat: 11011 });
            const { pieces, ties } = stage(["C4"], 0, 1 / 11);
            expect(pieces).toHaveLength(1001);
            expect(ties).toBe(1000);
        });

        test("writes a note across more than 1000 barlines without splitting it", () => {
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], 0, 1002);
            expect(pieces).toHaveLength(1);
            expect(pieces[0]).toBeCloseTo(1002);
            expect(ties).toBe(0);
        });

        test.each([
            ["5/8", 5 / 8, [1 / 2, 1 / 8]],
            ["5/16", 5 / 16, [1 / 4, 1 / 16]],
            ["9/16", 9 / 16, [1 / 2, 1 / 16]],
            ["11/16", 11 / 16, [1 / 2, 3 / 16]],
            ["13/16", 13 / 16, [3 / 4, 1 / 16]],
            ["21/32", 21 / 32, [1 / 2, 1 / 8, 1 / 32]]
        ])("ties the notes that make up a length of %s", (_name, length, pieces) => {
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            expect(stage(["C4"], 0, length)).toEqual({ pieces, ties: pieces.length - 1 });
            expect(logo.notation.notationInsertDrumTie).toHaveBeenCalledTimes(pieces.length - 1);
        });

        test.each([3 / 4, 7 / 8, 3 / 8, 7 / 16, 1 / 128, 1 / 6, 1 / 20, 1 / 7])(
            "keeps a length of %d whole",
            length => {
                Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
                const { pieces, ties } = stage(["C4"], 0, length);
                expect(pieces).toHaveLength(1);
                expect(pieces[0]).toBeCloseTo(length, 10);
                expect(ties).toBe(0);
            }
        );

        test("keeps a breve whole and ties a longer note to it", () => {
            // 9/4, so neither note crosses a barline
            Object.assign(singer, { beatsPerMeasure: 9, noteValuePerBeat: 4 });
            expect(stage(["C4"], 0, 2)).toEqual({ pieces: [2], ties: 0 });
            logo.notation.doUpdateNotation.mockClear();
            expect(stage(["C4"], 0, 9 / 4)).toEqual({ pieces: [2, 1 / 4], ties: 1 });
        });

        test.each([
            ["just under two dots on a breve", 447 / 128, true],
            ["just over two dots on a breve", 449 / 128, false],
            ["5/8 with rounding noise", 5 / 8 + 1e-9, true],
            ["slightly more than 5/8", 5 / 8 + 1e-7, false]
        ])("decides whether to split a length of %s", (_name, length, isSplit) => {
            // 16/4, so the note doesn't cross a barline
            Object.assign(singer, { beatsPerMeasure: 16, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], 0, length);
            expect(pieces.length > 1).toBe(isSplit);
            expect(ties).toBe(pieces.length - 1);
            expect(pieces.reduce((sum, piece) => sum + piece, 0)).toBeCloseTo(length, 8);
        });

        test("marks every part before the last as continuing", () => {
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            stage(["C4"], 0, 21 / 32);
            const calls = logo.notation.doUpdateNotation.mock.calls;
            expect(calls.map(call => call[5])).toEqual([true, true, false]);
        });

        test("ties the notes of each part cut at a barline", () => {
            // 4/4, a note of 9/8 starting on beat 3: 1/2 before the barline and 5/8 after
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            expect(stage(["C4"], 1 / 2, 9 / 8)).toEqual({
                pieces: [1 / 2, 1 / 2, 1 / 8],
                ties: 2
            });
        });

        test.each([
            ["7/12 after two triplet eighths", 5 / 12, 7 / 12, [1 / 12, 1 / 2]],
            ["7/12 from the barline", 0, 7 / 12, [1 / 2, 1 / 12]],
            ["7/12 after a triplet quarter", 1 / 6, 7 / 12, [1 / 3, 1 / 4]],
            ["5/12 from the barline", 0, 5 / 12, [1 / 4, 1 / 6]],
            ["11/12 after a triplet eighth", 1 / 12, 11 / 12, [1 / 6, 3 / 4]],
            ["13/24 after a triplet sixteenth", 1 / 24, 13 / 24, [1 / 12, 3 / 8, 1 / 12]]
        ])("ties triplet and plain notes to write %s", (_name, start, length, expected) => {
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], start, length);
            expect(pieces).toHaveLength(expected.length);
            pieces.forEach((piece, i) => expect(piece).toBeCloseTo(expected[i], 10));
            expect(ties).toBe(expected.length - 1);
        });

        test("ties the triplet part of a note cut at a barline", () => {
            // 4/4, a whole note after a triplet quarter: 5/6 before the barline and 1/6 after
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], 1 / 6, 1);
            expect(pieces).toHaveLength(3);
            [1 / 3, 1 / 2, 1 / 6].forEach((piece, i) => expect(pieces[i]).toBeCloseTo(piece, 10));
            expect(ties).toBe(2);
        });

        test.each([
            ["the last triplet eighth of a group", 5 / 12, 1 / 12],
            ["7/12 after a quintuplet note", 1 / 5, 7 / 12]
        ])("keeps %s whole", (_name, start, length) => {
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            const { pieces, ties } = stage(["C4"], start, length);
            expect(pieces).toHaveLength(1);
            expect(pieces[0]).toBeCloseTo(length, 10);
            expect(ties).toBe(0);
        });

        test("strikes a drum once when its note is written as several rests", () => {
            Object.assign(singer, {
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                notesPlayed: [5, 8]
            });
            logo.updateNotation(["R"], 8 / 5, 0, -1, ["snare drum"]);

            const calls = logo.notation.doUpdateNotation.mock.calls;
            expect(calls.map(call => [call[0], 1 / call[1], call[4]])).toEqual([
                [["R"], 1 / 2, ["snare drum"]],
                [["R"], 1 / 8, []]
            ]);
            expect(logo.notation.notationInsertTie).not.toHaveBeenCalled();
        });

        test("ends a note once when it is cut at a barline and then tied", () => {
            // 4/4, a note of 9/8 starting on beat 3: 1/2 before the barline and 5/8 after
            Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
            stage(["C4"], 1 / 2, 9 / 8);
            const calls = logo.notation.doUpdateNotation.mock.calls;
            expect(calls.map(call => [1 / call[1], call[5]])).toEqual([
                [1 / 2, true],
                [1 / 2, true],
                [1 / 8, false]
            ]);
        });

        test.each([
            ["a barline", 1, [1 / 2, 1 / 2]],
            ["a barline and a tie", 9 / 8, [1 / 2, 1 / 2, 1 / 8]],
            ["two barlines", 7 / 4, [1 / 2, 1, 1 / 4]]
        ])("strikes a drum once when its note is cut by %s", (_name, length, pieces) => {
            Object.assign(singer, {
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                notesPlayed: [(1 / 2 + length) * 8, 8]
            });
            logo.updateNotation(["R"], 1 / length, 0, -1, ["snare drum"]);

            const calls = logo.notation.doUpdateNotation.mock.calls;
            expect(calls.map(call => 1 / call[1])).toEqual(pieces);
            expect(calls.map(call => call[4])).toEqual(
                pieces.map((_piece, i) => (i === 0 ? ["snare drum"] : []))
            );
            expect(logo.notation.notationInsertTie).not.toHaveBeenCalled();
        });

        test.each([
            ["halfway through the bar", 1 / 2, [1 / 2, 1 / 12]],
            ["after two triplet eighths", 5 / 12, [1 / 12, 1 / 2]]
        ])(
            "writes a 7/12 drum note starting %s as two tied parts that end with the last",
            (_name, start, pieces) => {
                Object.assign(singer, { beatsPerMeasure: 4, noteValuePerBeat: 4 });
                singer.notesPlayed = [start + 7 / 12, 1];
                logo.updateNotation(["C4"], 12 / 7, 0, false, ["snare drum"], true);

                const calls = logo.notation.doUpdateNotation.mock.calls;
                expect(calls.map(call => 1 / call[1])).toEqual(
                    pieces.map(p => expect.closeTo(p, 10))
                );
                expect(calls.reduce((sum, call) => sum + 1 / call[1], 0)).toBeCloseTo(7 / 12, 10);
                // The drum is on both parts and tied, so it is struck once. The first part is
                // marked as continuing: Notation puts a staccato only on the part that isn't.
                expect(calls.map(call => call[4])).toEqual([["snare drum"], ["snare drum"]]);
                expect(calls.map(call => call[5])).toEqual([true, false]);
                // Each tie joins the two parts, so it has to be staged between them.
                const [first, last] = logo.notation.doUpdateNotation.mock.invocationCallOrder;
                for (const tie of [
                    logo.notation.notationInsertTie,
                    logo.notation.notationInsertDrumTie
                ]) {
                    expect(tie.mock.calls).toEqual([[0]]);
                    expect(tie.mock.invocationCallOrder[0]).toBeGreaterThan(first);
                    expect(tie.mock.invocationCallOrder[0]).toBeLessThan(last);
                }
            }
        );

        test("does not hang on a very small meter", () => {
            // Each measure is too short to change the remaining time when subtracted.
            Object.assign(singer, { beatsPerMeasure: 1e-20, noteValuePerBeat: 4 });
            expect(stage(["C4"], 0, 0.25)).toEqual({ pieces: [0.25], ties: 0 });
        });
    });
});

describe("Logo notationMIDI", () => {
    let logo;

    beforeEach(() => {
        setupLogoEnv();
        logo = new Logo(createMockActivity());
    });

    afterEach(() => jest.restoreAllMocks());

    test("collects MIDI records without losing simultaneous drums", () => {
        logo._midiData = {};

        logo.notationMIDI(["C4", "E4"], ["kick", "snare drum"], 0.5, 0, 90, "piano", [3, 4]);
        logo.notationMIDI(
            "D4",
            null,
            0.25,
            0,
            120,
            "flute",
            [6, 8],
            { note: 30, drums: {} },
            "B♭ minor"
        );

        expect(logo._midiData[0]).toEqual([
            {
                depth: 0,
                note: ["C4", "E4"],
                duration: 0.5,
                bpm: 90,
                instrument: "piano",
                drum: ["kick", "snare drum"],
                meter: [3, 4],
                volume: undefined,
                key: undefined
            },
            {
                depth: 0,
                note: "D4",
                duration: 0.25,
                bpm: 120,
                instrument: "flute",
                drum: null,
                meter: [6, 8],
                volume: { note: 30, drums: {} },
                key: "B♭ minor"
            }
        ]);
    });

    test("records how many notes a note is inside", () => {
        logo._midiData = {};
        const { singer } = logo.turtles.ithTurtle(0);
        const depthOf = state => {
            Object.assign(singer, { tie: false, tieCarryOver: 0 }, state);
            logo.notationMIDI(["C4"], null, 4, 0, 90, "piano");
            return logo._midiData[0].at(-1).depth;
        };

        expect(depthOf({ inNoteBlock: [1] })).toBe(0);
        expect(depthOf({ inNoteBlock: [1, 2, 3] })).toBe(2);
        // The held note of a Tie, played because note 2 has another pitch.
        expect(depthOf({ inNoteBlock: [2, 1], tieCarryOver: 4 })).toBe(0);
        expect(depthOf({ inNoteBlock: [9, 1], tie: true, tieCarryOver: 4 })).toBe(1);
    });
});

describe("Logo runWithoutNotation", () => {
    let logo;

    beforeEach(() => {
        setupLogoEnv();
        const activity = createMockActivity();
        logo = new Logo(activity);
        const Notation = jest.requireActual("../notation");
        logo._notation = new Notation(activity);
        logo.notation.notationStaging = { 0: ["tie"] };
        logo.notation.notationDrumStaging = { 0: [] };
    });

    afterEach(() => jest.restoreAllMocks());

    const note = name => logo.notationMIDI([name], null, 4, 0, 90, "piano");

    test("drops what the stack notates and keeps what came before", () => {
        note("C4");

        logo.runWithoutNotation(0, () => {
            note("G4");
            logo.notation.notationSwing(0);
        });

        expect(logo._midiData[0].map(record => record.note)).toEqual([["C4"]]);
        expect(logo.notation.notationStaging[0]).toEqual(["tie"]);
    });

    test("keeps a key the stack sets, since it still plays after it", () => {
        logo.runWithoutNotation(0, () => {
            logo.notation.notationKey(0, "D", "major");
            note("F4");
        });

        expect(logo._midiData).not.toHaveProperty("0");
        expect(logo.notation.notationStaging[0]).toEqual(["tie", "key", "D", "major"]);
    });

    test("leaves the notation empty when the stack restarts the turtle", () => {
        logo.runWithoutNotation(0, () => {
            logo.notation.notationSwing(0);
            logo.notation.notationMarkup(0, "counted");
            logo.initTurtle(0);
        });

        expect(logo.notation.notationStaging[0]).toEqual([]);
        expect(logo.notation._markup[0]).toEqual([]);
    });

    test("keeps the notation when the turtle is stopped during the stack", () => {
        logo.runWithoutNotation(0, () => logo._invalidateTurtleRun(logo.turtles.ithTurtle(0)));

        expect(logo.notation.notationStaging[0]).toEqual(["tie"]);
    });

    test("puts the notation back for nested runs and for a stack that throws", () => {
        expect(() =>
            logo.runWithoutNotation(0, () => {
                note("G4");
                logo.runWithoutNotation(0, () => note("A4"));
                expect(logo._midiData[0]).toHaveLength(1);
                throw new Error("stack failed");
            })
        ).toThrow("stack failed");

        expect(logo._midiData).not.toHaveProperty("0");
        expect(logo.notation.notationStaging[0]).toEqual(["tie"]);
    });
});

// ─── Logo media ───────────────────────────────────────────────────────────────

describe("Logo initMediaDevices", () => {
    let logo;
    let mockActivity;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        mockActivity = createMockActivity();
        logo = new Logo(mockActivity);
    });

    afterEach(() => jest.restoreAllMocks());

    test("sets mic/limit on success and reports microphone errors", () => {
        const open = jest.fn();
        logo.deps.Tone = { UserMedia: jest.fn(() => ({ open })) };

        logo.initMediaDevices();
        expect(open).toHaveBeenCalled();
        expect(logo.limit).toBe(16384);
        expect(logo.mic).toBeTruthy();

        logo.deps.Tone = {
            UserMedia: jest.fn(() => ({
                open: jest.fn(() => {
                    throw new Error("no mic");
                })
            }))
        };
        logo.initMediaDevices();
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            "The microphone is not available.",
            undefined
        );
        expect(logo.mic).toBeNull();
    });

    test("reports a blocked microphone instead of leaving the rejection unhandled", async () => {
        // A denied permission rejects the promise from open(), it does not throw.
        const denied = Promise.reject(new Error("NotAllowedError: Permission denied"));
        // Keep Jest itself from failing on the rejection; the check below is
        // whether initMediaDevices handles it.
        denied.catch(() => {});
        logo.deps.Tone = { UserMedia: jest.fn(() => ({ open: jest.fn(() => denied) })) };

        logo.initMediaDevices();
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            "The microphone is not available.",
            undefined
        );
        expect(logo.mic).toBeNull();
    });

    test("keeps the newer mic when an older one is rejected after being replaced", async () => {
        let rejectFirst;
        logo.deps.Tone = {
            UserMedia: jest.fn(() => ({
                open: jest.fn(() => new Promise((resolve, reject) => (rejectFirst = reject))),
                close: jest.fn()
            }))
        };
        logo.initMediaDevices();

        const second = { open: jest.fn(), close: jest.fn() };
        logo.deps.Tone = { UserMedia: jest.fn(() => second) };
        logo.initMediaDevices();

        rejectFirst(new Error("NotAllowedError: Permission denied"));
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(logo.mic).toBe(second);
    });

    test("drops analysers connected to the previous mic", () => {
        logo.deps.Tone = { UserMedia: jest.fn(() => ({ open: jest.fn() })) };
        logo.volumeAnalyser = { connected: "old mic" };
        logo.pitchAnalyser = { connected: "old mic" };

        logo.initMediaDevices();

        expect(logo.volumeAnalyser).toBeNull();
        expect(logo.pitchAnalyser).toBeNull();
    });

    test("closes a mic that finishes opening after a newer one replaced it", async () => {
        let finishOpening;
        const firstClose = jest.fn();
        logo.deps.Tone = {
            UserMedia: jest.fn(() => ({
                open: jest.fn(() => new Promise(resolve => (finishOpening = resolve))),
                close: firstClose
            }))
        };
        logo.initMediaDevices();

        logo.deps.Tone = {
            UserMedia: jest.fn(() => ({ open: jest.fn(), close: jest.fn() }))
        };
        logo.initMediaDevices();
        firstClose.mockClear();

        finishOpening();
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(firstClose).toHaveBeenCalledTimes(1);
    });

    test("closes the previous mic stream instead of dropping the reference", () => {
        const firstClose = jest.fn();
        logo.deps.Tone = {
            UserMedia: jest.fn(() => ({ open: jest.fn(), close: firstClose }))
        };

        // Simulate a loudness/pitchness block being created a second time
        // (e.g. a second such block in the same project, or the project
        // being reloaded) while the first mic stream is still open.
        logo.initMediaDevices();
        expect(firstClose).not.toHaveBeenCalled();

        logo.deps.Tone = {
            UserMedia: jest.fn(() => ({ open: jest.fn(), close: jest.fn() }))
        };
        logo.initMediaDevices();

        expect(firstClose).toHaveBeenCalledTimes(1);
    });

    test("does not throw when the previous mic has no close method", () => {
        logo.deps.Tone = { UserMedia: jest.fn(() => ({ open: jest.fn() })) };
        logo.initMediaDevices();

        logo.deps.Tone = { UserMedia: jest.fn(() => ({ open: jest.fn() })) };
        expect(() => logo.initMediaDevices()).not.toThrow();
    });
});

describe("Logo processShow", () => {
    let logo;
    let mockActivity;
    let turtle0;

    beforeEach(() => {
        setupLogoEnv({ withFlute: true });
        turtle0 = createMockTurtle();
        mockActivity = createMockActivity(turtle0);
        logo = new Logo(mockActivity);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("handles image/url/loadFile/default branches", () => {
        logo.processShow(0, null, 100, "data:image/png;base64,AAAA");
        expect(turtle0.doShowImage).toHaveBeenCalledWith(100, "data:image/png;base64,AAAA");

        logo.processShow(0, null, 100, "https://example.com/a.png");
        expect(turtle0.doShowImage).toHaveBeenCalledWith(100, "https://example.com/a.png");

        logo.processShow(0, null, 100, "http://example.com/a.png");
        expect(turtle0.doShowImage).toHaveBeenCalledWith(100, "http://example.com/a.png");

        logo.blockList = [{ connections: [null, null, 1] }, { name: "loadFile" }];
        logo.processShow(0, 0, 55, ["file", "hello-world"]);
        expect(turtle0.doShowText).toHaveBeenCalledWith(55, "hello-world");

        logo.processShow(0, null, 20, 999);
        expect(turtle0.doShowText).toHaveBeenCalledWith(20, 999);
    });

    test("treats bare image URL prefixes as text", () => {
        const values = ["data:image", "https://", "http://", "file://"];

        for (const value of values) {
            logo.processShow(0, null, 100, value);
            expect(turtle0.doShowText).toHaveBeenCalledWith(100, value);
        }

        expect(turtle0.doShowImage).not.toHaveBeenCalled();
    });

    test("covers camera/video/file-url and missing file object branches", () => {
        const originalCameraValue = global.CAMERAVALUE;
        const originalVideoValue = global.VIDEOVALUE;
        global.CAMERAVALUE = "camera:1234567";
        global.VIDEOVALUE = "video:1234567";

        logo.processShow(0, null, 1, "camera:1234567");
        logo.processShow(0, null, 2, "video:1234567");
        logo.processShow(0, null, 3, "file://tmp/a.png");
        expect(doUseCamera.mock.calls.some(call => call[3] === false)).toBe(true);
        expect(doUseCamera.mock.calls.some(call => call[3] === true)).toBe(true);
        expect(turtle0.doShowImage).toHaveBeenCalledWith(3, "file://tmp/a.png");

        logo.blockList = [{ connections: [null, null, 1] }, { name: "loadFile" }];
        logo.processShow(0, 0, 12, null);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith("You must select a file.", undefined);

        global.CAMERAVALUE = originalCameraValue;
        global.VIDEOVALUE = originalVideoValue;
    });

    test("handles object and null arguments safely when dock 2 is unconnected or non-loadFile", () => {
        // Unconnected dock 2 (null connection) with null argument
        logo.blockList = [{ connections: [null, null, null] }];
        expect(() => logo.processShow(0, 0, 50, null)).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(50, null);

        // Unconnected dock 2 with an object/dictionary argument (including toString key)
        const sampleDict = { key: "value", toString: "override" };
        expect(() => logo.processShow(0, 0, 50, sampleDict)).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(50, sampleDict);

        // Dock 2 connected to a non-loadFile block (e.g. number or box block)
        logo.blockList = [{ connections: [null, null, 1] }, { name: "number", value: 42 }];
        expect(() => logo.processShow(0, 0, 30, [1, 2, 3])).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(30, [1, 2, 3]);

        // blk has no connections array
        logo.blockList = [{}];
        expect(() => logo.processShow(0, 0, 20, {})).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(20, {});

        // blk is null or undefined with an object/null argument
        expect(() => logo.processShow(0, null, 20, {})).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(20, {});
        expect(() => logo.processShow(0, undefined, 25, {})).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(25, {});

        // blockList itself is null/undefined
        logo.blockList = null;
        expect(() => logo.processShow(0, 0, 15, {})).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(15, {});

        // loadFile block whose value array omits index 1
        logo.blockList = [{ connections: [null, null, 1] }, { name: "loadFile" }];
        expect(() => logo.processShow(0, 0, 18, ["only-name"])).not.toThrow();
        expect(turtle0.doShowText).toHaveBeenCalledWith(18, undefined);
    });

    test("show block with missing value slot triggers NOINPUTERRORMSG without halting subsequent flow", () => {
        const afterFlow = jest.fn();
        logo.blockList = [
            {
                name: "show",
                protoblock: {
                    args: 2,
                    dockTypes: ["flow", "numberin", "anyin", "flow"],
                    flow: args => logo.processShow(0, 0, args[0], args[1])
                },
                connections: [null, 1, null, 2],
                isValueBlock: () => false,
                isArgBlock: () => false
            },
            {
                name: "number",
                value: 24,
                protoblock: { args: 0, dockTypes: ["numberout"] },
                connections: [0],
                isValueBlock: () => true,
                isArgBlock: () => true
            },
            {
                name: "after",
                protoblock: {
                    args: 0,
                    dockTypes: ["flow", "flow"],
                    flow: afterFlow
                },
                connections: [0, null],
                isValueBlock: () => false,
                isArgBlock: () => false
            }
        ];

        const timeoutSpy = jest.spyOn(global, "setTimeout").mockImplementation(fn => {
            fn();
            return 1;
        });
        try {
            expect(() => logo.runFromBlockNow(logo, 0, 0, 1, null, 0)).not.toThrow();
        } finally {
            timeoutSpy.mockRestore();
        }

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 0);
        expect(turtle0.doShowText).toHaveBeenCalledWith(24, null);
        expect(afterFlow).toHaveBeenCalledTimes(1);
    });
});
describe("Logo.processSpeak", () => {
    let logo;
    let speakMock;
    let cancelMock;
    let utterances;
    let originalHref;

    // A tiny stand-in for the Web Speech API. We capture the utterances that
    // get spoken so the assertions can look at what the browser would have said.
    function installSpeechSynthesis(voices = []) {
        utterances = [];
        speakMock = jest.fn(u => utterances.push(u));
        cancelMock = jest.fn();

        global.window.speechSynthesis = {
            speak: speakMock,
            cancel: cancelMock,
            getVoices: () => voices
        };

        // jsdom doesn't provide SpeechSynthesisUtterance, so give it a plain
        // constructor that just records the text.
        global.SpeechSynthesisUtterance = function (text) {
            this.text = text;
            this.lang = "";
            this.voice = null;
            this.rate = null;
            this.pitch = null;
            this.volume = null;
            this.onerror = null;
        };
    }

    // jsdom's navigator.language is read-only, so reassigning global.navigator
    // does nothing. Redefine the property instead.
    function setLanguage(lang) {
        Object.defineProperty(global.navigator, "language", {
            value: lang,
            configurable: true
        });
    }

    // Switch the neural voice on and hand back the fake engine it will use.
    function enableKokoro() {
        const engine = { speak: jest.fn(), cancel: jest.fn() };
        global.window.KokoroSpeech = function () {
            return engine;
        };
        window.localStorage.setItem("kokoroSpeech", "on");
        return engine;
    }

    function enableKokoroFromURL() {
        const engine = { speak: jest.fn(), cancel: jest.fn() };
        global.window.KokoroSpeech = function (options) {
            engine.onProgress = options.onProgress;
            return engine;
        };
        window.history.pushState({}, "", "/?kokoro=true");
        return engine;
    }

    beforeEach(() => {
        setupLogoEnv();
        logo = new Logo(createMockActivity());
        setLanguage("en-US");
        originalHref = window.location.href;
    });

    afterEach(() => {
        window.history.replaceState({}, "", originalHref);
        window.localStorage.removeItem("kokoroSpeech");
        delete global.window.KokoroSpeech;
        delete global.window.speechSynthesis;
        delete global.SpeechSynthesisUtterance;
        jest.restoreAllMocks();
    });

    describe("with the built-in browser voice, the default", () => {
        test("speaks the given text through the synthesizer", () => {
            installSpeechSynthesis();
            logo.processSpeak("hello world");
            expect(speakMock).toHaveBeenCalledTimes(1);
            expect(utterances[0].text).toBe("hello world");
        });

        test("queues consecutive phrases instead of cutting the first one off", () => {
            installSpeechSynthesis();
            logo.processSpeak("first");
            logo.processSpeak("second");
            // Two Speak blocks in a row should both be heard, in order, so
            // nothing is cancelled between them.
            expect(cancelMock).not.toHaveBeenCalled();
            expect(speakMock).toHaveBeenCalledTimes(2);
            expect(utterances.map(u => u.text)).toEqual(["first", "second"]);
        });

        test("clears queued speech when Stop is pressed", () => {
            installSpeechSynthesis();
            logo.processSpeak("left over from the last run");
            expect(cancelMock).not.toHaveBeenCalled();

            logo.doStopTurtles();

            expect(cancelMock).toHaveBeenCalledTimes(1);
        });

        test("cancels speech before waiting for the performance tracker", () => {
            installSpeechSynthesis();
            logo.processSpeak("left over from the last run");
            const requirejsSpy = jest.fn();
            const originalRequirejs = global.requirejs;
            const savedTracker = global.performanceTracker;
            global.requirejs = requirejsSpy;
            delete global.performanceTracker;
            window.history.pushState({}, "", "/?performance=true");

            try {
                logo.runLogoCommands(null, null);

                expect(cancelMock).toHaveBeenCalledTimes(1);
                expect(requirejsSpy).toHaveBeenCalledWith(
                    ["utils/performanceTracker"],
                    expect.any(Function),
                    expect.any(Function)
                );
            } finally {
                global.requirejs = originalRequirejs;
                global.performanceTracker = savedTracker;
            }
        });

        test("cancelling speech is safe when the API is unavailable", () => {
            expect(() => logo._cancelSpeech()).not.toThrow();
        });

        test("ignores empty or whitespace-only text", () => {
            installSpeechSynthesis();
            logo.processSpeak("");
            logo.processSpeak("   ");
            expect(speakMock).not.toHaveBeenCalled();
        });

        test("coerces non-string input to a string", () => {
            installSpeechSynthesis();
            logo.processSpeak(42);
            expect(utterances[0].text).toBe("42");
        });

        test("does nothing and does not throw when the API is unavailable", () => {
            // No speechSynthesis on window at all.
            expect(() => logo.processSpeak("hello")).not.toThrow();
        });

        test("prefers a voice matching the current locale", () => {
            installSpeechSynthesis([
                { lang: "en-US", name: "US English" },
                { lang: "hi-IN", name: "Hindi India" }
            ]);
            setLanguage("hi-IN");
            logo.processSpeak("नमस्ते");
            expect(utterances[0].voice.name).toBe("Hindi India");
            expect(utterances[0].lang).toBe("hi-IN");
        });

        test("falls back to a same-language voice when the region differs", () => {
            installSpeechSynthesis([
                { lang: "en-US", name: "US English" },
                { lang: "es-MX", name: "Spanish Mexico" }
            ]);
            setLanguage("es-ES");
            logo.processSpeak("hola");
            expect(utterances[0].voice.name).toBe("Spanish Mexico");
        });

        test("lets the browser choose when no voices are loaded yet", () => {
            installSpeechSynthesis([]); // empty, as on Chrome's first call
            logo.processSpeak("hello");
            expect(utterances[0].voice).toBeNull();
            expect(utterances[0].lang).toBe("en-US");
        });
    });

    describe("with the neural voice switched on", () => {
        test("sends the phrase to Kokoro instead of the browser", () => {
            installSpeechSynthesis();
            const engine = enableKokoro();

            logo.processSpeak("hello world");

            expect(engine.speak).toHaveBeenCalledWith("hello world");
            expect(speakMock).not.toHaveBeenCalled();
        });

        test("enables Kokoro for the current page with a URL flag", () => {
            installSpeechSynthesis();
            const engine = enableKokoroFromURL();

            logo.processSpeak("hello world");

            expect(engine.speak).toHaveBeenCalledWith("hello world");
            expect(speakMock).not.toHaveBeenCalled();
            expect(window.localStorage.getItem("kokoroSpeech")).toBeNull();
        });

        test("shows Kokoro model-loading progress in the Music Blocks popup", () => {
            installSpeechSynthesis();
            const engine = enableKokoroFromURL();
            const textMsg = jest.spyOn(logo.deps, "textMsg");
            const originalTranslate = global._;
            const translate = jest.fn(message =>
                message === "Downloading Kokoro voice: %s"
                    ? "Descargando la voz de Kokoro: %s"
                    : message
            );
            global._ = translate;

            try {
                logo.processSpeak("hello world");
                engine.onProgress({ progress: 42 });

                expect(translate).toHaveBeenCalledWith("Downloading Kokoro voice: %s");
                expect(textMsg).toHaveBeenCalledWith("Descargando la voz de Kokoro: 42%");
            } finally {
                global._ = originalTranslate;
            }
        });

        test("is off unless it has been explicitly switched on", () => {
            installSpeechSynthesis();
            const engine = { speak: jest.fn(), cancel: jest.fn() };
            global.window.KokoroSpeech = function () {
                return engine;
            };
            // No "kokoroSpeech" entry in localStorage: nothing should be
            // downloaded, so the browser voice does the talking.
            logo.processSpeak("hello world");

            expect(engine.speak).not.toHaveBeenCalled();
            expect(speakMock).toHaveBeenCalledTimes(1);
        });

        test("builds the engine once and reuses it", () => {
            const engine = enableKokoro();
            logo.processSpeak("first");
            logo.processSpeak("second");
            expect(engine.speak.mock.calls.map(c => c[0])).toEqual(["first", "second"]);
        });

        test("falls back to the browser voice if the engine isn't loaded", () => {
            installSpeechSynthesis();
            window.localStorage.setItem("kokoroSpeech", "on");
            // Switched on, but js/kokoro-speech.js never loaded.
            logo.processSpeak("hello world");
            expect(speakMock).toHaveBeenCalledTimes(1);
        });

        test("cancelling stops both engines", () => {
            installSpeechSynthesis();
            const engine = enableKokoro();
            logo.processSpeak("something");

            logo._cancelSpeech();

            expect(engine.cancel).toHaveBeenCalledTimes(1);
            expect(cancelMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("flow halt and queue unwinding on ret signal", () => {
        test("unwinds action queue back to queueStart and cancels downstream blocks", () => {
            const executed = [];
            const returnBlock = {
                ...makeFlowBlock("return", [null, null, true]),
                connections: [null, null, 1]
            };
            const forwardBlock = {
                ...makeFlowBlock("forward"),
                connections: [0, null, null]
            };
            forwardBlock.protoblock.flow = jest.fn(() => {
                executed.push("forward");
            });

            logo.blockList = [returnBlock, forwardBlock];
            logo.runFromBlockNow(logo, 0, 0, 1, null, 0);

            expect(executed).not.toContain("forward");
            expect(logo.turtles.ithTurtle(0).queue).toEqual([]);
            expect(logo.turtles.ithTurtle(0).running).toBe(false);
        });

        test("preserves and executes caller continuation after action returns", () => {
            const executed = [];
            const doBlock = {
                ...makeFlowBlock("do", [1, 1]),
                connections: [null, null, 2]
            };
            const returnBlock = {
                ...makeFlowBlock("return", [null, null, true]),
                connections: [1, null, 3]
            };
            const printBlock = {
                ...makeFlowBlock("print"),
                connections: [0, null, null]
            };
            printBlock.protoblock.flow = jest.fn(() => {
                executed.push("print");
            });
            const forwardBlock = {
                ...makeFlowBlock("forward"),
                connections: [1, null, null]
            };
            forwardBlock.protoblock.flow = jest.fn(() => {
                executed.push("forward");
            });

            logo.blockList = [doBlock, returnBlock, printBlock, forwardBlock];
            logo.runFromBlockNow(logo, 0, 0, 1, null, 0);

            expect(executed).toEqual(["print"]);
            expect(logo.turtles.ithTurtle(0).running).toBe(false);
        });

        test("preserves caller continuation below nonzero queueStart boundary", () => {
            const returnBlock = {
                ...makeFlowBlock("return", [null, null, true]),
                connections: [null, null, 2]
            };
            const continuationBlock = makeFlowBlock("continuation");
            const forwardBlock = {
                ...makeFlowBlock("forward"),
                connections: [0, null, null]
            };
            logo.blockList = [returnBlock, continuationBlock, forwardBlock];
            const tur = logo.turtles.ithTurtle(0);
            tur.queue = [new Queue(1, 1, null, null)];

            logo.runFromBlockNow(logo, 0, 0, 1, null, 1);

            expect(forwardBlock.protoblock.flow).not.toHaveBeenCalled();
            expect(tur.queue).toEqual([new Queue(1, 1, null, null)]);
        });

        test("dispatches endOfClampSignals when unwinding queued blocks on return", () => {
            const returnBlock = {
                ...makeFlowBlock("return", [null, null, true]),
                connections: [null, null, 1]
            };
            const clampBlock = {
                ...makeFlowBlock("note"),
                connections: [0, null, null]
            };
            logo.blockList = [returnBlock, clampBlock];
            const tur = logo.turtles.ithTurtle(0);
            tur.endOfClampSignals[1] = ["restore_volume_signal"];
            logo.stage = { dispatchEvent: jest.fn() };

            logo.runFromBlockNow(logo, 0, 0, 1, null, 0);

            expect(logo.stage.dispatchEvent).toHaveBeenCalledWith("restore_volume_signal");
            expect(tur.queue).toEqual([]);
        });

        test("ends only the inner run of a clamp when a recursive action returns", () => {
            const order = [];
            const returnBlock = {
                ...makeFlowBlock("return", [null, null, true]),
                connections: [null, null, 1]
            };
            const afterClamp = { ...makeFlowBlock("hidden"), connections: [0, null] };
            const callerBlock = makeFlowBlock("caller");
            callerBlock.protoblock.flow = () => order.push("caller goes on") && [];
            logo.blockList = [returnBlock, afterClamp, callerBlock];
            const tur = logo.turtles.ithTurtle(0);
            tur.queue = [new Queue(2, 1, null, null)];
            tur.actionBoundaries = [1];
            // Block 5 runs twice, so both runs end at block 1.
            tur.endOfClampSignals[1] = ["_vibrato_0_5_1", "_vibrato_0_5_2"];
            tur.listeners = {
                _vibrato_0_5_1: Object.assign(jest.fn(), { clampBlock: 5 }),
                _vibrato_0_5_2: Object.assign(jest.fn(), { clampBlock: 5 })
            };
            logo.stage = { dispatchEvent: name => order.push(name) };

            logo.runFromBlockNow(logo, 0, 0, 1, null, 0);

            // The outer run ends later, when the program does.
            expect(order).toEqual(["_vibrato_0_5_2", "caller goes on", "_vibrato_0_5_1"]);
        });
    });
});
