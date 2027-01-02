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

const { loadActivitySandbox } = require("./helpers/activity-vm-sandbox");
const { getDrawingArea } = require("../utils/play-only-mode");

// This test only exercises Activity's own toolbar-delegation methods, so
// setupProjectManager stays mocked (the shared helper's default) rather than
// wiring in the real ProjectManager - that real wiring is covered by
// activity-projectmanager-integration.test.js.
const loadActivityClass = (overrides = {}) =>
    loadActivitySandbox({
        overrides: {
            getDrawingArea,
            createjs: {
                Tween: {
                    hasActiveTweens: jest.fn(() => false)
                }
            },
            closeWidgets: jest.fn(),
            requestAnimationFrame: (...args) => global.requestAnimationFrame(...args),
            cancelAnimationFrame: (...args) => global.cancelAnimationFrame(...args),
            ...overrides
        }
    });

describe("Activity Toolbar Integration", () => {
    let Activity;
    let activity;
    let mockElement;
    let announceToScreenReader;
    let errorHandler;

    beforeAll(() => {
        const sandbox = loadActivityClass();
        Activity = sandbox.Activity;
        announceToScreenReader = sandbox.announceToScreenReader;
        errorHandler = sandbox.ErrorHandler;
    });

    beforeEach(() => {
        announceToScreenReader.mockClear();
        errorHandler.capture.mockClear();

        // Setup clean mocks for each test
        mockElement = {
            id: "",
            classList: {
                contains: jest.fn(() => false),
                add: jest.fn(),
                remove: jest.fn()
            },
            style: {
                display: "none",
                visibility: "hidden"
            },
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            appendChild: jest.fn(),
            querySelector: jest.fn(() => null),
            querySelectorAll: jest.fn(() => []),
            innerHTML: "",
            offsetHeight: 40,
            click: jest.fn()
        };

        document.getElementById = jest.fn(id => {
            if (id === "samplerPrompt") return null;
            return mockElement;
        });
        document.getElementsByClassName = jest.fn(() => []);

        window.platformColor = { stopIconcolor: "red" };
        global.platformColor = window.platformColor;

        activity = new Activity();

        // Inject toolbar mock
        activity.toolbar = {
            highlightStop: jest.fn(),
            resetStop: jest.fn(),
            dimThenRestoreStop: jest.fn(),
            stopIconColorWhenPlaying: "blue"
        };

        // Inject toolbarController mock
        activity.toolbarController = {
            runFast: jest.fn(),
            runSlow: jest.fn(),
            runStep: jest.fn(),
            hardStop: jest.fn()
        };

        // Inject turtles and blocks mocks
        activity.turtles = {
            running: jest.fn(() => false),
            isShrunk: jest.fn(() => false)
        };

        activity.blocks = {
            activeBlock: null,
            hideBlocks: jest.fn(),
            showBlocks: jest.fn(),
            isLoading: jest.fn(() => false),
            runAfterLoad: jest.fn()
        };

        activity.logo = {
            _alreadyRunning: false,
            doStopTurtles: jest.fn(),
            turtleDelay: 0,
            tempo: {
                isMoving: false,
                pause: jest.fn(),
                resume: jest.fn()
            }
        };

        activity.paste = {
            style: { visibility: "hidden" }
        };

        activity.searchWidget = {
            style: { visibility: "hidden" }
        };

        activity.helpfulSearchWidget = {
            style: { visibility: "hidden" }
        };

        activity.textMsg = jest.fn();

        global.window.widgetWindows = {
            isOpen: jest.fn(() => false),
            openWindows: {}
        };

        global.hideDOMLabel = jest.fn();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    test("keeps coordinate grids aligned with the turtle stage after resize", () => {
        const canvas = { width: 0, height: 0, style: {} };
        const overlayCanvas = { width: 0, height: 0 };
        const makeBitmap = () => ({ x: 0, y: 0 });
        const gridNames = [
            "cartesian",
            "polar",
            "treble",
            "grand",
            "soprano",
            "alto",
            "tenor",
            "bass"
        ];
        const accidentalNames = ["grand", "treble", "soprano", "alto", "tenor", "bass"];

        activity.canvas = canvas;
        activity.stage = { canvas, scaleX: 1, scaleY: 1 };
        activity.toolbarHeight = 80;
        activity.turtleBlocksScale = 1;
        activity.turtles = {
            doScale: jest.fn(),
            getTurtleCount: jest.fn(() => 0)
        };
        activity.boundary = { setScale: jest.fn() };
        activity.trashcan = { resizeEvent: jest.fn() };
        activity.setupPaletteMenu = jest.fn();
        activity.palettes = { setMobile: jest.fn() };
        activity.blocks = { checkBounds: jest.fn() };

        activity.gridContainer = makeBitmap();
        for (const name of gridNames) {
            activity[`${name}Bitmap`] = makeBitmap();
        }

        for (const name of accidentalNames) {
            activity[`${name}SharpBitmap`] = Array.from({ length: 7 }, makeBitmap);
            activity[`${name}FlatBitmap`] = Array.from({ length: 7 }, makeBitmap);
        }

        document.getElementById = jest.fn(id =>
            id === "overlayCanvas" ? overlayCanvas : mockElement
        );

        activity._onResize(true);

        expect(activity.cartesianBitmap.y).toBe(
            canvas.height / (2 * activity.turtleBlocksScale) - 450 + activity.toolbarHeight
        );
        expect(activity.grandSharpBitmap[1].y).toBe(
            canvas.height / (2 * activity.turtleBlocksScale) - 412.5 + activity.toolbarHeight
        );
    });

    test.each([
        // The paper is as high as the screen without the toolbar and the floating buttons.
        ["shrinks the drawing and its grids to fit a phone", 390, 844, [0.325, 64, 72], 1200, 2178],
        ["leaves them at full size on a large screen", 1280, 800, [1, 0, 0], 1280, 800]
    ])("_onResize %s", (_, width, height, area, paperWidth, paperHeight) => {
        const [scale, top, bottom] = area;
        const originalSize = [window.innerWidth, window.innerHeight];
        const originalOuterHeight = window.outerHeight;
        const canvas = { width: 0, height: 0, style: {} };
        const overlayCanvas = { width: 0, height: 0 };
        const makeBitmap = () => ({ x: 0, y: 0 });
        activity.canvas = canvas;
        activity.stage = { canvas, scaleX: 1, scaleY: 1 };
        activity.toolbarHeight = 0;
        activity.turtles = { doScale: jest.fn(), getTurtleCount: jest.fn(() => 0) };
        activity.boundary = { setScale: jest.fn() };
        activity.trashcan = { resizeEvent: jest.fn() };
        activity.setupPaletteMenu = jest.fn();
        activity.palettes = { setMobile: jest.fn() };
        activity.blocks = { checkBounds: jest.fn() };
        activity.gridContainer = makeBitmap();
        activity.cartesianBitmap = makeBitmap();
        activity.polarBitmap = makeBitmap();
        for (const name of ["grand", "treble", "soprano", "alto", "tenor", "bass"]) {
            activity[`${name}Bitmap`] = makeBitmap();
            activity[`${name}SharpBitmap`] = Array.from({ length: 7 }, makeBitmap);
            activity[`${name}FlatBitmap`] = Array.from({ length: 7 }, makeBitmap);
        }
        document.getElementById = jest.fn(id =>
            id === "overlayCanvas" ? overlayCanvas : mockElement
        );

        try {
            window.innerWidth = width;
            window.innerHeight = height;
            // The address bar of the browser is not part of the page.
            window.outerHeight = height + 129;
            activity._onResize(true);
        } finally {
            [window.innerWidth, window.innerHeight] = originalSize;
            window.outerHeight = originalOuterHeight;
        }

        expect(activity.turtles.doScale).toHaveBeenCalledWith(width, height, ...area);
        expect(overlayCanvas).toEqual({ width: paperWidth, height: paperHeight });
        // The middle of the 1200x900 grid is the middle of the drawing.
        const grid = activity.gridContainer;
        expect(grid.scaleX).toBeCloseTo(scale);
        expect(grid.x + (activity.cartesianBitmap.x + 600) * grid.scaleX).toBeCloseTo(width / 2);
        expect(grid.y + (activity.cartesianBitmap.y + 450) * grid.scaleY).toBeCloseTo(
            (top + height - bottom) / 2
        );
    });

    test("getStageX returns units of the drawing when it is shrunk to fit the screen", () => {
        activity.turtles = { scale: 0.5, screenX2turtleX: jest.fn(x => x - 390) };
        activity.turtleBlocksScale = 2;
        activity.stageX = 600;

        // 600 canvas pixels are 300 CSS pixels, which are 600 units of the drawing.
        expect(activity.getStageX()).toBe(210);
    });

    test("_onResize preserves and restores scroll buffer after resizing overlayCanvas", () => {
        const makeBitmap = () => ({ x: 0, y: 0, scaleX: 1, scaleY: 1 });
        const canvas = { width: 800, height: 600, style: {} };
        const overlayCanvas = { width: 800, height: 600 };
        const events = [];
        const painter = {
            doClear: jest.fn(() => events.push("doClear")),
            restoreScrollBuffer: jest.fn(() => events.push("restoreScrollBuffer"))
        };
        const mockElement = {
            style: {},
            innerHTML: "",
            scrollWidth: 0,
            clientWidth: 0,
            offsetWidth: 0,
            offsetHeight: 0,
            getBoundingClientRect: () => ({ width: 800, height: 600 }),
            classList: { contains: jest.fn(() => false), add: jest.fn(), remove: jest.fn() }
        };
        const gridNames = [
            "cartesian",
            "polar",
            "grand",
            "treble",
            "soprano",
            "alto",
            "tenor",
            "bass"
        ];
        const accidentalNames = ["grand", "treble", "soprano", "alto", "tenor", "bass"];

        activity.canvas = canvas;
        activity.stage = { canvas, scaleX: 1, scaleY: 1 };
        activity.toolbarHeight = 80;
        activity.turtleBlocksScale = 1;
        activity.turtles = {
            doScale: jest.fn(),
            getTurtleCount: jest.fn(() => 1),
            getTurtle: jest.fn(() => ({ painter }))
        };
        activity.boundary = { setScale: jest.fn() };
        activity.trashcan = { resizeEvent: jest.fn() };
        activity.setupPaletteMenu = jest.fn();
        activity.palettes = { setMobile: jest.fn() };
        activity.blocks = { checkBounds: jest.fn() };

        activity.gridContainer = makeBitmap();
        for (const name of gridNames) {
            activity[`${name}Bitmap`] = makeBitmap();
        }
        for (const name of accidentalNames) {
            activity[`${name}SharpBitmap`] = Array.from({ length: 7 }, makeBitmap);
            activity[`${name}FlatBitmap`] = Array.from({ length: 7 }, makeBitmap);
        }

        document.getElementById = jest.fn(id =>
            id === "overlayCanvas" ? overlayCanvas : mockElement
        );

        activity._onResize(true);

        expect(painter.doClear).toHaveBeenCalledWith(false, false, true, true);
        expect(painter.restoreScrollBuffer).toHaveBeenCalledTimes(1);
        expect(events).toEqual(["doClear", "restoreScrollBuffer"]);
    });

    describe("_doFastButton", () => {
        test("calls highlightStop and delegates runFast when not already running", () => {
            activity.turtles.running.mockReturnValue(false);
            activity.logo.turtleDelay = 100;

            activity._doFastButton("normal-env");

            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("red");
            expect(activity.toolbarController.runFast).toHaveBeenCalledWith("normal-env", 100);
        });

        test("calls dimThenRestoreStop when running and currentDelay is 0", () => {
            activity.turtles.running.mockReturnValue(true);
            activity.logo.turtleDelay = 0;

            activity._doFastButton("normal-env");

            expect(activity.toolbar.dimThenRestoreStop).toHaveBeenCalledWith("red");
            expect(activity.toolbarController.runFast).toHaveBeenCalledWith("normal-env", 0);
        });

        test("pauses and resumes tempo when tempoWidgetID is present in DOM", () => {
            activity.turtles.running.mockReturnValue(false);
            activity.logo.tempo.isMoving = true;
            const tempoTitle = document.createElement("div");
            tempoTitle.id = "tempoWidgetID";
            document.body.appendChild(tempoTitle);

            activity._doFastButton("normal-env");

            expect(activity.logo.tempo.pause).toHaveBeenCalled();
            expect(activity.logo.tempo.resume).toHaveBeenCalled();

            document.body.removeChild(tempoTitle);
        });
    });

    describe("_doStepButton", () => {
        test("calls highlightStop when didRunStart is 'started'", () => {
            activity.toolbarController.runStep.mockReturnValue("started");

            activity._doStepButton();

            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("blue");
            expect(activity.toolbar.resetStop).not.toHaveBeenCalled();
        });

        test("calls resetStop when didRunStart is 'stopped'", () => {
            activity.toolbarController.runStep.mockReturnValue("stopped");

            activity._doStepButton();

            expect(activity.toolbar.resetStop).toHaveBeenCalled();
            expect(activity.toolbar.highlightStop).not.toHaveBeenCalled();
        });
    });

    describe("while a project is loading", () => {
        // Finishes the load: runs what was waiting on runAfterLoad(), as Blocks does.
        const finishLoad = () => {
            activity.blocks.isLoading.mockReturnValue(false);
            const callbacks = [...new Set(activity.blocks.runAfterLoad.mock.calls.map(c => c[0]))];
            callbacks.forEach(callback => callback());
        };

        beforeEach(() => {
            activity.blocks.isLoading.mockReturnValue(true);
        });

        test("Play waits for the load, then runs the project", () => {
            activity._doFastButton("normal-env");

            expect(activity.toolbarController.runFast).not.toHaveBeenCalled();
            expect(activity.toolbar.highlightStop).not.toHaveBeenCalled();

            finishLoad();

            expect(activity.toolbarController.runFast).toHaveBeenCalledTimes(1);
            expect(activity.toolbarController.runFast).toHaveBeenCalledWith("normal-env", 0);
        });

        describe("while audio starts", () => {
            // A startAudio() whose promise the test settles.
            let settleAudio;
            const flush = () => new Promise(resolve => setTimeout(resolve, 0));

            beforeEach(() => {
                activity.logo.synth = {
                    startAudio: jest.fn(
                        () =>
                            new Promise((resolve, reject) => {
                                settleAudio = { resolve, reject };
                            })
                    )
                };
            });

            test("Play unlocks audio during the click and runs after the load and audio", async () => {
                activity._doFastButton("normal-env");
                expect(activity.logo.synth.startAudio).toHaveBeenCalledTimes(1);

                finishLoad();
                await flush();
                expect(activity.toolbarController.runFast).not.toHaveBeenCalled();

                settleAudio.resolve();
                await flush();
                expect(activity.toolbarController.runFast).toHaveBeenCalledTimes(1);
            });

            test("Play runs even if audio fails to start", async () => {
                activity._doFastButton("normal-env");
                finishLoad();
                settleAudio.reject(new Error("blocked"));
                await flush();

                expect(activity.toolbarController.runFast).toHaveBeenCalledTimes(1);
            });

            test("Play handles an audio failure while the project is still loading", async () => {
                const unhandled = [];
                const onUnhandled = reason => unhandled.push(reason);
                process.on("unhandledRejection", onUnhandled);
                try {
                    activity._doFastButton("normal-env");
                    settleAudio.reject(new Error("blocked"));
                    await flush();
                    await flush();
                    expect(unhandled).toEqual([]);

                    finishLoad();
                    await flush();
                    expect(activity.toolbarController.runFast).toHaveBeenCalledTimes(1);
                } finally {
                    process.off("unhandledRejection", onUnhandled);
                }
            });

            test("Play waits for a load that starts while audio starts", async () => {
                activity.blocks.isLoading.mockReturnValue(false);
                activity._doFastButton("normal-env");

                activity.blocks.isLoading.mockReturnValue(true);
                settleAudio.resolve();
                await flush();
                expect(activity.toolbarController.runFast).not.toHaveBeenCalled();

                finishLoad();
                expect(activity.toolbarController.runFast).toHaveBeenCalledTimes(1);
            });

            test("a newer press replaces a Play waiting for a load that started during audio", async () => {
                activity.blocks.isLoading.mockReturnValue(false);
                activity._doFastButton("normal-env");
                activity.blocks.isLoading.mockReturnValue(true);
                settleAudio.resolve();
                await flush();

                activity._doSlowButton();
                finishLoad();

                expect(activity.toolbarController.runSlow).toHaveBeenCalledTimes(1);
                expect(activity.toolbarController.runFast).not.toHaveBeenCalled();
            });

            test("a newer Run slowly replaces a Play still waiting for audio", async () => {
                activity._doFastButton("normal-env");
                activity._doSlowButton();
                finishLoad();
                settleAudio.resolve();
                await flush();

                expect(activity.toolbarController.runSlow).toHaveBeenCalledTimes(1);
                expect(activity.toolbarController.runFast).not.toHaveBeenCalled();
            });

            test("a newer Run step by step replaces Play after the load as well", async () => {
                activity.blocks.isLoading.mockReturnValue(false);
                activity._doFastButton("normal-env");
                activity._doStepButton();
                settleAudio.resolve();
                await flush();

                expect(activity.toolbarController.runStep).toHaveBeenCalledTimes(1);
                expect(activity.toolbarController.runFast).not.toHaveBeenCalled();
            });

            test("Stop cancels a Play still waiting for audio", async () => {
                activity.blocks.isLoading.mockReturnValue(false);
                activity.toolbarController.hardStop.mockReturnValue(true);
                activity._doFastButton("normal-env");
                activity._doHardStopButton(false);
                settleAudio.resolve();
                await flush();

                expect(activity.toolbarController.runFast).not.toHaveBeenCalled();
            });
        });

        test("Stop cancels a run waiting for the load", () => {
            activity.toolbarController.hardStop.mockReturnValue(true);
            activity._doSlowButton();
            activity._doHardStopButton(false);
            finishLoad();

            expect(activity.toolbarController.runSlow).not.toHaveBeenCalled();
        });

        test("a Stop that does not stop, on losing focus, keeps the waiting run", () => {
            activity.toolbarController.hardStop.mockReturnValue(false);
            activity._doSlowButton();
            activity._doHardStopButton(true);
            finishLoad();

            expect(activity.toolbarController.runSlow).toHaveBeenCalledTimes(1);
        });

        test("Run slowly and Run step by step also wait for the load", () => {
            activity._doSlowButton();
            expect(activity.toolbarController.runSlow).not.toHaveBeenCalled();
            finishLoad();
            expect(activity.toolbarController.runSlow).toHaveBeenCalledTimes(1);

            activity.blocks.isLoading.mockReturnValue(true);
            activity.blocks.runAfterLoad.mockClear();
            activity.toolbarController.runStep.mockReturnValue("started");
            activity._doStepButton();
            expect(activity.toolbarController.runStep).not.toHaveBeenCalled();
            finishLoad();
            expect(activity.toolbarController.runStep).toHaveBeenCalledTimes(1);
            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("blue");
        });

        test("runs only the last of several presses, and only once", () => {
            activity._doFastButton("normal-env");
            activity._doFastButton("normal-env");
            activity._doSlowButton();

            expect(new Set(activity.blocks.runAfterLoad.mock.calls.map(c => c[0])).size).toBe(1);

            finishLoad();
            activity._runActionAfterLoad();

            expect(activity.toolbarController.runFast).not.toHaveBeenCalled();
            expect(activity.toolbarController.runSlow).toHaveBeenCalledTimes(1);
        });
    });

    describe("_doHardStopButton", () => {
        test("calls resetStop when stopped successfully", () => {
            activity.toolbarController.hardStop.mockReturnValue(true);

            activity._doHardStopButton(false);

            expect(activity.toolbar.resetStop).toHaveBeenCalled();
        });

        test("does not call resetStop when stopped unsuccessfully", () => {
            activity.toolbarController.hardStop.mockReturnValue(false);

            activity._doHardStopButton(false);

            expect(activity.toolbar.resetStop).not.toHaveBeenCalled();
        });

        test("pauses tempo when tempoWidgetID is present in DOM", () => {
            activity.toolbarController.hardStop.mockReturnValue(true);
            activity.logo.tempo.isMoving = true;
            const tempoTitle = document.createElement("div");
            tempoTitle.id = "tempoWidgetID";
            document.body.appendChild(tempoTitle);

            activity._doHardStopButton(false);

            expect(activity.logo.tempo.pause).toHaveBeenCalled();

            document.body.removeChild(tempoTitle);
        });
    });

    describe("onStopTurtle", () => {
        test("calls resetStop when execution finishes", () => {
            activity.onStopTurtle();

            expect(activity.toolbar.resetStop).toHaveBeenCalled();
        });

        test("announces that execution stopped without showing a visible notification", () => {
            activity.onStopTurtle();

            expect(announceToScreenReader).toHaveBeenCalledWith("Program stopped.");
            expect(activity.textMsg).not.toHaveBeenCalled();
        });
    });

    describe("onRunTurtle", () => {
        test("announces that execution started without showing a visible notification", () => {
            activity.onRunTurtle();

            expect(announceToScreenReader).toHaveBeenCalledWith("Program running.");
            expect(activity.textMsg).not.toHaveBeenCalled();
        });
    });

    describe("onRunTurtle", () => {
        // Logo calls onRunTurtle() from runLogoCommands(), which is the one
        // point every way of starting a project passes through -- including a
        // click on a Start block, which never goes near the toolbar handlers.
        test("shows the stop button when execution starts", () => {
            activity.onRunTurtle();

            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("red");
        });

        test("is the mirror image of onStopTurtle", () => {
            activity.onRunTurtle();
            expect(activity.toolbar.highlightStop).toHaveBeenCalledTimes(1);
            expect(activity.toolbar.resetStop).not.toHaveBeenCalled();

            activity.onStopTurtle();
            expect(activity.toolbar.resetStop).toHaveBeenCalledTimes(1);
            expect(activity.toolbar.highlightStop).toHaveBeenCalledTimes(1);
        });
    });
    describe("beforeunload event", () => {
        test("calls __saveLocally", () => {
            activity.__saveLocally = jest.fn();
            activity._stopRenderLoop = jest.fn();

            activity._handleBeforeUnload();

            expect(activity.__saveLocally).toHaveBeenCalled();
        });

        test("calls saveLocally when it differs from __saveLocally", () => {
            activity.__saveLocally = jest.fn();
            activity.saveLocally = jest.fn();
            activity._stopRenderLoop = jest.fn();

            activity._handleBeforeUnload();

            expect(activity.saveLocally).toHaveBeenCalled();
        });

        test("calls _stopAutoSave if it exists", () => {
            activity.__saveLocally = jest.fn();
            activity._stopRenderLoop = jest.fn();
            activity._stopAutoSave = jest.fn();

            activity._handleBeforeUnload();

            expect(activity._stopAutoSave).toHaveBeenCalled();
        });
    });

    describe("Render Loop (_startRenderLoop and _stopRenderLoop)", () => {
        let rafCallbacks;
        let nextRafId;
        let originalRaf;
        let originalCaf;

        beforeEach(() => {
            rafCallbacks = new Map();
            nextRafId = 1;
            originalRaf = global.requestAnimationFrame;
            originalCaf = global.cancelAnimationFrame;

            global.requestAnimationFrame = jest.fn(cb => {
                const id = nextRafId++;
                rafCallbacks.set(id, cb);
                return id;
            });
            global.cancelAnimationFrame = jest.fn(id => {
                rafCallbacks.delete(id);
            });
            window.requestAnimationFrame = global.requestAnimationFrame;
            window.cancelAnimationFrame = global.cancelAnimationFrame;

            activity.stage = {
                update: jest.fn()
            };
            activity.selectionController = {
                isDragging: false,
                isSelecting: false
            };
            activity.gifAnimator = null;
            activity.blocks = null;
            activity.blocksContainer = null;
            activity.stageDirty = false;
            activity._renderLoopRunning = false;
            activity._renderLoopRafId = null;
        });

        afterEach(() => {
            global.requestAnimationFrame = originalRaf;
            global.cancelAnimationFrame = originalCaf;
            window.requestAnimationFrame = originalRaf;
            window.cancelAnimationFrame = originalCaf;
        });

        const flushRaf = id => {
            const cb = rafCallbacks.get(id);
            if (cb) {
                rafCallbacks.delete(id);
                cb();
            }
        };

        test("does not schedule a new RAF when already running", () => {
            activity._renderLoopRunning = true;
            activity._startRenderLoop();
            expect(global.requestAnimationFrame).not.toHaveBeenCalled();
        });

        test("renderLoop returns early if loop was stopped before callback executes", () => {
            activity._startRenderLoop();
            const rafId = activity._renderLoopRafId;
            activity._renderLoopRunning = false;

            flushRaf(rafId);
            expect(activity.stage.update).not.toHaveBeenCalled();
        });

        test("re-queues RAF when stage is not yet initialized", () => {
            activity.stage = null;
            activity._startRenderLoop();
            const firstId = activity._renderLoopRafId;

            flushRaf(firstId);
            expect(activity._renderLoopRafId).not.toBeNull();
            expect(activity._renderLoopRafId).not.toBe(firstId);
        });

        test("performs clean render, clears stageDirty before update, and transitions to idle when clean", () => {
            let stageDirtyDuringUpdate = null;
            activity.stage.update = jest.fn(() => {
                stageDirtyDuringUpdate = activity.stageDirty;
            });
            activity.stageDirty = true;

            activity._startRenderLoop();
            const rafId = activity._renderLoopRafId;

            flushRaf(rafId);

            expect(activity.stage.update).toHaveBeenCalledTimes(1);
            expect(stageDirtyDuringUpdate).toBe(false);
            expect(activity.stageDirty).toBe(false);
            expect(activity._renderLoopRunning).toBe(false);
            expect(activity._renderLoopRafId).toBeNull();
        });

        test("transitions to idle immediately when called with clean stage and no active animations", () => {
            activity.stageDirty = false;

            activity._startRenderLoop();
            const rafId = activity._renderLoopRafId;

            flushRaf(rafId);

            expect(activity.stage.update).not.toHaveBeenCalled();
            expect(activity._renderLoopRunning).toBe(false);
            expect(activity._renderLoopRafId).toBeNull();
        });

        test("re-queues next frame if stageDirty is set during stage.update()", () => {
            activity.stage.update = jest.fn(() => {
                activity.stageDirty = true;
            });
            activity.stageDirty = true;

            activity._startRenderLoop();
            const firstId = activity._renderLoopRafId;

            flushRaf(firstId);

            expect(activity.stage.update).toHaveBeenCalledTimes(1);
            expect(activity._renderLoopRunning).toBe(true);
            expect(activity._renderLoopRafId).not.toBeNull();
            expect(activity._renderLoopRafId).not.toBe(firstId);
        });

        test("recomputes viewport culling when container position changes", () => {
            const updateCullingSpy = jest.fn();
            activity.blocks = { _updateViewportCulling: updateCullingSpy };
            activity.blocksContainer = { x: 120, y: 340 };
            activity._lastCullContainerX = 0;
            activity._lastCullContainerY = 0;
            activity.stageDirty = true;

            activity._startRenderLoop();
            const rafId = activity._renderLoopRafId;

            flushRaf(rafId);

            expect(updateCullingSpy).toHaveBeenCalledTimes(1);
            expect(activity._lastCullContainerX).toBe(120);
            expect(activity._lastCullContainerY).toBe(340);
        });

        test("catches error during stage.update, sets stageDirty to retry, logs error, and retries in next frame", () => {
            const renderError = new Error("Stage update failed");
            let updateAttempts = 0;
            activity.stage.update = jest.fn(() => {
                updateAttempts++;
                if (updateAttempts === 1) {
                    throw renderError;
                }
            });
            activity.stageDirty = true;

            activity._startRenderLoop();
            const firstId = activity._renderLoopRafId;

            flushRaf(firstId);

            expect(errorHandler.capture).toHaveBeenCalledWith(renderError, {
                operation: "renderFrame"
            });
            expect(activity.stageDirty).toBe(true);
            expect(activity._renderLoopRunning).toBe(true);
            const secondId = activity._renderLoopRafId;
            expect(secondId).not.toBeNull();
            expect(secondId).not.toBe(firstId);

            // Second frame retries stage.update and completes cleanly
            flushRaf(secondId);

            expect(activity.stage.update).toHaveBeenCalledTimes(2);
            expect(activity.stageDirty).toBe(false);
            expect(activity._renderLoopRunning).toBe(false);
            expect(activity._renderLoopRafId).toBeNull();
        });

        test("keeps loop running when active tweens, active gifs, or interactions are ongoing", () => {
            activity.stageDirty = true;
            activity.selectionController.isDragging = true;

            activity._startRenderLoop();
            const firstId = activity._renderLoopRafId;

            flushRaf(firstId);

            expect(activity.stage.update).toHaveBeenCalledTimes(1);
            expect(activity._renderLoopRunning).toBe(true);
            expect(activity._renderLoopRafId).not.toBeNull();
            expect(activity._renderLoopRafId).not.toBe(firstId);
        });

        test("keeps loop running when selection is active", () => {
            activity.stageDirty = true;
            activity.selectionController.isSelecting = true;

            activity._startRenderLoop();
            const firstId = activity._renderLoopRafId;

            flushRaf(firstId);

            expect(activity._renderLoopRunning).toBe(true);
            expect(activity._renderLoopRafId).not.toBeNull();
        });

        test("keeps loop running when active GIFs are playing", () => {
            activity.stageDirty = true;
            activity.gifAnimator = { getActiveCount: () => 2 };

            activity._startRenderLoop();
            const firstId = activity._renderLoopRafId;

            flushRaf(firstId);

            expect(activity._renderLoopRunning).toBe(true);
            expect(activity._renderLoopRafId).not.toBeNull();
        });

        test("_stopRenderLoop stops running state and cancels active RAF", () => {
            activity._renderLoopRunning = true;
            activity._renderLoopRafId = 99;

            activity._stopRenderLoop();

            expect(activity._renderLoopRunning).toBe(false);
            expect(activity._renderLoopRafId).toBeNull();
            expect(global.cancelAnimationFrame).toHaveBeenCalledWith(99);
        });
    });

    describe("loading over a running program", () => {
        const project = [[0, "start", 0, 0, [null, null, null]]];

        beforeEach(() => {
            activity.turtles.running = jest.fn(() => true);
            activity.palettes = { dict: {} };
            Object.assign(activity.blocks, {
                palettes: activity.palettes,
                blockList: [],
                visible: true,
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                trimTrashHistory: jest.fn(),
                loadNewBlocks: jest.fn(),
                adjustDocks: jest.fn()
            });
            activity.blocksContainer = { x: 0, y: 0 };
            activity.refreshCanvas = jest.fn();
            activity.saveLocally = jest.fn();
            activity.stage = {
                dispatchEvent: jest.fn(),
                addEventListener: jest.fn(),
                removeAllEventListeners: jest.fn()
            };
            activity.toolbarController.hardStop = jest.fn(() => true);
        });

        const expectStopBeforeLoad = () => {
            expect(activity.toolbarController.hardStop).toHaveBeenCalledTimes(1);
            expect(activity.toolbarController.hardStop.mock.invocationCallOrder[0]).toBeLessThan(
                activity.blocks._beginDeferCheckBounds.mock.invocationCallOrder[0]
            );
        };

        test("a practice lesson stops the program first", () => {
            const { PracticeUI } = require("../practiceLessons/practiceUI");

            PracticeUI.loadProjectData(activity, project);

            expectStopBeforeLoad();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(project);
        });

        test("restoring a saved moment stops the program first", async () => {
            const GitDropdownUI = require("../gitDropdown");
            const ui = Object.assign(Object.create(GitDropdownUI.prototype), {
                activity,
                _pendingRestoreId: 0,
                _activeRestoreOwnerId: 0,
                _getRepoName: () => "repo",
                _showToast: jest.fn(),
                _isValidProjectData: () => true,
                onSaveLocally: jest.fn(),
                _projectKey: key => key
            });

            await ui._restoreCommit({ sha: "abc", message: "m", projectData: project });

            expectStopBeforeLoad();
        });

        const dropProjectFile = async () => {
            const { ProjectManager } = require("../project-manager");
            const handlers = {};
            mockElement.addEventListener = jest.fn((type, handler) => (handlers[type] = handler));
            const saved = {
                FileReader: global.FileReader,
                ErrorHandler: global.ErrorHandler,
                parseProjectFileData: global.parseProjectFileData,
                pubsub: global.pubsub,
                scroll: window.scroll
            };
            window.scroll = jest.fn();
            global.FileReader = class {
                readAsText() {
                    this.result = JSON.stringify(project);
                    if (this.onload) this.onload();
                }
                readAsArrayBuffer() {}
            };
            global.ErrorHandler = { capture: jest.fn() };
            global.pubsub = { on: jest.fn(), off: jest.fn() };
            global.parseProjectFileData = require("../utils/utils").parseProjectFileData;
            // The loader waits for "trashsignal" before it loads the new blocks.
            const stageHandlers = {};
            activity.stage.addEventListener = jest.fn((type, handler) => {
                stageHandlers[type] = handler;
            });
            activity.stage.dispatchEvent = jest.fn(type => stageHandlers[type]?.());
            Object.assign(activity, {
                fileChooser: { addEventListener: jest.fn() },
                planet: {
                    saveLocally: jest.fn(),
                    closePlanet: jest.fn(),
                    initialiseNewProject: jest.fn()
                },
                errorMsg: jest.fn(),
                stopLoadAnimation: jest.fn(),
                doLoadAnimation: jest.fn(),
                _allClear: jest.fn()
            });

            jest.useFakeTimers();
            try {
                new ProjectManager(activity)._setupFileHandlers();
                handlers.drop({
                    stopPropagation() {},
                    preventDefault() {},
                    dataTransfer: { files: [{ name: "other.tb" }] }
                });
                await jest.advanceTimersByTimeAsync(2000);
            } finally {
                jest.useRealTimers();
                window.scroll = saved.scroll;
                global.FileReader = saved.FileReader;
                global.ErrorHandler = saved.ErrorHandler;
                global.parseProjectFileData = saved.parseProjectFileData;
                global.pubsub = saved.pubsub;
            }
        };

        test("dropping a project file stops the program first", async () => {
            await dropProjectFile();

            expectStopBeforeLoad();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(project);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        test("dropping a project file while nothing runs does not call stop", async () => {
            activity.turtles.running.mockReturnValue(false);

            await dropProjectFile();

            expect(activity.toolbarController.hardStop).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(project);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });
    });

    describe("sendAllToTrash and pasted Object.keys loop execution", () => {
        test("sendAllToTrash iterates Object.keys on palettes and blockList to move blocks to trash", () => {
            const hideMenu = jest.fn();
            activity.palettes = { dict: { rhythm: { hideMenu } } };
            const mockBlock = {
                connections: [null],
                name: "pitch",
                trash: false,
                hide: jest.fn(),
                container: { uncache: jest.fn() }
            };
            activity.blocks = {
                palettes: activity.palettes,
                blockList: [mockBlock],
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                captureStackPreview: jest.fn(() => "preview"),
                trimTrashHistory: jest.fn(),
                trashPreviews: {},
                trashStacks: [],
                moveBlockRelative: jest.fn(),
                blockArt: {},
                blockCollapseArt: {}
            };
            activity.blocksContainer = { x: 50, y: 50 };
            activity.refreshCanvas = jest.fn();
            activity.saveLocally = jest.fn();
            activity.stage = { dispatchEvent: jest.fn() };
            const workspaceClears = activity.workspaceClears;

            activity.sendAllToTrash(false, true, false);

            expect(activity.workspaceClears).toBe(workspaceClears + 1);
            expect(activity.blocksContainer.x).toBe(0);
            expect(activity.blocksContainer.y).toBe(0);
            expect(hideMenu).toHaveBeenCalledWith(true);
            expect(activity.blocks._beginDeferCheckBounds).toHaveBeenCalled();
            expect(activity.blocks._endDeferCheckBounds).toHaveBeenCalled();
            expect(mockBlock.trash).toBe(true);
            expect(mockBlock.hide).toHaveBeenCalled();
            expect(mockBlock.container.uncache).toHaveBeenCalled();
            expect(activity.blocks.trashStacks).toContain("0");
            expect(activity.blocks.trashPreviews["0"]).toBe("preview");
            expect(activity.blocks.trimTrashHistory).toHaveBeenCalledTimes(1);
        });

        test("sendAllToTrash does not record blocks that are already in the trash again", () => {
            activity.palettes = { dict: {} };
            const makeBlock = trash => ({
                connections: [null],
                name: "pitch",
                trash,
                hide: jest.fn(),
                container: { uncache: jest.fn() }
            });
            const trashed = makeBlock(true);
            const live = makeBlock(false);
            activity.blocks = {
                palettes: activity.palettes,
                blockList: [trashed, null, live],
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                captureStackPreview: jest.fn(() => "preview"),
                trimTrashHistory: jest.fn(),
                trashPreviews: {},
                trashStacks: ["0"],
                moveBlockRelative: jest.fn(),
                blockArt: {},
                blockCollapseArt: {}
            };
            activity.blocksContainer = { x: 0, y: 0 };
            activity.refreshCanvas = jest.fn();
            activity.stage = { dispatchEvent: jest.fn() };

            activity.sendAllToTrash(false, true, false);

            expect(activity.blocks.trashStacks).toEqual(["0", "2"]);
            expect(activity.blocks.captureStackPreview).toHaveBeenCalledTimes(1);
            expect(activity.blocks.moveBlockRelative).toHaveBeenCalledTimes(1);
            expect(trashed.hide).not.toHaveBeenCalled();
            expect(live.trash).toBe(true);
        });

        test.each([
            [false, 1],
            [true, 0]
        ])(
            "sendAllToTrash with blocks visible=%s toggles block visibility %i time(s)",
            (visible, calls) => {
                activity.palettes = { dict: {} };
                activity.blocks = {
                    palettes: activity.palettes,
                    blockList: [],
                    visible,
                    _beginDeferCheckBounds: jest.fn(),
                    _endDeferCheckBounds: jest.fn(),
                    trimTrashHistory: jest.fn(),
                    trashPreviews: {},
                    trashStacks: [],
                    blockArt: {},
                    blockCollapseArt: {}
                };
                activity.blocksContainer = { x: 0, y: 0 };
                activity.refreshCanvas = jest.fn();
                activity.stage = { dispatchEvent: jest.fn() };
                activity._changeBlockVisibility = jest.fn();

                activity.sendAllToTrash(false, true, false);

                expect(activity._changeBlockVisibility).toHaveBeenCalledTimes(calls);
            }
        );

        test("sendAllToTrash hides the turtle of a start block and removes an action", () => {
            activity.palettes = { dict: {} };
            const makeBlock = (name, value) => ({
                connections: [null],
                name,
                value,
                trash: false,
                hide: jest.fn(),
                container: { uncache: jest.fn() }
            });
            const start = makeBlock("start", 0);
            const action = makeBlock("action", null);
            const turtle = { inTrash: false, container: { visible: true }, companionTurtle: null };
            activity.turtles = {
                running: jest.fn(() => false),
                getTurtle: jest.fn(() => turtle)
            };
            activity.blocks = {
                palettes: activity.palettes,
                blockList: [start, action],
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                captureStackPreview: jest.fn(),
                trimTrashHistory: jest.fn(),
                deleteActionBlock: jest.fn(),
                trashPreviews: {},
                trashStacks: [],
                moveBlockRelative: jest.fn(),
                blockArt: {},
                blockCollapseArt: {}
            };
            activity.blocksContainer = { x: 0, y: 0 };
            activity.refreshCanvas = jest.fn();
            activity.stage = { dispatchEvent: jest.fn() };

            activity.sendAllToTrash(false, true, false);

            expect(turtle.inTrash).toBe(true);
            expect(turtle.container.visible).toBe(false);
            expect(activity.blocks.deleteActionBlock).toHaveBeenCalledWith(action);
        });

        test("sendAllToTrash processes action-call roots trashed during bulk deletion", () => {
            activity.palettes = { dict: {} };

            const action = {
                connections: [null],
                name: "action",
                trash: false,
                hide: jest.fn(),
                container: { uncache: jest.fn() }
            };

            const actionCall = {
                connections: [null],
                name: "nameddo",
                trash: false,
                hide: jest.fn(),
                container: { uncache: jest.fn() }
            };

            activity.blocks = {
                palettes: activity.palettes,
                blockList: [action, actionCall],
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                captureStackPreview: jest.fn(() => "preview"),
                trimTrashHistory: jest.fn(),
                deleteActionBlock: jest.fn(() => {
                    actionCall.trash = true;
                }),
                trashPreviews: {},
                trashStacks: [],
                moveBlockRelative: jest.fn(),
                blockArt: {},
                blockCollapseArt: {}
            };

            activity.blocksContainer = { x: 0, y: 0 };
            activity.refreshCanvas = jest.fn();
            activity.stage = { dispatchEvent: jest.fn() };

            activity.sendAllToTrash(false, true, false);

            expect(activity.blocks.deleteActionBlock).toHaveBeenCalledWith(action);
            expect(activity.blocks.trashStacks).toEqual(["0", "1"]);
            expect(actionCall.hide).toHaveBeenCalled();
            expect(actionCall.container.uncache).toHaveBeenCalled();
            expect(activity.blocks.moveBlockRelative).toHaveBeenCalledTimes(2);
            expect(activity.blocks.trimTrashHistory).toHaveBeenCalledTimes(1);
        });

        test("sendAllToTrash keeps the trash but drops the undo and redo history", () => {
            activity.palettes = { dict: {} };
            const live = {
                connections: [null],
                name: "pitch",
                trash: false,
                hide: jest.fn(),
                container: { uncache: jest.fn() }
            };
            activity.blocks = {
                palettes: activity.palettes,
                blockList: [{ connections: [null], name: "action", trash: true }, live],
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                captureStackPreview: jest.fn(),
                trimTrashHistory: jest.fn(),
                trashPreviews: {},
                trashStacks: ["0"],
                actionHistory: [{ type: "trash", blockId: 0, from: { parent: null, slot: null } }],
                redoActionHistory: [{ type: "move", blockId: 1 }],
                moveBlockRelative: jest.fn(),
                blockArt: {},
                blockCollapseArt: {}
            };
            activity.blocksContainer = { x: 0, y: 0 };
            activity.refreshCanvas = jest.fn();
            activity.stage = { dispatchEvent: jest.fn() };

            activity.sendAllToTrash(false, true, false);

            expect(activity.blocks.trashStacks).toEqual(["0", "1"]);
            expect(activity.blocks.actionHistory).toEqual([]);
            expect(activity.blocks.redoActionHistory).toEqual([]);
        });

        test("sendAllToTrash clears custom box prototypes on palettes", () => {
            const clearCustomBoxPrototypes = jest.fn();
            const hideSearchWidget = jest.fn();
            activity.palettes = { dict: {}, clearCustomBoxPrototypes };
            activity.hideSearchWidget = hideSearchWidget;
            activity.blocks = {
                palettes: activity.palettes,
                blockList: [],
                _beginDeferCheckBounds: jest.fn(),
                _endDeferCheckBounds: jest.fn(),
                captureStackPreview: jest.fn(),
                trimTrashHistory: jest.fn(),
                trashPreviews: {},
                trashStacks: [],
                moveBlockRelative: jest.fn(),
                blockArt: {},
                blockCollapseArt: {}
            };
            activity.blocksContainer = { x: 0, y: 0 };
            activity.refreshCanvas = jest.fn();
            activity.stage = { dispatchEvent: jest.fn() };

            activity.sendAllToTrash(false, true, false);

            expect(clearCustomBoxPrototypes).toHaveBeenCalledTimes(1);
            expect(hideSearchWidget).toHaveBeenCalledTimes(1);
        });

        test("clearCache skips empty and trashed slots in blockList", () => {
            const makeBlock = trash => ({
                trash,
                container: { uncache: jest.fn(), cache: jest.fn() },
                bitmap: { uncache: jest.fn(), cache: jest.fn() }
            });
            const live = makeBlock(false);
            const trashed = makeBlock(true);
            activity.blocks = { blockList: [null, live, trashed] };

            expect(() => activity.clearCache()).not.toThrow();
            expect(live.container.cache).toHaveBeenCalled();
            expect(live.bitmap.cache).toHaveBeenCalled();
            expect(trashed.container.cache).not.toHaveBeenCalled();
        });

        test("pasted iterates Object.keys on palettes.dict and loads blocks", () => {
            const hideMenu = jest.fn();
            activity.palettes = { dict: { rhythm: { hideMenu } } };
            activity.blocks = { loadNewBlocks: jest.fn() };
            activity.pasteBox = { hide: jest.fn() };
            activity.refreshCanvas = jest.fn();

            const pasteElem = { value: JSON.stringify([{ name: "pitch" }]) };
            document.getElementById = jest.fn(id => (id === "paste" ? pasteElem : null));

            activity.pasted();

            expect(hideMenu).toHaveBeenCalledWith(true);
            expect(activity.refreshCanvas).toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith([{ name: "pitch" }]);
            expect(activity.pasteBox.hide).toHaveBeenCalled();
        });
    });

    describe("Window resize and viewport handling", () => {
        let resizeActivity;
        let mockContainer;
        let mockMyCanvas;
        let mockCanvas;
        let mockCanvasHolder;
        let mockHideContents;
        let origGetElementById;
        let origInnerWidth;
        let origInnerHeight;
        let origOuterWidth;
        let origOuterHeight;
        let origPlatform;
        let origGlobalPlatform;
        let origHidden;

        beforeEach(() => {
            origGetElementById = document.getElementById;
            origInnerWidth = window.innerWidth;
            origInnerHeight = window.innerHeight;
            origOuterWidth = window.outerWidth;
            origOuterHeight = window.outerHeight;
            origPlatform = window.platform;
            origGlobalPlatform = global.platform;
            origHidden = document.hidden;

            mockContainer = { style: {} };
            mockMyCanvas = { width: 0, height: 0 };
            mockCanvas = { width: 0, height: 0 };
            mockCanvasHolder = { width: 0, height: 0 };
            mockHideContents = { click: jest.fn() };

            document.getElementById = jest.fn(id => {
                if (id === "canvasContainer") return mockContainer;
                if (id === "myCanvas") return mockMyCanvas;
                if (id === "canvas") return mockCanvas;
                if (id === "canvasHolder") return mockCanvasHolder;
                if (id === "hideContents") return mockHideContents;
                return origGetElementById.call(document, id);
            });

            resizeActivity = new Activity();
            resizeActivity._handleRepositionBlocksOnResize = jest.fn();
        });

        afterEach(() => {
            jest.useRealTimers();
            document.getElementById = origGetElementById;
            window.innerWidth = origInnerWidth;
            window.innerHeight = origInnerHeight;
            window.outerWidth = origOuterWidth;
            window.outerHeight = origOuterHeight;
            window.platform = origPlatform;
            global.platform = origGlobalPlatform;
            Object.defineProperty(document, "hidden", { value: origHidden, configurable: true });
        });

        test("handleResize resizes canvas and container to full viewport without clamping", () => {
            Object.defineProperty(document, "hidden", { value: false, configurable: true });
            window.innerWidth = 1920;
            window.innerHeight = 1080;

            mockHideContents.click.mockClear();
            resizeActivity.refreshCanvas = jest.fn();
            resizeActivity._handleOrientationChangeResize();

            expect(mockContainer.style.width).toBe("1920px");
            expect(mockContainer.style.height).toBe("1080px");
            expect(mockMyCanvas.width).toBe(1920);
            expect(mockMyCanvas.height).toBe(1080);
            expect(mockCanvas.width).toBe(1920);
            expect(mockCanvas.height).toBe(1080);
            expect(mockCanvasHolder.width).toBe(1920);
            expect(mockCanvasHolder.height).toBe(1080);
            expect(mockHideContents.click).toHaveBeenCalled();
            expect(resizeActivity.refreshCanvas).toHaveBeenCalled();

            // Early exit if document is hidden
            Object.defineProperty(document, "hidden", { value: true, configurable: true });
            resizeActivity.refreshCanvas.mockClear();
            resizeActivity._handleOrientationChangeResize();
            expect(resizeActivity.refreshCanvas).not.toHaveBeenCalled();

            // Early exit if width is zero or invalid
            Object.defineProperty(document, "hidden", { value: false, configurable: true });
            resizeActivity.refreshCanvas.mockClear();
            window.innerWidth = 0;
            window.innerHeight = 1080;
            resizeActivity._handleOrientationChangeResize();
            expect(resizeActivity.refreshCanvas).not.toHaveBeenCalled();
            expect(mockContainer.style.width).toBe("1920px");
            expect(mockContainer.style.height).toBe("1080px");
            expect(mockMyCanvas.width).toBe(1920);
            expect(mockMyCanvas.height).toBe(1080);

            // Early exit if height is zero or invalid
            window.innerWidth = 1920;
            window.innerHeight = 0;
            resizeActivity._handleOrientationChangeResize();
            expect(resizeActivity.refreshCanvas).not.toHaveBeenCalled();
            expect(mockContainer.style.width).toBe("1920px");
            expect(mockContainer.style.height).toBe("1080px");
            expect(mockMyCanvas.width).toBe(1920);
            expect(mockMyCanvas.height).toBe(1080);
        });

        test("handleResize leaves out the address bar on Android", () => {
            Object.defineProperty(document, "hidden", { value: false, configurable: true });
            window.platform = { androidWebkit: true };
            global.platform = window.platform;
            window.innerWidth = 411;
            window.innerHeight = 783;
            window.outerWidth = 412;
            window.outerHeight = 912;

            mockHideContents.click.mockClear();
            resizeActivity.refreshCanvas = jest.fn();
            resizeActivity._handleOrientationChangeResize();

            expect(mockContainer.style.width).toBe("411px");
            expect(mockContainer.style.height).toBe("783px");
            expect(mockMyCanvas.width).toBe(411);
            expect(mockMyCanvas.height).toBe(783);
            expect(mockCanvas.width).toBe(411);
            expect(mockCanvas.height).toBe(783);
            expect(mockCanvasHolder.width).toBe(411);
            expect(mockCanvasHolder.height).toBe(783);
            expect(mockHideContents.click).toHaveBeenCalled();
            expect(resizeActivity.refreshCanvas).toHaveBeenCalled();
        });

        test("_handleWindowResize debounces and calls handleResize and setupPaletteMenu", () => {
            jest.useFakeTimers();
            resizeActivity.setupPaletteMenu = jest.fn();
            resizeActivity.refreshCanvas = jest.fn();

            window.innerWidth = 1440;
            window.innerHeight = 900;

            resizeActivity._handleWindowResize();
            expect(resizeActivity.setupPaletteMenu).not.toHaveBeenCalled();

            jest.advanceTimersByTime(100);
            resizeActivity._handleWindowResize();
            jest.advanceTimersByTime(100);
            expect(resizeActivity.setupPaletteMenu).not.toHaveBeenCalled();
            expect(resizeActivity.refreshCanvas).not.toHaveBeenCalled();

            jest.advanceTimersByTime(100);
            expect(resizeActivity.setupPaletteMenu).toHaveBeenCalledTimes(1);
            expect(resizeActivity.refreshCanvas).toHaveBeenCalledTimes(1);
            expect(mockMyCanvas.width).toBe(1440);
            expect(mockMyCanvas.height).toBe(900);
        });
    });

    describe("_allClear", () => {
        test("hides grids and resets turtles.currentGrid to null when clearing", () => {
            const hideDOMLabel = jest.fn();
            const requestClear = jest.fn((_act, skipConfirmation, clearCanvasAction) => {
                if (skipConfirmation) {
                    clearCanvasAction();
                }
            });
            const { Activity: ClearActivity } = loadActivityClass({
                hideDOMLabel,
                requestClear
            });
            const clearActivity = new ClearActivity();
            const doClear = jest.fn();
            clearActivity.blocks = { activeBlock: "someBlock" };
            clearActivity.gifAnimator = null;
            clearActivity.logo = {
                boxes: { a: 1 },
                time: 10,
                svgOutput: "<svg/>",
                notationOutput: "C4",
                recordingBuffer: {
                    hasData: true,
                    notationOutput: "C4",
                    notationNotes: { 0: [] },
                    notationStaging: { 0: [] },
                    notationDrumStaging: { 0: [] }
                },
                turtleHeaps: [[1]],
                turtleDicts: [{ k: "v" }],
                notation: {
                    notationStaging: [["C4"]],
                    notationDrumStaging: [["kick"]]
                }
            };
            clearActivity.hideMsgs = jest.fn();
            clearActivity.hideGrids = jest.fn();
            clearActivity.turtles = {
                currentGrid: 1,
                setBackgroundColor: jest.fn(),
                getTurtleCount: jest.fn(() => 1),
                getTurtle: jest.fn(() => ({ painter: { doClear } }))
            };
            clearActivity.blocksContainer = { x: 10, y: 20 };
            clearActivity.closeHelpfulWheel = jest.fn(() => false);
            clearActivity.cleanupIdleWatcher = jest.fn();

            const previousGetElementById = document.getElementById;
            document.getElementById = jest.fn(() => null);
            try {
                clearActivity._allClear(false, true);
            } finally {
                document.getElementById = previousGetElementById;
            }

            expect(requestClear).toHaveBeenCalledWith(clearActivity, true, expect.any(Function));
            expect(clearActivity.hideGrids).toHaveBeenCalledTimes(1);
            expect(clearActivity.turtles.currentGrid).toBeNull();
            expect(clearActivity.turtles.setBackgroundColor).toHaveBeenCalledWith(-1);
            expect(doClear).toHaveBeenCalledWith(true, true, true);
        });
    });
});
