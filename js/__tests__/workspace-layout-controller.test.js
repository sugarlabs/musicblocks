git; // Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

("use strict");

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

    afterEach(() => {
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: originalInnerWidth
        });
        jest.clearAllMocks();
    });

    it("wraps row layout before overflowing the right edge on first Home click", () => {
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: 1440
        });

        const makeBlock = (name, x, y, width, height, connections = [null]) => ({
            name,
            trash: false,
            connections,
            container: { x, y },
            width,
            height
        });

        // 1440px -> rowStartX = 360, rightLimit = 1430. Six blocks step by 150 up to 1260;
        // a 240px wide divide stack at x=1260 would reach 1500 > 1430 if it did not wrap.
        const blockList = [
            makeBlock("start", 10, 10, 120, 200),
            makeBlock("number", 20, 10, 80, 42),
            makeBlock("number", 30, 10, 80, 42),
            makeBlock("number", 40, 10, 80, 42),
            makeBlock("number", 50, 10, 80, 42),
            makeBlock("number", 60, 10, 80, 42),
            makeBlock("divide", 70, 10, 120, 84, [null, 7]),
            makeBlock("number", 190, 10, 120, 42, [6])
        ];

        const activity = createMockActivity(blockList, 1440);
        const controller = new WorkspaceLayoutController(activity);

        controller.findBlocks();

        // Wrapped divide stack (6 + 7) moves to row 2 below the 200px tall start block
        expect(blockList[6].container.y).toBe(290);
        expect(blockList[7].container.x + blockList[7].width).toBeLessThanOrEqual(1430);
    });

    it("keeps all columns inside the visible viewport on second Home click", () => {
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: 1536
        });

        const makeBlock = (name, x, y, width, height, connections = [null]) => ({
            name,
            trash: false,
            connections,
            container: { x, y },
            width,
            height
        });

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
    });

    it("clears stale resize session state so widening after Home does not snap blocks back", () => {
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: 1536
        });

        const blockList = [
            {
                name: "start",
                trash: false,
                connections: [null],
                container: { x: 1400, y: 90 },
                width: 100,
                height: 100
            }
        ];
        const activity = createMockActivity(blockList, 1536);
        const controller = new WorkspaceLayoutController(activity);

        // Initial wide layout, then shrink below tablet breakpoint to start a resize session
        controller.repositionBlocks();
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: 700
        });
        activity.canvas.width = 700;
        controller.repositionBlocks();

        expect(controller._resizeSession).not.toBeNull();
        expect(blockList[0].beforeMobilePosition).toBeTruthy();

        // Click Home while narrowed, then widen back to 1536px
        controller.findBlocks();
        const homeX = blockList[0].container.x;

        expect(controller._resizeSession).toBeNull();
        expect(blockList[0].beforeMobilePosition).toBeNull();

        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            writable: true,
            value: 1536
        });
        activity.canvas.width = 1536;
        controller.repositionBlocks();

        expect(blockList[0].container.x).toBe(homeX);
    });
});
