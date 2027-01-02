/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 Music Blocks Contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const { piemenuBlockContext } = require("../piemenu-block-context");

// ---------------------------------------------------------------------------
// Mock Globals
// ---------------------------------------------------------------------------

const domElements = {};
function getDomElement(id) {
    if (!domElements[id]) {
        domElements[id] = { style: {} };
    }
    return domElements[id];
}

global.docById = jest.fn(getDomElement);

// jest-environment-jsdom keeps `document`/`window` as live bindings to the
// real jsdom objects: wholesale reassignment (`global.document = {...}`) is
// silently ignored. Mock behavior by overwriting properties on the real
// objects instead (done fresh in beforeEach below).
let bodyClickHandler = null;
let documentMouseupHandler = null;
let computedDisplay = "none";

function makeWheelNavItem() {
    const svgNS = "http://www.w3.org/2000/svg";
    const navSlice = { node: document.createElementNS(svgNS, "path") };
    const navTitle = { node: document.createElementNS(svgNS, "image") };
    const navItem = [navSlice, navTitle];
    return {
        setTooltip: jest.fn(),
        navigateFunction: undefined,
        selected: true,
        navSlice,
        navTitle,
        navItem
    };
}

global.wheelnav = jest.fn().mockImplementation(function () {
    this.navItems = Array.from({ length: 6 }, makeWheelNavItem);
    this.initWheel = jest.fn();
    this.createWheel = jest.fn();
});

global.slicePath = jest.fn().mockReturnValue({
    DonutSlice: jest.fn(),
    DonutSliceCustomization: jest.fn().mockReturnValue({ minRadiusPercent: 0, maxRadiusPercent: 0 })
});

global.platformColor = { wheelcolors: ["#fff", "#000"] };
global._ = jest.fn(s => s);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeBlock(overrides = {}) {
    const blockBlockId = "active-id";
    const topBlockId = "top-id";

    const blockList = {
        [blockBlockId]: {
            name: "notename",
            container: { x: 10, y: 20 },
            protoblock: { helpString: "" }
        },
        [topBlockId]: { name: "notename" }
    };

    const block = {
        blockIndex: blockBlockId,
        name: "notename",
        blocks: {
            activeBlock: blockBlockId,
            blockList,
            findTopBlock: jest.fn(() => topBlockId),
            prepareStackForCopy: jest.fn(),
            pasteStack: jest.fn(),
            extract: jest.fn(),
            sendStackToTrash: jest.fn(),
            saveStack: jest.fn(),
            pasteDx: 0,
            pasteDy: 0,
            stageClick: true
        },
        activity: {
            canvas: { offsetLeft: 0, offsetTop: 0 },
            blocksContainer: { x: 0, y: 0 },
            getStageScale: jest.fn(() => 1),
            helpfulWheelItems: [],
            errorMsg: jest.fn(),
            textMsg: jest.fn()
        }
    };

    return { ...block, ...overrides, blocks: { ...block.blocks, ...(overrides.blocks || {}) } };
}

let originalHelpWidget;

beforeEach(() => {
    jest.clearAllMocks();
    computedDisplay = "none";
    bodyClickHandler = null;
    documentMouseupHandler = null;
    window._contextWheelClickHandler = undefined;
    window._contextWheelIgnoreNextClick = false;
    window._contextWheelIgnoreNextMouseUp = false;
    for (const key of Object.keys(domElements)) delete domElements[key];
    originalHelpWidget = global.HelpWidget;
    delete global.HelpWidget;

    document.getElementById = jest.fn(getDomElement);
    getDomElement("toolbars").getBoundingClientRect = () => ({ bottom: 0 });
    document.body.addEventListener = jest.fn((event, handler) => {
        if (event === "click") bodyClickHandler = handler;
    });
    document.body.removeEventListener = jest.fn((event, handler) => {
        if (event === "click" && bodyClickHandler === handler) bodyClickHandler = null;
    });
    document.addEventListener = jest.fn((event, handler) => {
        if (event === "mouseup") documentMouseupHandler = handler;
    });
    document.removeEventListener = jest.fn((event, handler) => {
        if (event === "mouseup" && documentMouseupHandler === handler) {
            documentMouseupHandler = null;
        }
    });
    window.getComputedStyle = jest.fn(() => ({ display: computedDisplay }));
});

afterEach(() => {
    if (originalHelpWidget === undefined) delete global.HelpWidget;
    else global.HelpWidget = originalHelpWidget;
});

describe("piemenuBlockContext", () => {
    test.each([
        [198, 55],
        [199, 55],
        [200, 56]
    ])("positions the wheel below the toolbar for block y=%i", (y, expectedTop) => {
        const block = makeBlock();
        block.blocks.blockList[block.blockIndex].container.y = y;
        getDomElement("toolbars").getBoundingClientRect = () => ({ bottom: 65 });
        const wheelDiv = getDomElement("contextWheelDiv");
        wheelDiv.offsetParent = {
            getBoundingClientRect: () => ({ top: 12 }),
            clientTop: 3,
            scrollTop: 5
        };

        piemenuBlockContext(block);

        expect(wheelDiv.style.top).toBe(expectedTop + "px");
    });

    test.each([
        ["the toolbar is missing", null, true],
        ["the toolbar bottom is zero", 0, true],
        ["the offset parent is null", 65, false]
    ])("preserves the desired top when %s", (_description, toolbarBottom, hasOffsetParent) => {
        const block = makeBlock();
        const wheelDiv = getDomElement("contextWheelDiv");
        const toolbar = getDomElement("toolbars");
        toolbar.getBoundingClientRect = () => ({ bottom: toolbarBottom });
        wheelDiv.offsetParent = hasOffsetParent
            ? { getBoundingClientRect: () => ({ top: 0 }), clientTop: 0, scrollTop: 0 }
            : null;

        global.docById.withImplementation(
            id => (id === "toolbars" && toolbarBottom === null ? null : getDomElement(id)),
            () => piemenuBlockContext(block)
        );

        expect(wheelDiv.style.top).toBe("-124px");
    });

    test("does nothing when there is no active block", () => {
        const block = makeBlock({ blocks: { activeBlock: null } });

        piemenuBlockContext(block);

        expect(global.wheelnav).not.toHaveBeenCalled();
    });

    test("positions and displays the context wheel over the active block, with base menu items", () => {
        const block = makeBlock();

        piemenuBlockContext(block);

        const wheelDiv = getDomElement("contextWheelDiv");
        expect(wheelDiv.style.position).toBe("absolute");
        expect(wheelDiv.style.display).toBe("");
        expect(typeof wheelDiv.style.left).toBe("string");
        expect(typeof wheelDiv.style.top).toBe("string");

        expect(global.wheelnav).toHaveBeenCalledWith("contextWheelDiv", null, 250, 250);

        const wheel = global.wheelnav.mock.instances[0];
        expect(wheel.initWheel).toHaveBeenCalledWith([
            "imgsrc:header-icons/copy-button.svg",
            "imgsrc:header-icons/extract-button.svg",
            "imgsrc:header-icons/empty-trash-button.svg",
            "imgsrc:header-icons/cancel-button.svg"
        ]);
        expect(wheel.navItems[0].setTooltip).toHaveBeenCalledWith("Duplicate");
        expect(wheel.navItems[1].setTooltip).toHaveBeenCalledWith("Extract");
        expect(wheel.navItems[2].setTooltip).toHaveBeenCalledWith("Move to trash");
        expect(wheel.navItems[3].setTooltip).toHaveBeenCalledWith("Close");
        expect(wheel.navItems[4].setTooltip).not.toHaveBeenCalled();
        expect(wheel.navItems[0].selected).toBe(false);
        expect(wheel.clickModeRotate).toBe(false);
        expect(document.body.removeEventListener).not.toHaveBeenCalled();
    });

    test("only stops the long-press release when it targets the context wheel", () => {
        window._contextWheelIgnoreNextMouseUp = true;
        const block = makeBlock();

        piemenuBlockContext(block);

        const stopPropagation = jest.fn();
        const contextWheel = getDomElement("contextWheelDiv");
        const menuItem = {};
        contextWheel.contains = jest.fn(target => target === menuItem);
        const mouseupHandler = documentMouseupHandler;

        mouseupHandler({ target: menuItem, stopPropagation });

        expect(stopPropagation).toHaveBeenCalled();
        expect(window._contextWheelIgnoreNextMouseUp).toBe(false);
        expect(document.removeEventListener).toHaveBeenCalledWith("mouseup", mouseupHandler, true);
    });

    test("allows a long-press release outside the context wheel to propagate", () => {
        window._contextWheelIgnoreNextMouseUp = true;
        const block = makeBlock();

        piemenuBlockContext(block);

        const stopPropagation = jest.fn();
        getDomElement("contextWheelDiv").contains = jest.fn(() => false);
        const mouseupHandler = documentMouseupHandler;

        mouseupHandler({ target: document.body, stopPropagation });

        expect(stopPropagation).not.toHaveBeenCalled();
        expect(window._contextWheelIgnoreNextMouseUp).toBe(false);
    });

    test("computes exact left/top pixel offsets from block position, canvas offset, and stage scale", () => {
        const block = makeBlock();
        block.blocks.blockList["active-id"].container = { x: 10, y: 20 };
        block.activity.canvas = { offsetLeft: 100, offsetTop: 50 };
        block.activity.blocksContainer = { x: 5, y: 3 };
        block.activity.getStageScale = jest.fn(() => 2);

        piemenuBlockContext(block);

        const wheelDiv = getDomElement("contextWheelDiv");
        expect(wheelDiv.style.left).toBe("36px");
        expect(wheelDiv.style.top).toBe("-42px");
    });

    test.each(["customsample", "temperament1", "definemode", "show", "turtleshell", "action"])(
        "adds a save-stack menu item for save-eligible block type '%s'",
        name => {
            const block = makeBlock();
            block.name = name;
            block.blocks.blockList["top-id"].name = name;

            piemenuBlockContext(block);

            const wheel = global.wheelnav.mock.instances[0];
            expect(wheel.initWheel).toHaveBeenCalledWith(
                expect.arrayContaining(["imgsrc:header-icons/save-blocks-button.svg"])
            );
            expect(wheel.navItems[4].setTooltip).toHaveBeenCalledWith("Save stack");
            expect(typeof wheel.navItems[4].navigateFunction).toBe("function");

            wheel.navItems[4].navigateFunction();

            expect(block.blocks.activeBlock).toBe(block.blockIndex);
            expect(block.blocks.prepareStackForCopy).toHaveBeenCalled();
            expect(block.blocks.saveStack).toHaveBeenCalled();
        }
    );

    test("does not add a save-stack menu item for ordinary block types", () => {
        const block = makeBlock();

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        expect(wheel.initWheel).toHaveBeenCalledWith(
            expect.not.arrayContaining(["imgsrc:header-icons/save-blocks-button.svg"])
        );
        expect(wheel.navItems[4].navigateFunction).toBeUndefined();
    });

    test("adds a help menu item that opens HelpWidget directly when already loaded", () => {
        const block = makeBlock();
        block.blocks.blockList["active-id"].protoblock.helpString = "Some help text";
        global.HelpWidget = jest.fn();

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        expect(wheel.initWheel).toHaveBeenCalledWith(
            expect.arrayContaining(["imgsrc:header-icons/help-button.svg"])
        );
        expect(wheel.navItems[4].setTooltip).toHaveBeenCalledWith("Help");

        wheel.navItems[4].navigateFunction();

        expect(global.HelpWidget).toHaveBeenCalledWith(block, true);
        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
    });

    // Note: the `typeof HelpWidget === "undefined"` branch falls through to a
    // bare `require(["widgets/help"], cb)` call — RequireJS's AMD signature.
    // In Jest/Node, `require` is a per-module CommonJS function (not a
    // globally-overridable binding), and Node's `require` does not accept an
    // array as its first argument, so this branch cannot be exercised via a
    // real invocation in this test environment. The rest of the codebase's
    // equivalent AMD-lazy-require call sites (e.g. project-manager.js) are
    // not directly invoked in their tests either, for the same reason.

    test("duplicate pastes the stack and increments the paste offset on repeated use", () => {
        const block = makeBlock();
        const dxHistory = [];
        const dyHistory = [];
        block.blocks.pasteStack = jest.fn(() => {
            dxHistory.push(block.blocks.pasteDx);
            dyHistory.push(block.blocks.pasteDy);
        });

        piemenuBlockContext(block);
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[0].navigateFunction();
        wheel.navItems[0].navigateFunction();

        expect(block.blocks.prepareStackForCopy).toHaveBeenCalledTimes(2);
        expect(dxHistory).toEqual([0, 21]);
        expect(dyHistory).toEqual([0, 21]);
    });

    test("duplicate hides the context wheel after copying", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        getDomElement("contextWheelDiv").style.display = "block";
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[0].navigateFunction();

        expect(block.blocks.pasteStack).toHaveBeenCalled();
        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
    });

    test("duplicate re-enables the 'Paste previous stack' helper item and rebinds its handler", () => {
        const block = makeBlock();
        const matchingItem = { label: "Paste previous stack", display: false, fn: null };
        const otherItem = { label: "Something else", display: false, fn: null };
        block.activity.helpfulWheelItems = [matchingItem, otherItem];

        piemenuBlockContext(block);
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[0].navigateFunction();

        expect(matchingItem.display).toBe(true);
        expect(typeof matchingItem.fn).toBe("function");
        expect(otherItem.display).toBe(false);
        expect(otherItem.fn).toBeNull();
    });

    test("duplicate shows an error instead of pasting when the stack is a customsample", () => {
        const block = makeBlock();
        block.blocks.blockList["top-id"].name = "customsample";

        piemenuBlockContext(block);
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[0].navigateFunction();

        expect(block.activity.errorMsg).toHaveBeenCalledWith(
            "In order to copy a sample, you must reload the widget, import the sample again, and export it."
        );
        expect(block.blocks.pasteStack).not.toHaveBeenCalled();
    });

    test("extract sets the active block, extracts it, and hides the wheel", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[1].navigateFunction();

        expect(block.blocks.activeBlock).toBe(block.blockIndex);
        expect(block.blocks.extract).toHaveBeenCalled();
        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
    });

    test("trash extracts and sends the stack to trash, hides the wheel, and notifies the user", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[2].navigateFunction();

        expect(block.blocks.activeBlock).toBe(block.blockIndex);
        expect(block.blocks.extract).toHaveBeenCalled();
        expect(block.blocks.sendStackToTrash).toHaveBeenCalled();
        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
        expect(block.activity.textMsg).toHaveBeenCalledWith(
            "You can restore deleted blocks from the trash with the Restore From Trash button.",
            3000
        );
    });

    test("close hides the wheel", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        const wheel = global.wheelnav.mock.instances[0];

        wheel.navItems[3].navigateFunction();

        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
    });

    test("registers an outside-click handler that hides the wheel while it is displayed", () => {
        const block = makeBlock();

        piemenuBlockContext(block);

        expect(global.document.body.addEventListener).toHaveBeenCalledWith(
            "click",
            expect.any(Function)
        );
        expect(bodyClickHandler).toBeInstanceOf(Function);

        computedDisplay = "block";
        bodyClickHandler({});

        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
        expect(global.document.body.removeEventListener).toHaveBeenCalledWith(
            "click",
            expect.any(Function)
        );
    });

    test("does not hide the wheel on an outside click when it is not displayed", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        getDomElement("contextWheelDiv").style.display = "unrelated";
        computedDisplay = "none";

        bodyClickHandler({});

        expect(getDomElement("contextWheelDiv").style.display).toBe("unrelated");
    });

    test("ignores the outside click generated when a long press is released", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        getDomElement("contextWheelDiv").style.display = "block";
        window._contextWheelIgnoreNextClick = true;
        computedDisplay = "block";

        bodyClickHandler({ target: document.createElement("canvas") });

        expect(getDomElement("contextWheelDiv").style.display).toBe("block");
        expect(window._contextWheelIgnoreNextClick).toBe(false);
        expect(global.document.body.removeEventListener).not.toHaveBeenCalled();
    });

    test("closes on the first outside click after a right-button long press", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        getDomElement("contextWheelDiv").style.display = "block";
        computedDisplay = "block";

        bodyClickHandler({ target: document.createElement("canvas") });

        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
        expect(window._contextWheelIgnoreNextClick).toBe(false);
        expect(global.document.body.removeEventListener).toHaveBeenCalled();
    });

    test("replaces the previous outside-click handler instead of accumulating listeners", () => {
        const block = makeBlock();

        piemenuBlockContext(block);
        const firstHandler = bodyClickHandler;

        piemenuBlockContext(block);

        expect(global.document.body.removeEventListener).toHaveBeenCalledWith(
            "click",
            firstHandler
        );
        expect(bodyClickHandler).not.toBe(firstHandler);
    });

    test("clears stageClick after the cleanup timeout", () => {
        jest.useFakeTimers();
        const block = makeBlock();
        block.blocks.stageClick = true;

        piemenuBlockContext(block);
        expect(block.blocks.stageClick).toBe(true);

        jest.advanceTimersByTime(500);

        expect(block.blocks.stageClick).toBe(false);
        jest.useRealTimers();
    });
});

describe("piemenuBlockContext Mute and Solo", () => {
    const startBlock = (mouse, soloed = false) => {
        const block = makeBlock({ name: "start", value: 0 });
        block.activity.turtles = {
            getTurtle: jest.fn(() => mouse),
            setMuted: jest.fn(),
            toggleSolo: jest.fn(),
            isSoloed: jest.fn(() => soloed)
        };
        return block;
    };

    afterEach(() => {
        delete global._THIS_IS_MUSIC_BLOCKS_;
    });

    test("adds Mute and Solo for a Start block in Music Blocks", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        const mouse = { muted: false };
        const block = startBlock(mouse);

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        expect(wheel.initWheel).toHaveBeenCalledWith(
            expect.arrayContaining([
                "imgsrc:header-icons/volume-off.svg",
                "imgsrc:header-icons/headphones.svg"
            ])
        );
        expect(wheel.navItems[4].setTooltip).toHaveBeenCalledWith("Mute");
        expect(wheel.navItems[4].navSlice.node.getAttribute("aria-label")).toBe("Mute");
        expect(wheel.navItems[4].navTitle.node.getAttribute("aria-label")).toBe("Mute");
        expect(wheel.navItems[5].setTooltip).toHaveBeenCalledWith("Solo");
        expect(wheel.navItems[5].navSlice.node.getAttribute("aria-label")).toBe("Solo");
        expect(wheel.navItems[5].navTitle.node.getAttribute("aria-label")).toBe("Solo");

        wheel.navItems[4].navigateFunction();
        expect(block.activity.turtles.setMuted).toHaveBeenCalledWith(mouse, true);
        expect(getDomElement("contextWheelDiv").style.display).toBe("none");

        wheel.navItems[5].navigateFunction();
        expect(block.activity.turtles.toggleSolo).toHaveBeenCalledWith(mouse);
    });

    test("offers Unsolo for the soloed mouse", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        const block = startBlock({ muted: false }, true);

        piemenuBlockContext(block);

        expect(global.wheelnav.mock.instances[0].navItems[5].setTooltip).toHaveBeenCalledWith(
            "Unsolo"
        );
        expect(
            global.wheelnav.mock.instances[0].navItems[5].navSlice.node.getAttribute("aria-label")
        ).toBe("Unsolo");
    });

    test("offers Unmute for a muted mouse", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        const mouse = { muted: true };
        const block = startBlock(mouse);

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        expect(wheel.initWheel).toHaveBeenCalledWith(
            expect.arrayContaining(["imgsrc:header-icons/volume-up.svg"])
        );
        expect(wheel.navItems[4].setTooltip).toHaveBeenCalledWith("Unmute");
        expect(wheel.navItems[4].navSlice.node.getAttribute("aria-label")).toBe("Unmute");
        wheel.navItems[4].navigateFunction();
        expect(block.activity.turtles.setMuted).toHaveBeenCalledWith(mouse, false);
    });

    test("adds them for a drum Start block too", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        const block = startBlock({ muted: false });
        block.name = "drum";

        piemenuBlockContext(block);

        expect(global.wheelnav.mock.instances[0].initWheel).toHaveBeenCalledWith(
            expect.arrayContaining(["imgsrc:header-icons/headphones.svg"])
        );
    });

    test("does not add them for other blocks or in Turtle Blocks", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        piemenuBlockContext(makeBlock());
        global._THIS_IS_MUSIC_BLOCKS_ = false;
        piemenuBlockContext(startBlock({ muted: false }));

        for (const wheel of global.wheelnav.mock.instances) {
            expect(wheel.initWheel).toHaveBeenCalledWith(
                expect.not.arrayContaining(["imgsrc:header-icons/headphones.svg"])
            );
        }
    });

    test.each([null, undefined])(
        "omits Mute and Solo when a Start block has value %p",
        missingValue => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            const block = startBlock({ muted: false });
            block.value = missingValue;

            piemenuBlockContext(block);

            const wheel = global.wheelnav.mock.instances[0];
            for (const icon of [
                "imgsrc:header-icons/headphones.svg",
                "imgsrc:header-icons/volume-off.svg",
                "imgsrc:header-icons/volume-up.svg"
            ]) {
                expect(wheel.initWheel).toHaveBeenCalledWith(expect.not.arrayContaining([icon]));
            }
            expect(block.activity.turtles.getTurtle).not.toHaveBeenCalled();
        }
    );
});

describe("piemenuBlockContext Play from here", () => {
    const midStackBlock = (overrides = {}) => {
        const block = makeBlock({
            isArgBlock: jest.fn(() => false),
            isArgumentLikeBlock: jest.fn(() => false),
            ...overrides
        });
        block.activity.runMode = "step";
        block.activity.logo = {
            runGeneration: 1,
            _startBlocksPending: false,
            turtleDelay: 1000,
            synth: { resume: jest.fn() },
            runLogoCommands: jest.fn(),
            doStopTurtles: jest.fn(() => {
                block.activity.logo.runGeneration += 1;
            }),
            _timerManager: { setTimeout: jest.fn((fn, delay) => setTimeout(fn, delay)) }
        };
        block.activity.turtles = { running: jest.fn(() => false) };
        block.activity.toolbar = { highlightStop: jest.fn() };
        return block;
    };

    test("shows Play from here for mid-stack flow blocks and runs from that block", () => {
        const block = midStackBlock();

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        expect(wheel.initWheel).toHaveBeenCalledWith(
            expect.arrayContaining(["imgsrc:header-icons/play-button.svg"])
        );
        expect(wheel.navItems[4].setTooltip).toHaveBeenCalledWith("Play from here");
        expect(wheel.navItems[4].navSlice.node.getAttribute("aria-label")).toBe("Play from here");

        wheel.navItems[4].navigateFunction();

        expect(getDomElement("contextWheelDiv").style.display).toBe("none");
        expect(block.activity.runMode).toBe("normal");
        expect(block.activity.logo.turtleDelay).toBe(0);
        expect(block.activity.logo.synth.resume).toHaveBeenCalled();
        expect(block.activity.logo.runLogoCommands).toHaveBeenCalledWith("active-id");
        expect(block.activity.toolbar.highlightStop).toHaveBeenCalledWith(
            platformColor.stopIconcolor
        );
    });

    test("shows Play from here for executable twoarg and argclamp flow blocks", () => {
        const pitchBlock = midStackBlock();
        pitchBlock.blocks.blockList["active-id"].protoblock.style = "twoarg";
        pitchBlock.blocks.blockList["active-id"].protoblock.dockTypes = [
            "out",
            "numberin",
            "numberin",
            "in"
        ];

        const namedDoArgBlock = midStackBlock();
        namedDoArgBlock.blocks.blockList["active-id"].protoblock.style = "argclamp";
        namedDoArgBlock.blocks.blockList["active-id"].protoblock.dockTypes = [
            "out",
            "numberin",
            "in",
            "in"
        ];

        const doArgBlock = midStackBlock({ isArgumentLikeBlock: jest.fn(() => true) });
        doArgBlock.blocks.blockList["active-id"].protoblock.dockTypes = ["out", "numberin", "in"];

        piemenuBlockContext(pitchBlock);
        piemenuBlockContext(namedDoArgBlock);
        piemenuBlockContext(doArgBlock);

        for (const wheel of global.wheelnav.mock.instances) {
            expect(wheel.initWheel).toHaveBeenCalledWith(
                expect.arrayContaining(["imgsrc:header-icons/play-button.svg"])
            );
        }
    });

    test("stops running turtles before playing from a mid-stack block", () => {
        jest.useFakeTimers();
        const block = midStackBlock();
        block.activity.turtles.running.mockReturnValue(true);

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        wheel.navItems[4].navigateFunction();

        expect(block.activity.logo.doStopTurtles).toHaveBeenCalled();
        expect(block.activity.logo._timerManager.setTimeout).toHaveBeenCalledWith(
            expect.any(Function),
            250
        );
        jest.advanceTimersByTime(249);
        expect(block.activity.logo.runLogoCommands).not.toHaveBeenCalled();

        jest.advanceTimersByTime(1);
        expect(block.activity.logo.runLogoCommands).toHaveBeenCalledTimes(1);
        expect(block.activity.logo.runLogoCommands).toHaveBeenCalledWith("active-id");
        jest.useRealTimers();
    });

    test("stops pending start blocks before playing from a mid-stack block", () => {
        jest.useFakeTimers();
        const block = midStackBlock();
        block.activity.logo._startBlocksPending = true;

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        wheel.navItems[4].navigateFunction();

        expect(block.activity.logo.doStopTurtles).toHaveBeenCalled();
        jest.advanceTimersByTime(250);
        expect(block.activity.logo.runLogoCommands).toHaveBeenCalledWith("active-id");
        jest.useRealTimers();
    });

    test("discards managed delayed launch if Stop or a newer run increments runGeneration", () => {
        jest.useFakeTimers();
        const block = midStackBlock();
        block.activity.turtles.running.mockReturnValue(true);

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        wheel.navItems[4].navigateFunction();

        block.activity.logo.runGeneration += 1;
        jest.advanceTimersByTime(250);

        expect(block.activity.logo.runLogoCommands).not.toHaveBeenCalled();
        jest.useRealTimers();
    });

    test("discards delayed launch if a newer run starts during the 250ms delay", () => {
        jest.useFakeTimers();
        const block = midStackBlock();
        block.activity.turtles.running.mockReturnValue(true);
        block.activity.logo._timerManager = null;

        piemenuBlockContext(block);

        const wheel = global.wheelnav.mock.instances[0];
        wheel.navItems[4].navigateFunction();

        // Simulate user starting a newer run before the 250ms timeout fires.
        block.activity.logo.runGeneration += 1;
        jest.advanceTimersByTime(250);

        expect(block.activity.logo.runLogoCommands).not.toHaveBeenCalled();
        jest.useRealTimers();
    });

    test("hides Play from here for top blocks, trashed blocks, and reporter/arg blocks", () => {
        const topBlk = midStackBlock({
            blocks: { findTopBlock: jest.fn(() => "active-id") }
        });
        const trashedBlk = midStackBlock({ trash: true });
        const argBlk = midStackBlock({ isArgBlock: jest.fn(() => true) });
        const styleValBlk = midStackBlock();
        styleValBlk.blocks.blockList["active-id"].protoblock.style = "value";
        const reporterDockBlk = midStackBlock();
        reporterDockBlk.blocks.blockList["active-id"].protoblock.dockTypes = [
            "numberout",
            "numberin"
        ];

        for (const blk of [topBlk, trashedBlk, argBlk, styleValBlk, reporterDockBlk]) {
            piemenuBlockContext(blk);
        }

        for (const wheel of global.wheelnav.mock.instances) {
            expect(wheel.initWheel).toHaveBeenCalledWith(
                expect.not.arrayContaining(["imgsrc:header-icons/play-button.svg"])
            );
        }
    });
});
