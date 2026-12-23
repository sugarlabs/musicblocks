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

/**
 * @file Tests for BlockDragController, the module blocks.js delegates
 * block-dragging responsibilities to: drag-group computation, pointer-driven
 * block movement, and dock snapping.
 */

/* global jest, describe, it, expect, beforeEach */

global.DEFAULTBLOCKSCALE = 1.0;
global.STRINGLEN = 30;
global.TEXTWIDTH = 100;
global.MINIMUMDOCKDISTANCE = 400;
global.LONGSTACK = 300;
global.delayExecution = jest.fn().mockResolvedValue(null);
global.getTextWidth = jest.fn().mockReturnValue(100);
global._ = jest.fn(str => str);
global.announceToScreenReader = jest.fn();

require("../../widgets/widgetWindows.js");
global.widgetWindows = window.widgetWindows;

// NOTE: block collapsibility is determined via the capability-metadata system.
// BlockDragController calls block.isCollapsible() / block.isInlineCollapsible()
// directly on Block instances; no global COLLAPSIBLES/INLINECOLLAPSIBLES arrays
// or Blocks-owned Set helpers are consulted. This file does not set those globals.

const { setupBlockDragController, BlockDragController } = require("../block-drag-controller");

// --- Minimal Blocks-manager stand-in ---
//
// blockMoved/findDragGroup/moveBlockRelative etc. only ever touch a handful
// of properties/methods on the host "blocks" object. Rather than booting a
// full Blocks instance (see blocks.test.js for that), we build a minimal
// stand-in exposing exactly what BlockDragController needs, and mock out
// the sibling subsystems (widgets, action renaming, palette) that blockMoved
// calls into but that are not part of the dragging behavior under test.
function makeBlocks(blockList) {
    const blocks = {
        blockList,
        blockScale: 1.0,
        dragGroup: [],
        _cachedDragGroup: null,
        _dragActiveGroup: null,
        dragLoopCounter: 0,
        isBlockMoving: false,
        inLongPress: false,
        clampBlocksToCheck: [],
        _checkTwoArgBlocks: [],
        _deferCheckBoundsCount: 0,
        _checkBoundsPending: false,
        activity: {
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            palettes: {
                dict: {
                    action: {
                        protoList: [],
                        hideMenu: jest.fn(),
                        remove: jest.fn(),
                        updatePalettes: jest.fn()
                    }
                },
                updatePalettes: jest.fn(),
                removeActionPrototype: jest.fn(),
                hide: jest.fn(),
                show: jest.fn()
            },
            turtles: { running: jest.fn().mockReturnValue(false) },
            logo: { doStopTurtles: jest.fn() }
        },
        protoBlockDict: {},

        // Real dock-type validation (the actual snapping rule set),
        // mirrored from blocks.js so tests exercise genuine compatibility
        // checks rather than a stub.
        _testConnectionType: (type1, type2) =>
            new Set(["in:out", "out:in", "numberin:numberout", "numberout:numberin"]).has(
                type1 + ":" + type2
            ),

        // Full-scan fallback identical to the real _getNearbyBlocks when the
        // spatial grid has not been populated.
        _getNearbyBlocks: () => blockList.map((_b, i) => i),
        _updateSpatialGrid: jest.fn(),
        _beginDeferCheckBounds: jest.fn(),
        _endDeferCheckBounds: jest.fn(),
        scheduleCheckBounds: jest.fn(),
        adjustDocks: jest.fn(),
        raiseStackToTop: jest.fn(),
        findTopBlock: jest.fn(blk => blk),
        findBottomBlock: jest.fn(blk => blk),
        dockOf: myBlock => {
            const parent = myBlock.connections[0];
            return {
                parent,
                slot:
                    parent === null
                        ? null
                        : blockList[parent].connections.indexOf(blockList.indexOf(myBlock))
            };
        },
        insideExpandableBlock: jest.fn(() => null),
        _insideNoteBlock: jest.fn(() => null),
        addDefaultBlock: jest.fn(),
        adjustExpandableClampBlock: jest.fn(),
        _countBlocksInStack: jest.fn(() => 1),
        _addRemoveVspaceBlock: jest.fn(),
        _adjustExpandableTwoArgBlock: jest.fn(),
        sendStackToTrash: jest.fn(),
        findUniqueActionName: jest.fn(v => v),
        newNameddoBlock: jest.fn(),
        renameNameddos: jest.fn(),
        renameDos: jest.fn(),
        newStorein2Block: jest.fn(),
        newNamedboxBlock: jest.fn(),
        actionMetadata: jest.fn(() => ({ hasReturn: false, hasArgs: false })),
        setActionProtoVisibility: jest.fn(),
        deletePreviousDefault: jest.fn(),
        deleteNextDefault: jest.fn(),
        reInitWidget: jest.fn(),
        _getBlockSize: jest.fn(() => 1),
        hideSnapIndicator: jest.fn(),
        showSnapIndicator: jest.fn()
    };

    setupBlockDragController(blocks);
    return blocks;
}

// A minimal flow-style block: one "in" dock (its own top connector) plus
// zero or more "out" docks it offers to blocks connecting beneath it.
function makeFlowBlock({ x, y, docks, connections, name = "flow" }) {
    return {
        name,
        trash: false,
        inCollapsed: false,
        collapsed: false,
        container: { x, y },
        docks,
        connections,
        isArgBlock: () => false,
        isArgumentLikeBlock: () => false,
        isArgFlowClampBlock: () => false,
        isArgClamp: () => false,
        isCollapsible: () => false,
        isInlineCollapsible: () => false,
        isNoHitBlock: () => false,
        highlight: jest.fn(),
        unhighlight: jest.fn()
    };
}

// A target block with a dock slot already occupied by another block, plus a
// spare far/incompatible dock so it is never mistaken for the occupied one.
// Index 1 is the slot under test; it is never the last dock, so the
// isNoHitBlock() "hidden block below" check never fires.
function makeArgHost({ occupantIdx, extra = {} }) {
    return {
        name: "print",
        trash: false,
        inCollapsed: false,
        collapsed: false,
        container: { x: 0, y: 0 },
        docks: [
            [0, -20, "in"],
            [0, 0, "numberin"],
            [1000, 1000, "in"]
        ],
        connections: [null, occupantIdx, null],
        isArgBlock: () => false,
        isArgumentLikeBlock: () => false,
        isArgClamp: () => false,
        isArgFlowClampBlock: () => false,
        isCollapsible: () => false,
        isInlineCollapsible: () => false,
        highlight: jest.fn(),
        unhighlight: jest.fn(),
        ...extra
    };
}

function makeMovingArg({ value = "value", extra = {} } = {}) {
    return {
        name: "namedbox",
        trash: false,
        inCollapsed: false,
        collapsed: false,
        container: { x: 0, y: 15 },
        docks: [[0, 0, "numberout"]],
        connections: [null],
        value,
        text: { text: "" },
        isArgBlock: () => true,
        isArgumentLikeBlock: () => false,
        isArgFlowClampBlock: () => false,
        isInlineCollapsible: () => false,
        highlight: jest.fn(),
        unhighlight: jest.fn(),
        ...extra
    };
}

describe("BlockDragController", () => {
    describe("setupBlockDragController", () => {
        it("attaches a BlockDragController instance and delegation stubs", () => {
            const blocks = makeBlocks([]);

            expect(blocks.blockDragController).toBeInstanceOf(BlockDragController);
            expect(typeof blocks.findDragGroup).toBe("function");
            expect(typeof blocks.cacheDragGroup).toBe("function");
            expect(typeof blocks.clearCachedDragGroup).toBe("function");
            expect(typeof blocks.moveBlockRelative).toBe("function");
            expect(typeof blocks.moveBlockRelativeBatched).toBe("function");
            expect(typeof blocks.moveStackRelative).toBe("function");
            expect(typeof blocks.findDockCandidate).toBe("function");
            expect(typeof blocks.findKeyboardDropTargets).toBe("function");
            expect(typeof blocks.dropBlockAtTarget).toBe("function");
            expect(typeof blocks.blockMoved).toBe("function");
        });
    });

    describe("drag group computation (multiple block dragging)", () => {
        it("collects a single, unconnected block as a drag group of one", () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.findDragGroup(0);

            expect(blocks.dragGroup).toEqual([0]);
        });

        it("walks the full connection chain so a stack of blocks drags together", () => {
            // Three flow blocks chained: 0 -> 1 -> 2 (each connects to the next via
            // connections[1]).
            const blockList = [
                makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 1]
                }),
                makeFlowBlock({
                    x: 0,
                    y: 20,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [0, 2]
                }),
                makeFlowBlock({
                    x: 0,
                    y: 40,
                    docks: [[0, 0, "in"]],
                    connections: [1]
                })
            ];
            const blocks = makeBlocks(blockList);

            blocks.findDragGroup(0);

            expect(blocks.dragGroup).toEqual([0, 1, 2]);
        });

        it("caches the drag group and exposes it via _cachedDragGroup", () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.cacheDragGroup(0);

            expect(blocks._cachedDragGroup).toEqual([0]);
            // Mutating the live dragGroup afterward must not affect the cached copy.
            blocks.dragGroup.push(99);
            expect(blocks._cachedDragGroup).toEqual([0]);
        });

        it("guards against a null block instead of throwing", () => {
            const blocks = makeBlocks([]);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            expect(() => blocks.findDragGroup(null)).not.toThrow();
            expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining("null block passed"));

            debugSpy.mockRestore();
        });
    });

    describe("pointer-driven movement — mouse drag", () => {
        it("applies a sequence of small mousemove-style deltas to the dragged block and its group", () => {
            const blockList = [
                makeFlowBlock({
                    x: 100,
                    y: 100,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 1]
                }),
                makeFlowBlock({ x: 100, y: 120, docks: [[0, 0, "in"]], connections: [0] })
            ];
            const blocks = makeBlocks(blockList);

            // mousedown: cache the drag group once.
            blocks.cacheDragGroup(0);
            expect(blocks._cachedDragGroup).toEqual([0, 1]);

            // pressmove: several small per-frame deltas, as a mouse produces.
            const deltas = [
                [2, 1],
                [3, 2],
                [1, 0]
            ];
            for (const [dx, dy] of deltas) {
                for (const blk of blocks._cachedDragGroup) {
                    blocks.moveBlockRelativeBatched(blk, dx, dy, true);
                }
            }

            expect(blockList[0].container).toEqual({ x: 106, y: 103 });
            expect(blockList[1].container).toEqual({ x: 106, y: 123 });
            expect(blocks._updateSpatialGrid).not.toHaveBeenCalled();

            blocks.syncDragGroupSpatialGrid();

            expect(blocks._updateSpatialGrid).toHaveBeenCalledTimes(2);
            expect(blocks._updateSpatialGrid).toHaveBeenNthCalledWith(1, 0);
            expect(blocks._updateSpatialGrid).toHaveBeenNthCalledWith(2, 1);
        });

        it("moveBlockRelative schedules a checkBounds pass and updates the spatial grid", () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.moveBlockRelative(0, 5, 5);

            expect(blockList[0].container).toEqual({ x: 5, y: 5 });
            expect(blocks._updateSpatialGrid).toHaveBeenCalledWith(0);
            expect(blocks.scheduleCheckBounds).toHaveBeenCalled();
            expect(blocks.isBlockMoving).toBe(true);
        });
    });

    describe("pointer-driven movement — touch drag", () => {
        it("applies fewer, larger touchmove-style deltas identically to a mouse drag", () => {
            // Touch input typically reports position less often than mouse input,
            // so a touch drag tends to look like fewer, larger per-event deltas.
            // The controller has no device-specific branching, so the same API
            // must produce the same additive result.
            const blockList = [
                makeFlowBlock({ x: 50, y: 50, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.cacheDragGroup(0);
            blocks.moveBlockRelativeBatched(0, 30, 15);

            expect(blockList[0].container).toEqual({ x: 80, y: 65 });
        });

        it("moveStackRelative moves an entire connected stack by one delta (used for keyboard/touch nudges)", () => {
            const blockList = [
                makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 1]
                }),
                makeFlowBlock({ x: 0, y: 20, docks: [[0, 0, "in"]], connections: [0] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.moveStackRelative(0, 10, -5);

            expect(blockList[0].container).toEqual({ x: 10, y: -5 });
            expect(blockList[1].container).toEqual({ x: 10, y: 15 });
            expect(blocks._beginDeferCheckBounds).toHaveBeenCalled();
            expect(blocks._endDeferCheckBounds).toHaveBeenCalled();
        });
    });

    describe("findDockCandidate (visual dock snap indicator)", () => {
        it("returns null when no blocks are within snapping range", () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null]
            });
            const moving = makeFlowBlock({
                x: 500,
                y: 500,
                docks: [[0, 0, "in"]],
                connections: [null]
            });
            const blocks = makeBlocks([target, moving]);

            const candidate = blocks.findDockCandidate(1);
            expect(candidate).toBeNull();
        });

        it("returns the closest compatible dock candidate within snapping range", () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null]
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null]
            });
            const blocks = makeBlocks([target, moving]);

            const candidate = blocks.findDockCandidate(1);
            expect(candidate).not.toBeNull();
            expect(candidate.targetBlock).toBe(0);
            expect(candidate.connectionIndex).toBe(1);
            expect(candidate.dockX).toBe(0);
            expect(candidate.dockY).toBe(20);
        });

        it("returns null when a nearby dock has an incompatible connection type", () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "numberin"]
                ],
                connections: [null, null]
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null]
            });
            const blocks = makeBlocks([target, moving]);

            const candidate = blocks.findDockCandidate(1);
            expect(candidate).toBeNull();
        });

        it("ignores blocks that are in trash or in the moving block's stack", () => {
            const trashedTarget = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null]
            });
            trashedTarget.trash = true;

            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null]
            });
            const blocks = makeBlocks([trashedTarget, moving]);

            const candidate = blocks.findDockCandidate(1);
            expect(candidate).toBeNull();
        });

        it("returns null if thisBlock is null or block has no docks/container", () => {
            const blocks = makeBlocks([]);
            expect(blocks.findDockCandidate(null)).toBeNull();
            expect(blocks.findDockCandidate(99)).toBeNull();

            const blockWithoutDocks = { docks: [], container: { x: 0, y: 0 } };
            const blocks2 = makeBlocks([blockWithoutDocks]);
            expect(blocks2.findDockCandidate(0)).toBeNull();

            const blockWithoutContainer = { docks: [[0, 0, "in"]] };
            const blocks3 = makeBlocks([blockWithoutContainer]);
            expect(blocks3.findDockCandidate(0)).toBeNull();
        });

        it("handles collapsible target blocks appropriately", () => {
            const collapsibleTarget = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null]
            });
            collapsibleTarget.isCollapsible = () => true;
            collapsibleTarget.isInlineCollapsible = () => false;
            collapsibleTarget.collapsed = true;

            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null]
            });
            const blocks = makeBlocks([collapsibleTarget, moving]);

            expect(blocks.findDockCandidate(1)).toBeNull();
        });

        it("skips docks connected to a noHitBlock", () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, 2]
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null]
            });
            const noHit = makeFlowBlock({
                x: 0,
                y: 20,
                docks: [[0, 0, "in"]],
                connections: [0]
            });
            noHit.isNoHitBlock = () => true;

            const blocks = makeBlocks([target, moving, noHit]);
            expect(blocks.findDockCandidate(1)).toBeNull();
        });
    });

    describe("getEmptyDockTargets", () => {
        it("returns no targets for an empty workspace", () => {
            const blocks = makeBlocks([]);

            expect(blocks.blockDragController.getEmptyDockTargets("in")).toEqual([]);
        });

        it.each([
            ["trashed", { trash: true }],
            ["inside a collapsed stack", { inCollapsed: true }],
            ["collapsed and non-inline", { collapsed: true }]
        ])("rejects compatible, unoccupied docks on a %s block", (_label, state) => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null]
            });
            Object.assign(target, state);
            const blocks = makeBlocks([target]);

            expect(blocks.blockDragController.getEmptyDockTargets("in")).toEqual([]);
        });

        it("returns only visible, compatible, unoccupied docks", () => {
            const open = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"],
                    [0, 40, "numberin"]
                ],
                connections: [null, null, null]
            });
            const occupied = makeFlowBlock({
                x: 100,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, 3]
            });
            const hidden = makeFlowBlock({
                x: 200,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null]
            });
            hidden.container.visible = false;
            const source = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [[0, 0, "in"]],
                connections: [1]
            });
            const blocks = makeBlocks([open, occupied, hidden, source]);

            expect(blocks.blockDragController.getEmptyDockTargets("in")).toEqual([
                { targetBlock: 0, connectionIndex: 1 }
            ]);
        });

        it("exposes the final dock of a collapsed inline block", () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "numberin"],
                    [0, 40, "out"]
                ],
                connections: [null, null, null]
            });
            target.collapsed = true;
            target.isInlineCollapsible = () => true;
            const blocks = makeBlocks([target]);

            expect(blocks.blockDragController.getEmptyDockTargets("in")).toEqual([
                { targetBlock: 0, connectionIndex: 2 }
            ]);
        });
    });

    describe("dock snapping (blockMoved)", () => {
        it("connects a block to a compatible dock within snapping range", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            target.isArgClamp = () => false;

            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBe(0);
            expect(target.connections[1]).toBe(1);
            expect(blocks.hideSnapIndicator).toHaveBeenCalled();
        });

        it("does not connect to an incompatible dock type even when very close", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "numberout"]
                ],
                connections: [null, null],
                name: "target"
            });
            target.isArgClamp = () => false;

            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBeNull();
            expect(target.connections[1]).toBeNull();
        });

        it("does not connect to a compatible dock that is out of snapping range", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            target.isArgClamp = () => false;

            const moving = makeFlowBlock({
                x: 500,
                y: 500,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBeNull();
            expect(target.connections[1]).toBeNull();
        });

        it("skips a trashed candidate block entirely", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            target.isArgClamp = () => false;
            target.trash = true;

            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBeNull();
        });

        it("disconnects the block's previous connection before searching for a new one", async () => {
            const oldParent = makeFlowBlock({
                x: -100,
                y: -100,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, 1],
                name: "oldParent"
            });
            oldParent.isArgClamp = () => false;

            const moving = makeFlowBlock({
                x: 1000,
                y: 1000,
                docks: [[0, 0, "in"]],
                connections: [0],
                name: "moving"
            });

            const blocks = makeBlocks([oldParent, moving]);

            await blocks.blockMoved(1);

            // Too far from anything new, so it should end up fully disconnected.
            expect(oldParent.connections[1]).toBeNull();
            expect(moving.connections[0]).toBeNull();
        });
    });

    describe("dock snapping (blockMoved) — argument, action, storein, and widget branches", () => {
        it("sends a replaced default-value occupant to the trash with the slot it held", async () => {
            const occupant = makeMovingArg({ value: "5" });
            occupant.name = "number";
            occupant.container = { x: 0, y: 0 };
            const target = makeArgHost({ occupantIdx: 1 });
            const moving = makeMovingArg({ value: "10" });

            const blocks = makeBlocks([target, occupant, moving]);

            await blocks.blockMoved(2);

            expect(blocks.sendStackToTrash).toHaveBeenCalledWith(occupant, true, {
                parent: 0,
                slot: 1
            });
            expect(moving.connections[0]).toBe(0);
        });

        it("nudges a non-default-value occupant aside instead of trashing it when it is replaced", async () => {
            const occupant = makeMovingArg({ value: "oldBox" });
            occupant.container = { x: 0, y: 0 };
            const target = makeArgHost({ occupantIdx: 1 });
            const moving = makeMovingArg({ value: "newBox" });

            const blocks = makeBlocks([target, occupant, moving]);

            await blocks.blockMoved(2);

            expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
            // findDragGroup + moveBlockRelative(..., 40, 40) nudged it aside.
            expect(occupant.container).toEqual({ x: 40, y: 40 });
        });

        it("creates/updates an arg-clamp slot when connecting to an empty argClamp dock", async () => {
            const target = makeArgHost({ occupantIdx: null });
            target.name = "makeblock";
            target.isArgClamp = () => true;
            target.argClampSlots = [1, 1];
            target.updateArgSlots = jest.fn();

            const moving = makeMovingArg({ value: "3" });

            const blocks = makeBlocks([target, moving]);
            blocks._getBlockSize = jest.fn(() => 4);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBe(0);
            expect(target.argClampSlots[0]).toBe(4);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("renames the action stack and updates the palette when a name-arg block is swapped on an action block", async () => {
            const occupant = makeMovingArg({ value: "oldName" });
            occupant.container = { x: 0, y: 0 };
            const target = makeArgHost({ occupantIdx: 1 });
            target.name = "action";
            const moving = makeMovingArg({ value: "newName" });
            moving.container = { x: 0, y: 15, updateCache: jest.fn() };

            const blocks = makeBlocks([target, occupant, moving]);
            blocks.findUniqueActionName = jest.fn(() => "newName2");
            blocks.protoBlockDict["myDo_oldName"] = {};

            await blocks.blockMoved(2);

            expect(moving.value).toBe("newName2");
            expect(blocks.newNameddoBlock).toHaveBeenCalledWith("newName2", false, false);
            expect(blocks.activity.palettes.removeActionPrototype).toHaveBeenCalledWith("oldName");
            expect(blocks.renameNameddos).toHaveBeenCalledWith("oldName", "newName2");
            expect(blocks.renameDos).toHaveBeenCalledWith("oldName", "newName2");
            expect(blocks.protoBlockDict["myDo_oldName"]).toBeUndefined();
        });

        it.each(["newName", "7"])(
            "removes the old palette entry of an action named by the number 7 before adding %p",
            async newName => {
                const occupant = makeMovingArg({ value: 7 });
                occupant.container = { x: 0, y: 0 };
                const target = makeArgHost({ occupantIdx: 1 });
                target.name = "action";
                const moving = makeMovingArg({ value: newName });
                moving.container = { x: 0, y: 15, updateCache: jest.fn() };

                const blocks = makeBlocks([target, occupant, moving]);
                blocks.findUniqueActionName = jest.fn(name => name);

                await blocks.blockMoved(2);

                const { removeActionPrototype } = blocks.activity.palettes;
                expect(removeActionPrototype).toHaveBeenCalledWith(7);
                expect(removeActionPrototype.mock.invocationCallOrder[0]).toBeLessThan(
                    blocks.newNameddoBlock.mock.invocationCallOrder[0]
                );
                expect(blocks.newNameddoBlock).toHaveBeenCalledWith(newName, false, false);
                expect(blocks.renameDos).toHaveBeenCalledWith(7, newName);
            }
        );

        it("adds storein/namedbox palette entries when a value block is attached to a storein block's name dock", async () => {
            const occupant = makeMovingArg({ value: "old" });
            occupant.container = { x: 0, y: 0 };
            const target = makeArgHost({ occupantIdx: 1 });
            target.name = "storein";
            const moving = makeMovingArg({ value: "myBox" });
            moving.container = { x: 0, y: 15 };

            const blocks = makeBlocks([target, occupant, moving]);

            await blocks.blockMoved(2);

            expect(blocks.newStorein2Block).toHaveBeenCalledWith("myBox");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("myBox");
            expect(blocks.activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
        });

        it("reinitializes an open widget window when a block is dragged out of its stack", async () => {
            const wftTitle = document.createElement("div");
            wftTitle.className = "wftTitle";
            wftTitle.textContent = "tempo";
            document.body.appendChild(wftTitle);

            try {
                const parent = makeFlowBlock({
                    x: -500,
                    y: -500,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 1],
                    name: "parent"
                });
                const moving = makeFlowBlock({
                    x: 5000,
                    y: 5000,
                    docks: [[0, 0, "in"]],
                    connections: [0],
                    name: "moving"
                });
                moving.protoblock = { staticLabels: ["tempo"] };

                const blocks = makeBlocks([parent, moving]);

                await blocks.blockMoved(1);

                expect(parent.connections[1]).toBeNull();
                expect(moving.connections[0]).toBeNull();
                expect(blocks.raiseStackToTop).toHaveBeenCalledWith(1);
                expect(blocks.reInitWidget).toHaveBeenCalledWith(1, 1500);
            } finally {
                wftTitle.remove();
            }
        });

        it.each(["LEGO Bricks", "arpeggio"])(
            "reinitializes an open %s widget when a block is dragged out of its stack",
            async title => {
                const wftTitle = document.createElement("div");
                wftTitle.className = "wftTitle";
                wftTitle.textContent = title;
                document.body.appendChild(wftTitle);

                try {
                    const parent = makeFlowBlock({
                        x: -500,
                        y: -500,
                        docks: [
                            [0, 0, "in"],
                            [0, 20, "out"]
                        ],
                        connections: [null, 1],
                        name: "parent"
                    });
                    const moving = makeFlowBlock({
                        x: 5000,
                        y: 5000,
                        docks: [[0, 0, "in"]],
                        connections: [0],
                        name: "moving"
                    });
                    moving.protoblock = { staticLabels: [title] };

                    const blocks = makeBlocks([parent, moving]);

                    await blocks.blockMoved(1);

                    expect(parent.connections[1]).toBeNull();
                    expect(moving.connections[0]).toBeNull();
                    expect(blocks.raiseStackToTop).toHaveBeenCalledWith(1);
                    expect(blocks.reInitWidget).toHaveBeenCalledWith(1, 1500);
                } finally {
                    wftTitle.remove();
                }
            }
        );

        it("reinitializes an open widget when title element contains whitespace or formatting", async () => {
            const wftTitle = document.createElement("div");
            wftTitle.className = "wftTitle";
            wftTitle.textContent = "  tempo \n ";
            document.body.appendChild(wftTitle);

            try {
                const parent = makeFlowBlock({
                    x: -500,
                    y: -500,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 1],
                    name: "parent"
                });
                const moving = makeFlowBlock({
                    x: 5000,
                    y: 5000,
                    docks: [[0, 0, "in"]],
                    connections: [0],
                    name: "moving"
                });
                moving.protoblock = { staticLabels: ["tempo"] };

                const blocks = makeBlocks([parent, moving]);

                await blocks.blockMoved(1);

                expect(parent.connections[1]).toBeNull();
                expect(moving.connections[0]).toBeNull();
                expect(blocks.raiseStackToTop).toHaveBeenCalledWith(1);
                expect(blocks.reInitWidget).toHaveBeenCalledWith(1, 1500);
            } finally {
                wftTitle.remove();
            }
        });

        it("removes the note block's default/silence placeholder when a new block is inserted", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null, null],
                name: "pitch"
            });

            const blocks = makeBlocks([target, moving]);
            blocks._insideNoteBlock = jest.fn(() => 0);
            blocks.deletePreviousDefault = jest.fn(() => 0);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBe(0);
            expect(blocks.deletePreviousDefault).toHaveBeenCalledWith(1);
        });

        it("accumulates clampBlocksToCheck entries for a block moved inside an expandable block", async () => {
            const parentExpandable = makeFlowBlock({
                x: -500,
                y: -500,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "repeat"
            });
            const moving = makeFlowBlock({
                x: 5000,
                y: 5000,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([parentExpandable, moving]);
            let calls = 0;
            blocks.insideExpandableBlock = jest.fn(() => {
                calls += 1;
                return calls === 1 ? 0 : null;
            });

            await blocks.blockMoved(1);

            expect(blocks.clampBlocksToCheck).toEqual([[0, 0]]);
            expect(blocks.addDefaultBlock).toHaveBeenCalledWith(0, 1, false);
            expect(blocks.adjustExpandableClampBlock).toHaveBeenCalled();
        });

        it("doubles clampBlocksToCheck entries for both of ifthenelse's clamps", async () => {
            const parentExpandable = makeFlowBlock({
                x: -500,
                y: -500,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "ifthenelse"
            });
            const moving = makeFlowBlock({
                x: 5000,
                y: 5000,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([parentExpandable, moving]);
            let calls = 0;
            blocks.insideExpandableBlock = jest.fn(() => {
                calls += 1;
                return calls === 1 ? 0 : null;
            });

            await blocks.blockMoved(1);

            expect(blocks.clampBlocksToCheck).toEqual([
                [0, 0],
                [0, 1]
            ]);
        });

        it("bounces an arg block to the right, snapping back to its last-good position first", async () => {
            const target = makeArgHost({ occupantIdx: null });
            target.docks[1] = [0, 0, "textin"]; // incompatible with "numberout"
            const moving = makeMovingArg({ value: "1" });
            moving.lastGoodX = 100;
            moving.lastGoodY = 200;

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBeNull();
            // Snapped back to lastGood, then bounced +60 on x only (arg blocks).
            expect(moving.container).toEqual({ x: 160, y: 200 });
            expect(blocks._updateSpatialGrid).toHaveBeenCalledWith(1);
        });

        it("bounces a flow block down-and-right on an illegal connection", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "textout"] // incompatible with "in"
                ],
                connections: [null, null],
                name: "target"
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBeNull();
            expect(moving.container).toEqual({ x: 42, y: 75 });
        });

        it("warns when the resulting stack exceeds the long-stack threshold", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);
            blocks._countBlocksInStack = jest.fn(() => 301);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBe(0);
            expect(blocks.activity.errorMsg).toHaveBeenCalledWith(
                "Consider breaking this stack into parts."
            );
        });
    });

    describe("delegation stubs forward calls to the controller", () => {
        it.each([
            ["findDragGroup", [0]],
            ["cacheDragGroup", [0]],
            ["clearCachedDragGroup", []],
            ["syncDragGroupSpatialGrid", []],
            ["moveBlockRelative", [0, 1, 2]],
            ["moveBlockRelativeBatched", [0, 1, 2]],
            ["moveStackRelative", [0, 1, 2]]
        ])(
            "blocks.%s(...) forwards to controller.%s(...) with the same arguments",
            (method, args) => {
                const blockList = [
                    makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
                ];
                const blocks = makeBlocks(blockList);
                const spy = jest.spyOn(blocks.blockDragController, method);

                blocks[method](...args);

                expect(spy).toHaveBeenCalledWith(...args);
            }
        );

        it("blocks.blockMoved(...) forwards to controller.blockMoved(...) with the same arguments", async () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);
            const spy = jest.spyOn(blocks.blockDragController, "blockMoved");

            await blocks.blockMoved(0);

            expect(spy).toHaveBeenCalledWith(0);
        });
    });

    describe("edge cases and guards", () => {
        it("_adjustBlockPositions is a no-op for a single-block drag group and adjusts docks for a multi-block one", () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.dragGroup = [0];
            blocks.blockDragController._adjustBlockPositions();
            expect(blocks.adjustDocks).not.toHaveBeenCalled();

            blocks.dragGroup = [0, 1];
            blocks.blockDragController._adjustBlockPositions();
            expect(blocks.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        it("_calculateDragGroup guards against null, missing, and malformed blocks without throwing", () => {
            const blockList = [
                null,
                { connections: null },
                { connections: [] },
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            expect(() => blocks.blockDragController._calculateDragGroup(null)).not.toThrow();

            blocks.dragGroup = [];
            expect(() => blocks.blockDragController._calculateDragGroup(1)).not.toThrow();
            expect(blocks.dragGroup).toEqual([1]);

            blocks.dragGroup = [];
            expect(() => blocks.blockDragController._calculateDragGroup(2)).not.toThrow();
            expect(blocks.dragGroup).toEqual([2]);

            debugSpy.mockRestore();
        });

        it("_calculateDragGroup guards against an out-of-range connection index", () => {
            // A stray connection pointing past the end of blockList (e.g.
            // from corrupted or maliciously crafted project data) used to
            // reach myBlock.connections on undefined instead of being caught
            // by the null check. blockList is padded with filler entries so
            // the unrelated loop-counter guard (dragLoopCounter >
            // blockList.length) has enough budget to not trip first.
            const blockList = [
                makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 99999]
                }),
                null,
                null,
                null,
                null
            ];
            const blocks = makeBlocks(blockList);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            expect(() => blocks.findDragGroup(0)).not.toThrow();
            expect(blocks.dragGroup).toEqual([0]);

            debugSpy.mockRestore();
        });

        it("_calculateDragGroup stops recursing once the loop counter exceeds the block list length", () => {
            const blockList = [
                { connections: [null, 0] } // a block that "connects to itself" so recursion never bottoms out
            ];
            const blocks = makeBlocks(blockList);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            expect(() => blocks.findDragGroup(0)).not.toThrow();
            expect(debugSpy).toHaveBeenCalledWith(
                expect.stringContaining("Maximum loop counter exceeded")
            );

            debugSpy.mockRestore();
        });

        it("moveBlockRelative logs instead of throwing when the block has no container yet", () => {
            const blockList = [{ name: "pending", container: null }];
            const blocks = makeBlocks(blockList);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            expect(() => blocks.moveBlockRelative(0, 5, 5)).not.toThrow();
            expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining("No container yet"));

            debugSpy.mockRestore();
        });

        it("blockMoved guards against a null thisBlock and a missing block entry", async () => {
            const blocks = makeBlocks([null]);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            await expect(blocks.blockMoved(null)).resolves.toBeUndefined();
            expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining("null block."));

            await expect(blocks.blockMoved(0)).resolves.toBeUndefined();
            expect(debugSpy).toHaveBeenCalledWith(
                expect.stringContaining("null block found in blockMoved")
            );

            debugSpy.mockRestore();
        });

        it("blockMoved guards against an out-of-range thisBlock index", async () => {
            // thisBlock past the end of blockList used to reach
            // myBlock.connections on undefined instead of being caught here.
            const blocks = makeBlocks([null]);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            await expect(blocks.blockMoved(99)).resolves.toBeUndefined();
            expect(debugSpy).toHaveBeenCalledWith(
                expect.stringContaining("null block found in blockMoved")
            );

            debugSpy.mockRestore();
        });

        it("marks a two-arg block's parent for layout re-checking when an arg block is dragged away from it", async () => {
            const twoArgParent = {
                name: "plus2",
                trash: false,
                container: { x: -500, y: -500 },
                docks: [
                    [0, 0, "in"],
                    [0, 10, "numberin"],
                    [0, 20, "numberin"]
                ],
                connections: [null, 1, null],
                isTwoArgBlock: () => true,
                isArgClamp: () => false,
                isInlineCollapsible: () => false
            };
            const moving = makeMovingArg({ value: "5" });
            moving.container = { x: 5000, y: 5000 }; // far from anything, so it ends up disconnected
            moving.connections = [0]; // currently plugged into twoArgParent's first arg slot

            const blocks = makeBlocks([twoArgParent, moving]);

            await blocks.blockMoved(1);

            expect(twoArgParent.connections[1]).toBeNull();
            expect(blocks._adjustExpandableTwoArgBlock).toHaveBeenCalledWith([0]);
        });

        it("overrides an existing arg-clamp slot occupant, cascading a new slot when none is free", async () => {
            const target = {
                name: "makeblock",
                trash: false,
                container: { x: 0, y: 0 },
                docks: [
                    [0, -20, "in"],
                    [0, 0, "numberin"]
                ],
                connections: [null, 1],
                argClampSlots: [1],
                isArgClamp: () => true,
                isArgumentLikeBlock: () => false,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                updateArgSlots: jest.fn(),
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            const occupant = makeMovingArg({ value: "old" });
            occupant.container = { x: 0, y: 0 };
            occupant.isNoHitBlock = () => false;
            const moving = makeMovingArg({ value: "new" });

            const blocks = makeBlocks([target, occupant, moving]);
            blocks._getBlockSize = jest.fn(() => 2);

            await blocks.blockMoved(2);

            expect(moving.connections[0]).toBe(0);
            // The occupant slot was full, so a new slot was pushed and the
            // moved block's size recorded for it.
            expect(target.argClampSlots).toEqual([1, 2]);
            expect(target.connections.length).toBe(3);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("preserves arguments when inserting into an occupied arg-clamp slot with a later empty slot", async () => {
            // makeblock (argument-like): [0: parentArg, 1: blockName, 2: arg0, 3: arg1, 4: null (empty)]
            const target = {
                name: "makeblock",
                trash: false,
                container: { x: 0, y: 0 },
                docks: [
                    [0, -40, "anyout"],
                    [0, 0, "textin"],
                    [0, 40, "numberin"],
                    [0, 80, "numberin"],
                    [0, 120, "numberin"]
                ],
                connections: [null, 1, 2, 3, null],
                argClampSlots: [1, 3, 1],
                isArgClamp: () => true,
                isArgumentLikeBlock: () => true,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                updateArgSlots: jest.fn(),
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };

            const blockName = makeMovingArg({ value: "myBlock" });
            blockName.connections = [0];
            blockName.container = { x: 900, y: 900 };

            const firstOccupant = makeMovingArg({ value: "first" });
            firstOccupant.connections = [0];
            firstOccupant.container = { x: 1000, y: 1000 };

            const secondOccupant = makeMovingArg({ value: "second" });
            secondOccupant.connections = [0];
            secondOccupant.container = { x: 2000, y: 2000 };

            const moving = makeMovingArg({ value: "new" });
            moving.container = { x: 0, y: 40 };

            const blocks = makeBlocks([target, blockName, firstOccupant, secondOccupant, moving]);
            blocks._getBlockSize = jest.fn(() => 2);

            await blocks.blockMoved(4);

            expect(target.connections).toEqual([null, 1, 2, 4, 3]);
            expect(blockName.connections[0]).toBe(0);
            expect(firstOccupant.connections[0]).toBe(0);
            expect(secondOccupant.connections[0]).toBe(0);
            expect(moving.connections[0]).toBe(0);

            expect(target.argClampSlots).toEqual([1, 2, 3]);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("shifts occupants into a later empty slot on doArg without disturbing trailing bottomFlow", async () => {
            // doArg: [0: topFlow, 1: actionName, 2: arg0, 3: arg1, 4: null, 5: bottomFlow]
            const target = {
                name: "doArg",
                trash: false,
                inCollapsed: false,
                collapsed: false,
                container: { x: 0, y: 0 },
                docks: [
                    [0, -40, "out"],
                    [0, 0, "textin"],
                    [0, 40, "numberin"],
                    [0, 80, "numberin"],
                    [0, 120, "numberin"],
                    [0, 160, "in"]
                ],
                connections: [null, 1, 2, 3, null, 4],
                argClampSlots: [1, 2, 1],
                isArgBlock: () => false,
                isArgumentLikeBlock: () => true,
                isArgClamp: () => true,
                isArgFlowClampBlock: () => true,
                isCollapsible: () => false,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                updateArgSlots: jest.fn(),
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            const actionName = makeMovingArg({
                value: "act",
                extra: { connections: [0], container: { x: 1000, y: 1000 } }
            });
            const arg0 = makeMovingArg({
                value: "a0",
                extra: { connections: [0], container: { x: 1100, y: 1100 } }
            });
            const arg1 = makeMovingArg({
                value: "a1",
                extra: { connections: [0], container: { x: 1200, y: 1200 } }
            });
            const bottomFlow = makeFlowBlock({
                x: 0,
                y: 160,
                docks: [[0, 0, "out"]],
                connections: [0]
            });
            const moving = makeMovingArg({
                value: "newArg",
                extra: { container: { x: 0, y: 40 } }
            });

            const blocks = makeBlocks([target, actionName, arg0, arg1, bottomFlow, moving]);
            blocks._newLocalArgBlock = jest.fn();
            blocks._getBlockSize = jest.fn(() => 4);

            await blocks.blockMoved(5);

            expect(target.connections).toEqual([null, 1, 2, 5, 3, 4]);
            expect(target.argClampSlots).toEqual([1, 4, 2]);
            expect(blocks._newLocalArgBlock).not.toHaveBeenCalled();
            expect(moving.connections[0]).toBe(0);
            expect(arg0.connections[0]).toBe(0);
            expect(arg1.connections[0]).toBe(0);
            expect(bottomFlow.connections[0]).toBe(0);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("preserves trailing bottomFlow when growing a full doArg on its last occupied argument slot", async () => {
            // doArg: [0: topFlow, 1: actionName, 2: arg0, 3: arg1, 4: bottomFlow]
            const target = {
                name: "doArg",
                trash: false,
                inCollapsed: false,
                collapsed: false,
                container: { x: 0, y: 0 },
                docks: [
                    [0, -40, "out"],
                    [0, 0, "textin"],
                    [0, 40, "numberin"],
                    [0, 80, "numberin"],
                    [0, 120, "in"]
                ],
                connections: [null, 1, 2, 3, 4],
                argClampSlots: [1, 2],
                isArgBlock: () => false,
                isArgumentLikeBlock: () => true,
                isArgClamp: () => true,
                isArgFlowClampBlock: () => true,
                isCollapsible: () => false,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                updateArgSlots: jest.fn(),
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            const actionName = makeMovingArg({
                value: "act",
                extra: { connections: [0], container: { x: 1000, y: 1000 } }
            });
            const arg0 = makeMovingArg({
                value: "a0",
                extra: { connections: [0], container: { x: 1100, y: 1100 } }
            });
            const arg1 = makeMovingArg({
                value: "a1",
                extra: { connections: [0], container: { x: 1200, y: 1200 } }
            });
            const bottomFlow = makeFlowBlock({
                x: 0,
                y: 120,
                docks: [[0, 0, "out"]],
                connections: [0]
            });
            const moving = makeMovingArg({
                value: "newArg",
                extra: { container: { x: 0, y: 80 } }
            });

            const blocks = makeBlocks([target, actionName, arg0, arg1, bottomFlow, moving]);
            blocks._newLocalArgBlock = jest.fn();
            blocks._getBlockSize = jest.fn(() => 3);

            await blocks.blockMoved(5);

            expect(target.connections).toEqual([null, 1, 2, 3, 5, 4]);
            expect(target.argClampSlots).toEqual([1, 2, 3]);
            expect(blocks._newLocalArgBlock).toHaveBeenCalledWith(3);
            expect(moving.connections[0]).toBe(0);
            expect(bottomFlow.connections[0]).toBe(0);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("does not mistake a null trailing bottomFlow on nameddoArg for an empty argument slot", async () => {
            // nameddoArg: [0: topFlow, 1: arg0, 2: arg1, 3: null (bottomFlow)]
            const target = {
                name: "nameddoArg",
                trash: false,
                inCollapsed: false,
                collapsed: false,
                container: { x: 0, y: 0 },
                docks: [
                    [0, -40, "out"],
                    [0, 40, "numberin"],
                    [0, 80, "numberin"],
                    [0, 120, "in"]
                ],
                connections: [null, 1, 2, null],
                argClampSlots: [1, 2],
                isArgBlock: () => false,
                isArgumentLikeBlock: () => false,
                isArgClamp: () => true,
                isArgFlowClampBlock: () => true,
                isCollapsible: () => false,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                updateArgSlots: jest.fn(),
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            const arg0 = makeMovingArg({
                value: "a0",
                extra: { connections: [0], container: { x: 1000, y: 1000 } }
            });
            const arg1 = makeMovingArg({
                value: "a1",
                extra: { connections: [0], container: { x: 1100, y: 1100 } }
            });
            const moving = makeMovingArg({
                value: "newArg",
                extra: { container: { x: 0, y: 40 } }
            });

            const blocks = makeBlocks([target, arg0, arg1, moving]);
            blocks._newLocalArgBlock = jest.fn();
            blocks._getBlockSize = jest.fn(() => 3);

            await blocks.blockMoved(3);

            expect(target.connections).toEqual([null, 1, 3, 2, null]);
            expect(target.argClampSlots).toEqual([1, 3, 2]);
            expect(blocks._newLocalArgBlock).toHaveBeenCalledWith(3);
            expect(moving.connections[0]).toBe(0);
            expect(arg0.connections[0]).toBe(0);
            expect(arg1.connections[0]).toBe(0);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("reorders an argument dragged from a later arg-clamp slot onto an earlier occupied slot", async () => {
            // makeblock (argument-like): [0: parentArg, 1: blockName, 2: arg0, 3: arg1, 4: arg2]
            const target = {
                name: "makeblock",
                trash: false,
                inCollapsed: false,
                collapsed: false,
                container: { x: 0, y: 0 },
                docks: [
                    [0, -40, "anyout"],
                    [0, 0, "textin"],
                    [0, 40, "numberin"],
                    [0, 80, "numberin"],
                    [0, 120, "numberin"]
                ],
                connections: [null, 1, 2, 3, 4],
                argClampSlots: [1, 2, 3],
                isArgBlock: () => false,
                isArgumentLikeBlock: () => true,
                isArgClamp: () => true,
                isArgFlowClampBlock: () => false,
                isCollapsible: () => false,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                updateArgSlots: jest.fn(),
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            const nameBlk = makeMovingArg({
                value: "myBlock",
                extra: { connections: [0], container: { x: 1000, y: 1000 } }
            });
            const arg0 = makeMovingArg({
                value: "a0",
                extra: { connections: [0], container: { x: 1100, y: 1100 } }
            });
            const arg1 = makeMovingArg({
                value: "a1",
                extra: { connections: [0], container: { x: 1200, y: 1200 } }
            });
            const arg2 = makeMovingArg({
                value: "a2",
                extra: {
                    connections: [0],
                    container: { x: 0, y: 40 },
                    isNoHitBlock: () => false
                }
            });

            const blocks = makeBlocks([target, nameBlk, arg0, arg1, arg2]);
            blocks._getBlockSize = jest.fn(() => 3);

            await blocks.blockMoved(4);

            expect(target.connections).toEqual([null, 1, 2, 4, 3]);
            expect(target.argClampSlots).toEqual([1, 3, 2]);
            expect(arg0.connections[0]).toBe(0);
            expect(arg1.connections[0]).toBe(0);
            expect(arg2.connections[0]).toBe(0);
            expect(target.updateArgSlots).toHaveBeenCalledWith(target.argClampSlots);
        });

        it("renames a freshly-attached action block whose value collides with an existing action stack", async () => {
            const otherActionName = {
                name: "namedbox",
                value: "dance",
                trash: false,
                inCollapsed: false,
                collapsed: false,
                container: { x: -999, y: -999 },
                docks: [[0, 0, "numberout"]],
                connections: [],
                isNoHitBlock: () => false,
                isInlineCollapsible: () => false
            };
            const otherAction = {
                name: "action",
                trash: false,
                container: { x: -999, y: -999 },
                docks: [
                    [0, 0, "in"],
                    [0, 20, "numberin"]
                ],
                connections: [null, 1],
                isArgClamp: () => false,
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false
            };
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "action"
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "flow2"
            });
            moving.value = "dance";
            moving.text = { text: "" };
            moving.container.updateCache = jest.fn();

            const blocks = makeBlocks([otherAction, otherActionName, target, moving]);
            blocks.findUniqueActionName = jest.fn(() => "dance2");

            await blocks.blockMoved(3);

            expect(moving.value).toBe("dance2");
            expect(blocks.newNameddoBlock).toHaveBeenCalledWith("dance2", false, false);
            expect(blocks.setActionProtoVisibility).toHaveBeenCalledWith(false);
        });

        it("stops running turtles and resets the stop button color after a successful connection", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([target, moving]);
            blocks.activity.turtles.running = jest.fn().mockReturnValue(true);
            const stopBtn = document.createElement("button");
            stopBtn.id = "stop";
            document.body.appendChild(stopBtn);

            try {
                await blocks.blockMoved(1);

                expect(blocks.activity.logo.doStopTurtles).toHaveBeenCalled();
                expect(stopBtn.style.color).toBe("white");
            } finally {
                stopBtn.remove();
            }
        });

        it("unhighlights the connected blocks after the highlight timeout elapses", async () => {
            jest.useFakeTimers();
            try {
                const target = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, null],
                    name: "target"
                });
                const moving = makeFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "in"]],
                    connections: [null],
                    name: "moving"
                });

                const blocks = makeBlocks([target, moving]);

                await blocks.blockMoved(1);

                expect(target.unhighlight).not.toHaveBeenCalled();
                jest.runAllTimers();

                expect(target.unhighlight).toHaveBeenCalled();
                expect(moving.unhighlight).toHaveBeenCalled();
            } finally {
                jest.useRealTimers();
            }
        });

        it("skips candidates that are collapsed, in the trash, or nested inside a collapsed block", async () => {
            const collapsedCandidate = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "repeat"
            });
            collapsedCandidate.isCollapsible = () => true;
            collapsedCandidate.collapsed = true;

            const trashedCandidate = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target2"
            });
            trashedCandidate.trash = true;

            const inCollapsedCandidate = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target3"
            });
            inCollapsedCandidate.inCollapsed = true;

            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeBlocks([
                collapsedCandidate,
                trashedCandidate,
                inCollapsedCandidate,
                moving
            ]);

            await blocks.blockMoved(3);

            expect(moving.connections[0]).toBeNull();
        });

        it("reinitializes an open widget window on a brand-new (not just override) connection", async () => {
            const wftTitle = document.createElement("div");
            wftTitle.className = "wftTitle";
            wftTitle.textContent = "tempo";
            document.body.appendChild(wftTitle);

            try {
                const target = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, null],
                    name: "target"
                });
                const moving = makeFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "in"]],
                    connections: [null],
                    name: "moving"
                });
                moving.protoblock = { staticLabels: ["tempo"] };

                const blocks = makeBlocks([target, moving]);

                await blocks.blockMoved(1);

                expect(moving.connections[0]).toBe(0);
                expect(blocks.reInitWidget).toHaveBeenCalledWith(1, 1500);
            } finally {
                wftTitle.remove();
            }
        });

        it.each(["LEGO Bricks", "arpeggio"])(
            "reinitializes an open %s widget on a brand-new connection",
            async title => {
                const wftTitle = document.createElement("div");
                wftTitle.className = "wftTitle";
                wftTitle.textContent = title;
                document.body.appendChild(wftTitle);

                try {
                    const target = makeFlowBlock({
                        x: 0,
                        y: 0,
                        docks: [
                            [0, 0, "in"],
                            [0, 20, "out"]
                        ],
                        connections: [null, null],
                        name: "target"
                    });
                    const moving = makeFlowBlock({
                        x: 0,
                        y: 15,
                        docks: [[0, 0, "in"]],
                        connections: [null],
                        name: "moving"
                    });
                    moving.protoblock = { staticLabels: [title] };

                    const blocks = makeBlocks([target, moving]);

                    await blocks.blockMoved(1);

                    expect(moving.connections[0]).toBe(0);
                    expect(blocks.reInitWidget).toHaveBeenCalledWith(1, 1500);
                } finally {
                    wftTitle.remove();
                }
            }
        );

        it("reinitializes an open widget on a brand-new connection when title element contains whitespace or formatting", async () => {
            const wftTitle = document.createElement("div");
            wftTitle.className = "wftTitle";
            wftTitle.textContent = "\n  tempo\t  ";
            document.body.appendChild(wftTitle);

            try {
                const target = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, null],
                    name: "target"
                });
                const moving = makeFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "in"]],
                    connections: [null],
                    name: "moving"
                });
                moving.protoblock = { staticLabels: ["tempo"] };

                const blocks = makeBlocks([target, moving]);

                await blocks.blockMoved(1);

                expect(moving.connections[0]).toBe(0);
                expect(blocks.reInitWidget).toHaveBeenCalledWith(1, 1500);
            } finally {
                wftTitle.remove();
            }
        });

        it("queues a parent's ARG/FLOW layout re-check based on getLayoutUpdateType after connecting an argument-like block", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, -20, "in"],
                    [0, 0, "numberin"]
                ],
                connections: [null, null],
                name: "target"
            });
            target.getLayoutUpdateType = jest.fn().mockReturnValue("ARG");

            const moving = makeMovingArg({ value: "1" });
            moving.isArgumentLikeBlock = () => true;

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBe(0);
            expect(target.getLayoutUpdateType).toHaveBeenCalledWith(1);
            expect(blocks._checkTwoArgBlocks).toContain(0);
        });

        it("queues a FLOW layout re-check (vspace add/remove) when getLayoutUpdateType returns FLOW", async () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, -20, "in"],
                    [0, 0, "numberin"]
                ],
                connections: [null, null],
                name: "target"
            });
            target.getLayoutUpdateType = jest.fn().mockReturnValue("FLOW");

            const moving = makeMovingArg({ value: "1" });
            moving.isArgumentLikeBlock = () => true;

            const blocks = makeBlocks([target, moving]);

            await blocks.blockMoved(1);

            expect(moving.connections[0]).toBe(0);
            expect(blocks._addRemoveVspaceBlock).toHaveBeenCalledWith(0);
        });

        it("deletes the trailing default/silence block when a block is inserted below it inside a note clamp", async () => {
            const occupant = makeFlowBlock({
                x: 0,
                y: 40,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "occupant"
            });
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, 1],
                name: "target"
            });
            const moving = makeFlowBlock({
                x: 0,
                y: 15,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "moving"
            });
            moving.protoblock = { style: "flow" };

            const blocks = makeBlocks([target, occupant, moving]);
            blocks._insideNoteBlock = jest.fn(() => 0);

            await blocks.blockMoved(2);

            expect(moving.connections[0]).toBe(0);
            expect(blocks.deleteNextDefault).toHaveBeenCalledWith(2);
        });
    });

    describe("cancelled drag / cleanup", () => {
        it("clearCachedDragGroup resets both the cache and active-group tracking", () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.cacheDragGroup(0);
            expect(blocks._cachedDragGroup).not.toBeNull();

            blocks.clearCachedDragGroup();

            expect(blocks._cachedDragGroup).toBeNull();
            expect(blocks._dragActiveGroup).toBeNull();
        });

        it("a drag cancelled before pressup (mouseout without blockMoved) leaves the block wherever it was moved, with no connection made", () => {
            const target = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "in"],
                    [0, 20, "out"]
                ],
                connections: [null, null],
                name: "target"
            });
            const moving = makeFlowBlock({
                x: 200,
                y: 200,
                docks: [[0, 0, "in"]],
                connections: [null],
                name: "moving"
            });
            const blocks = makeBlocks([target, moving]);

            // mousedown + pressmove, then the pointer leaves the canvas (mouseout)
            // before pressup — blockMoved is never invoked in that case.
            blocks.cacheDragGroup(1);
            blocks.moveBlockRelativeBatched(1, 10, 10);
            blocks.clearCachedDragGroup();

            expect(moving.container).toEqual({ x: 210, y: 210 });
            expect(moving.connections[0]).toBeNull();
            expect(target.connections[1]).toBeNull();
            expect(blocks._cachedDragGroup).toBeNull();
        });

        it("repeated cache/clear cycles do not leak state between drags", () => {
            const blockList = [
                makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] }),
                makeFlowBlock({ x: 100, y: 100, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);

            blocks.cacheDragGroup(0);
            blocks._dragActiveGroup = new Set(blocks._cachedDragGroup);
            blocks.clearCachedDragGroup();

            expect(blocks._cachedDragGroup).toBeNull();
            expect(blocks._dragActiveGroup).toBeNull();

            // Starting a fresh drag on a different block must not see any
            // trace of the previous one.
            blocks.cacheDragGroup(1);

            expect(blocks._cachedDragGroup).toEqual([1]);
        });
    });

    // ------------------------------------------------------------------
    // isBlockMoving lifecycle
    // ------------------------------------------------------------------

    describe("isBlockMoving lifecycle", () => {
        const oneBlock = () => [
            makeFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
        ];

        it("is raised by moveBlockRelativeBatched", () => {
            const blocks = makeBlocks(oneBlock());

            expect(blocks.isBlockMoving).toBe(false);
            blocks.moveBlockRelativeBatched(0, 5, 5);

            expect(blocks.isBlockMoving).toBe(true);
        });

        it("is raised by moveBlockRelative", () => {
            const blocks = makeBlocks(oneBlock());

            blocks.moveBlockRelative(0, 5, 5);

            expect(blocks.isBlockMoving).toBe(true);
        });

        it("is lowered by a completed blockMoved", async () => {
            const blocks = makeBlocks(oneBlock());
            blocks.moveBlockRelativeBatched(0, 5, 5);

            await blocks.blockMoved(0);

            expect(blocks.isBlockMoving).toBe(false);
        });

        // The drag teardown path. block.js calls clearCachedDragGroup() from
        // both the mouseout and pressup handlers once a drag is over, whether
        // or not blockMoved ran, so a drag that ended on the trashcan or that
        // never passed the 5px movement threshold is released here.
        it("is lowered by the drag teardown even when blockMoved never runs", () => {
            const blocks = makeBlocks(oneBlock());
            blocks.moveBlockRelativeBatched(0, 2, 1);
            expect(blocks.isBlockMoving).toBe(true);

            blocks.clearCachedDragGroup();

            expect(blocks.isBlockMoving).toBe(false);
        });

        it("is lowered when blockMoved bails out on a null block", async () => {
            const blocks = makeBlocks(oneBlock());
            blocks.moveBlockRelativeBatched(0, 5, 5);

            await blocks.blockMoved(null);

            expect(blocks.isBlockMoving).toBe(false);
        });

        it("is lowered when blockMoved bails out on a missing block", async () => {
            const blockList = oneBlock();
            const blocks = makeBlocks(blockList);
            blocks.moveBlockRelativeBatched(0, 5, 5);

            // An index that is not present in blockList reaches the second
            // guard, after the expandable scan has already run.
            await blocks.blockMoved(99);

            expect(blocks.isBlockMoving).toBe(false);
        });

        it("leaves the rest of the cached drag state cleared too", () => {
            const blocks = makeBlocks(oneBlock());
            blocks.moveBlockRelativeBatched(0, 5, 5);

            blocks.clearCachedDragGroup();

            expect(blocks._cachedDragGroup).toBeNull();
            expect(blocks._dragActiveGroup).toBeNull();
            expect(blocks.isBlockMoving).toBe(false);
        });
    });

    describe("undo/redo move tracking in blockMoved", () => {
        it("records position changes in actionHistory and clears redoActionHistory when position changed", async () => {
            const blockList = [
                makeFlowBlock({ x: 50, y: 60, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);
            blocks.dragStartX = 10;
            blocks.dragStartY = 20;
            blocks.actionHistory = [];
            blocks.redoActionHistory = [{ type: "move", blockId: 0 }];
            blocks.isUndoingOrRedoing = false;

            await blocks.blockMoved(0);

            expect(blocks.actionHistory).toEqual([
                {
                    type: "move",
                    blockId: 0,
                    oldX: 10,
                    oldY: 20,
                    newX: 50,
                    newY: 60,
                    from: { parent: null, slot: null },
                    bottom: null,
                    to: { parent: null, slot: null }
                }
            ]);
            expect(blocks.redoActionHistory).toEqual([]);
            expect(blocks.dragStartX).toBeUndefined();
            expect(blocks.dragStartY).toBeUndefined();
        });

        it("records the dock a flow block left, its own bottom block and the dock it joined", async () => {
            const flow = (x, y, connections) =>
                makeFlowBlock({
                    x,
                    y,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections
                });
            const blockList = [
                flow(0, 0, [null, 1]),
                flow(0, 40, [0, 2]),
                flow(0, 80, [1, null]),
                flow(300, 0, [null, null])
            ];
            const blocks = makeBlocks(blockList);
            blocks.findBottomBlock = jest.fn(() => 2);
            blocks.dragStartX = 0;
            blocks.dragStartY = 40;
            blocks.actionHistory = [];
            blocks.isUndoingOrRedoing = false;
            blockList[1].container = { x: 300, y: 40 };

            await blocks.blockMoved(1);

            expect(blocks.actionHistory).toEqual([
                expect.objectContaining({
                    blockId: 1,
                    from: { parent: 0, slot: 1 },
                    bottom: 2,
                    to: { parent: 3, slot: 1 }
                })
            ]);
        });

        it("keeps a replaced argument in the same undo step as the drop", async () => {
            const occupant = makeMovingArg({ value: "5" });
            occupant.name = "number";
            occupant.container = { x: 0, y: 0 };
            const target = makeArgHost({ occupantIdx: 1 });
            const moving = makeMovingArg({ value: "10" });

            const blocks = makeBlocks([target, occupant, moving]);
            blocks.dragStartX = 200;
            blocks.dragStartY = 200;
            blocks.actionHistory = [];
            blocks.isUndoingOrRedoing = false;

            await blocks.blockMoved(2);

            expect(blocks.sendStackToTrash).toHaveBeenCalledWith(occupant, false, {
                parent: 0,
                slot: 1
            });
            expect(blocks.actionHistory).toEqual([
                expect.objectContaining({
                    blockId: 2,
                    from: { parent: null, slot: null },
                    bottom: null,
                    displaced: 1,
                    to: { parent: 0, slot: 1 }
                })
            ]);
        });

        it("records a drop only once it has finished connecting", async () => {
            const occupant = makeMovingArg({ value: "verse" });
            occupant.container = { x: 0, y: 0 };
            const target = makeArgHost({ occupantIdx: 1 });
            target.name = "action";
            const moving = makeMovingArg({ value: "chorus" });
            moving.container = { x: 0, y: 15, updateCache: jest.fn() };

            const blocks = makeBlocks([target, occupant, moving]);
            blocks.dragStartX = 200;
            blocks.dragStartY = 200;
            blocks.actionHistory = [];
            blocks.isUndoingOrRedoing = false;
            let open;
            const gate = new Promise(resolve => (open = resolve));
            global.delayExecution.mockImplementation(() => gate);

            try {
                const drop = blocks.blockMoved(2);
                await Promise.resolve();
                expect(blocks.actionHistory).toEqual([]);

                open();
                await drop;
                expect(target.connections[1]).toBe(2);
                expect(blocks.actionHistory).toEqual([
                    expect.objectContaining({ blockId: 2, to: { parent: 0, slot: 1 } })
                ]);
            } finally {
                global.delayExecution.mockResolvedValue(null);
            }
        });

        it("preserves redoActionHistory when isUndoingOrRedoing is true", async () => {
            const blockList = [
                makeFlowBlock({ x: 50, y: 60, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);
            blocks.dragStartX = 10;
            blocks.dragStartY = 20;
            blocks.actionHistory = [];
            blocks.redoActionHistory = [{ type: "move", blockId: 0 }];
            blocks.isUndoingOrRedoing = true;

            await blocks.blockMoved(0);

            expect(blocks.actionHistory).toEqual([]);
            expect(blocks.redoActionHistory).toEqual([{ type: "move", blockId: 0 }]);
        });

        it("does not push to actionHistory if coordinates are identical", async () => {
            const blockList = [
                makeFlowBlock({ x: 10, y: 20, docks: [[0, 0, "in"]], connections: [null] })
            ];
            const blocks = makeBlocks(blockList);
            blocks.dragStartX = 10;
            blocks.dragStartY = 20;
            blocks.actionHistory = [];
            blocks.redoActionHistory = [{ type: "move", blockId: 0 }];

            await blocks.blockMoved(0);

            expect(blocks.actionHistory.length).toBe(0);
            expect(blocks.redoActionHistory.length).toBe(1);
            expect(blocks.dragStartX).toBeUndefined();
            expect(blocks.dragStartY).toBeUndefined();
        });
    });

    describe("keyboard pick-up and drop (findKeyboardDropTargets & dropBlockAtTarget)", () => {
        function makeKeyboardBlocks(blockList) {
            const blocks = makeBlocks(blockList);
            blocks.findTopBlock = blk => {
                if (blk === null || blk === undefined || !blockList[blk]) return blk;
                let curr = blk;
                const seen = new Set();
                while (
                    blockList[curr] &&
                    blockList[curr].connections &&
                    blockList[curr].connections[0] !== null &&
                    blockList[curr].connections[0] !== undefined &&
                    !seen.has(curr)
                ) {
                    seen.add(curr);
                    curr = blockList[curr].connections[0];
                }
                return curr;
            };
            return blocks;
        }

        function makeClampBlock({ x, y, docks, connections, name = "repeat" }) {
            return makeFlowBlock({ x, y, docks, connections, name });
        }

        it("returns flow docks (after and inside clamp body) for a flow block, excluding argument docks", () => {
            const repeat = makeClampBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [40, 10, "numberin"],
                    [20, 30, "in"],
                    [0, 80, "in"]
                ],
                connections: [null, null, null, null]
            });
            const step = makeFlowBlock({
                x: 300,
                y: 300,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "forward"
            });
            const moving = makeFlowBlock({
                x: 800,
                y: 800,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "right"
            });

            const blocks = makeKeyboardBlocks([repeat, step, moving]);
            const targets = blocks.findKeyboardDropTargets(2);

            expect(targets).toEqual([
                { stay: true },
                { targetBlock: 0, connectionIndex: 2, dockX: 120, dockY: 130 },
                { targetBlock: 0, connectionIndex: 3, dockX: 100, dockY: 180 },
                { targetBlock: 1, connectionIndex: 1, dockX: 300, dockY: 340 }
            ]);
        });

        it("returns only compatible argument docks for an argument block", () => {
            const repeat = makeClampBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [40, 10, "numberin"],
                    [20, 30, "in"],
                    [0, 80, "in"]
                ],
                connections: [null, null, null, null]
            });
            const forward = makeFlowBlock({
                x: 100,
                y: 200,
                docks: [
                    [0, 0, "out"],
                    [40, 210, "numberin"],
                    [0, 240, "in"]
                ],
                connections: [null, null, null],
                name: "forward"
            });
            const num = makeMovingArg({ value: 42 });
            num.container = { x: 900, y: 900 };

            const blocks = makeKeyboardBlocks([repeat, forward, num]);
            const targets = blocks.findKeyboardDropTargets(2);

            expect(targets).toEqual([
                { stay: true },
                { targetBlock: 0, connectionIndex: 1, dockX: 140, dockY: 110 },
                { targetBlock: 1, connectionIndex: 1, dockX: 140, dockY: 410 }
            ]);
        });

        it("excludes own drag group, trashed blocks, inCollapsed blocks, collapsed non-inline blocks, and noHit docks", () => {
            // Moving stack: block 0 -> child block 1
            const movingTop = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, 1]
            });
            const movingChild = makeFlowBlock({
                x: 0,
                y: 40,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [0, null]
            });
            const trashed = makeFlowBlock({
                x: 200,
                y: 0,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null]
            });
            trashed.trash = true;

            const inCollapsed = makeFlowBlock({
                x: 200,
                y: 50,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null]
            });
            inCollapsed.inCollapsed = true;

            const collapsedClamp = makeFlowBlock({
                x: 200,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [20, 30, "in"],
                    [0, 80, "in"]
                ],
                connections: [null, null, null]
            });
            collapsedClamp.isCollapsible = () => true;
            collapsedClamp.isInlineCollapsible = () => false;
            collapsedClamp.collapsed = true;

            const hostWithNoHit = makeFlowBlock({
                x: 200,
                y: 200,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, 6]
            });
            const noHit = makeFlowBlock({
                x: 200,
                y: 240,
                docks: [[0, 0, "out"]],
                connections: [5]
            });
            noHit.isNoHitBlock = () => true;

            const inlineCollapsed = makeFlowBlock({
                x: 200,
                y: 300,
                docks: [
                    [0, 0, "out"],
                    [20, 30, "in"],
                    [0, 80, "in"]
                ],
                connections: [null, null, null]
            });
            inlineCollapsed.isInlineCollapsible = () => true;
            inlineCollapsed.collapsed = true;

            const blocks = makeKeyboardBlocks([
                movingTop,
                movingChild,
                trashed,
                inCollapsed,
                collapsedClamp,
                hostWithNoHit,
                noHit,
                inlineCollapsed
            ]);

            const targets = blocks.findKeyboardDropTargets(0);
            expect(targets).toEqual([
                { stay: true },
                { targetBlock: 7, connectionIndex: 2, dockX: 200, dockY: 380 }
            ]);
        });

        it("orders stacks by top block position then reading order, puts current position first, and ends with ownStack", () => {
            // Stack A (top at x: 200, y: 100): parent 0 -> moving block 1
            const stackATop = makeClampBlock({
                x: 200,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [20, 30, "in"],
                    [0, 80, "in"]
                ],
                connections: [null, 1, null]
            });
            const moving = makeFlowBlock({
                x: 220,
                y: 130,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [0, null]
            });
            // Stack B (top at x: 50, y: 20): higher up than Stack A
            const stackBTop = makeFlowBlock({
                x: 50,
                y: 20,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, 3]
            });
            const stackBChild = makeFlowBlock({
                x: 50,
                y: 60,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [2, null]
            });
            // Stack C (top at x: 300, y: 20): same y as B, larger x -> after B, before A
            const stackCTop = makeFlowBlock({
                x: 300,
                y: 20,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null]
            });

            const blocks = makeKeyboardBlocks([
                stackATop,
                moving,
                stackBTop,
                stackBChild,
                stackCTop
            ]);
            const findTopSpy = jest.spyOn(blocks, "findTopBlock");
            const targets = blocks.findKeyboardDropTargets(1);

            // Resolved once per unique targetBlock before sorting (never inside sort comparator)
            expect(findTopSpy).toHaveBeenCalledTimes(4);

            expect(targets).toEqual([
                // Current position (block 0 slot 1) first
                { targetBlock: 0, connectionIndex: 1, dockX: 220, dockY: 130 },
                // Stack B (y: 20, x: 50) in reading order
                { targetBlock: 2, connectionIndex: 1, dockX: 50, dockY: 60 },
                { targetBlock: 3, connectionIndex: 1, dockX: 50, dockY: 100 },
                // Stack C (y: 20, x: 300)
                { targetBlock: 4, connectionIndex: 1, dockX: 300, dockY: 60 },
                // Remaining dock on Stack A (y: 100, x: 200)
                { targetBlock: 0, connectionIndex: 2, dockX: 200, dockY: 180 },
                // Own stack at the end because block 1 is connected
                { ownStack: true }
            ]);
        });

        it("dropBlockAtTarget moves the drag group onto the target dock, records undo, calls blockMoved and adjustDocks", async () => {
            const host = makeFlowBlock({
                x: 300,
                y: 400,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "host"
            });
            const moving = makeFlowBlock({
                x: 10,
                y: 20,
                docks: [
                    [5, 10, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, 2],
                name: "moving"
            });
            const child = makeFlowBlock({
                x: 10,
                y: 60,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [1, null],
                name: "child"
            });

            const blocks = makeKeyboardBlocks([host, moving, child]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;

            const targets = blocks.findKeyboardDropTargets(1);
            const hostTarget = targets.find(t => t.targetBlock === 0);
            expect(hostTarget).toBeDefined();

            await blocks.dropBlockAtTarget(1, hostTarget);

            // Top dock of block 1 lands exactly on hostTarget (300, 440)
            expect(moving.container.x + moving.docks[0][0]).toBe(hostTarget.dockX);
            expect(moving.container.y + moving.docks[0][1]).toBe(hostTarget.dockY);
            // Child moved with the drag group by the exact same delta (285, 410)
            expect(child.container.x).toBe(295);
            expect(child.container.y).toBe(470);
            // Connected and undo recorded from starting coordinates (10, 20)
            expect(moving.connections[0]).toBe(0);
            expect(host.connections[1]).toBe(1);
            expect(blocks.actionHistory).toEqual([
                expect.objectContaining({
                    type: "move",
                    blockId: 1,
                    oldX: 10,
                    oldY: 20,
                    newX: 295,
                    newY: 430
                })
            ]);
            expect(blocks.adjustDocks).toHaveBeenCalledWith(0, true);
            expect(blocks.hideSnapIndicator).toHaveBeenCalled();
        });

        it("dropBlockAtTarget with ownStack disconnects the block where no dock is in range", async () => {
            const host = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, 1],
                name: "host"
            });
            host.width = 120;
            host.height = 40;
            const moving = makeFlowBlock({
                x: 100,
                y: 140,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [0, null],
                name: "moving"
            });
            moving.width = 120;
            moving.height = 40;

            const blocks = makeKeyboardBlocks([host, moving]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;

            await blocks.dropBlockAtTarget(1, { ownStack: true });

            expect(moving.connections[0]).toBeNull();
            expect(host.connections[1]).toBeNull();
            expect(blocks.findDockCandidate(1)).toBeNull();
            expect(moving.container.x).toBeGreaterThan(220);
            expect(blocks.actionHistory).toHaveLength(1);
            expect(blocks.adjustDocks).toHaveBeenCalledWith(1, true);
            expect(blocks.hideSnapIndicator).toHaveBeenCalled();
        });

        it("dropBlockAtTarget with ownStack lands in free space beside the block, not past every other stack", async () => {
            const make = (x, y, name, connections) => {
                const block = makeFlowBlock({
                    x,
                    y,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections,
                    name
                });
                block.width = 120;
                block.height = 40;
                return block;
            };
            const host = make(100, 100, "host", [null, 1]);
            const moving = make(100, 140, "moving", [0, null]);
            // Another stack far to the right, and one that sits right where the block would go.
            const far = make(3000, 100, "far", [null, null]);
            const blocker = make(300, 140, "blocker", [null, null]);

            const blocks = makeKeyboardBlocks([host, moving, far, blocker]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;

            await blocks.dropBlockAtTarget(1, { ownStack: true });

            expect(moving.container.x).toBeLessThan(1000);
            const overlapsBlocker =
                moving.container.x < blocker.container.x + 120 &&
                moving.container.x + 120 > blocker.container.x &&
                moving.container.y < blocker.container.y + 40 &&
                moving.container.y + 40 > blocker.container.y;
            expect(overlapsBlocker).toBe(false);
        });

        it("dropBlockAtTarget with ownStack keeps the block inside the visible workspace", async () => {
            const make = (x, y, name, connections) => {
                const block = makeFlowBlock({
                    x,
                    y,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections,
                    name
                });
                block.width = 120;
                block.height = 40;
                return block;
            };
            const host = make(100, 100, "host", [null, 1]);
            const moving = make(100, 140, "moving", [0, null]);
            const blocks = makeKeyboardBlocks([host, moving]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;
            // A narrow view that ends just past the stack: the right-hand side is off screen.
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 260, bottom: 600 });

            await blocks.dropBlockAtTarget(1, { ownStack: true });

            expect(moving.container.x + 120).toBeLessThanOrEqual(260);
            expect(moving.container.x).toBeGreaterThanOrEqual(0);
        });

        it("dropBlockAtTarget awaits blockMoved before calling adjustDocks and hideSnapIndicator", async () => {
            const host = makeFlowBlock({
                x: 0,
                y: 0,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "host"
            });
            const moving = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [[0, 0, "out"]],
                connections: [null],
                name: "moving"
            });

            const blocks = makeKeyboardBlocks([host, moving]);
            let resolveMove;
            blocks.blockMoved = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolveMove = resolve;
                    })
            );
            blocks.findTopBlock = jest.fn().mockReturnValue(0);

            const dropPromise = blocks.dropBlockAtTarget(1, {
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 0,
                dockY: 40
            });
            await Promise.resolve();

            expect(blocks.blockMoved).toHaveBeenCalledWith(1, true, {
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 0,
                dockY: 40
            });
            expect(blocks.adjustDocks).not.toHaveBeenCalled();
            expect(blocks.hideSnapIndicator).not.toHaveBeenCalled();

            resolveMove();
            await dropPromise;

            expect(blocks.adjustDocks).toHaveBeenCalledWith(0, true);
            expect(blocks.hideSnapIndicator).toHaveBeenCalledTimes(1);
        });

        it("offers no place for a detached block with nowhere to dock", () => {
            const moving = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "moving"
            });
            const blocks = makeKeyboardBlocks([moving]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;

            expect(blocks.findKeyboardDropTargets(0)).toEqual([]);
        });

        it("offers no place for a hat block such as Start", () => {
            const start = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "unavailable"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "start"
            });
            const other = makeFlowBlock({
                x: 400,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "other"
            });
            const blocks = makeKeyboardBlocks([start, other]);

            expect(blocks.findKeyboardDropTargets(0)).toEqual([]);
        });

        it("starts a top-level block at where it is now, and dropping there changes nothing", async () => {
            const host = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "host"
            });
            const loose = makeFlowBlock({
                x: 500,
                y: 300,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "loose"
            });
            const blocks = makeKeyboardBlocks([host, loose]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;

            const targets = blocks.findKeyboardDropTargets(1);
            expect(targets[0]).toEqual({ stay: true });
            expect(targets.some(t => t.ownStack)).toBe(false);

            await expect(blocks.dropBlockAtTarget(1, targets[0])).resolves.toBe(true);
            expect(loose.container.x).toBe(500);
            expect(loose.container.y).toBe(300);
            expect(loose.connections[0]).toBeNull();
            expect(host.connections[1]).toBeNull();
            expect(blocks.actionHistory).toHaveLength(0);
        });

        describe("Silence block restrictions", () => {
            function makeNote() {
                // 0: host to dock into; 1: the note, whose body (connection 2) holds
                // 4: a pitch -> 3: a vspace -> 2: the Silence block
                const host = makeFlowBlock({
                    x: 400,
                    y: 400,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null],
                    name: "host"
                });
                const note = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "out"],
                        [40, 10, "numberin"],
                        [20, 30, "in"],
                        [0, 80, "in"]
                    ],
                    connections: [null, null, 4, null],
                    name: "newnote"
                });
                const flow = (y, connections, name) =>
                    makeFlowBlock({
                        x: 20,
                        y,
                        docks: [
                            [0, 0, "out"],
                            [0, 40, "in"]
                        ],
                        connections,
                        name
                    });
                const silence = flow(120, [3, null], "rest2");
                const vspace = flow(80, [4, 2], "vspace");
                const pitch = flow(40, [1, 3], "pitch");
                return makeKeyboardBlocks([host, note, silence, vspace, pitch]);
            }

            it.each([
                ["a Silence block", 2],
                ["the vspace attached to a Silence block", 3],
                ["a block above a Silence block", 4]
            ])("does not offer or perform a move for %s", async (_label, idx) => {
                const blocks = makeNote();
                expect(blocks.findKeyboardDropTargets(idx)).toEqual([]);
                const before = blocks.blockList[idx].connections[0];

                const dropped = await blocks.dropBlockAtTarget(idx, {
                    targetBlock: 0,
                    connectionIndex: 1
                });
                expect(dropped).toBe(false);
                expect(blocks.blockList[idx].connections[0]).toBe(before);
            });

            it("protects a pitch-shaped block whose flow successor is its last connection", async () => {
                // A pitch keeps its arguments in connections 1-2 and its successor in 3.
                const host = makeFlowBlock({
                    x: 400,
                    y: 400,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null],
                    name: "host"
                });
                const pitch = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "out"],
                        [40, 10, "anyin"],
                        [40, 20, "anyin"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null, null, 2],
                    name: "pitch"
                });
                const silence = makeFlowBlock({
                    x: 0,
                    y: 40,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [1, null],
                    name: "rest2"
                });
                const blocks = makeKeyboardBlocks([host, pitch, silence]);

                expect(blocks.isSilenceProtected(1)).toBe(true);
                expect(blocks.findKeyboardDropTargets(1)).toEqual([]);
                await expect(
                    blocks.dropBlockAtTarget(1, { targetBlock: 0, connectionIndex: 1 })
                ).resolves.toBe(false);
            });

            it("does not protect a literal argument of a pitch that sits above a Silence block", () => {
                const pitch = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "out"],
                        [40, 10, "anyin"],
                        [40, 20, "anyin"],
                        [0, 40, "in"]
                    ],
                    connections: [null, 1, null, 2],
                    name: "pitch"
                });
                const literal = makeFlowBlock({
                    x: 40,
                    y: 10,
                    docks: [[0, 0, "numberout"]],
                    connections: [0],
                    name: "number"
                });
                const silence = makeFlowBlock({
                    x: 0,
                    y: 40,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [0, null],
                    name: "rest2"
                });
                const blocks = makeKeyboardBlocks([pitch, literal, silence]);

                expect(blocks.isSilenceProtected(0)).toBe(true);
                expect(blocks.isSilenceProtected(1)).toBe(false);
                expect(blocks.findKeyboardDropTargets(1)).not.toEqual([]);
            });

            it("follows a real vspace, which uses vspaceout and vspacein docks", async () => {
                // newnote body: pitch -> vspace -> Silence, with the vspace's own dock types
                const host = makeFlowBlock({
                    x: 400,
                    y: 400,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null],
                    name: "host"
                });
                const pitch = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "out"],
                        [40, 10, "anyin"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null, 2],
                    name: "pitch"
                });
                const vspace = makeFlowBlock({
                    x: 0,
                    y: 40,
                    docks: [
                        [0, 0, "vspaceout"],
                        [0, 40, "vspacein"]
                    ],
                    connections: [1, 3],
                    name: "vspace"
                });
                const silence = makeFlowBlock({
                    x: 0,
                    y: 80,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [2, null],
                    name: "rest2"
                });
                const blocks = makeKeyboardBlocks([host, pitch, vspace, silence]);

                expect(blocks.isSilenceProtected(2)).toBe(true);
                expect(blocks.isSilenceProtected(1)).toBe(true);
                expect(blocks.findKeyboardDropTargets(2)).toEqual([]);
                await expect(
                    blocks.dropBlockAtTarget(2, { targetBlock: 0, connectionIndex: 1 })
                ).resolves.toBe(false);
            });

            it("still lets the note that contains the Silence block move", () => {
                const blocks = makeNote();
                expect(blocks.findKeyboardDropTargets(1).length).toBeGreaterThan(0);
            });
        });

        describe("undo of a drop that does not change coordinates", () => {
            function makeLooseOnDock() {
                const host = makeFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null],
                    name: "host"
                });
                // Its top dock sits exactly on the host's connection point.
                const moving = makeFlowBlock({
                    x: 0,
                    y: 40,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null],
                    name: "moving"
                });
                const blocks = makeKeyboardBlocks([host, moving]);
                blocks.actionHistory = [];
                blocks.redoActionHistory = [];
                blocks.isUndoingOrRedoing = false;
                return { blocks, host, moving };
            }

            it("records the new connection even though the block did not move", async () => {
                const { blocks, host, moving } = makeLooseOnDock();
                const target = blocks
                    .findKeyboardDropTargets(1)
                    .find(t => t.targetBlock === 0 && t.connectionIndex === 1);

                await blocks.dropBlockAtTarget(1, target);

                expect(moving.container.x).toBe(0);
                expect(moving.container.y).toBe(40);
                expect(host.connections[1]).toBe(1);
                expect(blocks.actionHistory).toEqual([
                    expect.objectContaining({
                        type: "move",
                        blockId: 1,
                        from: { parent: null, slot: null },
                        to: { parent: 0, slot: 1 }
                    })
                ]);
            });

            it("records nothing when the block is dropped back where it already is", async () => {
                const { blocks } = makeLooseOnDock();
                const target = blocks
                    .findKeyboardDropTargets(1)
                    .find(t => t.targetBlock === 0 && t.connectionIndex === 1);
                await blocks.dropBlockAtTarget(1, target);
                blocks.actionHistory = [];

                await blocks.dropBlockAtTarget(1, target);

                expect(blocks.actionHistory).toEqual([]);
            });
        });

        it("connects to the chosen dock when another compatible dock sits at the same spot", async () => {
            const makeHost = name =>
                makeFlowBlock({
                    x: 100,
                    y: 100,
                    docks: [
                        [0, 0, "out"],
                        [0, 40, "in"]
                    ],
                    connections: [null, null],
                    name
                });
            const first = makeHost("first");
            const second = makeHost("second");
            const moving = makeFlowBlock({
                x: 500,
                y: 500,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "moving"
            });
            const blocks = makeKeyboardBlocks([first, second, moving]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;

            const targets = blocks.findKeyboardDropTargets(2);
            const chosen = targets.find(t => t.targetBlock === 1);
            expect(chosen).toBeDefined();

            await blocks.dropBlockAtTarget(2, chosen);

            expect(moving.connections[0]).toBe(1);
            expect(second.connections[1]).toBe(2);
            expect(first.connections[1]).toBeNull();
        });

        it("dropBlockAtTarget recomputes live dock coordinates when the target moved after pick-up", async () => {
            const host = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "host"
            });
            const moving = makeFlowBlock({
                x: 10,
                y: 20,
                docks: [
                    [5, 10, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "moving"
            });

            const blocks = makeKeyboardBlocks([host, moving]);
            blocks.actionHistory = [];
            blocks.redoActionHistory = [];
            blocks.isUndoingOrRedoing = false;
            const targets = blocks.findKeyboardDropTargets(1);
            expect(targets[0]).toEqual({ stay: true });
            expect(targets[1]).toMatchObject({ targetBlock: 0, dockX: 100, dockY: 140 });

            // Move the target block after pick-up before Enter
            host.container.x = 250;
            host.container.y = 320;

            const dropped = await blocks.dropBlockAtTarget(1, targets[1]);

            expect(dropped).toBe(true);
            expect(moving.container.x + moving.docks[0][0]).toBe(250);
            expect(moving.container.y + moving.docks[0][1]).toBe(360);
            expect(moving.connections[0]).toBe(0);
            expect(host.connections[1]).toBe(1);
        });

        it("dropBlockAtTarget returns false without moving when the target block was trashed after pick-up", async () => {
            const host = makeFlowBlock({
                x: 100,
                y: 100,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "host"
            });
            const moving = makeFlowBlock({
                x: 10,
                y: 20,
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections: [null, null],
                name: "moving"
            });

            const blocks = makeKeyboardBlocks([host, moving]);
            const blockMovedSpy = jest.spyOn(blocks, "blockMoved");
            const targets = blocks.findKeyboardDropTargets(1);

            host.trash = true;

            const dropped = await blocks.dropBlockAtTarget(1, targets[1]);

            expect(dropped).toBe(false);
            expect(moving.container.x).toBe(10);
            expect(moving.container.y).toBe(20);
            expect(moving.connections[0]).toBeNull();
            expect(blockMovedSpy).not.toHaveBeenCalled();
            expect(blocks.adjustDocks).not.toHaveBeenCalled();
            expect(blocks.hideSnapIndicator).toHaveBeenCalled();
        });
    });
});
