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

global.hideDOMLabel = jest.fn();
global.changeImage = jest.fn();
global.GOHOMEBUTTON = "<svg/>";
global.GOHOMEFADEDBUTTON = "<svg/>";
global.STANDARDBLOCKHEIGHT = 42;
global.RESPONSIVE_BREAKPOINT_TABLET = 768;
global.RESPONSIVE_BREAKPOINT_MOBILE = 600;

const { WorkspaceLayoutController } = require("../activity/workspace-layout-controller");

const createMockActivity = (blockList, width = 1536) => {
    const blocks = {
        visible: true,
        activeBlock: null,
        blockList,
        dragGroup: [],
        showBlocks: jest.fn(),
        _beginDeferCheckBounds: jest.fn(),
        _endDeferCheckBounds: jest.fn(),
        _updateSpatialGrid: jest.fn(),
        _updateViewportCulling: jest.fn(),
        findDragGroup: jest.fn(blkId => {
            const visited = [];
            const walk = id => {
                const blk = blockList[id];
                if (!blk || visited.includes(id)) return;
                visited.push(id);
                for (let i = 1; i < blk.connections.length; i++) {
                    if (blk.connections[i] !== null && blk.connections[i] !== undefined) {
                        walk(blk.connections[i]);
                    }
                }
            };
            walk(Number(blkId));
            blocks.dragGroup = visited;
        }),
        moveBlockRelative: jest.fn((blkId, dx, dy) => {
            const blk = blockList[blkId];
            if (blk && blk.container) {
                blk.container.x += dx;
                blk.container.y += dy;
            }
        })
    };

    return {
        canvas: { width, height: 900 },
        auxToolbar: { style: { display: "none" } },
        toolbarHeight: 0,
        turtleBlocksScale: 1,
        blocksContainer: { x: 0, y: 0 },
        palettes: { updatePalettes: jest.fn() },
        boundary: { hide: jest.fn() },
        turtles: {
            getTurtleCount: jest.fn(() => 0),
            getTurtle: jest.fn()
        },
        blocks,
        closeHelpfulWheel: jest.fn(() => false),
        refreshCanvas: jest.fn(),
        __tick: jest.fn(),
        _changeBlockVisibility: jest.fn()
    };
};

describe("WorkspaceLayoutController._findBlocks", () => {
    const originalInnerWidth = window.innerWidth;

    const makeBlock = (name, x, y, width, height, connections = [null]) => ({
        name,
        trash: false,
        connections,
        container: { x, y },
        width,
        height
    });

    const setWindowWidth = width => {
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: width
        });
    };

    afterEach(() => {
        setWindowWidth(originalInnerWidth);
        jest.clearAllMocks();
    });

    it("completes without moving anything on an empty workspace", () => {
        setWindowWidth(1536);
        const activity = createMockActivity([], 1536);
        activity.blocksContainer = { x: 120, y: -80 };
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();
        expect(activity.blocks.moveBlockRelative).not.toHaveBeenCalled();
        expect(activity.blocksContainer).toEqual({ x: 0, y: 0 });
        expect(activity.boundary.hide).toHaveBeenCalledTimes(1);
        expect(controller._isFirstHomeClick).toBe(false);

        controller.findBlocks();
        expect(activity.blocks.moveBlockRelative).not.toHaveBeenCalled();
        expect(controller._isFirstHomeClick).toBe(true);
    });

    it("advances row layout by group width plus gap and wraps before overflowing right edge", () => {
        setWindowWidth(1440);

        // 1440px -> rowStartX = 360, rightLimit = 1430, groupGap = 20.
        const blockList = [
            makeBlock("start", 10, 10, 220, 200),
            makeBlock("divide", 200, 10, 140, 84, [null, 2, 3]),
            makeBlock("number", 160, 10, 80, 42, [1]),
            makeBlock("number", 340, 10, 100, 42, [1]),
            makeBlock("number", 20, 10, 300, 42),
            makeBlock("divide", 70, 10, 120, 84, [null, 6]),
            makeBlock("number", 190, 10, 120, 42, [5])
        ];

        const activity = createMockActivity(blockList, 1440);
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();

        // Start spans [360, 580]; next group (leftOffset=40, rightExtent=240) starts at 580 + 20 = 600
        expect(blockList[1].container.x).toBe(640);
        expect(blockList[2].container.x).toBe(600);
        expect(blockList[3].container.x + blockList[3].width).toBe(880);

        // Next block starts after 880 + 20 = 900 -> spans [900, 1200]
        expect(blockList[4].container.x).toBe(900);

        // Final 240px divide stack (1200 + 20 + 240 = 1460 > 1430) wraps below the 200px start block
        expect(blockList[5].container.x).toBe(402);
        expect(blockList[5].container.y).toBe(290);
        expect(blockList[6].container.x + blockList[6].width).toBe(642);
        expect(blockList[6].container.x + blockList[6].width).toBeLessThanOrEqual(1430);
    });

    it("keeps all columns inside the visible viewport on second Home click", () => {
        setWindowWidth(1536);

        const blockList = [
            makeBlock("start", 0, 0, 160, 120),
            makeBlock("number", 0, 0, 100, 42),
            makeBlock("number", 0, 0, 100, 42),
            makeBlock("divide", 0, 0, 200, 84, [null, 4]),
            makeBlock("number", 200, 0, 220, 42, [3])
        ];

        const activity = createMockActivity(blockList, 1536);
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();
        controller.findBlocks();

        blockList.forEach(block => {
            expect(block.container.x).toBeGreaterThanOrEqual(100);
            expect(block.container.x + block.width).toBeLessThanOrEqual(1526);
        });

        // Wide 420px stack (3 + 4) in column 1 fits cleanly before column 2 without colliding
        expect(blockList[4].container.x + blockList[4].width + 20).toBeLessThanOrEqual(
            blockList[2].container.x
        );
    });

    it.each([320, 321])(
        "arranges single-column groups within viewport bounds at %ipx width",
        width => {
            setWindowWidth(width);
            const expectedMinLeft = Math.floor(width / 4);
            const expectedRightLimit = width - 10;

            const blockList = [
                makeBlock("divide", 500, 200, 100, 60, [null, 1]),
                makeBlock("number", 580, 220, 80, 42, [0]),
                makeBlock("number", 600, 400, 90, 42)
            ];

            const activity = createMockActivity(blockList, width);
            const controller = new WorkspaceLayoutController(activity);

            controller.findBlocks();
            controller.findBlocks();

            // Group 1 (0 + 1) bounds and relative member offsets (dx=+80, dy=+20)
            const groupLeft = Math.min(blockList[0].container.x, blockList[1].container.x);
            const groupRight = Math.max(
                blockList[0].container.x + blockList[0].width,
                blockList[1].container.x + blockList[1].width
            );
            expect(groupLeft).toBeGreaterThanOrEqual(expectedMinLeft);
            expect(groupRight).toBeLessThanOrEqual(expectedRightLimit);
            expect(blockList[1].container.x - blockList[0].container.x).toBe(80);
            expect(blockList[1].container.y - blockList[0].container.y).toBe(20);

            // Group 2 stacks in the same single column below Group 1
            expect(blockList[2].container.x).toBe(expectedMinLeft);
            expect(blockList[2].container.x + blockList[2].width).toBeLessThanOrEqual(
                expectedRightLimit
            );
            expect(blockList[2].container.y).toBe(90 + 62 + 24);
        }
    );

    it("clamps a group with nonzero leftOffset within bounds and preserves member offsets", () => {
        setWindowWidth(1536);

        const blockList = [
            makeBlock("divide", 200, 100, 120, 60, [null, 1, 2]),
            makeBlock("number", 160, 100, 80, 42, [0]),
            makeBlock("number", 300, 110, 100, 42, [0])
        ];

        const activity = createMockActivity(blockList, 1536);
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();
        controller.findBlocks();

        // Child 1 extends 40px left of root, so root clamps to 100 + 40 = 140
        expect(blockList[0].container.x).toBe(140);
        expect(blockList[1].container.x - blockList[0].container.x).toBe(-40);
        expect(blockList[1].container.y - blockList[0].container.y).toBe(0);
        expect(blockList[2].container.x - blockList[0].container.x).toBe(100);
        expect(blockList[2].container.y - blockList[0].container.y).toBe(10);

        const groupLeft = Math.min(...blockList.map(b => b.container.x));
        const groupRight = Math.max(...blockList.map(b => b.container.x + b.width));
        expect(groupLeft).toBeGreaterThanOrEqual(100);
        expect(groupRight).toBeLessThanOrEqual(1526);
    });

    it("aligns nonzero topOffset to the column cursor while keeping ordinary groups at zero", () => {
        setWindowWidth(320);

        const ordinaryRoot = makeBlock("number", 200, 200, 100, 42);
        const offsetRoot = makeBlock("divide", 300, 250, 100, 60, [null, 2]);
        const aboveChild = makeBlock("number", 300, 220, 80, 42, [1]);
        const blockList = [ordinaryRoot, offsetRoot, aboveChild];

        const activity = createMockActivity(blockList, 320);
        const controller = new WorkspaceLayoutController(activity);

        expect(controller._getGroupMetrics(0).topOffset).toBe(0);
        expect(controller._getGroupMetrics(1).topOffset).toBe(30);

        controller.findBlocks();
        controller.findBlocks();

        // Ordinary group stays at initialY=90; group 2 aligns visible top to 90 + 42 + 24 = 156
        expect(ordinaryRoot.container.y).toBe(90);
        expect(aboveChild.container.y).toBe(156);
        expect(offsetRoot.container.y).toBe(186);
        expect(aboveChild.container.y - offsetRoot.container.y).toBe(-30);
    });

    it("uses collapsed bitmap bounds for sizing while still moving inCollapsed descendants", () => {
        setWindowWidth(1536);

        const collapsedRoot = {
            ...makeBlock("start", 500, 200, 900, 300, [null, 1]),
            collapsed: true,
            collapseBlockBitmap: {
                getBounds: jest.fn(() => ({ x: 0, y: 0, width: 120, height: 42 }))
            }
        };
        const collapsedChild = {
            ...makeBlock("note", 540, 250, 800, 200, [0]),
            inCollapsed: true
        };
        const secondRoot = makeBlock("number", 10, 10, 100, 42);
        const blockList = [collapsedRoot, collapsedChild, secondRoot];

        const activity = createMockActivity(blockList, 1536);
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();
        controller.findBlocks();

        // Collapsed root measures 120x42 (ignoring 800px inCollapsed child), so 4 columns remain
        expect(collapsedRoot.container.x).toBe(100);
        expect(collapsedRoot.container.y).toBe(90);
        expect(secondRoot.container.x).toBe(456);
        expect(secondRoot.container.y).toBe(90);

        // inCollapsed child moves with its root so expanding later preserves connections/offsets
        expect(collapsedChild.container.x - collapsedRoot.container.x).toBe(40);
        expect(collapsedChild.container.y - collapsedRoot.container.y).toBe(50);
    });

    const makeBoundsBitmap = bounds => ({ getBounds: jest.fn(() => bounds) });

    it.each([
        ["absent collapseBlockBitmap", undefined],
        ["null bitmap bounds", makeBoundsBitmap(null)],
        ["zero-width bitmap bounds", makeBoundsBitmap({ x: 0, y: 0, width: 0, height: 42 })],
        ["zero-height bitmap bounds", makeBoundsBitmap({ x: 0, y: 0, width: 120, height: 0 })]
    ])("falls back to expanded dimensions when %s", (_label, collapseBlockBitmap) => {
        setWindowWidth(1536);

        const collapsedRoot = {
            ...makeBlock("start", 500, 200, 900, 300, [null, 1]),
            collapsed: true,
            collapseBlockBitmap
        };
        const collapsedChild = {
            ...makeBlock("note", 540, 250, 800, 200, [0]),
            inCollapsed: true
        };
        const secondRoot = makeBlock("number", 10, 10, 100, 42);
        const blockList = [collapsedRoot, collapsedChild, secondRoot];

        const activity = createMockActivity(blockList, 1536);
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();
        controller.findBlocks();

        // Expanded 900x300 bounds yield 1 column (x=100) with secondRoot stacked below y=90+300+24
        expect(collapsedRoot.container.x).toBe(100);
        expect(collapsedRoot.container.y).toBe(90);
        expect(secondRoot.container.x).toBe(100);
        expect(secondRoot.container.y).toBe(414);

        expect(collapsedChild.container.x - collapsedRoot.container.x).toBe(40);
        expect(collapsedChild.container.y - collapsedRoot.container.y).toBe(50);
    });

    it("clears stale resize session state so widening after Home does not snap blocks back", () => {
        setWindowWidth(1536);

        const blockList = [makeBlock("start", 1400, 90, 100, 100)];
        const activity = createMockActivity(blockList, 1536);
        const controller = new WorkspaceLayoutController(activity);

        // Initial wide layout, then shrink below tablet breakpoint to start a resize session
        controller.repositionBlocks();
        setWindowWidth(700);
        activity.canvas.width = 700;
        controller.repositionBlocks();

        expect(controller._resizeSession).not.toBeNull();
        expect(blockList[0].beforeMobilePosition).toBeTruthy();

        // Click Home while narrowed, then widen back to 1536px
        controller.findBlocks();
        const homeX = blockList[0].container.x;

        expect(controller._resizeSession).toBeNull();
        expect(blockList[0].beforeMobilePosition).toBeNull();

        setWindowWidth(1536);
        activity.canvas.width = 1536;
        controller.repositionBlocks();

        expect(blockList[0].container.x).toBe(homeX);
    });

    it("uses collapsed visible width in repositionBlocks without premature shifting", () => {
        setWindowWidth(1200);

        const collapsedRoot = {
            ...makeBlock("start", 500, 200, 900, 300, [null, 1]),
            collapsed: true,
            collapseBlockBitmap: makeBoundsBitmap({ x: 0, y: 0, width: 120, height: 42 })
        };
        const collapsedChild = {
            ...makeBlock("note", 540, 250, 800, 200, [0]),
            inCollapsed: true
        };
        const blockList = [collapsedRoot, collapsedChild];
        const activity = createMockActivity(blockList, 1200);
        const controller = new WorkspaceLayoutController(activity);

        controller.repositionBlocks();

        // Shrink to 900px: uncollapsed child ends at 1340, but visible collapsed stack ends at 620 <= 890
        setWindowWidth(900);
        activity.canvas.width = 900;
        controller.repositionBlocks();

        expect(collapsedRoot.container.x).toBe(500);
        expect(collapsedChild.container.x).toBe(540);

        // Shrink to 560px (rightLimit = 550): visible stack shifts left by 70px with all members
        setWindowWidth(560);
        activity.canvas.width = 560;
        controller.repositionBlocks();

        expect(collapsedRoot.container.x).toBe(430);
        expect(collapsedChild.container.x).toBe(470);
        expect(collapsedChild.container.x - collapsedRoot.container.x).toBe(40);

        // Restore to 1200px: both root and inCollapsed child return to their original positions
        setWindowWidth(1200);
        activity.canvas.width = 1200;
        controller.repositionBlocks();

        expect(collapsedRoot.container.x).toBe(500);
        expect(collapsedChild.container.x).toBe(540);
    });
});
