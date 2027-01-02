// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

const path = require("path");
const { Blob } = require("node:buffer");
const { DecompressionStream } = require("node:stream/web");
const { TextDecoder } = require("node:util");
const { PubSub } = require("../pubsub");
const { makeMXL, makeZip } = require("./helpers/mxl.js");
const Blocks = require("../blocks");

const originalBlob = global.Blob;
const originalDecompressionStream = global.DecompressionStream;
const originalTextDecoder = global.TextDecoder;

// ---------------------------------------------------------------------------
// Globals required by project-manager.js at call time (not load time)
// ---------------------------------------------------------------------------

let pubsubInstance;

beforeAll(() => {
    pubsubInstance = new PubSub();

    global.Blob = Blob;
    global.DecompressionStream = DecompressionStream;
    global.TextDecoder = TextDecoder;
    global._ = key => key;
    global.pubsub = pubsubInstance;
    global.DATAOBJS = [{ name: "start" }];
    global._THIS_IS_MUSIC_BLOCKS_ = true;
    global.ErrorHandler = {
        recoverable: jest.fn(),
        capture: jest.fn(),
        warn: jest.fn(),
        userFacing: jest.fn()
    };
    global.platformColor = {
        headingColor: "#333",
        blueButton: "#0066cc",
        blueButtonText: "#fff"
    };
    global.Midi = class {
        constructor() {}
    };
    global.ABCJS = { parseOnly: jest.fn(() => [{ header: {} }]) };
    global.ensureABCJS = jest.fn().mockResolvedValue(undefined);
    global.parseProjectFileData = require("../utils/utils").parseProjectFileData;
    global.isSafeUrl = jest.fn(url => /^https?:\/\//i.test(url));
    global.doSVG = jest.fn(() => "<svg></svg>");
    global.base64Encode = jest.fn(x => x);
    global.debugLog = jest.fn();
    global.getTemperament = jest.fn(() => [440]);
    global.getEffectiveOctaveRatio = jest.fn(() => 2);
    global.transcribeMidi = jest.fn();
    // AMD-style require stub so _midiImportBlocks confirm button doesn't crash
    global.amdRequire = jest.fn((deps, cb) => cb && cb());
});

afterAll(() => {
    global.Blob = originalBlob;
    global.DecompressionStream = originalDecompressionStream;
    global.TextDecoder = originalTextDecoder;
});

afterEach(() => {
    jest.clearAllMocks();
    pubsubInstance = new PubSub();
    global.pubsub = pubsubInstance;
});

// ---------------------------------------------------------------------------
// Load module (once; globals are set before this line)
// ---------------------------------------------------------------------------

let ProjectManager, setupProjectManager, extractProjectFromZip;
beforeAll(() => {
    // Clear Jest's module cache so the module picks up the globals
    jest.resetModules();
    ({ ProjectManager, setupProjectManager, extractProjectFromZip } = require(
        path.resolve(__dirname, "../project-manager.js")
    ));
});
const { MAX_MXL_ARCHIVE_SIZE } = require("../project-manager.js");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeActivity = (overrides = {}) => ({
    canvas: { width: 800 },
    logo: { synth: { startingPitch: 392 }, getRestoredConnections: () => new Map() },
    turtles: {
        running: jest.fn(() => false),
        getTurtleCount: jest.fn(() => 0),
        getTurtle: jest.fn(() => ({
            id: 0,
            x: 0,
            y: 0,
            orientation: 0,
            painter: {
                color: 0,
                value: 50,
                stroke: 5,
                chroma: 100,
                doClear: jest.fn()
            }
        }))
    },
    blocks: {
        blockList: [],
        loadNewBlocks: jest.fn(),
        isLoading: jest.fn(() => false),
        runAfterLoad: jest.fn(),
        palettes: { dict: {} },
        customTemperamentDefined: false
    },
    palettes: { dict: {} },
    stage: {
        update: jest.fn(),
        dispatchEvent: jest.fn(),
        addEventListener: jest.fn(),
        removeAllEventListeners: jest.fn()
    },
    storage: {
        currentProject: "Test Project",
        removeItem: jest.fn()
    },
    planet: undefined,
    loading: false,
    firstRun: true,
    merging: false,
    update: false,
    keyboardEnableFlag: 0,
    sessionData: null,
    projectID: null,
    doLoadAnimation: jest.fn(),
    stopLoadAnimation: jest.fn(),
    justLoadStart: jest.fn(),
    showContents: jest.fn(),
    loadStartWrapper: jest.fn(),
    sendAllToTrash: jest.fn(),
    _doHardStopButton: jest.fn(),
    _cancelPendingRun: jest.fn(),
    _allClear: jest.fn(),
    _toggleCollapsibleStacks: jest.fn(),
    _changeBlockVisibility: jest.fn(),
    _doFastButton: jest.fn(),
    _onResize: jest.fn(),
    errorMsg: jest.fn(),
    textMsg: jest.fn(),
    refreshCanvas: jest.fn(),
    parseABC: jest.fn(),
    parseMXML: jest.fn(),
    toolbar: {
        closeAuxToolbar: jest.fn()
    },
    fileChooser: {
        files: [],
        addEventListener: jest.fn(),
        focus: jest.fn(),
        click: jest.fn()
    },
    ...overrides
});

const makeBlockList = () => [
    {
        name: "start",
        trash: false,
        value: 0,
        collapsed: false,
        container: { x: 100, y: 200 },
        connections: [null, null],
        isValueBlock: () => false
    },
    {
        name: "note",
        trash: false,
        value: null,
        collapsed: false,
        container: { x: 150, y: 250 },
        connections: [0, null],
        isValueBlock: () => false
    }
];

// ---------------------------------------------------------------------------
// PART 1 — setupProjectManager
// ---------------------------------------------------------------------------

describe("setupProjectManager", () => {
    it("creates a ProjectManager and attaches it to the activity", () => {
        const activity = makeActivity();
        const pm = setupProjectManager(activity);
        expect(pm).toBeInstanceOf(ProjectManager);
        expect(activity.projectManager).toBe(pm);
    });

    it("returns the same manager that is attached", () => {
        const activity = makeActivity();
        const pm = setupProjectManager(activity);
        expect(activity.projectManager).toBe(pm);
    });
});

// ---------------------------------------------------------------------------
// PART 2 — constructor
// ---------------------------------------------------------------------------

describe("ProjectManager constructor", () => {
    it("stores the activity reference", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        expect(pm.activity).toBe(activity);
    });

    it("initializes _loadAnimationIntervalId to null", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        expect(pm._loadAnimationIntervalId).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// PART 3 — doLoadAnimation / stopLoadAnimation
// ---------------------------------------------------------------------------

describe("doLoadAnimation", () => {
    let loadContainer, messageText;

    beforeEach(() => {
        loadContainer = { style: { display: "none" } };
        messageText = { textContent: "" };
        jest.spyOn(document, "getElementById").mockImplementation(id => {
            if (id === "load-container") return loadContainer;
            if (id === "messageText") return messageText;
            return null;
        });
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        document.getElementById.mockRestore();
    });

    it("shows the load container", () => {
        const pm = new ProjectManager(makeActivity());
        pm.doLoadAnimation();
        expect(loadContainer.style.display).toBe("block");
    });

    it("sets an interval that changes messageText", () => {
        const pm = new ProjectManager(makeActivity());
        pm.doLoadAnimation();
        expect(pm._loadAnimationIntervalId).not.toBeNull();
        jest.advanceTimersByTime(2000);
        expect(messageText.textContent).toMatch(/\.\.\.$/);
    });

    it("keeps a single interval running when called twice", () => {
        const pm = new ProjectManager(makeActivity());
        pm.doLoadAnimation();
        pm.doLoadAnimation();
        expect(jest.getTimerCount()).toBe(1);
        pm.stopLoadAnimation();
        expect(jest.getTimerCount()).toBe(0);
    });
});

describe("stopLoadAnimation", () => {
    let loadContainer;

    beforeEach(() => {
        loadContainer = { style: { display: "block" } };
        jest.spyOn(document, "getElementById").mockReturnValue(loadContainer);
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        document.getElementById.mockRestore();
    });

    it("clears the interval and resets _loadAnimationIntervalId", () => {
        const pm = new ProjectManager(makeActivity());
        pm.doLoadAnimation();
        pm.stopLoadAnimation();
        expect(pm._loadAnimationIntervalId).toBeNull();
    });

    it("hides the load container", () => {
        const pm = new ProjectManager(makeActivity());
        pm.doLoadAnimation();
        pm.stopLoadAnimation();
        expect(loadContainer.style.display).toBe("none");
    });

    it("is a no-op when interval was never started", () => {
        const pm = new ProjectManager(makeActivity());
        expect(() => pm.stopLoadAnimation()).not.toThrow();
    });

    it("is safe when load-container element is absent", () => {
        document.getElementById.mockReturnValue(null);
        const pm = new ProjectManager(makeActivity());
        expect(() => pm.stopLoadAnimation()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// PART 4 — showContents
// ---------------------------------------------------------------------------

describe("showContents", () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("sets loadingText to 'Loading Complete!'", () => {
        const loadingText = { textContent: "" };
        const loadingImageContainer = { style: { display: "block" } };
        const loadContainer = { style: { display: "block" } };
        const bottomRightLogo = { style: { display: "block" } };
        const palette = { style: { display: "none" } };
        const hideContents = { style: { display: "none" } };
        const btnBottom = { style: { display: "none" } };
        const btnTop = { style: { display: "none" } };

        jest.spyOn(document, "getElementById").mockImplementation(id => {
            const map = {
                loadingText,
                "loading-image-container": loadingImageContainer,
                "load-container": loadContainer,
                "bottom-right-logo": bottomRightLogo,
                palette,
                hideContents,
                "buttoncontainerBOTTOM": btnBottom,
                "buttoncontainerTOP": btnTop
            };
            return map[id] ?? null;
        });

        const pm = new ProjectManager(makeActivity());
        pm.showContents();

        expect(loadingText.textContent).toBe("Loading Complete!");

        jest.advanceTimersByTime(500);

        expect(loadContainer.style.display).toBe("none");
        expect(loadingImageContainer.style.display).toBe("none");
        expect(palette.style.display).toBe("block");
        expect(hideContents.style.display).toBe("block");
        expect(btnBottom.style.display).toBe("block");
        expect(btnTop.style.display).toBe("block");

        document.getElementById.mockRestore();
    });

    it("cancels pending splash timeout and interval via stopSplashLoadingText", () => {
        const stopSpy = jest.fn();
        window.stopSplashLoadingText = stopSpy;
        jest.spyOn(document, "getElementById").mockReturnValue(null);

        const pm = new ProjectManager(makeActivity());
        expect(() => pm.showContents()).not.toThrow();
        expect(stopSpy).toHaveBeenCalledTimes(1);

        delete window.stopSplashLoadingText;
        document.getElementById.mockRestore();
    });

    it("stops the slow startup timer when Music Blocks opens", () => {
        window.stopSlowBootTimer = jest.fn();

        const pm = new ProjectManager(makeActivity());
        pm.showContents();

        expect(window.stopSlowBootTimer).toHaveBeenCalledTimes(1);
        delete window.stopSlowBootTimer;
    });

    it("clears fallback timer globals when stopSplashLoadingText is absent", () => {
        delete window.stopSplashLoadingText;
        const timeoutSpy = jest.fn();
        const intervalSpy = jest.fn();
        window.splashTimeoutId = setTimeout(timeoutSpy, 3000);
        window.intervalId = setInterval(intervalSpy, 1500);
        jest.spyOn(document, "getElementById").mockReturnValue(null);

        const pm = new ProjectManager(makeActivity());
        pm.showContents();

        expect(window.splashTimeoutId).toBeUndefined();
        expect(window.intervalId).toBeUndefined();

        jest.advanceTimersByTime(10000);
        expect(timeoutSpy).not.toHaveBeenCalled();
        expect(intervalSpy).not.toHaveBeenCalled();

        document.getElementById.mockRestore();
    });
});

// ---------------------------------------------------------------------------
// PART 5 — justLoadStart
// ---------------------------------------------------------------------------

describe("justLoadStart", () => {
    it("calls activity.blocks.loadNewBlocks with DATAOBJS", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.justLoadStart();
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(global.DATAOBJS);
    });
});

// ---------------------------------------------------------------------------
// PART 6 — loadStartWrapper
// ---------------------------------------------------------------------------

describe("loadStartWrapper", () => {
    it("awaits func and then calls showContents", async () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.showContents = jest.fn();

        const fn = jest.fn().mockResolvedValue(undefined);
        await pm.loadStartWrapper(fn, "arg1", "arg2", "arg3");

        expect(fn).toHaveBeenCalledWith(activity, "arg1", "arg2", "arg3");
        expect(pm.showContents).toHaveBeenCalledTimes(1);
    });

    it("calls showContents even when func resolves with a value", async () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.showContents = jest.fn();

        await pm.loadStartWrapper(jest.fn().mockResolvedValue(42));
        expect(pm.showContents).toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// PART 7 — _loadStart (session restore logic)
// ---------------------------------------------------------------------------

describe("_loadStart", () => {
    it("restores planet git keys through gitStorage", async () => {
        const shared = { setItem: jest.fn(), removeItem: jest.fn() };
        window.gitStorage = shared;
        try {
            const storage = {
                currentProject: "Test",
                removeItem: jest.fn()
            };
            const activity = makeActivity({
                storage,
                planet: {
                    openCurrentProject: jest.fn().mockResolvedValue(null),
                    getCurrentGitRepoData: jest.fn(() => ({
                        repoName: "restored-repo",
                        hashedKey: "hk",
                        projectId: "p1",
                        displayName: "Restored"
                    }))
                }
            });
            const pm = new ProjectManager(activity);
            await pm._loadStart(activity);
            expect(shared.setItem).toHaveBeenCalledWith("mbGitRepoName", "restored-repo");
            expect(shared.setItem).toHaveBeenCalledWith("mbGitHashedKey", "hk");
            expect(shared.setItem).toHaveBeenCalledWith("mbGitCurrentProjectId", "p1");
            expect(shared.setItem).toHaveBeenCalledWith("mbGitDisplayName", "Restored");
            expect(storage.mbGitRepoName).toBeUndefined();
        } finally {
            delete window.gitStorage;
        }
    });

    it("falls back to justLoadStart when no session data", async () => {
        const activity = makeActivity({
            storage: { currentProject: undefined, removeItem: jest.fn() }
        });
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("calls loadNewBlocks with parsed JSON when session data is valid", async () => {
        const sessionData = JSON.stringify([{ name: "start" }]);
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: sessionData,
                removeItem: jest.fn()
            }
        });
        activity.sessionData = sessionData;
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([{ name: "start" }]);
    });

    it("calls justLoadStart when sessionData is 'undefined'", async () => {
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: "undefined",
                removeItem: jest.fn()
            }
        });
        activity.sessionData = "undefined";
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("calls justLoadStart when sessionData is '[]'", async () => {
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: "[]",
                removeItem: jest.fn()
            }
        });
        activity.sessionData = "[]";
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("calls justLoadStart for whitespace-formatted empty JSON, not loadNewBlocks([])", async () => {
        // " [ ]" parses to an empty array but doesn't match the literal
        // "[]" string check above it. loadNewBlocks([]) completes
        // synchronously inside blocks.js's own zero-block fast path,
        // emitting "finishedLoading" before this call even returns — so if
        // it were reached here, watchForDeferredLoadFailure() would
        // register its listeners too late to ever see that completion,
        // leaving them stranded (review comment on issue #8855's fix).
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: " [ ]",
                removeItem: jest.fn()
            }
        });
        activity.sessionData = " [ ]";
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        expect(activity.justLoadStart).toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();

        // No watcher should have been left registered: a later, unrelated
        // "loadFailed" must not trigger this session's recovery.
        global.pubsub.emit("loadFailed", { error: new Error("unrelated") });
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(global.ErrorHandler.recoverable).not.toHaveBeenCalled();
    });

    it("recovers from malformed JSON and removes the bad session key", async () => {
        const removeItem = jest.fn();
        const activity = makeActivity({
            storage: {
                currentProject: "Bad",
                ["SESSIONBad"]: '{"broken":',
                removeItem
            }
        });
        activity.sessionData = '{"broken":';
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(
            expect.objectContaining({ name: "SyntaxError" }),
            { operation: "loadSessionData" }
        );
        expect(removeItem).toHaveBeenCalledWith("SESSIONBad");
        // Any blocks a partially-successful load left behind must be
        // cleared before justLoadStart()/the fallback attempt runs, or the
        // new stack renders on top of the leftovers instead of replacing
        // them (reported against this fix).
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("recovers from corrupt, non-array saved-session data and triggers session recovery", async () => {
        const sessionData = JSON.stringify({ invalid: "not an array of blocks" });
        const removeItem = jest.fn();
        const activity = makeActivity({
            storage: {
                currentProject: "CorruptProject",
                ["SESSIONCorruptProject"]: sessionData,
                removeItem
            }
        });
        activity.sessionData = sessionData;

        activity.blocks.loadNewBlocks = jest.fn(data => {
            const token = 42;
            setTimeout(() => {
                global.pubsub.emit("loadFailed", {
                    token,
                    error: new Error("Invalid block data: expected an array of blocks.")
                });
            }, 0);
            return token;
        });

        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith({
            invalid: "not an array of blocks"
        });

        await new Promise(resolve => setTimeout(resolve, 50));

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(
            expect.objectContaining({ message: expect.stringContaining("Invalid block data") }),
            { operation: "loadSessionData" }
        );
        expect(removeItem).toHaveBeenCalledWith("SESSIONCorruptProject");
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.errorMsg).toHaveBeenCalled();
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("preserves rejected session data when loadFailed sets preserveSession", async () => {
        const removeItem = jest.fn();
        const sessionData = JSON.stringify([[0, "forward", 0, 0, [null, 99]]]);
        const storage = {
            currentProject: "LegacyProject",
            SESSIONLegacyProject: sessionData,
            removeItem
        };
        const activity = makeActivity({ storage });
        activity.sessionData = sessionData;
        activity.blocks.loadNewBlocks = jest.fn(() => {
            const token = 77;
            const err = new Error("Out-of-range connection 99 in block 0");
            err.preserveSession = true;
            setTimeout(() => {
                global.pubsub.emit("loadFailed", { token, error: err });
            }, 0);
            return token;
        });

        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        await new Promise(resolve => setTimeout(resolve, 50));

        expect(removeItem).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.errorMsg).toHaveBeenCalled();
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("keeps a Planet project that fails to load and starts a new one", async () => {
        const order = [];
        const planet = {
            openCurrentProject: jest
                .fn()
                .mockResolvedValue(JSON.stringify([[0, "forward", 0, 0, [null, 99]]])),
            initialiseNewProject: jest.fn(() => {
                order.push("new project");
                return Promise.resolve("p2");
            })
        };
        const activity = makeActivity({ planet });
        activity.justLoadStart = jest.fn(() => order.push("start block"));
        activity.blocks.loadNewBlocks = jest.fn(() => {
            const token = 78;
            const err = new Error("Out-of-range connection 99 in block 0");
            err.preserveSession = true;
            setTimeout(() => {
                global.pubsub.emit("loadFailed", { token, error: err });
            }, 0);
            return token;
        });

        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        await new Promise(resolve => setTimeout(resolve, 50));

        // Clearing the failed load must not save the empty workspace over it.
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.sendAllToTrash).not.toHaveBeenCalledWith(false, false);
        // The new project gets its own slot before its start block loads.
        expect(planet.initialiseNewProject).toHaveBeenCalledWith(undefined, false);
        expect(order).toEqual(["new project", "start block"]);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("deletes the session key when removeItem is not a function", async () => {
        const storage = {
            currentProject: "Bad",
            ["SESSIONBad"]: '{"broken":',
            removeItem: "not-a-function"
        };
        const activity = makeActivity({ storage });
        activity.sessionData = '{"broken":';
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(storage["SESSIONBad"]).toBeUndefined();
    });

    it("sets update to true", async () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.update).toBe(true);
    });

    it("disables keyboard at start (keyboardEnableFlag = 0)", async () => {
        const activity = makeActivity();
        activity.keyboardEnableFlag = 1;
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.keyboardEnableFlag).toBe(0);
    });

    it("defaults to this.activity when that is falsy", async () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        await pm._loadStart(null);
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("opens planet session when planet is defined", async () => {
        const planet = { openCurrentProject: jest.fn().mockResolvedValue(null) };
        const activity = makeActivity({ planet });
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(planet.openCurrentProject).toHaveBeenCalled();
    });

    it("re-enables keyboard input after finishedLoading fires", async () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.keyboardEnableFlag).toBe(0); // disabled during load
        global.pubsub.emit("finishedLoading");
        expect(activity.keyboardEnableFlag).toBe(1); // re-enabled once load is done
    });

    it("re-enables keyboard input after finishedLoading fires even when turtles are running", async () => {
        const activity = makeActivity();
        activity.turtles.running = jest.fn(() => true);
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        expect(activity.keyboardEnableFlag).toBe(0);
        global.pubsub.emit("finishedLoading");
        expect(activity.keyboardEnableFlag).toBe(1);
    });

    it("post-load callback fires only once — self-unsubscribes after first event", async () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);
        global.pubsub.emit("finishedLoading"); // triggers __afterLoad → stage.update()
        const firstUpdateCount = activity.stage.update.mock.calls.length;
        global.pubsub.emit("finishedLoading"); // should be a no-op — listener removed
        expect(activity.stage.update).toHaveBeenCalledTimes(firstUpdateCount);
    });

    // A failure past loadNewBlocks()'s first ~20 blocks throws from inside a
    // deferred setTimeout, so it can never reach the synchronous try/catch
    // around tryParseAndLoad() below — it can only be reported through the
    // "loadFailed" pubsub event instead (see issue #8855).
    it("recovers via a 'loadFailed' event reporting a deferred chunk failure", async () => {
        const sessionData = JSON.stringify([{ name: "start" }]);
        const removeItem = jest.fn();
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: sessionData,
                removeItem
            }
        });
        activity.sessionData = sessionData;
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([{ name: "start" }]);
        expect(activity.justLoadStart).not.toHaveBeenCalled();

        const deferredError = new Error("deferred chunk failure");
        global.pubsub.emit("loadFailed", { error: deferredError });
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(deferredError, {
            operation: "loadSessionData"
        });
        expect(removeItem).toHaveBeenCalledWith("SESSIONTest");
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.errorMsg).toHaveBeenCalled();
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("ignores a 'loadFailed' event tagged with a different load's token", async () => {
        // loadNewBlocks() tags "loadFailed"/"finishedLoading" with the token
        // it returned for the request they belong to; a listener registered
        // for one load must not react to some other, unrelated load's event
        // just because the names match (review comment on issue #8855's
        // fix). The token comes from loadNewBlocks()'s own return value —
        // not some "currently active load" counter read afterward — since
        // this request could still be sitting queued behind an unrelated
        // one at that point.
        const sessionData = JSON.stringify([{ name: "start" }]);
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: sessionData,
                removeItem: jest.fn()
            }
        });
        activity.sessionData = sessionData;
        activity.blocks.loadNewBlocks = jest.fn(() => 7);
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([{ name: "start" }]);

        global.pubsub.emit("loadFailed", { token: 999, error: new Error("unrelated") });
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(activity.justLoadStart).not.toHaveBeenCalled();
        expect(global.ErrorHandler.recoverable).not.toHaveBeenCalled();

        const deferredError = new Error("deferred chunk failure");
        global.pubsub.emit("loadFailed", { token: 7, error: deferredError });
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(deferredError, {
            operation: "loadSessionData"
        });
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("watches its own request's token, not whatever load is active, when queued behind another (issue #8855)", async () => {
        // Reproduces the race a reviewer flagged: loadNewBlocks() queues
        // this request behind an unrelated one already in progress, so
        // nothing is "currently active" for this request yet when
        // _loadStart() registers its watcher. The token returned by
        // loadNewBlocks() itself — not a counter read afterward — is what
        // lets the watcher still find its own request's eventual outcome.
        const sessionData = JSON.stringify([{ name: "start" }]);
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: sessionData,
                removeItem: jest.fn()
            }
        });
        activity.sessionData = sessionData;
        // This request (token 42) is queued behind an unrelated load that's
        // still running (so an "active load" counter would point at that
        // other load, not this one, if read right after this call).
        activity.blocks.loadNewBlocks = jest.fn(() => 42);
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        // The unrelated, already-running load fails first.
        global.pubsub.emit("loadFailed", { token: 1, error: new Error("unrelated load") });
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(activity.justLoadStart).not.toHaveBeenCalled();

        // This request is dequeued and fails on its own later.
        const ownError = new Error("this request's own failure");
        global.pubsub.emit("loadFailed", { token: 42, error: ownError });
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(ownError, {
            operation: "loadSessionData"
        });
        expect(activity.justLoadStart).toHaveBeenCalled();
    });

    it("ignores a 'loadFailed' event that arrives after the load already succeeded", async () => {
        const sessionData = JSON.stringify([{ name: "start" }]);
        const activity = makeActivity({
            storage: {
                currentProject: "Test",
                ["SESSIONTest"]: sessionData,
                removeItem: jest.fn()
            }
        });
        activity.sessionData = sessionData;
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        global.pubsub.emit("finishedLoading");
        // A stray "loadFailed" for some unrelated, later load must not run
        // this session's recovery — the listener should already be gone.
        global.pubsub.emit("loadFailed", { error: new Error("unrelated") });
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(activity.justLoadStart).not.toHaveBeenCalled();
        expect(global.ErrorHandler.recoverable).not.toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// PART 8 — _loadProject
// ---------------------------------------------------------------------------

describe("_loadProject", () => {
    it("returns early when planet is undefined", () => {
        const activity = makeActivity({ planet: undefined });
        const pm = new ProjectManager(activity);
        expect(() => pm._loadProject("proj-1")).not.toThrow();
        expect(activity.doLoadAnimation).not.toHaveBeenCalled();
    });

    it("starts the load animation and sets loading=true", () => {
        const planet = {
            getCurrentProjectName: jest.fn(() => "Test"),
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });

        expect(activity.loading).toBe(true);
        expect(activity.doLoadAnimation).toHaveBeenCalled();
        jest.useRealTimers();
    });

    it("applies default flags when flags is undefined", () => {
        const planet = {
            getCurrentProjectName: jest.fn(() => "Test"),
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._loadProject("proj-1");
        expect(activity.loading).toBe(true);
        jest.useRealTimers();
    });

    it("runs post-load setup when finishedLoading fires (firstRun=true)", () => {
        const planet = {
            getCurrentProjectName: jest.fn(() => "Test"),
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet, firstRun: true });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });
        global.pubsub.emit("finishedLoading");
        jest.advanceTimersByTime(1000);

        // Behavior: stacks collapsed and blocks hidden, firstRun cleared
        expect(activity._toggleCollapsibleStacks).toHaveBeenCalled();
        expect(activity._changeBlockVisibility).toHaveBeenCalled();
        expect(activity.firstRun).toBe(false);
        jest.useRealTimers();
    });

    it("post-load callback fires only once — self-unsubscribes after first event", () => {
        const planet = {
            getCurrentProjectName: jest.fn(() => "Test"),
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet, firstRun: false });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });

        // First fire: handler runs and removes itself
        global.pubsub.emit("finishedLoading");
        jest.advanceTimersByTime(1000);
        const callsAfterFirst = activity._changeBlockVisibility.mock.calls.length;

        // Second fire: should be a no-op — listener was removed
        global.pubsub.emit("finishedLoading");
        jest.advanceTimersByTime(1000);
        expect(activity._changeBlockVisibility).toHaveBeenCalledTimes(callsAfterFirst);
        jest.useRealTimers();
    });

    it("turns keyboard input on once the project from Planet has loaded", () => {
        const planet = {
            getCurrentProjectName: jest.fn(() => "Test"),
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        delete activity.keyboardEnableFlag;
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._loadProject("proj-1", { run: true, show: false, collapse: false });
        jest.advanceTimersByTime(2500);
        expect(activity.keyboardEnableFlag).toBeFalsy();

        global.pubsub.emit("finishedLoading");
        expect(activity.keyboardEnableFlag).toBe(1);
        jest.useRealTimers();
    });

    it("handles missing getCurrentProjectName gracefully", () => {
        const planet = {
            getCurrentProjectName: null,
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        expect(() => pm._loadProject("proj-1")).not.toThrow();
        jest.useRealTimers();
    });
});

// ---------------------------------------------------------------------------
// PART 9 — loadFromPlanet
// ---------------------------------------------------------------------------

describe("loadFromPlanet", () => {
    it("delegates to _loadProject", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm._loadProject = jest.fn();
        pm.loadFromPlanet("id-1", { run: true }, []);
        expect(pm._loadProject).toHaveBeenCalledWith("id-1", { run: true }, []);
    });
});

// ---------------------------------------------------------------------------
// PART 10 — runProject
// ---------------------------------------------------------------------------

describe("runProject", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("does not schedule _changeBlockVisibility a second time when called twice", () => {
        // runProject defensively removes itself from the finishedLoading listener
        // list (pubsub.off is a no-op when not registered, matching original code).
        // The observable behaviour is that the 5s work runs exactly once per call.
        const activity = makeActivity();
        const pm = new ProjectManager(activity);

        pm.runProject("env");
        jest.advanceTimersByTime(5000);
        expect(activity._changeBlockVisibility).toHaveBeenCalledTimes(1);
    });

    it("schedules _changeBlockVisibility and _doFastButton after 5s", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);

        pm.runProject("test-env");
        jest.advanceTimersByTime(5000);

        expect(activity._changeBlockVisibility).toHaveBeenCalled();
        expect(activity._doFastButton).toHaveBeenCalledWith("test-env");
    });
});

// ---------------------------------------------------------------------------
// PART 11 — getClosestStandardNoteValue
// ---------------------------------------------------------------------------

describe("getClosestStandardNoteValue", () => {
    let pm;
    beforeAll(() => {
        pm = new ProjectManager(makeActivity());
    });

    it.each([
        [1.0, [1, 1]],
        [0.5, [1, 2]],
        [0.25, [1, 4]],
        [0.125, [1, 8]],
        [0.0625, [1, 16]],
        [0.03125, [1, 32]],
        [0.015625, [1, 64]],
        [0.0078125, [1, 128]],
        [0.3, [1, 4]], // closest to 1/4 = 0.25
        [0.9, [1, 1]] // closest to 1/1 = 1.0
    ])("duration %f → %j", (duration, expected) => {
        expect(pm.getClosestStandardNoteValue(duration)).toEqual(expected);
    });
});

// ---------------------------------------------------------------------------
// PART 12 — prepareExport
// ---------------------------------------------------------------------------

describe("prepareExport", () => {
    it("returns an empty JSON array when blockList is empty", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        const result = pm.prepareExport();
        expect(JSON.parse(result)).toEqual([]);
    });

    it("skips blocks in trash", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "note",
                trash: true,
                container: { x: 0, y: 0 },
                connections: [],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = pm.prepareExport();
        expect(JSON.parse(result)).toEqual([]);
    });

    it("exports a simple non-trash block", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "note",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 10, y: 20 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result).toHaveLength(1);
        expect(result[0][1]).toBe("note");
        expect(result[0][2]).toBe(10);
        expect(result[0][3]).toBe(20);
    });

    it("exports a value block with args.value", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "number",
                trash: false,
                value: 42,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => true
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["number", { value: 42 }]);
    });

    it("exports a value block with manualAccidental if set (Issue #9003)", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "notename",
                trash: false,
                value: "F",
                manualAccidental: "♮",
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => true
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["notename", { value: "F", manualAccidental: "♮" }]);
    });

    it.each([
        { midiMeterContinuation: true },
        { abcTempoContinuation: true },
        {},
        { midiMeterContinuation: false, abcTempoContinuation: false }
    ])("preserves independent continuation flags %p when saving", flags => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "newnote",
                trash: false,
                collapsed: true,
                ...flags,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const result = JSON.parse(new ProjectManager(activity).prepareExport());
        expect(result[0][1]).toEqual([
            "newnote",
            {
                collapsed: true,
                ...Object.fromEntries(Object.entries(flags).filter(([, value]) => value === true))
            }
        ]);
    });

    it("exports a customNote block with customID if set and omits null customID (Issue #4724)", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "customNote",
                trash: false,
                value: "C(+14¢)",
                customID: "my_temperament",
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => true
            },
            {
                name: "customNote",
                trash: false,
                value: "D(+0¢)",
                customID: null,
                collapsed: false,
                container: { x: 10, y: 0 },
                connections: [null],
                isValueBlock: () => true
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual([
            "customNote",
            { value: "C(+14¢)", customID: "my_temperament" }
        ]);
        expect(result[1][1]).toEqual(["customNote", { value: "D(+0¢)" }]);
    });

    it("exports namedbox with privateData", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "namedbox",
                trash: false,
                value: null,
                privateData: "myBox",
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => true
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["namedbox", { value: "myBox" }]);
    });

    it("exports start block with turtle state", () => {
        const activity = makeActivity();
        const turtle = {
            id: 0,
            x: 10,
            y: 20,
            orientation: 90,
            muted: false,
            painter: { color: 50, value: 60, stroke: 3, chroma: 80 }
        };
        activity.turtles.getTurtle.mockReturnValue(turtle);
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                value: 0,
                collapsed: false,
                container: { x: 5, y: 5 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1][0]).toBe("start");
        expect(result[0][1][1]).toMatchObject({ id: 0, xcor: 10, ycor: 20 });
        expect(result[0][1][1]).not.toHaveProperty("muted");
    });

    it("saves a muted mouse as muted", () => {
        const activity = makeActivity();
        activity.turtles.getTurtle.mockReturnValue({
            id: 0,
            x: 0,
            y: 0,
            orientation: 0,
            muted: true,
            painter: { color: 0, value: 50, stroke: 5, chroma: 100 }
        });
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                value: 0,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1][1]).toMatchObject({ id: 0, muted: true });
    });

    it("exports collapsed block correctly", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "action",
                trash: false,
                value: null,
                collapsed: true,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["action", { collapsed: true }]);
    });

    it("exports rhythmruler2 block's collapsed state (regression: block name is 'rhythmruler2', not 'rhythmruler')", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "rhythmruler2",
                trash: false,
                value: null,
                collapsed: true,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["rhythmruler2", { collapsed: true }]);
    });

    it("exports the Rhythm Maker edits with drum ids renumbered like connections", () => {
        const activity = makeActivity();
        const block = (name, extra = {}) => ({
            name,
            trash: false,
            value: null,
            collapsed: false,
            container: { x: 0, y: 0 },
            connections: [null],
            isValueBlock: () => false,
            ...extra
        });
        activity.blocks.blockList = [
            block("setdrum", { trash: true }),
            block("rhythmruler2", {
                rulerHistory: [
                    [[[0, 2]], 2],
                    [[3], 0]
                ]
            }),
            block("setdrum")
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        // The trashed drum (block 0) is dropped and block 2 becomes block 1.
        expect(result[0][1]).toEqual([
            "rhythmruler2",
            { collapsed: false, rulerHistory: [[[[0, 2]], 1]] }
        ]);
    });

    describe("Phrase Maker cells", () => {
        const block = (name, extra = {}) => ({
            name,
            trash: false,
            value: null,
            collapsed: false,
            container: { x: 0, y: 0 },
            connections: [null],
            isValueBlock: () => false,
            ...extra
        });

        // Block 0 is in the trash, so the matrix (1), pitch (2) and rhythm (3) become 0, 1 and 2.
        const exportMatrix = (matrixCells, liveCells) => {
            const activity = makeActivity();
            activity.blocks.blockList = [
                block("pitch", { trash: true }),
                block("matrix", { matrixCells }),
                block("pitch"),
                block("rhythm2")
            ];
            if (liveCells !== undefined) {
                activity.logo.phraseMaker = { _blockMap: { 1: liveCells } };
            }
            const pm = new ProjectManager(activity);
            return JSON.parse(pm.prepareExport())[0][1];
        };

        it("exports the selected cells with the block ids renumbered like connections", () => {
            const cells = [
                [2, [3, 0], 0],
                // The same pitch block on the second pass of a repeat.
                [1000002, [3, 1], 1],
                // A row in the trash, and an empty entry.
                [0, [3, 2], 0],
                [-1, [3, 0], 0]
            ];

            expect(exportMatrix(undefined, cells)).toEqual([
                "matrix",
                {
                    collapsed: false,
                    matrixCells: [
                        [1, [2, 0], 0],
                        [1000001, [2, 1], 1]
                    ]
                }
            ]);
        });

        it("exports the cells loaded with the project when the matrix wasn't opened", () => {
            expect(exportMatrix([[2, [3, 0], 0]])[1].matrixCells).toEqual([[1, [2, 0], 0]]);
        });

        it("prefers the cells selected in this session over the loaded ones", () => {
            expect(exportMatrix([[2, [3, 0], 0]], [[2, [3, 3], 0]])[1].matrixCells).toEqual([
                [1, [2, 3], 0]
            ]);
        });

        it("exports only the collapsed state when there are no cells", () => {
            expect(exportMatrix()).toEqual(["matrix", { collapsed: false }]);
        });
    });

    describe("Pitch-Drum Matrix cells", () => {
        const block = (name, extra = {}) => ({
            name,
            trash: false,
            value: null,
            collapsed: false,
            container: { x: 0, y: 0 },
            connections: [null],
            isValueBlock: () => false,
            ...extra
        });

        // Block 0 is in the trash, so the matrix (1), pitch (2) and drum (3) become 0, 1 and 2.
        const exportMatrix = drumCells => {
            const activity = makeActivity();
            activity.blocks.blockList = [
                block("pitch", { trash: true }),
                block("pitchdrummatrix", { drumCells }),
                block("pitch"),
                block("playdrum")
            ];
            const pm = new ProjectManager(activity);
            return JSON.parse(pm.prepareExport())[0][1];
        };

        it("exports the selected cells with the block ids renumbered like connections", () => {
            expect(
                exportMatrix([
                    [2, 3, 0],
                    // The second row of a repeated pitch block.
                    [2, 3, 1],
                    // A pitch in the trash, and a drum no longer in the project.
                    [0, 3, 0],
                    [2, 9, 0]
                ])
            ).toEqual([
                "pitchdrummatrix",
                {
                    collapsed: false,
                    drumCells: [
                        [1, 2, 0],
                        [1, 2, 1]
                    ]
                }
            ]);
        });

        it("exports only the collapsed state when there are no cells", () => {
            expect(exportMatrix()).toEqual(["pitchdrummatrix", { collapsed: false }]);
        });
    });

    describe("while a duplicate notes clamp plays", () => {
        const block = (name, connections, trash = false) => ({
            name,
            trash,
            value: null,
            collapsed: false,
            container: { x: 0, y: 0 },
            connections,
            isValueBlock: () => false
        });

        it("saves the clamp as it was built", () => {
            const activity = makeActivity();
            activity.blocks.blockList = [
                block("duplicatenotes", [null, null, 1, null]),
                block("newnote", [0, 2]),
                block("hidden", [1, null]),
                block("newnote", [null, 4]),
                block("hidden", [3, null])
            ];
            activity.logo.getRestoredConnections = () =>
                new Map([
                    [2, [1, 3]],
                    [3, [2, 4]]
                ]);

            const result = JSON.parse(new ProjectManager(activity).prepareExport());

            expect(result.map(b => b[4])).toEqual([
                [null, null, 1, null],
                [0, 2],
                [1, 3],
                [2, 4],
                [3, null]
            ]);
            expect(activity.blocks.blockList[2].connections).toEqual([1, null]);
            expect(activity.blocks.blockList[3].connections).toEqual([null, 4]);
        });

        it("renumbers the restored connections past trashed blocks", () => {
            const activity = makeActivity();
            activity.blocks.blockList = [
                block("note", [null], true),
                block("newnote", [null, 2]),
                block("hidden", [1, null]),
                block("newnote", [null, null])
            ];
            activity.logo.getRestoredConnections = () =>
                new Map([
                    [2, [1, 3]],
                    [3, [2, null]]
                ]);

            const result = JSON.parse(new ProjectManager(activity).prepareExport());

            expect(result.map(b => b[4])).toEqual([
                [null, 1],
                [0, 2],
                [1, null]
            ]);
        });
    });

    describe("customsample", () => {
        const exportSample = connections => {
            const activity = makeActivity();
            activity.blocks.blockList = [
                {
                    name: "customsample",
                    trash: false,
                    value: ["tuned", "data:audio/wav;base64,AAAA", "la", 4, 50],
                    container: { x: 0, y: 0 },
                    connections,
                    isValueBlock: () => false
                }
            ];
            return JSON.parse(new ProjectManager(activity).prepareExport())[0][1];
        };

        it("saves the cent adjustment and leaves the sample data to its audiofile block", () => {
            // Dock 1 points at itself only so the export keeps a non-null connection.
            expect(exportSample([null, 0, null, null])).toEqual([
                "customsample",
                { value: ["tuned", "", "la", 4, 50] }
            ]);
        });

        it("keeps the sample data when no audiofile block is attached", () => {
            expect(exportSample([null, null, null, null])).toEqual([
                "customsample",
                { value: ["tuned", "data:audio/wav;base64,AAAA", "la", 4, 50] }
            ]);
        });
    });

    describe("custom modes", () => {
        const zelda = { pattern: [1, 3, 1, 2, 1, 2, 2], edo: 12, temperamentKey: "equal" };

        const exportModes = (...values) => {
            const activity = makeActivity();
            activity.blocks.blockList = values.map(value => ({
                name: "modename",
                trash: false,
                value,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => true
            }));
            return JSON.parse(new ProjectManager(activity).prepareExport()).map(b => b[1]);
        };

        beforeEach(() => {
            global.getSavedCustomModes = jest.fn(() => [
                { name: "Zelda", ...zelda },
                { name: "Mine", pattern: [6, 6] }
            ]);
        });

        afterEach(() => {
            delete global.getSavedCustomModes;
        });

        it("saves the definition of a custom mode with its mode name block", () => {
            expect(exportModes("Zelda")).toEqual([
                ["modename", { value: "Zelda", customMode: zelda }]
            ]);
        });

        it("saves a mode that predates the EDO field", () => {
            expect(exportModes("Mine")).toEqual([
                ["modename", { value: "Mine", customMode: { pattern: [6, 6] } }]
            ]);
        });

        it("leaves a built-in mode as just its name", () => {
            expect(exportModes("major", "dorian")).toEqual([
                ["modename", { value: "major" }],
                ["modename", { value: "dorian" }]
            ]);
        });

        it("reads the saved modes once per save", () => {
            exportModes("Zelda", "major", "Zelda");

            expect(getSavedCustomModes).toHaveBeenCalledTimes(1);
        });

        it("matches the saved mode whatever the letter case", () => {
            expect(exportModes("zelda")).toEqual([
                ["modename", { value: "zelda", customMode: zelda }]
            ]);
        });

        describe("with the real saved mode reader", () => {
            beforeEach(() => {
                global.getSavedCustomModes =
                    require("../utils/musicutils-modewheel").getSavedCustomModes;
                localStorage.clear();
            });

            it("saves just the name when no mode is saved", () => {
                expect(exportModes("Zelda")).toEqual([["modename", { value: "Zelda" }]]);
            });

            it("saves just the name when storage cannot be read", () => {
                const getItem = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                    throw new Error("SecurityError");
                });

                expect(exportModes("Zelda")).toEqual([["modename", { value: "Zelda" }]]);
                getItem.mockRestore();
            });
        });
    });

    describe("custom chord", () => {
        const minor7 = [
            [0, 0],
            [1, 1],
            [4, 0],
            [5, 1]
        ];

        const exportChords = (...values) => {
            const activity = makeActivity();
            activity.blocks.blockList = values.map(value => ({
                name: "chordname",
                trash: false,
                value,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => true
            }));
            return JSON.parse(new ProjectManager(activity).prepareExport()).map(b => b[1]);
        };

        beforeEach(() => {
            global.CHORDVALUES = [
                [
                    [0, 0],
                    [2, 0],
                    [4, 0]
                ],
                minor7
            ];
        });

        afterEach(() => {
            delete global.CHORDVALUES;
        });

        it("saves the custom chord with its chord name block", () => {
            expect(exportChords("custom")).toEqual([
                ["chordname", { value: "custom", customChord: minor7 }]
            ]);
        });

        it("leaves a built-in chord as just its name", () => {
            expect(exportChords("triad (root position)")).toEqual([
                ["chordname", { value: "triad (root position)" }]
            ]);
        });

        it("saves a copy, not the live chord", () => {
            const [[, args]] = exportChords("custom");
            CHORDVALUES[1][0][1] = 7;

            expect(args.customChord[0]).toEqual([0, 0]);
        });
    });

    it("remaps connections to dense indices", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null, 1],
                isValueBlock: () => false
            },
            {
                name: "note",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 10, y: 10 },
                connections: [0, null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        // Block 0's connection to block 1 remaps to index 1
        expect(result[0][4]).toEqual([null, 1]);
        // Block 1's connection to block 0 remaps to index 0
        expect(result[1][4]).toEqual([0, null]);
    });
});

// ---------------------------------------------------------------------------
// PART 13 — saveLocally
// ---------------------------------------------------------------------------

describe("saveLocally", () => {
    it("calls prepareExport to get data", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");
        pm.saveLocally();
        expect(pm.prepareExport).toHaveBeenCalled();
    });

    it("saves SESSION<project> key to storage", () => {
        const storage = { currentProject: "My Project" };
        const activity = makeActivity({ storage, canvas: { width: 100 } });
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[1,2,3]");
        pm.saveLocally();
        expect(storage["SESSIONMy Project"]).toBe("[1,2,3]");
    });

    it("sets default project name when currentProject is undefined", () => {
        const storage = { currentProject: undefined };
        const activity = makeActivity({ storage, canvas: { width: 100 } });
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");
        pm.saveLocally();
        expect(storage.currentProject).toBe("My Project");
    });

    it("calls ErrorHandler.recoverable on storage write failure", () => {
        const storage = {
            get currentProject() {
                return "Test";
            },
            set SESSIONTest(_) {
                throw new Error("quota exceeded");
            }
        };
        const activity = makeActivity({ storage, canvas: { width: 100 } });
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");
        pm.saveLocally();
        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(expect.any(Error), {
            operation: "saveLocally_saveSession"
        });
    });

    it("keeps the saved session until a project load has finished", () => {
        const storage = { "currentProject": "My Project", "SESSIONMy Project": "[saved]" };
        const activity = makeActivity({ storage, canvas: { width: 100 } });
        activity.blocks.isLoading.mockReturnValue(true);
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[partial]");

        pm.saveLocally();
        pm.saveLocally();

        expect(pm.prepareExport).not.toHaveBeenCalled();
        expect(storage["SESSIONMy Project"]).toBe("[saved]");
        expect(activity.blocks.runAfterLoad).toHaveBeenCalledTimes(2);
        expect(activity.blocks.runAfterLoad.mock.calls[1][0]).toBe(
            activity.blocks.runAfterLoad.mock.calls[0][0]
        );

        activity.blocks.isLoading.mockReturnValue(false);
        pm.prepareExport.mockReturnValue("[full]");
        activity.blocks.runAfterLoad.mock.calls[0][0]();

        expect(storage["SESSIONMy Project"]).toBe("[full]");
    });

    it.each([null, undefined])("skips saving when the blocks are %p", blocks => {
        const storage = { "currentProject": "My Project", "SESSIONMy Project": "[saved]" };
        const activity = makeActivity({ storage, canvas: { width: 100 } });
        activity.blocks = blocks;
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");

        expect(() => pm.saveLocally()).not.toThrow();
        expect(pm.prepareExport).not.toHaveBeenCalled();
        expect(storage["SESSIONMy Project"]).toBe("[saved]");
    });
});

// ---------------------------------------------------------------------------
// PART 14 — newProject / _afterDelete
// ---------------------------------------------------------------------------

describe("newProject / _afterDelete", () => {
    it("calls _afterDelete", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm._afterDelete = jest.fn();
        pm.newProject();
        expect(pm._afterDelete).toHaveBeenCalled();
    });

    it("stops running turtles before deleting", () => {
        const activity = makeActivity({
            turtles: { ...makeActivity().turtles, running: jest.fn(() => true) }
        });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();
        pm._afterDelete();
        expect(activity._doHardStopButton).toHaveBeenCalled();
        jest.useRealTimers();
    });

    it("cancels a run still waiting for the old project to load", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();
        pm._afterDelete();
        expect(activity._doHardStopButton).not.toHaveBeenCalled();
        expect(activity._cancelPendingRun).toHaveBeenCalled();
        jest.useRealTimers();
    });

    it("schedules sendAllToTrash and loadNewBlocks when no planet", () => {
        const activity = makeActivity({ planet: undefined });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._afterDelete();
        jest.advanceTimersByTime(1000);

        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, false);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(global.DATAOBJS);
        jest.useRealTimers();
    });

    it("uses planet new-project path when available", () => {
        const planet = {
            planet: {},
            getCurrentProjectName: jest.fn(() => "Real Project"),
            saveLocally: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        const pm = new ProjectManager(activity);
        pm._loadStart = jest.fn();

        pm._afterDelete();

        expect(planet.saveLocally).toHaveBeenCalled();
        expect(planet.initialiseNewProject).toHaveBeenCalled();
        expect(pm._loadStart).toHaveBeenCalled();
    });

    it("clears git keys through gitStorage when it is loaded", () => {
        const shared = { setItem: jest.fn(), removeItem: jest.fn() };
        window.gitStorage = shared;
        const removeItem = jest.fn(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            const activity = makeActivity({
                planet: undefined,
                storage: { removeItem, currentProject: "Test Project" }
            });
            const pm = new ProjectManager(activity);
            jest.useFakeTimers();
            expect(() => pm._afterDelete()).not.toThrow();
            expect(shared.removeItem).toHaveBeenCalledWith("mbGitRepoName");
            expect(shared.removeItem).toHaveBeenCalledWith("mbGitCurrentProjectId");
            expect(removeItem).not.toHaveBeenCalled();
            jest.useRealTimers();
        } finally {
            delete window.gitStorage;
        }
    });

    it("does not use planet path when project name is 'My Project'", () => {
        const planet = {
            planet: {},
            getCurrentProjectName: jest.fn(() => "My Project"),
            saveLocally: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        const pm = new ProjectManager(activity);
        jest.useFakeTimers();

        pm._afterDelete();
        jest.advanceTimersByTime(1000);

        expect(activity.sendAllToTrash).toHaveBeenCalled();
        jest.useRealTimers();
    });
});

// ---------------------------------------------------------------------------
// PART 15 — doLoad / doMergeLoad / _doLoad
// ---------------------------------------------------------------------------

describe("doLoad / doMergeLoad", () => {
    beforeEach(() => {
        jest.spyOn(document, "querySelector").mockReturnValue({
            focus: jest.fn(),
            click: jest.fn()
        });
    });

    afterEach(() => {
        document.querySelector.mockRestore();
    });

    it("doLoad sets merging=false and clicks the file chooser", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.doLoad();
        expect(activity.merging).toBe(false);
        expect(document.querySelector).toHaveBeenCalledWith("#myOpenFile");
    });

    it("doMergeLoad sets merging=true", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.doMergeLoad();
        expect(activity.merging).toBe(true);
        expect(activity._allClear).not.toHaveBeenCalled();
    });

    it("doLoad calls toolbar.closeAuxToolbar", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.doLoad();
        expect(activity.toolbar.closeAuxToolbar).toHaveBeenCalledWith(expect.any(Function));
    });

    it("doLoad calls _doHardStopButton", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.doLoad();
        expect(activity._doHardStopButton).toHaveBeenCalled();
    });

    it("doLoad preserves the canvas while opening the file chooser", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm.doLoad();
        expect(activity._allClear).not.toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// PART 16 — _midiImportBlocks
// ---------------------------------------------------------------------------

describe("_midiImportBlocks", () => {
    let appendChildSpy, getByIdSpy;

    beforeEach(() => {
        appendChildSpy = jest.spyOn(document.body, "appendChild").mockImplementation(() => {});
        getByIdSpy = jest.spyOn(document, "getElementById").mockReturnValue(null);
    });

    afterEach(() => {
        appendChildSpy.mockRestore();
        getByIdSpy.mockRestore();
    });

    it("creates the import-midi modal and appends it to body", () => {
        const pm = new ProjectManager(makeActivity());
        pm._midiImportBlocks({ tracks: [] });
        expect(appendChildSpy).toHaveBeenCalledWith(expect.any(HTMLElement));
    });

    it("is a no-op when import-midi already exists", () => {
        getByIdSpy.mockReturnValue({ id: "import-midi" });
        const pm = new ProjectManager(makeActivity());
        pm._midiImportBlocks({ tracks: [] });
        expect(appendChildSpy).not.toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// PART 17 — start(): URL parameter parsing
// ---------------------------------------------------------------------------

describe("start() URL parameter parsing", () => {
    let _savedHref;

    beforeAll(() => {
        _savedHref = window.location.href;
    });

    afterAll(() => {
        window.history.replaceState({}, "", _savedHref);
    });

    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        document.getElementById.mockRestore?.();
        delete global.fetch;
    });

    const setURL = path => {
        window.history.replaceState({}, "", path);
    };

    const makeStartActivity = () => {
        const activity = makeActivity({
            fileChooser: {
                addEventListener: jest.fn(),
                focus: jest.fn(),
                click: jest.fn()
            }
        });
        activity.loadStartWrapper = jest.fn();
        jest.spyOn(document, "getElementById").mockReturnValue({
            addEventListener: jest.fn()
        });
        return activity;
    };

    it("schedules _loadStart when no URL params", () => {
        setURL("/");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadStart = jest.fn();

        pm.start();
        jest.advanceTimersByTime(200);

        expect(activity.loadStartWrapper).toHaveBeenCalled();
    });

    it("parses single ?id= URL param and schedules _loadProject", () => {
        setURL("/?id=project-42");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();

        pm.start();
        jest.advanceTimersByTime(200);

        expect(activity.projectID).toBe("project-42");
        expect(activity.loadStartWrapper).toHaveBeenCalled();
    });

    it("parses ?repo= URL param and schedules _loadProject without warning", () => {
        setURL("/?repo=project-1588145070717097&run=True");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();

        pm.start();
        jest.advanceTimersByTime(200);

        expect(activity.projectID).toBe("project-1588145070717097");
        expect(activity.loadStartWrapper).toHaveBeenCalled();
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("parses run=true flag from multi-param URL", () => {
        setURL("/?id=proj&run=true");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.projectID).toBe("proj");
    });

    it("parses show=true flag from multi-param URL", () => {
        setURL("/?id=proj&show=true");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.projectID).toBe("proj");
    });

    it("parses collapse=true flag from multi-param URL", () => {
        setURL("/?id=proj&collapse=true");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.projectID).toBe("proj");
    });

    it("handles unknown multi-param with errorMsg (default case)", () => {
        setURL("/?id=proj&badparam=foo");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("callback calls _loadProject when projectID is non-null", () => {
        setURL("/?id=my-proj");
        const activity = makeStartActivity();
        activity.loadStartWrapper = jest.fn().mockImplementation(async (fn, ...args) => {
            if (typeof fn === "function") await fn(activity, ...args);
        });
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();

        pm.start();
        jest.advanceTimersByTime(200);

        expect(pm._loadProject).toHaveBeenCalledWith(
            "my-proj",
            expect.any(Object),
            expect.any(Array)
        );
    });

    it("leaves parameters owned by other modules alone", () => {
        setURL("/?id=proj&music=true&debug=true&layoutProfiling=true&mbPerf=1");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(activity.projectID).toBe("proj");
    });

    it("warns once however many parameters are unknown", () => {
        setURL("/?id=proj&badparam=foo&worse=bar");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
    });

    it("percent-decodes the project id", () => {
        setURL("/?id=My%20Project");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.projectID).toBe("My Project");
    });

    it("matches parameter names case-insensitively", () => {
        setURL("/?ID=proj");
        const activity = makeStartActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();

        pm.start();

        expect(activity.projectID).toBe("proj");
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("forwards the run flag to _loadProject", () => {
        setURL("/?id=proj&run=true");
        const activity = makeStartActivity();
        activity.loadStartWrapper = jest.fn().mockImplementation(async (fn, ...args) => {
            if (typeof fn === "function") await fn(activity, ...args);
        });
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();

        pm.start();
        jest.advanceTimersByTime(200);

        expect(pm._loadProject).toHaveBeenCalledWith(
            "proj",
            expect.objectContaining({ run: true, show: false, collapse: false }),
            []
        );
    });

    it("waits for inurl and forwards its argument in env", async () => {
        jest.useRealTimers();
        setURL("/?id=proj&inurl=https%3A%2F%2Fexample.org%2Fenv.json");
        const activity = makeStartActivity();
        activity.loadStartWrapper = jest.fn().mockImplementation(async (fn, ...args) => {
            if (typeof fn === "function") await fn(activity, ...args);
        });
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ arg: "7" })
        });

        pm.start();
        expect(pm._loadProject).not.toHaveBeenCalled();

        await new Promise(resolve => setTimeout(resolve, 300));

        expect(global.fetch).toHaveBeenCalledWith(
            "https://example.org/env.json",
            expect.any(Object)
        );
        expect(pm._loadProject).toHaveBeenCalledWith("proj", expect.any(Object), [7]);
    });

    it("gives up on an inurl that never answers and still loads the project", async () => {
        setURL("/?id=proj&inurl=https%3A%2F%2Fexample.org%2Fenv.json");
        const activity = makeStartActivity();
        activity.loadStartWrapper = jest.fn().mockImplementation(async (fn, ...args) => {
            if (typeof fn === "function") await fn(activity, ...args);
        });
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();
        global.fetch = jest.fn(
            (url, request) =>
                new Promise((resolve, reject) => {
                    request.signal.addEventListener("abort", () =>
                        reject(new DOMException("Aborted", "AbortError"))
                    );
                })
        );

        pm.start();
        await jest.advanceTimersByTimeAsync(10000);

        expect(global.fetch.mock.calls[0][1].signal.aborted).toBe(true);

        await jest.advanceTimersByTimeAsync(200);

        expect(pm._loadProject).toHaveBeenCalledWith("proj", expect.any(Object), []);
    });

    it("refuses an unsafe inurl and still loads the project", async () => {
        jest.useRealTimers();
        setURL("/?id=proj&inurl=javascript%3Aalert(1)");
        const activity = makeStartActivity();
        activity.loadStartWrapper = jest.fn().mockImplementation(async (fn, ...args) => {
            if (typeof fn === "function") await fn(activity, ...args);
        });
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers = jest.fn();
        pm._loadProject = jest.fn();
        global.fetch = jest.fn();

        pm.start();
        await new Promise(resolve => setTimeout(resolve, 300));

        expect(global.fetch).not.toHaveBeenCalled();
        expect(activity.errorMsg).toHaveBeenCalledWith("Invalid parameters");
        expect(pm._loadProject).toHaveBeenCalledWith("proj", expect.any(Object), []);
    });
});

// ---------------------------------------------------------------------------
// PART 18 — _setupFileHandlers
// ---------------------------------------------------------------------------

describe("_setupFileHandlers", () => {
    let canvasHolder;

    beforeEach(() => {
        canvasHolder = { addEventListener: jest.fn() };
        jest.spyOn(document, "getElementById").mockReturnValue(canvasHolder);
    });

    afterEach(() => {
        document.getElementById.mockRestore();
    });

    it("registers click and change listeners on activity.fileChooser", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();
        expect(activity.fileChooser.addEventListener).toHaveBeenCalledWith(
            "click",
            expect.any(Function)
        );
        expect(activity.fileChooser.addEventListener).toHaveBeenCalledWith(
            "change",
            expect.any(Function),
            false
        );
    });

    it("registers dragover and drop on #canvasHolder", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();
        expect(canvasHolder.addEventListener).toHaveBeenCalledWith(
            "dragover",
            expect.any(Function),
            false
        );
        expect(canvasHolder.addEventListener).toHaveBeenCalledWith(
            "drop",
            expect.any(Function),
            false
        );
    });
});

// ---------------------------------------------------------------------------
// PART 19 — integration: setupProjectManager + start delegates
// ---------------------------------------------------------------------------

describe("delegate integration", () => {
    it("activity.doLoadAnimation delegates to pm.doLoadAnimation", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        activity.doLoadAnimation = (...args) => pm.doLoadAnimation(...args);
        pm.doLoadAnimation = jest.fn();
        activity.doLoadAnimation();
        expect(pm.doLoadAnimation).toHaveBeenCalled();
    });

    it("activity.justLoadStart delegates to pm.justLoadStart", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        activity.justLoadStart = (...args) => pm.justLoadStart(...args);
        pm.justLoadStart = jest.fn();
        activity.justLoadStart();
        expect(pm.justLoadStart).toHaveBeenCalled();
    });

    it("activity.runProject forwards env argument", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        activity.runProject = (...args) => pm.runProject(...args);
        pm.runProject = jest.fn();
        activity.runProject("my-env");
        expect(pm.runProject).toHaveBeenCalledWith("my-env");
    });
});

// ---------------------------------------------------------------------------
// PART 20 — doLoadAnimation counter reset
// ---------------------------------------------------------------------------

describe("doLoadAnimation counter wrap", () => {
    let loadContainer, messageText;

    beforeEach(() => {
        loadContainer = { style: { display: "none" } };
        messageText = { textContent: "" };
        jest.spyOn(document, "getElementById").mockImplementation(id => {
            if (id === "load-container") return loadContainer;
            if (id === "messageText") return messageText;
            return null;
        });
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        document.getElementById.mockRestore();
    });

    it("resets counter to 0 after cycling through all 9 messages", () => {
        const pm = new ProjectManager(makeActivity());
        pm.doLoadAnimation();
        // 9 load_messages entries; firing 9 ticks causes the counter to wrap
        jest.advanceTimersByTime(2000 * 9);
        expect(messageText.textContent).toMatch(/\.\.\.$/);
    });
});

// ---------------------------------------------------------------------------
// PART 21 — _loadStart: removeBadSessionKey error (line 225)
// ---------------------------------------------------------------------------

describe("_loadStart removeBadSessionKey error", () => {
    it("calls ErrorHandler.recoverable when storage.removeItem itself throws", async () => {
        const removeItem = jest.fn().mockImplementation(() => {
            throw new Error("storage full");
        });
        const activity = makeActivity({
            storage: {
                currentProject: "Crash",
                SESSIONCrash: '{"broken":',
                removeItem
            }
        });
        activity.sessionData = '{"broken":';
        const pm = new ProjectManager(activity);
        await pm._loadStart(activity);

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(
            expect.objectContaining({ message: "storage full" }),
            { operation: "removeBadSessionKey" }
        );
    });
});

// ---------------------------------------------------------------------------
// PART 22 — _loadProject: textMsg error + 2500ms body
// ---------------------------------------------------------------------------

describe("_loadProject additional branches", () => {
    const makePlanetActivity = (overrides = {}) => {
        const planet = {
            getCurrentProjectName: jest.fn(() => "Test Project"),
            openProjectFromPlanet: jest.fn(),
            initialiseNewProject: jest.fn(),
            ...overrides.planet
        };
        return makeActivity({ planet, ...overrides });
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("calls ErrorHandler.recoverable when textMsg throws", () => {
        const activity = makePlanetActivity();
        activity.textMsg = jest.fn().mockImplementationOnce(() => {
            throw new Error("textMsg fail");
        });
        const pm = new ProjectManager(activity);

        pm._loadProject("proj-1");

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(
            expect.objectContaining({ message: "textMsg fail" }),
            { operation: "loadProjectName" }
        );
    });

    it("calls openProjectFromPlanet and finishLoading after 2500ms", () => {
        const activity = makePlanetActivity();
        const pm = new ProjectManager(activity);

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });
        jest.advanceTimersByTime(2500);

        expect(activity.planet.openProjectFromPlanet).toHaveBeenCalledWith(
            "proj-1",
            expect.any(Function)
        );
        expect(activity.planet.initialiseNewProject).toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("recovers via loadStartWrapper when openProjectFromPlanet is not a function", () => {
        const activity = makePlanetActivity({
            planet: {
                getCurrentProjectName: jest.fn(() => "Test"),
                openProjectFromPlanet: null,
                initialiseNewProject: jest.fn()
            }
        });
        const pm = new ProjectManager(activity);

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });
        jest.advanceTimersByTime(2500);

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(expect.any(Error), {
            operation: "openProjectFromPlanet"
        });
        expect(activity.loadStartWrapper).toHaveBeenCalled();
    });

    it("warns when initialiseNewProject is not a function", () => {
        const activity = makePlanetActivity({
            planet: {
                getCurrentProjectName: jest.fn(() => "Test"),
                openProjectFromPlanet: jest.fn(),
                initialiseNewProject: null
            }
        });
        const pm = new ProjectManager(activity);

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });
        jest.advanceTimersByTime(2500);

        expect(global.ErrorHandler.warn).toHaveBeenCalledWith(
            "Planet initialiseNewProject is unavailable.",
            { operation: "loadFromPlanet" }
        );
    });

    it("covers __functionload with run=true and firstRun=true", () => {
        const activity = makePlanetActivity({ firstRun: true });
        activity._toggleCollapsibleStacks = jest.fn();
        activity._changeBlockVisibility = jest.fn();
        const pm = new ProjectManager(activity);

        pm._loadProject("proj-1", { run: true, show: true, collapse: false });

        global.pubsub.emit("finishedLoading");
        jest.advanceTimersByTime(1000);

        expect(activity._toggleCollapsibleStacks).toHaveBeenCalled();
        expect(activity.textMsg).toHaveBeenCalledWith("Click the run button to run the project.");
        expect(activity._changeBlockVisibility).toHaveBeenCalled();
    });

    it("covers __functionload else-if !show branch when run=false and show=false", () => {
        const activity = makePlanetActivity({ firstRun: true });
        activity._changeBlockVisibility = jest.fn();
        const pm = new ProjectManager(activity);

        pm._loadProject("proj-1", { run: false, show: false, collapse: false });

        global.pubsub.emit("finishedLoading");
        jest.advanceTimersByTime(1000);

        expect(activity._changeBlockVisibility).toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// PART 23 — _doLoad with undefined merge argument (line 389)
// ---------------------------------------------------------------------------

describe("_doLoad with no argument", () => {
    beforeEach(() => {
        jest.spyOn(document, "querySelector").mockReturnValue({
            focus: jest.fn(),
            click: jest.fn()
        });
    });
    afterEach(() => document.querySelector.mockRestore());

    it("defaults merge to false when no argument is passed", () => {
        const activity = makeActivity();
        const pm = new ProjectManager(activity);
        pm._doLoad();
        expect(activity.merging).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// PART 24 — prepareExport additional block types
// ---------------------------------------------------------------------------

describe("prepareExport additional block types", () => {
    it("skips null entries in blockList (line 427)", () => {
        const activity = makeActivity();
        // Use "note" which hits the default: branch and exports as plain string
        activity.blocks.blockList = [
            null,
            {
                name: "note",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result).toHaveLength(1);
        expect(result[0][1]).toBe("note");
    });

    it("exports temperament1 with custom temperament data", () => {
        const activity = makeActivity();
        activity.blocks.customTemperamentDefined = true;
        activity.blocks.blockList = [
            {
                name: "temperament1",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null, null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result).toHaveLength(1);
        expect(result[0][1][1]).toMatchObject({
            customName: "custom",
            startingPitch: 392
        });
    });

    it("exports temperament1 without a name block under the name it was registered as", () => {
        const activity = makeActivity();
        activity.blocks.customTemperamentDefined = true;
        activity.blocks.blockList = [
            {
                name: "temperament1",
                trash: false,
                value: null,
                privateData: "custom1",
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null, null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1][1].customName).toBe("custom1");
    });

    it("exports temperament1 with connected name block", () => {
        const activity = makeActivity();
        activity.blocks.customTemperamentDefined = true;
        activity.blocks.blockList = [
            {
                name: "temperament1",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null, 1],
                isValueBlock: () => false
            },
            {
                name: "text",
                trash: false,
                value: "myScale",
                collapsed: false,
                container: { x: 10, y: 0 },
                connections: [0],
                isValueBlock: () => true
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1][1].customName).toBe("myScale");
    });

    it("exports each custom temperament with its own octave space", () => {
        const temperaments = require("../utils/musicutils-temperament");
        const tritave = { pitchNumber: 1, octaveRatio: 3, 0: [1, "C", 4] };
        const octave = { pitchNumber: 1, octaveRatio: 2, 0: [1, "C", 4] };
        temperaments.TEMPERAMENT.tritave = tritave;
        temperaments.TEMPERAMENT.octave = octave;
        global.getTemperament = temperaments.getTemperament;
        global.getEffectiveOctaveRatio = temperaments.getEffectiveOctaveRatio;
        try {
            const activity = makeActivity();
            activity.blocks.customTemperamentDefined = true;
            const block = (name, connections, value = null) => ({
                name,
                trash: false,
                value,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections,
                isValueBlock: () => name === "text"
            });
            activity.blocks.blockList = [
                block("temperament1", [null, 1]),
                block("text", [0], "tritave"),
                block("temperament1", [null, 3]),
                block("text", [2], "octave")
            ];

            const result = JSON.parse(new ProjectManager(activity).prepareExport());

            expect(result[0][1][1]).toMatchObject({
                customName: "tritave",
                customTemperamentNotes: tritave,
                octaveSpace: 3
            });
            expect(result[2][1][1]).toMatchObject({
                customName: "octave",
                customTemperamentNotes: octave,
                octaveSpace: 2
            });
        } finally {
            delete temperaments.TEMPERAMENT.tritave;
            delete temperaments.TEMPERAMENT.octave;
            global.getTemperament = jest.fn(() => [440]);
            global.getEffectiveOctaveRatio = jest.fn(() => 2);
        }
    });

    const makeStandIn = (name, unknownBlock, isValueBlock, connections = [null]) => ({
        name,
        trash: false,
        value: null,
        collapsed: false,
        privateData: Array.isArray(unknownBlock) ? unknownBlock[0] : unknownBlock,
        unknownBlock,
        container: { x: 0, y: 0 },
        connections,
        isValueBlock: () => isValueBlock
    });

    it("exports nopValueBlock with the name it was loaded with", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [makeStandIn("nopValueBlock", "pi", true)];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toBe("pi");
    });

    it("exports the math stand-ins with the name they were loaded with", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            makeStandIn("nopOneArgMathBlock", "floor", false, [null, null]),
            makeStandIn("nopTwoArgMathBlock", "atan2", false, [null, null, null])
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result.map(entry => entry[1])).toEqual(["floor", "atan2"]);
    });

    it("exports a stand-in with the arguments it was loaded with", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            makeStandIn("nopValueBlock", ["pluginvalue", { value: 7 }], true)
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["pluginvalue", { value: 7 }]);
    });

    it("preserves legacy matrixData through an unknown-block stand-in", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            makeStandIn("nopZeroArgBlock", ["matrixData", { notes: [["C4"]], count: [4] }], false, [
                null,
                null
            ])
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toEqual(["matrixData", { notes: [["C4"]], count: [4] }]);
    });

    it("never exports a null block name for a stand-in", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "nopOneArgBlock",
                trash: false,
                value: null,
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null, null, null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1]).toBe("nopOneArgBlock");
    });

    it("exports wrapmode block with value", () => {
        const activity = makeActivity();
        activity.blocks.blockList = [
            {
                name: "wrapmode",
                trash: false,
                value: "on",
                collapsed: false,
                container: { x: 0, y: 0 },
                connections: [null],
                isValueBlock: () => false
            }
        ];
        const pm = new ProjectManager(activity);
        const result = JSON.parse(pm.prepareExport());
        expect(result[0][1][1]).toMatchObject({ value: "on" });
    });
});

// ---------------------------------------------------------------------------
// PART 25 — saveLocally: allProjects error + thumbnail
// ---------------------------------------------------------------------------

describe("saveLocally additional paths", () => {
    it("calls ErrorHandler.recoverable when allProjects setter throws", () => {
        const storage = Object.create(null);
        let _currentProject;
        Object.defineProperty(storage, "currentProject", {
            get: () => _currentProject,
            set: val => {
                _currentProject = val;
            },
            configurable: true
        });
        Object.defineProperty(storage, "allProjects", {
            set: () => {
                throw new Error("quota exceeded");
            },
            configurable: true
        });
        const activity = makeActivity({ storage, canvas: { width: 100 } });
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");

        pm.saveLocally();

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(
            expect.objectContaining({ message: "quota exceeded" }),
            { operation: "saveLocally_setCurrentProject" }
        );
    });

    it("can report a local session write failure to a replacing import", () => {
        const saveError = new Error("quota exceeded");
        const storage = { currentProject: "Current Project" };
        Object.defineProperty(storage, "SESSIONCurrent Project", {
            set: () => {
                throw saveError;
            }
        });
        const activity = makeActivity({ storage });
        activity.blocks.blockList = makeBlockList();
        const pm = new ProjectManager(activity);
        const consoleSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

        expect(() => pm.saveLocally({ rejectOnProjectSaveError: true })).toThrow(saveError);
        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(saveError, {
            operation: "saveLocally_saveSession"
        });

        consoleSpy.mockRestore();
    });

    it("saves thumbnail to storage when Image loads", () => {
        const origImage = global.Image;
        class FakeImage {
            constructor() {
                this.naturalWidth = 100;
                this.naturalHeight = 100;
                this.onload = null;
            }
            set src(_) {
                if (this.onload) this.onload();
            }
        }
        global.Image = FakeImage;

        const origCreate = document.createElement.bind(document);
        const mockCanvas = {
            width: 0,
            height: 0,
            getContext: () => ({ drawImage: jest.fn() }),
            toDataURL: () => "data:image/png;base64,thumb"
        };
        jest.spyOn(document, "createElement").mockImplementation(tag =>
            tag === "canvas" ? mockCanvas : origCreate(tag)
        );

        const storage = { currentProject: "Proj" };
        const activity = makeActivity({ storage });
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");

        pm.saveLocally();

        expect(storage["SESSIONIMAGEProj"]).toBe("data:image/png;base64,thumb");

        global.Image = origImage;
        document.createElement.mockRestore();
    });

    it("calls ErrorHandler.recoverable when canvas getContext throws during thumbnail", () => {
        const origImage = global.Image;
        class FakeImage {
            constructor() {
                this.naturalWidth = 100;
                this.naturalHeight = 100;
                this.onload = null;
            }
            set src(_) {
                if (this.onload) this.onload();
            }
        }
        global.Image = FakeImage;

        const origCreate = document.createElement.bind(document);
        const badCanvas = {
            width: 0,
            height: 0,
            getContext: () => {
                throw new Error("canvas error");
            }
        };
        jest.spyOn(document, "createElement").mockImplementation(tag =>
            tag === "canvas" ? badCanvas : origCreate(tag)
        );

        const storage = { currentProject: "Proj" };
        const activity = makeActivity({ storage });
        const pm = new ProjectManager(activity);
        pm.prepareExport = jest.fn(() => "[]");

        pm.saveLocally();

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(expect.any(Error), {
            operation: "saveLocally_thumbnail"
        });

        global.Image = origImage;
        document.createElement.mockRestore();
    });
});

// ---------------------------------------------------------------------------
// PART 26 — _midiImportBlocks button handlers
// ---------------------------------------------------------------------------

describe("_midiImportBlocks button handlers", () => {
    let origRequire;

    beforeEach(() => {
        origRequire = global.require;
        global.require = jest.fn((deps, cb) => cb && cb());
        jest.spyOn(document, "getElementById").mockReturnValue(null);
    });

    afterEach(() => {
        global.require = origRequire;
        document.getElementById.mockRestore();
        const modal = document.body.querySelector("#import-midi");
        if (modal) document.body.removeChild(modal);
    });

    it.each([false, true])(
        "handles the MIDI import-confirmation result: rejected=%s",
        async rejected => {
            // Exercise the browser's AMD callback rather than Jest's CommonJS require.
            const browser = {
                module: { exports: {} },
                document,
                window,
                require: global.amdRequire,
                _: global._,
                platformColor: global.platformColor,
                transcribeMidi: global.transcribeMidi,
                ErrorHandler: global.ErrorHandler
            };
            require("vm").runInNewContext(
                require("fs").readFileSync(
                    path.resolve(__dirname, "../project-manager.js"),
                    "utf8"
                ),
                browser
            );
            const activity = makeActivity();
            const pm = new browser.module.exports.ProjectManager(activity);
            const midi = { tracks: [] };
            const source = new Uint8Array([1, 2, 3]).buffer;
            const error = new Error("Truncated MIDI track");
            global.transcribeMidi.mockReturnValueOnce(
                rejected ? Promise.reject(error) : Promise.resolve()
            );
            pm._midiImportBlocks(midi, source);
            document.body.querySelector(".confirm-button").click();
            expect(global.transcribeMidi).toHaveBeenCalledWith(midi, "100", source);
            await new Promise(resolve => setTimeout(resolve, 0));
            if (rejected) {
                expect(global.ErrorHandler.capture).toHaveBeenCalledWith(error, {
                    operation: "midiImport"
                });
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Cannot load project from the file. Please check the file type."
                );
            } else expect(activity.errorMsg).not.toHaveBeenCalled();
        }
    );

    it("confirm button is present and has correct class", () => {
        const pm = new ProjectManager(makeActivity());
        pm._midiImportBlocks({ tracks: [] });

        const confirmBtn = document.body.querySelector(".confirm-button");
        expect(confirmBtn).not.toBeNull();
        expect(confirmBtn.textContent).toBe("Confirm");
    });

    it("removes the modal when cancel button is clicked", () => {
        const pm = new ProjectManager(makeActivity());
        pm._midiImportBlocks({ tracks: [] });

        const cancelBtn = document.body.querySelector(".cancel-button");
        expect(cancelBtn).not.toBeNull();
        expect(() => cancelBtn.click()).not.toThrow();

        expect(document.body.querySelector("#import-midi")).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// PART 27 — _setupFileHandlers: inner callbacks
// ---------------------------------------------------------------------------

describe("_setupFileHandlers inner callbacks", () => {
    let canvasHolder;
    let origFileReader;

    beforeEach(() => {
        canvasHolder = { addEventListener: jest.fn() };
        jest.spyOn(document, "getElementById").mockReturnValue(canvasHolder);
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        document.getElementById.mockRestore();
        if (origFileReader) {
            global.FileReader = origFileReader;
            origFileReader = null;
        }
    });

    const captureHandlers = activity => {
        const handlers = {};
        activity.fileChooser.addEventListener = jest
            .fn()
            .mockImplementation((evt, handler, _flag) => {
                handlers[evt] = handler;
            });
        canvasHolder.addEventListener = jest.fn((evt, handler) => {
            handlers[evt] = handler;
        });
        return handlers;
    };

    it("click handler clears the fileChooser value", () => {
        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        const mockEvent = { currentTarget: { value: "old.tb" } };
        handlers.click(mockEvent);

        expect(mockEvent.currentTarget.value).toBe("");
    });

    it.each([null, ""])("change handler cleans up when file is empty (%j result)", rawData => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = rawData;
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "test.tb" }];
        handlers.change();

        jest.advanceTimersByTime(200);

        expect(activity.errorMsg).toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler reports malformed JSON without clearing the workspace", () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = "not JSON";
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "broken.tb" }];
        handlers.change();
        jest.advanceTimersByTime(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(expect.any(SyntaxError), {
            operation: "loadProjectFromFile"
        });
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it.each([
        ["an object", '{"name":"equal","pitchNumber":12}'],
        ["a list of numbers", "[1,2,3]"],
        ["a list with one empty list", "[[]]"],
        ["a list of lists that are not blocks", '[["name","age"],["a",1]]'],
        ["a JSON string containing html", '"html"']
    ])("change handler rejects %s and leaves the project alone", async (_label, rawData) => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = rawData;
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const planet = {
            saveLocally: jest.fn().mockResolvedValue(),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn().mockResolvedValue()
        };
        const activity = makeActivity({ planet });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "temperament-equal.json" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(planet.saveLocally).not.toHaveBeenCalled();
        expect(planet.initialiseNewProject).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it.each([
        ["change", "a connection to a missing block", [[0, "start", 0, 0, [null, 5, null]]]],
        ["change", "blocks connected in a loop", [[0, "forward", 0, 0, [null, null, 0]]]],
        ["change", "a cut-off action block", [[0, "action", 0, 0, [null, null]]]],
        ["change", "a block without a name", [[0, null, 0, 0, [null, null]]]],
        ["drop", "a connection to a missing block", [[0, "start", 0, 0, [null, 5, null]]]],
        ["drop", "a cut-off action block", [[0, "action", 0, 0, [null, null]]]]
    ])("%s handler keeps the project when the file has %s", async (handler, _label, data) => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = JSON.stringify(data);
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const planet = {
            saveLocally: jest.fn().mockResolvedValue(),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn().mockResolvedValue()
        };
        const activity = makeActivity({ planet });
        activity.blocks.constructor = Blocks;
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        const files = [{ name: "broken.tb" }];
        if (handler === "drop") {
            handlers.drop({
                stopPropagation: jest.fn(),
                preventDefault: jest.fn(),
                dataTransfer: { files }
            });
        } else {
            activity.fileChooser.files = files;
            handlers.change();
        }
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(planet.saveLocally).not.toHaveBeenCalled();
        expect(planet.initialiseNewProject).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler reports HTML without project data once and preserves the workspace", () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = "<html><body>No project here</body></html>";
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "broken.html" }];
        handlers.change();
        jest.advanceTimersByTime(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find project data in this file.");
        expect(global.ErrorHandler.capture).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler loads a JSON project containing the word 'html' without false-positive error", async () => {
        const expectedProject = [
            [0, "start", 0, 0, [null, 1]],
            [1, ["text", { value: "learning html" }], 0, 0, [0]]
        ];
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = JSON.stringify(expectedProject);
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const stageListeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                if (!stageListeners[event]) stageListeners[event] = [];
                stageListeners[event].push(listener);
            }),
            removeAllEventListeners: jest.fn(event => {
                delete stageListeners[event];
            }),
            dispatchEvent: jest.fn(event => {
                for (const listener of stageListeners[event] || []) {
                    listener();
                }
            })
        };
        const blocks = {
            ...makeActivity().blocks,
            loadNewBlocks: jest.fn(() => 7)
        };
        const activity = makeActivity({ stage, blocks });
        activity.sendAllToTrash = jest.fn(() => {
            stage.dispatchEvent("trashsignal");
        });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "learning-html.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
        expect(blocks.loadNewBlocks).toHaveBeenCalledWith(expectedProject);
    });

    it("change handler preserves the old project and saves the import after loading", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const order = [];
        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };
        const blocks = {
            ...makeActivity().blocks,
            loadNewBlocks: jest.fn(() => {
                order.push("load-import");
                return 7;
            })
        };
        const planet = {
            saveLocally: jest.fn(() => {
                order.push("save-old");
                return Promise.resolve();
            }),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn((name, clearWorkspace) => {
                order.push("create-project");
                return Promise.resolve({ name, clearWorkspace });
            })
        };
        let finishImportedSave;
        const importedSave = new Promise(resolve => {
            finishImportedSave = resolve;
        });
        const activity = makeActivity({
            stage,
            blocks,
            planet,
            gitDropdownUI: { clearForNewProject: jest.fn() },
            saveLocally: jest.fn(() => {
                order.push("save-import");
                return importedSave;
            })
        });
        activity.sendAllToTrash = jest.fn((_addStartBlock, doNotSave) => {
            order.push(doNotSave ? "clear-without-save" : "clear-and-save");
            stage.dispatchEvent("trashsignal");
        });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(planet.saveLocally).toHaveBeenCalledWith({ rejectOnProjectSaveError: true });
        expect(planet.initialiseNewProject).toHaveBeenCalledWith("student-song", false);
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity._allClear).not.toHaveBeenCalled();
        expect(activity.gitDropdownUI.clearForNewProject).toHaveBeenCalledTimes(1);
        expect(order).toEqual(["save-old", "clear-without-save", "create-project", "load-import"]);
        expect(activity.saveLocally).not.toHaveBeenCalled();
        expect(activity.loading).toBe(true);

        global.pubsub.emit("finishedLoading", { token: 7 });

        expect(order).toEqual([
            "save-old",
            "clear-without-save",
            "create-project",
            "load-import",
            "save-import"
        ]);
        expect(activity.saveLocally).toHaveBeenCalledWith({ rejectOnProjectSaveError: true });
        expect(activity.loading).toBe(true);

        finishImportedSave();
        await importedSave;
        await Promise.resolve();

        expect(activity.loading).toBe(false);
    });

    it("change handler finishes loading when saving the imported project rejects", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };
        const blocks = {
            ...makeActivity().blocks,
            loadNewBlocks: jest.fn(() => 7)
        };
        const saveError = new Error("import save failed");
        const planet = {
            saveLocally: jest.fn().mockResolvedValue(),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn().mockResolvedValue()
        };
        const activity = makeActivity({
            stage,
            blocks,
            planet,
            saveLocally: jest.fn().mockRejectedValue(saveError)
        });
        activity.sendAllToTrash = jest.fn(() => stage.dispatchEvent("trashsignal"));
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);
        global.pubsub.emit("finishedLoading", { token: 7 });
        await Promise.resolve();
        await Promise.resolve();

        expect(activity.saveLocally).toHaveBeenCalledWith({ rejectOnProjectSaveError: true });
        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(saveError, {
            operation: "saveImportedProject"
        });
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler preserves the previous local session without Planet", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };
        const storage = {
            "currentProject": "Original Project",
            "SESSIONOriginal Project": "older saved data",
            "SESSIONstudent-song 2": "existing local project"
        };
        const sessionStorageManager = {
            loadSession: jest.fn(key =>
                Promise.resolve(
                    key === "SESSIONstudent-song" ? { data: "existing large project" } : null
                )
            )
        };
        let projectData = "latest original data";
        const replacementOrder = [];
        const saveLocally = jest.fn(() => {
            storage["SESSION" + storage.currentProject] = projectData;
        });
        const saveSessionAsync = jest.fn(() => {
            storage["SESSION" + storage.currentProject] = projectData;
            return Promise.resolve();
        });
        const blocks = {
            ...makeActivity().blocks,
            loadNewBlocks: jest.fn(() => {
                replacementOrder.push("load-import");
                projectData = "new imported data";
                return 7;
            })
        };
        const activity = makeActivity({
            stage,
            storage,
            blocks,
            saveLocally,
            saveSessionAsync,
            sessionStorageManager
        });
        activity.blocks.trashStacks = ["0"];
        activity.blocks.actionHistory = [{ type: "trash", blockId: 0 }];
        activity.blocks.redoActionHistory = [{ type: "restore", blockId: 0 }];
        activity.sendAllToTrash = jest.fn(() => {
            replacementOrder.push("send-to-trash");
            stage.dispatchEvent("trashsignal");
        });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);
        expect(replacementOrder).toEqual(["send-to-trash", "load-import"]);

        expect(activity.blocks.trashStacks).toEqual(["0"]);
        expect(activity.blocks.actionHistory).toEqual([{ type: "trash", blockId: 0 }]);
        expect(activity.blocks.redoActionHistory).toEqual([{ type: "restore", blockId: 0 }]);

        expect(storage["SESSIONOriginal Project"]).toBe("latest original data");
        expect(storage.currentProject).toBe("student-song 3");
        expect(storage["SESSIONstudent-song 2"]).toBe("existing local project");
        expect(sessionStorageManager.loadSession).toHaveBeenCalledWith("SESSIONstudent-song");

        global.pubsub.emit("finishedLoading", { token: 7 });
        await jest.advanceTimersByTimeAsync(0);

        expect(storage["SESSIONOriginal Project"]).toBe("latest original data");
        expect(storage["SESSIONstudent-song 3"]).toBe("new imported data");
        expect(saveSessionAsync).toHaveBeenCalledTimes(2);
        expect(saveLocally).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("defers local project replacement while blocks are loading", async () => {
        origFileReader = global.FileReader;

        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }

            readAsText() {
                if (this.onload) this.onload();
            }

            readAsArrayBuffer() {}
        }

        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };

        const replacementOrder = [];

        const storage = {
            "currentProject": "Original Project",
            "SESSIONOriginal Project": "original data"
        };

        const sessionStorageManager = {
            loadSession: jest.fn(() => Promise.resolve(null))
        };

        const blocks = {
            ...makeActivity().blocks,
            isLoading: jest.fn(() => true),
            runAfterLoad: jest.fn(),
            loadNewBlocks: jest.fn(() => {
                replacementOrder.push("load-import");
                return 7;
            })
        };

        const activity = makeActivity({
            stage,
            storage,
            blocks,
            saveLocally: jest.fn(),
            saveSessionAsync: jest.fn().mockResolvedValue(),
            sessionStorageManager
        });

        activity.sendAllToTrash = jest.fn(() => {
            replacementOrder.push("send-to-trash");
            stage.dispatchEvent("trashsignal");
        });

        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];

        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);

        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(replacementOrder).toEqual([]);

        const [replaceAfterLoad] = activity.blocks.runAfterLoad.mock.calls[0];

        activity.blocks.isLoading.mockReturnValue(false);

        replaceAfterLoad();

        await jest.advanceTimersByTimeAsync(200);

        expect(replacementOrder).toEqual(["send-to-trash", "load-import"]);
    });

    it("settles deferred local project replacement when the active load fails", async () => {
        origFileReader = global.FileReader;

        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }

            readAsText() {
                if (this.onload) this.onload();
            }

            readAsArrayBuffer() {}
        }

        global.FileReader = MockFR;

        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn(),
            removeAllEventListeners: jest.fn()
        };

        const storage = {
            "currentProject": "Original Project",
            "SESSIONOriginal Project": "original data"
        };

        const sessionStorageManager = {
            loadSession: jest.fn(() => Promise.resolve(null))
        };

        const blocks = {
            ...makeActivity().blocks,
            isLoading: jest.fn(() => true),
            runAfterLoad: jest.fn(),
            loadNewBlocks: jest.fn()
        };

        const activity = makeActivity({
            stage,
            storage,
            blocks,
            saveLocally: jest.fn(),
            saveSessionAsync: jest.fn().mockResolvedValue(),
            sessionStorageManager
        });

        activity.sendAllToTrash = jest.fn();
        activity.errorMsg = jest.fn();

        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];

        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);

        const [, failAfterLoad] = activity.blocks.runAfterLoad.mock.calls[0];

        expect(typeof failAfterLoad).toBe("function");

        const loadError = new Error("active project load failed");

        failAfterLoad(loadError);

        await jest.advanceTimersByTimeAsync(0);

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );

        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("serializes multiple local project replacements deferred during block loading", async () => {
        origFileReader = global.FileReader;

        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }

            readAsText() {
                if (this.onload) this.onload();
            }

            readAsArrayBuffer() {}
        }

        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };

        const storage = {
            "currentProject": "Original Project",
            "SESSIONOriginal Project": "original data"
        };

        const sessionStorageManager = {
            loadSession: jest.fn(() => Promise.resolve(null))
        };

        const replacementOrder = [];

        const blocks = {
            ...makeActivity().blocks,
            isLoading: jest.fn(() => true),
            runAfterLoad: jest.fn(),
            loadNewBlocks: jest.fn(() => {
                replacementOrder.push("load-import");
                return 7;
            })
        };

        let resolveFirstSave;
        const firstSave = new Promise(resolve => {
            resolveFirstSave = resolve;
        });

        const saveSessionAsync = jest
            .fn()
            .mockImplementationOnce(() => firstSave)
            .mockResolvedValue(undefined);

        const activity = makeActivity({
            stage,
            storage,
            blocks,
            saveLocally: jest.fn(),
            saveSessionAsync,
            sessionStorageManager
        });

        activity.sendAllToTrash = jest.fn(() => {
            replacementOrder.push("send-to-trash");
            stage.dispatchEvent("trashsignal");
        });

        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "first-project.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        activity.fileChooser.files = [{ name: "second-project.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);

        const [firstAfterLoad] = activity.blocks.runAfterLoad.mock.calls[0];

        activity.blocks.isLoading.mockReturnValue(false);

        firstAfterLoad();
        await Promise.resolve();

        expect(saveSessionAsync).toHaveBeenCalledTimes(1);

        // The second replacement must remain queued while the first one's save
        // is still pending.
        expect(activity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);

        resolveFirstSave();

        await Promise.resolve();
        await jest.advanceTimersByTimeAsync(200);

        expect(saveSessionAsync).toHaveBeenCalledTimes(2);
        expect(replacementOrder).toEqual([
            "send-to-trash",
            "load-import",
            "send-to-trash",
            "load-import"
        ]);
    });

    it("continues queued local project replacement after the first save fails", async () => {
        origFileReader = global.FileReader;

        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }

            readAsText() {
                if (this.onload) this.onload();
            }

            readAsArrayBuffer() {}
        }

        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };

        const storage = {
            "currentProject": "Original Project",
            "SESSIONOriginal Project": "original data"
        };

        const sessionStorageManager = {
            loadSession: jest.fn(() => Promise.resolve(null))
        };

        const replacementOrder = [];

        const blocks = {
            ...makeActivity().blocks,
            isLoading: jest.fn(() => true),
            runAfterLoad: jest.fn(),
            loadNewBlocks: jest.fn(() => {
                replacementOrder.push("load-import");
                return 7;
            })
        };

        let rejectFirstSave;
        const firstSave = new Promise((resolve, reject) => {
            rejectFirstSave = reject;
        });

        const saveSessionAsync = jest
            .fn()
            .mockImplementationOnce(() => firstSave)
            .mockResolvedValue(undefined);

        const activity = makeActivity({
            stage,
            storage,
            blocks,
            saveLocally: jest.fn(),
            saveSessionAsync,
            sessionStorageManager
        });

        activity.sendAllToTrash = jest.fn(() => {
            replacementOrder.push("send-to-trash");
            stage.dispatchEvent("trashsignal");
        });

        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "first-project.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        activity.fileChooser.files = [{ name: "second-project.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);

        const [firstAfterLoad] = activity.blocks.runAfterLoad.mock.calls[0];

        activity.blocks.isLoading.mockReturnValue(false);

        firstAfterLoad();
        await Promise.resolve();

        expect(saveSessionAsync).toHaveBeenCalledTimes(1);

        const saveError = new Error("first save failed");
        rejectFirstSave(saveError);

        await Promise.resolve();
        await Promise.resolve();
        await jest.advanceTimersByTimeAsync(200);

        expect(saveSessionAsync).toHaveBeenCalledTimes(2);
        expect(replacementOrder).toEqual(["send-to-trash", "load-import"]);
    });

    it("preserves the active trashsignal listener when another replacement is queued", async () => {
        origFileReader = global.FileReader;

        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }

            readAsText() {
                if (this.onload) this.onload();
            }

            readAsArrayBuffer() {}
        }

        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };

        const blocks = {
            ...makeActivity().blocks,
            isLoading: jest.fn(() => false),
            loadNewBlocks: jest.fn(() => 7)
        };

        const activity = makeActivity({
            stage,
            blocks,
            saveLocally: jest.fn(),
            saveSessionAsync: jest.fn().mockResolvedValue(),
            sessionStorageManager: {
                loadSession: jest.fn(() => Promise.resolve(null))
            }
        });

        activity.sendAllToTrash = jest.fn();

        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "first-project.tb" }];
        handlers.change();

        await jest.advanceTimersByTimeAsync(200);
        await Promise.resolve();

        expect(activity.sendAllToTrash).toHaveBeenCalledTimes(1);

        const firstTrashListener = listeners.trashsignal;

        expect(typeof firstTrashListener).toBe("function");

        activity.fileChooser.files = [{ name: "second-project.tb" }];
        handlers.change();

        await jest.advanceTimersByTimeAsync(200);
        await Promise.resolve();

        expect(listeners.trashsignal).toBe(firstTrashListener);
    });

    it("change handler aborts local replacement when the IndexedDB save fails", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const saveError = new Error("IndexedDB save failed");
        const saveLocally = jest.fn();
        const activity = makeActivity({
            saveLocally,
            saveSessionAsync: jest.fn().mockRejectedValue(saveError),
            sessionStorageManager: { loadSession: jest.fn() }
        });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.saveSessionAsync).toHaveBeenCalledTimes(1);
        expect(saveLocally).not.toHaveBeenCalled();
        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(saveError, {
            operation: "saveProjectBeforeImport"
        });
        expect(activity.storage.currentProject).toBe("Test Project");
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("change handler aborts replacement when preserving the current project fails", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const saveError = new Error("save failed");
        const planet = {
            saveLocally: jest.fn().mockRejectedValue(saveError),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn()
        };
        const activity = makeActivity({ planet });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "student-song.tb" }];
        handlers.change();
        await jest.advanceTimersByTimeAsync(200);

        expect(planet.saveLocally).toHaveBeenCalledWith({ rejectOnProjectSaveError: true });
        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(saveError, {
            operation: "saveProjectBeforeImport"
        });
        expect(planet.closePlanet).not.toHaveBeenCalled();
        expect(planet.initialiseNewProject).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity._allClear).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("change handler cleans up when loading merged blocks throws", () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = "[]";
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const loadError = new Error("block load failed");
        const activity = makeActivity({ merging: true });
        activity.blocks.loadNewBlocks.mockImplementation(() => {
            throw loadError;
        });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "broken.tb" }];
        handlers.change();
        jest.advanceTimersByTime(200);

        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([], true);
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(loadError, {
            operation: "loadProjectFromFile"
        });
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it.each(["change", "drop"])("%s handler preserves the original MIDI bytes", handler => {
        origFileReader = global.FileReader;
        const source = new Uint8Array([1, 2, 3]).buffer;
        class MockFR {
            constructor() {
                this.onload = null;
            }
            readAsText() {}
            readAsArrayBuffer() {
                if (this.onload) this.onload({ target: { result: source } });
            }
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._midiImportBlocks = jest.fn();
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.mid" }];
        if (handler === "change") handlers.change();
        else
            handlers.drop({
                stopPropagation: jest.fn(),
                preventDefault: jest.fn(),
                dataTransfer: { files: activity.fileChooser.files }
            });

        expect(pm._midiImportBlocks).toHaveBeenCalledWith(expect.any(global.Midi), source);
    });

    it("change handler handles midi reader error", () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.onload = null;
            }
            readAsText() {}
            readAsArrayBuffer() {
                if (this.onload) this.onload({ target: { result: new ArrayBuffer(0) } });
            }
        }
        global.FileReader = MockFR;
        global.Midi = class {
            constructor() {
                throw new Error("bad midi");
            }
        };

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "broken.mid" }];
        handlers.change();

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(expect.any(Error), {
            operation: "midiImport"
        });
        global.Midi = class {
            constructor() {}
        };
    });

    it("change handler does nothing when no file selected", () => {
        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [];
        expect(() => handlers.change()).not.toThrow();
    });

    it("change handler parses ABC files through ABCJS and activity.parseABC", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nC \\ D";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        const mockTune = {
            metaText: { title: "Test Tune" },
            lines: [
                {
                    staff: [
                        {
                            voices: [
                                [
                                    {
                                        el_type: "note",
                                        pitches: [{ name: "C", pitch: 0 }]
                                    }
                                ]
                            ]
                        }
                    ]
                }
            ]
        };
        global.ABCJS.parseOnly.mockReturnValueOnce([mockTune]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.abc" }];
        handlers.change();
        await readers[2].promise;

        expect(global.ensureABCJS).toHaveBeenCalledTimes(1);
        expect(global.ABCJS.parseOnly).toHaveBeenCalledWith("X:1\nK:C\nC \\ D");
        expect(activity.parseABC).toHaveBeenCalledWith(mockTune);
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("restores +16 clefs from raw ABC, handles inline [K:], and does not leak across tunes", async () => {
        const realABCJS = require("abcjs");
        const { setupActivityAbcParser } = require("../activity/abc-parser.js");
        const origABCJS = global.ABCJS;
        origFileReader = global.FileReader;

        const runRawAbcImport = async rawAbc => {
            const readers = [];
            class MockFR {
                constructor() {
                    this.result = rawAbc;
                    this.onload = null;
                    readers.push(this);
                }
                readAsText() {
                    this.promise = this.onload({ target: { result: this.result } });
                    return this.promise;
                }
                readAsArrayBuffer() {}
            }
            global.FileReader = MockFR;
            global.ensureABCJS.mockResolvedValueOnce(undefined);
            global.ABCJS = { parseOnly: realABCJS.parseOnly };

            const captured = [];
            const activity = makeActivity();
            activity.blocks = {
                loadNewBlocks: jest.fn(blocks => captured.push(blocks)),
                clear: jest.fn()
            };
            setupActivityAbcParser(activity);
            const handlers = captureHandlers(activity);
            const pm = new ProjectManager(activity);
            pm._setupFileHandlers();

            activity.fileChooser.files = [{ name: "plus16.abc" }];
            handlers.change();
            await readers[2].promise;
            return captured.map(blocks => {
                const byId = new Map(blocks.map(block => [block[0], block]));
                return blocks
                    .filter(block => block[1] === "pitch")
                    .map(block => [
                        byId.get(block[4][1])[1][1].value,
                        byId.get(block[4][2])[1][1].value
                    ]);
            });
        };

        try {
            // 1. Header K:C clef=treble+16 without manual tune mutation
            expect(await runRawAbcImport("X:1\nL:1/4\nK:C clef=treble+16\nC D|\n")).toEqual([
                [
                    ["C", 6],
                    ["D", 6]
                ]
            ]);

            // 2. Inline [K:C clef=treble+16] keeps preceding note at octave 4 and shifts following note to 6
            expect(await runRawAbcImport("X:1\nL:1/4\nK:C\nC [K:C clef=treble+16] D|\n")).toEqual([
                [
                    ["C", 4],
                    ["D", 6]
                ]
            ]);

            // 3. Second tune without +16 stays at octave 4 (no leak from Tune 1)
            expect(
                await runRawAbcImport("X:1\nL:1/4\nK:C clef=treble+16\nC|\nX:2\nL:1/4\nK:C\nC|\n")
            ).toEqual([[["C", 6]], [["C", 4]]]);

            // 4. First voice without an explicit clef stays at octave 4; V:2 +16 shifts only V:2
            expect(
                await runRawAbcImport(
                    "X:1\nL:1/4\nV:1\nV:2 clef=treble+16\nK:C\n[V:1] C|\n[V:2] D|\n"
                )
            ).toEqual([
                [
                    ["C", 4],
                    ["D", 6]
                ]
            ]);

            // 5. Bare [V:1] in the body keeps V:1's header +16 shift across lines
            expect(
                await runRawAbcImport(
                    "X:1\nL:1/4\nV:1 clef=treble+16\nV:2\nK:C\n[V:1] C|\n[V:2] D|\n[V:1] E|\n[V:2] F|\n"
                )
            ).toEqual([
                [
                    ["C", 6],
                    ["E", 6],
                    ["D", 4],
                    ["F", 4]
                ]
            ]);
        } finally {
            global.ABCJS = origABCJS;
        }
    });

    it.each([
        ["no lines", { metaText: { title: "Empty" }, lines: [] }],
        ["no tune fields", {}]
    ])("change handler tells the user when an ABC tune has no notes (%s)", async (_label, tune) => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nT:Empty\nK:C\n";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        global.ABCJS.parseOnly.mockReturnValueOnce([tune]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "empty.abc" }];
        handlers.change();
        await readers[2].promise;

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Choose an ABC file containing at least one note."
        );
        expect(activity.parseABC).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler skips note-less tunes and imports the rest of a multi-tune file", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nC\n\nX:2\nK:C\n";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        const playable = { lines: [{ staff: [{ voices: [[{ el_type: "note" }]] }] }] };
        const empty = { lines: [] };
        global.ABCJS.parseOnly.mockReturnValueOnce([empty, playable]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "two.abc" }];
        handlers.change();
        await readers[2].promise;

        expect(activity.parseABC).toHaveBeenCalledTimes(1);
        expect(activity.parseABC).toHaveBeenCalledWith(playable);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("change handler imports a tune that contains only rests", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nz4|";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        const restOnly = {
            lines: [{ staff: [{ voices: [[{ el_type: "note", rest: { type: "rest" } }]] }] }]
        };
        global.ABCJS.parseOnly.mockReturnValueOnce([restOnly]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "rests.abc" }];
        handlers.change();
        await readers[2].promise;

        expect(activity.parseABC).toHaveBeenCalledTimes(1);
        expect(activity.parseABC).toHaveBeenCalledWith(restOnly);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("change handler reports rejected ABCJS loading and restores state", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nC";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        const abcError = new Error("ABCJS unavailable");
        global.ensureABCJS.mockRejectedValueOnce(abcError);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.abc" }];
        handlers.change();
        await readers[2].promise;

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(abcError, {
            operation: "abcImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.parseABC).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler parses MusicXML files through activity.parseMXML", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(null);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.xml" }];
        handlers.change();
        await readers[3].promise;

        expect(activity.parseMXML).toHaveBeenCalledWith("<score-partwise></score-partwise>");
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler imports a compressed MusicXML archive", async () => {
        origFileReader = global.FileReader;
        const score = "<score-partwise/>";
        const archive = makeMXL(score);
        const archiveBuffer = archive.buffer.slice(
            archive.byteOffset,
            archive.byteOffset + archive.byteLength
        );
        const readers = [];
        class MockFR {
            constructor() {
                this.result = archiveBuffer;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn(() => {
                    this.promise = this.onload({ target: { result: this.result } });
                    return this.promise;
                });
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(null);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.mxl", size: archive.byteLength }];
        handlers.change();
        await readers[3].promise;

        expect(readers[3].readAsArrayBuffer).toHaveBeenCalledWith(activity.fileChooser.files[0]);
        expect(activity.parseMXML).toHaveBeenCalledWith(score);
        expect(global.ErrorHandler.capture).not.toHaveBeenCalled();
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("change handler rejects compressed MusicXML archives above the size limit", () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.readAsArrayBuffer = jest.fn();
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "too-large.mxl", size: MAX_MXL_ARCHIVE_SIZE + 1 }];
        handlers.change();

        expect(readers[3].readAsArrayBuffer).not.toHaveBeenCalled();
        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(expect.any(Error), {
            operation: "mxmlImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
    });

    it("change handler reports a rejected parseMXML call and restores state", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        const mxmlError = new Error("MusicXML import failed");
        activity.parseMXML.mockRejectedValueOnce(mxmlError);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.xml" }];
        handlers.change();
        await readers[3].promise;

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(mxmlError, {
            operation: "mxmlImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler waits for the deferred block load before finishing a MusicXML import", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(42);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.xml" }];
        handlers.change();
        await readers[3].promise;

        // parseMXML has resolved, but loadNewBlocks() -- which it started --
        // finishes asynchronously, so the import must still be pending.
        expect(activity.loading).toBe(true);
        expect(activity.stopLoadAnimation).not.toHaveBeenCalled();

        global.pubsub.emit("finishedLoading", { token: 42 });

        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler reports a deferred block-load failure for a MusicXML import", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(42);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.xml" }];
        handlers.change();
        await readers[3].promise;

        expect(activity.loading).toBe(true);

        const deferredError = new Error("deferred block load failed");
        global.pubsub.emit("loadFailed", { token: 42, error: deferredError });

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(deferredError, {
            operation: "mxmlImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("change handler ignores finishedLoading/loadFailed events that belong to an unrelated load", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(42);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        activity.fileChooser.files = [{ name: "song.xml" }];
        handlers.change();
        await readers[3].promise;

        global.pubsub.emit("loadFailed", { token: 999, error: new Error("unrelated") });
        expect(activity.loading).toBe(true);
        expect(activity.errorMsg).not.toHaveBeenCalled();

        global.pubsub.emit("finishedLoading", { token: 42 });
        expect(activity.loading).toBe(false);
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler cleans up when file is empty", () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = "";
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "empty.tb" }] }
        });
        jest.advanceTimersByTime(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler reports HTML without project data once", () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = "<html><body>No project here</body></html>";
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "broken.html" }] }
        });
        jest.advanceTimersByTime(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find project data in this file.");
        expect(global.ErrorHandler.capture).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler loads a JSON project containing the word 'html' without false-positive error", async () => {
        const expectedProject = [
            [0, "start", 0, 0, [null, 1]],
            [1, ["text", { value: "learning html" }], 0, 0, [0]]
        ];
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = JSON.stringify(expectedProject);
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const stageListeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                if (!stageListeners[event]) stageListeners[event] = [];
                stageListeners[event].push(listener);
            }),
            removeAllEventListeners: jest.fn(event => {
                delete stageListeners[event];
            }),
            dispatchEvent: jest.fn(event => {
                for (const listener of stageListeners[event] || []) {
                    listener();
                }
            })
        };
        const blocks = {
            ...makeActivity().blocks,
            loadNewBlocks: jest.fn(() => 7)
        };
        const activity = makeActivity({ stage, blocks });
        activity.sendAllToTrash = jest.fn(() => {
            stage.dispatchEvent("trashsignal");
        });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "dropped-project.json" }] }
        });
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
        expect(blocks.loadNewBlocks).toHaveBeenCalledWith(expectedProject);
    });

    it("drop handler clears without saving an empty project and saves after loading", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = '[[0,"start",0,0,[]]]';
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };
        const blocks = {
            ...makeActivity().blocks,
            loadNewBlocks: jest.fn(() => {
                global.pubsub.emit("finishedLoading", { token: 9 });
                return 9;
            })
        };
        const planet = {
            saveLocally: jest.fn().mockResolvedValue(),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn().mockResolvedValue()
        };
        const activity = makeActivity({
            stage,
            blocks,
            planet,
            saveLocally: jest.fn()
        });
        activity.sendAllToTrash = jest.fn(() => stage.dispatchEvent("trashsignal"));
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "dropped-project.tb" }] }
        });
        await jest.advanceTimersByTimeAsync(200);

        expect(planet.saveLocally).toHaveBeenCalledTimes(1);
        expect(planet.initialiseNewProject).toHaveBeenCalledWith("dropped-project", false);
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.saveLocally).toHaveBeenCalledTimes(1);
        expect(activity.saveLocally.mock.invocationCallOrder[0]).toBeGreaterThan(
            blocks.loadNewBlocks.mock.invocationCallOrder[0]
        );
    });

    it.each([
        ["an object", '{"name":"equal","pitchNumber":12}'],
        ["a list of numbers", "[1,2,3]"],
        ["a list with one empty list", "[[]]"],
        ["a list of lists that are not blocks", '[["name","age"],["a",1]]'],
        ["a JSON string containing html", '"html"']
    ])("drop handler rejects %s and leaves the project alone", async (_label, rawData) => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = rawData;
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const planet = {
            saveLocally: jest.fn().mockResolvedValue(),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn().mockResolvedValue()
        };
        const activity = makeActivity({ planet });
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "temperament-equal.json" }] }
        });
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(planet.saveLocally).not.toHaveBeenCalled();
        expect(planet.initialiseNewProject).not.toHaveBeenCalled();
        expect(activity.sendAllToTrash).not.toHaveBeenCalled();
        expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler catches a deferred block-load failure and restores state", async () => {
        origFileReader = global.FileReader;
        class MockFR {
            constructor() {
                this.result = "[]";
                this.onload = null;
            }
            readAsText() {
                if (this.onload) this.onload();
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const loadError = new Error("deferred block load failed");
        const listeners = {};
        const stage = {
            update: jest.fn(),
            dispatchEvent: jest.fn(event => {
                if (listeners[event]) listeners[event]();
            }),
            addEventListener: jest.fn((event, listener) => {
                listeners[event] = listener;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            })
        };
        const activity = makeActivity({ stage });
        activity.blocks.loadNewBlocks.mockImplementation(() => {
            throw loadError;
        });
        activity.sendAllToTrash = jest.fn(() => stage.dispatchEvent("trashsignal"));
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "broken.tb" }] }
        });
        await jest.advanceTimersByTimeAsync(200);

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(loadError, {
            operation: "loadFromFile"
        });
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler imports ABC and cleans up after ABC parsing", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nC";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        const droppedTune = { lines: [{ staff: [{ voices: [[{ el_type: "note" }]] }] }] };
        global.ABCJS.parseOnly.mockReturnValueOnce([droppedTune]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "song.abc" }] }
        });
        await readers[2].promise;

        expect(global.ensureABCJS).toHaveBeenCalledTimes(1);
        expect(global.ABCJS.parseOnly).toHaveBeenCalledWith("X:1\nK:C\nC");
        expect(activity.parseABC).toHaveBeenCalledWith(droppedTune);
        expect(activity.doLoadAnimation).toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it.each([
        ["no lines", { metaText: { title: "Empty" }, lines: [] }],
        ["no tune fields", {}]
    ])("drop handler tells the user when an ABC tune has no notes (%s)", async (_label, tune) => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nT:Empty\nK:C\n";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        global.ABCJS.parseOnly.mockReturnValueOnce([tune]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "empty.abc" }] }
        });
        await readers[2].promise;

        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Choose an ABC file containing at least one note."
        );
        expect(activity.parseABC).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler skips note-less tunes and imports the rest of a multi-tune file", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nC\n\nX:2\nK:C\n";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        const playable = { lines: [{ staff: [{ voices: [[{ el_type: "note" }]] }] }] };
        const empty = { lines: [] };
        global.ABCJS.parseOnly.mockReturnValueOnce([empty, playable]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "two.abc" }] }
        });
        await readers[2].promise;

        expect(activity.parseABC).toHaveBeenCalledTimes(1);
        expect(activity.parseABC).toHaveBeenCalledWith(playable);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("drop handler imports a tune that contains only rests", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nz4|";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});
        global.ensureABCJS.mockResolvedValueOnce(undefined);
        const restOnly = {
            lines: [{ staff: [{ voices: [[{ el_type: "note", rest: { type: "rest" } }]] }] }]
        };
        global.ABCJS.parseOnly.mockReturnValueOnce([restOnly]);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "rests.abc" }] }
        });
        await readers[2].promise;

        expect(activity.parseABC).toHaveBeenCalledTimes(1);
        expect(activity.parseABC).toHaveBeenCalledWith(restOnly);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("drop handler reports rejected ABCJS loading and restores state", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "X:1\nK:C\nC";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});
        const abcError = new Error("ABCJS unavailable");
        global.ensureABCJS.mockRejectedValueOnce(abcError);

        const activity = makeActivity();
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "song.abc" }] }
        });
        await readers[2].promise;

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(abcError, {
            operation: "abcImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.parseABC).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler imports MusicXML and cleans up after parsing", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(null);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "song.xml" }] }
        });
        await readers[3].promise;

        expect(activity.parseMXML).toHaveBeenCalledWith("<score-partwise></score-partwise>");
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler imports a compressed MusicXML archive", async () => {
        origFileReader = global.FileReader;
        const score = "<score-partwise/>";
        const archive = makeMXL(score);
        const archiveBuffer = archive.buffer.slice(
            archive.byteOffset,
            archive.byteOffset + archive.byteLength
        );
        const readers = [];
        class MockFR {
            constructor() {
                this.result = archiveBuffer;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn(() => {
                    this.promise = this.onload({ target: { result: this.result } });
                    return this.promise;
                });
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(null);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();
        const file = { name: "song.mxl", size: archive.byteLength };

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [file] }
        });
        await readers[3].promise;

        expect(readers[3].readAsArrayBuffer).toHaveBeenCalledWith(file);
        expect(activity.parseMXML).toHaveBeenCalledWith(score);
        expect(global.ErrorHandler.capture).not.toHaveBeenCalled();
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
    });

    it("drop handler reports a rejected parseMXML call and restores state", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        const mxmlError = new Error("MusicXML import failed");
        activity.parseMXML.mockRejectedValueOnce(mxmlError);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "song.xml" }] }
        });
        await readers[3].promise;

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(mxmlError, {
            operation: "mxmlImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler waits for the deferred block load before finishing a MusicXML import", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(42);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "song.xml" }] }
        });
        await readers[3].promise;

        expect(activity.loading).toBe(true);
        expect(activity.stopLoadAnimation).not.toHaveBeenCalled();

        global.pubsub.emit("finishedLoading", { token: 42 });

        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });

    it("drop handler reports a deferred block-load failure for a MusicXML import", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = "<score-partwise></score-partwise>";
                this.onload = null;
                readers.push(this);
            }
            readAsText() {
                this.promise = this.onload({ target: { result: this.result } });
                return this.promise;
            }
            readAsArrayBuffer() {}
        }
        global.FileReader = MockFR;
        jest.spyOn(window, "scroll").mockImplementation(() => {});

        const activity = makeActivity();
        activity.parseMXML.mockResolvedValueOnce(42);
        const handlers = captureHandlers(activity);
        const pm = new ProjectManager(activity);
        pm._setupFileHandlers();

        handlers.drop({
            stopPropagation: jest.fn(),
            preventDefault: jest.fn(),
            dataTransfer: { files: [{ name: "song.xml" }] }
        });
        await readers[3].promise;

        expect(activity.loading).toBe(true);

        const deferredError = new Error("deferred block load failed");
        global.pubsub.emit("loadFailed", { token: 42, error: deferredError });

        expect(global.ErrorHandler.capture).toHaveBeenCalledWith(deferredError, {
            operation: "mxmlImport"
        });
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Cannot load project from the file. Please check the file type."
        );
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.stopLoadAnimation).toHaveBeenCalled();
    });
});

describe("_finishLoading", () => {
    it("resets loading state, cursor, and update flag", () => {
        const activity = makeActivity();
        activity.loading = true;
        activity.update = false;
        document.body.style.cursor = "wait";
        const pm = new ProjectManager(activity);

        pm._finishLoading();

        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.update).toBe(true);
    });
});

describe("Global Planet .zip import", () => {
    let origFileReader;

    afterEach(() => {
        if (origFileReader) {
            global.FileReader = origFileReader;
            origFileReader = undefined;
        }
    });

    it("extractProjectFromZip reads projectData.json and metaData.json projectName", async () => {
        const blocksData = JSON.stringify([[0, "start", 100, 100, [null, null]]]);
        const metaData = JSON.stringify({
            projectName: "My First Melody",
            updatedAt: "2026-12-27T08:41:34.442Z"
        });
        const archive = makeZip([
            {
                name: "musicblocks-planet-My-First-Melody-abc123/metaData.json",
                contents: metaData
            },
            {
                name: "musicblocks-planet-My-First-Melody-abc123/projectData.json",
                contents: blocksData
            }
        ]);

        const result = await extractProjectFromZip(
            archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength)
        );
        expect(result).toEqual({
            obj: [[0, "start", 100, 100, [null, null]]],
            projectName: "My First Melody"
        });
    });

    it("extractProjectFromZip handles single-project backup manifest and rejects multi-project backups", async () => {
        const singleZip = makeZip([
            {
                name: "manifest.json",
                contents: JSON.stringify({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [{ file: "Song.tb", ProjectName: "Backup Song" }]
                })
            },
            {
                name: "Song.tb",
                contents: JSON.stringify([[0, "start", 0, 0, [null, null]]])
            }
        ]);

        await expect(extractProjectFromZip(singleZip)).resolves.toEqual({
            obj: [[0, "start", 0, 0, [null, null]]],
            projectName: "Backup Song"
        });

        const multiZip = makeZip([
            {
                name: "manifest.json",
                contents: JSON.stringify({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [
                        { file: "A.tb", ProjectName: "A" },
                        { file: "B.tb", ProjectName: "B" }
                    ]
                })
            }
        ]);

        await expect(extractProjectFromZip(multiZip)).rejects.toThrow(/single project/i);
    });

    it("extractProjectFromZip falls back to plain .tb entry and ignores macOS resource files", async () => {
        const archive = makeZip([
            { name: "__MACOSX/._Waltz.tb", contents: "ignored" },
            {
                name: "Waltz.tb",
                contents: JSON.stringify([[0, "start", 10, 20, [null, null]]])
            }
        ]);

        await expect(extractProjectFromZip(archive)).resolves.toEqual({
            obj: [[0, "start", 10, 20, [null, null]]],
            projectName: "Waltz"
        });
    });

    it("extractProjectFromZip prefers exact manifest path and rejects ambiguous basename matches", async () => {
        const chosenBlocks = [[0, "start", 1, 2, [null, null]]];
        const otherBlocks = [[0, "start", 9, 9, [null, null]]];
        const exactZip = makeZip([
            {
                name: "manifest.json",
                contents: JSON.stringify({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [{ file: "chosen/Song.tb", ProjectName: "Chosen Song" }]
                })
            },
            { name: "other/Song.tb", contents: JSON.stringify(otherBlocks) },
            { name: "chosen/Song.tb", contents: JSON.stringify(chosenBlocks) }
        ]);
        await expect(extractProjectFromZip(exactZip)).resolves.toEqual({
            obj: chosenBlocks,
            projectName: "Chosen Song"
        });

        const ambiguousZip = makeZip([
            {
                name: "manifest.json",
                contents: JSON.stringify({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [{ file: "missing/Song.tb", ProjectName: "Missing Song" }]
                })
            },
            { name: "other/Song.tb", contents: JSON.stringify(otherBlocks) },
            { name: "another/Song.tb", contents: JSON.stringify(chosenBlocks) }
        ]);
        await expect(extractProjectFromZip(ambiguousZip)).rejects.toThrow(
            /Cannot find valid project data/i
        );
    });

    it("extractProjectFromZip keeps metaData.json scoped to projectData.json directory", async () => {
        const archive = makeZip([
            {
                name: "other/metaData.json",
                contents: JSON.stringify({ projectName: "Other Song" })
            },
            {
                name: "chosen/projectData.json",
                contents: JSON.stringify([[0, "start", 5, 5, [null, null]]])
            }
        ]);

        await expect(extractProjectFromZip(archive)).resolves.toEqual({
            obj: [[0, "start", 5, 5, [null, null]]],
            projectName: null
        });
    });

    it("extractProjectFromZip falls through malformed manifest.json to valid projectData.json", async () => {
        const archive = makeZip([
            { name: "manifest.json", contents: "{broken-json" },
            {
                name: "repo/metaData.json",
                contents: JSON.stringify({ projectName: "Recovered Song" })
            },
            {
                name: "repo/projectData.json",
                contents: JSON.stringify([[0, "start", 7, 8, [null, null]]])
            }
        ]);

        await expect(extractProjectFromZip(archive)).resolves.toEqual({
            obj: [[0, "start", 7, 8, [null, null]]],
            projectName: "Recovered Song"
        });
    });

    it.each(["repo1-first", "repo2-first"])(
        "extractProjectFromZip rejects ZIPs with multiple projectData.json folders (%s)",
        async order => {
            const repo1 = [
                {
                    name: "repo1/metaData.json",
                    contents: JSON.stringify({ projectName: "First Project" })
                },
                {
                    name: "repo1/projectData.json",
                    contents: JSON.stringify([[0, "start", 10, 10, [null, null]]])
                }
            ];
            const repo2 = [
                {
                    name: "repo2/metaData.json",
                    contents: JSON.stringify({ projectName: "Second Project" })
                },
                {
                    name: "repo2/projectData.json",
                    contents: JSON.stringify([[0, "start", 200, 200, [null, null]]])
                }
            ];
            const entries = order === "repo1-first" ? [...repo1, ...repo2] : [...repo2, ...repo1];
            await expect(extractProjectFromZip(makeZip(entries))).rejects.toThrow(
                /multiple projects/i
            );
        }
    );

    it("extractProjectFromZip selects first valid metadata entry on duplicate case variants in dir", async () => {
        const archive = makeZip([
            { name: "repo/METADATA.json", contents: "{invalid" },
            {
                name: "repo/metaData.json",
                contents: JSON.stringify({ projectName: "Primary Name" })
            },
            {
                name: "repo/MetaData.json",
                contents: JSON.stringify({ projectName: "Secondary Name" })
            },
            {
                name: "repo/projectData.json",
                contents: JSON.stringify([[0, "start", 3, 4, [null, null]]])
            }
        ]);

        await expect(extractProjectFromZip(archive)).resolves.toEqual({
            obj: [[0, "start", 3, 4, [null, null]]],
            projectName: "Primary Name"
        });
    });

    it("extractProjectFromZip stops scanning sibling metadata once 1 MiB budget is exhausted", async () => {
        const invalidMeta = `{${" ".repeat(256 * 1024 - 1)}`;
        const blocks = [[0, "start", 9, 10, [null, null]]];
        const archive = makeZip([
            { name: "repo/METADATA.json", contents: invalidMeta },
            { name: "repo/Metadata.json", contents: invalidMeta },
            { name: "repo/metaData.JSON", contents: invalidMeta },
            { name: "repo/MetaData.JSON", contents: invalidMeta },
            {
                name: "repo/metaData.json",
                contents: JSON.stringify({ projectName: "Should Not Be Reached" })
            },
            { name: "repo/projectData.json", contents: JSON.stringify(blocks) }
        ]);

        await expect(extractProjectFromZip(archive)).resolves.toEqual({
            obj: blocks,
            projectName: null
        });
    });

    it("extractProjectFromZip charges failed fallback reads by inflated bytes toward 20 MiB budget", async () => {
        // Corrupt CRC on each 5 MiB entry so _readZipEntry inflates all 5 MiB before failing.
        const chunkPayload = `[${" ".repeat(5 * 1024 * 1024 - 1)}`;
        const validZip = makeZip([
            { name: "bad1.json", contents: chunkPayload },
            { name: "bad2.json", contents: chunkPayload },
            { name: "bad3.json", contents: chunkPayload },
            { name: "bad4.json", contents: chunkPayload },
            {
                name: "Song.tb",
                contents: JSON.stringify([[0, "start", 1, 1, [null, null]]])
            }
        ]);
        // Corrupt the CRC-32 of the first 4 entries in local and central headers.
        const bytes = new Uint8Array(validZip);
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        let offset = 0;
        let corrupted = 0;
        while (offset + 4 <= bytes.length && corrupted < 4) {
            const sig = view.getUint32(offset, true);
            if (sig === 0x04034b50) {
                view.setUint32(offset + 14, view.getUint32(offset + 14, true) ^ 1, true);
                corrupted += 1;
            }
            offset += 1;
        }

        await expect(extractProjectFromZip(bytes)).rejects.toThrow(/Cannot find project data/i);
    });

    it("extractProjectFromZip stops fallback scan when cumulative decompressed budget is exhausted", async () => {
        const chunkPayload = `[${" ".repeat(4 * 1024 * 1024 - 1)}`;
        const archive = makeZip([
            { name: "pad1.json", contents: chunkPayload },
            { name: "pad2.json", contents: chunkPayload },
            { name: "pad3.json", contents: chunkPayload },
            { name: "pad4.json", contents: chunkPayload },
            { name: "pad5.json", contents: chunkPayload },
            {
                name: "Song.tb",
                contents: JSON.stringify([[0, "start", 1, 1, [null, null]]])
            }
        ]);

        expect(archive.byteLength).toBeLessThan(MAX_MXL_ARCHIVE_SIZE);
        await expect(extractProjectFromZip(archive)).rejects.toThrow(/Cannot find project data/i);
    });

    it("extractProjectFromZip skips unrelated JSON/metadata candidates in fallback scan", async () => {
        const blocks = [[0, "start", 12, 34, [null, null]]];
        const archive = makeZip([
            { name: "package.json", contents: JSON.stringify({ name: "unrelated" }) },
            { name: "broken.json", contents: "{not json" },
            { name: "Song.tb", contents: JSON.stringify(blocks) }
        ]);

        await expect(extractProjectFromZip(archive)).resolves.toEqual({
            obj: blocks,
            projectName: "Song"
        });
    });

    it.each(["change", "drop"])(
        "%s handler loads a Global Planet .zip archive using metaData.json projectName",
        async handlerType => {
            origFileReader = global.FileReader;
            const archive = makeZip([
                {
                    name: "musicblocks-planet-My-First-Melody-uuid/metaData.json",
                    contents: JSON.stringify({ projectName: "My First Melody" })
                },
                {
                    name: "musicblocks-planet-My-First-Melody-uuid/projectData.json",
                    contents: JSON.stringify([[0, "start", 100, 100, [null, null]]])
                }
            ]);
            const archiveBuffer = archive.buffer.slice(
                archive.byteOffset,
                archive.byteOffset + archive.byteLength
            );
            const readers = [];
            class MockFR {
                constructor() {
                    this.result = archiveBuffer;
                    this.onload = null;
                    this.readAsArrayBuffer = jest.fn(() => {
                        this.promise = this.onload({ target: { result: this.result } });
                        return this.promise;
                    });
                    readers.push(this);
                }
                readAsText() {}
            }
            global.FileReader = MockFR;
            jest.spyOn(window, "scroll").mockImplementation(() => {});

            const listeners = {};
            const stage = {
                update: jest.fn(),
                addEventListener: jest.fn((event, fn) => {
                    listeners[event] = fn;
                }),
                removeAllEventListeners: jest.fn(event => {
                    delete listeners[event];
                }),
                dispatchEvent: jest.fn(event => listeners[event]?.())
            };
            const planet = {
                saveLocally: jest.fn().mockResolvedValue(undefined),
                closePlanet: jest.fn(),
                initialiseNewProject: jest.fn().mockResolvedValue(undefined)
            };
            const activity = makeActivity({ stage, planet });
            activity.sendAllToTrash = jest.fn(() => stage.dispatchEvent("trashsignal"));
            const canvasHolder = { addEventListener: jest.fn() };
            const origDocQuery = document.querySelector;
            document.querySelector = jest.fn(sel =>
                sel === "#canvasHolder" ? canvasHolder : origDocQuery.call(document, sel)
            );
            const origGetEl = document.getElementById;
            document.getElementById = jest.fn(id =>
                id === "canvasHolder" ? canvasHolder : origGetEl.call(document, id)
            );

            try {
                const fileHandlers = {};
                activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                    fileHandlers[evt] = fn;
                });
                const pm = new ProjectManager(activity);
                pm._setupFileHandlers();
                const dropHandler = canvasHolder.addEventListener.mock.calls.find(
                    c => c[0] === "drop"
                )[1];

                const file = {
                    name: "My-First-Melody-uuid.zip",
                    size: archive.byteLength
                };
                activity.fileChooser.files = [file];
                if (handlerType === "change") {
                    fileHandlers.change();
                } else {
                    dropHandler({
                        stopPropagation: jest.fn(),
                        preventDefault: jest.fn(),
                        dataTransfer: { files: [file] }
                    });
                }

                await readers[4].promise;

                expect(readers[4].readAsArrayBuffer).toHaveBeenCalledWith(file);
                expect(planet.initialiseNewProject).toHaveBeenCalledWith("My First Melody", false);
                expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([
                    [0, "start", 100, 100, [null, null]]
                ]);
                global.pubsub.emit("finishedLoading", { token: undefined });
                expect(activity.errorMsg).not.toHaveBeenCalled();
            } finally {
                document.querySelector = origDocQuery;
                document.getElementById = origGetEl;
            }
        }
    );

    it("change handler keeps loading state during deferred ZIP merge until finishedLoading or loadFailed", async () => {
        origFileReader = global.FileReader;
        const archive = makeZip([
            {
                name: "projectData.json",
                contents: JSON.stringify([[0, "start", 0, 0, [null, null]]])
            }
        ]);
        const archiveBuffer = archive.buffer.slice(
            archive.byteOffset,
            archive.byteOffset + archive.byteLength
        );
        const readers = [];
        class MockFR {
            constructor() {
                this.result = archiveBuffer;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn(() => {
                    this.promise = this.onload({ target: { result: this.result } });
                    return this.promise;
                });
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const origGetEl = document.getElementById;
        document.getElementById = jest.fn(id =>
            id === "canvasHolder" ? { addEventListener: jest.fn() } : origGetEl.call(document, id)
        );
        try {
            const fileHandlers = {};
            const activity = makeActivity({ merging: true });
            activity.blocks.loadNewBlocks.mockReturnValue(99);
            activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                fileHandlers[evt] = fn;
            });
            const pm = new ProjectManager(activity);
            pm._setupFileHandlers();

            activity.fileChooser.files = [{ name: "merge.zip", size: archive.byteLength }];
            fileHandlers.change();
            await readers[4].promise;

            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(
                [[0, "start", 0, 0, [null, null]]],
                true
            );
            expect(activity.loading).toBe(true);
            expect(activity.stopLoadAnimation).not.toHaveBeenCalled();

            // Foreign-token events must not settle the pending merge
            global.pubsub.emit("finishedLoading", { token: 1234 });
            global.pubsub.emit("loadFailed", {
                token: 1234,
                error: new Error("other load failed")
            });
            expect(activity.loading).toBe(true);
            expect(activity.stopLoadAnimation).not.toHaveBeenCalled();
            expect(activity.errorMsg).not.toHaveBeenCalled();

            global.pubsub.emit("finishedLoading", { token: 99 });
            expect(activity.loading).toBe(false);
            expect(activity.refreshCanvas).toHaveBeenCalled();
            expect(activity.stopLoadAnimation).toHaveBeenCalled();

            // Failure event on deferred chunk surfaces error cleanly
            activity.merging = true;
            activity.stopLoadAnimation.mockClear();
            activity.fileChooser.files = [{ name: "merge.zip", size: archive.byteLength }];
            fileHandlers.change();
            await readers[readers.length - 1].promise;

            const deferredErr = new Error("merge chunk failed");
            global.pubsub.emit("loadFailed", { token: 99, error: deferredErr });
            expect(global.ErrorHandler.capture).toHaveBeenCalledWith(deferredErr, {
                operation: "zipImport"
            });
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project from the file. Please check the file type."
            );
            expect(activity.loading).toBe(false);
            expect(activity.stopLoadAnimation).toHaveBeenCalled();

            // Overlapping ZIP merges keep loading active until every pending merge settles
            activity.errorMsg.mockClear();
            activity.stopLoadAnimation.mockClear();
            activity.blocks.loadNewBlocks.mockReturnValueOnce(201).mockReturnValueOnce(202);
            activity.merging = true;
            activity.fileChooser.files = [{ name: "merge1.zip", size: archive.byteLength }];
            fileHandlers.change();
            const r1 = readers[readers.length - 1];
            activity.merging = true;
            activity.fileChooser.files = [{ name: "merge2.zip", size: archive.byteLength }];
            fileHandlers.change();
            const r2 = readers[readers.length - 1];
            await r1.promise;
            // Complete merge1 while merge2 is still extracting before r2.promise resolves
            global.pubsub.emit("finishedLoading", { token: 201 });
            expect(activity.loading).toBe(true);
            expect(activity.stopLoadAnimation).not.toHaveBeenCalled();
            await r2.promise;
            global.pubsub.emit("finishedLoading", { token: 202 });
            expect(activity.loading).toBe(false);
            expect(activity.stopLoadAnimation).toHaveBeenCalledTimes(1);

            // Empty project whose completion fires synchronously inside loadNewBlocks
            activity.stopLoadAnimation.mockClear();
            activity.merging = true;
            activity.blocks.loadNewBlocks.mockImplementationOnce(() => {
                global.pubsub.emit("finishedLoading", { token: 301 });
                return 301;
            });
            activity.fileChooser.files = [{ name: "empty.zip", size: archive.byteLength }];
            fileHandlers.change();
            await readers[readers.length - 1].promise;
            expect(activity.loading).toBe(false);
            expect(activity.stopLoadAnimation).toHaveBeenCalledTimes(1);
        } finally {
            document.getElementById = origGetEl;
        }
    });

    it("change handler drops stale ZIP replacement when a newer selection supersedes it", async () => {
        origFileReader = global.FileReader;
        const firstZip = makeZip([
            {
                name: "first.tb",
                contents: JSON.stringify([[0, "start", 11, 11, [null, null]]])
            }
        ]);
        const secondZip = makeZip([
            {
                name: "second.tb",
                contents: JSON.stringify([[0, "start", 22, 22, [null, null]]])
            }
        ]);
        const readers = [];
        class MockFR {
            constructor() {
                this.result = null;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn();
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const listeners = {};
        const stage = {
            update: jest.fn(),
            addEventListener: jest.fn((event, fn) => {
                listeners[event] = fn;
            }),
            removeAllEventListeners: jest.fn(event => {
                delete listeners[event];
            }),
            dispatchEvent: jest.fn(event => listeners[event]?.())
        };
        const planet = {
            saveLocally: jest.fn().mockResolvedValue(undefined),
            closePlanet: jest.fn(),
            initialiseNewProject: jest.fn().mockResolvedValue(undefined)
        };
        const origGetEl = document.getElementById;
        document.getElementById = jest.fn(id =>
            id === "canvasHolder" ? { addEventListener: jest.fn() } : origGetEl.call(document, id)
        );
        try {
            const fileHandlers = {};
            const activity = makeActivity({ stage, planet });
            activity.sendAllToTrash = jest.fn(() => stage.dispatchEvent("trashsignal"));
            activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                fileHandlers[evt] = fn;
            });
            const pm = new ProjectManager(activity);
            pm._setupFileHandlers();

            activity.fileChooser.files = [{ name: "first.zip", size: firstZip.byteLength }];
            fileHandlers.change();
            const firstReader = readers[4];

            activity.fileChooser.files = [{ name: "second.zip", size: secondZip.byteLength }];
            fileHandlers.change();
            const secondReader = readers[readers.length - 1];

            // Newer selection completes first
            await secondReader.onload({
                target: {
                    result: secondZip.buffer.slice(
                        secondZip.byteOffset,
                        secondZip.byteOffset + secondZip.byteLength
                    )
                }
            });
            global.pubsub.emit("finishedLoading", { token: undefined });

            // Stale first selection finishes extracting later -> dropped cleanly
            await firstReader.onload({
                target: {
                    result: firstZip.buffer.slice(
                        firstZip.byteOffset,
                        firstZip.byteOffset + firstZip.byteLength
                    )
                }
            });

            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([
                [0, "start", 22, 22, [null, null]]
            ]);
            expect(activity.loading).toBe(false);
        } finally {
            document.getElementById = origGetEl;
        }
    });

    it("change handler captures merge intent at file-selection time before async ZIP read", async () => {
        origFileReader = global.FileReader;
        const archive = makeZip([
            {
                name: "projectData.json",
                contents: JSON.stringify([[0, "start", 1, 2, [null, null]]])
            }
        ]);
        const archiveBuffer = archive.buffer.slice(
            archive.byteOffset,
            archive.byteOffset + archive.byteLength
        );
        const readers = [];
        class MockFR {
            constructor() {
                this.result = archiveBuffer;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn();
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const origGetEl = document.getElementById;
        document.getElementById = jest.fn(id =>
            id === "canvasHolder" ? { addEventListener: jest.fn() } : origGetEl.call(document, id)
        );
        try {
            const fileHandlers = {};
            const activity = makeActivity({ merging: true });
            activity.blocks.loadNewBlocks.mockReturnValue(77);
            activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                fileHandlers[evt] = fn;
            });
            const pm = new ProjectManager(activity);
            pm._setupFileHandlers();

            activity.fileChooser.files = [{ name: "merge.zip", size: archive.byteLength }];
            fileHandlers.change();
            // Flip merging after selection before async FileReader finishes
            activity.merging = false;
            await readers[4].onload({ target: { result: archiveBuffer } });

            expect(activity.sendAllToTrash).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(
                [[0, "start", 1, 2, [null, null]]],
                true
            );
            global.pubsub.emit("finishedLoading", { token: 77 });
            expect(activity.loading).toBe(false);
        } finally {
            document.getElementById = origGetEl;
        }
    });

    it.each(["repo1-first", "repo2-first"])(
        "rejects multi-project manifestless repo ZIPs cleanly without replacing workspace (%s)",
        async order => {
            origFileReader = global.FileReader;
            const repo1 = [
                {
                    name: "repo1/metaData.json",
                    contents: JSON.stringify({ projectName: "Repo One" })
                },
                {
                    name: "repo1/projectData.json",
                    contents: JSON.stringify([[0, "start", 15, 25, [null, null]]])
                }
            ];
            const repo2 = [
                {
                    name: "repo2/metaData.json",
                    contents: JSON.stringify({ projectName: "Repo Two" })
                },
                {
                    name: "repo2/projectData.json",
                    contents: JSON.stringify([[0, "start", 90, 95, [null, null]]])
                }
            ];
            const archive = makeZip(
                order === "repo1-first" ? [...repo1, ...repo2] : [...repo2, ...repo1]
            );
            const archiveBuffer = archive.buffer.slice(
                archive.byteOffset,
                archive.byteOffset + archive.byteLength
            );
            const readers = [];
            class MockFR {
                constructor() {
                    this.result = archiveBuffer;
                    this.onload = null;
                    this.readAsArrayBuffer = jest.fn(() => {
                        this.promise = this.onload({ target: { result: this.result } });
                        return this.promise;
                    });
                    readers.push(this);
                }
                readAsText() {}
            }
            global.FileReader = MockFR;

            const origGetEl = document.getElementById;
            document.getElementById = jest.fn(id =>
                id === "canvasHolder"
                    ? { addEventListener: jest.fn() }
                    : origGetEl.call(document, id)
            );
            try {
                const fileHandlers = {};
                const activity = makeActivity({
                    storage: { currentProject: "Original Song", removeItem: jest.fn() }
                });
                activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                    fileHandlers[evt] = fn;
                });
                const pm = new ProjectManager(activity);
                pm._setupFileHandlers();

                activity.fileChooser.files = [{ name: "two-repos.zip", size: archive.byteLength }];
                fileHandlers.change();
                await readers[4].promise;

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Cannot load project from the file. Please check the file type."
                );
                expect(activity.sendAllToTrash).not.toHaveBeenCalled();
                expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
                expect(activity.storage.currentProject).toBe("Original Song");
                expect(activity.loading).toBe(false);
            } finally {
                document.getElementById = origGetEl;
            }
        }
    );

    it("rejects multi-project Planet backup ZIPs cleanly without replacing the active workspace", async () => {
        origFileReader = global.FileReader;
        const backupZip = makeZip([
            {
                name: "manifest.json",
                contents: JSON.stringify({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [
                        { file: "Aurora Melody.tb", ProjectName: "Aurora Melody" },
                        { file: "Solar Rhythm.tb", ProjectName: "Solar Rhythm" }
                    ]
                })
            },
            {
                name: "Aurora Melody.tb",
                contents: JSON.stringify([[0, "start", 0, 0, [null, null]]])
            },
            {
                name: "Solar Rhythm.tb",
                contents: JSON.stringify([[0, "start", 50, 50, [null, null]]])
            }
        ]);
        const archiveBuffer = backupZip.buffer.slice(
            backupZip.byteOffset,
            backupZip.byteOffset + backupZip.byteLength
        );
        const readers = [];
        class MockFR {
            constructor() {
                this.result = archiveBuffer;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn(() => {
                    this.promise = this.onload({ target: { result: this.result } });
                    return this.promise;
                });
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const origGetEl = document.getElementById;
        document.getElementById = jest.fn(id =>
            id === "canvasHolder" ? { addEventListener: jest.fn() } : origGetEl.call(document, id)
        );
        try {
            const fileHandlers = {};
            const activity = makeActivity({
                storage: { currentProject: "Original Song", removeItem: jest.fn() }
            });
            activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                fileHandlers[evt] = fn;
            });
            const pm = new ProjectManager(activity);
            pm._setupFileHandlers();

            activity.fileChooser.files = [
                { name: "musicblocks-projects-backup.zip", size: backupZip.byteLength }
            ];
            fileHandlers.change();
            await readers[4].promise;

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project from the file. Please check the file type."
            );
            expect(activity.sendAllToTrash).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(activity.storage.currentProject).toBe("Original Song");
            expect(activity.loading).toBe(false);
        } finally {
            document.getElementById = origGetEl;
        }
    });

    it("change handler rejects oversized or corrupt .zip archives while preserving workspace", async () => {
        origFileReader = global.FileReader;
        const readers = [];
        class MockFR {
            constructor() {
                this.result = new Uint8Array([1, 2, 3, 4]).buffer;
                this.onload = null;
                this.readAsArrayBuffer = jest.fn(() => {
                    this.promise = this.onload({ target: { result: this.result } });
                    return this.promise;
                });
                readers.push(this);
            }
            readAsText() {}
        }
        global.FileReader = MockFR;

        const origGetEl = document.getElementById;
        document.getElementById = jest.fn(id =>
            id === "canvasHolder" ? { addEventListener: jest.fn() } : origGetEl.call(document, id)
        );
        try {
            const fileHandlers = {};
            const activity = makeActivity({
                storage: { currentProject: "Existing Project", removeItem: jest.fn() }
            });
            activity.fileChooser.addEventListener = jest.fn((evt, fn) => {
                fileHandlers[evt] = fn;
            });
            const pm = new ProjectManager(activity);
            pm._setupFileHandlers();

            // Oversized archive rejected before reading
            activity.fileChooser.files = [{ name: "huge.zip", size: MAX_MXL_ARCHIVE_SIZE + 1 }];
            fileHandlers.change();
            expect(readers[4].readAsArrayBuffer).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project from the file. Please check the file type."
            );
            expect(activity.sendAllToTrash).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(activity.storage.currentProject).toBe("Existing Project");

            // Corrupt archive fails extraction cleanly
            activity.errorMsg.mockClear();
            activity.fileChooser.files = [{ name: "bad.zip", size: 4 }];
            fileHandlers.change();
            await readers[readers.length - 1].promise;
            expect(global.ErrorHandler.capture).toHaveBeenCalledWith(expect.any(Error), {
                operation: "zipImport"
            });
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project from the file. Please check the file type."
            );
            expect(activity.sendAllToTrash).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(activity.storage.currentProject).toBe("Existing Project");
            expect(activity.loading).toBe(false);
        } finally {
            document.getElementById = origGetEl;
        }
    });
});
