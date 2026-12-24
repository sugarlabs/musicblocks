// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, Suite 500 Boston, MA 02110-1335 USA

/**
 * @file Tests for the toolbar Undo and Redo buttons (issue #4561).
 *
 * The undo engine and the Ctrl+Z / Ctrl+Y shortcuts already existed; these
 * tests cover the toolbar buttons: that they exist, that they follow the real
 * history, and that a click runs the same Blocks methods as the shortcuts.
 */

/* global jest, describe, it, expect, beforeEach, afterEach, beforeAll, afterAll */

const fs = require("fs");
const path = require("path");

// The toolbar listens for history changes on the shared event bus, and Blocks
// announces them there. Install the real bus before either module loads so the
// tests exercise the same wiring the browser uses.
global.pubsub = require("../pubsub").pubsub;

// Blocks reads a number of browser globals as bare identifiers. The mocks
// below mirror the ones in blocks.test.js, which already exercises undo/redo.
const blockConstants = require("../block-constants");

beforeAll(() => {
    Object.assign(global, blockConstants);
});

afterAll(() => {
    for (const key of Object.keys(blockConstants)) {
        delete global[key];
    }
});

global.createjs = {
    Container: jest.fn().mockImplementation(() => ({
        addChild: jest.fn(),
        removeChild: jest.fn(),
        removeAllChildren: jest.fn(),
        setChildIndex: jest.fn(),
        getBounds: jest.fn().mockReturnValue({ x: 0, y: 0, width: 100, height: 100 }),
        cache: jest.fn(),
        updateCache: jest.fn(),
        uncache: jest.fn(),
        children: []
    })),
    Shape: jest.fn().mockImplementation(() => ({
        graphics: {
            clear: jest.fn().mockReturnThis(),
            beginFill: jest.fn().mockReturnThis(),
            drawRect: jest.fn().mockReturnThis(),
            drawEllipse: jest.fn().mockReturnThis(),
            setStrokeStyle: jest.fn().mockReturnThis(),
            beginStroke: jest.fn().mockReturnThis(),
            drawCircle: jest.fn().mockReturnThis()
        },
        x: 0,
        y: 0,
        visible: false
    })),
    Bitmap: jest.fn().mockImplementation(() => ({
        getBounds: jest.fn().mockReturnValue({ x: 0, y: 0, width: 50, height: 50 })
    })),
    Text: jest.fn().mockImplementation(() => ({}))
};

global.docById = id => document.getElementById(id);
global._ = str => str;
global.announceToScreenReader = jest.fn();
global.last = arr => (arr && arr.length > 0 ? arr[arr.length - 1] : null);
global.delayExecution = jest.fn().mockResolvedValue(null);
global.getTextWidth = jest.fn().mockReturnValue(100);
global.Block = jest.fn();
global.ProtoBlock = jest.fn().mockImplementation(name => ({
    name,
    defaults: [],
    staticLabels: [],
    dockTypes: []
}));
global.ConnectionValidator = require("../connection-validator");
global.setupBlockDragController =
    require("../activity/block-drag-controller").setupBlockDragController;

global.DEFAULTBLOCKSCALE = 1.0;
global.STANDARDBLOCKHEIGHT = 20;
global.DEFAULTACCIDENTAL = "natural";
global.DEFAULTDRUM = "snare";
global.DEFAULTEFFECT = "none";
global.DEFAULTFILTER = "none";
global.DEFAULTFILTERTYPE = "lowpass";
global.DEFAULTINTERVAL = 0;
global.DEFAULTINVERT = false;
global.DEFAULTMODE = "major";
global.DEFAULTNOISE = "white";
global.DEFAULTOSCILLATORTYPE = "sine";
global.DEFAULTTEMPERAMENT = "equal";
global.DEFAULTVOICE = "piano";
global.NATURAL = "natural";
global.NUMBERBLOCKDEFAULT = 0;
global.STRINGLEN = 30;
global.TEXTWIDTH = 100;
global.WESTERN2EISOLFEGENAMES = {};
global.BACKWARDCOMPATIBILITYDICT = {};
global.DEFAULTCHORD = [];
global.addTemperamentToDictionary = jest.fn();
global.deleteTemperamentFromList = jest.fn();
global.getDrumSynthName = jest.fn();
global.getNoiseName = jest.fn();
global.getNoiseSynthName = jest.fn();
global.getTemperamentKeys = jest.fn(() => []);
global.getTemperamentsList = jest.fn(() => []);
global.getVoiceSynthName = jest.fn();
global.i18nSolfege = jest.fn();
global.splitScaleDegree = jest.fn();
global.splitSolfege = jest.fn();
global.updateTemperaments = jest.fn();

global.jQuery = jest.fn(() => ({
    on: jest.fn(),
    trigger: jest.fn(),
    tooltip: jest.fn(),
    dropdown: jest.fn()
}));
global.jQuery.noConflict = jest.fn(() => global.jQuery);
global.makeKeyboardAccessible = require("../utils/dom-helpers").makeKeyboardAccessible;
window.jQuery = global.jQuery;
window.platformColor = { stopIconcolor: "#ea174c" };
window.widgetWindows = window.widgetWindows || {};
window.widgetWindows.closeBlkWidgets = jest.fn();

const Blocks = require("../blocks");
const ToolbarUI = require("../toolbar-ui");

const indexPath = path.join(__dirname, "..", "..", "index.html");
const indexHtml = fs.readFileSync(indexPath, "utf8");

/**
 * Builds the activity mock Blocks needs, plus a real Blocks instance, so the
 * tests run against the actual undo engine rather than a stand-in.
 *
 * @returns {object} The mock activity, with `blocks` attached.
 */
const makeActivity = () => {
    const activity = {
        storage: {},
        trashcan: {},
        turtles: {},
        boundary: {},
        macroDict: {},
        palettes: { dict: {}, show: jest.fn() },
        logo: { synth: { loadSynth: jest.fn() } },
        blocksContainer: {
            x: 0,
            y: 0,
            addChild: jest.fn(),
            removeChild: jest.fn(),
            setChildIndex: jest.fn(),
            children: []
        },
        canvas: { width: 800, height: 600 },
        refreshCanvas: jest.fn(),
        errorMsg: jest.fn(),
        textMsg: jest.fn(),
        setSelectionMode: jest.fn(),
        stopLoadAnimation: jest.fn(),
        setHomeContainers: jest.fn(),
        __tick: jest.fn()
    };

    activity.blocks = new Blocks(activity);
    activity.blocks.moveBlock = jest.fn();
    activity.blocks.blockMoved = jest.fn();
    activity.blocks.blockList = [null, { trash: false, connections: [null] }];

    return activity;
};

/**
 * One undoable block move, shaped the way block-drag-controller records it.
 *
 * @returns {object} The history entry.
 */
const moveAction = () => ({
    type: "move",
    blockId: 1,
    oldX: 10,
    oldY: 20,
    newX: 30,
    newY: 40,
    from: { parent: null, slot: null },
    bottom: null,
    to: { parent: null, slot: null }
});

// Undo and redo run through a promise queue, so a click settles on a later tick.
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe("Undo and redo buttons in the toolbar markup", () => {
    it("renders both buttons inside the toolbar with the Material undo and redo icons", () => {
        const toolbarStart = indexHtml.indexOf('id="toolbars"');
        const toolbarEnd = indexHtml.indexOf('id="aux-toolbar"');
        const mainToolbar = indexHtml.slice(toolbarStart, toolbarEnd);

        expect(toolbarStart).toBeGreaterThan(-1);
        expect(mainToolbar).toContain('id="undoButton"');
        expect(mainToolbar).toContain('id="redoButton"');
        expect(mainToolbar).toMatch(/>undo</);
        expect(mainToolbar).toMatch(/>redo</);
    });

    it("gives both buttons a role, an accessible name and a tooltip", () => {
        // Bound each slice at its own closing tag so one button's attributes
        // cannot satisfy the other's assertions.
        const buttonMarkup = id => {
            const start = indexHtml.indexOf(`id="${id}"`);
            const end = indexHtml.indexOf("</a>", start);
            expect(start).toBeGreaterThan(-1);
            expect(end).toBeGreaterThan(start);
            return indexHtml.slice(start, end);
        };

        const undo = buttonMarkup("undoButton");
        const redo = buttonMarkup("redoButton");

        for (const button of [undo, redo]) {
            expect(button).toContain('role="button"');
            expect(button).toContain("tooltipped");
        }
        expect(undo).toContain('aria-label="Undo"');
        expect(redo).toContain('aria-label="Redo"');
    });
});

describe("ToolbarUI undo and redo buttons", () => {
    let toolbar;
    let activity;

    beforeEach(() => {
        document.body.innerHTML = `
            <a id="undoButton" class="tooltipped" role="button" tabindex="0" aria-disabled="true"></a>
            <a id="redoButton" class="tooltipped" role="button" tabindex="0" aria-disabled="true"></a>
        `;

        activity = makeActivity();
        toolbar = new ToolbarUI();
        toolbar.activity = activity;
        toolbar.renderUndoRedoIcons();
    });

    afterEach(() => {
        // Each toolbar registers a history listener; drop it so the singleton
        // bus does not keep every test's listener alive.
        toolbar.dispose();
        global.pubsub.clear("historyChanged");
    });

    it("disables both buttons when the history is empty", () => {
        const undo = document.getElementById("undoButton");
        const redo = document.getElementById("redoButton");

        expect(undo.getAttribute("aria-disabled")).toBe("true");
        expect(redo.getAttribute("aria-disabled")).toBe("true");
        expect(undo.getAttribute("tabindex")).toBe("-1");
        expect(redo.getAttribute("tabindex")).toBe("-1");
    });

    it("enables Undo once an action is recorded, and keeps Redo disabled", () => {
        activity.blocks.actionHistory.push(moveAction());
        activity.blocks._historyChanged();

        expect(document.getElementById("undoButton").getAttribute("aria-disabled")).toBe("false");
        expect(document.getElementById("undoButton").getAttribute("tabindex")).toBe("0");
        expect(document.getElementById("redoButton").getAttribute("aria-disabled")).toBe("true");
    });

    it("ignores a click while the button is disabled", () => {
        const undoAction = jest.spyOn(activity.blocks, "undoAction");

        document.getElementById("undoButton").click();

        expect(undoAction).not.toHaveBeenCalled();
    });

    it("undoes the recorded action when Undo is clicked, and enables Redo", async () => {
        activity.blocks.actionHistory.push(moveAction());
        activity.blocks._historyChanged();

        document.getElementById("undoButton").click();
        await settle();

        // The same Blocks method the Ctrl+Z shortcut calls moved the block back.
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(1, 10, 20);
        expect(activity.blocks.actionHistory).toHaveLength(0);
        expect(activity.blocks.redoActionHistory).toHaveLength(1);
        expect(document.getElementById("undoButton").getAttribute("aria-disabled")).toBe("true");
        expect(document.getElementById("redoButton").getAttribute("aria-disabled")).toBe("false");
    });

    describe("keyboard focus", () => {
        const press = key =>
            document.activeElement.dispatchEvent(
                new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
            );

        beforeEach(() => {
            const toolbars = document.createElement("div");
            toolbars.id = "toolbars";
            const nav = document.createElement("nav");
            nav.append(...document.querySelectorAll("#undoButton, #redoButton"));
            nav.insertAdjacentHTML("beforeend", '<a id="load" role="button" tabindex="0"></a>');
            toolbars.append(nav);
            document.body.append(toolbars);
            toolbar.setupKeyboardNavigation();

            activity.blocks.actionHistory.push(moveAction());
            activity.blocks._historyChanged();
        });

        it("stays on Undo when it empties the history, so Enter cannot redo", async () => {
            const redoAction = jest.spyOn(activity.blocks, "redoAction");
            const undo = document.getElementById("undoButton");
            undo.focus();

            press("Enter");
            await settle();
            expect(undo.getAttribute("aria-disabled")).toBe("true");
            expect(document.activeElement).toBe(undo);

            press("Enter");
            await settle();
            expect(document.activeElement).toBe(undo);
            expect(redoAction).not.toHaveBeenCalled();
        });

        it("activates Undo and Redo on the first Space press", async () => {
            const undo = document.getElementById("undoButton");
            const redo = document.getElementById("redoButton");

            undo.focus();
            press(" ");
            await settle();
            expect(activity.blocks.actionHistory).toHaveLength(0);
            expect(activity.blocks.redoActionHistory).toHaveLength(1);

            redo.focus();
            press(" ");
            await settle();
            expect(activity.blocks.actionHistory).toHaveLength(1);
            expect(activity.blocks.redoActionHistory).toHaveLength(0);
        });

        it("moves on from a button that was disabled while focused", async () => {
            document.getElementById("undoButton").focus();
            press("Enter");
            await settle();
            press("ArrowRight");
            expect(document.activeElement.id).toBe("redoButton");

            press("Enter");
            await settle();
            press("ArrowRight");
            expect(document.activeElement.id).toBe("load");
        });
    });

    it("re-applies the action when Redo is clicked, and disables Redo again", async () => {
        activity.blocks.actionHistory.push(moveAction());
        activity.blocks._historyChanged();

        document.getElementById("undoButton").click();
        await settle();
        document.getElementById("redoButton").click();
        await settle();

        expect(activity.blocks.moveBlock).toHaveBeenLastCalledWith(1, 30, 40);
        expect(activity.blocks.actionHistory).toHaveLength(1);
        expect(activity.blocks.redoActionHistory).toHaveLength(0);
        expect(document.getElementById("undoButton").getAttribute("aria-disabled")).toBe("false");
        expect(document.getElementById("redoButton").getAttribute("aria-disabled")).toBe("true");
    });

    it("calls the same Blocks methods the keyboard shortcuts call", () => {
        const undoAction = jest.spyOn(activity.blocks, "undoAction");
        const redoAction = jest.spyOn(activity.blocks, "redoAction");
        activity.blocks.actionHistory.push(moveAction());
        activity.blocks.redoActionHistory.push(moveAction());
        activity.blocks._historyChanged();

        document.getElementById("undoButton").click();
        document.getElementById("redoButton").click();

        expect(undoAction).toHaveBeenCalledTimes(1);
        expect(redoAction).toHaveBeenCalledTimes(1);
    });

    it("follows a history change made outside the buttons, such as a keyboard undo", () => {
        activity.blocks.actionHistory.push(moveAction());
        activity.blocks._historyChanged();
        expect(document.getElementById("undoButton").getAttribute("aria-disabled")).toBe("false");

        // Simulate an undo started from the keyboard shortcut.
        activity.blocks.actionHistory.pop();
        activity.blocks.redoActionHistory.push(moveAction());
        activity.blocks._historyChanged();

        expect(document.getElementById("undoButton").getAttribute("aria-disabled")).toBe("true");
        expect(document.getElementById("redoButton").getAttribute("aria-disabled")).toBe("false");
    });
});
