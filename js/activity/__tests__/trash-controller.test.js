// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

if (typeof global._ !== "function") {
    global._ = s => s;
}

const { setupTrashController, TrashController } = require("../trash-controller.js");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeBlock({ name = "note", trash = true, connections = [] } = {}) {
    return {
        name,
        trash,
        value: null,
        connections,
        width: 40,
        height: 40,
        artwork: "<svg></svg>",
        container: { cache: jest.fn(), bitmapCache: null },
        regenerateArtwork: jest.fn(),
        isCollapsible: jest.fn(() => false),
        show: jest.fn()
    };
}

/**
 * Builds a minimal activity mock with a real blockList/dragGroup wiring so
 * restoreTrashById exercises the same code paths as production.
 */
function makeActivity() {
    const blockList = {};

    const activity = {
        turtleBlocksScale: 2,
        blocks: {
            trashStacks: [],
            trashPreviews: {},
            blockArt: {},
            blockList,
            dragGroup: [],
            activeBlock: "something",
            findDragGroup: jest.fn(blockId => {
                activity.blocks.dragGroup = [blockId];
            }),
            moveBlockRelative: jest.fn(),
            _updateViewportGrid: jest.fn(),
            raiseStackToTop: jest.fn(),
            findUniqueActionName: jest.fn(name => name),
            newNameddoBlock: jest.fn(),
            actionHasReturn: jest.fn(() => false),
            actionHasArgs: jest.fn(() => false)
        },
        palettes: {
            dict: {
                foo: { hideMenu: jest.fn() }
            },
            updatePalettes: jest.fn()
        },
        turtles: {
            getTurtle: jest.fn()
        },
        refreshCanvas: jest.fn(),
        textMsg: jest.fn(),
        cellSize: 10,
        __tick: jest.fn(),
        closeHelpfulWheel: jest.fn(() => {
            const helpfulWheelDiv = document.getElementById("helpfulWheelDiv");
            const wasOpen = Boolean(helpfulWheelDiv && helpfulWheelDiv.style.display !== "none");
            if (wasOpen) helpfulWheelDiv.style.display = "none";
            return wasOpen;
        })
    };

    return activity;
}

beforeEach(() => {
    document.body.innerHTML =
        '<div id="restoreIcon"></div>' +
        '<div id="helpfulWheelDiv" style="display:none;"></div>' +
        '<div id="trashList"></div>';
});

// ---------------------------------------------------------------------------
// restoreTrash() — toolbar restore-icon handler
// ---------------------------------------------------------------------------

describe("TrashController.restoreTrash", () => {
    test("shows an empty-trash message when there is nothing to restore", () => {
        const activity = makeActivity();
        const controller = new TrashController(activity);

        controller.restoreTrash();

        expect(activity.textMsg).toHaveBeenCalledWith("Trash can is empty.", 3000);
    });

    test("hides the helpful wheel when the trash is non-empty and the wheel is visible", () => {
        const activity = makeActivity();
        activity.blocks.trashStacks = ["blk1"];
        document.getElementById("helpfulWheelDiv").style.display = "block";
        const controller = new TrashController(activity);

        controller.restoreTrash();

        expect(document.getElementById("helpfulWheelDiv").style.display).toBe("none");
        expect(activity.__tick).toHaveBeenCalled();
    });

    test("does not throw when helpfulWheelDiv is not present in the DOM", () => {
        const activity = makeActivity();
        activity.blocks.trashStacks = ["blk1"];
        document.getElementById("helpfulWheelDiv").remove();
        const controller = new TrashController(activity);

        expect(() => controller.restoreTrash()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// restoreLastFromTrash() — restores the most recently trashed block
// ---------------------------------------------------------------------------

describe("TrashController.restoreLastFromTrash", () => {
    test("shows an empty-trash message when there is nothing to restore", () => {
        const activity = makeActivity();
        const controller = new TrashController(activity);

        controller.restoreLastFromTrash();

        expect(activity.textMsg).toHaveBeenCalledWith("Trash can is empty.", 3000);
    });

    test("restores the last block pushed to the trash stack", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.blockList.blk2 = makeBlock();
        activity.blocks.trashStacks = ["blk1", "blk2"];
        const controller = new TrashController(activity);
        const spy = jest.spyOn(controller, "restoreTrashById");

        controller.restoreLastFromTrash();

        expect(spy).toHaveBeenCalledWith("blk2");
        expect(activity.textMsg).toHaveBeenCalledWith("Item restored from the trash.", 3000);
    });

    test("does not throw when helpfulWheelDiv is not present in the DOM", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        document.getElementById("helpfulWheelDiv").remove();
        const controller = new TrashController(activity);

        expect(() => controller.restoreLastFromTrash()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// restoreTrashById() — restores a specific block by id
// ---------------------------------------------------------------------------

describe("TrashController.restoreTrashById", () => {
    test("does nothing when the block id is not in the trash", () => {
        const activity = makeActivity();
        const controller = new TrashController(activity);

        controller.restoreTrashById("missing");

        expect(activity.refreshCanvas).not.toHaveBeenCalled();
    });

    test("removes the block from trashStacks, repositions it, and shows it", () => {
        const activity = makeActivity();
        const block = makeBlock({ name: "note" });
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];
        const controller = new TrashController(activity);

        controller.restoreTrashById("blk1");

        expect(activity.blocks.trashStacks).not.toContain("blk1");
        expect(block.trash).toBe(false);
        expect(activity.blocks.moveBlockRelative).toHaveBeenCalledWith("blk1", 0, -30);
        expect(activity.blocks._updateViewportGrid).toHaveBeenCalledWith("blk1");
        expect(block.show).toHaveBeenCalled();
        expect(activity.blocks.raiseStackToTop).toHaveBeenCalledWith("blk1");
        expect(activity.refreshCanvas).toHaveBeenCalled();
    });

    test("restores blocks to their saved pre-trash positions when trashPositions is present", () => {
        const activity = makeActivity();
        const block1 = makeBlock({ name: "note" });
        block1.container.x = 500;
        block1.container.y = 550;
        const block2 = makeBlock({ name: "pitch" });
        block2.container.x = 500;
        block2.container.y = 590;
        activity.blocks.blockList.blk1 = block1;
        activity.blocks.blockList.blk2 = block2;
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPositions = {
            blk1: { x: 120, y: 180 },
            blk2: { x: 120, y: 220 }
        };
        activity.blocks.findDragGroup.mockImplementation(() => {
            activity.blocks.dragGroup = ["blk1", "blk2"];
        });
        const controller = new TrashController(activity);

        controller.restoreTrashById("blk1");

        expect(activity.blocks.moveBlockRelative).toHaveBeenCalledWith("blk1", -380, -370);
        expect(activity.blocks.moveBlockRelative).toHaveBeenCalledWith("blk2", -380, -370);
        expect(activity.blocks.trashPositions.blk1).toBeUndefined();
        expect(activity.blocks.trashPositions.blk2).toBeUndefined();
    });

    test.each([1, 2])(
        "regenerates artwork and re-caches the container at scale %p when they were freed by trashing",
        scale => {
            const activity = makeActivity();
            activity.turtleBlocksScale = scale;
            const block = makeBlock();
            block.container.bitmapCache = null;
            activity.blocks.blockList.blk1 = block;
            activity.blocks.trashStacks = ["blk1"];
            activity.blocks.blockArt.blk1 = undefined;
            const controller = new TrashController(activity);

            controller.restoreTrashById("blk1");

            expect(block.regenerateArtwork).toHaveBeenCalledWith(false);
            expect(block.container.cache).toHaveBeenCalledWith(0, 0, 40, 40, scale);
        }
    );

    test("restores the primary and companion turtle for a trashed start block", () => {
        const activity = makeActivity();
        const block = makeBlock({ name: "start" });
        block.value = "turtle1";
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];

        const companionTurtle = { inTrash: true, container: { visible: false } };
        const primaryTurtle = {
            inTrash: true,
            container: { visible: false },
            companionTurtle: "turtle2"
        };
        activity.turtles.getTurtle.mockImplementation(id => {
            if (id === "turtle1") return primaryTurtle;
            if (id === "turtle2") return companionTurtle;
            return undefined;
        });

        const controller = new TrashController(activity);
        controller.restoreTrashById("blk1");

        expect(primaryTurtle.inTrash).toBe(false);
        expect(primaryTurtle.container.visible).toBe(true);
        expect(companionTurtle.inTrash).toBe(false);
        expect(companionTurtle.container.visible).toBe(true);
    });

    test("restores a trashed start block with no companion turtle without throwing", () => {
        const activity = makeActivity();
        const block = makeBlock({ name: "start" });
        block.value = "turtle1";
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];

        const primaryTurtle = {
            inTrash: true,
            container: { visible: false },
            companionTurtle: null
        };
        activity.turtles.getTurtle.mockImplementation(() => primaryTurtle);

        const controller = new TrashController(activity);

        expect(() => controller.restoreTrashById("blk1")).not.toThrow();
        expect(primaryTurtle.inTrash).toBe(false);
    });

    test("restores a trashed start block whose primary turtle has a null container", () => {
        const activity = makeActivity();
        const block = makeBlock({ name: "start" });
        block.value = "turtle1";
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];

        const companionTurtle = { inTrash: true, container: null };
        const primaryTurtle = {
            inTrash: true,
            container: null,
            companionTurtle: "turtle2"
        };
        activity.turtles.getTurtle.mockImplementation(id => {
            if (id === "turtle1") return primaryTurtle;
            if (id === "turtle2") return companionTurtle;
            return undefined;
        });

        const controller = new TrashController(activity);

        expect(() => controller.restoreTrashById("blk1")).not.toThrow();
        expect(primaryTurtle.inTrash).toBe(false);
        expect(companionTurtle.inTrash).toBe(false);
    });

    test("re-registers a trashed action block under a unique name", () => {
        const activity = makeActivity();
        const actionArg = {
            value: "action1",
            text: { text: "" },
            label: null,
            container: { updateCache: jest.fn() }
        };
        activity.blocks.blockList.actionArgId = actionArg;
        const block = makeBlock({ name: "action", connections: [null, "actionArgId"] });
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.findUniqueActionName.mockReturnValue("action2");

        const controller = new TrashController(activity);
        controller.restoreTrashById("blk1");

        expect(activity.blocks.findUniqueActionName).toHaveBeenCalledWith("action1");
        expect(actionArg.value).toBe("action2");
        expect(activity.blocks.newNameddoBlock).toHaveBeenCalledWith("action2", false, false);
        expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("action");
    });

    test("does not rewrite action label or regenerate artwork when restored name has no collision", () => {
        const activity = makeActivity();
        const actionArg = {
            value: "action1",
            text: { text: "existingLabel" },
            label: { value: "existingLabel" },
            container: { updateCache: jest.fn() }
        };
        const nameddo = {
            ...makeBlock({ name: "nameddo" }),
            privateData: "action1",
            value: "action1",
            text: { text: "existingLabel" },
            overrideName: "existingLabel",
            container: { cache: jest.fn(), bitmapCache: {}, updateCache: jest.fn() }
        };
        activity.blocks.blockList.actionArgId = actionArg;
        activity.blocks.blockList.nameddoId = nameddo;
        activity.blocks.blockArt.nameddoId = "<svg></svg>";
        const block = makeBlock({ name: "action", connections: [null, "actionArgId"] });
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.findDragGroup.mockImplementation(() => {
            activity.blocks.dragGroup = ["blk1", "nameddoId"];
        });
        activity.blocks.findUniqueActionName.mockReturnValue("action1");

        const controller = new TrashController(activity);
        controller.restoreTrashById("blk1");

        expect(activity.blocks.findUniqueActionName).toHaveBeenCalledWith("action1");
        expect(actionArg.value).toBe("action1");
        expect(actionArg.text.text).toBe("existingLabel");
        expect(actionArg.label.value).toBe("existingLabel");
        expect(actionArg.container.updateCache).not.toHaveBeenCalled();
        expect(nameddo.privateData).toBe("action1");
        expect(nameddo.value).toBe("action1");
        expect(nameddo.text.text).toBe("existingLabel");
        expect(nameddo.overrideName).toBe("existingLabel");
        expect(nameddo.regenerateArtwork).not.toHaveBeenCalled();
        expect(nameddo.container.updateCache).not.toHaveBeenCalled();
        expect(activity.blocks.newNameddoBlock).toHaveBeenCalledWith("action1", false, false);
    });

    test("restores a trashed action block with no argument block without throwing", () => {
        const activity = makeActivity();
        const block = makeBlock({ name: "action", connections: [null, null] });
        activity.blocks.blockList.blk1 = block;
        activity.blocks.trashStacks = ["blk1"];

        const controller = new TrashController(activity);
        expect(() => controller.restoreTrashById("blk1")).not.toThrow();
    });

    test("re-registers custom box prototypes for restored storein, storein2, and namedbox blocks", () => {
        const activity = makeActivity();
        activity.blocks.protoBlockDict = {};
        activity.blocks.newStorein2Block = jest.fn();
        activity.blocks.newNamedboxBlock = jest.fn();
        activity.palettes.activePalette = "boxes";

        const start = makeBlock({ name: "start", connections: [null, "store1", null] });
        start.value = 0;
        activity.turtles.getTurtle.mockReturnValue({
            inTrash: true,
            container: { visible: false },
            companionTurtle: null
        });
        const storein = makeBlock({
            name: "storein",
            connections: ["startId", "txtId", null, "s2"]
        });
        const txt = makeBlock({ name: "text", connections: ["store1"] });
        txt.value = "counter";
        const storeNum = makeBlock({ name: "storein", connections: ["s2", "numId", null, null] });
        const num = makeBlock({ name: "number", connections: ["storeNumId"] });
        num.value = 0;
        const storeBox1 = makeBlock({
            name: "storein",
            connections: ["numId", "box1TxtId", null, null]
        });
        const box1Txt = makeBlock({ name: "text", connections: ["storeBox1Id"] });
        box1Txt.value = "box1";
        const storeMissingConn = makeBlock({
            name: "storein",
            connections: ["storeBox1Id", null, null, null]
        });
        const storein2 = { ...makeBlock({ name: "storein2" }), privateData: "score" };
        const namedboxDup = { ...makeBlock({ name: "namedbox" }), privateData: "score" };
        const builtInBox2Macro = { ...makeBlock({ name: "namedbox" }), privateData: "box2" };
        const nullPrivateDataBox = { ...makeBlock({ name: "namedbox" }), privateData: null };
        const unsafeBox = { ...makeBlock({ name: "namedbox" }), privateData: "__proto__" };
        const emptyBox = { ...makeBlock({ name: "namedbox" }), privateData: "" };

        Object.assign(activity.blocks.blockList, {
            startId: start,
            store1: storein,
            txtId: txt,
            storeNumId: storeNum,
            numId: num,
            storeBox1Id: storeBox1,
            box1TxtId: box1Txt,
            storeMissingId: storeMissingConn,
            s2: storein2,
            nb1: namedboxDup,
            nbBuiltIn2: builtInBox2Macro,
            nbNull: nullPrivateDataBox,
            nbUnsafe: unsafeBox,
            nbEmpty: emptyBox
        });
        activity.blocks.trashStacks = ["startId"];
        activity.blocks.findDragGroup.mockImplementation(() => {
            activity.blocks.dragGroup = [
                "startId",
                "store1",
                "txtId",
                "storeNumId",
                "numId",
                "storeBox1Id",
                "box1TxtId",
                "storeMissingId",
                "s2",
                "nb1",
                "nbBuiltIn2",
                "nbNull",
                "nbUnsafe",
                "nbEmpty"
            ];
        });

        const controller = new TrashController(activity);
        controller.restoreTrashById("startId");

        expect(activity.blocks.newStorein2Block).toHaveBeenCalledTimes(5);
        expect(activity.blocks.newStorein2Block).toHaveBeenCalledWith("counter");
        expect(activity.blocks.newStorein2Block).toHaveBeenCalledWith("0");
        expect(activity.blocks.newStorein2Block).toHaveBeenCalledWith("box1");
        expect(activity.blocks.newStorein2Block).toHaveBeenCalledWith("score");
        expect(activity.blocks.newStorein2Block).toHaveBeenCalledWith("");
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledTimes(5);
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledWith("counter");
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledWith("0");
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledWith("box1");
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledWith("score");
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledWith("");
        expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
    });

    test("does not switch an unrelated open palette when restoring custom box blocks from trash", () => {
        const activity = makeActivity();
        activity.blocks.protoBlockDict = {};
        activity.blocks.newStorein2Block = jest.fn();
        activity.blocks.newNamedboxBlock = jest.fn();
        activity.palettes.activePalette = "number";

        const namedbox = { ...makeBlock({ name: "namedbox" }), privateData: "tempo" };
        activity.blocks.blockList.nb1 = namedbox;
        activity.blocks.trashStacks = ["nb1"];

        const controller = new TrashController(activity);
        controller.restoreTrashById("nb1");

        expect(activity.blocks.newStorein2Block).toHaveBeenCalledWith("tempo");
        expect(activity.blocks.newNamedboxBlock).toHaveBeenCalledWith("tempo");
        expect(activity.palettes.updatePalettes).not.toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// renderTrashView() — renders the trash panel
// ---------------------------------------------------------------------------

describe("TrashController.renderTrashView", () => {
    test("does nothing when the trash is empty", () => {
        const activity = makeActivity();
        const controller = new TrashController(activity);

        controller.renderTrashView();

        expect(document.getElementById("trashView")).toBeNull();
    });

    test("renders one .trash-item per trashed block plus the restore controls", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock({ name: "note" });
        activity.blocks.blockList.blk2 = makeBlock({ name: "pitch" });
        activity.blocks.trashStacks = ["blk1", "blk2"];
        const controller = new TrashController(activity);

        controller.renderTrashView();

        const trashView = document.getElementById("trashView");
        expect(trashView).not.toBeNull();
        expect(trashView.querySelectorAll(".trash-item").length).toBe(2);
        expect(document.getElementById("restoreLastIcon")).not.toBeNull();
        expect(document.getElementById("restoreAllIcon")).not.toBeNull();
        expect(document.getElementById("emptyTrashIcon")).not.toBeNull();
        expect(document.getElementById("restoreLastIcon").dataset.tooltip).toBe(
            "Restore last item"
        );
        expect(document.getElementById("restoreAllIcon").dataset.tooltip).toBe("Restore all items");
        expect(document.getElementById("emptyTrashIcon").dataset.tooltip).toBe("Empty trash");
    });

    test("initializes restore controls with the standard toolbar tooltip", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        const tooltip = jest.fn();
        const originalJQuery = window.jQuery;
        window.jQuery = jest.fn(() => ({ tooltip }));
        const controller = new TrashController(activity);

        controller.renderTrashView();

        expect(window.jQuery).toHaveBeenCalledWith("#trashView .tooltipped");
        expect(tooltip).toHaveBeenCalledWith({ html: true, delay: 100 });
        if (originalJQuery) {
            window.jQuery = originalJQuery;
        } else {
            delete window.jQuery;
        }
    });

    test("replaces an existing trashView rather than appending a duplicate", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        const controller = new TrashController(activity);

        controller.renderTrashView();
        controller.renderTrashView();

        expect(document.querySelectorAll("#trashView").length).toBe(1);
    });

    test("removes restore-control tooltips before replacing the trash view", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        const tooltip = jest.fn();
        const originalJQuery = window.jQuery;
        window.jQuery = jest.fn(() => ({ tooltip }));
        const controller = new TrashController(activity);

        controller.renderTrashView();
        controller.renderTrashView();

        expect(tooltip).toHaveBeenCalledWith("remove");
        if (originalJQuery) {
            window.jQuery = originalJQuery;
        } else {
            delete window.jQuery;
        }
    });

    test("clicking a trash item restores that block", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        const controller = new TrashController(activity);
        const spy = jest.spyOn(controller, "restoreTrashById");

        controller.renderTrashView();
        document.querySelector(".trash-item").dispatchEvent(new window.MouseEvent("click"));

        expect(spy).toHaveBeenCalledWith("blk1");
    });

    test("restoreAllIcon restores every trashed block", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.blockList.blk2 = makeBlock();
        activity.blocks.trashStacks = ["blk1", "blk2"];
        const controller = new TrashController(activity);

        controller.renderTrashView();
        document.getElementById("restoreAllIcon").dispatchEvent(new window.MouseEvent("click"));

        expect(activity.blocks.trashStacks.length).toBe(0);
    });
});

// ---------------------------------------------------------------------------
// Click-outside-to-close behavior
// ---------------------------------------------------------------------------

describe("TrashController click-outside handling", () => {
    test("a second click outside the trash view hides it", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        const controller = new TrashController(activity);

        controller.renderTrashView();
        const trashView = document.getElementById("trashView");

        // First document click after opening is ignored (the click that opened it).
        document.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
        expect(trashView.style.display).not.toBe("none");

        // A subsequent click outside the trash view closes it.
        document.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
        expect(trashView.style.display).toBe("none");
    });
});

// ---------------------------------------------------------------------------
// setupTrashController() — wiring onto the activity object
// ---------------------------------------------------------------------------

describe("TrashController construction", () => {
    test("does not throw when the restoreIcon element is not present in the DOM", () => {
        document.body.innerHTML = "";
        const activity = makeActivity();

        expect(() => new TrashController(activity)).not.toThrow();
    });
});

describe("setupTrashController", () => {
    test("installs a trashController plus delegation stubs on the activity", () => {
        const activity = makeActivity();

        const controller = setupTrashController(activity);

        expect(activity.trashController).toBe(controller);
        expect(typeof activity.restoreTrash).toBe("function");
        expect(typeof activity.restoreTrashPop).toBe("function");
        expect(typeof activity.emptyTrash).toBe("function");
        expect(typeof activity._restoreTrashById).toBe("function");
        expect(typeof activity._renderTrashView).toBe("function");
        expect(typeof activity._showTrashPreviewPopup).toBe("function");
        expect(typeof activity._hideTrashPreviewPopup).toBe("function");
    });

    test("clicking the restoreIcon renders the trash view", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        setupTrashController(activity);

        document.getElementById("restoreIcon").dispatchEvent(new window.MouseEvent("click"));

        expect(document.getElementById("trashView")).not.toBeNull();
    });

    test("stubs delegate to the underlying controller", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        const controller = setupTrashController(activity);
        const spy = jest.spyOn(controller, "restoreTrashById");

        activity._restoreTrashById("blk1");

        expect(spy).toHaveBeenCalledWith("blk1");
    });
});

describe("TrashController.emptyTrash", () => {
    test("notifies the user when the trash is already empty", () => {
        const activity = makeActivity();
        const controller = new TrashController(activity);

        controller.emptyTrash();

        expect(activity.textMsg).toHaveBeenCalledWith("Trash can is empty.", 3000);
    });

    test("clears trashStacks and trashPreviews, hides trashView, and notifies user", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.blockList.blk2 = makeBlock();
        activity.blocks.trashStacks = ["blk1", "blk2"];
        activity.blocks.trashPreviews = {
            blk1: "data:image/svg+xml;utf8,<svg/>",
            blk2: "data:image/svg+xml;utf8,<svg/>"
        };
        const controller = new TrashController(activity);
        controller.renderTrashView();

        controller.emptyTrash();

        expect(activity.blocks.trashStacks).toEqual([]);
        expect(activity.blocks.trashPreviews).toEqual({});
        expect(document.getElementById("trashView").classList.contains("hidden")).toBe(true);
        expect(activity.textMsg).toHaveBeenCalledWith("Trash emptied.", 3000);
    });

    test("emptyTrash button prompts for confirmation and aborts when canceled", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(false);
        const controller = new TrashController(activity);
        controller.renderTrashView();

        document.getElementById("emptyTrashIcon").click();

        expect(confirmSpy).toHaveBeenCalledWith("Permanently empty the trash?");
        expect(activity.blocks.trashStacks).toEqual(["blk1"]);
        confirmSpy.mockRestore();
    });

    test("emptyTrash button empties trash when confirmed", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
        const controller = new TrashController(activity);
        controller.renderTrashView();

        document.getElementById("emptyTrashIcon").click();

        expect(confirmSpy).toHaveBeenCalledWith("Permanently empty the trash?");
        expect(activity.blocks.trashStacks).toEqual([]);
        expect(activity.blocks.trashPreviews).toEqual({});
        expect(activity.textMsg).toHaveBeenCalledWith("Trash emptied.", 3000);
        confirmSpy.mockRestore();
    });

    test("emptyTrash disposes trashed blocks, clears trashPositions, and prunes trash history", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.blockList.blkChild = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        activity.blocks.trashPositions = {
            blk1: { x: 10, y: 20 },
            blkChild: { x: 10, y: 40 }
        };
        activity.blocks.dragGroup = [];
        activity.blocks.findDragGroup = jest.fn(() => {
            activity.blocks.dragGroup = ["blk1", "blkChild"];
        });
        activity.blocks.disposeBlock = jest.fn();
        activity.blocks.actionHistory = [
            { type: "move", blockId: "other" },
            { type: "trash", blockId: "blk1", from: { parent: null, slot: null } }
        ];
        activity.blocks.redoActionHistory = [
            { type: "trash", blockId: "blk1", from: { parent: null, slot: null } },
            { type: "value_change", blockId: "other" }
        ];

        const controller = new TrashController(activity);
        controller.emptyTrash();

        expect(activity.blocks.findDragGroup).toHaveBeenCalledWith("blk1");
        expect(activity.blocks.disposeBlock).toHaveBeenCalledWith("blk1");
        expect(activity.blocks.disposeBlock).toHaveBeenCalledWith("blkChild");
        expect(activity.blocks.trashPositions).toEqual({});
        expect(activity.blocks.actionHistory).toEqual([{ type: "move", blockId: "other" }]);
        expect(activity.blocks.redoActionHistory).toEqual([
            { type: "value_change", blockId: "other" }
        ]);
    });

    test("emptyTrash removes move, restore, and value_change entries referencing disposed blocks while preserving unrelated ops", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.blockList.blkChild = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        activity.blocks.dragGroup = [];
        activity.blocks.findDragGroup = jest.fn(() => {
            activity.blocks.dragGroup = ["blk1", "blkChild"];
        });
        activity.blocks.disposeBlock = jest.fn();
        activity.blocks.actionHistory = [
            { type: "move", blockId: "other", oldX: 10, oldY: 20, newX: 30, newY: 40 },
            {
                type: "move",
                blockId: "blk1",
                bottom: "blkChild",
                from: { parent: null, slot: null },
                to: { parent: null, slot: null },
                oldX: 0,
                oldY: 0,
                newX: 50,
                newY: 60
            },
            { type: "value_change", blockId: "blkChild", oldValue: 1, newValue: 2 },
            { type: "trash", blockId: "blk1", from: { parent: null, slot: null } },
            {
                type: "move",
                blockId: "liveNeighbour",
                from: { parent: "blk1", slot: 1 },
                to: { parent: "liveParent", slot: 1 },
                displaced: "blkChild"
            }
        ];
        activity.blocks.redoActionHistory = [
            {
                type: "move",
                blockId: "blk1",
                from: { parent: null, slot: null },
                to: { parent: null, slot: null }
            },
            { type: "restore", blockId: "blk1" },
            { type: "move", blockId: "other2", to: { parent: "blkChild", slot: 0 } }
        ];
        const liveStartBlock = makeBlock();
        activity.turtles = {
            turtleList: [
                { startBlock: activity.blocks.blockList.blk1 },
                { startBlock: liveStartBlock }
            ]
        };

        const controller = new TrashController(activity);
        controller.emptyTrash();

        expect(activity.turtles.turtleList[0].startBlock).toBeNull();
        expect(activity.turtles.turtleList[1].startBlock).toBe(liveStartBlock);
        expect(activity.blocks.actionHistory).toEqual([
            { type: "move", blockId: "other", oldX: 10, oldY: 20, newX: 30, newY: 40 },
            {
                type: "move",
                blockId: "liveNeighbour",
                from: { parent: null, slot: null },
                to: { parent: "liveParent", slot: 1 },
                displaced: null
            }
        ]);
        expect(activity.blocks.redoActionHistory).toEqual([
            { type: "move", blockId: "other2", to: { parent: null, slot: null } }
        ]);
    });

    test("emptyTrash stops pending playback before disposing blocks", () => {
        const callOrder = [];
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        activity._cancelPendingRun = jest.fn(() => callOrder.push("cancelPendingRun"));
        activity.toolbarController = {
            hardStop: jest.fn(() => {
                callOrder.push("hardStop");
                return true;
            })
        };
        activity.blocks.disposeBlock = jest.fn(() => callOrder.push("disposeBlock"));

        const controller = new TrashController(activity);
        controller.emptyTrash();

        expect(activity._cancelPendingRun).toHaveBeenCalledTimes(1);
        expect(activity.toolbarController.hardStop).toHaveBeenCalledWith(false);
        expect(callOrder).toEqual(["cancelPendingRun", "hardStop", "disposeBlock"]);
    });

    test("emptyTrash falls back to logo.doStopTurtles when toolbarController is absent", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        activity.logo = { doStopTurtles: jest.fn() };
        activity.blocks.disposeBlock = jest.fn();

        const controller = new TrashController(activity);
        controller.emptyTrash();

        expect(activity.logo.doStopTurtles).toHaveBeenCalledTimes(1);
        expect(activity.blocks.disposeBlock).toHaveBeenCalledWith("blk1");
    });

    test("emptyTrash refuses to run while an undo or redo step is in flight", () => {
        const activity = makeActivity();
        activity.blocks.blockList.blk1 = makeBlock();
        activity.blocks.trashStacks = ["blk1"];
        activity.blocks.trashPreviews = { blk1: "data:image/svg+xml;utf8,<svg/>" };
        activity.blocks.isUndoingOrRedoing = true;
        activity.blocks.disposeBlock = jest.fn();

        const controller = new TrashController(activity);
        controller.emptyTrash();

        expect(activity.blocks.trashStacks).toEqual(["blk1"]);
        expect(activity.blocks.disposeBlock).not.toHaveBeenCalled();
        expect(activity.textMsg).toHaveBeenCalledWith(
            "Wait for the current undo or redo to finish.",
            3000
        );
    });
});
