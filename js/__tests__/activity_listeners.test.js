const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createInstrumenter } = require("istanbul-lib-instrument");

describe("Activity Event Listener Management", () => {
    let Activity;
    let activity;
    let target;
    let listener;
    let setupDependenciesBody;
    let sandbox;

    beforeAll(() => {
        // Load activity.js manually to bypass RequireJS/Global complexity
        const activityPath = path.resolve(__dirname, "../activity.js");
        let code = fs.readFileSync(activityPath, "utf8");
        const fullSource = code;
        const extractAssignedFunctionBody = marker => {
            const start = fullSource.indexOf(marker);

            if (start === -1) {
                throw new Error(`Could not find ${marker} in activity.js`);
            }

            let end = start + marker.length;
            let braceDepth = 1;

            while (braceDepth > 0) {
                if (fullSource[end] === "{") braceDepth++;
                else if (fullSource[end] === "}") braceDepth--;
                end++;
            }

            return fullSource.slice(start + marker.length, end - 1);
        };

        setupDependenciesBody = new Function(
            extractAssignedFunctionBody("this.setupDependencies = () => {")
        );

        // Strip the instantiation and require calls at the end to prevent side effects
        // We look for 'const activity = new Activity();'
        const splitPoint = code.indexOf("const activity = new Activity();");
        if (splitPoint !== -1) {
            code = code.substring(0, splitPoint);
        }

        // Keep the canvas setup in the instrumented constructor alongside init().
        const setupBlocksContainerEventsMarker = "this._setupBlocksContainerEvents = () => {";
        const setupStart = fullSource.indexOf(setupBlocksContainerEventsMarker);
        if (setupStart === -1) {
            throw new Error(
                "Could not find _setupBlocksContainerEvents in activity.js; " +
                    "it may have been refactored, update this extraction."
            );
        }
        let setupEnd = setupStart + setupBlocksContainerEventsMarker.length;
        let braceDepth = 1;
        while (braceDepth > 0) {
            if (fullSource[setupEnd] === "{") braceDepth++;
            else if (fullSource[setupEnd] === "}") braceDepth--;
            setupEnd++;
        }
        setupEnd += 1; // Include the semicolon after the assignment.

        // Skip the heavy constructor setup around the retained assignments.
        const constructorMarker = "constructor() {";
        const initMarker = "this.init = async () => {";

        const constructorStart = code.indexOf(constructorMarker);
        const initStart = code.indexOf(initMarker);

        if (constructorStart === -1 || initStart === -1) {
            throw new Error("Could not locate Activity constructor or init()");
        }

        const constructorBodyStart = constructorStart + constructorMarker.length;

        // Find the end of the init() function assignment.
        let initEnd = initStart + initMarker.length;
        let initBraceDepth = 1;

        while (initBraceDepth > 0) {
            if (code[initEnd] === "{") initBraceDepth++;
            else if (code[initEnd] === "}") initBraceDepth--;
            initEnd++;
        }

        // Include the semicolon after:
        // this.init = async () => { ... };
        if (code[initEnd] === ";") {
            initEnd++;
        }

        // Find the closing brace of the constructor.
        let constructorEnd = constructorBodyStart;
        let constructorBraceDepth = 1;

        while (constructorBraceDepth > 0) {
            if (code[constructorEnd] === "{") constructorBraceDepth++;
            else if (code[constructorEnd] === "}") constructorBraceDepth--;
            constructorEnd++;
        }

        const constructorClosingBrace = constructorEnd - 1;

        // Replace skipped sections with whitespace while preserving newlines.
        // This keeps Istanbul's source line numbers aligned with activity.js.
        const preserveLines = source => source.replace(/[^\n]/g, " ");

        const beforeInitSource = code.slice(constructorBodyStart, initStart);

        const resizeSectionStart = beforeInitSource.indexOf(
            'const container = document.getElementById("canvasContainer");'
        );
        const resizeSectionEndMarker = "this._handleOrientationChangeResize = handleResize;";
        const resizeSectionEnd =
            beforeInitSource.indexOf(resizeSectionEndMarker, resizeSectionStart) +
            resizeSectionEndMarker.length;

        if (resizeSectionStart === -1 || resizeSectionEnd < resizeSectionEndMarker.length) {
            throw new Error("Could not locate window resize handler in activity.js");
        }

        const setupOffset = setupStart - constructorBodyStart;
        const setupEndOffset = setupEnd - constructorBodyStart;
        const beforeInit =
            preserveLines(beforeInitSource.slice(0, setupOffset)) +
            beforeInitSource.slice(setupOffset, setupEndOffset) +
            preserveLines(beforeInitSource.slice(setupEndOffset, resizeSectionStart)) +
            beforeInitSource.slice(resizeSectionStart, resizeSectionEnd) +
            preserveLines(beforeInitSource.slice(resizeSectionEnd));
        const afterInit = preserveLines(code.slice(initEnd, constructorClosingBrace));

        code =
            code.slice(0, constructorBodyStart) +
            " this._listeners = [];" +
            beforeInit +
            code.slice(initStart, initEnd) +
            " return;" +
            afterInit +
            code.slice(constructorClosingBrace);

        // Mock global environment required by activity.js
        sandbox = {
            window: global.window,
            document: global.document,
            console: global.console,
            _: key => key,
            define: () => {},
            require: () => {},
            setTimeout: (...args) => setTimeout(...args),
            clearTimeout: (...args) => clearTimeout(...args),
            requestAnimationFrame: callback => setTimeout(callback, 16),
            cancelAnimationFrame: id => clearTimeout(id),
            createjs: {},

            // Mock classes instantiated in constructor
            Turtles: class {},
            Palettes: class {},
            Blocks: class {},
            Logo: class {},
            LanguageBox: class {},
            ThemeBox: class {},
            SaveInterface: class {},
            StatsWindow: class {},
            Trashcan: class {},
            PasteBox: class {},
            HelpWidget: class {},

            // Globals
            globalActivity: null,
            _THIS_IS_MUSIC_BLOCKS_: true,
            LEADING: 0,
            MYDEFINES: []
        };

        // We need to execute the file.
        // Note: activity.js has 'export class Activity' or just 'class Activity'?
        // The file viewer showed:
        // 7833: }
        // 7835: const activity = new Activity();
        // and
        // 7845: define(MYDEFINES, compatibility => { ... });

        // So 'class Activity' IS defined in the file's top scope.
        // We can capture it by running the script in a context.

        // Expose Activity class to sandbox
        code += "\n this.Activity = Activity;";

        const instrumenter = createInstrumenter();
        code = instrumenter.instrumentSync(code, activityPath);

        sandbox.__coverage__ = global.__coverage__ || (global.__coverage__ = {});

        vm.createContext(sandbox);
        try {
            vm.runInContext(code, sandbox);
        } catch (e) {
            console.error("VM Execution Error:", e);
        }

        Activity = sandbox.Activity;
    });

    beforeEach(() => {
        if (!Activity) {
            console.error("Activity class not loaded");
            throw new Error("Could not load Activity class");
        }

        // Instantiate lightly - might need to mock constructor calls
        // Constructor does: this._listeners = []; this.prepSearchWidget(); ...
        // We might need to mock prototype methods that run in constructor to avoid side effects

        // Mock prototypes to silence constructor noise
        const originalPrep = Activity.prototype.prepSearchWidget;
        Activity.prototype.prepSearchWidget = () => {};
        Activity.prototype._create2Ddrag = () => {};
        Activity.prototype._createDrag = () => {};

        activity = new Activity();
        activity.setupDependencies = setupDependenciesBody.bind(activity);
        // Restore if needed, but for these tests we don't need them

        // Mock a DOM element as target
        target = document.createElement("div");
        listener = jest.fn();

        // Collaborators used by _setupBlocksContainerEvents; not under test,
        // just need to exist so setup doesn't throw.
        activity.stage = { on: jest.fn() };
        activity.resizeDebounce = false;
        activity.scrollBlockContainer = false;
        activity.blocksContainer = { x: 0, y: 0 };
        activity.refreshCanvas = jest.fn();
        activity.doLargerBlocks = jest.fn();
        activity.doSmallerBlocks = jest.fn();

        document.body.innerHTML = '<canvas id="myCanvas"></canvas>';
    });

    afterEach(() => {
        activity.cleanupEventListeners();
        document.body.innerHTML = "";
    });

    test("should track listeners when added", () => {
        activity.addEventListener(target, "click", listener);
        expect(activity._listeners).toHaveLength(1);
        expect(activity._listeners[0]).toEqual(
            expect.objectContaining({
                target,
                type: "click",
                listener
            })
        );
    });

    test("should remove listeners from tracking when removed", () => {
        activity.addEventListener(target, "click", listener);
        activity.removeEventListener(target, "click", listener);
        expect(activity._listeners).toHaveLength(0);
    });

    test("should handle object options in removeEventListener (robust equality)", () => {
        const options1 = { capture: true };
        const options2 = { capture: true }; // Different reference, same content

        activity.addEventListener(target, "click", listener, options1);

        // Should now work due to _areOptionsEqual normalization
        activity.removeEventListener(target, "click", listener, options2);
        expect(activity._listeners).toHaveLength(0);
    });

    test("should clean up all listeners", () => {
        const listenerHit = jest.fn();
        activity.addEventListener(target, "click", listenerHit);

        activity.cleanupEventListeners();

        expect(activity._listeners).toHaveLength(0);
    });

    test("should delegate idle watcher cleanup through _stopIdleWatcher", () => {
        activity._stopIdleWatcher = jest.fn();

        activity.cleanupEventListeners();

        expect(activity._stopIdleWatcher).toHaveBeenCalledTimes(1);
    });

    test("should handle boolean options vs object options", () => {
        // true === { capture: true } in our logic?
        // _areOptionsEqual logic: normalize boolean to boolean, object to !!opt.capture
        // so true -> true. { capture: true } -> true. They should match.

        activity.addEventListener(target, "click", listener, true);
        activity.removeEventListener(target, "click", listener, { capture: true });

        expect(activity._listeners).toHaveLength(0);
    });

    test("should restore resize listeners after dependency cleanup during initialization", async () => {
        activity._handleRepositionBlocksOnResize = jest.fn();
        activity._handleWindowResize = jest.fn();

        const getResizeListeners = () =>
            activity._listeners.filter(l => l.target === window && l.type === "resize");

        // Simulate listeners that existed before setupDependencies cleanup.
        activity.setupResizeListeners();
        expect(getResizeListeners()).toHaveLength(1);

        // Exercise the real setupDependencies lifecycle up to listener cleanup.
        activity._stopRenderLoop = jest.fn();

        const originalCleanup = activity.cleanupEventListeners.bind(activity);
        const stopAfterCleanup = new Error("stop after cleanup");

        activity.cleanupEventListeners = jest.fn(() => {
            originalCleanup();
            throw stopAfterCleanup;
        });

        expect(() => activity.setupDependencies()).toThrow(stopAfterCleanup);
        expect(getResizeListeners()).toHaveLength(0);

        activity.cleanupEventListeners = originalCleanup;

        // Exercise the real init lifecycle through resize registration.
        document.body.innerHTML = '<div id="loader"></div><canvas id="myCanvas"></canvas>';

        activity._initialized = false;
        activity._perfMark = jest.fn();
        activity.setupWindowBlurHandler = jest.fn();

        sandbox.doHardStopButton = jest.fn();

        const originalSetupResizeListeners = activity.setupResizeListeners.bind(activity);

        const stopAfterResizeSetup = new Error("stop after resize setup");

        activity.setupResizeListeners = jest.fn(() => {
            originalSetupResizeListeners();
            throw stopAfterResizeSetup;
        });

        await expect(activity.init()).rejects.toThrow(stopAfterResizeSetup);

        expect(getResizeListeners()).toHaveLength(1);

        expect(getResizeListeners().map(l => l.listener)).toEqual([activity._handleWindowResize]);

        delete sandbox.doHardStopButton;
    });

    test("should update the stage canvas during a window resize", () => {
        jest.useFakeTimers();

        Object.defineProperty(document, "hidden", {
            configurable: true,
            value: true
        });

        activity._onResize = jest.fn();
        activity.setupPaletteMenu = jest.fn();
        activity._handleRepositionBlocksOnResize = jest.fn();

        activity._handleWindowResize();

        jest.advanceTimersByTime(200);

        expect(activity._handleRepositionBlocksOnResize).toHaveBeenCalledTimes(1);
        expect(activity._onResize).toHaveBeenCalledWith(false);
        expect(activity.setupPaletteMenu).toHaveBeenCalledTimes(1);

        Object.defineProperty(document, "hidden", {
            configurable: true,
            value: false
        });

        jest.useRealTimers();
    });
    test("should not stack touch/wheel listeners across repeated _setupBlocksContainerEvents calls", () => {
        activity._setupBlocksContainerEvents();
        activity._setupBlocksContainerEvents();
        activity._setupBlocksContainerEvents();

        const myCanvas = document.getElementById("myCanvas");
        const countByType = type =>
            activity._listeners.filter(l => l.type === type && l.target === myCanvas).length;

        expect(countByType("touchstart")).toBe(1);
        expect(countByType("touchmove")).toBe(1);
        expect(countByType("touchend")).toBe(1);
        expect(countByType("touchcancel")).toBe(1);
        expect(countByType("wheel")).toBe(1);
    });

    test("only a second finger cancels a pending block drag on the canvas", () => {
        activity.blocks = { cancelTouchDrag: jest.fn() };
        activity._setupBlocksContainerEvents();
        const canvas = document.getElementById("myCanvas");
        const touches = [{ clientX: 10, clientY: 20 }];
        canvas.dispatchEvent(Object.assign(new Event("touchstart"), { touches }));
        expect(activity.blocks.cancelTouchDrag).not.toHaveBeenCalled();

        touches.push({ clientX: 60, clientY: 20 });
        canvas.dispatchEvent(Object.assign(new Event("touchstart"), { touches }));
        expect(activity.blocks.cancelTouchDrag).toHaveBeenCalledTimes(1);
    });

    test("does not reuse pinch coordinates after a touch is cancelled", () => {
        activity._setupBlocksContainerEvents();
        const canvas = document.getElementById("myCanvas");
        const dispatch = (type, ...xs) => {
            const event = new Event(type, { cancelable: true });
            Object.defineProperty(event, "touches", {
                value: xs.map(clientX => ({ clientX, clientY: 0 }))
            });
            canvas.dispatchEvent(event);
        };

        dispatch("touchstart", 0, 50);
        dispatch("touchstart", 0, 50, 75);
        dispatch("touchcancel", 0, 50);
        dispatch("touchmove", 0, 100);

        expect(activity.doLargerBlocks).not.toHaveBeenCalled();

        dispatch("touchend");
        dispatch("touchstart", 0, 50);
        dispatch("touchmove", 0, 100);

        expect(activity.doLargerBlocks).toHaveBeenCalledTimes(1);
    });

    test("should remove previous touch listeners before adding new ones on rerun", () => {
        const removeSpy = jest.spyOn(activity, "removeEventListener");
        const myCanvas = document.getElementById("myCanvas");

        activity._setupBlocksContainerEvents();
        expect(removeSpy).not.toHaveBeenCalled();

        activity._setupBlocksContainerEvents();

        expect(removeSpy).toHaveBeenCalledWith(myCanvas, "touchstart", expect.any(Function), {
            passive: true
        });
        expect(removeSpy).toHaveBeenCalledWith(myCanvas, "touchmove", expect.any(Function), {
            passive: false
        });
        expect(removeSpy).toHaveBeenCalledWith(myCanvas, "touchend", expect.any(Function));
    });

    describe("_layOutWhenVisible", () => {
        let hidden;
        const setHidden = value => {
            hidden = value;
            document.dispatchEvent(new Event("visibilitychange"));
        };
        const pending = () => activity._listeners.filter(l => l.type === "visibilitychange");

        beforeEach(() => {
            Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
            activity._onResize = jest.fn();
        });

        afterEach(() => delete document.hidden);

        test("lays out at once in a visible tab", () => {
            hidden = false;
            activity._layOutWhenVisible();

            expect(activity._onResize.mock.calls).toEqual([[true]]);
            expect(pending()).toHaveLength(0);
        });

        test("waits in a hidden tab, then lays out exactly once", () => {
            hidden = true;
            activity._layOutWhenVisible();
            setHidden(true);
            expect(activity._onResize).not.toHaveBeenCalled();

            setHidden(false);
            setHidden(true);
            setHidden(false);

            expect(activity._onResize.mock.calls).toEqual([[true]]);
            expect(pending()).toHaveLength(0);
        });

        test("cleanup removes the pending listener", () => {
            hidden = true;
            activity._layOutWhenVisible();
            expect(pending()).toHaveLength(1);

            activity.cleanupEventListeners();
            setHidden(false);

            expect(activity._onResize).not.toHaveBeenCalled();
        });
    });
});
