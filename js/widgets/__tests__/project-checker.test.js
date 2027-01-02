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

/* global describe, it, test, expect, beforeEach, jest */

const ProjectCheckerWindow = require("../project-checker");

describe("ProjectCheckerWindow", () => {
    let activity, widgetWin, body;

    beforeEach(() => {
        global._ = s => s;
        body = document.createElement("div");

        widgetWin = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            addButton: jest.fn().mockReturnValue({ onclick: null }),
            onclose: null,
            getWidgetBody: jest.fn().mockReturnValue(body)
        };

        window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue(widgetWin)
        };

        activity = {
            blocks: {
                blockList: [],
                showBlocks: jest.fn()
            },
            refreshCanvas: jest.fn()
        };
    });

    test("initializes, clears, and displays the widget window", () => {
        const checker = new ProjectCheckerWindow(activity);
        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
            checker,
            "Check My Project",
            "project-checker"
        );
        expect(widgetWin.clear).toHaveBeenCalled();
        expect(widgetWin.show).toHaveBeenCalled();
        expect(widgetWin.sendToCenter).toHaveBeenCalled();
        expect(widgetWin.addButton).toHaveBeenCalledWith("reload.svg", 32, "Recheck Project");
    });

    test("renders All Clear state when project has 0 issues", () => {
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                connections: [null, null]
            }
        ];

        new ProjectCheckerWindow(activity);
        expect(body.textContent).toContain("All Clear!");
        expect(body.textContent).toContain("No issues found by static check.");
    });

    test("distinguishes empty workspace from non-empty clean report and sets accessible severity colors", () => {
        activity.blocks.blockList = [];
        new ProjectCheckerWindow(activity);
        expect(body.textContent).toContain("Workspace is Empty");
        expect(body.textContent).toContain("Add blocks to check your project.");
        expect(body.textContent).not.toContain("ready to play");

        activity.blocks.blockList = [
            { name: "start", trash: false, connections: [null, 1] },
            { name: "nameddo", trash: false, privateData: "missingAct", connections: [0, 2] },
            { name: "newnote", trash: false, connections: [1, null, null, null] }
        ];
        new ProjectCheckerWindow(activity);
        const errBadge = body.querySelector(".project-checker-badge-error");
        const warnBadge = body.querySelector(".project-checker-badge-warning");
        expect(errBadge.style.backgroundColor).toBe("rgb(185, 28, 28)");
        expect(warnBadge.style.backgroundColor).toBe("rgb(146, 64, 14)");
    });

    test("renders errors and locate button when issues are present", () => {
        const highlightMock = jest.fn();
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                connections: [null, 1]
            },
            {
                name: "nameddo",
                trash: false,
                privateData: "unresolvedAction",
                connections: [0, null],
                highlight: highlightMock,
                unhighlight: jest.fn()
            }
        ];

        new ProjectCheckerWindow(activity);

        expect(body.textContent).toContain('Cannot find action "unresolvedAction"');
        expect(body.textContent).toContain("1 Errors");

        // Verify Locate button
        const locateBtn = body.querySelector("button");
        expect(locateBtn).not.toBeNull();
        expect(locateBtn.textContent).toBe("Locate");

        // Click Locate button
        locateBtn.click();
        expect(highlightMock).toHaveBeenCalled();
        expect(activity.refreshCanvas).toHaveBeenCalled();
    });

    test("does not highlight a block if it is in trash", () => {
        const highlightMock = jest.fn();
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                connections: [null, 1]
            },
            {
                name: "nameddo",
                trash: false,
                privateData: "ghost",
                connections: [0, null],
                highlight: highlightMock
            }
        ];

        new ProjectCheckerWindow(activity);
        const locateBtn = body.querySelector("button");

        // Now move the block to trash
        activity.blocks.blockList[1].trash = true;
        locateBtn.click();

        expect(highlightMock).not.toHaveBeenCalled();
    });

    test("reveals and highlights target inside a collapsed stack", () => {
        const childHighlightMock = jest.fn();
        const parentCollapseToggleMock = jest.fn(function () {
            // Uncollapse the child on toggle
            activity.blocks.blockList[1].inCollapsed = false;
        });

        activity.blocks.blockList = [
            // 0: Collapsed parent stack
            {
                name: "repeat",
                trash: false,
                collapsed: true,
                connections: [null, null, 1],
                collapseToggle: parentCollapseToggleMock,
                highlight: jest.fn()
            },
            // 1: Child inside collapsed stack with error
            {
                name: "nameddo",
                trash: false,
                inCollapsed: true,
                privateData: "unresolvedAction",
                connections: [0, null],
                highlight: childHighlightMock
            }
        ];

        new ProjectCheckerWindow(activity);
        const locateBtn = body.querySelector("button");
        locateBtn.click();

        expect(parentCollapseToggleMock).toHaveBeenCalled();
        expect(childHighlightMock).toHaveBeenCalled();
        expect(activity.refreshCanvas).toHaveBeenCalled();
    });

    test("refresh re-runs validation and updates the view", () => {
        activity.blocks.blockList = [];
        const checker = new ProjectCheckerWindow(activity);
        expect(body.textContent).toContain("Workspace is Empty");

        // Add an invalid block
        activity.blocks.blockList = [
            {
                name: "action",
                trash: false,
                connections: [null, null, null] // missing name
            }
        ];

        checker.refresh();
        expect(body.textContent).toContain("Action block is missing a name.");
    });

    test("closing the widget cleans up highlights and destroys window", () => {
        const unhighlightMock = jest.fn();
        activity.blocks.blockList = [
            {
                name: "start",
                trash: false,
                connections: [null, 1]
            },
            {
                name: "nameddo",
                trash: false,
                privateData: "foo",
                connections: [0, null],
                highlight: jest.fn(),
                unhighlight: unhighlightMock
            }
        ];

        const checker = new ProjectCheckerWindow(activity);
        const locateBtn = body.querySelector("button");
        locateBtn.click(); // active highlight on block 1

        expect(widgetWin.onclose).toBeDefined();
        widgetWin.onclose();

        expect(checker.isOpen).toBe(false);
        expect(unhighlightMock).toHaveBeenCalled();
        expect(widgetWin.destroy).toHaveBeenCalled();
        expect(activity.blocks.showBlocks).not.toHaveBeenCalled();
    });

    test("applies severity classes to summary and issue rows and avoids inline hover overrides", () => {
        activity.blocks.blockList = [
            { name: "start", trash: false, connections: [null, 1] },
            {
                name: "nameddo",
                trash: false,
                privateData: "missingAct",
                connections: [0, null],
                highlight: jest.fn()
            }
        ];

        new ProjectCheckerWindow(activity);

        const summary = body.querySelector(".project-checker-summary-issues");
        const itemRow = body.querySelector(".project-checker-item");
        const locateBtn = body.querySelector(".project-checker-locate-btn");

        expect(summary.classList.contains("project-checker-severity-error")).toBe(true);
        expect(itemRow.classList.contains("project-checker-severity-error")).toBe(true);

        locateBtn.dispatchEvent(new MouseEvent("mouseenter"));
        expect(locateBtn.style.boxShadow).toBe("");
        expect(locateBtn.style.transform).toBe("");
    });

    test("scrolls off-screen target block into view when Locate is clicked", () => {
        const highlightMock = jest.fn();
        const updateCullingMock = jest.fn();
        activity.canvas = { width: 800, height: 600 };
        activity.turtleBlocksScale = 1;
        activity.blocksContainer = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
        activity.blocks._updateViewportCulling = updateCullingMock;
        activity.blocks.blockList = [
            { name: "start", trash: false, connections: [null, 1] },
            {
                name: "nameddo",
                trash: false,
                privateData: "farAction",
                connections: [0, null],
                container: { x: 2000, y: 1500, scaleX: 1, scaleY: 1 },
                width: 120,
                height: 40,
                highlight: highlightMock
            }
        ];

        new ProjectCheckerWindow(activity);
        const locateBtn = body.querySelector("button");
        locateBtn.click();

        expect(activity.blocksContainer.x).toBe(-(2060 - 400));
        expect(activity.blocksContainer.y).toBe(-(1520 - 300));
        expect(updateCullingMock).toHaveBeenCalled();
        expect(highlightMock).toHaveBeenCalled();
        expect(activity.refreshCanvas).toHaveBeenCalled();
    });

    describe("Locate keeps the block clear of the checker window", () => {
        const setupBlockAt = (x, y) => {
            activity.canvas = { width: 800, height: 600 };
            activity.turtleBlocksScale = 1;
            activity.blocksContainer = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
            activity.blocks.blockList = [
                { name: "start", trash: false, connections: [null, 1] },
                {
                    name: "nameddo",
                    trash: false,
                    privateData: "farAction",
                    connections: [0, null],
                    container: { x, y, scaleX: 1, scaleY: 1 },
                    width: 120,
                    height: 40,
                    highlight: jest.fn()
                }
            ];
        };
        const openWindowSpanning = (left, right) => {
            widgetWin.getWidgetFrame = () => ({
                getBoundingClientRect: () => ({ left, right, width: right - left })
            });
            new ProjectCheckerWindow(activity);
            body.querySelector("button").click();
        };

        test("pans a block hidden under the window into the free strip beside it", () => {
            // Block centered on screen, window covering the middle 250..550.
            setupBlockAt(340, 280);
            openWindowSpanning(250, 550);
            // Centered in the right strip 550..800, i.e. at x = 675.
            expect(activity.blocksContainer.x).toBe(-(400 - 675));
            expect(activity.blocksContainer.y).toBeCloseTo(0);
        });

        test("centers an off-screen block in the free strip, not the whole canvas", () => {
            setupBlockAt(2000, 1500);
            openWindowSpanning(250, 550);
            expect(activity.blocksContainer.x).toBe(-(2060 - 675));
            expect(activity.blocksContainer.y).toBe(-(1520 - 300));
        });

        test("uses the left strip when it is the wider one", () => {
            setupBlockAt(340, 280);
            openWindowSpanning(450, 750);
            // Left strip 0..450 has its center at x = 225.
            expect(activity.blocksContainer.x).toBe(-(400 - 225));
        });

        test("falls back to the whole canvas when no strip fits the block", () => {
            setupBlockAt(340, 280);
            openWindowSpanning(50, 750);
            expect(activity.blocksContainer.x).toBe(0);
            expect(activity.blocksContainer.y).toBe(0);
        });
    });
});
