require("../turtle");
const Turtle = global.Turtle;
// Mock all external dependencies
global.importMembers = jest.fn();
global.escapeHTML = require("../utils/utils-logic").escapeHTML;
const defaultSingerState = () => ({
    attack: [],
    decay: [],
    sustain: [],
    release: [],
    scalarTransposition: 0,
    scalarTranspositionValues: [],
    transposition: 0,
    transpositionValues: [],
    register: 0,
    beatFactor: 1,
    dotCount: 0,
    noteBeat: {},
    noteValue: {},
    oscList: {},
    noteDrums: {},
    notePitches: {},
    noteOctaves: {},
    noteCents: {},
    noteHertz: {},
    noteBeatValues: {},
    embeddedGraphics: {},
    lastNotePlayed: null,
    previousNotePlayed: null,
    noteStatus: null,
    noteDirection: 0,
    pitchNumberOffset: 39,
    currentOctave: 4,
    inHarmonic: [],
    partials: [],
    inNeighbor: [],
    neighborStepPitch: [],
    neighborNoteValue: [],
    inDefineMode: false,
    defineMode: [],
    notesPlayed: [0, 1],
    whichNoteToCount: 1,
    movable: false,
    bpm: [],
    previousTurtleTime: 0,
    turtleTime: 0,
    pushedNote: false,
    duplicateFactor: 1,
    skipFactor: 1,
    skipIndex: 0,
    instrumentNames: [global.DEFAULTVOICE || "electronic synth"],
    inCrescendo: [],
    crescendoDelta: [],
    crescendoInitialVolume: {},
    intervals: [],
    semitoneIntervals: [],
    staccato: [],
    glide: [],
    glideOverride: 0,
    swing: [],
    swingTarget: [],
    swingCarryOver: 0,
    tie: false,
    tieNotePitches: [],
    tieNoteExtras: [],
    tieCarryOver: 0,
    tieFirstDrums: [],
    drift: 0,
    maxLagCorrectionRatio: 0.25,
    drumStyle: [],
    voices: [],
    backward: [],
    vibratoIntensity: [],
    vibratoRate: [],
    distortionAmount: [],
    tremoloFrequency: [],
    tremoloDepth: [],
    rate: [],
    octaves: [],
    baseFrequency: [],
    chorusRate: [],
    delayTime: [],
    chorusDepth: [],
    neighborArgNote1: [],
    neighborArgNote2: [],
    neighborArgBeat: [],
    neighborArgCurrentBeat: [],
    inNoteBlock: [],
    multipleVoices: false,
    invertList: [],
    beatList: [],
    factorList: [],
    keySignature: "C major",
    pitchDrumTable: {},
    defaultStrongBeats: false,
    pickup: 0,
    beatsPerMeasure: 4,
    noteValuePerBeat: 4,
    currentBeat: 0,
    currentMeasure: 0,
    justCounting: [],
    justMeasuring: [],
    firstPitch: [],
    lastPitch: [],
    suppressOutput: false,
    dispatchFactor: 1,
    runningFromEvent: false
});

global.Singer = jest.fn().mockImplementation(() => {
    const instance = defaultSingerState();
    instance.reset = jest.fn(function (suppressOutput = false) {
        Object.assign(this, defaultSingerState());
        this.suppressOutput = suppressOutput;
    });
    instance.killAllVoices = jest.fn();
    return instance;
});

global.Painter = jest.fn().mockImplementation(() => {
    const instance = {
        cp1x: 0,
        cp1y: 100,
        cp2x: 100,
        cp2y: 100
    };
    instance.reset = jest.fn(function () {
        this.cp1x = 0;
        this.cp1y = 100;
        this.cp2x = 100;
        this.cp2y = 100;
    });
    return instance;
});
global.delayExecution = jest.fn();
global.DEFAULTVOICE = "electronic synth";
global.DEFAULTVOLUME = 50;

describe("Turtle", () => {
    let turtle;
    let mockActivity;

    beforeEach(() => {
        mockActivity = { refreshCanvas: jest.fn() };
        turtle = new Turtle(mockActivity, 0, "turtle1", {}, null);
    });

    describe("component ownership", () => {
        test("gives each turtle independent Singer and Painter instances", () => {
            const secondTurtle = new Turtle(mockActivity, 1, "turtle2", {}, null);

            expect(turtle.singer).not.toBe(secondTurtle.singer);
            expect(turtle.painter).not.toBe(secondTurtle.painter);

            turtle.singer.currentOctave = 7;
            turtle.painter.cp1x = 42;

            expect(secondTurtle.singer.currentOctave).toBe(4);
            expect(secondTurtle.painter.cp1x).toBe(0);
        });
    });

    describe("blinking()", () => {
        it("should return false when _blinkFinished is true", () => {
            turtle._blinkFinished = true;
            expect(turtle.blinking()).toBe(false);
        });

        it("should return true when _blinkFinished is false", () => {
            turtle._blinkFinished = false;
            expect(turtle.blinking()).toBe(true);
        });
    });

    describe("doWait()", () => {
        it("should set _waitTime in milliseconds", () => {
            turtle.doWait(2);
            expect(turtle._waitTime).toBe(2000);
        });

        it("should handle decimal seconds", () => {
            turtle.doWait(0.5);
            expect(turtle._waitTime).toBe(500);
        });

        it("should handle string input by converting to number", () => {
            turtle.doWait("3");
            expect(turtle._waitTime).toBe(3000);
        });

        it("should set _waitTime to 0 when called with 0", () => {
            turtle.doWait(0);
            expect(turtle._waitTime).toBe(0);
        });
    });

    describe("initTurtle()", () => {
        it("should reset _waitTime to 0", () => {
            turtle.doWait(5);
            turtle.initTurtle(false);
            expect(turtle._waitTime).toBe(0);
        });

        it("should reset embeddedGraphicsPending to 0 and bump embeddedGraphicsGeneration", () => {
            turtle.embeddedGraphicsPending = 2;
            const generationBefore = turtle.embeddedGraphicsGeneration;
            turtle.initTurtle(false);
            expect(turtle.embeddedGraphicsPending).toBe(0);
            expect(turtle.embeddedGraphicsGeneration).toBe(generationBefore + 1);
        });

        it("should set inSetTimbre to false", () => {
            turtle.inSetTimbre = true;
            turtle.initTurtle(false);
            expect(turtle.inSetTimbre).toBe(false);
        });

        it("should reset representative Singer state groups", () => {
            turtle.singer.currentOctave = 7;
            turtle.singer.beatFactor = 3;
            turtle.singer.instrumentNames = ["piano"];
            turtle.singer.vibratoRate = [12];
            turtle.singer.transposition = 4;
            turtle.singer.intervals = [2];
            turtle.singer.swing = [0.5];
            turtle.singer.staccato = [0.25];
            turtle.singer.tie = true;
            turtle.singer.justCounting = [1];

            turtle.initTurtle(false);

            expect(turtle.singer.currentOctave).toBe(4);
            expect(turtle.singer.beatFactor).toBe(1);
            expect(turtle.singer.instrumentNames).toEqual([DEFAULTVOICE]);
            expect(turtle.singer.vibratoRate).toEqual([]);
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.intervals).toEqual([]);
            expect(turtle.singer.swing).toEqual([]);
            expect(turtle.singer.staccato).toEqual([]);
            expect(turtle.singer.tie).toBe(false);
            expect(turtle.singer.justCounting).toEqual([]);
        });

        it("should reset Painter control-point state", () => {
            turtle.painter.cp1x = 42;
            turtle.painter.cp1y = 43;
            turtle.painter.cp2x = 44;
            turtle.painter.cp2y = 45;

            turtle.initTurtle(false);

            expect(turtle.painter.cp1x).toBe(0);
            expect(turtle.painter.cp1y).toBe(100);
            expect(turtle.painter.cp2x).toBe(100);
            expect(turtle.painter.cp2y).toBe(100);
        });

        it("should reset singer.scalarTransposition to 0", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.scalarTransposition).toBe(0);
        });

        it("should reset singer.register to 0", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.register).toBe(0);
        });

        it("should reset singer.beatFactor to 1", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.beatFactor).toBe(1);
        });

        it("should set singer.keySignature to C major", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.keySignature).toBe("C major");
        });

        it("should set singer.beatsPerMeasure to 4", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.beatsPerMeasure).toBe(4);
        });

        it("should set singer.noteValuePerBeat to 4", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.noteValuePerBeat).toBe(4);
        });

        it("should set singer.currentOctave to 4", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.currentOctave).toBe(4);
        });

        it("should set singer.suppressOutput to the passed argument", () => {
            turtle.initTurtle(true);
            expect(turtle.singer.suppressOutput).toBe(true);
        });

        it("should set singer.suppressOutput to false when passed false", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.suppressOutput).toBe(false);
        });

        it("should initialize singer.notesPlayed to [0, 1]", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.notesPlayed).toEqual([0, 1]);
        });

        it("should reset singer.tie to false", () => {
            turtle.singer.tie = true;
            turtle.initTurtle(false);
            expect(turtle.singer.tie).toBe(false);
        });

        it("should reset singer.transposition to 0", () => {
            turtle.initTurtle(false);
            expect(turtle.singer.transposition).toBe(0);
        });

        it("should initialize endOfClampSignals as empty object", () => {
            turtle.initTurtle(false);
            expect(turtle.endOfClampSignals).toEqual({});
        });

        it("should initialize butNotThese as empty object", () => {
            turtle.initTurtle(false);
            expect(turtle.butNotThese).toEqual({});
        });

        it("should delegate to painter.reset() and singer.reset(suppressOutput)", () => {
            turtle.initTurtle(true);
            expect(turtle.painter.reset).toHaveBeenCalled();
            expect(turtle.singer.reset).toHaveBeenCalledWith(true);
        });

        it("should invoke singer.killAllVoices() and clean up pending unhighlight timers and delayTimeout", () => {
            turtle.delayTimeout = 999;
            const clearTimeoutSpy = jest.fn();
            turtle.activity = {
                logo: {
                    _timerManager: {
                        clearTimeout: clearTimeoutSpy
                    }
                }
            };
            turtle.singer._unhighlightTimers = { blk1: 101, blk2: 102 };

            turtle.initTurtle(false);

            expect(turtle.singer.killAllVoices).toHaveBeenCalled();
            expect(clearTimeoutSpy).toHaveBeenCalledWith(999);
            expect(clearTimeoutSpy).toHaveBeenCalledWith(101);
            expect(clearTimeoutSpy).toHaveBeenCalledWith(102);
            expect(turtle.delayTimeout).toBeNull();
            expect(turtle.singer._unhighlightTimers).toEqual({});
        });
    });

    describe("Cache Management (_createCache & updateCache)", () => {
        beforeEach(() => {
            global.retryWithBackoff = jest.fn(async ({ check, onSuccess, onRetry }) => {
                const res = check ? check() : true;
                if (onRetry) onRetry(0);
                if (onSuccess) await onSuccess(res);
                return res;
            });
        });

        it("_createCache should get bounds and cache container", async () => {
            const mockBounds = { x: 5, y: 15, width: 80, height: 80 };
            turtle.container = {
                getBounds: jest.fn().mockReturnValue(mockBounds),
                cache: jest.fn()
            };

            turtle.activity = { turtleBlocksScale: 2 };

            await turtle._createCache();

            expect(turtle.bounds).toEqual(mockBounds);
            expect(turtle.container.cache).toHaveBeenCalledWith(5, 15, 80, 80, 2);
        });

        it("updateCache should update container cache and refresh canvas", async () => {
            turtle.bounds = { x: 0, y: 0, width: 100, height: 100 };
            turtle.container = {
                bitmapCache: {},
                updateCache: jest.fn()
            };

            await turtle.updateCache();

            expect(turtle.container.updateCache).toHaveBeenCalled();
            expect(mockActivity.refreshCanvas).toHaveBeenCalled();
        });
    });
});

// ---------------------------------------------------------------------------
// stopBlink
//
// The guard is what makes this worth pinning. It runs only when a blink is
// pending or unfinished, and a turtle that is not blinking must be left alone
// rather than have its container forced visible.
// ---------------------------------------------------------------------------

describe("Turtle stopBlink()", () => {
    let turtle;
    let mockActivity;

    afterEach(() => {
        jest.useRealTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    beforeEach(() => {
        mockActivity = { refreshCanvas: jest.fn() };
        turtle = new Turtle(mockActivity, 0, "turtle1", {}, null);
        turtle.container = { visible: false };
    });

    it("restores visibility and finishes the blink when one is pending", () => {
        turtle._blinkTimeout = 1234;
        turtle._blinkFinished = false;

        turtle.stopBlink();

        expect(turtle._blinkTimeout).toBeNull();
        expect(turtle.container.visible).toBe(true);
        expect(turtle._blinkFinished).toBe(true);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
    });

    it("runs when the blink is unfinished even with no pending timeout", () => {
        turtle._blinkTimeout = null;
        turtle._blinkFinished = false;

        turtle.stopBlink();

        expect(turtle._blinkFinished).toBe(true);
        expect(turtle.container.visible).toBe(true);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
    });

    it("clears the pending timeout so a queued blink cannot fire later", () => {
        const clearSpy = jest.spyOn(global, "clearTimeout");
        turtle._blinkTimeout = 4321;
        turtle._blinkFinished = false;

        turtle.stopBlink();

        expect(clearSpy).toHaveBeenCalledWith(4321);
        clearSpy.mockRestore();
    });

    it("cancels a blink started by blink() before its visibility callback runs", () => {
        jest.useFakeTimers();
        turtle.listeners = {};

        turtle.blink(16, 50);
        turtle.stopBlink();
        jest.advanceTimersByTime(100);

        expect(turtle._blinkFinished).toBe(true);
        expect(turtle.container.visible).toBe(true);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(2);
    });

    it("registers and cancels blink timers through the Logo timer manager", () => {
        jest.useFakeTimers();
        const timerManager = {
            setTimeout: jest.fn((callback, delay) => setTimeout(callback, delay)),
            clearTimeout: jest.fn(id => clearTimeout(id))
        };
        mockActivity.logo = { _timerManager: timerManager };
        turtle.listeners = {};

        turtle.blink(16, 50);
        const blinkTimeout = turtle._blinkTimeout;
        turtle.stopBlink();
        jest.advanceTimersByTime(100);

        expect(timerManager.setTimeout).toHaveBeenCalledWith(expect.any(Function), 100);
        expect(timerManager.clearTimeout).toHaveBeenCalledWith(blinkTimeout);
        expect(turtle.container.visible).toBe(true);
    });

    it("restores visibility when a blink completes normally", () => {
        jest.useFakeTimers();
        turtle.listeners = {};

        turtle.blink(16, 50);
        jest.advanceTimersByTime(100);

        expect(turtle._blinkTimeout).toBeNull();
        expect(turtle._blinkFinished).toBe(true);
        expect(turtle.container.visible).toBe(true);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(2);
    });

    it("shows the turtle after the Logo timer manager clears all timers (Stop)", () => {
        jest.useFakeTimers();
        const ManagedTimer = require("../utils/ManagedTimer");
        const timers = new ManagedTimer();
        mockActivity.logo = { _timerManager: timers };
        turtle.listeners = {};

        turtle.blink(16, 50);
        jest.advanceTimersByTime(40);
        timers.clearAll(); // what Stop does: the blink's "show again" timer never runs

        expect(turtle.container.visible).toBe(false);
        expect(turtle.blinking()).toBe(true);

        turtle.stopBlink(); // what markAllAsStopped() now calls for every turtle

        expect(turtle.container.visible).toBe(true);
        expect(turtle.blinking()).toBe(false);
        expect(turtle._blinkTimeout).toBeNull();
    });
    it("leaves a turtle that is not blinking untouched", () => {
        turtle._blinkTimeout = null;
        turtle._blinkFinished = true;

        turtle.stopBlink();

        // The container stays hidden. Forcing it visible here would reveal a
        // turtle the caller had deliberately hidden.
        expect(turtle.container.visible).toBe(false);
        expect(mockActivity.refreshCanvas).not.toHaveBeenCalled();
    });

    it("is safe to call twice, refreshing the canvas only for the first call", () => {
        turtle._blinkTimeout = 99;
        turtle._blinkFinished = false;

        turtle.stopBlink();
        turtle.stopBlink();

        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
        expect(turtle._blinkTimeout).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// Accessors
//
// Every one of these is a named door onto a private field, and callers across
// the codebase reach the turtle only through them. A setter wired to the wrong
// field would silently drop writes, so each pair is checked by writing through
// the setter and reading both the getter and the field behind it.
// ---------------------------------------------------------------------------

describe("Turtle accessors", () => {
    let turtle;

    beforeEach(() => {
        turtle = new Turtle({ refreshCanvas: jest.fn() }, 0, "turtle1", {}, null);
    });

    describe("read and write pairs", () => {
        it.each([
            ["startBlock", "_startBlock", { name: "start" }],
            ["queue", "_queue", [{ blk: 1 }]],
            ["parentFlowQueue", "_parentFlowQueue", [7]],
            ["unhighlightQueue", "_unhighlightQueue", [8]],
            ["parameterQueue", "_parameterQueue", [9]],
            ["actionBoundaries", "_actionBoundaries", [0]],
            ["listeners", "_listeners", { CursorOver0: () => {} }],
            ["media", "_media", [{ type: "gif" }]],
            ["x", "_x", 42],
            ["y", "_y", -17],
            ["running", "_running", true],
            ["inTrash", "_trash", true],
            ["container", "_container", { x: 1, y: 2 }],
            ["bitmap", "_bitmap", { scaleX: 1 }],
            ["imageContainer", "_imageContainer", { children: [] }],
            ["penstrokes", "_penstrokes", { image: null }],
            ["skinChanged", "_skinChanged", true],
            ["orientation", "_orientation", 90]
        ])("%s writes to %s and reads the same value back", (accessor, field, value) => {
            turtle[accessor] = value;

            expect(turtle[field]).toBe(value);
            expect(turtle[accessor]).toBe(value);
        });

        it("inTrash is backed by _trash, not by a field of its own name", () => {
            turtle.inTrash = true;

            // The accessor and the field deliberately differ in name here, so
            // a rename on either side has to keep this mapping.
            expect(turtle._trash).toBe(true);
            expect(turtle._inTrash).toBeUndefined();
        });

        it.each([
            ["x", 0],
            ["y", 0],
            ["orientation", 0]
        ])("%s accepts zero rather than treating it as unset", (accessor, zero) => {
            turtle[accessor] = 5;
            turtle[accessor] = zero;

            expect(turtle[accessor]).toBe(0);
        });

        it("x and y hold negative coordinates, since the canvas origin is centred", () => {
            turtle.x = -250;
            turtle.y = -125;

            expect(turtle.x).toBe(-250);
            expect(turtle.y).toBe(-125);
        });

        it("running and skinChanged keep false rather than falling back to a default", () => {
            turtle.running = true;
            turtle.running = false;
            turtle.skinChanged = true;
            turtle.skinChanged = false;

            expect(turtle.running).toBe(false);
            expect(turtle.skinChanged).toBe(false);
        });

        it("queue accepts an empty array, which is how a finished turtle is left", () => {
            turtle.queue = [{ blk: 1 }];
            turtle.queue = [];

            expect(turtle.queue).toEqual([]);
        });

        it("container accepts null, which is how a turtle is torn down", () => {
            turtle.container = { x: 0 };
            turtle.container = null;

            expect(turtle.container).toBeNull();
        });
    });

    describe("read only accessors", () => {
        it.each([
            ["waitTime", "_waitTime", 1500],
            ["id", "_id", 3],
            ["name", "_name", "Mr. Mouse"],
            ["turtles", "_turtles", { scale: 2 }],
            ["decorationBitmap", "_decorationBitmap", { name: "decoration" }],
            ["canvas", "_canvas", { width: 1200 }],
            ["ctx", "_ctx", { fillStyle: "#000" }]
        ])("%s reports what is held in %s", (accessor, field, value) => {
            turtle[field] = value;

            expect(turtle[accessor]).toBe(value);
        });

        it("id reports 0 rather than treating the first turtle as unset", () => {
            turtle._id = 0;

            expect(turtle.id).toBe(0);
        });

        it("waitTime reflects a wait set through doWait", () => {
            turtle.doWait(2);

            expect(turtle.waitTime).toBe(2000);
        });
    });
});

// ---------------------------------------------------------------------------
// Turtle.TurtleModel
//
// Constructed directly. The Turtle constructor folds the model in through
// importMembers, which is mocked in this file, so the model's own defaults are
// only observable on a real instance of it.
// ---------------------------------------------------------------------------

describe("Turtle.TurtleModel", () => {
    let activity;
    let turtles;

    beforeEach(() => {
        activity = { refreshCanvas: jest.fn() };
        turtles = { getIndexOfTurtle: jest.fn(() => 4) };
    });

    describe("constructor", () => {
        it("keeps the identity it is handed", () => {
            const startBlock = { name: "start" };
            const model = new Turtle.TurtleModel(activity, 2, "Mr. Mouse", turtles, startBlock);

            expect(model.activity).toBe(activity);
            expect(model._id).toBe(2);
            expect(model._name).toBe("Mr. Mouse");
            expect(model._turtles).toBe(turtles);
            expect(model._startBlock).toBe(startBlock);
        });

        it("starts every queue empty rather than undefined", () => {
            const model = new Turtle.TurtleModel(activity, 0, "t", turtles, null);

            expect(model._queue).toEqual([]);
            expect(model._parentFlowQueue).toEqual([]);
            expect(model._unhighlightQueue).toEqual([]);
            expect(model._parameterQueue).toEqual([]);
            expect(model._actionBoundaries).toEqual([]);
            expect(model._media).toEqual([]);
        });

        it("starts at the origin, stopped, and out of the trash", () => {
            const model = new Turtle.TurtleModel(activity, 0, "t", turtles, null);

            expect(model._x).toBe(0);
            expect(model._y).toBe(0);
            expect(model._running).toBe(false);
            expect(model._trash).toBe(false);
        });

        it("starts the signal and listener maps empty", () => {
            const model = new Turtle.TurtleModel(activity, 0, "t", turtles, null);

            expect(model._listeners).toEqual({});
            expect(model.endOfClampSignals).toEqual({});
            expect(model.butNotThese).toEqual({});
            expect(model.delayTimeout).toBeNull();
            expect(model.delayParameters).toEqual({});
        });

        it("gives each turtle its own queues rather than a shared array", () => {
            const first = new Turtle.TurtleModel(activity, 0, "a", turtles, null);
            const second = new Turtle.TurtleModel(activity, 1, "b", turtles, null);

            first._queue.push({ blk: 1 });

            expect(second._queue).toEqual([]);
        });
    });

    describe("rename", () => {
        /**
         * Builds a start block shaped the way rename expects to find one.
         * @returns {Object} A start block with the fields rename writes to.
         */
        function makeStartBlock() {
            return {
                overrideName: "",
                collapseText: { text: "" },
                value: null,
                regenerateArtwork: jest.fn()
            };
        }

        it("carries the new name onto the start block label", () => {
            const startBlock = makeStartBlock();
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, startBlock);

            model.rename("Mr. Mouse");

            expect(model._name).toBe("Mr. Mouse");
            expect(startBlock.overrideName).toBe("Mr. Mouse");
            expect(startBlock.collapseText.text).toBe("Mr. Mouse");
        });

        it("redraws the block and stamps its position in the turtle list", () => {
            const startBlock = makeStartBlock();
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, startBlock);

            model.rename("Mr. Mouse");

            expect(startBlock.regenerateArtwork).toHaveBeenCalledWith(false);
            expect(turtles.getIndexOfTurtle).toHaveBeenCalledWith(model);
            expect(startBlock.value).toBe(4);
        });

        it("renames a turtle that has no start block without throwing", () => {
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, null);

            expect(() => model.rename("Mr. Mouse")).not.toThrow();
            expect(model._name).toBe("Mr. Mouse");
            expect(turtles.getIndexOfTurtle).not.toHaveBeenCalled();
        });

        it("treats an undefined start block the same as a missing one", () => {
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, undefined);

            model.rename("Mr. Mouse");

            expect(model._name).toBe("Mr. Mouse");
            expect(turtles.getIndexOfTurtle).not.toHaveBeenCalled();
        });

        it("accepts an empty name, which clears the label rather than keeping the old one", () => {
            const startBlock = makeStartBlock();
            startBlock.overrideName = "old";
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, startBlock);

            model.rename("");

            expect(model._name).toBe("");
            expect(startBlock.overrideName).toBe("");
            expect(startBlock.collapseText.text).toBe("");
        });

        it("renames without throwing when start block has not been collapsed (collapseText is null)", () => {
            const startBlock = {
                overrideName: "",
                collapseText: null,
                value: null,
                regenerateArtwork: jest.fn()
            };
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, startBlock);

            expect(() => model.rename("Mr. Mouse")).not.toThrow();
            expect(model._name).toBe("Mr. Mouse");
            expect(startBlock.overrideName).toBe("Mr. Mouse");
            expect(startBlock.collapseText).toBeNull();
            expect(startBlock.regenerateArtwork).toHaveBeenCalledWith(false);
            expect(startBlock.value).toBe(4);
        });

        it("renames without throwing when start block collapseText is undefined", () => {
            const startBlock = {
                overrideName: "",
                value: null,
                regenerateArtwork: jest.fn()
            };
            const model = new Turtle.TurtleModel(activity, 0, "old", turtles, startBlock);

            expect(() => model.rename("Mr. Mouse")).not.toThrow();
            expect(model._name).toBe("Mr. Mouse");
            expect(startBlock.overrideName).toBe("Mr. Mouse");
            expect(startBlock.collapseText).toBeUndefined();
        });
    });
});

// ---------------------------------------------------------------------------
// Turtle.TurtleView
//
// Constructed directly, for the same reason as the model. The view reaches the
// turtle through members that importMembers folds in, so those are assigned on
// the instance here: on a real turtle they arrive the same way, as plain
// properties rather than as anything the view defines itself.
// ---------------------------------------------------------------------------

describe("Turtle.TurtleView", () => {
    let ctxStub;
    let canvasStub;
    let getElementByIdSpy;
    let images;

    beforeEach(() => {
        ctxStub = { fillStyle: "#000", clearRect: jest.fn() };
        canvasStub = { width: 1200, height: 900, getContext: jest.fn(() => ctxStub) };
        getElementByIdSpy = jest
            .spyOn(document, "getElementById")
            .mockImplementation(id => (id === "overlayCanvas" ? canvasStub : null));

        // Nothing loads in jsdom, so every Image is recorded and its onload is
        // fired by hand once the code under test has attached one.
        images = [];
        // Deliberately not square, so a width used where a height belongs
        // shows up as a wrong number rather than passing unnoticed.
        global.Image = function Image() {
            this.width = 55;
            this.height = 40;
            this.src = "";
            this.onload = null;
            images.push(this);
        };

        global.createjs = {
            Bitmap: function Bitmap(source) {
                this.source = source;
                this.x = 0;
                this.y = 0;
                this.regX = 0;
                this.regY = 0;
                this.scaleX = 1;
                this.scaleY = 1;
                this.scale = 1;
                this.rotation = 0;
                this.name = "";
                this.cursor = "";
                this.clone = jest.fn(() => new global.createjs.Bitmap(source));
            },
            Text: function Text(text, font, color) {
                this.text = text;
                this.font = font;
                this.color = color;
                this.x = 0;
                this.y = 0;
                this.rotation = 0;
                this.textAlign = "";
                this.textBaseline = "";
                // Ten pixels a character is enough to make wrapping decidable.
                this.getMeasuredWidth = () => this.text.length * 10;
                this.getMeasuredHeight = () => 20;
            },
            Shape: function Shape() {
                this.x = 0;
                this.y = 0;
                this.graphics = {
                    beginFill: jest.fn(function () {
                        return this;
                    }),
                    drawRect: jest.fn(function () {
                        return this;
                    })
                };
            }
        };

        global.base64Encode = jest.fn(data => "encoded:" + data);
        window.btoa = jest.fn(s => "b64(" + s + ")");
    });

    afterEach(() => {
        getElementByIdSpy.mockRestore();
    });

    /**
     * Builds a view with the members importMembers would have supplied.
     * @returns {Object} A TurtleView ready to draw.
     */
    function makeView() {
        const view = new Turtle.TurtleView();
        view.activity = { refreshCanvas: jest.fn(), gifAnimator: null };
        view.container = {
            x: 100,
            y: 50,
            hitArea: null,
            addChild: jest.fn(),
            removeChild: jest.fn(),
            uncache: jest.fn(),
            cache: jest.fn(),
            getBounds: jest.fn(() => ({ x: -30, y: -30, width: 60, height: 60 }))
        };
        view.orientation = 0;
        view._media = [];
        view._startBlock = null;
        view._createCache = jest.fn();
        view.painter = { font: "sans-serif", canvasColor: "#f00", svgOutput: "" };
        view.turtles = { scale: 1, stage: { canvas: canvasStub, addChild: jest.fn() } };
        return view;
    }

    /**
     * Builds a start block shaped the way the view expects to decorate one.
     * @returns {Object} A start block with a container and proto scale.
     */
    function makeStartBlock() {
        return {
            width: 200,
            protoblock: { scale: 2 },
            container: { addChild: jest.fn(), removeChild: jest.fn() },
            updateCache: jest.fn()
        };
    }

    describe("constructor", () => {
        it("starts with no artwork attached", () => {
            const view = new Turtle.TurtleView();

            expect(view._decorationBitmap).toBeNull();
            expect(view._container).toBeNull();
            expect(view._bitmap).toBeNull();
            expect(view._imageContainer).toBeNull();
            expect(view._penstrokes).toBeNull();
        });

        it("starts unrotated, unskinned, and at the documented base scale", () => {
            const view = new Turtle.TurtleView();

            expect(view._orientation).toBe(0);
            expect(view._skinChanged).toBe(false);
            expect(view._decorationBaseScale).toBe(0.5);
        });

        it("takes its drawing context from the overlay canvas", () => {
            const view = new Turtle.TurtleView();

            expect(getElementByIdSpy).toHaveBeenCalledWith("overlayCanvas");
            expect(view._canvas).toBe(canvasStub);
            expect(canvasStub.getContext).toHaveBeenCalledWith("2d");
            expect(view._ctx).toBe(ctxStub);
        });
    });

    describe("resizeDecoration", () => {
        it("places and scales the decoration from the block width and scale", () => {
            const view = makeView();
            view._decorationBitmap = new createjs.Bitmap("shell.png");

            view.resizeDecoration(2, 200);

            // x = width - (30 * scale) / 2, y = (20 * scale) / 2
            expect(view._decorationBitmap.x).toBe(170);
            expect(view._decorationBitmap.y).toBe(20);
        });

        it("keeps the three scale fields in step, since createjs reads all of them", () => {
            const view = makeView();
            view._decorationBitmap = new createjs.Bitmap("shell.png");

            view.resizeDecoration(2, 200);

            // (baseScale * scale) / 2, with the default base scale of 0.5
            expect(view._decorationBitmap.scaleX).toBe(0.5);
            expect(view._decorationBitmap.scaleY).toBe(0.5);
            expect(view._decorationBitmap.scale).toBe(0.5);
        });

        it("uses the base scale a shell image left behind rather than the default", () => {
            const view = makeView();
            view._decorationBitmap = new createjs.Bitmap("shell.png");
            view._decorationBaseScale = 0.25;

            view.resizeDecoration(2, 200);

            expect(view._decorationBitmap.scaleX).toBe(0.25);
        });

        it("collapses the decoration to nothing at a scale of zero", () => {
            const view = makeView();
            view._decorationBitmap = new createjs.Bitmap("shell.png");

            view.resizeDecoration(0, 100);

            expect(view._decorationBitmap.x).toBe(100);
            expect(view._decorationBitmap.y).toBe(0);
            expect(view._decorationBitmap.scale).toBe(0);
        });

        it("safely returns without error when _decorationBitmap is null or undefined (e.g. drum start blocks)", () => {
            const view = makeView();
            view._decorationBitmap = null;

            expect(() => {
                view.resizeDecoration(2, 200);
            }).not.toThrow();

            view._decorationBitmap = undefined;
            expect(() => {
                view.resizeDecoration(1.5, 150);
            }).not.toThrow();
        });
    });

    describe("_updateMediaPositions", () => {
        it("moves static images onto the turtle and turns them with it", () => {
            const view = makeView();
            const bitmap = new createjs.Bitmap("photo.png");
            view._media = [bitmap];
            view.container.x = 120;
            view.container.y = -40;
            view.orientation = 90;

            view._updateMediaPositions();

            expect(bitmap.x).toBe(120);
            expect(bitmap.y).toBe(-40);
            expect(bitmap.rotation).toBe(90);
        });

        it("hands gif positions to the animator instead of moving them directly", () => {
            const view = makeView();
            view.activity.gifAnimator = { updatePosition: jest.fn() };
            view._media = [{ type: "gif", id: "gif-1" }];
            view.container.x = 10;
            view.container.y = 20;
            view.orientation = 45;

            view._updateMediaPositions();

            expect(view.activity.gifAnimator.updatePosition).toHaveBeenCalledWith(
                "gif-1",
                10,
                20,
                45
            );
        });

        it("leaves gifs alone when no animator is present", () => {
            const view = makeView();
            view.activity.gifAnimator = null;
            const gif = { type: "gif", id: "gif-1" };
            view._media = [gif];

            expect(() => view._updateMediaPositions()).not.toThrow();
            expect(gif.x).toBeUndefined();
        });

        it("moves the images in a mixed list and leaves the rest untouched", () => {
            const view = makeView();
            view.activity.gifAnimator = { updatePosition: jest.fn() };
            const bitmap = new createjs.Bitmap("photo.png");
            const text = new createjs.Text("hello", "12px sans-serif", "#000");
            view._media = [bitmap, { type: "gif", id: "g" }, text];
            view.container.x = 7;

            view._updateMediaPositions();

            expect(bitmap.x).toBe(7);
            expect(view.activity.gifAnimator.updatePosition).toHaveBeenCalledTimes(1);
            // Text is repositioned when it is drawn, not by this pass.
            expect(text.x).toBe(0);
        });

        it("does nothing when there is no media list at all", () => {
            const view = makeView();
            view._media = null;

            expect(() => view._updateMediaPositions()).not.toThrow();
        });

        it("does nothing for an empty media list", () => {
            const view = makeView();
            view._media = [];
            view.activity.gifAnimator = { updatePosition: jest.fn() };

            view._updateMediaPositions();

            expect(view.activity.gifAnimator.updatePosition).not.toHaveBeenCalled();
        });
    });

    describe("doTurtleShell", () => {
        it("ignores a null image rather than starting a load", () => {
            const view = makeView();

            view.doTurtleShell(55, null);

            expect(images).toHaveLength(0);
        });

        it("starts loading the image it was given", () => {
            const view = makeView();

            view.doTurtleShell(55, "shell.png");

            expect(images).toHaveLength(1);
            expect(images[0].src).toBe("shell.png");
        });

        it("swaps the old bitmap for the new one once the image loads", () => {
            const view = makeView();
            const previous = new createjs.Bitmap("old.png");
            view._bitmap = previous;

            view.doTurtleShell(55, "shell.png");
            images[0].onload();

            expect(view.container.removeChild).toHaveBeenCalledWith(previous);
            expect(view._bitmap).not.toBe(previous);
            expect(view.container.addChild).toHaveBeenCalledWith(view._bitmap);
        });

        it("does not let an older shell request replace the latest shell", () => {
            const view = makeView();
            view._bitmap = new createjs.Bitmap("old.png");

            view.doTurtleShell(55, "older-shell.png");
            view.doTurtleShell(55, "newer-shell.png");
            images[1].onload();
            const latestBitmap = view._bitmap;
            view.container.removeChild.mockClear();

            images[0].onload();

            expect(view._bitmap).toBe(latestBitmap);
            expect(view.container.removeChild).not.toHaveBeenCalledWith(latestBitmap);
        });

        it("scales the shell to the requested size and centres it on the turtle", () => {
            const view = makeView();
            view.orientation = 30;

            view.doTurtleShell(110, "shell.png");
            images[0].onload();

            // Image is 55 wide, so a 110 shell is scaled by two.
            expect(view._bitmap.scaleX).toBe(2);
            expect(view._bitmap.scaleY).toBe(2);
            expect(view._bitmap.scale).toBe(2);
            // Registration is half the image, and the image is 55 by 40, so
            // these must not agree with each other.
            expect(view._bitmap.regX).toBe(27.5);
            expect(view._bitmap.regY).toBe(20);
            expect(view._bitmap.x).toBe(0);
            expect(view._bitmap.y).toBe(0);
            expect(view._bitmap.rotation).toBe(30);
        });

        it("accepts the size as a string, as a block argument arrives", () => {
            const view = makeView();

            view.doTurtleShell("110", "shell.png");
            images[0].onload();

            expect(view._bitmap.scaleX).toBe(2);
        });

        it("marks the skin as changed and recaches against the new bounds", () => {
            const view = makeView();
            view.activity.turtleBlocksScale = 2;

            view.doTurtleShell(55, "shell.png");
            images[0].onload();

            expect(view._skinChanged).toBe(true);
            expect(view.container.uncache).toHaveBeenCalled();
            expect(view.container.cache).toHaveBeenCalledWith(-30, -30, 60, 60, 2);
        });

        it("rebuilds the hit area to match the new bounds", () => {
            const view = makeView();

            view.doTurtleShell(55, "shell.png");
            images[0].onload();

            expect(view.container.hitArea).not.toBeNull();
            expect(view.container.hitArea.x).toBe(-30);
            expect(view.container.hitArea.y).toBe(-30);
            expect(view.container.hitArea.graphics.drawRect).toHaveBeenCalledWith(0, 0, 60, 60);
        });

        it("adds a decoration to the start block and records its base scale", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;

            view.doTurtleShell(55, "shell.png");
            images[0].onload();

            expect(startBlock.container.addChild).toHaveBeenCalledWith(view._decorationBitmap);
            expect(view._decorationBitmap.name).toBe("decoration");
            // 27.5 / image width of 55
            expect(view._decorationBaseScale).toBe(0.5);
            // scaleY is driven by the height instead, so the two differ.
            expect(view._decorationBitmap.scaleX).toBe(0.5);
            expect(view._decorationBitmap.scaleY).toBe(0.6875);
            expect(startBlock.updateCache).toHaveBeenCalled();
        });

        it("removes the previous decoration before adding the replacement", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;
            const previous = new createjs.Bitmap("old.png");
            view._decorationBitmap = previous;

            view.doTurtleShell(55, "shell.png");
            images[0].onload();

            expect(startBlock.container.removeChild).toHaveBeenCalledWith(previous);
            expect(view._decorationBitmap).not.toBe(previous);
        });

        it("skips the decoration entirely when there is no start block", () => {
            const view = makeView();
            view._startBlock = null;

            view.doTurtleShell(55, "shell.png");
            images[0].onload();

            expect(view._decorationBitmap).toBeNull();
            expect(view.activity.refreshCanvas).toHaveBeenCalled();
        });
    });

    describe("doShowText", () => {
        it("ignores null text rather than drawing an empty label", () => {
            const view = makeView();

            view.doShowText(20, null);

            expect(view.turtles.stage.addChild).not.toHaveBeenCalled();
            expect(view._media).toEqual([]);
        });

        it("draws the text on the stage and keeps it for later clearing", () => {
            const view = makeView();

            view.doShowText(20, "hi");

            expect(view.turtles.stage.addChild).toHaveBeenCalledTimes(1);
            expect(view._media).toHaveLength(1);
            expect(view._media[0].text).toBe("hi");
            expect(view.activity.refreshCanvas).toHaveBeenCalled();
        });

        it("builds the font from the size and the painter font", () => {
            const view = makeView();

            view.doShowText(24, "hi");

            expect(view._media[0].font).toBe("24px sans-serif");
            expect(view._media[0].color).toBe("#f00");
        });

        it("places the text at the turtle and turns it to match", () => {
            const view = makeView();
            view.container.x = 60;
            view.container.y = 25;
            view.orientation = 15;

            view.doShowText(20, "hi");

            expect(view._media[0].x).toBe(60);
            expect(view._media[0].y).toBe(25);
            expect(view._media[0].rotation).toBe(15);
        });

        it("turns a number into text rather than dropping it", () => {
            const view = makeView();

            view.doShowText(20, 42);

            expect(view._media).toHaveLength(1);
            expect(view._media[0].text).toBe("42");
        });

        it("draws each escaped newline as its own line, stacked downwards", () => {
            const view = makeView();

            view.doShowText(20, "one\\ntwo");

            expect(view._media).toHaveLength(2);
            expect(view._media[0].text).toBe("one");
            expect(view._media[1].text).toBe("two");
            expect(view._media[1].y).toBeGreaterThan(view._media[0].y);
        });

        it("wraps a line that will not fit the remaining canvas width", () => {
            const view = makeView();
            view.container.x = 0;
            view.turtles.stage.canvas = { width: 100 };

            // Eighty characters at ten pixels each cannot fit in the 80 that
            // remain once the twenty pixel margin is taken off.
            view.doShowText(20, "x".repeat(80));

            expect(view._media.length).toBeGreaterThan(1);
        });

        it("does not wrap rotated text, since the width no longer applies", () => {
            const view = makeView();
            view.container.x = 0;
            view.orientation = 45;
            view.turtles.stage.canvas = { width: 100 };

            view.doShowText(20, "x".repeat(80));

            expect(view._media).toHaveLength(1);
        });

        it("emits an svg text element carrying the scaled position and size", () => {
            const view = makeView();
            view.turtles.scale = 2;
            view.container.x = 30;
            view.container.y = 10;

            view.doShowText(20, "hi");

            expect(view.painter.svgOutput).toContain('x="60"');
            expect(view.painter.svgOutput).toContain('font-size = "40"');
            expect(view.painter.svgOutput).toContain(">hi</text>");
        });

        it.each([45, 90, 180, -90])(
            "exports text heading %s around its scaled canvas position",
            heading => {
                const view = makeView();
                view.orientation = heading;
                view.container.x = 30;
                view.container.y = 10;
                view.turtles.scale = 2;

                view.doShowText(24, "Hello");

                const svg = new DOMParser().parseFromString(
                    '<svg xmlns="http://www.w3.org/2000/svg">' + view.painter.svgOutput + "</svg>",
                    "image/svg+xml"
                );
                expect(svg.querySelector("parsererror")).toBeNull();
                expect(view._media[0].rotation).toBe(heading);
                expect(svg.querySelector("text").getAttribute("transform")).toBe(
                    `rotate(${heading}, 60, 20)`
                );
            }
        );

        it("leaves unrotated text without an additional transform", () => {
            const view = makeView();
            view.orientation = 0;

            view.doShowText(24, "Hello");

            expect(view.painter.svgOutput).not.toContain("transform=");
        });

        it("preserves each label's heading and pivot when headings change", () => {
            const view = makeView();
            view.orientation = 90;
            view.container.x = 30;
            view.container.y = 10;
            view.doShowText(24, "first");
            view.orientation = -45;
            view.container.x = 90;
            view.container.y = 40;
            view.doShowText(24, "second");

            expect(view.painter.svgOutput).toContain('transform="rotate(90, 30, 10)"');
            expect(view.painter.svgOutput).toContain('transform="rotate(-45, 90, 40)"');
        });

        it("rotates each line around the same position used on the canvas", () => {
            const view = makeView();
            view.orientation = 90;
            view.turtles.scale = 2;

            view.doShowText(24, "one\\ntwo");

            expect(view._media).toHaveLength(2);
            for (const text of view._media) {
                expect(view.painter.svgOutput).toContain(
                    `transform="rotate(90, ${text.x * 2}, ${text.y * 2})"`
                );
            }
        });

        it("escapes the text and font so the svg stays well formed", () => {
            const view = makeView();
            view.painter.font = 'Tom "&" Jerry';

            view.doShowText(20, "Tom & Jerry <3");

            expect(view._media[0].text).toBe("Tom & Jerry <3");
            const doc = new DOMParser().parseFromString(
                '<svg xmlns="http://www.w3.org/2000/svg">' + view.painter.svgOutput + "</svg>",
                "image/svg+xml"
            );
            expect(doc.querySelector("parsererror")).toBeNull();
            const text = doc.querySelector("text");
            expect(text.textContent).toBe("Tom & Jerry <3");
            expect(text.getAttribute("font-family")).toBe('Tom "&" Jerry');
        });

        it("draws an empty string as a single empty line", () => {
            const view = makeView();

            view.doShowText(20, "");

            expect(view._media).toHaveLength(1);
            expect(view._media[0].text).toBe("");
        });

        it("advances the artwork revision so a cached thumbnail is invalidated", () => {
            const view = makeView();
            view.activity.artworkRevision = 0;

            view.doShowText(20, "hi");

            expect(view.activity.artworkRevision).toBe(1);
        });

        it("does not advance the artwork revision when there is no text to draw", () => {
            const view = makeView();
            view.activity.artworkRevision = 0;

            view.doShowText(20, null);

            expect(view.activity.artworkRevision).toBe(0);
        });

        it("safely converts a dictionary defining a toString key and allows execution to continue", () => {
            const view = makeView();
            const dictWithToString = { toString: "not-a-function", key: "value" };

            expect(() => view.doShowText(20, dictWithToString)).not.toThrow();
            expect(() => view.doShowText(20, "after")).not.toThrow();

            expect(view._media).toHaveLength(2);
            expect(view._media[0].text).toBe("[object Object]");
            expect(view._media[1].text).toBe("after");
        });

        it("safely handles null-prototype dictionaries and arrays whose elements override toString", () => {
            const view = makeView();
            const nullProto = Object.create(null);
            nullProto.toString = null;

            expect(() => view.doShowText(20, nullProto)).not.toThrow();
            expect(() => view.doShowText(20, [1, { toString: "bad" }])).not.toThrow();

            expect(view._media).toHaveLength(2);
            expect(view._media[0].text).toBe("[object Object]");
            expect(view._media[1].text).toBe("[object Array]");
        });

        it("ignores undefined text and null/object size without throwing", () => {
            const view = makeView();
            view.activity.artworkRevision = 0;

            expect(() => view.doShowText(20, undefined)).not.toThrow();
            expect(() => view.doShowText(null, "hi")).not.toThrow();
            expect(() => view.doShowText({ toString: "bad" }, "hi")).not.toThrow();

            expect(view.turtles.stage.addChild).not.toHaveBeenCalled();
            expect(view._media).toEqual([]);
            expect(view.activity.artworkRevision).toBe(0);
        });
    });

    describe("doShowImage", () => {
        /**
         * Extends a view with the members doShowImage reaches for.
         * @param {Object} view - view returned by makeView
         * @returns {Object} The same view, ready to show an image.
         */
        function withImageMembers(view) {
            view.imageContainer = { addChild: jest.fn() };
            view._activeGifId = null;
            view._ctx = {
                save: jest.fn(),
                restore: jest.fn(),
                translate: jest.fn(),
                rotate: jest.fn(),
                clearRect: jest.fn()
            };
            return view;
        }

        it("ignores a null image rather than starting a load", async () => {
            const view = withImageMembers(makeView());

            await view.doShowImage(55, null);

            expect(images).toHaveLength(0);
            expect(view._media).toEqual([]);
        });

        it("draws a static image onto the turtle at the requested size", async () => {
            const view = withImageMembers(makeView());
            view.container.x = 80;
            view.container.y = 20;
            view.orientation = 15;

            await view.doShowImage(110, "photo.png");
            images[0].onload();

            const bitmap = view._media[0];
            expect(view.imageContainer.addChild).toHaveBeenCalledWith(bitmap);
            expect(bitmap.scaleX).toBe(2);
            expect(bitmap.scaleY).toBe(2);
            expect(bitmap.x).toBe(80);
            expect(bitmap.y).toBe(20);
            expect(bitmap.regX).toBe(27.5);
            expect(bitmap.regY).toBe(20);
            expect(bitmap.rotation).toBe(15);
            expect(view.activity.refreshCanvas).toHaveBeenCalled();
        });

        it("shows an error and displays a fallback image when image loading fails", async () => {
            const view = withImageMembers(makeView());
            view.activity.errorMsg = jest.fn();

            await view.doShowImage(110, "broken-image.png");

            images[0].onerror();

            expect(images).toHaveLength(2);
            expect(images[1].src).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);

            const fallbackSvg = decodeURIComponent(images[1].src.split(",")[1]);
            expect(fallbackSvg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
            expect(fallbackSvg).toContain('stroke="#d32f2f"');

            images[1].onload();

            expect(view.activity.errorMsg).toHaveBeenCalledWith("Failed to load image");

            expect(view.imageContainer.addChild).toHaveBeenCalledTimes(1);
            expect(view._media).toHaveLength(1);
            expect(view._media[0].source).toBe(images[1]);

            expect(view._media[0].scaleX).toBe(2);
            expect(view._media[0].scaleY).toBe(2);
            expect(view._media[0].x).toBe(view.container.x);
            expect(view._media[0].y).toBe(view.container.y);
        });

        it("does not display a stale fallback image after a new image request", async () => {
            const view = withImageMembers(makeView());
            view.activity.errorMsg = jest.fn();

            await view.doShowImage(110, "broken-image.png");

            images[0].onerror();

            expect(images).toHaveLength(2);

            await view.doShowImage(110, "new-image.png");

            expect(images).toHaveLength(3);

            images[2].onload();

            images[1].onload();

            expect(view.imageContainer.addChild).toHaveBeenCalledTimes(1);
            expect(view._media).toHaveLength(1);
            expect(view._media[0].source).toBe(images[2]);
        });

        it("ignores a failed image request after a newer image request starts", async () => {
            const view = withImageMembers(makeView());
            view.activity.errorMsg = jest.fn();

            await view.doShowImage(110, "old-broken-image.png");

            await view.doShowImage(110, "new-image.png");

            images[0].onerror();

            expect(images).toHaveLength(2);
            expect(view.activity.errorMsg).not.toHaveBeenCalled();

            images[1].onload();

            expect(view.imageContainer.addChild).toHaveBeenCalledTimes(1);
            expect(view._media).toHaveLength(1);
            expect(view._media[0].source).toBe(images[1]);
        });

        it("hands an animated gif to the animator instead of drawing a bitmap", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => "gif-7"),
                stopAnimation: jest.fn()
            };
            view.container.x = 30;
            view.container.y = 40;
            view.orientation = 90;

            await view.doShowImage(64, "dance.gif");

            expect(view.activity.gifAnimator.createAnimation).toHaveBeenCalledWith(
                "dance.gif",
                view._canvas,
                30,
                40,
                64,
                64,
                90,
                expect.any(Function)
            );
            expect(view._activeGifId).toBe("gif-7");
            expect(view._media[0]).toMatchObject({ type: "gif", id: "gif-7" });
            // No static bitmap is loaded once the animator takes the frame.
            expect(images).toHaveLength(0);
        });

        it("repositions a gif after its decoder finishes loading if the turtle moved", async () => {
            const view = withImageMembers(makeView());
            let resolveAnimation;
            const gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(
                    () =>
                        new Promise(resolve => {
                            resolveAnimation = resolve;
                        })
                ),
                stopAnimation: jest.fn()
            };
            view.activity.gifAnimator = gifAnimator;
            view.container.x = 30;
            view.container.y = 40;
            view.orientation = 90;

            const pending = view.doShowImage(64, "dance.gif");
            view.container.x = 75;
            view.container.y = 95;
            view.orientation = 135;
            resolveAnimation("gif-8");
            await pending;

            expect(gifAnimator.updatePosition).toHaveBeenCalledTimes(1);
            expect(gifAnimator.updatePosition).toHaveBeenCalledWith("gif-8", 75, 95, 135);
        });

        it("gives the recorded gif a stop handle that reaches the animator", async () => {
            const view = withImageMembers(makeView());
            const gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => "gif-7"),
                stopAnimation: jest.fn()
            };
            view.activity.gifAnimator = gifAnimator;

            await view.doShowImage(64, "dance.gif");
            view._media[0].stop();

            expect(gifAnimator.stopAnimation).toHaveBeenCalledWith("gif-7");
        });

        it("stops the previous gif without clearing other overlay content", async () => {
            const view = withImageMembers(makeView());
            view._activeGifId = "gif-old";
            view.container.x = 12;
            view.container.y = 34;
            view.orientation = 180;
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => false),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(),
                stopAnimation: jest.fn()
            };

            await view.doShowImage(55, "photo.png");

            expect(view.activity.gifAnimator.stopAnimation).toHaveBeenCalledWith("gif-old");
            expect(view._ctx.clearRect).not.toHaveBeenCalled();
            expect(view._activeGifId).toBeNull();
        });

        it("does not wipe the canvas when no gif is active", async () => {
            const view = withImageMembers(makeView());
            view._activeGifId = null;

            await view.doShowImage(55, "photo.png");

            expect(view._ctx.clearRect).not.toHaveBeenCalled();
        });

        it("falls back to a static bitmap when the gif turns out to be single frame", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                // A null id is how the animator reports a one frame gif.
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => null),
                stopAnimation: jest.fn()
            };

            await view.doShowImage(55, "still.gif");
            images[0].onload();

            expect(view._activeGifId).toBeNull();
            expect(view.imageContainer.addChild).toHaveBeenCalled();
            expect(view._media[0].source).toBe(images[0]);
        });

        it("falls back to a static bitmap when the animator throws", async () => {
            const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => {
                    throw new Error("decode failed");
                }),
                stopAnimation: jest.fn()
            };

            await view.doShowImage(55, "broken.gif");
            images[0].onload();

            expect(warn).toHaveBeenCalled();
            expect(view.imageContainer.addChild).toHaveBeenCalled();
            expect(view._media).toHaveLength(1);
            warn.mockRestore();
        });

        it("treats a non-gif as a static image without asking the animator to animate", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => false),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(),
                stopAnimation: jest.fn()
            };

            await view.doShowImage(55, "photo.png");

            expect(view.activity.gifAnimator.isAnimatedGIF).toHaveBeenCalledWith("photo.png");
            expect(view.activity.gifAnimator.createAnimation).not.toHaveBeenCalled();
            expect(images).toHaveLength(1);
        });

        it("loads a static image when there is no animator at all", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = null;

            await view.doShowImage(55, "photo.png");

            expect(images).toHaveLength(1);
            expect(images[0].src).toBe("photo.png");
        });

        it("accepts the size as a string, as a block argument arrives", async () => {
            const view = withImageMembers(makeView());

            await view.doShowImage("110", "photo.png");
            images[0].onload();

            expect(view._media[0].scaleX).toBe(2);
        });

        it("drops the replaced gif's own record from _media instead of leaving it behind", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => "gif-new"),
                stopAnimation: jest.fn()
            };
            // A previous gif is active and already has its bookkeeping record,
            // the way a real prior doShowImage() call would have left it.
            view._activeGifId = "gif-old";
            view._media = [{ type: "gif", id: "gif-old", stop: jest.fn() }];

            await view.doShowImage(64, "dance.gif");

            expect(view._media).toHaveLength(1);
            expect(view._media[0]).toMatchObject({ type: "gif", id: "gif-new" });
        });

        it("keeps exactly one gif record in _media across a run of replacements", async () => {
            // A forever loop re-triggering "show image" on an animated gif with
            // no "clear" in between -- a natural sprite-animation pattern, and
            // the scenario from the reported leak (musicblocks#8770).
            const view = withImageMembers(makeView());
            let nextId = 0;
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => `gif-${nextId++}`),
                stopAnimation: jest.fn()
            };

            for (let i = 0; i < 5; i++) {
                await view.doShowImage(64, "sprite.gif");
            }

            expect(view.activity.gifAnimator.stopAnimation).toHaveBeenCalledTimes(4);
            expect(view._media).toHaveLength(1);
            expect(view._media[0]).toMatchObject({ type: "gif", id: "gif-4" });
        });

        it("drops the old gif's record from _media even when the replacement is a static image", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => false),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(),
                stopAnimation: jest.fn()
            };
            view._activeGifId = "gif-old";
            view._media = [{ type: "gif", id: "gif-old", stop: jest.fn() }];

            await view.doShowImage(55, "photo.png");
            images[0].onload();

            // Only the new static bitmap should remain; the dead gif record
            // must not survive a switch away from gifs either.
            expect(view._media).toHaveLength(1);
            expect(view._media[0].source).toBe(images[0]);
        });

        it("leaves other media entries alone when clearing the replaced gif's record", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(async () => "gif-new"),
                stopAnimation: jest.fn()
            };
            const staticBitmap = { source: "unrelated.png" };
            view._activeGifId = "gif-old";
            view._media = [staticBitmap, { type: "gif", id: "gif-old", stop: jest.fn() }];

            await view.doShowImage(64, "dance.gif");

            expect(view._media).toHaveLength(2);
            expect(view._media[0]).toBe(staticBitmap);
            expect(view._media[1]).toMatchObject({ type: "gif", id: "gif-new" });
        });

        it("stops its own gif and skips registering it when a newer request already won", async () => {
            const view = withImageMembers(makeView());
            let resolveFirst;
            const gifAnimator = {
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest
                    .fn()
                    .mockImplementationOnce(
                        () =>
                            new Promise(resolve => {
                                resolveFirst = resolve;
                            })
                    )
                    .mockImplementationOnce(async () => "gif-second"),
                stopAnimation: jest.fn()
            };
            view.activity.gifAnimator = gifAnimator;

            const firstCall = view.doShowImage(64, "first.gif");
            await view.doShowImage(64, "second.gif");
            resolveFirst("gif-first");
            await firstCall;

            expect(gifAnimator.stopAnimation).toHaveBeenCalledWith("gif-first");
            expect(view._activeGifId).toBe("gif-second");
            expect(view._media).toHaveLength(1);
            expect(view._media[0]).toMatchObject({ type: "gif", id: "gif-second" });
        });

        it("ignores a stale static image load once a newer request has already loaded", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = null;

            await view.doShowImage(55, "first.png");
            const firstImage = images[0];
            await view.doShowImage(60, "second.png");
            const secondImage = images[1];

            secondImage.onload();
            firstImage.onload();

            expect(view._media).toHaveLength(1);
            expect(view._media[0].source).toBe(secondImage);
        });

        it("ignores a pending static image after its request is invalidated", async () => {
            const view = withImageMembers(makeView());
            view.activity.gifAnimator = null;

            await view.doShowImage(55, "pending.png");
            const pendingImage = images[0];

            view._imageRequestId++;

            pendingImage.onload();

            expect(view.imageContainer.addChild).not.toHaveBeenCalled();
            expect(view._media).toHaveLength(0);
        });

        it("does not fall back to static image when stopAll() cancels an in-flight GIF load", async () => {
            const view = withImageMembers(makeView());
            let resolveCreate;
            const gifAnimator = {
                generation: 0,
                isAnimatedGIF: jest.fn(() => true),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(
                    () =>
                        new Promise(resolve => {
                            resolveCreate = resolve;
                        })
                ),
                stopAnimation: jest.fn()
            };
            view.activity.gifAnimator = gifAnimator;

            const pending = view.doShowImage(64, "dance.gif");
            gifAnimator.generation += 1;
            resolveCreate(null);
            await pending;

            expect(images).toHaveLength(0);
            expect(view.imageContainer.addChild).not.toHaveBeenCalled();
            expect(view._media).toHaveLength(0);
        });

        it("ignores a pending static image when stopAll() increments generation, while allowing later loads", async () => {
            const view = withImageMembers(makeView());
            const gifAnimator = {
                generation: 0,
                isAnimatedGIF: jest.fn(() => false),
                updatePosition: jest.fn(),
                createAnimation: jest.fn(),
                stopAnimation: jest.fn()
            };
            view.activity.gifAnimator = gifAnimator;

            await view.doShowImage(55, "first.png");
            gifAnimator.generation += 1;
            images[0].onload();

            expect(view.imageContainer.addChild).not.toHaveBeenCalled();
            expect(view._media).toHaveLength(0);

            await view.doShowImage(55, "second.png");
            images[1].onload();

            expect(view.imageContainer.addChild).toHaveBeenCalledTimes(1);
            expect(view._media).toHaveLength(1);
            expect(view._media[0].source).toBe(images[1]);
        });
    });

    describe("doShowVideoFrame", () => {
        let createElementSpy;
        let frameCtx;
        let frameCanvas;
        let bitmapsMade;

        beforeEach(() => {
            frameCtx = { drawImage: jest.fn() };
            frameCanvas = { width: 0, height: 0, getContext: jest.fn(() => frameCtx) };
            createElementSpy = jest
                .spyOn(document, "createElement")
                .mockImplementation(() => frameCanvas);

            bitmapsMade = 0;
            const Bitmap = global.createjs.Bitmap;
            global.createjs.Bitmap = function CountedBitmap(source) {
                bitmapsMade += 1;
                Bitmap.call(this, source);
            };
        });

        afterEach(() => {
            createElementSpy.mockRestore();
        });

        /**
         * Extends a view with an image layer that keeps its children, the way
         * a createjs.Container does.
         * @param {Object} view - view returned by makeView
         * @returns {Object} The same view, ready to show video frames.
         */
        function withImageLayer(view) {
            const children = [];
            view.imageContainer = {
                children,
                addChild: jest.fn(child => {
                    const at = children.indexOf(child);
                    if (at !== -1) {
                        children.splice(at, 1);
                    }
                    children.push(child);
                })
            };
            return view;
        }

        it("reuses one bitmap for every frame instead of stacking a new one", () => {
            const view = withImageLayer(makeView());
            const video = { name: "camVideo" };

            for (let i = 0; i < 50; i++) {
                view.doShowVideoFrame(160, video, 320, 240);
            }

            expect(bitmapsMade).toBe(1);
            expect(view._media).toHaveLength(1);
            expect(view.imageContainer.children).toHaveLength(1);
            expect(view._media[0].source).toBe(frameCanvas);
            expect(frameCtx.drawImage).toHaveBeenCalledTimes(50);
            expect(frameCtx.drawImage).toHaveBeenLastCalledWith(video, 0, 0, 320, 240);
            expect(view.activity.refreshCanvas).toHaveBeenCalledTimes(50);
        });

        it("draws the frame on its own canvas, not on the shared camera canvas", () => {
            const view = withImageLayer(makeView());

            view.doShowVideoFrame(160, {}, 320, 240);

            expect(createElementSpy).toHaveBeenCalledWith("canvas");
            expect(frameCanvas.width).toBe(320);
            expect(frameCanvas.height).toBe(240);
        });

        it("follows the turtle's position and heading on every frame", () => {
            const view = withImageLayer(makeView());

            view.doShowVideoFrame(160, {}, 320, 240);
            view.container.x = 300;
            view.container.y = -40;
            view.orientation = 90;
            view.doShowVideoFrame(640, {}, 320, 240);

            const bitmap = view._media[0];
            expect(bitmap.x).toBe(300);
            expect(bitmap.y).toBe(-40);
            expect(bitmap.rotation).toBe(90);
            expect(bitmap.scaleX).toBe(2);
            expect(bitmap.scaleY).toBe(2);
            expect(bitmap.regX).toBe(160);
            expect(bitmap.regY).toBe(120);
        });

        it("keeps the video above an image shown after it started", () => {
            const view = withImageLayer(makeView());
            const photo = { name: "photo" };

            view.doShowVideoFrame(160, {}, 320, 240);
            view.imageContainer.addChild(photo);
            view.doShowVideoFrame(160, {}, 320, 240);

            expect(view.imageContainer.children).toEqual([photo, view._videoBitmap]);
        });

        it("starts a new bitmap after Clear empties the media list", () => {
            const view = withImageLayer(makeView());

            view.doShowVideoFrame(160, {}, 320, 240);
            const before = view._media[0];
            view._media = [];
            view.doShowVideoFrame(160, {}, 320, 240);

            expect(bitmapsMade).toBe(2);
            expect(view._media).toHaveLength(1);
            expect(view._media[0]).not.toBe(before);
        });

        it("stops an animated gif on the turtle when video takes over", () => {
            const view = withImageLayer(makeView());
            view._ctx = {
                save: jest.fn(),
                restore: jest.fn(),
                translate: jest.fn(),
                rotate: jest.fn(),
                clearRect: jest.fn()
            };
            view.activity.gifAnimator = { stopAnimation: jest.fn() };
            view._activeGifId = "gif-dance";
            view._media = [{ type: "gif", id: "gif-dance", stop: jest.fn() }];

            view.doShowVideoFrame(160, {}, 320, 240);

            expect(view.activity.gifAnimator.stopAnimation).toHaveBeenCalledWith("gif-dance");
            expect(view._ctx.clearRect).not.toHaveBeenCalled();
            expect(view._activeGifId).toBeNull();
            expect(view._media).toEqual([view._videoBitmap]);
        });

        it("drops an image that finishes loading after video started, but not a later one", async () => {
            const view = withImageLayer(makeView());

            await view.doShowImage(55, "slow.png");
            view.doShowVideoFrame(160, {}, 320, 240);
            images[0].onload();

            expect(view.imageContainer.children).toEqual([view._videoBitmap]);
            expect(view._media).toEqual([view._videoBitmap]);

            await view.doShowImage(55, "later.png");
            images[1].onload();

            expect(view.imageContainer.children).toHaveLength(2);
            expect(view._media[1].source).toBe(images[1]);
        });

        it("stops a gif that finishes loading after video started", async () => {
            const view = withImageLayer(makeView());
            let resolveCreate;
            view.activity.gifAnimator = {
                generation: 0,
                isAnimatedGIF: jest.fn(() => true),
                createAnimation: jest.fn(
                    () =>
                        new Promise(resolve => {
                            resolveCreate = resolve;
                        })
                ),
                stopAnimation: jest.fn()
            };

            const pending = view.doShowImage(64, "dance.gif");
            view.doShowVideoFrame(160, {}, 320, 240);
            resolveCreate("gif-late");
            await pending;

            expect(view.activity.gifAnimator.stopAnimation).toHaveBeenCalledWith("gif-late");
            expect(view._activeGifId).toBeFalsy();
            expect(view._media).toEqual([view._videoBitmap]);
        });
    });

    describe("makeTurtleBitmap", () => {
        it("encodes the svg data into the image source", () => {
            const view = makeView();
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, false);

            expect(global.base64Encode).toHaveBeenCalledWith("<svg/>");
            expect(images[0].src).toBe("data:image/svg+xml;base64,b64(encoded:<svg/>)");
        });

        it("attaches the bitmap to the turtle and caches it once loaded", () => {
            const view = makeView();
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, false);
            images[0].onload();

            expect(view._bitmap).not.toBeNull();
            expect(view._bitmap.regX).toBe(27);
            expect(view._bitmap.regY).toBe(27);
            expect(view._bitmap.cursor).toBe("pointer");
            expect(view.container.addChild).toHaveBeenCalledWith(view._bitmap);
            expect(view._createCache).toHaveBeenCalled();
            expect(activity.refreshCanvas).toHaveBeenCalled();
        });

        it("clones the bitmap onto the start block when turtle artwork is used", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, true);
            images[0].onload();

            expect(view._bitmap.clone).toHaveBeenCalled();
            expect(startBlock.container.addChild).toHaveBeenCalledWith(view._decorationBitmap);
            expect(view._decorationBitmap.name).toBe("decoration");
            expect(view._decorationBitmap.regX).toBe(0);
            expect(view._decorationBitmap.regY).toBe(0);
            expect(view._decorationBitmap.rotation).toBe(0);
            // x = width - (30 * scale) / 2, y = (20 * scale) / 2, scale 2
            expect(view._decorationBitmap.x).toBe(170);
            expect(view._decorationBitmap.y).toBe(20);
            expect(view._decorationBitmap.scale).toBe(0.5);
        });

        it("places the decoration consistently with resizeDecoration to prevent position jump on zoom", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, true);
            images[0].onload();

            const initialX = view._decorationBitmap.x;
            const initialY = view._decorationBitmap.y;
            const initialScale = view._decorationBitmap.scale;

            // Initial dimensions and reset transforms check
            expect(initialX).toBe(170);
            expect(initialY).toBe(20);
            expect(initialScale).toBe(0.5);
            expect(view._decorationBitmap.regX).toBe(0);
            expect(view._decorationBitmap.regY).toBe(0);
            expect(view._decorationBitmap.rotation).toBe(0);

            // Resizing with current scale and width does not jump and preserves zero rotation/registration
            view.resizeDecoration(startBlock.protoblock.scale, startBlock.width);

            expect(view._decorationBitmap.x).toBe(initialX);
            expect(view._decorationBitmap.y).toBe(initialY);
            expect(view._decorationBitmap.scale).toBe(initialScale);
            expect(view._decorationBitmap.regX).toBe(0);
            expect(view._decorationBitmap.regY).toBe(0);
            expect(view._decorationBitmap.rotation).toBe(0);

            // Resizing with changed zoom (scale = 3, width = 300) updates placement consistently
            view.resizeDecoration(3, 300);

            expect(view._decorationBitmap.x).toBe(255);
            expect(view._decorationBitmap.y).toBe(30);
            expect(view._decorationBitmap.scale).toBe(0.75);
            expect(view._decorationBitmap.scaleX).toBe(0.75);
            expect(view._decorationBitmap.scaleY).toBe(0.75);
            expect(view._decorationBitmap.regX).toBe(0);
            expect(view._decorationBitmap.regY).toBe(0);
            expect(view._decorationBitmap.rotation).toBe(0);
        });

        it("does not overwrite a custom shell if skin changed before makeTurtleBitmap loads", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;
            const activity = { refreshCanvas: jest.fn() };

            // Start pending SVG artwork load (images[0])
            view.makeTurtleBitmap("<svg/>", activity, true);

            // Apply and complete a custom shell before images[0] finishes loading (images[1])
            view.doTurtleShell(55, "shell.png");
            images[1].onload();

            const customBitmap = view._bitmap;
            const customDecoration = view._decorationBitmap;
            expect(customBitmap).not.toBeNull();
            expect(customDecoration).not.toBeNull();
            expect(view._skinChanged).toBe(true);

            view.container.removeChild.mockClear();
            startBlock.container.removeChild.mockClear();

            // Run pending makeTurtleBitmap callback
            images[0].onload();

            // Assert custom shell bitmap and decoration identities remain unchanged
            expect(view._bitmap).toBe(customBitmap);
            expect(view._decorationBitmap).toBe(customDecoration);
            expect(view.container.removeChild).not.toHaveBeenCalledWith(customBitmap);
            expect(startBlock.container.removeChild).not.toHaveBeenCalledWith(customDecoration);
        });

        it("derives its base scale directly from the loaded image in makeTurtleBitmap", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;
            view._decorationBaseScale = 0.1; // Stale scale from earlier custom shell
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, true);
            images[0].width = 110; // 27.5 / 110 = 0.25
            images[0].onload();

            expect(view._decorationBaseScale).toBe(0.25);
            expect(view._decorationBitmap.scale).toBe((0.25 * startBlock.protoblock.scale) / 2);
        });

        it("leaves the start block undecorated when turtle artwork is not used", () => {
            const view = makeView();
            const startBlock = makeStartBlock();
            view._startBlock = startBlock;
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, false);
            images[0].onload();

            expect(view._decorationBitmap).toBeNull();
            expect(startBlock.container.addChild).not.toHaveBeenCalled();
        });

        it("skips the decoration when artwork is asked for but no start block exists", () => {
            const view = makeView();
            view._startBlock = null;
            const activity = { refreshCanvas: jest.fn() };

            view.makeTurtleBitmap("<svg/>", activity, true);
            images[0].onload();

            expect(view._decorationBitmap).toBeNull();
            expect(activity.refreshCanvas).toHaveBeenCalled();
        });
    });
});
