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

// ---------------------------------------------------------------------------
// Globals required by keyboard-controller.js at call time (not load time)
// ---------------------------------------------------------------------------

beforeAll(() => {
    global._ = key => key;
    global.platformColor = { stopIconcolor: "red" };
    global.STANDARDBLOCKHEIGHT = 20;
    global.disableHorizScrollIcon = { style: { display: "none" } };
});

let KeyboardController, setupKeyboardController;
beforeAll(() => {
    jest.resetModules();
    ({ KeyboardController, setupKeyboardController } = require(
        path.resolve(__dirname, "../keyboard-controller.js")
    ));
});

// ---------------------------------------------------------------------------
// DOM helpers
// ---------------------------------------------------------------------------

const makeElement = (overrides = {}) => ({
    style: { display: "", visibility: "hidden", ...(overrides.style || {}) },
    classList: { contains: jest.fn(() => false) },
    value: "",
    focus: jest.fn(),
    ...overrides
});

let elementRegistry;

beforeEach(() => {
    elementRegistry = {
        "labelDiv": makeElement(),
        "lilypondModal": makeElement({ style: { display: "none" } }),
        "planet-iframe": makeElement({ style: { display: "none" } }),
        "wheelDiv": makeElement({ style: { display: "none" } }),
        "canvas": makeElement(),
        "myCanvas": makeElement()
    };

    document.getElementById = jest.fn(id =>
        Object.prototype.hasOwnProperty.call(elementRegistry, id) ? elementRegistry[id] : null
    );
    document.getElementsByClassName = jest.fn(() => []);

    global.window.widgetWindows = {
        isOpen: jest.fn(() => false),
        openWindows: {}
    };
});

// ---------------------------------------------------------------------------
// Activity mock
// ---------------------------------------------------------------------------

const makeActivity = (overrides = {}) => ({
    keyboardEnableFlag: true,
    currentKeyCode: 0,
    currentKey: "",
    printText: { classList: { contains: () => false } },
    isInputON: false,
    beginnerMode: false,
    inTempoWidget: false,
    scrollBlockContainer: false,
    turtleBlocksScale: 1,
    getStageScale: () => 1,
    update: false,
    stageDirty: false,
    paste: { style: { visibility: "hidden" }, value: "", focus: jest.fn() },
    searchWidget: { style: { visibility: "hidden" } },
    helpfulSearchWidget: { style: { visibility: "hidden" } },
    blocksContainer: { x: 0, y: 0 },
    canvas: { width: 800, height: 600 },
    turtleContainer: { scaleX: 1 },
    pasteBox: {
        createBox: jest.fn(),
        show: jest.fn(),
        getPos: jest.fn(() => [10, 20])
    },
    turtles: {
        running: jest.fn(() => false),
        setStageScale: jest.fn()
    },
    blocks: {
        activeBlock: null,
        blockList: [{ container: { x: 100, y: 50 } }],
        extract: jest.fn(),
        moveStackRelative: jest.fn(),
        blockMoved: jest.fn(),
        adjustDocks: jest.fn(),
        _queueHistoryStep: jest.fn(),
        prepareStackForCopy: jest.fn(),
        pasteStack: jest.fn(),
        bottomMostBlock: jest.fn(() => 100)
    },
    logo: {
        tempo: { activeBPMIndex: 0, BPMInputs: [], speedUp: jest.fn(), slowDown: jest.fn() },
        doStopTurtles: jest.fn()
    },
    toolbar: { highlightStop: jest.fn() },
    palettes: {
        activePalette: null,
        mouseOver: false,
        buttons: { rhythm: { y: 100 } },
        hidePaletteIconCircles: jest.fn(),
        menuScrollEvent: jest.fn()
    },
    save: { saveBlockArtwork: jest.fn() },
    textMsg: jest.fn(),
    pasted: jest.fn(),
    _allClear: jest.fn(),
    _doFastButton: jest.fn(),
    _doHardStopButton: jest.fn(),
    _saveHelpBlocks: jest.fn(),
    workspaceLayoutController: { _findBlocks: jest.fn() },
    ...overrides
});

const makeEvent = (overrides = {}) => ({
    keyCode: 0,
    key: "",
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault: jest.fn(),
    stopPropagation: jest.fn(),
    ...overrides
});

const KEYCODE = {
    RETURN: 13,
    UP: 38,
    DOWN: 40,
    LEFT: 37,
    RIGHT: 39,
    SPACE: 32,
    HOME: 36,
    END: 35,
    PAGE_UP: 33,
    PAGE_DOWN: 34,
    DEL: 46,
    V: 86,
    C: 67,
    R: 82
};

// ---------------------------------------------------------------------------
// Controller lifecycle bookkeeping — every controller created in a test is
// disposed afterwards so listeners never leak across tests on the shared
// jsdom document.
// ---------------------------------------------------------------------------

let controllers;

beforeEach(() => {
    controllers = [];
});

afterEach(() => {
    controllers.forEach(controller => controller.dispose());
    controllers = [];
});

const createController = activity => {
    const controller = setupKeyboardController(activity);
    controllers.push(controller);
    return controller;
};

const dispatchKeydown = props => {
    const event = new Event("keydown", { cancelable: true });
    Object.defineProperty(event, "keyCode", { value: props.keyCode ?? 0, configurable: true });
    Object.defineProperty(event, "key", { value: props.key ?? "", configurable: true });
    Object.defineProperty(event, "altKey", { value: !!props.altKey, configurable: true });
    Object.defineProperty(event, "ctrlKey", { value: !!props.ctrlKey, configurable: true });
    Object.defineProperty(event, "shiftKey", { value: !!props.shiftKey, configurable: true });
    document.dispatchEvent(event);
    return event;
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("KeyboardController", () => {
    describe("setup", () => {
        it("attaches the controller to the activity instance", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            expect(activity.keyboardController).toBe(controller);
            expect(controller).toBeInstanceOf(KeyboardController);
        });
    });

    describe("current key code", () => {
        it("getCurrentKeyCode returns the latest key", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: 65 }));

            expect(controller.getCurrentKeyCode()).toBe(65);
        });

        it("clearCurrentKeyCode resets state", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: 65 }));
            expect(controller.getCurrentKeyCode()).toBe(65);

            controller.clearCurrentKeyCode();

            expect(controller.getCurrentKeyCode()).toBe(0);
            expect(activity.currentKey).toBe("");
        });
    });

    describe("listener lifecycle", () => {
        it("registers the keydown listener during setup", () => {
            const activity = makeActivity();
            createController(activity);

            dispatchKeydown({ keyCode: 65 });

            expect(activity.currentKeyCode).toBe(65);
        });

        it("dispose removes the listener", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            dispatchKeydown({ keyCode: 65 });
            expect(activity.currentKeyCode).toBe(65);

            controller.dispose();
            dispatchKeydown({ keyCode: 66 });

            // No new key was recorded because the listener is gone.
            expect(activity.currentKeyCode).toBe(65);
        });

        it("calling dispose twice is safe", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            expect(() => {
                controller.dispose();
                controller.dispose();
            }).not.toThrow();
        });
    });

    describe("arrow key navigation", () => {
        it("moves the active block up/down/left/right by half a block height", () => {
            const activity = makeActivity();
            activity.blocks.activeBlock = 0;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(activity.blocks.moveStackRelative).toHaveBeenCalledWith(
                activity.blocks.activeBlock,
                0,
                -10
            );

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));
            expect(activity.blocks.moveStackRelative).toHaveBeenCalledWith(
                activity.blocks.activeBlock,
                0,
                10
            );

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.LEFT }));
            expect(activity.blocks.moveStackRelative).toHaveBeenCalledWith(
                activity.blocks.activeBlock,
                -10,
                0
            );

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));
            expect(activity.blocks.moveStackRelative).toHaveBeenCalledWith(
                activity.blocks.activeBlock,
                10,
                0
            );

            expect(activity.blocks.blockMoved).toHaveBeenCalledTimes(4);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledTimes(4);
        });

        it("gives blockMoved the start position it needs to record the move for undo", () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            blocks.moveStackRelative.mockImplementation((blk, dx, dy) => {
                blocks.blockList[blk].container.x += dx;
                blocks.blockList[blk].container.y += dy;
            });
            let start;
            blocks.blockMoved.mockImplementation(() => {
                start = [blocks.dragStartX, blocks.dragStartY];
            });
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));

            expect(blocks.blockList[0].container.x).toBe(110);
            expect(start).toEqual([100, 50]);
        });

        it("skips arrow keys until the previous move is recorded", async () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            let finish;
            blocks.blockMoved.mockReturnValueOnce(new Promise(resolve => (finish = resolve)));
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));
            expect(blocks.blockMoved).toHaveBeenCalledTimes(1);
            // Undo and redo run in the same queue, so they wait for the move as well.
            expect(blocks._queueHistoryStep.mock.calls[0][0]()).toBe(
                blocks.blockMoved.mock.results[0].value
            );

            finish();
            await new Promise(resolve => setTimeout(resolve, 0));
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));
            expect(blocks.blockMoved).toHaveBeenCalledTimes(2);
        });

        it("joins the moves of a held arrow key into one undo step", async () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            blocks.actionHistory = [];
            const loose = { parent: null, slot: null };
            const docked = { parent: 1, slot: 2 };
            let x = 0;
            const press = async (repeat, to = loose) => {
                blocks.blockMoved.mockImplementationOnce(async () => {
                    const from = blocks.actionHistory.at(-1)?.to ?? docked;
                    const blockId = blocks.activeBlock;
                    blocks.actionHistory.push({ blockId, from, to, oldX: x, newX: x + 10 });
                    x += 10;
                });
                controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT, repeat }));
                await new Promise(resolve => setTimeout(resolve, 0));
            };
            const steps = () => blocks.actionHistory.map(({ oldX, newX }) => [oldX, newX]);
            const controller = createController(activity);

            await press(false);
            await press(true);
            await press(true);
            expect(blocks.actionHistory).toEqual([
                { blockId: 0, from: docked, to: loose, oldX: 0, oldY: undefined, newX: 30 }
            ]);

            // A new press starts a new step.
            await press(false);
            expect(steps()).toEqual([
                [0, 30],
                [30, 40]
            ]);

            // So does leaving a dock the block landed in.
            await press(true, docked);
            await press(true);
            expect(steps()).toEqual([
                [0, 30],
                [30, 50],
                [50, 60]
            ]);

            // And so does another block, or a step recorded in between.
            blocks.blockList[1] = blocks.blockList[0];
            blocks.activeBlock = 1;
            await press(true);
            blocks.actionHistory.push({ type: "restore", blockId: 1 });
            await press(true);
            expect(blocks.actionHistory.length).toBe(6);
        });

        it("keeps a step that is recorded while a held arrow key move is waiting", async () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            blocks.actionHistory = [];
            const loose = { parent: null, slot: null };
            const edit = { type: "value_change", blockId: 5 };
            const move = { blockId: 0, from: loose, to: loose, oldX: 0, newX: 10 };
            const controller = createController(activity);

            blocks.blockMoved.mockImplementationOnce(async () => {
                blocks.actionHistory.push(move);
            });
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));
            await new Promise(resolve => setTimeout(resolve, 0));

            const next = { ...move, oldX: 10, newX: 20 };
            blocks.blockMoved.mockImplementationOnce(async () => {
                blocks.actionHistory.push(edit, next);
            });
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT, repeat: true }));
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(blocks.actionHistory).toEqual([move, edit, next]);
        });

        it("keeps a held arrow key that moves nothing out of earlier steps", async () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            const earlier = { blockId: 0, to: { parent: null }, oldX: 0, newX: 10 };
            blocks.actionHistory = [earlier];
            blocks.blockMoved.mockImplementation(async () => {});
            const controller = createController(activity);

            for (const repeat of [false, true]) {
                controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT, repeat }));
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            expect(blocks.actionHistory).toEqual([earlier]);
        });

        it("skips arrow keys while an undo or redo is running", () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            blocks.isUndoingOrRedoing = true;
            const controller = createController(activity);

            for (const keyCode of [KEYCODE.UP, KEYCODE.DOWN, KEYCODE.LEFT, KEYCODE.RIGHT]) {
                controller.__keyPressed(makeEvent({ keyCode }));
            }
            expect(blocks.moveStackRelative).not.toHaveBeenCalled();
            expect(blocks.blockMoved).not.toHaveBeenCalled();

            blocks.isUndoingOrRedoing = false;
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));
            expect(blocks.blockMoved).toHaveBeenCalledTimes(1);
        });

        it("skips arrow keys while the block is being dragged", () => {
            const activity = makeActivity();
            const { blocks } = activity;
            blocks.activeBlock = 0;
            blocks.dragStartX = 10;
            blocks.dragStartY = 20;
            blocks.blockList[0]._dragPointerDown = true;
            const controller = createController(activity);

            for (const keyCode of [KEYCODE.UP, KEYCODE.DOWN, KEYCODE.LEFT, KEYCODE.RIGHT]) {
                controller.__keyPressed(makeEvent({ keyCode }));
            }
            expect(blocks.moveStackRelative).not.toHaveBeenCalled();
            expect(blocks.blockMoved).not.toHaveBeenCalled();
            expect([blocks.dragStartX, blocks.dragStartY]).toEqual([10, 20]);

            blocks.blockList[0]._dragPointerDown = false;
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));
            expect(blocks.blockMoved).toHaveBeenCalledTimes(1);
        });

        it("scrolls the stage container when there is no active block or palette", () => {
            const activity = makeActivity();
            activity.scrollBlockContainer = true;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.LEFT }));
            expect(activity.blocksContainer.x).toBe(20);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RIGHT }));
            expect(activity.blocksContainer.x).toBe(0);
        });
    });

    describe("space bar play/stop", () => {
        it("starts playback when not running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(false);
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.SPACE }));

            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("red");
            expect(activity._doFastButton).toHaveBeenCalled();
        });

        it("stops playback when running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(true);
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.SPACE }));

            expect(activity._doHardStopButton).toHaveBeenCalled();
        });

        it("toggles stage scale on Shift+Space", () => {
            const activity = makeActivity();
            activity.turtleContainer.scaleX = 1;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.SPACE, shiftKey: true }));

            expect(activity.turtles.setStageScale).toHaveBeenCalledWith(0.5);
        });
    });

    describe("return / enter key handling", () => {
        it("starts playback and prevents default when not running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(false);
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("red");
            expect(activity._doFastButton).toHaveBeenCalled();
        });

        it("stops playback and prevents default when running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(true);
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(activity._doHardStopButton).toHaveBeenCalled();
            expect(activity._doFastButton).not.toHaveBeenCalled();
        });

        it("does not start playback when an open widget window is present", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(false);
            global.window.widgetWindows = {
                isOpen: jest.fn(() => false),
                openWindows: { tempo: true }
            };
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(activity._doFastButton).not.toHaveBeenCalled();
        });

        it("submits paste text and hides paste box on Enter when visible", () => {
            const activity = makeActivity();
            activity.paste.style.visibility = "visible";
            activity.paste.value = "stack payload";
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(activity.pasted).toHaveBeenCalled();
            expect(activity.paste.style.visibility).toBe("hidden");
            expect(activity._doFastButton).not.toHaveBeenCalled();
        });

        it("hides paste box without pasting or starting playback on Enter when paste box is empty", () => {
            const activity = makeActivity();
            activity.paste.style.visibility = "visible";
            activity.paste.value = "";
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(activity.pasted).not.toHaveBeenCalled();
            expect(activity.paste.style.visibility).toBe("hidden");
            expect(activity._doFastButton).not.toHaveBeenCalled();
        });

        it("toggles playback with Alt+Enter when idle or running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(false);
            const controller = createController(activity);
            const eventIdle = makeEvent({ keyCode: KEYCODE.RETURN, altKey: true });

            controller.__keyPressed(eventIdle);

            expect(eventIdle.preventDefault).toHaveBeenCalled();
            expect(activity._doFastButton).toHaveBeenCalled();

            activity.turtles.running.mockReturnValue(true);
            const eventRunning = makeEvent({ keyCode: KEYCODE.RETURN, altKey: true });

            controller.__keyPressed(eventRunning);

            expect(eventRunning.preventDefault).toHaveBeenCalled();
            expect(activity._doHardStopButton).toHaveBeenCalled();
        });

        it("toggles playback with Shift+Enter when idle or running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(false);
            const controller = createController(activity);
            const eventIdle = makeEvent({ keyCode: KEYCODE.RETURN, shiftKey: true });

            controller.__keyPressed(eventIdle);

            expect(eventIdle.preventDefault).toHaveBeenCalled();
            expect(activity._doFastButton).toHaveBeenCalled();

            activity.turtles.running.mockReturnValue(true);
            const eventRunning = makeEvent({ keyCode: KEYCODE.RETURN, shiftKey: true });

            controller.__keyPressed(eventRunning);

            expect(eventRunning.preventDefault).toHaveBeenCalled();
            expect(activity._doHardStopButton).toHaveBeenCalled();
        });

        it("toggles playback with Ctrl+Enter when idle or running", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(false);
            const controller = createController(activity);
            const eventIdle = makeEvent({ keyCode: KEYCODE.RETURN, ctrlKey: true });

            controller.__keyPressed(eventIdle);

            expect(eventIdle.preventDefault).toHaveBeenCalled();
            expect(activity._doFastButton).toHaveBeenCalled();

            activity.turtles.running.mockReturnValue(true);
            const eventRunning = makeEvent({ keyCode: KEYCODE.RETURN, ctrlKey: true });

            controller.__keyPressed(eventRunning);

            expect(eventRunning.preventDefault).toHaveBeenCalled();
            expect(activity._doHardStopButton).toHaveBeenCalled();
        });

        it("suppresses Enter when isInputON is true", () => {
            const activity = makeActivity();
            activity.isInputON = true;
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(activity._doFastButton).not.toHaveBeenCalled();
            expect(activity._doHardStopButton).not.toHaveBeenCalled();
        });

        it("suppresses Enter when searchWidget is visible", () => {
            const activity = makeActivity();
            activity.searchWidget.style.visibility = "visible";
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);

            expect(activity._doFastButton).not.toHaveBeenCalled();
            expect(activity._doHardStopButton).not.toHaveBeenCalled();
        });
    });

    describe("Tab handoff", () => {
        it("leaves Tab handling to FocusCycleManager when it is active", () => {
            const activity = makeActivity();
            const controller = createController(activity);
            global.window._focusCycleManager = { _initialized: true };

            const event = makeEvent({ keyCode: 9, key: "Tab" });
            controller.__keyPressed(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            delete global.window._focusCycleManager;
        });
    });

    describe("copy/paste shortcuts", () => {
        it("Alt+C prepares the active stack for copy", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.C, altKey: true }));

            expect(activity.blocks.prepareStackForCopy).toHaveBeenCalled();
        });

        it("Alt+V pastes the copied stack", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.V, altKey: true }));

            expect(activity.blocks.pasteStack).toHaveBeenCalled();
        });

        it("Alt+V does not paste while blocks are loading and resumes once idle", () => {
            let loading = true;
            const activity = makeActivity();
            activity.blocks.isLoading = jest.fn(() => loading);
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.V, altKey: true }));
            expect(activity.blocks.pasteStack).not.toHaveBeenCalled();

            loading = false;
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.V, altKey: true }));
            expect(activity.blocks.pasteStack).toHaveBeenCalledTimes(1);
        });

        it("Ctrl+V opens the paste box at the current scale", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.V, ctrlKey: true }));

            expect(activity.pasteBox.createBox).toHaveBeenCalledWith(
                activity.turtleBlocksScale,
                200,
                200
            );
            expect(activity.pasteBox.show).toHaveBeenCalled();
            expect(activity.paste.style.visibility).toBe("visible");
        });

        it("RETURN does not submit the paste box while loading and resumes once idle", () => {
            let loading = true;
            const activity = makeActivity();
            activity.blocks.isLoading = jest.fn(() => loading);
            activity.paste.style.visibility = "visible";
            activity.paste.value = '[[0, "start"]]';
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);
            expect(activity.pasted).not.toHaveBeenCalled();
            expect(activity.paste.style.visibility).toBe("visible");
            expect(event.preventDefault).toHaveBeenCalledTimes(1);

            loading = false;
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RETURN }));
            expect(activity.pasted).toHaveBeenCalledTimes(1);
            expect(activity.paste.style.visibility).toBe("hidden");
        });

        it("RETURN keeps an empty paste box visible while blocks are loading", () => {
            let loading = true;
            const activity = makeActivity();
            activity.blocks.isLoading = jest.fn(() => loading);
            activity.paste.style.visibility = "visible";
            activity.paste.value = "";
            const controller = createController(activity);
            const event = makeEvent({ keyCode: KEYCODE.RETURN });

            controller.__keyPressed(event);
            expect(activity.pasted).not.toHaveBeenCalled();
            expect(activity.paste.style.visibility).toBe("visible");
            expect(event.preventDefault).toHaveBeenCalledTimes(1);

            loading = false;
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.RETURN }));
            expect(activity.pasted).not.toHaveBeenCalled();
            expect(activity.paste.style.visibility).toBe("hidden");
        });
    });
    it("Cmd+V opens the paste box at the current scale", () => {
        const activity = makeActivity();
        const controller = createController(activity);

        controller.__keyPressed(makeEvent({ keyCode: KEYCODE.V, metaKey: true }));

        expect(activity.pasteBox.createBox).toHaveBeenCalledWith(
            activity.turtleBlocksScale,
            200,
            200
        );
        expect(activity.pasteBox.show).toHaveBeenCalled();
        expect(activity.paste.style.visibility).toBe("visible");
    });

    describe("tempo widget integration", () => {
        it("speeds up tempo on the up arrow while the tempo widget is active", () => {
            const activity = makeActivity();
            window.widgetWindows.isOpen.mockImplementation(name => name === "tempo");
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));

            expect(activity.inTempoWidget).toBe(true);
            expect(activity.logo.tempo.speedUp).toHaveBeenCalledWith(0, 1);
            expect(activity.blocks.moveStackRelative).not.toHaveBeenCalled();
        });

        it("slows down tempo on the down arrow while the tempo widget is active", () => {
            const activity = makeActivity();
            window.widgetWindows.isOpen.mockImplementation(name => name === "tempo");
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));

            expect(activity.inTempoWidget).toBe(true);
            expect(activity.logo.tempo.slowDown).toHaveBeenCalledWith(0, 1);
        });

        it.each([
            ["up", KEYCODE.UP, "speedUp"],
            ["down", KEYCODE.DOWN, "slowDown"]
        ])("changes the selected row by 1 BPM on the %s arrow", (_label, keyCode, method) => {
            const activity = makeActivity();
            activity.logo.tempo.activeBPMIndex = 1;
            window.widgetWindows.isOpen.mockImplementation(name => name === "tempo");
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode }));

            expect(activity.logo.tempo[method]).toHaveBeenCalledTimes(1);
            expect(activity.logo.tempo[method]).toHaveBeenCalledWith(1, 1);
        });

        it.each([
            ["up", KEYCODE.UP, "speedUp"],
            ["down", KEYCODE.DOWN, "slowDown"]
        ])("leaves the %s arrow to a BPM input being edited", (_label, keyCode, method) => {
            const activity = makeActivity();
            const inputs = [document.createElement("input"), document.createElement("input")];
            inputs.forEach(input => document.body.appendChild(input));
            activity.logo.tempo.BPMInputs = inputs;
            activity.logo.tempo.activeBPMIndex = 1;
            window.widgetWindows.isOpen.mockImplementation(name => name === "tempo");
            const controller = createController(activity);

            inputs[1].focus();
            controller.__keyPressed(makeEvent({ keyCode }));
            const callsWhileEditing = activity.logo.tempo[method].mock.calls.length;
            inputs[1].blur();
            controller.__keyPressed(makeEvent({ keyCode }));
            inputs.forEach(input => input.remove());

            expect(callsWhileEditing).toBe(0);
            expect(activity.logo.tempo[method]).toHaveBeenCalledTimes(1);
            expect(activity.logo.tempo[method]).toHaveBeenCalledWith(1, 1);
            expect(activity.blocks.moveStackRelative).not.toHaveBeenCalled();
        });

        it("resets inTempoWidget and moves blocks when tempo widget is closed", () => {
            const activity = makeActivity();
            activity.blocks.activeBlock = 0;
            const controller = createController(activity);

            // First simulate tempo widget open
            window.widgetWindows.isOpen.mockImplementation(name => name === "tempo");
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(activity.inTempoWidget).toBe(true);
            expect(activity.logo.tempo.speedUp).toHaveBeenCalledWith(0, 1);
            expect(activity.blocks.moveStackRelative).not.toHaveBeenCalled();

            // Now simulate tempo widget closed
            window.widgetWindows.isOpen.mockImplementation(() => false);
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.LEFT }));
            expect(activity.inTempoWidget).toBe(false);
            expect(activity.blocks.moveStackRelative).toHaveBeenCalledWith(
                activity.blocks.activeBlock,
                -10,
                0
            );

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(activity.blocks.moveStackRelative).toHaveBeenCalledWith(
                activity.blocks.activeBlock,
                0,
                -10
            );
        });

        it("resets inTempoWidget and scrolls active palette on up/down arrows when tempo widget is closed and activeBlock is null", () => {
            const activity = makeActivity();
            activity.blocks.activeBlock = null;
            const rhythm = { scrollEvent: jest.fn(), scrollDiff: 40 };
            activity.palettes.dict = { rhythm };
            activity.palettes.activePalette = "rhythm";
            const controller = createController(activity);

            // First simulate tempo widget open
            window.widgetWindows.isOpen.mockImplementation(name => name === "tempo");
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(activity.inTempoWidget).toBe(true);
            expect(activity.logo.tempo.speedUp).toHaveBeenCalledWith(0, 1);
            expect(rhythm.scrollEvent).not.toHaveBeenCalled();

            // Now simulate tempo widget closed
            window.widgetWindows.isOpen.mockImplementation(() => false);
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(activity.inTempoWidget).toBe(false);
            expect(rhythm.scrollEvent).toHaveBeenCalledWith(20, 1);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));
            expect(rhythm.scrollEvent).toHaveBeenCalledWith(-20, 1);
        });
    });

    describe("modifier keys", () => {
        it("Alt+R starts playback", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.R, altKey: true }));

            expect(activity.toolbar.highlightStop).toHaveBeenCalledWith("red");
            expect(activity._doFastButton).toHaveBeenCalled();
        });

        it("Alt+ENTER stops a running project", () => {
            const activity = makeActivity();
            activity.turtles.running.mockReturnValue(true);
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: 13, altKey: true }));

            expect(activity._doHardStopButton).toHaveBeenCalled();
        });

        it("Ctrl+Z triggers undoAction", () => {
            const activity = makeActivity();
            activity.blocks.undoAction = jest.fn();
            const controller = createController(activity);
            const event = makeEvent({ keyCode: 90, ctrlKey: true });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(activity.blocks.undoAction).toHaveBeenCalled();
        });

        it("Cmd+Z triggers undoAction on macOS", () => {
            const activity = makeActivity();
            activity.blocks.undoAction = jest.fn();
            activity.blocks.redoAction = jest.fn();
            const controller = createController(activity);
            const event = makeEvent({ keyCode: 90, metaKey: true });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(activity.blocks.undoAction).toHaveBeenCalled();
            expect(activity.blocks.redoAction).not.toHaveBeenCalled();
        });
        it("Cmd+Shift+Z triggers redoAction on macOS", () => {
            const activity = makeActivity();
            activity.blocks.redoAction = jest.fn();
            activity.blocks.undoAction = jest.fn();
            const controller = createController(activity);
            const event = makeEvent({
                keyCode: 90,
                metaKey: true,
                shiftKey: true
            });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(activity.blocks.redoAction).toHaveBeenCalled();
            expect(activity.blocks.undoAction).not.toHaveBeenCalled();
        });

        it("Ctrl+Y triggers redoAction", () => {
            const activity = makeActivity();
            activity.blocks.redoAction = jest.fn();
            const controller = createController(activity);
            const event = makeEvent({ keyCode: 89, ctrlKey: true });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(activity.blocks.redoAction).toHaveBeenCalled();
        });
    });
    it("Cmd+Y triggers redoAction on macOS", () => {
        const activity = makeActivity();
        activity.blocks.redoAction = jest.fn();
        const controller = createController(activity);
        const event = makeEvent({ keyCode: 89, metaKey: true });

        controller.__keyPressed(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(activity.blocks.redoAction).toHaveBeenCalled();
    });
    it("does not trigger undo on Cmd+Z when paste input is active", () => {
        const activity = makeActivity();
        activity.blocks.undoAction = jest.fn();
        activity.paste.style.visibility = "visible";

        const controller = createController(activity);
        const event = makeEvent({
            keyCode: 90,
            metaKey: true
        });

        controller.__keyPressed(event);

        expect(activity.blocks.undoAction).not.toHaveBeenCalled();
    });

    it("does not trigger redo on Cmd+Y when paste input is active", () => {
        const activity = makeActivity();
        activity.blocks.redoAction = jest.fn();
        activity.paste.style.visibility = "visible";

        const controller = createController(activity);
        const event = makeEvent({
            keyCode: 89,
            metaKey: true
        });

        controller.__keyPressed(event);

        expect(activity.blocks.redoAction).not.toHaveBeenCalled();
    });

    describe("ignores shortcuts while a text input is active", () => {
        it("does nothing when the keyboard is disabled", () => {
            const activity = makeActivity();
            activity.keyboardEnableFlag = false;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DEL }));

            expect(activity.blocks.extract).not.toHaveBeenCalled();
        });

        it("does nothing when a tracked text field has focus", () => {
            const activity = makeActivity();
            elementRegistry.musicratio1 = makeElement({
                classList: { contains: jest.fn(cls => cls === "hasKeyboard") }
            });
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DEL }));

            expect(activity.blocks.extract).not.toHaveBeenCalled();
        });

        it("suppresses play/stop while isInputON is set", () => {
            const activity = makeActivity();
            activity.isInputON = true;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.SPACE }));

            expect(activity._doFastButton).not.toHaveBeenCalled();
            expect(activity.toolbar.highlightStop).not.toHaveBeenCalled();
        });
    });

    describe("palette scrolling", () => {
        it("scrolls the active palette on the up/down arrows when no block is active", () => {
            const activity = makeActivity();
            // Palettes.showPalette stores the open palette's *name*; the
            // controller has to look the object up in palettes.dict.
            const rhythm = { scrollEvent: jest.fn(), scrollDiff: 40 };
            activity.palettes.dict = { rhythm };
            activity.palettes.activePalette = "rhythm";
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(rhythm.scrollEvent).toHaveBeenCalledWith(20, 1);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));
            expect(rhythm.scrollEvent).toHaveBeenCalledWith(-20, 1);
        });

        it("falls back to scrolling the canvas when the stored palette name has no entry", () => {
            const activity = makeActivity();
            activity.palettes.dict = {};
            activity.palettes.activePalette = "rhythm";
            activity.blocksContainer.y = 0;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            expect(activity.blocksContainer.y).toBe(20);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.DOWN }));
            expect(activity.blocksContainer.y).toBe(0);
        });

        it("scrolls the palette menu home when the mouse is over the palette", () => {
            const activity = makeActivity();
            activity.palettes.mouseOver = true;
            activity.palettes.buttons.rhythm.y = 10;
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.HOME }));

            expect(activity.palettes.menuScrollEvent).toHaveBeenCalledWith(1, 45);
            expect(activity.palettes.hidePaletteIconCircles).toHaveBeenCalled();
        });
    });

    describe("stage scrolling", () => {
        it("scrolls the open palette back to the top on HOME", () => {
            const activity = makeActivity();
            activity.palettes.mouseOver = false;
            const rhythm = { scrollEvent: jest.fn(), scrollDiff: -120 };
            activity.palettes.dict = { rhythm };
            activity.palettes.activePalette = "rhythm";
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.HOME }));
            expect(rhythm.scrollEvent).toHaveBeenCalledWith(120, 1);
        });

        it("jumps to the bottom of the page on END", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.END }));

            expect(activity.blocksContainer.y).toBe(-100 + 300);
        });

        it("scrolls up/down a half page on PAGE_UP/PAGE_DOWN", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.PAGE_UP }));
            expect(activity.blocksContainer.y).toBe(300);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.PAGE_DOWN }));
            expect(activity.blocksContainer.y).toBe(0);
        });

        it("scrolls by CSS pixels at device pixel ratio 2", () => {
            // Same 800x600 CSS canvas with a 1600x1200 backing store.
            const activity = makeActivity({
                turtleBlocksScale: 2,
                canvas: { width: 1600, height: 1200 }
            });
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.PAGE_UP }));
            expect(activity.blocksContainer.y).toBe(300);
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.PAGE_DOWN }));
            expect(activity.blocksContainer.y).toBe(0);
            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.END }));
            expect(activity.blocksContainer.y).toBe(-100 + 300);

            const savedDisplay = disableHorizScrollIcon.style.display;
            disableHorizScrollIcon.style.display = "block";
            try {
                controller.__keyPressed(makeEvent({ keyCode: 220, key: "\\" }));
                expect(activity.blocksContainer.x).toBe(-80);
                controller.__keyPressed(makeEvent({ keyCode: 191, key: "/" }));
                expect(activity.blocksContainer.x).toBe(0);
            } finally {
                disableHorizScrollIcon.style.display = savedDisplay;
            }
        });

        it("brings all blocks home when there is no active block or palette", () => {
            const activity = makeActivity();
            const controller = createController(activity);

            controller.__keyPressed(makeEvent({ keyCode: KEYCODE.HOME }));

            expect(activity.workspaceLayoutController._findBlocks).toHaveBeenCalled();
        });
    });

    describe("widget Windows null safety", () => {
        it("handles undefined window.widgetWindows without throwing", () => {
            const activity = makeActivity();
            delete global.window.widgetWindows;
            const controller = createController(activity);

            expect(() => {
                controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            }).not.toThrow();
        });

        it("handles missing openWindows object gracefully", () => {
            const activity = makeActivity();
            global.window.widgetWindows = {};
            const controller = createController(activity);

            expect(() => {
                controller.__keyPressed(makeEvent({ keyCode: KEYCODE.UP }));
            }).not.toThrow();
        });
    });

    describe.each([
        ["Ctrl+F", "ctrlKey"],
        ["Cmd+F", "metaKey"]
    ])("block search shortcut (%s)", (_shortcut, modifier) => {
        let activity, controller;

        beforeEach(() => {
            activity = makeActivity();
            activity.searchWidget.focus = jest.fn();
            activity.searchController = { showSearchWidget: jest.fn() };
            controller = createController(activity);
        });

        it("opens Block Search when it is hidden", () => {
            const event = makeEvent({ keyCode: 70, [modifier]: true });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalledTimes(1);
            expect(activity.searchController.showSearchWidget).toHaveBeenCalledTimes(1);
        });

        it("focuses Block Search when it is visible", () => {
            activity.searchWidget.style.visibility = "visible";
            const event = makeEvent({ keyCode: 70, [modifier]: true });

            controller.__keyPressed(event);

            expect(event.preventDefault).toHaveBeenCalledTimes(1);
            expect(activity.searchWidget.focus).toHaveBeenCalledTimes(1);
            expect(activity.searchController.showSearchWidget).not.toHaveBeenCalled();
        });

        describe.each(["hidden", "visible"])("when Block Search is %s", visibility => {
            it.each([
                [
                    "Alt is held",
                    event => {
                        event.altKey = true;
                    }
                ],
                [
                    "Shift is held",
                    event => {
                        event.shiftKey = true;
                    }
                ],
                [
                    "the keyboard is disabled",
                    () => {
                        activity.keyboardEnableFlag = false;
                    }
                ],
                [
                    "a modal is visible",
                    () => {
                        elementRegistry.lilypondModal.style.display = "block";
                    }
                ],
                [
                    "a text input is active",
                    () => {
                        activity.isInputON = true;
                    }
                ],
                [
                    "a widget window is open",
                    () => {
                        window.widgetWindows.openWindows = { tempo: true };
                    }
                ]
            ])("leaves browser find available when %s", (_condition, setUp) => {
                activity.searchWidget.style.visibility = visibility;
                const event = makeEvent({ keyCode: 70, [modifier]: true });
                setUp(event);

                controller.__keyPressed(event);

                expect(event.preventDefault).not.toHaveBeenCalled();
                expect(activity.searchController.showSearchWidget).not.toHaveBeenCalled();
                expect(activity.searchWidget.focus).not.toHaveBeenCalled();
            });
        });
    });
});
