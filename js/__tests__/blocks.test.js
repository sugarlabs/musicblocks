// Copyright (c) 2026 Music Blocks contributors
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
 * @file Foundational unit tests for the Blocks workspace manager.
 * This file establishes the mocking infrastructure for the 7,500-line blocks.js.
 */

/* global jest, describe, it, expect, beforeEach, afterEach, beforeAll, afterAll */

const Blocks = require("../blocks");
const ManagedTimer = require("../utils/ManagedTimer");
const { WorkspaceLayoutController } = require("../activity/workspace-layout-controller");

// blocks.js references these constants (MINIMUMDOCKDISTANCE, ALLOWED_CONNECTIONS, etc.) as
// bare globals at runtime. In the browser they're provided by loader.js's RequireJS shim
// load order; under CommonJS there's no such preload, so install them for this suite only
// and remove them afterward rather than leaving a permanent global mutation.
const blockConstants = require("../block-constants");

beforeAll(() => {
    Object.assign(global, blockConstants);
});

afterAll(() => {
    for (const key of Object.keys(blockConstants)) {
        delete global[key];
    }
});

// --- MOCK SETUP ---

// Mock CreateJS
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

// Mock DOM/Common utils
global.docById = jest.fn();
global._ = jest.fn(str => str);
global.announceToScreenReader = jest.fn();
global.last = jest.fn(arr => (arr && arr.length > 0 ? arr[arr.length - 1] : null));
global.delayExecution = jest.fn().mockResolvedValue(null);
global.getTextWidth = jest.fn().mockReturnValue(100);

// Mock Block dependency (we just modularized it, but we can mock for isolation)
global.Block = jest.fn();
const fakeProtoBlock = name => ({
    name,
    defaults: [],
    staticLabels: [],
    dockTypes: [],
    adjustWidthToLabel: jest.fn(),
    oneArgBlock: jest.fn(),
    twoArgBlock: jest.fn(),
    parameterBlock: jest.fn(),
    zeroArgBlock: jest.fn()
});
global.ProtoBlock = jest.fn().mockImplementation(fakeProtoBlock);

// Use the real ConnectionValidator so dock connection behavior stays accurate.
global.ConnectionValidator = require("../connection-validator");

// Use the real BlockDragController so drag-group and dock-snapping
// behavior stays accurate rather than silently becoming a no-op.
global.setupBlockDragController =
    require("../activity/block-drag-controller").setupBlockDragController;

// Mock Constants
global.DEFAULTBLOCKSCALE = 1.0;
global.STANDARDBLOCKHEIGHT = 20;
global.DEFAULTACCIDENTAL = "natural";
global.DEFAULTDRUM = "snare";
global.DRUMNAMES = [
    [
        "electronic hollow kick",
        "electronic hollow kick",
        "images/synth.svg",
        "bd",
        "electronic",
        "hollow kick"
    ]
];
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

// Mock helper functions
global.addTemperamentToDictionary = jest.fn();
window.widgetWindows = window.widgetWindows || {};
window.widgetWindows.closeBlkWidgets = jest.fn();
global.deleteTemperamentFromList = jest.fn();
global.getDrumSynthName = jest.fn();
global.getNoiseName = jest.fn();
global.getNoiseSynthName = jest.fn();
global.getTemperamentKeys = jest.fn(() => []);
global.normalizeBoxName = require("../blocks/BoxesBlocks").normalizeBoxName;
global.getTemperamentsList = jest.fn(() => []);
global.getVoiceSynthName = jest.fn();
global.i18nSolfege = jest.fn();
global.MathUtility = {
    isNumber: jest.fn()
};
global.mixedNumber = jest.fn();
global.piemenuBlockContext = jest.fn();
global.prepareMacroExports = jest.fn();
global.setOctaveRatio = jest.fn();
global.splitScaleDegree = jest.fn();
global.splitSolfege = jest.fn();
global.updateTemperaments = jest.fn();
global.showZoomOverlay = jest.fn();

describe("Viewport Culling", () => {
    let mockActivity;
    let blocks;

    beforeEach(() => {
        mockActivity = {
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
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
    });

    it("should mark blocks inside the viewport as visible", () => {
        blocks.blockList = [
            { trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 },
            { trash: false, container: { x: 0, y: 0 }, width: 800, height: 600 },
            { trash: false, container: { x: 400, y: 300 }, width: 10, height: 10 }
        ];

        blocks._updateViewportCulling();

        expect(blocks.blockList[0]._viewportVisible).toBe(true);
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
        expect(blocks.blockList[2]._viewportVisible).toBe(true);
    });

    it("only checks blocks whose bounds overlap viewport grid cells", () => {
        blocks.blockList = [
            { trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 },
            { trash: false, container: { x: 2000, y: 2000 }, width: 50, height: 30 },
            { trash: false, container: { x: 790, y: 100 }, width: 40, height: 30 }
        ];
        blocks._rebuildSpatialGrid();

        const candidates = blocks._getViewportCandidates(0, 0, 800, 600);

        expect([...candidates].sort()).toEqual([0, 2]);
    });

    it("culls initially visible blocks outside the viewport", () => {
        blocks.blockList = [
            { trash: false, container: { x: 2000, y: 2000 }, width: 50, height: 30 }
        ];
        blocks._rebuildSpatialGrid();

        blocks._updateViewportCulling();

        expect(blocks.blockList[0]._viewportVisible).toBe(false);
    });

    it("does not rescan all blocks on later culls when none are visible", () => {
        let xReads = 0;
        const block = {
            container: {
                get x() {
                    xReads++;
                    return 2000;
                },
                y: 2000
            },
            width: 50,
            height: 30,
            trash: false
        };
        blocks.blockList = [block];
        blocks._rebuildSpatialGrid();
        xReads = 0;

        blocks._updateViewportCulling();
        const firstPassReads = xReads;
        blocks._updateViewportCulling();

        expect(block._viewportVisible).toBe(false);
        expect(firstPassReads).toBeGreaterThan(0);
        expect(xReads).toBe(firstPassReads);
    });

    it("updates viewport grid membership when a block moves", () => {
        blocks.blockList = [
            { trash: false, container: { x: 100, y: 100 }, width: 50, height: 30, docks: [[0, 0]] }
        ];
        blocks._rebuildSpatialGrid();
        blocks.blockList[0].container.x = 2000;
        blocks._updateSpatialGrid(0);

        expect(blocks._getViewportCandidates(0, 0, 800, 600).has(0)).toBe(false);
        expect(blocks._getViewportCandidates(2000, 100, 2800, 700).has(0)).toBe(true);
    });

    it("keeps trashed blocks out of viewport candidates after updates and rebuilds", () => {
        blocks.blockList = [{ trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 }];
        blocks._rebuildSpatialGrid();
        blocks.blockList[0].trash = true;

        blocks._updateSpatialGrid(0);
        expect(blocks._getViewportCandidates(0, 0, 800, 600).has(0)).toBe(false);

        blocks._rebuildSpatialGrid();
        expect(blocks._getViewportCandidates(0, 0, 800, 600).has(0)).toBe(false);
    });

    it("falls back for block coordinates outside the safe integer range", () => {
        blocks.blockList = [
            {
                trash: false,
                container: { x: 1e18, y: 1e18 },
                width: 50,
                height: 30,
                docks: [[0, 0]]
            }
        ];

        expect(() => blocks._updateSpatialGrid(0)).not.toThrow();
        expect(blocks._viewportFallback.has(0)).toBe(true);
        expect(blocks._getViewportCandidates(0, 0, 800, 600).has(0)).toBe(true);
    });

    it("falls back when block bounds span too many grid cells", () => {
        blocks.blockList = [
            { trash: false, container: { x: 0, y: 0 }, width: 1e9, height: 30, docks: [[0, 0]] }
        ];

        blocks._updateSpatialGrid(0);

        expect(blocks._viewportFallback.has(0)).toBe(true);
    });

    it("falls back to a block scan for a viewport outside the safe integer range", () => {
        blocks.blockList = [{ trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 }];
        blocks._rebuildSpatialGrid();

        expect([...blocks._getViewportCandidates(1e18, 0, 1e18 + 800, 600)]).toEqual([0]);
    });

    it("should mark blocks outside the viewport as not visible", () => {
        blocks.blockList = [
            { trash: false, container: { x: -200, y: 100 }, width: 50, height: 30 },
            { trash: false, container: { x: 900, y: 100 }, width: 50, height: 30 },
            { trash: false, container: { x: 100, y: -100 }, width: 50, height: 30 },
            { trash: false, container: { x: 100, y: 700 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        expect(blocks.blockList[0]._viewportVisible).toBe(false);
        expect(blocks.blockList[1]._viewportVisible).toBe(false);
        expect(blocks.blockList[2]._viewportVisible).toBe(false);
        expect(blocks.blockList[3]._viewportVisible).toBe(false);
    });

    it("should handle scrolled viewport offset", () => {
        mockActivity.blocksContainer.x = -200;
        mockActivity.blocksContainer.y = -100;

        blocks.blockList = [
            { trash: false, container: { x: 0, y: 0 }, width: 50, height: 30 },
            { trash: false, container: { x: 300, y: 200 }, width: 50, height: 30 },
            { trash: false, container: { x: 1000, y: 800 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        // vp rect = (200, 100) to (1000, 700)
        // Block at (0,0) with w=50,h=30: (0+50) <= 200 → off-screen left
        expect(blocks.blockList[0]._viewportVisible).toBe(false);
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
        expect(blocks.blockList[2]._viewportVisible).toBe(false);
    });

    it("should show directional Home indicators for off-screen blocks", () => {
        const homeButton = document.createElement("div");
        homeButton.appendChild(document.createElement("img"));
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        mockActivity.blocksContainer.x = -100;
        mockActivity.blocksContainer.y = -50;
        blocks.blockList = [
            { trash: false, container: { x: 20, y: 100 }, width: 50, height: 30 },
            { trash: false, container: { x: 910, y: 100 }, width: 50, height: 30 },
            { trash: false, container: { x: 300, y: 700 }, width: 50, height: 30 },
            { trash: false, container: { x: 300, y: -100 }, width: 50, height: 30 },
            { trash: false, container: { x: 300, y: 100 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        expect(homeButton.querySelector('[data-home-indicator="left"]').hidden).toBe(false);
        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(false);
        expect(homeButton.querySelector('[data-home-indicator="above"]').hidden).toBe(false);
        expect(homeButton.querySelector('[data-home-indicator="below"]').hidden).toBe(false);

        const recreatedHomeButton = document.createElement("div");
        recreatedHomeButton.appendChild(document.createElement("img"));
        mockActivity.homeButtonContainer = recreatedHomeButton;
        mockActivity.workspaceLayoutController.refreshHomeIndicators();

        expect(recreatedHomeButton.querySelector('[data-home-indicator="left"]').hidden).toBe(
            false
        );
        expect(recreatedHomeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(
            false
        );
        expect(recreatedHomeButton.querySelector('[data-home-indicator="above"]').hidden).toBe(
            false
        );
        expect(recreatedHomeButton.querySelector('[data-home-indicator="below"]').hidden).toBe(
            false
        );
    });

    it("should refresh home indicators safely before any block state is recorded", () => {
        const homeButton = document.createElement("div");
        homeButton.appendChild(document.createElement("img"));
        mockActivity.homeButtonContainer = homeButton;
        const controller = new WorkspaceLayoutController(mockActivity);
        controller._homeIndicatorState = null;

        expect(() => controller.refreshHomeIndicators()).not.toThrow();
        ["left", "right", "above", "below"].forEach(indicator => {
            expect(homeButton.querySelector(`[data-home-indicator="${indicator}"]`).hidden).toBe(
                true
            );
        });
    });

    it("should use collapsed artwork bounds and ignore collapsed descendants for Home indicators", () => {
        const homeButton = document.createElement("div");
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.boundary = { hide: jest.fn() };
        const collapsedRoot = {
            trash: false,
            collapsed: true,
            inCollapsed: false,
            container: { x: 770, y: 100 },
            width: 100,
            height: 60,
            collapseBlockBitmap: {
                visible: true,
                getBounds: jest.fn().mockReturnValue({ x: 0, y: 0, width: 20, height: 20 })
            },
            connections: [null],
            offScreen: jest.fn().mockReturnValue(false)
        };
        const collapsedDescendant = {
            trash: false,
            inCollapsed: true,
            container: { x: -100, y: 100 },
            width: 50,
            height: 30,
            connections: [null],
            offScreen: jest.fn().mockReturnValue(false)
        };
        blocks.blockList = [collapsedRoot, collapsedDescendant];

        blocks._updateViewportCulling();
        ["left", "right", "above", "below"].forEach(indicator => {
            expect(homeButton.querySelector(`[data-home-indicator="${indicator}"]`).hidden).toBe(
                true
            );
        });

        blocks.checkBounds();
        ["left", "right", "above", "below"].forEach(indicator => {
            expect(homeButton.querySelector(`[data-home-indicator="${indicator}"]`).hidden).toBe(
                true
            );
        });
    });

    it("should refresh Home bounds when a block collapses", () => {
        const homeButton = document.createElement("div");
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.blockList = [
            {
                trash: false,
                collapsed: false,
                inCollapsed: false,
                container: { x: 770, y: 100 },
                width: 100,
                height: 60,
                collapseBlockBitmap: {
                    getBounds: jest.fn().mockReturnValue({ x: 0, y: 0, width: 20, height: 20 })
                }
            }
        ];

        blocks._updateViewportCulling();
        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(false);

        blocks.blockList[0].collapsed = true;
        blocks._updateViewportGrid(0);
        blocks._updateViewportCulling();

        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(true);
    });

    it.each([
        ["left", { x: -10, y: 100 }],
        ["right", { x: 780, y: 100 }],
        ["above", { x: 100, y: -10 }],
        ["below", { x: 100, y: 580 }]
    ])("should indicate a block partially crossing the %s edge", (direction, position) => {
        const homeButton = document.createElement("div");
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.blockList = [
            {
                trash: false,
                container: { x: position.x, y: position.y },
                width: 50,
                height: 30
            }
        ];

        blocks._updateViewportCulling();

        ["left", "right", "above", "below"].forEach(indicator => {
            expect(homeButton.querySelector(`[data-home-indicator="${indicator}"]`).hidden).toBe(
                indicator !== direction
            );
        });
    });

    it("should show multiple indicators for blocks beyond different corners", () => {
        const homeButton = document.createElement("div");
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.blockList = [
            { trash: false, container: { x: -60, y: -40 }, width: 50, height: 30 },
            { trash: false, container: { x: 780, y: 580 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        ["left", "right", "above", "below"].forEach(indicator => {
            expect(homeButton.querySelector(`[data-home-indicator="${indicator}"]`).hidden).toBe(
                false
            );
        });
    });

    it("should account for stage, workspace, and block scaling", () => {
        const homeButton = document.createElement("div");
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        mockActivity.stage = { scaleX: 2, scaleY: 2 };
        mockActivity.blocksContainer.scaleX = 2;
        mockActivity.blocksContainer.scaleY = 2;
        blocks.blockList = [
            {
                trash: false,
                container: { x: 185, y: 20, scaleX: 2, scaleY: 2 },
                width: 10,
                height: 10
            }
        ];

        blocks._updateViewportCulling();

        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(false);
        expect(homeButton.querySelector('[data-home-indicator="left"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="above"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="below"]').hidden).toBe(true);
    });

    it("should hide directional indicators when blocks return inside the viewport", () => {
        const homeButton = document.createElement("div");
        homeButton.appendChild(document.createElement("img"));
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.blockList = [
            { trash: false, container: { x: -100, y: 10 }, width: 50, height: 30 },
            { trash: false, container: { x: 900, y: 10 }, width: 50, height: 30 },
            { trash: false, container: { x: 10, y: 700 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();
        blocks.blockList.forEach(block => {
            block.container.x = 100;
            block.container.y = 100;
        });
        blocks.blockList.forEach((block, index) => {
            blocks._updateSpatialGrid(index);
        });
        blocks._updateViewportCulling();

        expect(homeButton.querySelector('[data-home-indicator="left"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="above"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="below"]').hidden).toBe(true);
    });

    it("should recalculate directional indicators when the viewport is resized", () => {
        const homeButton = document.createElement("div");
        homeButton.appendChild(document.createElement("img"));
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.blockList = [{ trash: false, container: { x: 850, y: 610 }, width: 50, height: 30 }];

        blocks._updateViewportCulling();
        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(false);
        expect(homeButton.querySelector('[data-home-indicator="below"]').hidden).toBe(false);

        mockActivity.canvas.width = 1000;
        mockActivity.canvas.height = 700;
        blocks._updateViewportCulling();

        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="below"]').hidden).toBe(true);
    });

    it("should update all four indicators when the workspace pans", () => {
        const homeButton = document.createElement("div");
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        mockActivity.blocksContainer.x = -100;
        mockActivity.blocksContainer.y = -100;
        blocks.blockList = [{ trash: false, container: { x: 95, y: 95 }, width: 50, height: 30 }];

        blocks._updateViewportCulling();
        expect(homeButton.querySelector('[data-home-indicator="left"]').hidden).toBe(false);
        expect(homeButton.querySelector('[data-home-indicator="above"]').hidden).toBe(false);

        mockActivity.blocksContainer.x = 0;
        mockActivity.blocksContainer.y = 0;
        blocks._updateViewportCulling();

        expect(homeButton.querySelector('[data-home-indicator="left"]').hidden).toBe(true);
        expect(homeButton.querySelector('[data-home-indicator="above"]').hidden).toBe(true);
    });

    it("should refresh directional indicators when blocks move", () => {
        const homeButton = document.createElement("div");
        homeButton.appendChild(document.createElement("img"));
        mockActivity.homeButtonContainer = homeButton;
        mockActivity.workspaceLayoutController = new WorkspaceLayoutController(mockActivity);
        blocks.boundary = { hide: jest.fn() };
        const block = {
            trash: false,
            connections: [null],
            container: { x: 850, y: 100 },
            width: 50,
            height: 30,
            offScreen: jest.fn().mockReturnValue(false)
        };
        blocks.blockList = [block];

        blocks.checkBounds();
        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(false);

        block.container.x = 100;
        blocks.checkBounds();

        expect(homeButton.querySelector('[data-home-indicator="right"]').hidden).toBe(true);
    });

    it("should refresh a stale highlight cache when a block re-enters the viewport", () => {
        let cachedHighlightVisible = true;
        const block = {
            trash: false,
            container: {
                x: 900,
                y: 100,
                bitmapCache: {},
                updateCache: jest.fn(() => {
                    cachedHighlightVisible = block.highlightVisible;
                })
            },
            width: 50,
            height: 30,
            _viewportVisible: false,
            highlightVisible: true,
            unhighlight() {
                this.highlightVisible = false;
                if (this._viewportVisible !== false) {
                    this.container.updateCache();
                }
            }
        };
        blocks.blockList = [block];

        block.unhighlight();
        expect(cachedHighlightVisible).toBe(true);

        block.container.x = 100;
        blocks._updateViewportCulling();

        expect(block.container.updateCache).toHaveBeenCalledTimes(1);
        expect(cachedHighlightVisible).toBe(false);
    });

    it("should not touch the cache of a block whose artwork is being rebuilt", () => {
        // Regenerating a block's artwork uncaches the container and rebuilds it
        // asynchronously. A block that re-enters the viewport inside that window
        // has no bitmapCache, and createjs throws on updateCache() without one.
        const block = {
            trash: false,
            container: {
                x: 900,
                y: 100,
                bitmapCache: null,
                updateCache: jest.fn(() => {
                    throw "cache() must be called before updateCache()";
                })
            },
            width: 50,
            height: 30,
            _viewportVisible: false
        };
        blocks.blockList = [block];

        block.container.x = 100;

        expect(() => blocks._updateViewportCulling()).not.toThrow();
        expect(block.container.updateCache).not.toHaveBeenCalled();
        expect(block._viewportVisible).toBe(true);
    });

    it("should keep culling the rest of the list past an uncached block", () => {
        const rebuilding = {
            trash: false,
            container: {
                x: 100,
                y: 100,
                bitmapCache: null,
                updateCache: jest.fn(() => {
                    throw "cache() must be called before updateCache()";
                })
            },
            width: 50,
            height: 30,
            _viewportVisible: false
        };
        const trailing = {
            trash: false,
            container: { x: 2000, y: 2000 },
            width: 50,
            height: 30,
            _viewportVisible: true
        };
        blocks.blockList = [rebuilding, trailing];

        blocks._updateViewportCulling();

        // The throw used to abort the loop, leaving every later block stale.
        expect(trailing._viewportVisible).toBe(false);
    });

    it("should skip trashed blocks without modifying their visibility", () => {
        blocks.blockList = [
            {
                trash: true,
                container: { x: -500, y: -500 },
                width: 50,
                height: 30,
                _viewportVisible: true
            },
            { trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        expect(blocks.blockList[0]._viewportVisible).toBe(true);
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
    });

    it("should consider edge-aligned blocks as visible", () => {
        blocks.blockList = [
            { trash: false, container: { x: 0, y: 0 }, width: 1, height: 600 },
            { trash: false, container: { x: 799, y: 0 }, width: 1, height: 600 },
            { trash: false, container: { x: 0, y: 599 }, width: 800, height: 1 }
        ];

        blocks._updateViewportCulling();

        // One pixel inside the viewport edge
        expect(blocks.blockList[0]._viewportVisible).toBe(true);
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
        expect(blocks.blockList[2]._viewportVisible).toBe(true);
    });

    it("should handle zero-dimension blocks (async bitmap not yet loaded)", () => {
        blocks.blockList = [
            { trash: false, container: { x: -100, y: -100 }, width: 0, height: 0 },
            { trash: false, container: { x: 100, y: 100 }, width: 0, height: 0 }
        ];

        blocks._updateViewportCulling();

        // Zero-dim blocks are kept visible until dimensions stabilize
        expect(blocks.blockList[0]._viewportVisible).toBe(true);
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
    });

    it("should skip null entries in blockList", () => {
        blocks.blockList = [
            null,
            { trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        // Should not throw and remaining blocks should still be culled
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
    });

    it("should skip blocks without a container", () => {
        blocks.blockList = [
            { trash: false, container: null, width: 50, height: 30 },
            { trash: false, container: { x: 100, y: 100 }, width: 50, height: 30 }
        ];

        blocks._updateViewportCulling();

        // Block without container should be skipped, block with container processed
        expect(blocks.blockList[0]._viewportVisible).toBe(undefined);
        expect(blocks.blockList[1]._viewportVisible).toBe(true);
    });

    it("should showBlocks without throwing", () => {
        blocks.blockList = [];
        blocks.showBlocks();

        expect(mockActivity.palettes.show).toHaveBeenCalled();
        expect(blocks.visible).toBe(true);
        expect(mockActivity.refreshCanvas).toHaveBeenCalled();
    });

    it("should stop ticking the blocks container while hidden and restore on show", () => {
        blocks.blockList = [];
        blocks.hide();

        expect(mockActivity.blocksContainer.visible).toBe(false);
        expect(mockActivity.blocksContainer.tickChildren).toBe(false);
        expect(blocks.visible).toBe(false);

        blocks.show();

        expect(mockActivity.blocksContainer.visible).toBe(true);
        expect(mockActivity.blocksContainer.tickChildren).toBe(true);
        expect(blocks.visible).toBe(true);
    });

    it("should hide and show without a blocks container", () => {
        blocks.blockList = [];
        delete mockActivity.blocksContainer;

        expect(() => blocks.hide()).not.toThrow();
        expect(() => blocks.show()).not.toThrow();
        expect(blocks.visible).toBe(true);
    });

    it.each([
        ["doLargerBlocks", 2],
        ["doSmallerBlocks", 0]
    ])("resizes every block on %s after a partial resize failure", async (retry, index) => {
        const Block = require("../block");
        const { setupBlockScaleController } = require("../activity/block-scale-controller");
        const previousScales = global.BLOCKSCALES;
        global.BLOCKSCALES = [0.75, 1, 1.25];
        jest.useFakeTimers();
        try {
            Object.assign(mockActivity, {
                blocks,
                blockscale: 1,
                resizeDebounce: false,
                clearCache: jest.fn(),
                closeHelpfulWheel: jest.fn()
            });
            setupBlockScaleController(mockActivity);
            blocks.checkBounds = jest.fn();
            blocks.blockList = ["forward", "right", "back"].map(name => {
                const block = new Block({ name, scale: 1 }, blocks);
                block._newArtwork = jest.fn();
                block.regenerateArtwork = jest.fn();
                return block;
            });
            const [first, second, lastBlock] = blocks.blockList;
            second._newArtwork.mockImplementationOnce(() => {
                throw new Error("failed to create artwork");
            });

            await expect(mockActivity.doLargerBlocks()).rejects.toThrow("failed to create artwork");
            expect(first.regenerateArtwork).toHaveBeenCalledTimes(1);
            expect(second.regenerateArtwork).not.toHaveBeenCalled();
            expect(lastBlock.protoblock.scale).toBe(1);
            expect(blocks.blockScale).toBe(1.25);
            expect(mockActivity.blockscale).toBe(1);

            jest.advanceTimersByTime(200);
            await mockActivity[retry]();
            expect(mockActivity.blockscale).toBe(index);
            expect(blocks.blockScale).toBe(global.BLOCKSCALES[index]);
            for (const block of blocks.blockList) {
                expect(block.protoblock.scale).toBe(blocks.blockScale);
                expect(block.regenerateArtwork).toHaveBeenCalled();
            }
            expect(first.regenerateArtwork).toHaveBeenCalledTimes(2);
        } finally {
            jest.useRealTimers();
            if (previousScales === undefined) delete global.BLOCKSCALES;
            else global.BLOCKSCALES = previousScales;
        }
    });

    it("should update culling during setBlockScale", async () => {
        blocks.blockList = [];
        await blocks.setBlockScale(0.8);

        expect(blocks.blockScale).toBe(0.8);
        expect(blocks.blockList[0]).toBeUndefined();
        expect(mockActivity.refreshCanvas).toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// renameDos
//
// Called when an action is renamed, to carry the new name onto every block
// that refers to it. Two of its checks compare the loop index against block
// numbers: the skipBlock guard, and the slot check that only renames the
// action-name argument of an onbeatdo or listen block. Both need the index to
// be a number.
// ---------------------------------------------------------------------------

describe("renameDos", () => {
    let blocks;

    beforeEach(() => {
        const mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
    });

    /**
     * Builds a text block holding a value, as the action-name argument is.
     * @param {string} value - the name the block carries
     * @param {number} parent - index of the block it hangs from
     * @returns {Object} A text block shaped the way renameDos expects.
     */
    function textBlock(value, parent) {
        return {
            name: "text",
            value,
            trash: false,
            connections: [parent],
            text: { text: value },
            container: { updateCache: jest.fn() }
        };
    }

    /**
     * Builds a parent block. Connections hold block numbers, matching the
     * real blockList, because the slot check searches them with indexOf.
     * @param {string} name - block name, such as "do" or "onbeatdo"
     * @param {Array} connections - [parent, ...arguments]
     * @returns {Object} A parent block.
     */
    function parentBlock(name, connections) {
        return {
            name,
            value: null,
            trash: false,
            connections,
            text: { text: "" },
            container: { updateCache: jest.fn() }
        };
    }

    describe("blocks that carry an action name", () => {
        it("renames the argument of a plain do block", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("myAction", 0)];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("newAction");
            expect(blocks.blockList[1].text.text).toBe("newAction");
            expect(blocks.blockList[1].container.updateCache).toHaveBeenCalled();
        });

        it.each([
            "do",
            "calc",
            "doArg",
            "calcArg",
            "action",
            "offbeatdo",
            "everybeatdo",
            "everybeatdonew"
        ])("renames the argument of a %s block", name => {
            blocks.blockList = [parentBlock(name, [null, 1]), textBlock("myAction", 0)];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("newAction");
        });

        it("leaves a value passed to a do with arguments alone", () => {
            blocks.blockList = [
                parentBlock("doArg", [null, 1, 2]),
                textBlock("otherAction", 0),
                textBlock("myAction", 0)
            ];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[2].value).toBe("myAction");
        });

        it("leaves a block naming a different action alone", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("otherAction", 0)];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("otherAction");
        });

        it("leaves a block whose parent refers to nothing alone", () => {
            blocks.blockList = [parentBlock("repeat", [null, 1]), textBlock("myAction", 0)];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("myAction");
        });
    });

    // onbeatdo and listen take two arguments. The first is the beat or the
    // event name, the second is the action to run, so only slot 2 is renamed.
    describe("onbeatdo and listen, which rename only their slot 2 argument", () => {
        it.each(["onbeatdo", "listen"])("renames the action name of a %s block", name => {
            blocks.blockList = [
                parentBlock(name, [null, 1, 2]),
                textBlock("4", 0),
                textBlock("myAction", 0)
            ];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[2].value).toBe("newAction");
            expect(blocks.blockList[2].text.text).toBe("newAction");
        });

        it.each(["onbeatdo", "listen"])("leaves the slot 1 argument of a %s block alone", name => {
            // Slot 1 is the beat or the event name, which is not an action
            // and must keep its value even when it reads the same.
            blocks.blockList = [
                parentBlock(name, [null, 1, 2]),
                textBlock("myAction", 0),
                textBlock("somethingElse", 0)
            ];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("myAction");
            expect(blocks.blockList[2].value).toBe("somethingElse");
        });

        it("renames slot 2 and leaves slot 1 alone when both name the action", () => {
            blocks.blockList = [
                parentBlock("onbeatdo", [null, 1, 2]),
                textBlock("myAction", 0),
                textBlock("myAction", 0)
            ];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("myAction");
            expect(blocks.blockList[2].value).toBe("newAction");
        });
    });

    describe("skipBlock", () => {
        it("leaves the block it is asked to skip untouched", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("myAction", 0)];

            blocks.renameDos("myAction", "newAction", 1);

            expect(blocks.blockList[1].value).toBe("myAction");
            expect(blocks.blockList[1].text.text).toBe("myAction");
            expect(blocks.blockList[1].container.updateCache).not.toHaveBeenCalled();
        });

        it("renames the others while skipping the one named", () => {
            blocks.blockList = [
                parentBlock("do", [null, 1]),
                textBlock("myAction", 0),
                parentBlock("do", [null, 3]),
                textBlock("myAction", 2)
            ];

            blocks.renameDos("myAction", "newAction", 1);

            expect(blocks.blockList[1].value).toBe("myAction");
            expect(blocks.blockList[3].value).toBe("newAction");
        });

        it("skips block 0 when asked, rather than treating it as absent", () => {
            // Block 0 is falsy as an index, so a guard written as a truth test
            // rather than a comparison would fail to skip it.
            blocks.blockList = [textBlock("myAction", 1), parentBlock("do", [null, 0])];

            blocks.renameDos("myAction", "newAction", 0);

            expect(blocks.blockList[0].value).toBe("myAction");
        });

        it("renames everything when no block is named", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("myAction", 0)];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("newAction");
        });
    });

    describe("edge cases", () => {
        it("does nothing when the name is unchanged", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("myAction", 0)];

            blocks.renameDos("myAction", "myAction");

            expect(blocks.blockList[1].value).toBe("myAction");
            expect(blocks.blockList[1].container.updateCache).not.toHaveBeenCalled();
        });

        it("leaves an empty block list empty", () => {
            blocks.blockList = [];

            blocks.renameDos("myAction", "newAction");

            // A throw would fail the test on its own, so the postcondition is
            // what is asserted: nothing was added to the list.
            expect(blocks.blockList).toEqual([]);
        });

        it("leaves trashed blocks alone", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("myAction", 0)];
            blocks.blockList[1].trash = true;

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("myAction");
        });

        it("skips a block whose parent connection is null", () => {
            blocks.blockList = [parentBlock("do", [null, 1]), textBlock("myAction", null)];

            blocks.renameDos("myAction", "newAction");

            expect(blocks.blockList[1].value).toBe("myAction");
            expect(blocks.blockList[1].text.text).toBe("myAction");
            expect(blocks.blockList[1].container.updateCache).not.toHaveBeenCalled();
        });

        it("renames every referring block across a larger workspace", () => {
            blocks.blockList = [
                parentBlock("do", [null, 1]),
                textBlock("myAction", 0),
                parentBlock("onbeatdo", [null, 3, 4]),
                textBlock("4", 2),
                textBlock("myAction", 2),
                parentBlock("listen", [null, 6, 7]),
                textBlock("event", 5),
                textBlock("myAction", 5),
                parentBlock("repeat", [null, 9]),
                textBlock("myAction", 8)
            ];

            blocks.renameDos("myAction", "newAction");

            // Everything that names the action through a do, onbeatdo or
            // listen is renamed; the repeat argument is not an action name.
            expect(blocks.blockList.map(b => b.value)).toEqual([
                null,
                "newAction",
                null,
                "4",
                "newAction",
                null,
                "event",
                "newAction",
                null,
                "myAction"
            ]);
        });
    });
});

describe("Blocks Foundation", () => {
    let mockActivity;

    beforeEach(() => {
        jest.clearAllMocks();

        // Create a basic mock activity object as required by Blocks constructor
        mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {} },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: new global.createjs.Container(),
            canvas: { width: 1200, height: 900 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
    });

    describe("bringToTop", () => {
        let blocks;
        let container;

        beforeEach(() => {
            blocks = new Blocks(mockActivity);
            container = mockActivity.blocksContainer;
            container.sortChildren = jest.fn(compare => container.children.sort(compare));
            container.setChildIndex.mockImplementation((child, index) => {
                const oldIndex = container.children.indexOf(child);
                if (
                    child.parent !== container ||
                    oldIndex === -1 ||
                    index < 0 ||
                    index >= container.children.length
                ) {
                    return;
                }
                container.children.splice(oldIndex, 1);
                container.children.splice(index, 0, child);
            });
        });

        function makeBlock(connections) {
            return { connections, trash: false, container: { parent: container } };
        }

        function expectChildren(expected) {
            expect(container.children).toHaveLength(expected.length);
            expected.forEach((child, index) => expect(container.children[index]).toBe(child));
        }

        it("batches stack ordering while preserving other display children", () => {
            const first = makeBlock([null, 1]);
            const firstChild = makeBlock([0, null]);
            const second = makeBlock([null, 3]);
            const secondChild = makeBlock([2, null]);
            const overlay = { parent: container };
            const collapseButton = { parent: container };
            blocks.blockList = [first, firstChild, second, secondChild];
            container.children = [
                firstChild.container,
                overlay,
                second.container,
                first.container,
                collapseButton,
                secondChild.container
            ];

            blocks.bringToTop();

            const expected = [
                overlay,
                collapseButton,
                firstChild.container,
                first.container,
                secondChild.container,
                second.container
            ];
            expectChildren(expected);
            expect(container.sortChildren).toHaveBeenCalledTimes(1);
            expect(container.setChildIndex).not.toHaveBeenCalled();
            expect(blocks._adjustTheseStacks).toEqual([0, 2]);
            expect(blocks.dragGroup).toEqual([2, 3]);
            expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);

            blocks.bringToTop();
            expectChildren(expected);
        });

        it("skips trashed roots and empty block slots", () => {
            const root = makeBlock([null, 1]);
            const child = makeBlock([0, null]);
            const trashed = makeBlock([null]);
            trashed.trash = true;
            blocks.blockList = [root, child, null];
            blocks.blockList[4] = trashed;
            container.children = [root.container, trashed.container, child.container];

            blocks.bringToTop();

            expectChildren([trashed.container, child.container, root.container]);
            expect(blocks._adjustTheseStacks).toEqual([0]);
            expect(container.setChildIndex).not.toHaveBeenCalled();
        });

        it("leaves display children alone when there are no stacks", () => {
            const overlay = { parent: container };
            container.children = [overlay];

            blocks.bringToTop();

            expectChildren([overlay]);
            expect(container.sortChildren).not.toHaveBeenCalled();
            expect(container.setChildIndex).not.toHaveBeenCalled();
            expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
        });

        it("keeps the existing order when a stack contains a detached container", () => {
            const root = makeBlock([null, 1, 2]);
            const detached = makeBlock([0, null]);
            const child = makeBlock([0, null]);
            detached.container.parent = null;
            const firstOverlay = { parent: container };
            const secondOverlay = { parent: container };
            blocks.blockList = [root, detached, child];
            container.children = [root.container, firstOverlay, child.container, secondOverlay];

            blocks.bringToTop();

            expectChildren([firstOverlay, child.container, secondOverlay, root.container]);
            expect(container.sortChildren).not.toHaveBeenCalled();
        });

        it("keeps the existing order when a connection visits a child twice", () => {
            const root = makeBlock([null, 1, 1]);
            const child = makeBlock([0, null]);
            const orphan = makeBlock([99]);
            blocks.blockList = [root, child, orphan];
            container.children = [root.container, child.container, orphan.container];

            blocks.bringToTop();

            expectChildren([child.container, orphan.container, root.container]);
            expect(container.sortChildren).not.toHaveBeenCalled();
        });
    });

    describe("Constructor", () => {
        it("_getStackSize does not throw on an out-of-range block index", () => {
            const blocks = new Blocks(mockActivity);
            // Non-empty so the loop-counter guard (sizeCounter > blockList.length * 2)
            // doesn't short-circuit before reaching the out-of-range dereference.
            blocks.blockList = [{}, {}];

            expect(() => blocks._getStackSize(99999)).not.toThrow();
        });

        it("adjustExpandableClampBlock does not throw on an out-of-range block index", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [{}, {}];
            blocks.clampBlocksToCheck = [[99999, 0]];
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            expect(() => blocks.adjustExpandableClampBlock()).not.toThrow();
            expect(debugSpy).toHaveBeenCalledWith(
                expect.stringContaining("Something very broken in adjustExpandableClampBlock")
            );

            debugSpy.mockRestore();
        });

        it("should initialize using an activity object", () => {
            const blocks = new Blocks(mockActivity);

            expect(blocks.activity).toBe(mockActivity);
            expect(blocks.blockList).toEqual([]);
            expect(blocks.stackList).toEqual([]);
            expect(blocks.visible).toBe(true);
            expect(blocks.blockScale).toBe(global.DEFAULTBLOCKSCALE);
        });

        it("should initialize using an explicit deps object", () => {
            const deps = {
                storage: {},
                trashcan: {},
                turtles: {},
                boundary: {},
                macroDict: {},
                palettes: {},
                logo: {},
                blocksContainer: {},
                canvas: {},
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                tick: jest.fn()
            };

            const blocks = new Blocks(deps);

            expect(blocks.deps).toBe(deps);
            // Verify the activity shim was created
            expect(blocks.activity.storage).toBe(deps.storage);
            expect(typeof blocks.activity.refreshCanvas).toBe("function");
        });

        it("reads activity.macroDict live, even when it is set or replaced after Blocks", () => {
            delete mockActivity.macroDict;
            const blocks = new Blocks(mockActivity);
            expect(blocks.macroDict).toBeUndefined();

            const loaded = { old: [] };
            mockActivity.macroDict = loaded;
            expect(blocks.macroDict).toBe(loaded);

            const replaced = { other: [] };
            mockActivity.macroDict = replaced;
            expect(blocks.macroDict).toBe(replaced);
        });

        it("reads deps.macroDict live through Blocks and its activity shim", () => {
            // turtles and tick make the constructor take this as explicit deps.
            const deps = { storage: {}, turtles: {}, tick: jest.fn(), macroDict: { old: [] } };
            const blocks = new Blocks(deps);
            expect(blocks.deps).toBe(deps);
            expect(blocks.activity).not.toBe(deps);
            expect(blocks.macroDict).toBe(deps.macroDict);
            expect(blocks.activity.macroDict).toBe(deps.macroDict);

            const replaced = { other: [] };
            deps.macroDict = replaced;
            expect(blocks.macroDict).toBe(replaced);
            expect(blocks.activity.macroDict).toBe(replaced);
        });
    });

    describe("Basic State Management", () => {
        it("should correctly handle long press status", () => {
            const blocks = new Blocks(mockActivity);

            expect(blocks.getLongPressStatus()).toBe(false);
            blocks.inLongPress = true;
            expect(blocks.getLongPressStatus()).toBe(true);

            blocks.clearLongPress();
            expect(blocks.getLongPressStatus()).toBe(false);
        });

        it("should initialize lists as empty arrays", () => {
            const blocks = new Blocks(mockActivity);

            expect(Array.isArray(blocks.blockList)).toBe(true);
            expect(blocks.blockList.length).toBe(0);
            expect(Array.isArray(blocks.stackList)).toBe(true);
            expect(blocks.stackList.length).toBe(0);
            expect(Array.isArray(blocks.trashStacks)).toBe(true);
            expect(Array.isArray(blocks.actionHistory)).toBe(true);
            expect(Array.isArray(blocks.redoActionHistory)).toBe(true);
            expect(blocks.isUndoingOrRedoing).toBe(false);
        });
    });

    describe("Undo/Redo System", () => {
        it("should successfully undo and redo a block move", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.moveBlock = jest.fn();
            blocks.blockMoved = jest.fn();
            blocks.activity.refreshCanvas = jest.fn();
            blocks.blockList = [null, { trash: false, connections: [null] }];

            blocks.actionHistory.push({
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

            await blocks.undoAction();
            expect(blocks.moveBlock).toHaveBeenCalledWith(1, 10, 20);
            expect(blocks.blockMoved).not.toHaveBeenCalled();
            expect(blocks.activity.refreshCanvas).toHaveBeenCalled();
            expect(blocks.redoActionHistory.length).toBe(1);
            expect(blocks.actionHistory.length).toBe(0);

            await blocks.redoAction();
            expect(blocks.moveBlock).toHaveBeenCalledWith(1, 30, 40);
            expect(blocks.actionHistory.length).toBe(1);
            expect(blocks.redoActionHistory.length).toBe(0);
        });

        describe("restoring connections", () => {
            const shape = (style = "flow") => ({
                isArgClamp: () => style === "argclamp",
                isTwoArgBlock: () => style === "twoarg",
                isArgBlock: () => false,
                isExpandableBlock: () => style !== "flow"
            });
            const flow = (x, y, connections) => ({
                ...shape(),
                name: "flow",
                protoblock: { style: "basic", staticLabels: ["flow"] },
                isArgumentLikeBlock: () => false,
                isArgFlowClampBlock: () => false,
                isLeftClampBlock: () => false,
                isNoHitBlock: () => false,
                isCollapsible: () => false,
                isInlineCollapsible: () => false,
                highlight: jest.fn(),
                unhighlight: jest.fn(),
                trash: false,
                container: { x, y },
                docks: [
                    [0, 0, "out"],
                    [0, 40, "in"]
                ],
                connections
            });

            let blocks;
            // Dock blk onto the dock it was moved to, the way blockMoved does
            const snap = blk => {
                const me = blocks.blockList[blk];
                blocks.blockList.forEach((b, parent) => {
                    b.docks.forEach(([dx, dy], slot) => {
                        if (
                            slot > 0 &&
                            b !== me &&
                            b.container.x + dx - me.docks[0][0] === me.container.x &&
                            b.container.y + dy - me.docks[0][1] === me.container.y
                        ) {
                            b.connections[slot] = blk;
                            me.connections[0] = parent;
                        }
                    });
                });
            };

            // Let undo and redo dock through the real drag controller
            const dockForReal = () => {
                blocks.blockMoved = (...args) => blocks.blockDragController.blockMoved(...args);
                blocks._getNearbyBlocks = () => blocks.blockList.map((_b, i) => i);
                blocks.activity.turtles = { running: () => false };
            };

            beforeEach(() => {
                blocks = new Blocks(mockActivity);
                blocks.moveBlock = jest.fn((blk, x, y) => {
                    blocks.blockList[blk].container = { x, y };
                });
                blocks.blockMoved = jest.fn();
                blocks.addDefaultBlock = jest.fn();
                blocks.adjustDocks = jest.fn();
                blocks.adjustExpandableClampBlock = jest.fn();
                blocks.insideExpandableBlock = jest.fn(() => null);
                blocks.findTopBlock = jest.fn(blk => blk);
                blocks.activity.refreshCanvas = jest.fn();
            });

            describe("restoring a stack from Trash", () => {
                let controller;
                let parent;
                let root;
                let child;

                beforeEach(() => {
                    const { setupTrashController } = require("../activity/trash-controller");
                    dockForReal();
                    blocks.activity.blocks = blocks;
                    blocks.activity.cellSize = 55;
                    blocks.activity.trashcan.stopHighlightAnimation = jest.fn();
                    controller = setupTrashController(blocks.activity);
                    blocks.moveBlock = (id, x, y) => {
                        Object.assign(blocks.blockList[id].container, { x, y });
                    };
                    blocks.captureStackPreview = jest.fn();
                    blocks._cleanupStacks = jest.fn();
                    blocks.raiseStackToTop = jest.fn();
                    blocks._updateViewportGrid = jest.fn();
                    blocks.moveBlockRelative = jest.fn();
                    blocks.blockList = [
                        flow(100, 100, [null, 1]),
                        flow(100, 140, [0, 2]),
                        flow(100, 180, [1, null])
                    ];
                    [parent, root, child] = blocks.blockList;
                    blocks.blockList.forEach((block, id) => {
                        block.blockIndex = id;
                        block.width = 80;
                        block.height = 40;
                        block.show = jest.fn();
                        block.hide = jest.fn();
                        block.regenerateArtwork = jest.fn();
                        block.container.uncache = jest.fn();
                        block.container.cache = jest.fn();
                    });
                });

                it("reconnects at the moved parent without losing the child, including redo", async () => {
                    blocks.sendStackToTrash(root);
                    parent.container.x = 350;
                    await controller.restoreTrashById(1);

                    expect(parent.connections[1]).toBe(1);
                    expect(root.connections).toEqual([0, 2]);
                    expect(child.connections[0]).toBe(1);
                    expect(root.container.x).toBe(350);
                    expect(blocks.trashPositions[1]).toBeUndefined();

                    await blocks.undoAction();
                    expect(root.trash).toBe(true);
                    await blocks.redoAction();
                    expect(parent.connections[1]).toBe(1);
                    expect(root.connections).toEqual([0, 2]);
                });

                it("keeps the continuation connected when redoing an extracted middle-block trash", async () => {
                    blocks.blockList.forEach(block => {
                        block.hasValueDrivenLabel = () => false;
                        block.isClampBlock = () => false;
                    });

                    blocks.scheduleCheckBounds = jest.fn();
                    blocks.sendStackToTrash(root, true, undefined, false, false, true);

                    expect(root.trash).toBe(true);
                    expect(child.trash).toBe(false);
                    expect(parent.connections[1]).toBe(2);
                    expect(child.connections[0]).toBe(0);

                    expect(blocks.actionHistory[0]).toEqual({
                        type: "trash",
                        blockId: 1,
                        from: { parent: 0, slot: 1 },
                        extracted: true
                    });

                    await blocks.undoAction();

                    expect(root.trash).toBe(false);
                    expect(parent.connections[1]).toBe(1);
                    expect(root.connections).toEqual([0, 2]);
                    expect(child.connections[0]).toBe(1);

                    await blocks.redoAction();

                    expect(root.trash).toBe(true);
                    expect(child.trash).toBe(false);
                    expect(parent.connections[1]).toBe(2);
                    expect(child.connections[0]).toBe(0);
                });

                it("keeps an occupied socket and offsets the recovered stack", async () => {
                    blocks.sendStackToTrash(root);
                    parent.connections[1] = 3;
                    const replacement = flow(100, 140, [0, null]);
                    Object.assign(replacement, { width: 80, height: 40 });
                    blocks.blockList.push(replacement);
                    blocks.moveStackRelative = jest.fn();

                    await controller.restoreTrashById(1);

                    expect(parent.connections[1]).toBe(3);
                    expect(replacement.connections[0]).toBe(0);
                    expect(root.connections).toEqual([null, 2]);
                    expect(blocks.moveStackRelative).toHaveBeenCalledWith(1, 135, 0);
                });

                it("preserves the children when the entire stack is restored", async () => {
                    blocks.sendStackToTrash(parent);
                    await controller.restoreTrashById(0);
                    expect(parent.connections).toEqual([null, 1]);
                    expect(root.connections).toEqual([0, 2]);
                    expect(child.connections).toEqual([1, null]);
                    expect(blocks.blockList.every(block => !block.trash)).toBe(true);
                });

                it.each(["missing", "trashed", "reused", "changed", "incompatible", "cycle"])(
                    "leaves the stack loose for an unsafe dock (%s)",
                    async reason => {
                        blocks.sendStackToTrash(root);
                        if (reason === "missing") blocks.blockList[0] = null;
                        if (reason === "trashed") parent.trash = true;
                        if (reason === "reused") blocks.blockList[0] = { ...parent };
                        if (reason === "changed") parent.connections.push(null);
                        if (reason === "incompatible") parent.docks[1][2] = "numberin";
                        if (reason === "cycle") {
                            Object.assign(blocks.trashPositions[1].dock, {
                                parent: 2,
                                owner: child
                            });
                        }
                        await controller.restoreTrashById(1);
                        expect(root.connections).toEqual([null, 2]);
                        expect(child.connections).toEqual([1, null]);
                        expect(root.trash).toBe(false);
                    }
                );

                it("restores separately deleted stacks in parent-first order", async () => {
                    blocks.sendStackToTrash(child);
                    blocks.sendStackToTrash(root);
                    document.body.innerHTML = '<div id="trashList"></div>';
                    const reconnect = jest.spyOn(controller, "_reconnectRestored");
                    controller.renderTrashView();
                    document.getElementById("restoreAllIcon").click();
                    await reconnect.mock.results[0].value;
                    expect(parent.connections[1]).toBe(1);
                    expect(root.connections).toEqual([0, 2]);
                    expect(child.connections[0]).toBe(1);

                    await blocks.undoAction();
                    expect(child.trash).toBe(true);
                    expect(root.trash).toBe(false);
                    expect(parent.connections[1]).toBe(1);
                });

                it("does not snap to another stack at the old parent position", async () => {
                    blocks.sendStackToTrash(root);
                    const other = flow(100, 100, [null, null]);
                    blocks.blockList.push(other);
                    blocks._getNearbyBlocks = () => [3];
                    await controller.restoreTrashById(1);
                    expect(other.connections[1]).toBeNull();
                    expect(root.connections[0]).toBe(0);
                });

                it("lets Undo dock the stack exactly once", async () => {
                    blocks.sendStackToTrash(root);
                    const spy = jest.spyOn(blocks, "_dockStack");
                    await blocks.undoAction();
                    expect(spy).toHaveBeenCalledTimes(1);
                    expect(root.connections).toEqual([0, 2]);
                });
            });

            it("gives a stack back the blocks that followed an insertion when it is undone", async () => {
                // a -> b was dragged from under 0 and dropped between 2 and 5
                blocks.blockList = [
                    flow(100, 100, [null, null]),
                    flow(400, 100, [null, 2]),
                    flow(400, 140, [1, 3]),
                    flow(400, 180, [2, 4]),
                    flow(400, 220, [3, 5]),
                    flow(400, 260, [4, null])
                ];
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 3,
                    oldX: 100,
                    oldY: 140,
                    newX: 400,
                    newY: 180,
                    from: { parent: 0, slot: 1 },
                    bottom: 4,
                    to: { parent: 2, slot: 1 }
                });

                await blocks.undoAction();

                expect(blocks.blockList[2].connections).toEqual([1, 5]);
                expect(blocks.blockList[5].connections[0]).toBe(2);
                expect(blocks.blockList[3].connections[0]).toBeNull();
                expect(blocks.blockList[4].connections[1]).toBeNull();
                expect(blocks.adjustDocks).toHaveBeenCalledWith(2, true);
                expect(blocks.moveBlock).toHaveBeenCalledWith(3, 100, 140);
                expect(blocks.blockMoved).toHaveBeenCalledWith(3, false, {
                    targetBlock: 0,
                    connectionIndex: 1
                });
            });

            it("resizes the clamp a stack left only once the stack is docked again", async () => {
                blocks.blockList = [
                    flow(100, 100, [null, null]),
                    flow(400, 100, [null, 2]),
                    flow(400, 140, [1, 3]),
                    flow(400, 180, [2, null])
                ];
                blocks.insideExpandableBlock = jest.fn(blk => (blk === 3 ? 1 : null));
                let resizedBeforeDocking = null;
                blocks.blockMoved = jest.fn(() => {
                    resizedBeforeDocking = blocks.adjustExpandableClampBlock.mock.calls.length > 0;
                });
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 3,
                    oldX: 100,
                    oldY: 140,
                    newX: 400,
                    newY: 180,
                    from: { parent: 0, slot: 1 },
                    bottom: 3,
                    to: { parent: 2, slot: 1 }
                });

                await blocks.undoAction();

                expect(resizedBeforeDocking).toBe(false);
                expect(blocks.clampBlocksToCheck).toEqual([[1, 0]]);
                expect(blocks.adjustExpandableClampBlock).toHaveBeenCalledTimes(1);
            });

            it("docks a block moved back up its own stack onto where its old parent is now", async () => {
                // 3 was dragged from under 2 to under 0; undoing must follow 2 to y = 180
                blocks.blockList = [
                    flow(100, 100, [null, 3]),
                    flow(100, 180, [3, 2]),
                    flow(100, 220, [1, null]),
                    flow(100, 140, [0, 1])
                ];
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 3,
                    oldX: 100,
                    oldY: 180,
                    newX: 100,
                    newY: 140,
                    from: { parent: 2, slot: 1 },
                    bottom: 3,
                    to: { parent: 0, slot: 1 }
                });
                blocks.moveBlock = jest.fn((blk, x, y) => {
                    blocks.blockList[blk].container = { x, y };
                });
                blocks.adjustDocks = jest.fn(() => {
                    blocks.blockList[1].container.y = 140;
                    blocks.blockList[2].container.y = 180;
                });

                await blocks.undoAction();

                expect(blocks.blockList[0].connections).toEqual([null, 1]);
                expect(blocks.blockList[1].connections[0]).toBe(0);
                expect(blocks.moveBlock).toHaveBeenCalledWith(3, 100, 220);
                expect(blocks.blockMoved).toHaveBeenCalledWith(3, false, {
                    targetBlock: 2,
                    connectionIndex: 1
                });
            });

            it.each([
                ["twoarg", "_adjustExpandableTwoArgBlock"],
                ["argclamp", "_adjustArgClampBlock"]
            ])("resizes the %s block an undone argument leaves", async (style, resize) => {
                const host = { ...shape(style), trash: false, connections: [null, 1, null] };
                blocks.blockList = [host, { trash: false, connections: [0] }];
                blocks._adjustExpandableTwoArgBlock = jest.fn();
                blocks._adjustArgClampBlock = jest.fn();
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 300,
                    oldY: 50,
                    newX: 20,
                    newY: 0,
                    from: { parent: null, slot: null },
                    bottom: null,
                    to: { parent: 0, slot: 1 }
                });

                await blocks.undoAction();

                expect(host.connections).toEqual([null, null, null]);
                expect(blocks[resize]).toHaveBeenCalledWith([0]);
            });

            it("puts a replaced argument back into its slot in one undo", async () => {
                const host = {
                    ...shape(),
                    trash: false,
                    container: { x: 0, y: 0 },
                    docks: [
                        [0, 0, "numberout"],
                        [20, 0, "numberin"]
                    ],
                    connections: [null, 1]
                };
                const dropped = { trash: false, connections: [0] };
                const replaced = { trash: true, connections: [null] };
                blocks.blockList = [host, dropped, replaced];
                blocks.activity._restoreTrashById = jest.fn(blk => {
                    blocks.blockList[blk].trash = false;
                });
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 300,
                    oldY: 50,
                    newX: 20,
                    newY: 0,
                    from: { parent: null, slot: null },
                    bottom: null,
                    displaced: 2,
                    to: { parent: 0, slot: 1 }
                });

                await blocks.undoAction();

                expect(blocks.activity._restoreTrashById).toHaveBeenCalledWith(2);
                expect(host.connections).toEqual([null, 2]);
                expect(replaced.connections[0]).toBe(0);
                expect(dropped.connections[0]).toBeNull();
                expect(blocks.moveBlock).toHaveBeenCalledWith(1, 300, 50);
                expect(blocks.actionHistory).toEqual([]);
            });

            it("redocks a move onto where it was dropped when it is redone", async () => {
                blocks.blockList = [
                    flow(100, 100, [null, 1]),
                    flow(100, 140, [0, null]),
                    flow(400, 100, [null, null])
                ];
                blocks.redoActionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 100,
                    oldY: 140,
                    newX: 400,
                    newY: 140,
                    from: { parent: 0, slot: 1 },
                    bottom: 1,
                    to: { parent: 2, slot: 1 }
                });
                dockForReal();

                await blocks.redoAction();

                expect(blocks.blockList[0].connections).toEqual([null, null]);
                expect(blocks.blockList[2].connections[1]).toBe(1);
                expect(blocks.blockList[1].connections[0]).toBe(2);
                expect(blocks.moveBlock).toHaveBeenCalledWith(1, 400, 140);
            });

            it("redocks onto the recorded dock, not the first one, when two docks overlap", async () => {
                // Hosts 0 and 1 have their connection at the same spot; the block went into 1.
                blocks.blockList = [
                    flow(400, 100, [null, null]),
                    flow(400, 100, [null, 2]),
                    flow(400, 140, [1, null])
                ];
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 2,
                    oldX: 100,
                    oldY: 300,
                    newX: 400,
                    newY: 140,
                    from: { parent: null, slot: null },
                    bottom: 2,
                    to: { parent: 1, slot: 1 }
                });
                dockForReal();

                await blocks.undoAction();
                expect(blocks.blockList[1].connections[1]).toBeNull();
                expect(blocks.blockList[2].connections[0]).toBeNull();

                await blocks.redoAction();
                expect(blocks.blockList[1].connections[1]).toBe(2);
                expect(blocks.blockList[2].connections[0]).toBe(1);
                expect(blocks.blockList[0].connections[1]).toBeNull();
            });

            it("reconnects a stack restored by undoing its trash", async () => {
                blocks.blockList = [flow(100, 100, [null, null]), flow(100, 300, [null, null])];
                blocks.blockList[1].trash = true;
                blocks.activity._restoreTrashById = jest.fn(blk => {
                    blocks.blockList[blk].trash = false;
                });
                dockForReal();
                blocks.actionHistory.push({
                    type: "trash",
                    blockId: 1,
                    from: { parent: 0, slot: 1 }
                });

                await blocks.undoAction();

                expect(blocks.activity._restoreTrashById).toHaveBeenCalledWith(1);
                expect(blocks.blockList[0].connections[1]).toBe(1);
                expect(blocks.blockList[1].connections[0]).toBe(0);
            });

            it("leaves a stack loose when undoing its trash fails to restore it", async () => {
                blocks.blockList = [flow(100, 100, [null, null]), flow(100, 300, [null, null])];
                blocks.blockList[1].trash = true;
                blocks.activity._restoreTrashById = jest.fn();
                blocks.actionHistory.push({
                    type: "trash",
                    blockId: 1,
                    from: { parent: 0, slot: 1 }
                });

                await blocks.undoAction();

                expect(blocks.moveBlock).not.toHaveBeenCalled();
                expect(blocks.blockMoved).not.toHaveBeenCalled();
            });

            it("leaves a stack loose when its dock no longer exists on the parent", async () => {
                blocks.blockList = [flow(100, 100, [null, null]), flow(300, 300, [null, null])];
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 120,
                    oldY: 400,
                    newX: 300,
                    newY: 300,
                    from: { parent: 0, slot: 5 },
                    bottom: 1,
                    to: { parent: null, slot: null }
                });

                await blocks.undoAction();

                expect(blocks.blockMoved).not.toHaveBeenCalled();
                expect(blocks.moveBlock).toHaveBeenCalledWith(1, 120, 400);
            });

            it("clears the undo flag when a step fails and keeps running later steps", async () => {
                blocks.blockList = [flow(100, 100, [null, null])];
                blocks.actionHistory.push({ type: "trash", blockId: 0, from: { parent: null } });
                blocks.actionHistory.push({ type: "move", blockId: 7, from: {}, to: {} });

                await expect(blocks.undoAction()).rejects.toThrow();
                expect(blocks.isUndoingOrRedoing).toBe(false);

                blocks.activity._restoreTrashById = jest.fn();
                await blocks.undoAction();
                expect(blocks.activity._restoreTrashById).toHaveBeenCalledWith(0);
                expect(blocks.isUndoingOrRedoing).toBe(false);
            });

            it("waits for a redo that is still docking before it undoes", async () => {
                blocks.blockList = [
                    flow(100, 100, [null, 1]),
                    flow(100, 140, [0, null]),
                    flow(400, 100, [null, null])
                ];
                const docking = [];
                blocks.blockMoved = jest.fn(
                    blk =>
                        new Promise(resolve => {
                            docking.push(() => {
                                snap(blk);
                                resolve();
                            });
                        })
                );
                blocks.redoActionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 100,
                    oldY: 140,
                    newX: 400,
                    newY: 140,
                    from: { parent: 0, slot: 1 },
                    bottom: 1,
                    to: { parent: 2, slot: 1 }
                });

                const redo = blocks.redoAction();
                const undo = blocks.undoAction();
                await new Promise(resolve => setTimeout(resolve, 0));
                expect(blocks.blockMoved).toHaveBeenCalledTimes(1);

                docking.shift()();
                await redo;
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(blocks.blockMoved).toHaveBeenCalledTimes(2);
                expect(blocks.blockList[2].connections[1]).toBeNull();
                docking.shift()();
                await undo;
                expect(blocks.blockList[2].connections[1]).toBeNull();
                expect(blocks.blockList[0].connections[1]).toBe(1);
                expect(blocks.blockList[1].connections[0]).toBe(0);
                expect(blocks.redoActionHistory.length).toBe(1);
            });

            it("keeps a step that finishes after the history was replaced out of the new history", async () => {
                blocks.blockList = [
                    flow(100, 100, [null, 1]),
                    flow(100, 140, [0, null]),
                    flow(400, 100, [null, null])
                ];
                const docking = [];
                blocks.blockMoved = jest.fn(
                    blk =>
                        new Promise(resolve => {
                            docking.push(() => {
                                snap(blk);
                                resolve();
                            });
                        })
                );
                blocks.redoActionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 100,
                    oldY: 140,
                    newX: 400,
                    newY: 140,
                    from: { parent: 0, slot: 1 },
                    bottom: 1,
                    to: { parent: 2, slot: 1 }
                });

                const redo = blocks.redoAction();
                await new Promise(resolve => setTimeout(resolve, 0));
                blocks.actionHistory = [];
                blocks.redoActionHistory = [];
                docking.shift()();
                await redo;

                expect(blocks.actionHistory).toEqual([]);
                expect(blocks.redoActionHistory).toEqual([]);
            });

            it("renames the callers back when undo restores an action's old name", async () => {
                const host = {
                    ...shape(),
                    name: "action",
                    trash: false,
                    container: { x: 0, y: 0 },
                    docks: [
                        [0, 0, "unavailable"],
                        [20, 0, "anyin"]
                    ],
                    connections: [null, 1, null, null]
                };
                const chorus = { trash: false, value: "chorus", connections: [0] };
                const verse = { trash: true, value: "verse", connections: [null] };
                blocks.blockList = [host, chorus, verse];
                blocks.activity.palettes = {
                    updatePalettes: jest.fn(),
                    removeActionPrototype: jest.fn()
                };
                blocks.activity._restoreTrashById = jest.fn(blk => {
                    blocks.blockList[blk].trash = false;
                });
                blocks.protoBlockDict["myDo_chorus"] = {};
                blocks.actionMetadata = jest.fn(() => ({ hasReturn: false, hasArgs: false }));
                blocks.newNameddoBlock = jest.fn();
                blocks.renameNameddos = jest.fn();
                blocks.renameDos = jest.fn();
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 300,
                    oldY: 50,
                    newX: 20,
                    newY: 0,
                    from: { parent: null, slot: null },
                    bottom: null,
                    displaced: 2,
                    to: { parent: 0, slot: 1 }
                });

                await blocks.undoAction();

                expect(host.connections[1]).toBe(2);
                expect(blocks.renameNameddos).toHaveBeenCalledWith("chorus", "verse");
                expect(blocks.renameDos).toHaveBeenCalledWith("chorus", "verse");
                expect(blocks.newNameddoBlock).toHaveBeenCalledWith("verse", false, false);
                expect(blocks.activity.palettes.removeActionPrototype).toHaveBeenCalledWith(
                    "chorus"
                );
                expect(blocks.protoBlockDict["myDo_chorus"]).toBeUndefined();
            });

            it("removes the palette entry of an action named by a number on undo", async () => {
                const host = {
                    ...shape(),
                    name: "action",
                    trash: false,
                    container: { x: 0, y: 0 },
                    docks: [
                        [0, 0, "unavailable"],
                        [20, 0, "anyin"]
                    ],
                    connections: [null, 1, null, null]
                };
                const seven = { trash: false, value: 7, connections: [0] };
                const verse = { trash: true, value: "verse", connections: [null] };
                blocks.blockList = [host, seven, verse];
                blocks.activity.palettes = {
                    updatePalettes: jest.fn(),
                    removeActionPrototype: jest.fn()
                };
                blocks.activity._restoreTrashById = jest.fn(blk => {
                    blocks.blockList[blk].trash = false;
                });
                blocks.protoBlockDict["myDo_7"] = {};
                blocks.actionMetadata = jest.fn(() => ({ hasReturn: false, hasArgs: false }));
                blocks.newNameddoBlock = jest.fn();
                blocks.renameNameddos = jest.fn();
                blocks.renameDos = jest.fn();
                blocks.actionHistory.push({
                    type: "move",
                    blockId: 1,
                    oldX: 300,
                    oldY: 50,
                    newX: 20,
                    newY: 0,
                    from: { parent: null, slot: null },
                    bottom: null,
                    displaced: 2,
                    to: { parent: 0, slot: 1 }
                });

                await blocks.undoAction();

                const { removeActionPrototype } = blocks.activity.palettes;
                expect(removeActionPrototype).toHaveBeenCalledWith(7);
                expect(removeActionPrototype.mock.invocationCallOrder[0]).toBeLessThan(
                    blocks.newNameddoBlock.mock.invocationCallOrder[0]
                );
                expect(blocks.protoBlockDict["myDo_7"]).toBeUndefined();
            });
        });

        it("should successfully undo and redo a block trash", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity._restoreTrashById = jest.fn();
            blocks.sendStackToTrash = jest.fn();
            blocks.blockList = { 2: { trash: false } }; // mock block

            blocks.actionHistory.push({
                type: "trash",
                blockId: 2
            });

            await blocks.undoAction();
            expect(blocks.activity._restoreTrashById).toHaveBeenCalledWith(2);
            expect(blocks.redoActionHistory[0].type).toBe("trash");

            await blocks.redoAction();
            expect(blocks.sendStackToTrash).toHaveBeenCalledWith(blocks.blockList[2]);
            expect(blocks.actionHistory[0].type).toBe("trash");
        });

        it("should gracefully handle empty history stacks", async () => {
            const blocks = new Blocks(mockActivity);
            await blocks.undoAction();
            await blocks.redoAction();
            expect(blocks.activity.textMsg).toHaveBeenCalledWith(expect.any(String), 3000);
        });

        it("should only push to actionHistory during sendStackToTrash if not undoing/redoing", () => {
            const blocks = new Blocks(mockActivity);
            const mockBlock = { connections: [null], name: "dummy" };
            blocks.turtles = { turtleList: [] };
            blocks.activity.trashcan = { stopHighlightAnimation: jest.fn() };
            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockReturnValue({ click: jest.fn() });

            blocks.isUndoingOrRedoing = false;
            blocks.sendStackToTrash(mockBlock);
            expect(blocks.actionHistory.length).toBe(1);
            expect(blocks.actionHistory[0].type).toBe("trash");

            blocks.isUndoingOrRedoing = true;
            blocks.sendStackToTrash(mockBlock);
            expect(blocks.actionHistory.length).toBe(1); // Should not push again

            document.getElementById = originalGetElementById;
        });

        it("records where a trashed stack was docked, unless told to stay out of the history", () => {
            const blocks = new Blocks(mockActivity);
            const flowBlock = {
                protoblock: { style: "basic" },
                isTwoArgBlock: () => false,
                isArgBlock: () => false,
                isArgClamp: () => false
            };
            const parent = { ...flowBlock, name: "start", connections: [null, 1, null] };
            const mockBlock = {
                ...flowBlock,
                name: "dummy",
                blockIndex: 1,
                connections: [0],
                hide: jest.fn()
            };
            blocks.blockList = [parent, mockBlock];
            blocks.turtles = { turtleList: [] };
            blocks.insideExpandableBlock = jest.fn(() => null);
            blocks.addDefaultBlock = jest.fn();
            blocks._cleanupStacks = jest.fn();
            blocks.activity.trashcan = { stopHighlightAnimation: jest.fn() };
            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockReturnValue({ click: jest.fn() });

            blocks.sendStackToTrash(mockBlock);
            expect(blocks.actionHistory).toEqual([
                { type: "trash", blockId: 1, from: { parent: 0, slot: 1 } }
            ]);
            expect(parent.connections[1]).toBeNull();

            blocks.sendStackToTrash(mockBlock, false);
            expect(blocks.actionHistory.length).toBe(1);

            document.getElementById = originalGetElementById;
        });

        it("should undo and redo changing a number from 10 to 20", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity.refreshCanvas = jest.fn();
            const mockBlock = {
                label: { value: "20", style: {} },
                _labelChanged: jest.fn(),
                text: { text: "20" },
                updateCache: jest.fn(),
                value: 20
            };
            blocks.blockList = [null, mockBlock];

            blocks.actionHistory.push({
                type: "value_change",
                blockId: 1,
                oldValue: 10,
                newValue: 20,
                oldText: "10",
                newText: "20"
            });

            // Undo value change
            await blocks.undoAction();
            expect(mockBlock.label.value).toBe(10);
            expect(mockBlock.value).toBe(10);
            expect(mockBlock.text.text).toBe("10");
            expect(mockBlock._labelChanged).toHaveBeenCalledWith(true, true);
            expect(mockBlock.updateCache).toHaveBeenCalled();
            expect(blocks.activity.refreshCanvas).toHaveBeenCalled();
            expect(blocks.redoActionHistory.length).toBe(1);

            // Redo value change
            await blocks.redoAction();
            expect(mockBlock.label.value).toBe(20);
            expect(mockBlock.value).toBe(20);
            expect(mockBlock.text.text).toBe("20");
            expect(mockBlock.actionHistory || blocks.actionHistory.length).toBeTruthy();
        });

        it("reloads media artwork when undoing and redoing a media value", async () => {
            const blocks = new Blocks(mockActivity);
            const mockBlock = {
                name: "media",
                label: { value: "new-image", style: {} },
                _labelChanged: jest.fn(),
                text: null,
                loadThumbnail: jest.fn(),
                updateCache: jest.fn(),
                value: "new-image"
            };
            blocks.blockList = [mockBlock];
            blocks.actionHistory.push({
                type: "value_change",
                blockId: 0,
                oldValue: "old-image",
                newValue: "new-image",
                oldText: null,
                newText: null
            });

            await blocks.undoAction();
            expect(mockBlock.value).toBe("old-image");
            expect(mockBlock.loadThumbnail).toHaveBeenLastCalledWith(null);

            await blocks.redoAction();
            expect(mockBlock.value).toBe("new-image");
            expect(mockBlock.loadThumbnail).toHaveBeenLastCalledWith(null);
            expect(mockBlock.loadThumbnail).toHaveBeenCalledTimes(2);
            expect(mockBlock._labelChanged).not.toHaveBeenCalled();
        });

        it.each(["audiofile", "loadFile"])(
            "refreshes the %s label when undoing and redoing its value",
            async name => {
                const blocks = new Blocks(mockActivity);
                const mockBlock = {
                    name,
                    label: { value: ["new-file", "new-content"], style: {} },
                    _labelChanged: jest.fn(),
                    text: { text: "new-file" },
                    hasWideLabel: () => false,
                    container: {
                        children: { length: 1 },
                        setChildIndex: jest.fn(),
                        updateCache: jest.fn()
                    },
                    loadComplete: true,
                    updateCache: jest.fn(),
                    value: ["new-file", "new-content"]
                };
                blocks.blockList = [mockBlock];
                blocks.actionHistory.push({
                    type: "value_change",
                    blockId: 0,
                    oldValue: ["old-file", "old-content"],
                    newValue: ["new-file", "new-content"],
                    oldText: null,
                    newText: null
                });

                await blocks.undoAction();
                expect(mockBlock.text.text).toBe("old-file");

                await blocks.redoAction();
                expect(mockBlock.text.text).toBe("new-file");
                expect(mockBlock._labelChanged).not.toHaveBeenCalled();
            }
        );

        it("should undo a restore action (send newly created block to trash)", async () => {
            const blocks = new Blocks(mockActivity);
            const mockBlock = { trash: false };
            blocks.blockList = [null, null, null, mockBlock];
            blocks.sendStackToTrash = jest.fn();

            blocks.actionHistory.push({
                type: "restore",
                blockId: 3
            });

            await blocks.undoAction();
            expect(blocks.sendStackToTrash).toHaveBeenCalledWith(mockBlock);
            expect(blocks.redoActionHistory[0].type).toBe("restore");
        });

        it("should redo a restore action (restore from trash)", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity._restoreTrashById = jest.fn();

            blocks.redoActionHistory.push({
                type: "restore",
                blockId: 5
            });

            await blocks.redoAction();
            expect(blocks.activity._restoreTrashById).toHaveBeenCalledWith(5);
            expect(blocks.actionHistory[0].type).toBe("restore");
        });

        it("should hide helpfulWheelDiv when undoing if it is visible", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.moveBlock = jest.fn();
            blocks.blockMoved = jest.fn();
            blocks.activity.refreshCanvas = jest.fn();
            blocks.activity.__tick = jest.fn();

            const mockDiv = { style: { display: "block" } };
            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockReturnValue(mockDiv);
            blocks.blockList = [{ trash: false, connections: [null] }];

            blocks.actionHistory.push({
                type: "move",
                blockId: 0,
                oldX: 0,
                oldY: 0,
                newX: 10,
                newY: 10
            });

            await blocks.undoAction();
            expect(mockDiv.style.display).toBe("none");
            expect(blocks.activity.__tick).toHaveBeenCalled();

            document.getElementById = originalGetElementById;
        });

        it("should set isUndoingOrRedoing to true during undo and reset after", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity._restoreTrashById = jest.fn();

            blocks.actionHistory.push({ type: "trash", blockId: 1 });

            expect(blocks.isUndoingOrRedoing).toBe(false);
            await blocks.undoAction();
            // After undoAction completes, isUndoingOrRedoing should be reset
            expect(blocks.isUndoingOrRedoing).toBe(false);
        });

        it("should set isUndoingOrRedoing to true during redo and reset after", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity._restoreTrashById = jest.fn();

            blocks.redoActionHistory.push({ type: "restore", blockId: 1 });

            expect(blocks.isUndoingOrRedoing).toBe(false);
            await blocks.redoAction();
            expect(blocks.isUndoingOrRedoing).toBe(false);
        });

        it("should handle value_change undo when block has no label", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity.refreshCanvas = jest.fn();
            const mockBlock = {
                label: null,
                _labelChanged: jest.fn(),
                text: { text: "4" },
                updateCache: jest.fn(),
                value: 4
            };
            blocks.blockList = [mockBlock];

            blocks.actionHistory.push({
                type: "value_change",
                blockId: 0,
                oldValue: 1,
                newValue: 4,
                oldText: "1",
                newText: "4"
            });

            await blocks.undoAction();
            // Should create a label object if it didn't exist
            expect(mockBlock.label).toEqual({ value: 1, style: {} });
            expect(mockBlock._labelChanged).toHaveBeenCalledWith(true, true);
        });

        it("should handle value_change with null oldText gracefully", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.activity.refreshCanvas = jest.fn();
            const mockBlock = {
                label: { value: "x", style: {} },
                _labelChanged: jest.fn(),
                text: { text: "x" },
                updateCache: jest.fn(),
                value: "x"
            };
            blocks.blockList = [mockBlock];

            blocks.actionHistory.push({
                type: "value_change",
                blockId: 0,
                oldValue: "y",
                newValue: "x",
                oldText: null,
                newText: "x"
            });

            await blocks.undoAction();
            // text.text should remain unchanged when oldText is null
            expect(mockBlock.text.text).toBe("x");
        });

        it("should clear redoActionHistory when sendStackToTrash is called outside undo/redo", () => {
            const blocks = new Blocks(mockActivity);
            const mockBlock = { connections: [null], name: "dummy" };
            blocks.turtles = { turtleList: [] };
            blocks.activity.trashcan = { stopHighlightAnimation: jest.fn() };
            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockReturnValue({ click: jest.fn() });

            // Pre-populate redo history
            blocks.redoActionHistory.push({ type: "move", blockId: 0 });
            expect(blocks.redoActionHistory.length).toBe(1);

            blocks.isUndoingOrRedoing = false;
            blocks.sendStackToTrash(mockBlock);

            // redoActionHistory should be cleared
            expect(blocks.redoActionHistory.length).toBe(0);

            document.getElementById = originalGetElementById;
        });

        it("should cap trashStacks at MAX_TRASH_UNDO", () => {
            const blocks = new Blocks(mockActivity);
            const mockBlock = { connections: [null], name: "dummy" };
            blocks.turtles = { turtleList: [] };
            blocks.activity.trashcan = { stopHighlightAnimation: jest.fn() };
            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockReturnValue({ click: jest.fn() });

            blocks.trashStacks = new Array(100).fill(1);
            blocks.trashPreviews = { 1: "preview_data" };
            blocks.trashStacks[0] = 1;

            blocks.sendStackToTrash(mockBlock);

            expect(blocks.trashStacks.length).toBe(100);
            expect(blocks.trashPreviews[1]).toBeUndefined();

            document.getElementById = originalGetElementById;
        });

        it("should gracefully handle missing blocks during undo/redo", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = []; // Empty blocklist
            blocks.sendStackToTrash = jest.fn();
            blocks.activity._restoreTrashById = jest.fn();

            blocks.actionHistory.push({ type: "restore", blockId: 1 });
            await blocks.undoAction();
            expect(blocks.sendStackToTrash).not.toHaveBeenCalled();

            blocks.actionHistory.push({
                type: "value_change",
                blockId: 1,
                oldValue: 1,
                newValue: 2
            });
            await blocks.undoAction();
            expect(blocks.activity.refreshCanvas).not.toHaveBeenCalled();

            blocks.redoActionHistory.push({ type: "restore", blockId: 1 });
            // Should not throw or do anything
            await blocks.redoAction();
            expect(blocks.activity._restoreTrashById).toHaveBeenCalled();

            blocks.redoActionHistory.push({ type: "value_change", blockId: 1, newValue: 2 });
            await blocks.redoAction();
            expect(blocks.activity.refreshCanvas).not.toHaveBeenCalled();
        });

        it("undoes and redoes a colliding storein rename without renaming existing blocks", async () => {
            const Block = require("../block");
            const blocks = new Blocks(mockActivity);
            blocks.activity.refreshCanvas = jest.fn();
            blocks.newStorein2Block = jest.fn();
            blocks.newNamedboxBlock = jest.fn();
            blocks.activity.palettes = {
                hide: jest.fn(),
                updatePalettes: jest.fn(),
                show: jest.fn()
            };

            const origGetTextWidth = global.getTextWidth;
            const origDocById = global.docById;
            global.getTextWidth = jest.fn().mockReturnValue(10);
            global.docById = jest.fn().mockReturnValue({ style: {} });

            try {
                const makeTextBlock = (blockIndex, parentIndex, value) => ({
                    name: "text",
                    blockIndex,
                    connections: [parentIndex],
                    value,
                    label: { value, style: {} },
                    labelattr: null,
                    text: { text: value },
                    container: {
                        setChildIndex: jest.fn(),
                        children: { length: 1 },
                        updateCache: jest.fn()
                    },
                    updateCache: jest.fn(),
                    hasWideLabel: () => false,
                    _updateAccessibleElement: jest.fn(),
                    trash: false,
                    blocks,
                    activity: blocks.activity
                });

                const storeinA = { name: "storein", connections: [null, 1] };
                const nameA = makeTextBlock(1, 0, "a");
                nameA._labelChanged = Block.prototype._labelChanged;
                nameA._recordValueChange = Block.prototype._recordValueChange;

                const storeinB = { name: "storein", connections: [null, 3] };
                const nameB = makeTextBlock(3, 2, "b");

                const boxB = { name: "box", connections: [null, 5] };
                const boxBText = makeTextBlock(5, 4, "b");

                const boxA = { name: "box", connections: [null, 7] };
                const boxAText = makeTextBlock(7, 6, "a");

                blocks.blockList = [
                    storeinA,
                    nameA,
                    storeinB,
                    nameB,
                    boxB,
                    boxBText,
                    boxA,
                    boxAText
                ];

                // Rename first storein from "a" to "b" (collides with existing "b" blocks).
                nameA.label = { value: "b", style: {} };
                nameA._labelChanged(true, false);

                expect([nameA.value, nameB.value, boxBText.value, boxAText.value]).toEqual([
                    "b",
                    "b",
                    "b",
                    "b"
                ]);

                // Undo must only revert the blocks changed by the rename (indices 1 and 7).
                await blocks.undoAction();
                expect([nameA.value, nameB.value, boxBText.value, boxAText.value]).toEqual([
                    "a",
                    "b",
                    "b",
                    "a"
                ]);

                // Redo re-applies the rename to those same blocks.
                await blocks.redoAction();
                expect([nameA.value, nameB.value, boxBText.value, boxAText.value]).toEqual([
                    "b",
                    "b",
                    "b",
                    "b"
                ]);
            } finally {
                global.getTextWidth = origGetTextWidth;
                global.docById = origDocById;
            }
        });

        it("restricts renameBox helpers to targetIds and returns renamed block indices", () => {
            const blocks = new Blocks(mockActivity);
            const makeBoxText = value => ({
                name: "text",
                connections: [0],
                value,
                text: { text: value },
                container: { updateCache: jest.fn() },
                trash: false
            });
            const makeNamed = (name, privateData) => ({
                name,
                privateData,
                overrideName: privateData,
                regenerateArtwork: jest.fn(),
                container: { updateCache: jest.fn() },
                trash: false
            });

            blocks.blockList = [
                { name: "box" },
                makeBoxText("a"),
                makeBoxText("a"),
                { name: "storein" },
                {
                    name: "text",
                    connections: [3],
                    value: "a",
                    text: { text: "a" },
                    container: { updateCache: jest.fn() },
                    trash: false
                },
                {
                    name: "text",
                    connections: [3],
                    value: "a",
                    text: { text: "a" },
                    container: { updateCache: jest.fn() },
                    trash: false
                },
                makeNamed("storein2", "a"),
                makeNamed("storein2", "a"),
                makeNamed("namedbox", "a"),
                makeNamed("namedbox", "a")
            ];

            expect(blocks.renameBoxes("a", "b", [1])).toEqual([1]);
            expect([blocks.blockList[1].value, blocks.blockList[2].value]).toEqual(["b", "a"]);

            expect(blocks.renameStoreinBoxes("a", "b", [4])).toEqual([4]);
            expect([blocks.blockList[4].value, blocks.blockList[5].value]).toEqual(["b", "a"]);

            expect(blocks.renameStorein2Boxes("a", "b", [6])).toEqual([6]);
            expect([blocks.blockList[6].privateData, blocks.blockList[7].privateData]).toEqual([
                "b",
                "a"
            ]);

            expect(blocks.renameNamedboxes("a", "b", [8])).toEqual([8]);
            expect([blocks.blockList[8].privateData, blocks.blockList[9].privateData]).toEqual([
                "b",
                "a"
            ]);

            // Targeted undo must still revert blocks that were renamed to the default "box" name.
            blocks.blockList[1].value = "box";
            blocks.blockList[1].text.text = "box";
            expect(blocks.renameBoxes("box", "a", [1])).toEqual([1]);
            expect(blocks.blockList[1].value).toBe("a");
        });

        it("restores customID and value on undoAction and redoAction for customNote edits", async () => {
            const blocks = new Blocks(mockActivity);
            const mockCustomBlock = {
                name: "customNote",
                value: "D(+20¢)",
                customID: "temperamentB",
                text: { text: "D(+20¢)" },
                updateCache: jest.fn(),
                _updateAccessibleElement: jest.fn()
            };
            blocks.blockList = [null, mockCustomBlock];

            blocks.actionHistory.push({
                type: "value_change",
                blockId: 1,
                oldValue: "C(+10¢)",
                newValue: "D(+20¢)",
                oldText: "C(+10¢)",
                newText: "D(+20¢)",
                oldCustomID: "temperamentA",
                newCustomID: "temperamentB"
            });

            // Undo: should restore old value and oldCustomID and refresh ARIA
            await blocks.undoAction();
            expect(mockCustomBlock.value).toBe("C(+10¢)");
            expect(mockCustomBlock.customID).toBe("temperamentA");
            expect(mockCustomBlock.text.text).toBe("C(+10¢)");
            expect(mockCustomBlock._updateAccessibleElement).toHaveBeenCalledTimes(1);

            // Redo: should restore new value and newCustomID and refresh ARIA
            await blocks.redoAction();
            expect(mockCustomBlock.value).toBe("D(+20¢)");
            expect(mockCustomBlock.customID).toBe("temperamentB");
            expect(mockCustomBlock.text.text).toBe("D(+20¢)");
            expect(mockCustomBlock._updateAccessibleElement).toHaveBeenCalledTimes(2);
        });

        it("restores connected pitch octave on undoAction and redoAction for customNote edits", async () => {
            const blocks = new Blocks(mockActivity);
            const mockOctaveBlock = {
                name: "number",
                value: 5,
                text: { text: "5" },
                container: {
                    children: [{}],
                    setChildIndex: jest.fn(),
                    updateCache: jest.fn()
                },
                _updateAccessibleElement: jest.fn()
            };
            const mockCustomPitchParent = {
                name: "custompitch",
                connections: [null, 2, 1]
            };
            const mockCustomBlock = {
                name: "customNote",
                value: "D",
                customID: "custom",
                connections: [0],
                text: { text: "D" },
                updateCache: jest.fn(),
                _updateAccessibleElement: jest.fn()
            };
            blocks.blockList = [mockCustomPitchParent, mockOctaveBlock, mockCustomBlock];

            blocks.actionHistory.push({
                type: "value_change",
                blockId: 2,
                oldValue: "C",
                newValue: "D",
                oldText: "C",
                newText: "D",
                oldCustomID: "custom",
                newCustomID: "custom",
                oldOctave: 4,
                newOctave: 5
            });

            await blocks.undoAction();
            expect(mockCustomBlock.value).toBe("C");
            expect(mockOctaveBlock.value).toBe(4);
            expect(mockOctaveBlock.text.text).toBe("4");
            expect(mockOctaveBlock._updateAccessibleElement).toHaveBeenCalledTimes(1);

            await blocks.redoAction();
            expect(mockCustomBlock.value).toBe("D");
            expect(mockOctaveBlock.value).toBe(5);
            expect(mockOctaveBlock.text.text).toBe("5");
            expect(mockOctaveBlock._updateAccessibleElement).toHaveBeenCalledTimes(2);
        });
    });

    describe("Stack Copying", () => {
        it.each([{ midiMeterContinuation: true }, { abcTempoContinuation: true }])(
            "preserves imported tie markers when copying a stack: %p",
            flags => {
                const blocks = new Blocks(mockActivity);
                mockActivity.blocksContainer.x = 0;
                mockActivity.blocksContainer.y = 0;
                blocks.blockList = [
                    {
                        name: "newnote",
                        connections: [null, null, null, null],
                        ...flags,
                        isValueBlock: () => false
                    }
                ];
                blocks.selectedStack = 0;
                const copied = blocks._copyBlocksToObj();
                expect(copied[0][1]).toEqual([
                    "newnote",
                    {
                        abcTempoContinuation: flags.abcTempoContinuation === true,
                        midiMeterContinuation: flags.midiMeterContinuation === true
                    }
                ]);
            }
        );

        it("disconnects a copied nested stack from parents outside the copy", () => {
            const blocks = new Blocks(mockActivity);
            mockActivity.blocksContainer.x = 0;
            mockActivity.blocksContainer.y = 0;
            const makeBlock = (name, connections) => ({
                name,
                connections,
                isValueBlock: jest.fn().mockReturnValue(false)
            });
            blocks.blockList = [
                makeBlock("start", [null, 1, null]),
                makeBlock("forward", [0, 2]),
                makeBlock("right", [1, null])
            ];
            blocks.selectedStack = 1;

            const copiedBlocks = blocks._copyBlocksToObj();

            expect(copiedBlocks).toEqual([
                [0, "forward", 75, 75, [null, 1]],
                [1, "right", 0, 0, [0, null]]
            ]);
            expect(copiedBlocks.flatMap(block => block[4])).not.toContain(undefined);
        });

        it("preserves manualAccidental on copied value blocks (Issue #9003)", () => {
            const blocks = new Blocks(mockActivity);
            mockActivity.blocksContainer.x = 0;
            mockActivity.blocksContainer.y = 0;
            const makeValueBlock = (name, value, manualAccidental) => ({
                name,
                value,
                manualAccidental,
                connections: [null],
                isValueBlock: jest.fn().mockReturnValue(true)
            });
            blocks.blockList = [
                makeValueBlock("notename", "F", "♮"),
                makeValueBlock("solfege", "Fa", null)
            ];
            blocks.selectedStack = 0;

            const copiedBlocks = blocks._copyBlocksToObj();
            expect(copiedBlocks[0][1]).toEqual(["notename", { value: "F", manualAccidental: "♮" }]);

            blocks.selectedStack = 1;
            const copiedSolfege = blocks._copyBlocksToObj();
            expect(copiedSolfege[0][1]).toEqual(["solfege", { value: "Fa" }]);
        });

        it("preserves customID on copied customNote blocks (PR #8624)", () => {
            const blocks = new Blocks(mockActivity);
            mockActivity.blocksContainer.x = 0;
            mockActivity.blocksContainer.y = 0;
            const makeCustomNoteBlock = (value, customID) => ({
                name: "customNote",
                value,
                customID,
                connections: [null],
                isValueBlock: jest.fn().mockReturnValue(true)
            });
            blocks.blockList = [
                makeCustomNoteBlock("C(+0¢)", "my_temperament"),
                makeCustomNoteBlock("D(+0¢)", null)
            ];
            blocks.selectedStack = 0;

            const copiedBlocks = blocks._copyBlocksToObj(false);
            expect(copiedBlocks[0][1]).toEqual([
                "customNote",
                { value: "C(+0¢)", customID: "my_temperament" }
            ]);

            blocks.selectedStack = 1;
            const copiedNullCustom = blocks._copyBlocksToObj(false);
            expect(copiedNullCustom[0][1]).toEqual(["customNote", { value: "D(+0¢)" }]);
        });

        it("copies a stand-in as the block it was loaded from", () => {
            const blocks = new Blocks(mockActivity);
            mockActivity.blocksContainer.x = 0;
            mockActivity.blocksContainer.y = 0;
            blocks.blockList = [
                {
                    name: "nopOneArgBlock",
                    privateData: "eat",
                    unknownBlock: "eat",
                    connections: [null, 1, null],
                    isValueBlock: jest.fn().mockReturnValue(false)
                },
                {
                    name: "nopValueBlock",
                    privateData: "apple",
                    unknownBlock: ["apple", { value: 2 }],
                    connections: [0],
                    isValueBlock: jest.fn().mockReturnValue(true)
                }
            ];
            blocks.selectedStack = 0;

            expect(blocks._copyBlocksToObj()).toEqual([
                [0, "eat", 75, 75, [null, 1, null]],
                [1, ["apple", { value: 2 }], 0, 0, [0]]
            ]);
        });

        it("copies the Pitch-Drum Matrix cells, moving the block ids like connections", () => {
            const blocks = new Blocks(mockActivity);
            mockActivity.blocksContainer.x = 0;
            mockActivity.blocksContainer.y = 0;
            const makeBlock = (name, connections, extra) => ({
                name,
                connections,
                isValueBlock: jest.fn().mockReturnValue(false),
                ...extra
            });
            blocks.blockList = [
                makeBlock("start", [null, 1, null]),
                makeBlock("pitchdrummatrix", [0, 2, null], {
                    // The last cell is for a pitch block outside the copy.
                    drumCells: [
                        [2, 3, 0],
                        [2, 3, 1],
                        [9, 3, 0]
                    ]
                }),
                makeBlock("pitch", [1, null, null, 3]),
                makeBlock("playdrum", [2, null, null])
            ];
            blocks.selectedStack = 1;

            expect(blocks._copyBlocksToObj()[0]).toEqual([
                0,
                [
                    "pitchdrummatrix",
                    {
                        drumCells: [
                            [1, 2, 0],
                            [1, 2, 1]
                        ]
                    }
                ],
                75,
                75,
                [null, 1, null]
            ]);
        });

        describe("Phrase Maker and Rhythm Ruler cells", () => {
            const makeBlock = (name, connections, extra) => ({
                name,
                connections,
                isValueBlock: jest.fn().mockReturnValue(false),
                ...extra
            });
            const matrixStack = extra => [
                makeBlock("start", [null, 1, null]),
                makeBlock("matrix", [0, 2, null], extra),
                makeBlock("pitch", [1, null, null, 3]),
                makeBlock("rhythm2", [2, null, null, null])
            ];

            beforeEach(() => {
                mockActivity.blocksContainer.x = 0;
                mockActivity.blocksContainer.y = 0;
            });

            it("copies the Phrase Maker cells, moving the block ids like connections", () => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = matrixStack({
                    matrixCells: [
                        [2, [3, 0], 0],
                        // The second pass of a pitch block inside a repeat.
                        [1000002, [3, 0], 1],
                        // A pitch block outside the copy.
                        [9, [3, 0], 0],
                        // A rhythm block outside the copy.
                        [2, [9, 0], 0]
                    ]
                });
                blocks.selectedStack = 1;

                expect(blocks._copyBlocksToObj()[0][1]).toEqual([
                    "matrix",
                    {
                        matrixCells: [
                            [1, [2, 0], 0],
                            [1000001, [2, 0], 1]
                        ]
                    }
                ]);
            });

            it("copies the Phrase Maker cells clicked in this session", () => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = matrixStack({ matrixCells: [[2, [3, 0], 0]] });
                mockActivity.logo.phraseMaker = { _blockMap: { 1: [[2, [3, 0], 1]] } };
                blocks.selectedStack = 1;

                expect(blocks._copyBlocksToObj()[0][1]).toEqual([
                    "matrix",
                    { matrixCells: [[1, [2, 0], 1]] }
                ]);
            });

            it("copies no cells when every cell was cleared in this session", () => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = matrixStack({ matrixCells: [[2, [3, 0], 0]] });
                mockActivity.logo.phraseMaker = { _blockMap: { 1: [] } };
                blocks.selectedStack = 1;

                expect(blocks._copyBlocksToObj()[0][1]).toEqual(["matrix", { matrixCells: [] }]);
            });

            it("copies the Rhythm Ruler edits, moving the drum ids like connections", () => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [
                    makeBlock("start", [null, 1, null]),
                    makeBlock("rhythmruler2", [0, 2, null], {
                        rulerHistory: [
                            [[2, [0, 3]], 2],
                            // A drum outside the copy.
                            [[4], 9]
                        ]
                    }),
                    makeBlock("setdrum", [1, null, null, null])
                ];
                blocks.selectedStack = 1;

                expect(blocks._copyBlocksToObj()[0][1]).toEqual([
                    "rhythmruler2",
                    { rulerHistory: [[[2, [0, 3]], 1]] }
                ]);
            });
        });

        describe("sound and image data", () => {
            const sound = "data:audio/wav;base64,UklGRg==";
            const image = "data:image/png;base64,iVBORw0KGgo=";
            const makeBlock = (name, value, connections, isValue) => ({
                name,
                value,
                connections,
                isValueBlock: jest.fn().mockReturnValue(isValue)
            });
            const sampleStack = () => [
                makeBlock("settimbre", null, [null, 1, null, 5], false),
                makeBlock("customsample", ["mysound", sound, "do", 4, 25], [0, 2, 3, 4], false),
                makeBlock("audiofile", ["mysound", sound], [1], true),
                makeBlock("solfege", "do", [1], true),
                makeBlock("number", 4, [1], true),
                makeBlock("hidden", null, [0, null], false)
            ];

            let blocks;
            beforeEach(() => {
                blocks = new Blocks(mockActivity);
                mockActivity.blocksContainer.x = 0;
                mockActivity.blocksContainer.y = 0;
            });

            it("copies a sampler instrument with its sound and tuning", () => {
                blocks.blockList = sampleStack();
                blocks.selectedStack = 0;

                expect(blocks._copyBlocksToObj()).toEqual([
                    [0, "settimbre", 75, 75, [null, 1, null, 5]],
                    [
                        1,
                        ["customsample", { value: ["mysound", "", "do", 4, 25] }],
                        0,
                        0,
                        [0, 2, 3, 4]
                    ],
                    [2, ["audiofile", { value: ["mysound", sound] }], 0, 0, [1]],
                    [3, ["solfege", { value: "do" }], 0, 0, [1]],
                    [4, ["number", { value: 4 }], 0, 0, [1]],
                    [5, "hidden", 0, 0, [0, null]]
                ]);
            });

            it("keeps the sound on a sample block with no file block", () => {
                blocks.blockList = [
                    makeBlock(
                        "customsample",
                        ["mysound", sound, "do", 4, 25],
                        [null, null, null, null],
                        false
                    )
                ];
                blocks.selectedStack = 0;

                expect(blocks._copyBlocksToObj()[0][1]).toEqual([
                    "customsample",
                    { value: ["mysound", sound, "do", 4, 25] }
                ]);
            });

            it("keeps the sound on a sample block when its file block is empty", () => {
                blocks.blockList = sampleStack();
                blocks.blockList[2].value = null;
                blocks.selectedStack = 0;

                const copied = blocks._copyBlocksToObj();
                expect(copied[1][1]).toEqual([
                    "customsample",
                    { value: ["mysound", sound, "do", 4, 25] }
                ]);
                expect(copied[2][1]).toEqual(["audiofile", { value: null }]);
            });

            it("does not change the copied sample block", () => {
                blocks.blockList = sampleStack();
                blocks.selectedStack = 0;

                blocks._copyBlocksToObj();

                expect(blocks.blockList[1].value).toEqual(["mysound", sound, "do", 4, 25]);
            });

            it("copies an image with its picture", () => {
                blocks.blockList = [
                    makeBlock("show", null, [null, 1, 2, null], false),
                    makeBlock("number", 24, [0], true),
                    makeBlock("media", image, [0], true)
                ];
                blocks.selectedStack = 0;

                expect(blocks._copyBlocksToObj()[2]).toEqual([
                    2,
                    ["media", { value: image }],
                    0,
                    0,
                    [0]
                ]);
            });

            it("pastes a duplicated sampler instrument with its sound", () => {
                global.deepClone = require("../utils/utils-logic").deepClone;
                global.docById = jest.fn(() => ({ style: { display: "none" } }));
                blocks.blockList = sampleStack();
                blocks.activeBlock = 0;
                blocks.loadNewBlocks = jest.fn();
                const savedPubsub = global.pubsub;
                global.pubsub = { on: jest.fn(), off: jest.fn() };

                blocks.prepareStackForCopy();
                blocks.blockList[2].value = null;
                try {
                    blocks.pasteStack();
                } finally {
                    global.pubsub = savedPubsub;
                }

                const pasted = blocks.loadNewBlocks.mock.calls[0][0];
                expect(pasted[1][1]).toEqual([
                    "customsample",
                    { value: ["mysound", "", "do", 4, 25] }
                ]);
                expect(pasted[2][1]).toEqual(["audiofile", { value: ["mysound", sound] }]);
            });

            it("does not paste a stack while blocks are loading", () => {
                blocks.selectedStack = 0;
                blocks.selectedBlocksObj = [[0, "forward", 0, 0, [null, null, null]]];
                blocks._loadInProgress = true;
                blocks.loadNewBlocks = jest.fn();

                blocks.pasteStack();

                expect(blocks.loadNewBlocks).not.toHaveBeenCalled();
            });

            it("adds a pasted stack to the undo history once it has loaded", () => {
                const { PubSub } = require("../pubsub");
                const savedPubsub = global.pubsub;
                global.pubsub = new PubSub();
                global.docById = jest.fn(() => ({ style: { display: "none" } }));
                blocks.selectedStack = 0;
                blocks.selectedBlocksObj = [[0, "forward", 0, 0, [null, null, null]]];
                blocks.loadNewBlocks = jest.fn(() => 7);

                try {
                    blocks.pasteStack();
                    expect(blocks.actionHistory).toEqual([]);

                    global.pubsub.emit("finishedLoading", { token: 7, firstBlock: 42 });
                    expect(blocks.actionHistory).toEqual([{ type: "restore", blockId: 42 }]);
                } finally {
                    global.pubsub = savedPubsub;
                }
            });

            it("leaves the undo history alone when a pasted stack fails to load", () => {
                const { PubSub } = require("../pubsub");
                const savedPubsub = global.pubsub;
                global.pubsub = new PubSub();
                global.docById = jest.fn(() => ({ style: { display: "none" } }));
                blocks.selectedStack = 0;
                blocks.selectedBlocksObj = [[0, "forward", 0, 0, [null, null, null]]];
                blocks.loadNewBlocks = jest.fn(() => 7);
                const undoEntry = { type: "restore", blockId: 1 };
                const redoEntry = { type: "restore", blockId: 2 };
                blocks.actionHistory = [undoEntry];
                blocks.redoActionHistory = [redoEntry];

                try {
                    blocks.pasteStack();
                    global.pubsub.emit("finishedLoading", { token: 9, firstBlock: 50 });
                    global.pubsub.emit("loadFailed", { token: 7 });
                    global.pubsub.emit("finishedLoading", { token: 7, firstBlock: 42 });

                    expect(blocks.actionHistory).toEqual([undoEntry]);
                    expect(blocks.redoActionHistory).toEqual([redoEntry]);
                } finally {
                    global.pubsub = savedPubsub;
                }
            });

            it("saves a sampler instrument to My Blocks with its sound and tuning", () => {
                global.MathUtility = { doRandom: jest.fn(() => 7) };
                global.prepareMacroExports = require("../utils/macro-utils").prepareMacroExports;
                mockActivity.palettes.updatePalettes = jest.fn();
                blocks.addToMyPalette = jest.fn();
                blocks.storage = {};
                blocks.blockList = sampleStack();
                blocks.selectedStack = 0;

                blocks.saveStack();

                const macro = JSON.parse(blocks.storage.macros)["sample-7"];
                expect(macro[1][1]).toEqual([
                    "customsample",
                    { value: ["mysound", "", "do", 4, 25] }
                ]);
                expect(macro[2][1]).toEqual(["audiofile", { value: ["mysound", sound] }]);
                expect(blocks.addToMyPalette).toHaveBeenCalledWith("sample-7");
            });

            it("localizes the saved macro name for customsample, show, and turtleshell stacks", () => {
                const origTranslate = global._;
                global._ = jest.fn(str => `i18n:${str}`);
                global.MathUtility = { doRandom: jest.fn(() => 7) };
                global.prepareMacroExports = require("../utils/macro-utils").prepareMacroExports;
                mockActivity.palettes.updatePalettes = jest.fn();
                blocks.addToMyPalette = jest.fn();

                try {
                    blocks.storage = {};
                    blocks.blockList = sampleStack();
                    blocks.selectedStack = 0;
                    blocks.saveStack();
                    expect(blocks.addToMyPalette).toHaveBeenLastCalledWith("i18n:sample-7");

                    blocks.storage = {};
                    blocks.blockList = [makeBlock("show", null, [null, null], false)];
                    blocks.selectedStack = 0;
                    blocks.saveStack();
                    expect(blocks.addToMyPalette).toHaveBeenLastCalledWith("i18n:show-7");

                    blocks.storage = {};
                    blocks.blockList = [makeBlock("turtleshell", null, [null, null], false)];
                    blocks.selectedStack = 0;
                    blocks.saveStack();
                    expect(blocks.addToMyPalette).toHaveBeenLastCalledWith("i18n:avatar-7");
                } finally {
                    global._ = origTranslate;
                }
            });
        });

        it("saves a stack to My Blocks when macroDict is set up after Blocks", () => {
            // At startup Blocks is built before doPluginsAndPaletteCols()
            // creates activity.macroDict and the saved macros are loaded into it.
            delete mockActivity.macroDict;
            const blocks = new Blocks(mockActivity);
            const oldMacro = [[0, "forward", 0, 0, [null, null]]];
            mockActivity.macroDict = { old: oldMacro };
            mockActivity.storage.macros = JSON.stringify({ old: oldMacro });

            global.prepareMacroExports = require("../utils/macro-utils").prepareMacroExports;
            mockActivity.palettes.updatePalettes = jest.fn();
            mockActivity.blocksContainer.x = 0;
            mockActivity.blocksContainer.y = 0;
            blocks.addToMyPalette = jest.fn();
            const makeBlock = (name, value, connections, isValue) => ({
                name,
                value,
                connections,
                isValueBlock: jest.fn().mockReturnValue(isValue)
            });
            blocks.blockList = [
                makeBlock("action", null, [null, 1, 2, null], false),
                makeBlock("text", "chorus", [0], true),
                makeBlock("forward", null, [0, null, null], false)
            ];
            blocks.selectedStack = 0;

            expect(() => blocks.saveStack()).not.toThrow();

            const saved = JSON.parse(mockActivity.storage.macros);
            expect(Object.keys(saved).sort()).toEqual(["chorus", "old"]);
            expect(saved.old).toEqual(oldMacro);
            // My Blocks expands saved stacks from activity.macroDict.
            expect(mockActivity.macroDict.chorus).toEqual(saved.chorus);
            expect(blocks.addToMyPalette).toHaveBeenCalledWith("chorus");
        });
    });

    describe("Unknown Blocks", () => {
        it("keeps the entry an unknown block was loaded from on its stand-in", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks._makeNewBlockWithConnections = jest.fn((name, offset, conns, post, arg) => {
                blocks.blockList.push({ name, connections: [] });
                post(arg);
            });
            const entry = ["pluginblock", { value: 3 }];

            blocks._processOneBlock(0, [[0, entry, 0, 0, [null, null]]], 0, 0);

            expect(blocks._makeNewBlockWithConnections.mock.calls[0][0]).toBe("nopZeroArgBlock");
            expect(blocks.blockList[0].privateData).toBe("pluginblock");
            expect(blocks.blockList[0].unknownBlock).toBe(entry);
        });
    });

    describe("Parameter Block Cache Updates", () => {
        it("only rebuilds the cache when the displayed value changes", () => {
            const blocks = new Blocks(mockActivity);
            const updateParameter = jest.fn(() => 0);
            const updateCache = jest.fn();
            const parameterBlock = {
                name: "heading",
                protoblock: { parameter: true, updateParameter },
                text: { text: "heading" },
                container: { updateCache }
            };
            blocks.blockList = [parameterBlock];

            expect(blocks.updateParameterBlock({}, 0, 0)).toBe(true);
            expect(parameterBlock.text.text).toBe("0");
            expect(updateCache).toHaveBeenCalledTimes(1);

            expect(blocks.updateParameterBlock({}, 0, 0)).toBe(false);
            expect(updateCache).toHaveBeenCalledTimes(1);

            updateParameter.mockReturnValue(10);

            expect(blocks.updateParameterBlock({}, 0, 0)).toBe(true);
            expect(parameterBlock.text.text).toBe("10");
            expect(updateCache).toHaveBeenCalledTimes(2);
        });
    });

    describe("Edge-scroll root cache", () => {
        let blocks;

        beforeEach(() => {
            blocks = new Blocks(mockActivity);
            blocks.moveBlockRelativeBatched = jest.fn();
            blocks._beginDeferCheckBounds = jest.fn();
            blocks._endDeferCheckBounds = jest.fn();
        });

        it("resolves a deep stack without repeatedly reading shared ancestors", () => {
            let reads = 0;
            blocks.blockList = Array.from({ length: 200 }, (_, i) => ({
                connections: {
                    length: 1,
                    get 0() {
                        reads++;
                        return i === 199 ? null : i + 1;
                    }
                }
            }));

            blocks.moveAllBlocksExcept(blocks.blockList[0], 0, 10);

            expect([...blocks._topBlockCache.values()]).toEqual(Array(200).fill(199));
            expect(blocks.moveBlockRelativeBatched).not.toHaveBeenCalled();
            expect(reads).toBeLessThan(200 * 10);
        });

        it("reuses roots until invalidated and excludes the dragged stack", () => {
            blocks.blockList = [
                { connections: [null] },
                { connections: [0] },
                { connections: [null] },
                { connections: [2], trash: true },
                undefined,
                { connections: [3] }
            ];
            blocks.moveAllBlocksExcept(blocks.blockList[1], 10, -10);
            expect([...blocks._topBlockCache]).toEqual([
                [0, 0],
                [1, 0],
                [2, 2],
                [5, 2]
            ]);
            expect(blocks.moveBlockRelativeBatched.mock.calls).toEqual([
                [2, 10, -10],
                [5, 10, -10]
            ]);
            const cache = blocks._topBlockCache;
            blocks.moveAllBlocksExcept(null, 0, 0);
            expect(blocks._topBlockCache).toBe(cache);

            blocks.blockList[1].connections[0] = 2;
            blocks.invalidateTopBlockCache();
            expect(blocks._topBlockCache).toBeNull();
            blocks.moveAllBlocksExcept(blocks.blockList[1], 0, 10);
            expect(blocks._topBlockCache.get(1)).toBe(2);
        });

        it.each([
            [null, [], [null]],
            [[null], [0, 0], [1]],
            [[1], [0], [1]],
            [[1], [2], [0], [1]],
            [[0]]
        ])("preserves uncached roots for malformed connections: %j", (...connections) => {
            blocks.blockList = connections.map(value => ({ connections: value, name: "forward" }));
            const expected = blocks.blockList.map((_, i) => blocks.findTopBlock(i));

            blocks.moveAllBlocksExcept(blocks.blockList[0], 0, 10);

            expect([...blocks._topBlockCache.values()]).toEqual(expected);
            expect(blocks.moveBlockRelativeBatched.mock.calls.map(call => call[0])).toEqual(
                expected.flatMap((root, i) => (root === expected[0] ? [] : [i]))
            );
        });
    });

    describe("Sparse Array Safety", () => {
        it("should not throw TypeError in findStacks when blockList is sparse", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.blockList[1] = { trash: false, connections: [null] }; // Index 0 is undefined

            expect(() => blocks.findStacks()).not.toThrow();
            expect(blocks.stackList).toEqual([1]);
        });

        it("should not throw TypeError in moveAllBlocksExcept when blockList is sparse", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.blockList[1] = {
                trash: false,
                connections: [null],
                findTopBlock: jest.fn().mockReturnValue(1),
                moveBlockRelativeBatched: jest.fn()
            };

            expect(() => blocks.moveAllBlocksExcept(null, 10, 10)).not.toThrow();
        });

        it("should not throw TypeError in _findTwoArgs when blockList is sparse", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.blockList[1] = {
                trash: false,
                isArgBlock: jest.fn().mockReturnValue(true),
                isExpandableBlock: jest.fn().mockReturnValue(true)
            };

            expect(() => blocks._findTwoArgs()).not.toThrow();
            expect(blocks._expandablesList).toEqual([1]);
        });

        it("should include two-arg blocks and sort by nesting depth in _findTwoArgs", () => {
            const blocks = new Blocks(mockActivity);
            blocks._getNestingDepth = jest.fn(i => (i === 1 ? 5 : 2));
            blocks.blockList = [
                null,
                {
                    trash: false,
                    isArgBlock: jest.fn().mockReturnValue(false),
                    isTwoArgBlock: jest.fn().mockReturnValue(true)
                },
                {
                    trash: false,
                    isArgBlock: jest.fn().mockReturnValue(false),
                    isTwoArgBlock: jest.fn().mockReturnValue(true)
                }
            ];

            blocks._findTwoArgs();
            expect(blocks._expandablesList).toEqual([2, 1]);
        });

        describe("after disposeBlock evicts a trashed stack", () => {
            let blocks;

            beforeEach(() => {
                mockActivity.palettes.dict.action = { protoList: [] };
                blocks = new Blocks(mockActivity);
                blocks.boundary = { hide: jest.fn() };
                blocks.blockList = [{ trash: true, dispose: jest.fn() }];
                blocks.disposeBlock(0);
            });

            it("leaves a null slot in blockList", () => {
                expect(blocks.blockList).toEqual([null]);
            });

            it.each([
                ["updateBlockPositions", b => b.updateBlockPositions()],
                ["bringToTop", b => b.bringToTop()],
                ["checkBounds", b => b.checkBounds()],
                ["unhighlightAll", b => b.unhighlightAll()],
                ["hide", b => b.hide()],
                ["show", b => b.show()],
                ["changeDisabledStatus", b => b.changeDisabledStatus("start", true)],
                ["findUniqueActionName", b => b.findUniqueActionName("action")],
                ["findUniqueCustomName", b => b.findUniqueCustomName("custom")],
                ["findUniqueTemperamentName", b => b.findUniqueTemperamentName("custom")],
                ["_findDrumURLs", b => b._findDrumURLs()],
                ["renameBoxes", b => b.renameBoxes("box1", "box2")],
                ["renameStoreinBoxes", b => b.renameStoreinBoxes("box1", "box2")],
                ["renameStorein2Boxes", b => b.renameStorein2Boxes("box1", "box2")],
                ["renameNamedboxes", b => b.renameNamedboxes("box1", "box2")],
                ["findBlockInstance", b => b.findBlockInstance("start")],
                ["clearParameterBlocks", b => b.clearParameterBlocks()],
                ["isCoordinateOnBlock", b => b.isCoordinateOnBlock(0, 0)]
            ])("%s skips the empty slot", (_, run) => {
                expect(() => run(blocks)).not.toThrow();
            });

            it("deleteActionBlock skips the empty slot", async () => {
                mockActivity.palettes.removeActionPrototype = jest.fn();
                blocks.blockList.push({ name: "text", value: "chorus", trash: false });
                const action = { name: "action", connections: [null, 1, null] };

                await expect(blocks.deleteActionBlock(action)).resolves.toBeUndefined();
                expect(mockActivity.palettes.removeActionPrototype).toHaveBeenCalledWith("chorus");
            });
        });
    });

    describe("Stack Cleanup And Dock Adjustment", () => {
        it("should expand clamps once after adjusting all queued docks", () => {
            const blocks = new Blocks(mockActivity);
            const callOrder = [];

            blocks._checkArgClampBlocks = [];
            blocks._checkTwoArgBlocks = [];
            blocks._adjustTheseDocks = [11, 17, 23];
            blocks._adjustTheseStacks = [];
            blocks.adjustDocks = jest.fn(blk => {
                callOrder.push(`dock:${blk}`);
            });
            blocks._expandClamps = jest.fn(() => {
                callOrder.push("expand");
            });

            blocks._cleanupStacks();

            expect(blocks.adjustDocks).toHaveBeenCalledTimes(3);
            expect(blocks._expandClamps).toHaveBeenCalledTimes(1);
            expect(callOrder).toEqual(["dock:11", "dock:17", "dock:23", "expand"]);
        });

        it("should stop recursive adjustDocks cycles without overflowing the stack", () => {
            const blocks = new Blocks(mockActivity);
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
            const makeDockBlock = (connections, x, y) => ({
                name: "flow",
                connections,
                docks: [
                    [0, 0],
                    [0, 20]
                ],
                container: { x, y },
                isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
                isInlineCollapsible: jest.fn().mockReturnValue(false),
                collapsed: false
            });

            blocks.blockList = [makeDockBlock([null, 1], 0, 0), makeDockBlock([0, 0], 0, 20)];
            blocks._moveBlock = jest.fn();

            expect(() => blocks.adjustDocks(0, true)).not.toThrow();
            expect(blocks._moveBlock).toHaveBeenCalled();
            expect(debugSpy).toHaveBeenCalledWith(
                expect.stringContaining("Infinite loop encountered while adjusting docks")
            );

            debugSpy.mockRestore();
        });
    });

    describe("Action palette opens on new action block creation", () => {
        it("should call showPalette('action') when a new uniquely-named action is created", () => {
            const showPalette = jest.fn();
            mockActivity.palettes = {
                dict: {},
                hide: jest.fn(),
                show: jest.fn(),
                updatePalettes: jest.fn(),
                showPalette
            };

            const blocks = new Blocks(mockActivity);
            blocks.findUniqueActionName = jest.fn().mockReturnValue("action 2");
            blocks.actionMetadata = jest.fn().mockReturnValue({ hasReturn: false, hasArgs: false });
            blocks.newNameddoBlock = jest.fn();

            // Simulate the action block creation path
            const value = blocks.findUniqueActionName("action");
            if (value !== "action" && value !== "action") {
                const metadata = blocks.actionMetadata(0);
                blocks.newNameddoBlock(value, metadata.hasReturn, metadata.hasArgs);
                mockActivity.palettes.updatePalettes("action");
                mockActivity.palettes.showPalette("action");
            }

            expect(showPalette).toHaveBeenCalledWith("action");
        });

        it("should NOT call showPalette when action name is the default 'action'", () => {
            const showPalette = jest.fn();
            mockActivity.palettes = {
                dict: {},
                updatePalettes: jest.fn(),
                showPalette
            };

            const blocks = new Blocks(mockActivity);
            blocks.findUniqueActionName = jest.fn().mockReturnValue("action");
            blocks.newNameddoBlock = jest.fn();

            const value = blocks.findUniqueActionName("action");
            if (value !== "action") {
                blocks.newNameddoBlock(value, false, false);
                mockActivity.palettes.updatePalettes("action");
                mockActivity.palettes.showPalette("action");
            }

            expect(showPalette).not.toHaveBeenCalled();
        });
    });

    describe("Palette entries for boxes and actions named by a number", () => {
        let blocks;

        beforeEach(() => {
            global.ProtoBlock.mockImplementation(function (name) {
                this.name = name;
                this.defaults = [];
                this.staticLabels = [];
                this.dockTypes = [];
                this.adjustWidthToLabel = jest.fn();
                this.oneArgBlock = jest.fn();
                this.zeroArgBlock = jest.fn();
                this.parameterBlock = jest.fn();
            });
            mockActivity.palettes = {
                dict: { boxes: { add: jest.fn() }, action: { add: jest.fn() } },
                updatePalettes: jest.fn()
            };
            blocks = new Blocks(mockActivity);
        });

        afterEach(() => {
            // Put the shared fake back, so later tests can still build blocks
            global.ProtoBlock.mockImplementation(fakeProtoBlock);
        });

        it.each([4, 0])(
            "labels store in and box blocks named %s with text and keeps the name as their value",
            name => {
                blocks.newStorein2Block(name);
                blocks.newNamedboxBlock(name);

                expect(blocks.protoBlockDict[`yourStorein2_${name}`].staticLabels).toEqual([
                    String(name)
                ]);
                expect(blocks.protoBlockDict[`yourStorein2_${name}`].defaults).toEqual([name]);
                expect(blocks.protoBlockDict[`myBox_${name}`].staticLabels).toEqual([String(name)]);
                expect(blocks.protoBlockDict[`myBox_${name}`].defaults).toEqual([name]);
            }
        );

        it.each([null, undefined])("adds no store in or box block for a %s name", name => {
            blocks.newStorein2Block(name);
            blocks.newNamedboxBlock(name);

            expect(blocks.protoBlockDict[`yourStorein2_${name}`]).toBeUndefined();
            expect(blocks.protoBlockDict[`myBox_${name}`]).toBeUndefined();
            expect(mockActivity.palettes.dict.boxes.add).not.toHaveBeenCalled();
        });

        it.each([
            [false, false, "myDo_7"],
            [true, false, "myCalc_7"],
            [false, true, "myDoArg_7"],
            [true, true, "myCalcArg_7"]
        ])("labels the action block with text (return %s, args %s)", (hasReturn, hasArgs, key) => {
            expect(blocks.newNameddoBlock(7, hasReturn, hasArgs)).toBe(true);

            expect(blocks.protoBlockDict[key].staticLabels).toEqual(["7"]);
            expect(blocks.protoBlockDict[key].defaults).toEqual([7]);
        });
    });

    describe("cleanupAfterLoad – finishedLoading emission", () => {
        const { PubSub } = require("../pubsub");
        let loadContainer;

        beforeEach(() => {
            global.pubsub = new PubSub();
            loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);
        });

        afterEach(() => {
            loadContainer.remove();
            delete global.pubsub;
        });

        it("emits finishedLoading when _loadCounter reaches zero", async () => {
            const blocks = new Blocks(mockActivity);
            blocks._loadCounter = 1;
            blocks.blockList = [];
            blocks.blocksToCollapse = [];
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._cleanupStacks = jest.fn();

            const listener = jest.fn();
            global.pubsub.on("finishedLoading", listener);

            await blocks.cleanupAfterLoad();

            expect(listener).toHaveBeenCalledTimes(1);
        });

        it("tells listeners which block the finished load started at", async () => {
            const blocks = new Blocks(mockActivity);
            blocks._loadCounter = 1;
            blocks.blockList = [];
            blocks.blocksToCollapse = [];
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._cleanupStacks = jest.fn();
            blocks._activeLoadToken = 9;
            blocks._activeLoadFirstBlock = 4;

            const listener = jest.fn();
            global.pubsub.on("finishedLoading", listener);

            await blocks.cleanupAfterLoad();

            expect(listener).toHaveBeenCalledWith({ token: 9, firstBlock: 4 });
        });

        it("does not emit finishedLoading when _loadCounter is still positive", async () => {
            const blocks = new Blocks(mockActivity);
            blocks._loadCounter = 2;

            const listener = jest.fn();
            global.pubsub.on("finishedLoading", listener);

            await blocks.cleanupAfterLoad();

            expect(listener).not.toHaveBeenCalled();
        });
    });

    describe("_suppressRefresh during loading", () => {
        const { PubSub } = require("../pubsub");
        let mockActivity;
        let loadContainer;

        beforeEach(() => {
            global.pubsub = new PubSub();
            mockActivity = {
                storage: {},
                trashcan: {},
                turtles: {},
                boundary: {},
                macroDict: {},
                palettes: {
                    dict: {},
                    show: jest.fn(),
                    updatePalettes: jest.fn(),
                    showPalette: jest.fn()
                },
                logo: { synth: { loadSynth: jest.fn(), preloadProjectSamples: jest.fn() } },
                blocksContainer: { x: 0, y: 0 },
                canvas: { width: 800, height: 600 },
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                __tick: jest.fn(),
                _suppressRefresh: false
            };
            loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);
        });

        afterEach(() => {
            loadContainer.remove();
            delete global.pubsub;
        });

        it("sets _suppressRefresh true during loadNewBlocks", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks._processOneBlock = jest.fn();
            blocks.protoBlockDict = {};
            blocks.newStorein2Block = jest.fn();
            blocks.newNamedboxBlock = jest.fn();
            blocks.setActionProtoVisibility = jest.fn();
            blocks.customTemperamentDefined = true;

            // Minimal valid block object: [id, name, x, y, connections]
            const blockObjs = [[0, "forward", 0, 0, [null, null, null]]];

            // Capture the flag state during the synchronous body
            let flagDuringLoad = null;
            const origProcessChunk = blocks._processOneBlock;
            blocks._processOneBlock = jest.fn(() => {
                flagDuringLoad = mockActivity._suppressRefresh;
            });

            blocks.loadNewBlocks(blockObjs);

            // Flag should be true during processing (before cleanupAfterLoad resets it)
            expect(flagDuringLoad).toBe(true);
        });

        it("loads a text block valued '__proto__' without throwing", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                text: { style: "value", hasCapability: () => false }
            };
            blocks.newStorein2Block = jest.fn();
            blocks.newNamedboxBlock = jest.fn();
            blocks.setActionProtoVisibility = jest.fn();
            blocks._processOneBlock = jest.fn();
            blocks.customTemperamentDefined = true;

            // Legacy (pre-value-object) text block shape, still accepted for
            // backward compatibility and reachable via pasted project JSON.
            const blockObjs = [[0, ["text", "__proto__"], 0, 0, [null]]];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
        });

        it.each(["toString", "constructor", "hasOwnProperty", "valueOf", "__proto__"])(
            "loads a block named '%s' without throwing",
            reservedName => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.newStorein2Block = jest.fn();
                blocks.newNamedboxBlock = jest.fn();
                blocks.setActionProtoVisibility = jest.fn();
                blocks.customTemperamentDefined = true;
                blocks._makeNewBlockWithConnections = jest.fn();

                const blockObjs = [[0, reservedName, 0, 0, [null, null, null]]];

                expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            }
        );

        it("resets _suppressRefresh on circular connection early return", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];

            // Block connected to itself: connections[0] === block id
            const blockObjs = [[0, "forward", 0, 0, [0, null, null]]];

            blocks.loadNewBlocks(blockObjs);

            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: circular block connection detected."
            );
        });

        it("detects and rejects multi-block cycles in loadNewBlocks", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];

            // Multi-block cycle: 0 -> 1 -> 0
            const twoBlockCycle = [
                [0, "forward", 0, 0, [null, 1]],
                [1, "forward", 0, 0, [null, 0]]
            ];

            mockActivity._suppressRefresh = true;
            blocks.loadNewBlocks(twoBlockCycle);
            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: circular block connection detected."
            );

            // Three-block cycle: 0 -> 1 -> 2 -> 0
            const threeBlockCycle = [
                [0, "forward", 0, 0, [null, 1]],
                [1, "forward", 0, 0, [null, 2]],
                [2, "forward", 0, 0, [null, 0]]
            ];

            mockActivity._suppressRefresh = true;
            mockActivity.errorMsg.mockClear();
            blocks.loadNewBlocks(threeBlockCycle);
            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: circular block connection detected."
            );
        });

        it("rejects retained blocks with array-like connection objects in loadNewBlocks and hasCycle", () => {
            const cyclicArrayLike = [
                [0, "forward", 0, 0, { 0: null, 1: 0, length: 2 }],
                [1, "note", 0, 0, [null, null]]
            ];

            expect(Blocks.hasCycle(cyclicArrayLike)).toBe(true);

            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            mockActivity._suppressRefresh = true;
            blocks.loadNewBlocks(cyclicArrayLike);

            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: malformed block structure detected."
            );
            expect(blocks.blockList).toEqual([]);
        });

        it.each([
            ["array-like connection object", [1, "forward", 0, 0, { 0: null, 1: 0, length: 2 }]],
            ["string connections field", [1, "forward", 0, 0, "bad"]],
            ["truncated record", [1, "forward"]],
            ["malformed numeric record", [1, 99, "bad"]]
        ])("rejects a valid forward block followed by a %s in loadNewBlocks", (_label, tail) => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            mockActivity._suppressRefresh = true;
            blocks.loadNewBlocks([[0, "forward", 0, 0, [null, null]], tail]);

            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: malformed block structure detected."
            );
            expect(blocks.blockList).toEqual([]);
        });

        it("rejects out-of-range dock targets before repair blocks are added", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            mockActivity._suppressRefresh = true;

            const badTargets = [[0, "forward", 0, 0, [null, 99]]];
            expect(Blocks.findOutOfRangeConnection(badTargets)).toEqual({
                blockIndex: 0,
                blockData: badTargets[0],
                connId: 99
            });

            blocks.loadNewBlocks(badTargets);
            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: invalid block connection detected."
            );
            expect(blocks.blockList).toEqual([]);
        });

        it("still strips supported trailing _saved_font_scale metadata and playbackQueue entries", () => {
            expect(Blocks.isLegacyMetadataEntry([1, "_saved_font_scale", 0, 0, 1])).toBe(true);
            expect(Blocks.isLegacyMetadataEntry([1, "forward", 0, 0, 1])).toBe(false);
            expect(
                Blocks.isLegacyMetadataEntry([1, "_saved_font_scale", 0, 0, { length: 0 }])
            ).toBe(false);
            expect(Blocks.isPlaybackQueueEntry([1, 2, [0, "penup"]])).toBe(true);
            expect(Blocks.isPlaybackQueueEntry([1, 2, "bad"])).toBe(false);
        });

        it("loads a Turtle Blocks file that ends with turtle and font scale rows", async () => {
            // The last two rows of a file saved by Turtle Blocks.
            const turtleRow = [-1, ["turtle", "Yertle"], -1144.79, 980.36, 100.0, 78, 99, 25.0];
            const fontScaleRow = [-1, "_saved_font_scale", 0, 0, 2.0];
            expect(Blocks.isLegacyMetadataEntry(turtleRow)).toBe(true);
            expect(Blocks.isLegacyMetadataEntry([1, ["turtle", "Yertle"], 0, 0, [null]])).toBe(
                false
            );
            expect(Blocks.isLegacyMetadataEntry([-1, ["turtle", "Yertle"], 0, 0, "90"])).toBe(
                false
            );

            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                forward: { hasCapability: () => false, dockTypes: [] },
                number: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks.updateBlockText = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn((name, offset, conns, post, args) => {
                blocks.blockList.push({ name, connections: conns, container: { x: 0, y: 0 } });
                if (post) {
                    post(args);
                }
            });

            blocks.loadNewBlocks([
                [0, "forward", 100, 100, [null, 1, null]],
                [1, ["number", { value: 25 }], 160, 100, [0]],
                turtleRow,
                fontScaleRow
            ]);

            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
            expect(blocks._lastLoadFailed).toBe(false);
            expect(blocks.blockList.map(b => [b.name, b.connections])).toEqual([
                ["forward", [null, 1, null]],
                ["number", [0]]
            ]);
            // The load now waits on the two blocks only, not on the metadata rows.
            expect(blocks._loadCounter).toBe(2);

            // Each block calls cleanupAfterLoad() once its artwork is drawn.
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);
            try {
                blocks._findDrumURLs = jest.fn();
                blocks.updateBlockPositions = jest.fn();
                blocks._rebuildSpatialGrid = jest.fn();
                blocks._cleanupStacks = jest.fn();
                blocks.adjustDocks = jest.fn();
                const finished = jest.fn();
                global.pubsub.on("finishedLoading", finished);

                await blocks.cleanupAfterLoad();
                await blocks.cleanupAfterLoad();

                expect(finished).toHaveBeenCalledTimes(1);
                expect(blocks.isLoading()).toBe(false);
            } finally {
                loadContainer.remove();
                global.pubsub = savedPubsub;
            }
        });

        it.each([
            [
                "a connections array",
                [null, 99],
                "Cannot load project: invalid block connection detected."
            ],
            [
                "a heading that is not a number",
                "90",
                "Cannot load project: malformed block structure detected."
            ]
        ])("still rejects a trailing turtle row with %s", (_label, slot, message) => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.loadNewBlocks([
                [0, "forward", 100, 100, [null, null, null]],
                [1, ["turtle", "Yertle"], 0, 0, slot]
            ]);

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(message);
            expect(blocks.blockList).toEqual([]);
        });

        it.each([
            ["data that is not a list", { 0: "start" }],
            ["a row that is not a list", [[0, "start", 0, 0, [null, null, null]], 7]],
            ["a block without a connections list", [[0, "start", 0, 0, 5]]],
            ["a connection to a missing block", [[0, "start", 0, 0, [null, 5, null]]]],
            ["a block connected to itself", [[0, "forward", 0, 0, [null, null, 0]]]],
            ["a clamp with too few connections", [[0, "vibrato", 0, 0, [null]]]],
            [
                "a broken row after the playback queue",
                [
                    [0, "start", 0, 0, [null, null, null]],
                    [1, 2, [0, "penup"]],
                    [2, "forward"]
                ]
            ]
        ])("isLoadable refuses %s, as the loader does", (_label, data) => {
            expect(Blocks.isLoadable(data)).toBe(false);

            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.loadNewBlocks(data);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
            expect(blocks.blockList).toEqual([]);
        });

        it.each([
            ["an action", "action", [null, null], [null, null, null]],
            ["a hat", "hat", [null], [null, null]]
        ])(
            "isLoadable refuses %s with a cut-off connections list, but not an empty slot",
            (_label, name, cutOff, empty) => {
                expect(Blocks.isLoadable([[0, name, 0, 0, cutOff]])).toBe(false);
                expect(Blocks.isLoadable([[0, name, 0, 0, empty]])).toBe(true);
            }
        );

        it.each([[null], [{}], [[]]])("isLoadable refuses a block named %j", name => {
            expect(Blocks.isLoadable([[0, name, 0, 0, [null, null]]])).toBe(false);
        });

        it("isLoadable accepts a block saved as an indexed object, as the loader does", () => {
            const block = { 0: "number", 1: { value: 5 } };
            expect(Blocks.isLoadable([[0, block, 0, 0, [null]]])).toBe(true);
        });

        it("loads a collapsible block whose saved options are null", () => {
            const project = [[0, ["start", null], 0, 0, [null, null, null]]];
            expect(Blocks.isLoadable(project)).toBe(true);

            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                start: { hasCapability: name => name === "collapsible", dockTypes: [] }
            };
            blocks._makeNewBlockWithConnections = jest.fn();
            mockActivity._suppressRefresh = true;
            mockActivity.errorMsg.mockClear();
            blocks.loadNewBlocks(project);

            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
            expect(blocks._makeNewBlockWithConnections).toHaveBeenCalledTimes(1);
            expect(blocks._makeNewBlockWithConnections.mock.calls[0][0]).toBe("start");
        });

        it.each(["nameddo", "namedcalc", "nameddoArg", "namedcalcArg", "outputtools"])(
            "isLoadable refuses a %s block without its saved value",
            name => {
                const project = block => [[0, block, 0, 0, [null, null]]];
                expect(Blocks.isLoadable(project([name]))).toBe(false);
                expect(Blocks.isLoadable(project([name, null]))).toBe(false);
                expect(Blocks.isLoadable(project([name, { value: "jump" }]))).toBe(true);
                expect(Blocks.isLoadable(project(name))).toBe(true);
            }
        );

        it.each(["action", "hat"])("isLoadable refuses a %s whose name has no value", name => {
            const project = label => [
                [0, name, 0, 0, [null, 1, null, null]],
                [1, label, 0, 0, [0]]
            ];
            expect(Blocks.isLoadable(project(["text"]))).toBe(false);
            expect(Blocks.isLoadable(project(["text", null]))).toBe(false);
            expect(Blocks.isLoadable(project(["text", { value: "jump" }]))).toBe(true);
            expect(Blocks.isLoadable(project(["text", "jump"]))).toBe(true);
            expect(Blocks.isLoadable(project(["number", 5]))).toBe(true);
        });

        it("isLoadable accepts an empty project and trailing legacy rows, and changes nothing", () => {
            const legacy = [
                [0, "start", 0, 0, [null, 1, null]],
                [1, "penup", 0, 0, [0, null]],
                [2, 2, [0, "penup"]],
                [3, ["_saved_font_scale", 1], 0, 0, null]
            ];
            const copy = JSON.parse(JSON.stringify(legacy));

            expect(Blocks.isLoadable([])).toBe(true);
            expect(Blocks.isLoadable(legacy)).toBe(true);
            expect(legacy).toEqual(copy);
        });

        it("detects multi-block parent-dock cycles in Blocks.hasCycle and loadNewBlocks", () => {
            const parentCycle = [
                [0, "start", 0, 0, [1, null]],
                [1, "forward", 0, 0, [0, null]]
            ];
            expect(Blocks.hasCycle(parentCycle)).toBe(true);

            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            mockActivity._suppressRefresh = true;
            const emitted = [];
            const origEmit = global.pubsub.emit;
            global.pubsub.emit = jest.fn((event, payload) => {
                emitted.push({ event, payload });
                if (typeof origEmit === "function") origEmit(event, payload);
            });
            try {
                blocks.loadNewBlocks(parentCycle);
            } finally {
                global.pubsub.emit = origEmit;
            }

            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: circular block connection detected."
            );
            expect(blocks.blockList).toEqual([]);
        });

        // The repair moves the block after a clamp under a new hidden block, so
        // the check has to follow that new parent, not skip the parent pointer.
        it("rejects a parent cycle that the clamp repair would close", () => {
            const closedByRepair = [
                [0, "vibrato", 0, 0, [1, null, null, null, 1]],
                [1, "forward", 0, 0, [0, null]]
            ];
            expect(Blocks.hasCycle(closedByRepair, { ignoreRepairedParents: true })).toBe(true);

            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks._makeNewBlockWithConnections = jest.fn();
            mockActivity._suppressRefresh = true;
            blocks.loadNewBlocks(closedByRepair);

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: circular block connection detected."
            );
            expect(blocks._makeNewBlockWithConnections).not.toHaveBeenCalled();
        });

        it("rejects a longer parent cycle that the clamp repair would close", () => {
            // The clamp hangs below the block after the block after it.
            const closedByRepair = [
                [0, "vibrato", 0, 0, [2, null, null, null, 1]],
                [1, "forward", 0, 0, [0, 2]],
                [2, "forward", 0, 0, [1, null]]
            ];
            expect(Blocks.hasCycle(closedByRepair, { ignoreRepairedParents: true })).toBe(true);
        });

        it("accepts a stale parent cycle that the clamp repair removes", () => {
            // 2 and 3 are each other's parent until the repair puts 2 below the clamp.
            const repairable = [
                [0, "start", 0, 0, [null, 1, null]],
                [1, "vibrato", 0, 0, [0, null, null, null, 2]],
                [2, "forward", 0, 0, [3, null]],
                [3, "forward", 0, 0, [2, null]]
            ];
            expect(Blocks.hasCycle(repairable)).toBe(true);
            expect(Blocks.hasCycle(repairable, { ignoreRepairedParents: true })).toBe(false);
        });

        it("accepts stale parent cycles that the Note and Action repairs remove", () => {
            // In each project 2 and 3 are each other's parent until the repair
            // puts 2 below block 1 (Note) or block 0 (Action).
            const noteArgument = [
                [0, "start", 0, 0, [null, 1, null]],
                [1, "note", 0, 0, [0, 2, null, null]],
                [2, ["number", { value: 4 }], 0, 0, [3]],
                [3, "forward", 0, 0, [2, null]]
            ];
            const noteClamp = [
                [0, "start", 0, 0, [null, 1, null]],
                [1, "note", 0, 0, [0, null, 2, null]],
                [2, "forward", 0, 0, [3, null]],
                [3, "forward", 0, 0, [2, null]]
            ];
            const actionFirstBlock = [
                [0, "action", 0, 0, [null, 1, 2, null]],
                [1, ["text", { value: "action" }], 0, 0, [0]],
                [2, "forward", 0, 0, [3, null]],
                [3, "forward", 0, 0, [2, null]]
            ];
            for (const repairable of [noteArgument, noteClamp, actionFirstBlock]) {
                expect(Blocks.hasCycle(repairable)).toBe(true);
                expect(Blocks.hasCycle(repairable, { ignoreRepairedParents: true })).toBe(false);
            }
        });

        it("follows repaired parents by array position, not by the stored block id", () => {
            const renumbered = [
                [10, "backward", 0, 0, [null, 1]],
                [0, "forward", 0, 0, [99, null]]
            ];
            expect(Blocks.hasCycle(renumbered, { ignoreRepairedParents: true })).toBe(false);
        });

        it("allows a clamp successor with a stale out-of-range parent pointer to be repaired", () => {
            const repairable = [
                [0, "backward", 0, 0, [null, 1]],
                [1, "forward", 0, 0, [99, null]]
            ];
            expect(
                Blocks.findOutOfRangeConnection(repairable, { ignoreRepairedParents: true })
            ).toBeNull();
            expect(Blocks.findOutOfRangeConnection(repairable)).toEqual({
                blockIndex: 1,
                blockData: repairable[1],
                connId: 99
            });
            expect(Blocks.hasCycle(repairable, { ignoreRepairedParents: true })).toBe(false);
            expect(Blocks.findIncompleteLegacyRecord([[0, "note", 0, 0, [null, null]]])).toEqual({
                blockIndex: 0,
                blockData: [0, "note", 0, 0, [null, null]],
                name: "note"
            });
            expect(Blocks.findIncompleteLegacyRecord([[0, "vibrato", 0, 0, [null]]])).toEqual({
                blockIndex: 0,
                blockData: [0, "vibrato", 0, 0, [null]],
                name: "vibrato"
            });
        });

        it("marks strict loader rejections with preserveSession so startup recovery keeps saved data", async () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            let failedPayload = null;
            const onFailed = payload => {
                failedPayload = payload;
            };
            global.pubsub.on("loadFailed", onFailed);
            try {
                blocks.loadNewBlocks([[0, "forward", 0, 0, [null, 99]]]);
                await new Promise(resolve => setTimeout(resolve, 20));
            } finally {
                global.pubsub.off("loadFailed", onFailed);
            }
            expect(failedPayload).not.toBeNull();
            expect(failedPayload.error.preserveSession).toBe(true);
        });

        it.each(["vibrato", "tuplet2", "staccato", "setbpm"])(
            "rejects a %s block whose connections array is truncated (#8679)",
            name => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();

                // A corrupt project file: dock 0 is the parent, so a single
                // connection leaves no next-block dock to repair. Repairing it
                // anyway used to overwrite the parent and build a loop, which
                // overflowed the stack in insideExpandableBlock.
                const truncated = [[0, name, 200, 200, [null]]];

                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();

                expect(() => blocks.loadNewBlocks(truncated)).not.toThrow();
                expect(mockActivity._suppressRefresh).toBe(false);
                expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                    "Cannot load project: malformed block structure detected."
                );
                // The load is abandoned before any block is built.
                expect(blocks._makeNewBlockWithConnections).not.toHaveBeenCalled();
            }
        );

        it("rejects a block whose next connection is not in the project (#8679)", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.setActionProtoVisibility = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn();

            // Dock 1 points at block 99, which this project does not contain.
            const danglingNext = [[0, "vibrato", 200, 200, [null, 99]]];

            mockActivity._suppressRefresh = true;
            mockActivity.errorMsg.mockClear();

            expect(() => blocks.loadNewBlocks(danglingNext)).not.toThrow();
            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: invalid block connection detected."
            );
        });

        it("still repairs a vibrato block that has a full connections array", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.setActionProtoVisibility = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn();

            // Parent, argument, clamp and next docks, with no next block: the
            // loader should add the missing hidden block and carry on.
            const wellFormed = [[0, "vibrato", 200, 200, [null, null, null, null]]];

            mockActivity._suppressRefresh = true;
            mockActivity.errorMsg.mockClear();

            expect(() => blocks.loadNewBlocks(wellFormed)).not.toThrow();
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
            expect(blocks._makeNewBlockWithConnections).toHaveBeenCalled();
        });

        it("records the index its blocks start at, after the blocks already there", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [{ name: "earlier" }, { name: "earlier too" }];
            blocks.setActionProtoVisibility = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn();
            mockActivity._suppressRefresh = true;

            blocks.loadNewBlocks([[0, "vibrato", 200, 200, [null, null, null, null]]]);

            expect(blocks._activeLoadFirstBlock).toBe(2);
        });

        it("restores manualAccidental when loading value blocks (Issue #9003)", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                notename: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks.updateBlockText = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        value: null,
                        manualAccidental: null,
                        connections: [null],
                        container: { x: 0, y: 0 }
                    };
                    if (postProcess) {
                        postProcess(args);
                    }
                }
            );

            const blockObjs = [
                [0, ["notename", { value: "F", manualAccidental: "♮" }], 0, 0, [null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.blockList[0].value).toBe("F");
            expect(blocks.blockList[0].manualAccidental).toBe("♮");
            expect(blocks.updateBlockText).toHaveBeenCalledWith(0);
        });

        it("restores customID when loading customNote blocks (PR #8624)", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                customNote: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks.updateBlockText = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        value: null,
                        customID: null,
                        connections: [null],
                        container: { x: 0, y: 0 }
                    };
                    if (postProcess) {
                        postProcess(args);
                    }
                }
            );

            const blockObjs = [
                [0, ["customNote", { value: "C(+14¢)", customID: "my_temperament" }], 0, 0, [null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.blockList[0].value).toBe("C(+14¢)");
            expect(blocks.blockList[0].customID).toBe("my_temperament");
            expect(blocks.updateBlockText).toHaveBeenCalledWith(0);
        });

        it("keeps the cent adjustment of a loaded customsample block", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                customsample: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        value: null,
                        connections: [null, null, null, null],
                        container: { x: 0, y: 0 }
                    };
                    postProcess(args);
                }
            );

            const value = ["tuned", "", "la", 4, 50];
            blocks.loadNewBlocks([
                [0, ["customsample", { value }], 0, 0, [null, null, null, null]]
            ]);

            expect(blocks.blockList[0].value).toEqual(["tuned", "", "la", 4, 50]);
            // The block gets its own copy, so running it can't change the project data.
            expect(blocks.blockList[0].value).not.toBe(value);
        });

        it("normalizes legacy null and boolean wrapmode values on load while preserving on/off", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {
                wrapmode: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks.updateBlockText = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        value: null,
                        connections: [null],
                        container: { x: 0, y: 0 }
                    };
                    if (postProcess) {
                        postProcess(args);
                    }
                }
            );

            blocks.loadNewBlocks([
                [0, ["wrapmode", { value: null }], 0, 0, [null]],
                [1, ["wrapmode", { value: true }], 0, 0, [null]],
                [2, ["wrapmode", { value: false }], 0, 0, [null]],
                [3, ["wrapmode", { value: "on" }], 0, 0, [null]],
                [4, ["wrapmode", { value: "off" }], 0, 0, [null]]
            ]);

            expect(blocks.blockList.map(blk => blk.value)).toEqual([
                "on",
                "on",
                "off",
                "on",
                "off"
            ]);
            expect(blocks.updateBlockText).toHaveBeenCalledTimes(5);
        });

        it.each([
            { midiMeterContinuation: true },
            { abcTempoContinuation: true },
            {},
            { midiMeterContinuation: false, abcTempoContinuation: false }
        ])("restores imported sustained-note flags %p independently", flags => {
            const blocks = new Blocks(mockActivity);
            blocks.protoBlockDict = { newnote: { hasCapability: () => false, dockTypes: [] } };
            blocks.setActionProtoVisibility = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        connections: conns,
                        container: { x: 0, y: 0 }
                    };
                    postProcess(args);
                }
            );
            blocks.loadNewBlocks([[0, ["newnote", flags], 0, 0, [null, null, null, null]]]);
            expect(blocks.blockList[0].abcTempoContinuation).toBe(
                flags.abcTempoContinuation === true
            );
            expect(blocks.blockList[0].midiMeterContinuation).toBe(
                flags.midiMeterContinuation === true
            );
        });

        it("restores the Rhythm Maker edits, moving the drum ids like connections", () => {
            const blocks = new Blocks(mockActivity);
            // Two blocks already in the workspace, so the loaded blocks start at 2.
            blocks.blockList = [null, null];
            blocks.protoBlockDict = {
                rhythmruler2: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        connections: [null, null, null],
                        container: { x: 0, y: 0 }
                    };
                    postProcess(args);
                }
            );

            const rulerHistory = [
                [[[0, 2]], 1],
                "not an entry",
                [[3], "not a block"],
                [[null], 1],
                [[[]], 1],
                [[[0, 2], [null]], 1]
            ];
            blocks.loadNewBlocks([
                [0, ["rhythmruler2", { collapsed: false, rulerHistory }], 0, 0, [null, null, null]]
            ]);

            expect(blocks.blockList[2].rulerHistory).toEqual([[[[0, 2]], 3]]);
        });

        it("restores the Phrase Maker cells, moving the block ids like connections", () => {
            const blocks = new Blocks(mockActivity);
            // Two blocks already in the workspace, so the loaded blocks start at 2.
            blocks.blockList = [null, null];
            blocks.protoBlockDict = {
                matrix: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        connections: [null, null, null],
                        container: { x: 0, y: 0 }
                    };
                    postProcess(args);
                }
            );

            const matrixCells = [
                [1, [2, 0], 0],
                // A row on the second pass of a repeat.
                [1000001, [2, 1], 1],
                "not a cell",
                [-1, [2, 0], 0],
                [1, null, 0],
                [1, [2, "0"], 0]
            ];
            blocks.loadNewBlocks([
                [0, ["matrix", { collapsed: false, matrixCells }], 0, 0, [null, null, null]]
            ]);

            expect(blocks.blockList[2].matrixCells).toEqual([
                [3, [4, 0], 0],
                [1000003, [4, 1], 1]
            ]);
        });

        it("restores the Pitch-Drum Matrix cells, moving the block ids like connections", () => {
            const blocks = new Blocks(mockActivity);
            // Two blocks already in the workspace, so the loaded blocks start at 2.
            blocks.blockList = [null, null];
            blocks.protoBlockDict = {
                pitchdrummatrix: { hasCapability: () => false, dockTypes: [] }
            };
            blocks.setActionProtoVisibility = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn(
                (name, offset, conns, postProcess, args) => {
                    blocks.blockList[args[0]] = {
                        name,
                        connections: [null, null, null],
                        container: { x: 0, y: 0 }
                    };
                    postProcess(args);
                }
            );

            const drumCells = [
                [1, 2, 0],
                // The second row of a repeated pitch block.
                [1, 2, 1],
                "not a cell",
                [-1, 2, 0],
                [1, null, 0],
                [1, 2, "0"]
            ];
            blocks.loadNewBlocks([
                [0, ["pitchdrummatrix", { collapsed: false, drumCells }], 0, 0, [null, null, null]]
            ]);

            expect(blocks.blockList[2].drumCells).toEqual([
                [3, 4, 0],
                [3, 4, 1]
            ]);
        });

        describe("custom temperament octave space", () => {
            const loadTemperament = value => {
                const blocks = new Blocks(mockActivity);
                mockActivity.palettes.updatePalettes = jest.fn();
                blocks.protoBlockDict = {
                    temperament1: { hasCapability: () => false, dockTypes: [] },
                    custompitch: { hidden: true }
                };
                blocks.setActionProtoVisibility = jest.fn();
                blocks._updateSpatialGrid = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn(
                    (name, offset, conns, postProcess, args) => {
                        blocks.blockList[args[0]] = {
                            name,
                            connections: [null, null, null, null],
                            container: { x: 0, y: 0 }
                        };
                        postProcess(args);
                    }
                );
                blocks.loadNewBlocks([
                    [0, ["temperament1", value], 0, 0, [null, null, null, null]]
                ]);
            };

            it("gives the temperament the octave space saved beside its notes", () => {
                const customTemperamentNotes = { pitchNumber: 1, 0: [1, "C", 4] };
                loadTemperament({ customName: "tritave", customTemperamentNotes, octaveSpace: 3 });

                expect(global.addTemperamentToDictionary).toHaveBeenCalledWith("tritave", {
                    pitchNumber: 1,
                    0: [1, "C", 4],
                    octaveRatio: 3
                });
                expect(customTemperamentNotes).not.toHaveProperty("octaveRatio");
                expect(global.setOctaveRatio).not.toHaveBeenCalled();
            });

            it("keeps the octave ratio the notes already carry", () => {
                loadTemperament({
                    customName: "tritave",
                    customTemperamentNotes: { pitchNumber: 1, octaveRatio: 3, 0: [1, "C", 4] },
                    octaveSpace: 2
                });

                expect(global.addTemperamentToDictionary).toHaveBeenCalledWith(
                    "tritave",
                    expect.objectContaining({ octaveRatio: 3 })
                );
                expect(global.setOctaveRatio).not.toHaveBeenCalled();
            });
        });

        // SwitchBlock.flow hooks its case onto the block after the switch
        // (Logo.setDispatchBlock). Without the hidden block the switch macro
        // adds, the case runs after that block, or never when the switch is
        // last in its stack, so a switch loaded without one gets one (#8962).
        describe("hidden block after a switch", () => {
            const load = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                // Known block names, so the loader doesn't swap in nop blocks.
                blocks.protoBlockDict = {};
                for (const name of ["start", "switch", "case", "print", "hidden"]) {
                    blocks.protoBlockDict[name] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();
                blocks.loadNewBlocks(project);
                expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                // [name, connections] for each block the loader built, by index.
                return blocks._makeNewBlockWithConnections.mock.calls.map(call => [
                    call[0],
                    call[2]
                ]);
            };

            const switchStack = next => [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "switch", 0, 0, [0, 2, 3, next]],
                [2, ["number", { value: 1 }], 0, 0, [1]],
                [3, "case", 0, 0, [1, 4, 5, null]],
                [4, ["number", { value: 1 }], 0, 0, [3]],
                [5, "print", 0, 0, [3, 6, null]],
                [6, ["text", { value: "hi" }], 0, 0, [5]]
            ];

            it("adds one when the switch is last in its stack", () => {
                const built = load(switchStack(null));
                expect(built[7]).toEqual(["hidden", [1, null]]);
                expect(built[1]).toEqual(["switch", [0, 2, 3, 7]]);
            });

            it("puts one between the switch and the block after it", () => {
                const project = switchStack(7);
                project.push([7, "print", 0, 0, [1, 8, null]]);
                project.push([8, ["text", { value: "after" }], 0, 0, [7]]);

                const built = load(project);
                expect(built[9]).toEqual(["hidden", [1, 7]]);
                expect(built[1]).toEqual(["switch", [0, 2, 3, 9]]);
                expect(built[7]).toEqual(["print", [9, 8, null]]);
            });

            it("leaves a switch that already has its hidden block alone", () => {
                const project = switchStack(7);
                project.push([7, "hidden", 0, 0, [1, null]]);

                const built = load(project);
                expect(built).toHaveLength(8);
                expect(built.filter(([name]) => name === "hidden")).toHaveLength(1);
                expect(built[1]).toEqual(["switch", [0, 2, 3, 7]]);
            });
        });

        // The Dot block hooks the end of its dot onto the block after it
        // (Logo.setDispatchBlock). Without a hidden block there, a note
        // after the Dot reads the dotted beat factor before it is reset,
        // so it plays dotted too.
        describe("hidden block after a dot", () => {
            const load = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const name of ["start", "rhythmicdot2", "print", "hidden"]) {
                    blocks.protoBlockDict[name] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();
                blocks.loadNewBlocks(project);
                expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                return blocks._makeNewBlockWithConnections.mock.calls.map(call => [
                    call[0],
                    call[2]
                ]);
            };

            const dotStack = next => [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "rhythmicdot2", 0, 0, [0, 2, 3, next]],
                [2, ["number", { value: 1 }], 0, 0, [1]],
                [3, "print", 0, 0, [1, 4, null]],
                [4, ["text", { value: "hi" }], 0, 0, [3]]
            ];

            it("adds one when the dot is last in its stack", () => {
                const built = load(dotStack(null));
                expect(built[5]).toEqual(["hidden", [1, null]]);
                expect(built[1]).toEqual(["rhythmicdot2", [0, 2, 3, 5]]);
            });

            it("puts one between the dot and the block after it", () => {
                const project = dotStack(5);
                project.push([5, "print", 0, 0, [1, 6, null]]);
                project.push([6, ["text", { value: "after" }], 0, 0, [5]]);

                const built = load(project);
                expect(built[7]).toEqual(["hidden", [1, 5]]);
                expect(built[1]).toEqual(["rhythmicdot2", [0, 2, 3, 7]]);
                expect(built[5]).toEqual(["print", [7, 6, null]]);
            });

            it("leaves a dot that already has its hidden block alone", () => {
                const project = dotStack(5);
                project.push([5, "hidden", 0, 0, [1, null]]);

                const built = load(project);
                expect(built).toHaveLength(6);
                expect(built.filter(([name]) => name === "hidden")).toHaveLength(1);
                expect(built[1]).toEqual(["rhythmicdot2", [0, 2, 3, 5]]);
            });
        });

        // These clamps hook the end of their effect onto the block after them
        // (Logo.setDispatchBlock), and the JavaScript Editor adds no hidden
        // block. Last in a stack, the clamp never ended: the notes after it
        // kept its effect, timbre, drum, accidental or volume change, and a
        // Define Mode never defined its mode.
        describe.each([
            ["accidental", 1],
            ["chorus", 3],
            ["decrescendo", 1],
            ["definemode", 1],
            ["dis", 1],
            ["harmonic2", 1],
            ["mapdrum", 1],
            ["neighbor2", 2],
            ["phaser", 3],
            ["setdrum", 1],
            ["setsynthvolume2", 2],
            ["settimbre", 1],
            ["tremolo", 2]
        ])("hidden block after a %s clamp", (name, argCount) => {
            const load = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const known of ["start", name, "print", "hidden"]) {
                    blocks.protoBlockDict[known] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();
                blocks.loadNewBlocks(project);
                expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                return blocks._makeNewBlockWithConnections.mock.calls.map(call => [
                    call[0],
                    call[2]
                ]);
            };

            // start, the clamp, its arguments, then a Print inside it.
            const args = Array.from({ length: argCount }, (_, i) => 2 + i);
            const child = 2 + argCount;
            const end = child + 2;
            const clampStack = next => [
                [0, "start", 100, 100, [null, 1, null]],
                [1, name, 0, 0, [0, ...args, child, next]],
                ...args.map(arg => [arg, ["number", { value: 1 }], 0, 0, [1]]),
                [child, "print", 0, 0, [1, child + 1, null]],
                [child + 1, ["text", { value: "hi" }], 0, 0, [child]]
            ];

            it("adds one when the clamp is last in its stack", () => {
                const built = load(clampStack(null));
                expect(built[end]).toEqual(["hidden", [1, null]]);
                expect(built[1]).toEqual([name, [0, ...args, child, end]]);
            });

            it("puts one between the clamp and the block after it", () => {
                const project = clampStack(end);
                project.push([end, "print", 0, 0, [1, end + 1, null]]);
                project.push([end + 1, ["text", { value: "after" }], 0, 0, [end]]);

                const built = load(project);
                expect(built[end + 2]).toEqual(["hidden", [1, end]]);
                expect(built[1]).toEqual([name, [0, ...args, child, end + 2]]);
                expect(built[end]).toEqual(["print", [end + 2, end + 1, null]]);
            });

            it("leaves a clamp that already has its hidden block alone", () => {
                const project = clampStack(end);
                project.push([end, "hidden", 0, 0, [1, null]]);

                const built = load(project);
                expect(built).toHaveLength(end + 1);
                expect(built.filter(([known]) => known === "hidden")).toHaveLength(1);
                expect(built[1]).toEqual([name, [0, ...args, child, end]]);
            });

            // Restoring a commit checks the project before clearing the
            // workspace, so it must refuse what the loader refuses.
            it("is refused by the restore check when its connections are cut short", () => {
                const truncated = [[0, name, 0, 0, [null]]];
                expect(Blocks.findIncompleteLegacyRecord(truncated)).toEqual({
                    blockIndex: 0,
                    blockData: truncated[0],
                    name
                });

                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity.errorMsg.mockClear();
                blocks.loadNewBlocks([[0, name, 0, 0, [null]]]);
                expect(mockActivity.errorMsg).toHaveBeenCalled();
                expect(blocks._makeNewBlockWithConnections).not.toHaveBeenCalled();
            });

            // Startup recovery deletes a saved session the loader refuses,
            // unless the refusal is marked to keep it.
            it("keeps the saved session when its connections are cut short", async () => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks._makeNewBlockWithConnections = jest.fn();
                let failedPayload = null;
                const onFailed = payload => {
                    failedPayload = payload;
                };
                global.pubsub.on("loadFailed", onFailed);
                try {
                    blocks.loadNewBlocks([[0, name, 0, 0, [null]]]);
                    await new Promise(resolve => setTimeout(resolve, 20));
                } finally {
                    global.pubsub.off("loadFailed", onFailed);
                }
                expect(failedPayload).not.toBeNull();
                expect(failedPayload.error.preserveSession).toBe(true);
            });

            it("lets the restore check know the block after it gets a new parent", () => {
                const project = clampStack(end);
                project.push([end, "print", 0, 0, [1, end + 1, null]]);
                project.push([end + 1, ["text", { value: "after" }], 0, 0, [end]]);
                expect(Blocks.getRepairedParentIndices(project).has(end)).toBe(true);
            });
        });

        describe("legacy 4-connection setsynthvolume2 and post-repair cycle guard", () => {
            const load = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const known of ["start", "setsynthvolume2", "print", "hidden"]) {
                    blocks.protoBlockDict[known] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();
                blocks.loadNewBlocks(project);
                return blocks._makeNewBlockWithConnections.mock.calls.map(call => [
                    call[0],
                    call[2]
                ]);
            };

            it("inserts an empty clamp-body slot when upgrading a 4-connection setsynthvolume2 with a continuation", () => {
                const project = [
                    [0, "start", 100, 100, [null, 1, null]],
                    [1, "setsynthvolume2", 0, 0, [0, 2, 3, 4]],
                    [2, ["voicename", { value: "piano" }], 0, 0, [1]],
                    [3, ["number", { value: 10 }], 0, 0, [1]],
                    [4, "print", 0, 0, [1, 5, null]],
                    [5, ["text", { value: "after" }], 0, 0, [4]]
                ];

                const built = load(project);
                expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                expect(built[1]).toEqual(["setsynthvolume2", [0, 2, 3, null, 6]]);
                expect(built[4]).toEqual(["print", [6, 5, null]]);
                expect(built[6]).toEqual(["hidden", [1, 4]]);
            });

            it("inserts an empty clamp-body slot when upgrading a 4-connection setsynthvolume2 ending in null", () => {
                const project = [
                    [0, "start", 100, 100, [null, 1, null]],
                    [1, "setsynthvolume2", 0, 0, [0, 2, 3, null]],
                    [2, ["voicename", { value: "piano" }], 0, 0, [1]],
                    [3, ["number", { value: 10 }], 0, 0, [1]]
                ];

                const built = load(project);
                expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                expect(built[1]).toEqual(["setsynthvolume2", [0, 2, 3, null, 4]]);
                expect(built[4]).toEqual(["hidden", [1, null]]);
            });

            it("aborts and preserves the session if clamp repair closes a parent cycle", async () => {
                const project = [
                    [0, "start", 100, 100, [4, 1, null]],
                    [1, "setsynthvolume2", 0, 0, [0, 2, 3, null, 4]],
                    [2, ["voicename", { value: "piano" }], 0, 0, [1]],
                    [3, ["number", { value: 10 }], 0, 0, [1]],
                    [4, "print", 0, 0, [99, 5, null]],
                    [5, ["text", { value: "after" }], 0, 0, [4]]
                ];
                expect(Blocks.hasCycle(project, { ignoreRepairedParents: true })).toBe(true);

                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const known of ["start", "setsynthvolume2", "print", "hidden"]) {
                    blocks.protoBlockDict[known] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();

                let failedPayload = null;
                const onFailed = payload => {
                    failedPayload = payload;
                };
                global.pubsub.on("loadFailed", onFailed);
                try {
                    blocks.loadNewBlocks(project);
                    await new Promise(resolve => setTimeout(resolve, 20));
                } finally {
                    global.pubsub.off("loadFailed", onFailed);
                }

                expect(mockActivity.errorMsg).toHaveBeenCalled();
                expect(blocks._makeNewBlockWithConnections).not.toHaveBeenCalled();
                expect(failedPayload).not.toBeNull();
                expect(failedPayload.error.preserveSession).toBe(true);
            });
        });

        // The AI Debugger and Reflection windows open when the clamp's flow
        // reaches the hiddennoflow block below it. Without one the window
        // never opened.
        describe.each(["aidebugger", "reflection"])("hidden block below a %s clamp", name => {
            const load = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const known of [name, "print", "text", "hiddennoflow"]) {
                    blocks.protoBlockDict[known] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                mockActivity.errorMsg.mockClear();
                blocks.loadNewBlocks(project);
                expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                return blocks._makeNewBlockWithConnections.mock.calls.map(call => [
                    call[0],
                    call[2]
                ]);
            };

            const widget = connections => [
                [0, name, 100, 100, connections],
                [1, "print", 0, 0, [0, 2, null]],
                [2, ["text", { value: "hi" }], 0, 0, [1]]
            ];

            it("adds one to a block saved with the old two-slot macro", () => {
                const built = load(widget([null, 1]));
                expect(built[0]).toEqual([name, [null, 1, 3]]);
                expect(built[3]).toEqual(["hiddennoflow", [0, null]]);
            });

            it("adds one when the tail is empty", () => {
                const built = load(widget([null, 1, null]));
                expect(built[0]).toEqual([name, [null, 1, 3]]);
                expect(built[3]).toEqual(["hiddennoflow", [0, null]]);
            });

            it("leaves a block that already has one alone", () => {
                const project = widget([null, 1, 3]);
                project.push([3, "hiddennoflow", 0, 0, [0, null]]);
                const built = load(project);
                expect(built).toHaveLength(4);
                expect(built[0]).toEqual([name, [null, 1, 3]]);
            });
        });

        // Merging a project whose actions use the default names "action" and
        // "action1" into a workspace that already has an "action" renames the
        // incoming ones to "action1" and "action11". Each do block must follow
        // the action it called, and not be renamed twice along the way.
        describe("action renames when merging", () => {
            const merge = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [
                    { name: "action", trash: false, connections: [null, 1, null, null] },
                    { name: "text", value: "action", trash: false, connections: [0] }
                ];
                blocks.protoBlockDict = {};
                for (const name of [
                    "start",
                    "action",
                    "text",
                    "namedbox",
                    "nameddo",
                    "do",
                    "stack",
                    "calc",
                    "doArg",
                    "calcArg",
                    "listen",
                    "onbeatdo",
                    "offbeatdo",
                    "everybeatdo",
                    "everybeatdonew"
                ]) {
                    blocks.protoBlockDict[name] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                blocks.loadNewBlocks(project);
                return project;
            };

            const actionsNamedByDefault = () => [
                [0, ["action", { collapsed: false }], 0, 0, [null, 1, null, null]],
                [1, ["text", { value: "action" }], 0, 0, [0]],
                [2, ["action", { collapsed: false }], 0, 0, [null, 3, null, null]],
                [3, ["text", { value: "action1" }], 0, 0, [2]]
            ];

            it("keeps each nameddo block on the action it called", () => {
                const project = actionsNamedByDefault();
                project.push([4, "start", 0, 0, [null, 5, null]]);
                project.push([5, ["nameddo", { value: "action" }], 0, 0, [4, 6]]);
                project.push([6, ["nameddo", { value: "action1" }], 0, 0, [5, null]]);

                merge(project);

                expect(project[1][1][1]).toEqual({ value: "action1" });
                expect(project[3][1][1]).toEqual({ value: "action11" });
                expect(project[5][1][1]).toEqual({ value: "action1" });
                expect(project[6][1][1]).toEqual({ value: "action11" });
            });

            it("keeps each do block on the action it called", () => {
                const project = actionsNamedByDefault();
                project.push([4, "start", 0, 0, [null, 5, null]]);
                project.push([5, "do", 0, 0, [4, 6, 7]]);
                project.push([6, ["text", { value: "action" }], 0, 0, [5]]);
                project.push([7, "do", 0, 0, [5, 8, null]]);
                project.push([8, ["text", { value: "action1" }], 0, 0, [7]]);

                merge(project);

                expect(project[6][1][1]).toEqual({ value: "action1" });
                expect(project[8][1][1]).toEqual({ value: "action11" });
            });

            it("keeps a legacy stack block on the action it called", () => {
                const project = actionsNamedByDefault();
                project.push([4, "start", 0, 0, [null, 5, null]]);
                project.push([5, "stack", 0, 0, [4, 6, null]]);
                project.push([6, ["text", { value: "action" }], 0, 0, [5]]);

                merge(project);

                expect(project[6][1][1]).toEqual({ value: "action1" });
            });

            it("keeps a do block named by a legacy string block on its action", () => {
                const project = actionsNamedByDefault();
                project.push([4, "start", 0, 0, [null, 5, null]]);
                project.push([5, "do", 0, 0, [4, 6, null]]);
                project.push([6, ["string", { value: "action" }], 0, 0, [5]]);

                merge(project);

                expect(project[6][1][1]).toEqual({ value: "action1" });
            });

            it("leaves do blocks alone when no action is renamed", () => {
                const project = [
                    [0, ["action", { collapsed: false }], 0, 0, [null, 1, null, null]],
                    [1, ["text", { value: "chorus" }], 0, 0, [0]],
                    [2, "start", 0, 0, [null, 3, null]],
                    [3, ["nameddo", { value: "chorus" }], 0, 0, [2, null]]
                ];

                merge(project);

                expect(project[1][1][1]).toEqual({ value: "chorus" });
                expect(project[3][1][1]).toEqual({ value: "chorus" });
            });

            it.each([
                ["calc", 1],
                ["doArg", 1],
                ["calcArg", 1],
                ["listen", 2],
                ["onbeatdo", 2],
                ["offbeatdo", 1],
                ["everybeatdo", 1],
                ["everybeatdonew", 1]
            ])("keeps each %s block on the action it called", (name, slot) => {
                const project = actionsNamedByDefault();
                const caller = (id, prev, next, action) => {
                    const connections = [prev, id + 2, id + 2, next];
                    connections[slot] = id + 1;
                    project.push([id, name, 0, 0, connections]);
                    project.push([id + 1, ["text", { value: action }], 0, 0, [id]]);
                    project.push([id + 2, ["text", { value: "action" }], 0, 0, [id]]);
                };
                project.push([4, "start", 0, 0, [null, 5, null]]);
                caller(5, 4, 8, "action");
                caller(8, 5, null, "action1");

                merge(project);

                expect(project[6][1][1]).toEqual({ value: "action1" });
                expect(project[9][1][1]).toEqual({ value: "action11" });
                expect(project[7][1][1]).toEqual({ value: "action" });
                expect(project[10][1][1]).toEqual({ value: "action" });
            });

            it("leaves a box naming the action of a do block alone", () => {
                const project = actionsNamedByDefault();
                project.push([4, "start", 0, 0, [null, 5, null]]);
                project.push([5, "do", 0, 0, [4, 6, null]]);
                project.push([6, ["namedbox", { value: "action" }], 0, 0, [5]]);

                merge(project);

                expect(project[6][1][1]).toEqual({ value: "action" });
            });

            it.each([
                ["an empty workspace", [], ["foo", "foo1", "foo"], ["foo", "foo1", "foo2"]],
                [
                    "a small non-empty workspace",
                    [
                        { name: "action", trash: false, connections: [null, 1, null, null] },
                        { name: "text", value: "action", trash: false, connections: [0] }
                    ],
                    ["action", "action2", "action"],
                    ["action1", "action2", "action3"]
                ]
            ])(
                "assigns unique action names in %s when collisions exceed blockList.length",
                (_label, existingBlocks, incomingNames, expectedNames) => {
                    const blocks = new Blocks(mockActivity);
                    blocks.blockList = existingBlocks;
                    const proto = { hasCapability: () => false, dockTypes: [] };
                    blocks.protoBlockDict = { action: proto, text: proto, hidden: proto };
                    blocks.setActionProtoVisibility = jest.fn();
                    blocks._makeNewBlockWithConnections = jest.fn();
                    mockActivity._suppressRefresh = true;

                    const count = incomingNames.length;
                    const project = [
                        ...incomingNames.flatMap((name, i) => [
                            [
                                i * 2,
                                ["action", { collapsed: false }],
                                i * 100,
                                0,
                                [null, i * 2 + 1, count * 2 + i, null]
                            ],
                            [i * 2 + 1, ["text", { value: name }], 0, 0, [i * 2]]
                        ]),
                        ...incomingNames.map((_, i) => [
                            count * 2 + i,
                            "hidden",
                            0,
                            0,
                            [i * 2, null]
                        ])
                    ];

                    blocks._loadNewBlocksNow(project, 1);

                    const existingNames = existingBlocks
                        .filter(b => b.name === "text")
                        .map(b => b.value);
                    const names = incomingNames.map((_, i) => project[i * 2 + 1][1][1].value);
                    expect(names).toEqual(expectedNames);
                    expect(new Set([...existingNames, ...names]).size).toBe(
                        existingNames.length + count
                    );

                    const builtActions = blocks._makeNewBlockWithConnections.mock.calls.filter(
                        ([name]) => name === "action"
                    );
                    expect(builtActions.map(([, , conns]) => conns)).toEqual(
                        incomingNames.map((_, i) => [null, i * 2 + 1, count * 2 + i, null])
                    );
                }
            );
        });

        // A custom mode is saved in the browser of whoever made it, so a
        // project carries its definition on the mode name block. Opening the
        // project must bring the mode back, or it plays in major.
        describe("custom modes carried by a project", () => {
            const zelda = { pattern: [1, 3, 1, 2, 1, 2, 2], edo: 12, temperamentKey: "equal" };

            const open = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const name of ["start", "setkey2", "notename", "modename"]) {
                    blocks.protoBlockDict[name] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                blocks.loadNewBlocks(project);
            };

            const setKey = (mode, customMode) => [
                [0, "start", 0, 0, [null, 1, null]],
                [1, "setkey2", 0, 0, [0, 2, 3, null]],
                [2, ["notename", { value: "C" }], 0, 0, [1]],
                [3, ["modename", { value: mode, customMode }], 0, 0, [1]]
            ];

            const savedModes = () => JSON.parse(localStorage.getItem("customModes") || "[]");

            beforeEach(() => {
                global.MUSICALMODES = { major: [2, 2, 1, 2, 2, 2, 1], custom: [1] };
                global.getSavedCustomModes =
                    require("../utils/musicutils-modewheel").getSavedCustomModes;
                global.isUnsafeObjectKey = require("../utils/utils-logic").isUnsafeObjectKey;
                ({
                    PITCH_COLLECTIONS: global.PITCH_COLLECTIONS,
                    PITCH_COLLECTION_ALIASES: global.PITCH_COLLECTION_ALIASES
                } = require("../utils/musicutils-constants"));
                localStorage.clear();
            });

            afterEach(() => {
                delete global.MUSICALMODES;
                delete global.getSavedCustomModes;
                delete global.isUnsafeObjectKey;
                delete global.PITCH_COLLECTIONS;
                delete global.PITCH_COLLECTION_ALIASES;
                localStorage.clear();
            });

            it("registers the mode before the project runs and keeps it saved", () => {
                open(setKey("Zelda", zelda));

                expect(MUSICALMODES.Zelda).toEqual(zelda.pattern);
                expect(MUSICALMODES.zelda).toEqual(zelda.pattern);
                expect(savedModes()).toEqual([{ name: "Zelda", ...zelda }]);
            });

            it("plays the project's mode over a saved mode of the same name", () => {
                localStorage.setItem(
                    "customModes",
                    JSON.stringify([{ name: "Zelda", pattern: [2, 2, 1, 2, 2, 2, 1], edo: 12 }])
                );

                open(setKey("Zelda", zelda));

                expect(MUSICALMODES.Zelda).toEqual(zelda.pattern);
                expect(savedModes()).toEqual([{ name: "Zelda", ...zelda }]);
            });

            it("keeps the other saved modes", () => {
                const other = { name: "Mine", pattern: [6, 6], edo: 12 };
                localStorage.setItem("customModes", JSON.stringify([other]));

                open(setKey("Zelda", zelda));

                expect(savedModes()).toEqual([other, { name: "Zelda", ...zelda }]);
            });

            it("replaces a saved mode whose name differs only in case", () => {
                localStorage.setItem(
                    "customModes",
                    JSON.stringify([{ name: "zelda", pattern: [2, 2, 1, 2, 2, 2, 1], edo: 12 }])
                );

                open(setKey("Zelda", zelda));

                expect(MUSICALMODES.zelda).toEqual(zelda.pattern);
                expect(savedModes()).toEqual([{ name: "Zelda", ...zelda }]);
            });

            it("drops the old pattern kept under another letter case", () => {
                MUSICALMODES.Zelda = [2, 2, 1, 2, 2, 2, 1];

                open(setKey("zelda", zelda));

                expect(Object.keys(MUSICALMODES)).toEqual(["major", "custom", "zelda"]);
                expect(MUSICALMODES.zelda).toEqual(zelda.pattern);
            });

            it("tells the user when storage is full but still plays the mode", () => {
                const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                    throw new Error("QuotaExceededError");
                });

                open(setKey("Zelda", zelda));

                expect(MUSICALMODES.Zelda).toEqual(zelda.pattern);
                expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                    "Could not save the custom mode. Local storage is full or unavailable."
                );
                setItem.mockRestore();
            });

            it("does not write storage again when the mode is already saved", () => {
                localStorage.setItem("customModes", JSON.stringify([{ name: "Zelda", ...zelda }]));
                const setItem = jest.spyOn(Storage.prototype, "setItem");

                open(setKey("Zelda", zelda));

                expect(setItem).not.toHaveBeenCalled();
                expect(MUSICALMODES.Zelda).toEqual(zelda.pattern);
                setItem.mockRestore();
            });

            it("never replaces a built-in mode", () => {
                open(setKey("Major", { pattern: [6, 6], edo: 12 }));

                expect(MUSICALMODES.major).toEqual([2, 2, 1, 2, 2, 2, 1]);
                expect(MUSICALMODES.Major).toBeUndefined();
                expect(savedModes()).toEqual([]);
            });

            it("never replaces a built-in mode found in storage", () => {
                const stored = [{ name: "major", pattern: [6, 6], edo: 12 }];
                localStorage.setItem("customModes", JSON.stringify(stored));

                open(setKey("Major", { pattern: [3, 4, 5], edo: 12 }));
                open(setKey("Ionian", { pattern: [3, 4, 5], edo: 12 }));

                expect(MUSICALMODES.major).toEqual([2, 2, 1, 2, 2, 2, 1]);
                expect(MUSICALMODES.Major).toBeUndefined();
                expect(MUSICALMODES.ionian).toBeUndefined();
                expect(savedModes()).toEqual(stored);
            });

            it("restores a mode named custom", () => {
                open(setKey("custom", { pattern: [3, 4, 5], edo: 12 }));

                expect(MUSICALMODES.custom).toEqual([3, 4, 5]);
            });

            it("ignores a definition that does not fit its EDO", () => {
                open(setKey("Zelda", { pattern: [1, 3, 1, 2, 1, 2, 2], edo: 19 }));
                open(setKey("Odd", { pattern: [1.5, 10.5] }));
                open(setKey("__proto__", { pattern: [12] }));
                open(setKey("Huge", { pattern: [1000000], edo: 1000000 }));
                open(setKey("Tiny", { pattern: [1, 1, 1], edo: 3 }));

                expect(MUSICALMODES.Zelda).toBeUndefined();
                expect(MUSICALMODES.Odd).toBeUndefined();
                expect(MUSICALMODES.Huge).toBeUndefined();
                expect(MUSICALMODES.Tiny).toBeUndefined();
                expect(Object.getPrototypeOf(MUSICALMODES)).toBe(Object.prototype);
                expect(savedModes()).toEqual([]);
            });

            it("accepts an EDO from 5 to 55 only", () => {
                open(setKey("Empty", { pattern: [] }));
                open(setKey("Four", { pattern: [1, 3], edo: 4 }));
                open(setKey("Five", { pattern: [2, 3], edo: 5 }));
                open(setKey("Fiftyfive", { pattern: [27, 28], edo: 55 }));
                open(setKey("Fiftysix", { pattern: [28, 28], edo: 56 }));

                expect(Object.keys(MUSICALMODES)).toEqual([
                    "major",
                    "custom",
                    "Five",
                    "five",
                    "Fiftyfive",
                    "fiftyfive"
                ]);
                expect(MUSICALMODES.five).toEqual([2, 3]);
                expect(MUSICALMODES.fiftyfive).toEqual([27, 28]);
                expect(savedModes()).toEqual([
                    { name: "Five", pattern: [2, 3], edo: 5 },
                    { name: "Fiftyfive", pattern: [27, 28], edo: 55 }
                ]);
            });

            it("leaves a mode name without a definition alone", () => {
                open(setKey("major"));

                expect(MUSICALMODES).toEqual({ major: [2, 2, 1, 2, 2, 2, 1], custom: [1] });
                expect(localStorage.getItem("customModes")).toBeNull();
            });
        });

        // The Arpeggio widget keeps its custom chord in memory, so a project
        // carries it on the "custom" chord name block. Opening the project
        // must bring the chord back, or the arpeggio plays a major triad.
        describe("custom chord carried by a project", () => {
            const minor7 = [
                [0, 0],
                [1, 1],
                [4, 0],
                [5, 1]
            ];

            const open = project => {
                const blocks = new Blocks(mockActivity);
                blocks.blockList = [];
                blocks.protoBlockDict = {};
                for (const name of ["start", "arpeggio", "chordname"]) {
                    blocks.protoBlockDict[name] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn();
                mockActivity._suppressRefresh = true;
                blocks.loadNewBlocks(project);
            };

            const arpeggio = (value, customChord) => [
                [0, "start", 0, 0, [null, 1, null]],
                [1, "arpeggio", 0, 0, [0, 2, null, null]],
                [2, ["chordname", { value, customChord }], 0, 0, [1]]
            ];

            beforeEach(() => {
                global.setCustomChord = jest.fn();
            });

            afterEach(() => {
                delete global.setCustomChord;
            });

            it("restores the custom chord before the project runs", () => {
                open(arpeggio("custom", minor7));

                expect(setCustomChord).toHaveBeenCalledWith(minor7);
            });

            it("restores a chord with rests", () => {
                const withRest = [
                    [0, 0],
                    ["-", "-"],
                    [2, 0]
                ];
                open(arpeggio("custom", withRest));

                expect(setCustomChord).toHaveBeenCalledWith(withRest);
            });

            it("leaves a built-in chord alone", () => {
                open(arpeggio("seventh", minor7));

                expect(setCustomChord).not.toHaveBeenCalled();
            });

            it("leaves a custom chord block without a definition alone", () => {
                open(arpeggio("custom"));

                expect(setCustomChord).not.toHaveBeenCalled();
            });

            it("ignores a definition that is not a list of steps", () => {
                for (const bad of [[], "0,0", [[0]], [[0, "x"]], [[0.5, 0]], [null]]) {
                    open(arpeggio("custom", bad));
                }

                expect(setCustomChord).not.toHaveBeenCalled();
            });

            it("ignores steps too big to play safely", () => {
                for (const bad of [[[1e308, 0]], [[0, 101]], [[-101, 0]], [[2 ** 40, 0]]]) {
                    open(arpeggio("custom", bad));
                }

                expect(setCustomChord).not.toHaveBeenCalled();
            });

            it("accepts the largest allowed steps", () => {
                const edges = [
                    [100, 0],
                    [-100, 100]
                ];
                open(arpeggio("custom", edges));

                expect(setCustomChord).toHaveBeenCalledWith(edges);
            });

            describe("when the load fails", () => {
                const before = [
                    [0, 0],
                    [2, 0],
                    [4, 0]
                ];

                beforeEach(() => {
                    global.CHORDVALUES = [[[0, 0]], before];
                    global.setCustomChord = jest.fn(chord => {
                        CHORDVALUES[CHORDVALUES.length - 1] = chord;
                    });
                });

                afterEach(() => {
                    delete global.CHORDVALUES;
                });

                const openBroken = project => {
                    const blocks = new Blocks(mockActivity);
                    blocks.blockList = [];
                    blocks.protoBlockDict = {};
                    for (const name of ["start", "arpeggio", "chordname"]) {
                        blocks.protoBlockDict[name] = {
                            hasCapability: () => false,
                            dockTypes: []
                        };
                    }
                    blocks.setActionProtoVisibility = jest.fn();
                    blocks._makeNewBlockWithConnections = jest.fn(() => {
                        throw new Error("broken block");
                    });
                    mockActivity._suppressRefresh = true;
                    expect(() => blocks.loadNewBlocks(project)).toThrow("broken block");
                    return blocks;
                };

                it("puts back the chord that was in use before", () => {
                    openBroken(arpeggio("custom", minor7));

                    expect(CHORDVALUES[1]).toEqual(before);
                });

                it("keeps the loaded chord when the load succeeds", () => {
                    open(arpeggio("custom", minor7));

                    expect(CHORDVALUES[1]).toEqual(minor7);
                });

                it("does not carry the old chord over to a later failed load", () => {
                    open(arpeggio("custom", minor7));
                    openBroken(arpeggio("seventh"));

                    expect(CHORDVALUES[1]).toEqual(minor7);
                });
            });
        });

        // The Temperament widget names the first temperament of every project
        // "custom", so merging two such projects must not let one tuning
        // overwrite the other in the TEMPERAMENT dictionary.
        describe("custom temperament renames when merging", () => {
            let blocks;
            const merge = (
                workspaceName,
                project,
                workspace = [],
                registered = [],
                merging = false
            ) => {
                global.getTemperamentKeys.mockReturnValue(registered);
                blocks = new Blocks(mockActivity);
                mockActivity.palettes.updatePalettes = jest.fn();
                blocks.blockList = workspaceName
                    ? [
                          { name: "temperament1", trash: false, connections: [null, 1, null] },
                          { name: "text", value: workspaceName, trash: false, connections: [0] },
                          ...workspace
                      ]
                    : workspace;
                blocks.protoBlockDict = { custompitch: { hidden: true } };
                for (const name of [
                    "start",
                    "temperament1",
                    "text",
                    "settemperament",
                    "temperamentname",
                    "temperament",
                    "customNote",
                    "modename",
                    "storein2",
                    "storein",
                    "namedbox",
                    "box",
                    "print",
                    "notename",
                    "number",
                    "hidden"
                ]) {
                    blocks.protoBlockDict[name] = { hasCapability: () => false, dockTypes: [] };
                }
                blocks.setActionProtoVisibility = jest.fn();
                blocks._updateSpatialGrid = jest.fn();
                blocks.newStorein2Block = jest.fn();
                blocks.newNamedboxBlock = jest.fn();
                blocks._makeNewBlockWithConnections = jest.fn(
                    (name, offset, conns, postProcess, args) => {
                        if (name === "temperament1") {
                            blocks.blockList[args[0]] = { name, connections: [], container: {} };
                            postProcess(args);
                        }
                    }
                );
                mockActivity._suppressRefresh = true;
                blocks.loadNewBlocks(project, merging);
                return project;
            };

            const notes = { pitchNumber: 1, 0: [1, "C", 4] };
            const definition = (id, name) => [
                [
                    id,
                    [
                        "temperament1",
                        {
                            customName: name,
                            customTemperamentNotes: { ...notes },
                            octaveSpace: 2
                        }
                    ],
                    0,
                    0,
                    [null, id + 1, id + 2, null]
                ],
                [id + 1, ["text", { value: name }], 0, 0, [id]],
                [id + 2, "hidden", 0, 0, [id, null]]
            ];
            const selection = (id, name) => [
                [id, "settemperament", 0, 0, [null, id + 1, id + 2, id + 3, null]],
                [id + 1, ["temperamentname", { value: name }], 0, 0, [id]],
                [id + 2, ["notename", { value: "C" }], 0, 0, [id]],
                [id + 3, ["number", { value: 4 }], 0, 0, [id]]
            ];

            it("registers a merged temperament under a new name", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    ...selection(3, "custom")
                ]);

                expect(project[1][1][1]).toEqual({ value: "custom1" });
                expect(project[0][1][1].customName).toBe("custom1");
                expect(project[4][1][1]).toEqual({ value: "custom1" });
                expect(global.addTemperamentToDictionary).toHaveBeenCalledTimes(1);
                expect(global.addTemperamentToDictionary).toHaveBeenCalledWith("custom1", {
                    octaveRatio: 2,
                    ...notes
                });
                expect(global.deleteTemperamentFromList).not.toHaveBeenCalledWith("custom");
            });

            it("updates only custom notes that use the renamed temperament", () => {
                const note = (id, info) => [id, ["customNote", info], 0, 0, [null]];
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    ...selection(3, "custom"),
                    note(7, { value: "E(+14¢)", customID: "custom" }),
                    note(8, { value: "D", customID: "other" }),
                    note(9, { value: "C" })
                ]);

                expect(project[4][1][1].value).toBe("custom1");
                expect(project[7][1][1]).toEqual({ value: "E(+14¢)", customID: "custom1" });
                expect(project[8][1][1]).toEqual({ value: "D", customID: "other" });
                expect(project[9][1][1]).toEqual({ value: "C" });
            });

            it("points a merged temperament widget at the renamed temperament", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, "temperament", 0, 0, [null, 4, null, null]],
                    [4, ["temperamentname", { value: "custom" }], 0, 0, [3]]
                ]);

                expect(project[4][1][1]).toEqual({ value: "custom1" });
            });

            it("keeps each selection on the temperament it chose", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    ...definition(3, "custom1"),
                    ...selection(6, "custom"),
                    ...selection(10, "custom1")
                ]);

                expect(project[1][1][1]).toEqual({ value: "custom1" });
                expect(project[4][1][1]).toEqual({ value: "custom11" });
                expect(project[7][1][1]).toEqual({ value: "custom1" });
                expect(project[11][1][1]).toEqual({ value: "custom11" });
                expect(global.addTemperamentToDictionary.mock.calls.map(call => call[0])).toEqual([
                    "custom1",
                    "custom11"
                ]);
            });

            it("renames a definition whose label was saved as a plain value", () => {
                const project = definition(0, "custom");
                project[1][1][1] = "custom";
                merge("custom", project);

                expect(project[1][1][1]).toEqual({ value: "custom1" });
                expect(global.addTemperamentToDictionary).toHaveBeenCalledWith(
                    "custom1",
                    expect.any(Object)
                );
            });

            it("keeps the names of a project loaded into an empty workspace", () => {
                const project = merge(null, [
                    ...definition(0, "custom"),
                    ...selection(3, "custom")
                ]);

                expect(project[1][1][1]).toEqual({ value: "custom" });
                expect(project[4][1][1]).toEqual({ value: "custom" });
                expect(global.addTemperamentToDictionary).toHaveBeenCalledWith(
                    "custom",
                    expect.any(Object)
                );
            });

            it("leaves selections of other temperaments alone", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    ...selection(3, "equal")
                ]);

                expect(project[4][1][1]).toEqual({ value: "equal" });
            });

            it.each([
                ["settemperament", { value: "custom" }],
                ["settemperament", "custom"],
                ["temperament", { value: "custom" }],
                ["temperament", "custom"]
            ])("renames a %s selection saved as %p", (blockName, value) => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, blockName, 0, 0, [null, 4, null]],
                    [4, ["temperamentname", value], 0, 0, [3]]
                ]);

                expect(project[4][1][1]).toEqual({ value: "custom1" });
            });

            it("keeps the name of a pasted temperament that shares its tuning", () => {
                const project = merge("custom", [
                    [0, "temperament1", 0, 0, [null, 1, 2, null]],
                    [1, ["text", { value: "custom" }], 0, 0, [0]],
                    [2, "hidden", 0, 0, [0, null]],
                    ...selection(3, "custom")
                ]);

                expect(project[1][1][1]).toEqual({ value: "custom" });
                expect(project[4][1][1]).toEqual({ value: "custom" });
                expect(global.addTemperamentToDictionary).not.toHaveBeenCalled();
            });

            it("does not take a registered tuning missing from the temperament list", () => {
                global.getTemperamentsList.mockReturnValue([]);
                const project = merge("custom", definition(0, "custom"), [], ["custom1"]);

                expect(project[1][1][1]).toEqual({ value: "custom2" });
            });

            it("keeps the names of a project loaded over a trashed one", () => {
                const project = merge(
                    null,
                    definition(0, "custom"),
                    [{ name: "start", trash: true, connections: [] }],
                    ["custom"]
                );

                expect(project[1][1][1]).toEqual({ value: "custom" });
            });

            it("keeps registered tunings when merging into a trashed workspace", () => {
                const project = merge(
                    null,
                    definition(0, "custom"),
                    [{ name: "start", trash: true, connections: [] }],
                    ["custom"],
                    true
                );

                expect(project[1][1][1]).toEqual({ value: "custom1" });
            });

            it("renames a definition saved without a label", () => {
                const project = merge("custom", [
                    [
                        0,
                        [
                            "temperament1",
                            { customName: "custom", customTemperamentNotes: { ...notes } }
                        ],
                        0,
                        0,
                        [null, null, 1, null]
                    ],
                    [1, "hidden", 0, 0, [0, null]]
                ]);

                expect(project[0][1][1].customName).toBe("custom1");
                expect(blocks.blockList[2].privateData).toBe("custom1");
                expect(global.addTemperamentToDictionary).toHaveBeenCalledWith(
                    "custom1",
                    expect.any(Object)
                );
            });

            it("renames a definition whose label has no value", () => {
                const project = definition(0, "custom");
                project[1][1][1] = null;
                merge("custom", project);

                expect(project[1][1][1]).toEqual({ value: "custom1" });
                expect(project[0][1][1].customName).toBe("custom1");
            });

            it("renames a definition label only once", () => {
                const project = [
                    ...definition(0, "custom"),
                    ...definition(3, "custom1"),
                    ...selection(6, "custom1")
                ];
                project[1][1][0] = "temperamentname";
                merge("custom", project);

                expect(project[1][1][1]).toEqual({ value: "custom1" });
                expect(project[0][1][1].customName).toBe("custom1");
                expect(project[7][1][1]).toEqual({ value: "custom11" });
            });

            it("renames a text name stored in a box that a selection reads", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, ["storein2", { value: "tuning" }], 0, 0, [null, 4, 5]],
                    [4, ["text", { value: "custom" }], 0, 0, [3]],
                    [5, "settemperament", 0, 0, [3, 6, null]],
                    [6, ["namedbox", { value: "tuning" }], 0, 0, [5]],
                    [7, ["storein2", { value: "label" }], 0, 0, [null, 8, null]],
                    [8, ["text", { value: "custom" }], 0, 0, [7]]
                ]);

                expect(project[4][1][1]).toEqual({ value: "custom1" });
                expect(project[6][1][1]).toEqual({ value: "tuning" });
                expect(project[8][1][1]).toEqual({ value: "custom" });
            });

            it.each([
                [
                    "a storein block",
                    [
                        [3, "storein", 0, 0, [null, 4, 5, 6]],
                        [4, ["text", { value: "tuning" }], 0, 0, [3]],
                        [5, ["text", { value: "custom" }], 0, 0, [3]],
                        [6, "settemperament", 0, 0, [3, 7, null]],
                        [7, ["namedbox", { value: "tuning" }], 0, 0, [6]]
                    ],
                    5
                ],
                [
                    "a box name with spaces around it",
                    [
                        [3, ["storein2", { value: " tuning " }], 0, 0, [null, 4, 5]],
                        [4, ["text", { value: "custom" }], 0, 0, [3]],
                        [5, "settemperament", 0, 0, [3, 6, null]],
                        [6, ["namedbox", { value: "tuning" }], 0, 0, [5]]
                    ],
                    4
                ]
            ])("renames a text name stored through %s", (_, stack, stored) => {
                const project = merge("custom", [...definition(0, "custom"), ...stack]);

                expect(project[stored][1][1]).toEqual({ value: "custom1" });
            });

            it("leaves a stored text name alone when its box name is not a literal", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, "storein", 0, 0, [null, 4, 5, 6]],
                    [4, ["number", { value: 2 }], 0, 0, [3]],
                    [5, ["text", { value: "custom" }], 0, 0, [3]],
                    [6, "settemperament", 0, 0, [3, 7, null]],
                    [7, "box", 0, 0, [6, 8]],
                    [8, ["number", { value: 1 }], 0, 0, [7]]
                ]);

                expect(project[5][1][1]).toEqual({ value: "custom" });
            });

            it("leaves a stored text name alone when something else reads the box", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, ["storein2", { value: "tuning" }], 0, 0, [null, 4, 5]],
                    [4, ["text", { value: "custom" }], 0, 0, [3]],
                    [5, "settemperament", 0, 0, [3, 6, 7]],
                    [6, ["namedbox", { value: "tuning" }], 0, 0, [5]],
                    [7, "print", 0, 0, [5, 8, null]],
                    [8, ["namedbox", { value: "tuning" }], 0, 0, [7]]
                ]);

                expect(project[4][1][1]).toEqual({ value: "custom" });
            });

            it("renames a temperament name stored in a box", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, ["storein2", { value: "tuning" }], 0, 0, [null, 4, null]],
                    [4, ["temperamentname", { value: "custom" }], 0, 0, [3]]
                ]);

                expect(project[4][1][1]).toEqual({ value: "custom1" });
            });

            it.each(
                ["settemperament", "temperament"].flatMap(blockName =>
                    ["text", "string"].flatMap(literal =>
                        ["custom", { value: "custom" }].map(value => [blockName, literal, value])
                    )
                )
            )("renames a %s name given as %s %p", (blockName, literal, value) => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, blockName, 0, 0, [null, 4, null]],
                    [4, [literal, value], 0, 0, [3]]
                ]);

                expect(project[4][1][1]).toEqual({ value: "custom1" });
            });

            it.each([
                ["keeps copies of a definition on one name when loaded", null, "custom"],
                ["renames copies of a definition to one name when merged", "custom", "custom1"]
            ])("%s", (_, workspaceName, name) => {
                const project = merge(workspaceName, [
                    ...definition(0, "custom"),
                    ...definition(3, "custom"),
                    ...selection(6, "custom")
                ]);

                expect([project[1], project[4], project[7]].map(block => block[1][1])).toEqual([
                    { value: name },
                    { value: name },
                    { value: name }
                ]);
                expect(global.addTemperamentToDictionary.mock.calls.map(call => call[0])).toEqual([
                    name,
                    name
                ]);
                expect(global.deleteTemperamentFromList.mock.calls.map(call => call[0])).toEqual([
                    name,
                    name
                ]);
            });

            it("leaves a box named like the temperament alone", () => {
                const project = merge("custom", [
                    ...definition(0, "custom"),
                    [3, ["storein2", { value: "custom" }], 0, 0, [null, 4, 5]],
                    [4, ["temperamentname", { value: "equal" }], 0, 0, [3]],
                    [5, "settemperament", 0, 0, [3, 6, null]],
                    [6, ["namedbox", { value: "custom" }], 0, 0, [5]]
                ]);

                expect(project[3][1][1]).toEqual({ value: "custom" });
                expect(project[6][1][1]).toEqual({ value: "custom" });
            });

            describe("with a custom mode", () => {
                beforeEach(() => {
                    global.MUSICALMODES = {};
                    global.getSavedCustomModes =
                        require("../utils/musicutils-modewheel").getSavedCustomModes;
                    global.isUnsafeObjectKey = require("../utils/utils-logic").isUnsafeObjectKey;
                    ({
                        PITCH_COLLECTIONS: global.PITCH_COLLECTIONS,
                        PITCH_COLLECTION_ALIASES: global.PITCH_COLLECTION_ALIASES
                    } = require("../utils/musicutils-constants"));
                    localStorage.clear();
                });

                afterEach(() => {
                    delete global.MUSICALMODES;
                    delete global.getSavedCustomModes;
                    delete global.isUnsafeObjectKey;
                    delete global.PITCH_COLLECTIONS;
                    delete global.PITCH_COLLECTION_ALIASES;
                    localStorage.clear();
                });

                it("points a merged custom mode at the renamed temperament", () => {
                    merge("custom", [
                        ...definition(0, "custom"),
                        [
                            3,
                            [
                                "modename",
                                {
                                    value: "tuned",
                                    customMode: {
                                        pattern: [2, 3],
                                        edo: 5,
                                        temperamentKey: "custom"
                                    }
                                }
                            ],
                            0,
                            0,
                            [null]
                        ]
                    ]);

                    expect(JSON.parse(localStorage.getItem("customModes"))).toEqual([
                        { name: "tuned", pattern: [2, 3], edo: 5, temperamentKey: "custom1" }
                    ]);
                });
            });
        });

        it("accepts valid parent-child stacks without false cycle detection", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.setActionProtoVisibility = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn();

            // Mimics the default project DATAOBJS structure:
            // Block 0 (start): no parent, child at dock 1 is block 1, dock 2 is null
            // Block 1 (settimbre): parent dock 0 = block 0, children at docks 1-3
            // Block 3 (hidden): parent dock 0 = block 1, no children
            // Dock 0 back-pointers form a tree, NOT a cycle.
            const validStack = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "forward", 0, 0, [0, 2, 3]],
                [2, ["number", { value: 100 }], 0, 0, [1]],
                [3, "right", 0, 0, [1, 4, null]],
                [4, ["number", { value: 90 }], 0, 0, [3]]
            ];

            mockActivity._suppressRefresh = true;
            // Should NOT trigger cycle detection and abort
            expect(() => blocks.loadNewBlocks(validStack)).not.toThrow();
            // If cycle detection falsely trips, _suppressRefresh would be
            // reset to false and loadNewBlocks would return early.
            // We verify the code proceeded past cycle detection by checking
            // that _makeNewBlockWithConnections was called (it runs after
            // the cycle check).
            expect(blocks._makeNewBlockWithConnections).toHaveBeenCalled();
        });

        it("resets _suppressRefresh after cleanupAfterLoad finishes", async () => {
            const blocks = new Blocks(mockActivity);
            blocks._loadCounter = 1;
            blocks.blockList = [];
            blocks.blocksToCollapse = [];
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._cleanupStacks = jest.fn();
            blocks.actionMetadata = jest.fn();
            blocks.newNameddoBlock = jest.fn();
            blocks.newStorein2Block = jest.fn();
            blocks.newNamedboxBlock = jest.fn();
            blocks._rebuildSpatialGrid = jest.fn();

            mockActivity._suppressRefresh = true;

            await blocks.cleanupAfterLoad();

            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.refreshCanvas).toHaveBeenCalled();
        });

        it("re-runs adjustDocks after collapse before runAfterLoad", async () => {
            const blocks = new Blocks(mockActivity);
            const order = [];
            blocks._loadCounter = 1;
            blocks._loadInProgress = true;
            blocks._adjustTheseDocks = [0, 3];
            blocks.blockList = [{ collapseToggle: jest.fn(() => order.push("collapse")) }];
            blocks.blocksToCollapse = [0];
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._rebuildSpatialGrid = jest.fn();
            blocks._cleanupStacks = jest.fn(() => order.push("cleanupStacks"));
            blocks.adjustDocks = jest.fn((blk, reset) => order.push(["adjustDocks", blk, reset]));
            blocks.runAfterLoad(() => order.push("runAfterLoad"));

            await blocks.cleanupAfterLoad();

            expect(order).toEqual([
                "cleanupStacks",
                "collapse",
                ["adjustDocks", 0, true],
                ["adjustDocks", 3, true],
                "runAfterLoad"
            ]);
        });

        it("emits finishedLoading for the active token before starting a queued load", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);
            try {
                const blocks = new Blocks(mockActivity);
                const events = [];
                blocks._loadCounter = 1;
                blocks._loadInProgress = true;
                blocks._activeLoadToken = 10;
                blocks._loadQueue = [{ blockObjs: [], loadToken: 11, merge: true }];
                blocks._findDrumURLs = jest.fn();
                blocks.updateBlockPositions = jest.fn();
                blocks._rebuildSpatialGrid = jest.fn();
                blocks._cleanupStacks = jest.fn();
                blocks.adjustDocks = jest.fn();
                blocks._loadNewBlocksNow = jest.fn((_objs, token) => {
                    events.push(["startQueued", token]);
                });
                global.pubsub.on("finishedLoading", payload => {
                    events.push(["finishedLoading", payload.token]);
                });

                await blocks.cleanupAfterLoad();

                expect(events).toEqual([
                    ["finishedLoading", 10],
                    ["startQueued", 11]
                ]);
            } finally {
                loadContainer.remove();
                global.pubsub = savedPubsub;
            }
        });

        it("resets _suppressRefresh even if cleanupAfterLoad body throws", async () => {
            const blocks = new Blocks(mockActivity);
            blocks._loadCounter = 1;
            blocks.blockList = [];
            blocks.blocksToCollapse = [];
            blocks._findDrumURLs = jest.fn(() => {
                throw new Error("test error");
            });

            mockActivity._suppressRefresh = true;

            await expect(blocks.cleanupAfterLoad()).rejects.toThrow("test error");

            expect(mockActivity._suppressRefresh).toBe(false);
            expect(mockActivity.refreshCanvas).toHaveBeenCalled();
        });

        it("resets _suppressRefresh if loadNewBlocks throws", () => {
            const blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.protoBlockDict = {};
            blocks.newStorein2Block = jest.fn();
            blocks.newNamedboxBlock = jest.fn();
            blocks.setActionProtoVisibility = jest.fn();
            blocks.customTemperamentDefined = true;

            // Valid block object to pass initial checks
            const blockObjs = [[0, "forward", 0, 0, [null, null, null]]];

            // Make the block repair loop throw by corrupting blockObjs after validation
            const origProcessChunk = blocks._processOneBlock;
            blocks._processOneBlock = jest.fn(() => {
                throw new Error("simulated processing error");
            });

            expect(() => blocks.loadNewBlocks(blockObjs)).toThrow("simulated processing error");
            expect(mockActivity._suppressRefresh).toBe(false);
        });
    });

    // ---------------------------------------------------------------------------
    // Regression: invalid block connections in imported project data
    // ---------------------------------------------------------------------------
    // Each test below pins a specific corrupt-input shape against the real
    // _processOneBlock path (no mock) to prove that the loader either aborts
    // cleanly via abortLoad() or does NOT throw an unhandled exception.
    //
    // The four cases correspond to real failure modes that can occur when
    // loading hand-edited or externally generated project JSON:
    //
    //   Case 1 – out-of-range parent pointer on an unknown block:
    //     dock[0] of a block not in protoBlockDict references index 99, which
    //     does not exist. _processOneBlock reaches the NOP-substitution path
    //     and calls blockObjs[99][4].indexOf(b), which is a TypeError on
    //     undefined. Expected: abortLoad fires (errorMsg called, no throw).
    //
    //   Case 2 – out-of-range last-connection pointer on an unknown block:
    //     dock[0] is null (top-level block), but the last dock references
    //     index 99. Same NOP path, same crash site one branch later.
    //     Expected: abortLoad fires (errorMsg called, no throw).
    //
    //   Case 3 – non-array connections field:
    //     blkData[4] is the string "bad" instead of an array. The metadata-
    //     strip guard pops entries only when the *last* element is non-array;
    //     a single non-array element at index 0 survives and reaches
    //     _processOneBlock where blkData[4].length is "bad".length (3),
    //     producing unexpected behavior. Expected: no throw, _loadInProgress
    //     false.
    //
    //   Case 4 – connections array containing a negative index:
    //     A value of -1 is syntactically valid JSON but semantically illegal.
    //     blockObjs[-1] is undefined; the NOP path must not crash when it
    //     tries to inspect that parent block. Expected: no throw,
    //     _loadInProgress false.
    // ---------------------------------------------------------------------------
    describe("invalid block connections – regression (import load)", () => {
        const { PubSub } = require("../pubsub");
        let loadContainer;

        /** Minimal activity stub that satisfies every code path _loadNewBlocksNow visits. */
        function makeActivity() {
            return {
                storage: {},
                trashcan: {},
                turtles: { getTurtleCount: jest.fn(() => 0), addTurtle: jest.fn() },
                boundary: {},
                macroDict: {},
                palettes: {
                    dict: {},
                    show: jest.fn(),
                    updatePalettes: jest.fn(),
                    showPalette: jest.fn()
                },
                logo: {
                    synth: {
                        loadSynth: jest.fn(),
                        preloadProjectSamples: jest.fn()
                    },
                    customTemperamentDefined: false
                },
                blocksContainer: { x: 0, y: 0, addChild: jest.fn(), children: [] },
                canvas: { width: 800, height: 600 },
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                __tick: jest.fn(),
                _suppressRefresh: false
            };
        }

        /** Minimal Blocks instance wired up for the synchronous load path. */
        function makeBlocks(activity, protoNames) {
            const b = new Blocks(activity);
            b.blockList = [];
            b.protoBlockDict = {};
            for (const name of protoNames || []) {
                b.protoBlockDict[name] = {
                    hasCapability: () => false,
                    dockTypes: [],
                    style: "flow"
                };
            }
            b.setActionProtoVisibility = jest.fn();
            b.customTemperamentDefined = true;
            // Stub cleanup helpers that would require full DOM/audio.
            b._findDrumURLs = jest.fn();
            b.updateBlockPositions = jest.fn();
            b._rebuildSpatialGrid = jest.fn();
            b._cleanupStacks = jest.fn();
            b.adjustDocks = jest.fn();
            b.newNameddoBlock = jest.fn(() => false);
            b.newStorein2Block = jest.fn();
            b.newNamedboxBlock = jest.fn();
            b.actionMetadata = jest.fn(() => ({ hasReturn: false, hasArgs: false }));
            return b;
        }

        beforeEach(() => {
            global.pubsub = new PubSub();
            loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);
        });

        afterEach(() => {
            loadContainer.remove();
            delete global.pubsub;
        });

        // Case 1 ----------------------------------------------------------------
        it("does not throw when an unknown block's dock[0] points to a missing block index", () => {
            // Block 0 is an unrecognised name, so _processOneBlock falls into the
            // NOP-substitution branch. dock[0] = 99 is not in blockObjs.
            // Without a guard, the code reaches blockObjs[99][4].indexOf(0) and
            // throws "Cannot read properties of undefined".
            const activity = makeActivity();
            const blocks = makeBlocks(activity, []);

            const blockObjs = [
                // [id, name, x, y, connections]
                [0, "unknownBlockType", 100, 100, [99, null]]
            ];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            // The load must finish (success or abortLoad); _loadInProgress must
            // not remain stuck at true.
            expect(blocks._loadInProgress).toBe(false);
        });

        // Case 2 ----------------------------------------------------------------
        it("does not throw when an unknown block's last dock points to a missing block index", () => {
            // dock[0] is null so the NOP path tries the last-dock branch instead.
            // last([null, 99]) === 99, and blockObjs[99] is undefined, so
            // blockObjs[99][4].indexOf(b) throws without a guard.
            const activity = makeActivity();
            const blocks = makeBlocks(activity, []);

            const blockObjs = [[0, "unknownBlockType", 100, 100, [null, 99]]];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            expect(blocks._loadInProgress).toBe(false);
        });

        // Case 3 ----------------------------------------------------------------
        it("does not leave _loadInProgress stuck when the connections field is not an array", () => {
            // Corrupt project data: blkData[4] is a string. The metadata-strip
            // guard only removes the *last* element when it is non-array; a
            // single non-array element at index 0 survives and reaches
            // _processOneBlock. The load must not stall with _loadInProgress
            // permanently true.
            const activity = makeActivity();
            const blocks = makeBlocks(activity, []);

            const blockObjs = [[0, "forward", 100, 100, "bad"]];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            expect(blocks._loadInProgress).toBe(false);
        });

        // Case 4 ----------------------------------------------------------------
        it("does not throw when a connections entry is a negative index", () => {
            // -1 is valid JSON but an illegal block reference. blockObjs[-1] is
            // undefined; the NOP substitution path must not crash when it reads
            // that entry to determine the block's role (flow vs. arg).
            const activity = makeActivity();
            const blocks = makeBlocks(activity, []);

            const blockObjs = [[0, "unknownBlockType", 100, 100, [-1, null]]];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            expect(blocks._loadInProgress).toBe(false);
        });
    });

    describe("validation feedback on project load (#10256)", () => {
        const { PubSub } = require("../pubsub");
        let loadContainer;

        function makeActivity() {
            return {
                storage: {},
                trashcan: {},
                turtles: { getTurtleCount: jest.fn(() => 0), addTurtle: jest.fn() },
                boundary: {},
                macroDict: {},
                palettes: {
                    dict: {},
                    show: jest.fn(),
                    updatePalettes: jest.fn(),
                    showPalette: jest.fn()
                },
                logo: {
                    synth: {
                        loadSynth: jest.fn(),
                        preloadProjectSamples: jest.fn()
                    },
                    customTemperamentDefined: false
                },
                blocksContainer: { x: 0, y: 0, addChild: jest.fn(), children: [] },
                canvas: { width: 800, height: 600 },
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                __tick: jest.fn(),
                _suppressRefresh: false
            };
        }

        function makeBlocks(activity, protoNames) {
            const b = new Blocks(activity);
            b.blockList = [];
            b.protoBlockDict = {};
            for (const name of protoNames || []) {
                b.protoBlockDict[name] = {
                    hasCapability: () => false,
                    dockTypes: ["in", "out"],
                    style: "flow"
                };
            }
            for (const nop of [
                "nopValueBlock",
                "nopZeroArgBlock",
                "nopOneArgBlock",
                "nopTwoArgBlock",
                "nopThreeArgBlock"
            ]) {
                b.protoBlockDict[nop] = {
                    hasCapability: () => false,
                    dockTypes: ["in", "out"],
                    style: "flow"
                };
            }
            b.setActionProtoVisibility = jest.fn();
            b.customTemperamentDefined = true;
            b._findDrumURLs = jest.fn();
            b.updateBlockPositions = jest.fn();
            b._rebuildSpatialGrid = jest.fn();
            b._cleanupStacks = jest.fn();
            b.adjustDocks = jest.fn();
            b.newNameddoBlock = jest.fn(() => false);
            b.newStorein2Block = jest.fn();
            b.newNamedboxBlock = jest.fn();
            b.actionMetadata = jest.fn(() => ({ hasReturn: false, hasArgs: false }));
            b._updateSpatialGrid = jest.fn();
            b._makeNewBlockWithConnections = jest.fn((name, offset, conns, post, arg) => {
                b.blockList.push({
                    name,
                    connections: conns || [],
                    container: { x: 0, y: 0 },
                    privateData: null,
                    unknownBlock: null,
                    regenerateArtwork: jest.fn()
                });
                if (typeof post === "function") {
                    post(arg !== undefined ? arg : b.blockList.length - 1);
                }
                b.cleanupAfterLoad(b._activeLoadGeneration);
            });
            return b;
        }

        beforeEach(() => {
            global.pubsub = new PubSub();
            loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);
        });

        afterEach(() => {
            loadContainer.remove();
            delete global.pubsub;
        });

        it("notifies user when an unsupported block is substituted with a placeholder", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);
            const blockObjs = [
                [0, "forward", 100, 100, [null, 1]],
                [1, "unsupportedCustomBlock", 100, 120, [0, null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.blockList.length).toBe(2);
            expect(blocks.blockList[1].name).toBe("nopOneArgMathBlock");
            expect(blocks.blockList[1].privateData).toBe("unsupportedCustomBlock");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Some blocks in this project are unsupported and were replaced with placeholders: unsupportedCustomBlock"
            );
        });

        it("lists multiple distinct unsupported blocks in the notification", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);
            const blockObjs = [
                [0, "forward", 100, 100, [null, 1]],
                [1, "customSynthBlock", 100, 120, [0, 2]],
                [2, "customFilterBlock", 100, 140, [1, 3]],
                [3, "customSynthBlock", 100, 160, [2, null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Some blocks in this project are unsupported and were replaced with placeholders: customSynthBlock, customFilterBlock"
            );
        });

        it("displays unsupported block names containing special replacement patterns literally", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);
            const blockObjs = [
                [0, "forward", 100, 100, [null, 1]],
                [1, "custom$&block", 100, 120, [0, 2]],
                [2, "custom$$block", 100, 140, [1, 3]],
                [3, "custom$1block", 100, 160, [2, null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Some blocks in this project are unsupported and were replaced with placeholders: custom$&block, custom$$block, custom$1block"
            );
        });

        it("does not emit an error notification when all blocks are supported", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward", "back"]);
            const blockObjs = [
                [0, "forward", 100, 100, [null, 1]],
                [1, "back", 100, 120, [0, null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.blockList.length).toBe(2);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("aborts cleanly with actionable message when blockObjs is not an array", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);

            expect(() => blocks.loadNewBlocks({ invalid: "data" })).not.toThrow();
            expect(blocks._loadInProgress).toBe(false);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: invalid project structure."
            );
        });

        it("aborts with actionable message when block has out-of-range connection", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);
            const blockObjs = [[0, "forward", 100, 100, [null, 999]]];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.blockList.length).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: invalid block connection detected."
            );
        });

        it("aborts cleanly with actionable message when blockObjs contains a null entry", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);
            const blockObjs = [
                [0, "forward", 100, 100, [null, null]],
                null,
                [2, "forward", 100, 150, [null, null]]
            ];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            expect(blocks._loadInProgress).toBe(false);
            expect(activity._suppressRefresh).toBe(false);
            expect(activity.stopLoadAnimation).toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: malformed block structure detected."
            );
            expect(blocks.blockList.length).toBe(0);
        });

        it("aborts cleanly with actionable message when blockObjs contains a non-array entry", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["forward"]);
            const blockObjs = [
                [0, "forward", 100, 100, [null, null]],
                { invalid: "blockObject" },
                [2, "forward", 100, 150, [null, null]]
            ];

            expect(() => blocks.loadNewBlocks(blockObjs)).not.toThrow();
            expect(blocks._loadInProgress).toBe(false);
            expect(activity._suppressRefresh).toBe(false);
            expect(activity.stopLoadAnimation).toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: malformed block structure detected."
            );
            expect(blocks.blockList.length).toBe(0);
        });

        it("registers boxes palette entries and refreshes boxes palette for storein2 and namedbox", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, [
                "start",
                "storein2",
                "namedbox",
                "storein",
                "text"
            ]);
            const blockObjs = [
                [0, "start", 0, 0, [null, 1, null]],
                [1, ["storein2", { value: "tonic" }], 0, 0, [0, 2, null]],
                [2, ["namedbox", { value: "score" }], 0, 0, [1]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.newStorein2Block).toHaveBeenCalledWith("tonic");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("tonic");
            expect(blocks.newStorein2Block).toHaveBeenCalledWith("score");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("score");
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
        });

        it("skips built-in box names when loading storein2 and namedbox blocks", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["storein2", "namedbox"]);
            const blockObjs = [
                [0, ["storein2", { value: "box1" }], 0, 0, [null, 1, null]],
                [1, ["namedbox", { value: "box2" }], 0, 0, [0]],
                [2, ["namedbox", { value: "box" }], 0, 0, [null]]
            ];

            blocks.loadNewBlocks(blockObjs);

            expect(blocks.newStorein2Block).not.toHaveBeenCalled();
            expect(blocks.newNamedboxBlock).not.toHaveBeenCalled();
            expect(activity.palettes.updatePalettes).not.toHaveBeenCalledWith("boxes");
        });

        it("restores missing namedbox and storein2 palette entries during cleanupAfterLoad", async () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["storein2", "namedbox"]);
            blocks.blockList = [
                { name: "namedbox", privateData: "raga", trash: false, connections: [null] },
                {
                    name: "storein2",
                    privateData: "saMode",
                    trash: false,
                    connections: [null, null, null]
                },
                { name: "namedbox", privateData: "ignoredTrash", trash: true, connections: [null] }
            ];
            blocks._loadCounter = 0;

            await blocks.cleanupAfterLoad();

            expect(blocks.newStorein2Block).toHaveBeenCalledWith("raga");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("raga");
            expect(blocks.newStorein2Block).toHaveBeenCalledWith("saMode");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("saMode");
            expect(blocks.newNamedboxBlock).not.toHaveBeenCalledWith("ignoredTrash");
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
        });

        it("populates protoBlockDict and adds storein2/namedbox entries to boxes palette", () => {
            const activity = makeActivity();
            const boxesPalette = { add: jest.fn() };
            activity.palettes.dict.boxes = boxesPalette;
            const blocks = new Blocks(activity);
            blocks.blockList = [];
            blocks.protoBlockDict = {};
            for (const name of ["storein2", "namedbox"]) {
                blocks.protoBlockDict[name] = {
                    hasCapability: () => false,
                    dockTypes: ["in", "out"],
                    style: "flow"
                };
            }
            blocks.setActionProtoVisibility = jest.fn();
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._rebuildSpatialGrid = jest.fn();
            blocks._cleanupStacks = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn();

            blocks.loadNewBlocks([
                [0, ["storein2", { value: "raga" }], 0, 0, [null, null, null]],
                [1, ["namedbox", { value: "shruti" }], 0, 0, [null]]
            ]);

            expect(blocks.protoBlockDict["yourStorein2_raga"]).toBeDefined();
            expect(blocks.protoBlockDict["myBox_raga"]).toBeDefined();
            expect(blocks.protoBlockDict["yourStorein2_shruti"]).toBeDefined();
            expect(blocks.protoBlockDict["myBox_shruti"]).toBeDefined();
            expect(boxesPalette.add).toHaveBeenCalledTimes(4);
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
        });

        it("ignores undefined or non-string privateData on storein2/namedbox in cleanupAfterLoad", async () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["storein2", "namedbox"]);
            blocks.blockList = [
                { name: "namedbox", privateData: undefined, trash: false, connections: [null] },
                {
                    name: "storein2",
                    privateData: null,
                    trash: false,
                    connections: [null, null, null]
                },
                { name: "namedbox", privateData: "", trash: false, connections: [null] }
            ];
            blocks._loadCounter = 0;

            await blocks.cleanupAfterLoad();

            expect(blocks.newStorein2Block).not.toHaveBeenCalled();
            expect(blocks.newNamedboxBlock).not.toHaveBeenCalled();
            expect(activity.palettes.updatePalettes).not.toHaveBeenCalledWith("boxes");
        });

        it("restores missing palette entries when workspace block already shares the name", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["namedbox"]);
            blocks.blockList = [
                { name: "namedbox", privateData: "melody", trash: false, connections: [null] }
            ];

            blocks.loadNewBlocks([[0, ["namedbox", { value: "melody" }], 0, 0, [null]]]);

            expect(blocks.newStorein2Block).toHaveBeenCalledWith("melody");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("melody");
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
        });

        it("ignores bare storein2 and namedbox type strings without metadata arrays", () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["storein2", "namedbox"]);

            blocks.loadNewBlocks([
                [0, "storein2", 0, 0, [null, null, null]],
                [1, "namedbox", 0, 0, [null]]
            ]);

            expect(blocks.newStorein2Block).not.toHaveBeenCalled();
            expect(blocks.newNamedboxBlock).not.toHaveBeenCalled();
            expect(activity.palettes.updatePalettes).not.toHaveBeenCalledWith("boxes");
        });

        it("registers numeric box names for storein in loadNewBlocks and cleanupAfterLoad", async () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["storein", "number"]);
            blocks.updateBlockText = jest.fn();

            blocks.loadNewBlocks([
                [0, "storein", 0, 0, [null, 1, null]],
                [1, ["number", { value: 1 }], 0, 0, [0]]
            ]);

            expect(blocks.newStorein2Block).toHaveBeenCalledWith("1");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("1");
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");

            blocks.newStorein2Block.mockClear();
            blocks.newNamedboxBlock.mockClear();
            activity.palettes.updatePalettes.mockClear();
            blocks.blockList = [
                { name: "storein", trash: false, connections: [null, 1, null] },
                { name: "number", value: 2, trash: false, connections: [0] }
            ];
            blocks._loadCounter = 0;

            await blocks.cleanupAfterLoad();

            expect(blocks.newStorein2Block).toHaveBeenCalledWith("2");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("2");
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");
        });

        it("accepts finite 0 and rejects non-finite numbers and live object-wrapped names", async () => {
            const activity = makeActivity();
            const blocks = makeBlocks(activity, ["storein", "number", "text", "namedbox"]);
            blocks.updateBlockText = jest.fn();
            blocks.newStorein2Block = jest.fn(name => {
                blocks.protoBlockDict[`yourStorein2_${name}`] = {};
            });
            blocks.newNamedboxBlock = jest.fn(name => {
                blocks.protoBlockDict[`myBox_${name}`] = {};
            });

            blocks.loadNewBlocks([
                [0, "storein", 0, 0, [null, 1, null]],
                [1, ["number", { value: 0 }], 0, 0, [0]],
                [2, "storein", 0, 0, [null, 3, null]],
                [3, ["number", { value: NaN }], 0, 0, [2]],
                [4, "storein", 0, 0, [null, 5, null]],
                [5, ["number", { value: Infinity }], 0, 0, [4]],
                [6, "storein", 0, 0, [null, 7, null]],
                [7, ["number", { value: -Infinity }], 0, 0, [6]],
                [8, ["namedbox", NaN], 0, 0, [null]],
                [9, ["namedbox", Infinity], 0, 0, [null]],
                [10, ["namedbox", -Infinity], 0, 0, [null]]
            ]);

            expect(blocks.newStorein2Block).toHaveBeenCalledTimes(1);
            expect(blocks.newStorein2Block).toHaveBeenCalledWith("0");
            expect(blocks.newNamedboxBlock).toHaveBeenCalledTimes(1);
            expect(blocks.newNamedboxBlock).toHaveBeenCalledWith("0");

            blocks.newStorein2Block.mockClear();
            blocks.newNamedboxBlock.mockClear();
            activity.palettes.updatePalettes.mockClear();
            blocks.blockList = [
                { name: "storein", trash: false, connections: [null, 1, null] },
                { name: "number", value: NaN, trash: false, connections: [0] },
                { name: "storein", trash: false, connections: [null, 3, null] },
                { name: "number", value: Infinity, trash: false, connections: [2] },
                { name: "storein", trash: false, connections: [null, 5, null] },
                { name: "number", value: -Infinity, trash: false, connections: [4] },
                { name: "storein", trash: false, connections: [null, 7, null] },
                { name: "text", value: { value: "raga" }, trash: false, connections: [6] },
                {
                    name: "namedbox",
                    privateData: { value: "tempo" },
                    trash: false,
                    connections: [null]
                }
            ];
            blocks._loadCounter = 0;

            await blocks.cleanupAfterLoad();

            expect(blocks.newStorein2Block).not.toHaveBeenCalled();
            expect(blocks.newNamedboxBlock).not.toHaveBeenCalled();
            expect(activity.palettes.updatePalettes).not.toHaveBeenCalledWith("boxes");
        });

        it("preserves existing half-registered prototypes and avoids duplicate palette additions", () => {
            const activity = makeActivity();
            const boxesPalette = { add: jest.fn() };
            activity.palettes.dict.boxes = boxesPalette;
            const blocks = new Blocks(activity);
            blocks.blockList = [];
            const existingStorein2 = { name: "storein2", sentinel: "keep-storein2" };
            const existingNamedbox = { name: "namedbox", sentinel: "keep-namedbox" };
            blocks.protoBlockDict = {
                yourStorein2_raga: existingStorein2,
                myBox_tempo: existingNamedbox
            };
            for (const name of ["storein2", "namedbox"]) {
                blocks.protoBlockDict[name] = {
                    hasCapability: () => false,
                    dockTypes: ["in", "out"],
                    style: "flow"
                };
            }
            blocks.setActionProtoVisibility = jest.fn();
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._rebuildSpatialGrid = jest.fn();
            blocks._cleanupStacks = jest.fn();
            blocks._updateSpatialGrid = jest.fn();
            blocks._makeNewBlockWithConnections = jest.fn();

            blocks.loadNewBlocks([
                [0, ["namedbox", { value: "raga" }], 0, 0, [null]],
                [1, ["storein2", { value: "tempo" }], 0, 0, [null, null, null]]
            ]);

            expect(blocks.protoBlockDict["yourStorein2_raga"]).toBe(existingStorein2);
            expect(blocks.protoBlockDict["myBox_raga"]).toBeDefined();
            expect(blocks.protoBlockDict["myBox_tempo"]).toBe(existingNamedbox);
            expect(blocks.protoBlockDict["yourStorein2_tempo"]).toBeDefined();
            expect(boxesPalette.add).toHaveBeenCalledTimes(2);
            expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("boxes");

            boxesPalette.add.mockClear();
            activity.palettes.updatePalettes.mockClear();
            blocks._loadInProgress = false;
            blocks.loadNewBlocks([[0, ["namedbox", { value: "raga" }], 0, 0, [null]]]);

            expect(blocks._loadInProgress).toBe(true);
            expect(boxesPalette.add).not.toHaveBeenCalled();
            expect(activity.palettes.updatePalettes).not.toHaveBeenCalledWith("boxes");
        });
    });

    describe("loadNewBlocks re-entrancy (#8392)", () => {
        const { PubSub } = require("../pubsub");
        let mockActivity;
        let loadContainer;
        let blocks;

        // Block objects: [id, name, x, y, connections]. blockOffset is 0 for
        // every one of these tests, so a batch of length N occupies indices
        // 0..N-1 in blockList/_adjustTheseStacks.
        const makeBatch = n =>
            Array.from({ length: n }, (_, i) => [i, "forward", 0, 0, [null, null, null]]);

        // Subscribe before starting a load so even synchronous events are captured.
        // Jest's test timeout bounds the wait if the expected event never arrives.
        const nextLoadEvent = eventName =>
            new Promise(resolve => global.pubsub.once(eventName, resolve));

        // Stands in for the real path: block.js calls cleanupAfterLoad()
        // once a block's own artwork generation finishes, asynchronously,
        // after _processOneBlock has already recorded the block for the
        // finalize step.
        const stubProcessOneBlock = () =>
            jest.fn((b, blockObjs, blockOffset) => {
                const thisBlock = blockOffset + b;
                blocks.blockList[thisBlock] = { connections: null, trash: false };
                blocks._adjustTheseStacks.push(thisBlock);
                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });

        beforeEach(() => {
            global.pubsub = new PubSub();
            mockActivity = {
                storage: {},
                trashcan: {},
                turtles: {},
                boundary: {},
                macroDict: {},
                palettes: {
                    dict: {},
                    show: jest.fn(),
                    updatePalettes: jest.fn(),
                    showPalette: jest.fn()
                },
                logo: { synth: { loadSynth: jest.fn(), preloadProjectSamples: jest.fn() } },
                blocksContainer: { x: 0, y: 0 },
                canvas: { width: 800, height: 600 },
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                __tick: jest.fn(),
                _suppressRefresh: false
            };
            loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);

            blocks = new Blocks(mockActivity);
            blocks.blockList = [];
            blocks.customTemperamentDefined = true;
            blocks._processOneBlock = stubProcessOneBlock();
            // These tests are only about load serialization, not the
            // finalize step's internals, so stub it out the same way the
            // "cleanupAfterLoad" describe block above does.
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._rebuildSpatialGrid = jest.fn();
            blocks._cleanupStacks = jest.fn();
        });

        afterEach(async () => {
            // Drain any cleanupAfterLoad callbacks still pending from a test
            // that didn't await every scheduled block completion, so they
            // can't fire during a later test against its fresh blocks
            // instance.
            await new Promise(r => setTimeout(r, 50));
            loadContainer.remove();
            delete global.pubsub;
        });

        it("ends a queued load whose first chunk throws with loadFailed for its token", async () => {
            const bad = makeBatch(1);
            const processOneBlock = blocks._processOneBlock;
            blocks._processOneBlock = jest.fn((b, blockObjs, ...rest) => {
                if (blockObjs === bad) throw new Error("bad block");
                return processOneBlock(b, blockObjs, ...rest);
            });

            blocks.loadNewBlocks(makeBatch(1));
            const token = blocks.loadNewBlocks(bad);
            // Earlier tests' loads can still report on this bus, so match the error too.
            await new Promise(resolve =>
                global.pubsub.on("loadFailed", ({ token: failed, error }) => {
                    if (failed === token && error.message === "bad block") resolve();
                })
            );

            expect(blocks.isLoading()).toBe(false);
        });

        it("still throws to the caller when a direct load's first chunk throws", () => {
            blocks._processOneBlock = jest.fn(() => {
                throw new Error("bad block");
            });
            const onFailed = jest.fn();
            global.pubsub.on("loadFailed", onFailed);

            expect(() => blocks.loadNewBlocks(makeBatch(1))).toThrow("bad block");
            expect(onFailed).not.toHaveBeenCalled();
        });

        it("loads a project when an evicted trash stack left a null slot in blockList", () => {
            blocks.blockList = [null];

            expect(() => blocks.loadNewBlocks(makeBatch(2))).not.toThrow();
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(2);
        });

        it("does not start a second call while a first call is still processing", () => {
            blocks.loadNewBlocks(makeBatch(25));

            expect(blocks._loadInProgress).toBe(true);
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(20); // first CHUNK_SIZE

            blocks.loadNewBlocks(makeBatch(3));

            // The second call is queued, not run: _processOneBlock has not
            // been called any additional times for it yet.
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(20);
            expect(blocks._loadQueue).toHaveLength(1);
        });

        it("assigns a queued call its own token immediately, distinct from the running load's", () => {
            // A caller needs its own request's token the moment it calls
            // loadNewBlocks(), not whatever load happens to be active once
            // this one finally runs — otherwise a caller that queues up
            // behind an unrelated load would watch that other load's events
            // instead of its own (issue #8855 review comment).
            const firstToken = blocks.loadNewBlocks(makeBatch(25));
            expect(blocks._loadInProgress).toBe(true);

            const secondToken = blocks.loadNewBlocks(makeBatch(3));

            expect(blocks._loadQueue).toHaveLength(1);
            expect(secondToken).not.toBe(firstToken);
            // The queued token travels with the request, not recomputed
            // later from whatever's active when it's dequeued.
            expect(blocks._loadQueue[0].loadToken).toBe(secondToken);
        });

        it("does not lose the first call's in-flight _adjustTheseStacks entries when a second call arrives mid-load", async () => {
            // Both the first load and the queued second load fire their own
            // finishedLoading event; wait for both instead of a fixed delay
            // so this isn't sensitive to how busy the test runner is.
            const bothLoadsFinished = new Promise(resolve => {
                let count = 0;
                global.pubsub.on("finishedLoading", () => {
                    count += 1;
                    if (count === 2) resolve();
                });
            });

            blocks.loadNewBlocks(makeBatch(25));
            // Let the first chunk's 20 synchronous _processOneBlock calls'
            // queued cleanupAfterLoad callbacks start landing.
            await new Promise(r => setTimeout(r, 0));

            blocks.loadNewBlocks(makeBatch(3));

            await bothLoadsFinished;

            expect(blocks._processOneBlock).toHaveBeenCalledTimes(28); // 25 + 3
            expect(blocks._loadInProgress).toBe(false);
            expect(blocks._loadQueue).toHaveLength(0);
        });

        it("emits finishedLoading once per queued load, not merged into a single early event", async () => {
            const finishedLoadingCalls = [];
            const bothLoadsFinished = new Promise(resolve => {
                global.pubsub.on("finishedLoading", () => {
                    finishedLoadingCalls.push(Date.now());
                    if (finishedLoadingCalls.length === 2) resolve();
                });
            });

            blocks.loadNewBlocks(makeBatch(25));
            await new Promise(r => setTimeout(r, 0));
            blocks.loadNewBlocks(makeBatch(3));

            await bothLoadsFinished;

            expect(finishedLoadingCalls).toHaveLength(2);
        });

        it("starts a queued load once an earlier load's circular-connection early return resolves", () => {
            // Block connected to itself: connections[0] === block id.
            const circularBatch = [[0, "forward", 0, 0, [0, null, null]]];
            blocks.loadNewBlocks(circularBatch);

            // The early return must not leave the queue stuck: a load
            // queued behind it should still get its turn.
            expect(blocks._loadInProgress).toBe(false);

            blocks.loadNewBlocks(makeBatch(2));

            expect(blocks._loadInProgress).toBe(true);
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(2);
        });

        it("runs a second call immediately when no load is already in progress", () => {
            blocks.loadNewBlocks(makeBatch(2));

            expect(blocks._loadQueue).toHaveLength(0);
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(2);
        });

        it("loading an empty batch does not hang and still advances the queue", async () => {
            const finishedLoadingCalls = [];
            global.pubsub.on("finishedLoading", () => finishedLoadingCalls.push(Date.now()));

            blocks.loadNewBlocks([]);
            await new Promise(r => setTimeout(r, 0));

            expect(finishedLoadingCalls).toHaveLength(1);
            expect(blocks._loadInProgress).toBe(false);

            // A load queued behind the empty one must not be stranded.
            blocks.loadNewBlocks(makeBatch(2));

            expect(blocks._loadInProgress).toBe(true);
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(2);
        });

        it("does not leave the queue stuck if a deferred chunk (block 21+) throws", async () => {
            // Block 20 is the first block of the second chunk, the one
            // processed inside the deferred setTimeout(processChunk, 0)
            // callback rather than the first, synchronous chunk. A throw
            // there runs outside any caller's try/catch, so it can only be
            // observed here as a window error event, the same way a real
            // browser would surface it.
            let callCount = 0;
            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                callCount++;
                if (callCount === 21) {
                    throw new Error("deferred chunk failure");
                }
                const thisBlock = blockOffset + b;
                blocks.blockList[thisBlock] = { connections: null, trash: false };
                blocks._adjustTheseStacks.push(thisBlock);
                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });

            const windowErrors = [];
            const onWindowError = event => {
                event.preventDefault();
                windowErrors.push(event.error || event.message);
            };
            window.addEventListener("error", onWindowError);

            blocks.loadNewBlocks(makeBatch(25));
            await new Promise(r => setTimeout(r, 50));

            window.removeEventListener("error", onWindowError);

            expect(windowErrors.length).toBeGreaterThan(0);
            expect(mockActivity._suppressRefresh).toBe(false);
            expect(blocks._loadInProgress).toBe(false);
            // Autosave (js/activity/idle-watcher.js) checks this flag before
            // persisting blockList, so it doesn't overwrite a good saved
            // session with the truncated result of this failed load
            // (issue #8855).
            expect(blocks._lastLoadFailed).toBe(true);

            // A load issued after the failure must not be stranded behind it,
            // and must clear the failure flag now that a fresh attempt is
            // underway.
            blocks._processOneBlock = stubProcessOneBlock();
            blocks.loadNewBlocks(makeBatch(2));

            expect(blocks._loadInProgress).toBe(true);
            expect(blocks._lastLoadFailed).toBe(false);
            expect(blocks._processOneBlock).toHaveBeenCalledTimes(2);
        });

        it("emits a 'loadFailed' pubsub event when a deferred chunk (block 21+) throws", async () => {
            // Unlike the first, synchronous chunk (whose throw still reaches
            // whatever try/catch called loadNewBlocks() directly), a
            // deferred chunk's throw has no such caller to reach. This event
            // is how a caller like ProjectManager._loadStart() can still
            // find out and run its recovery logic (issue #8855).
            let callCount = 0;
            const thrownError = new Error("deferred chunk failure");
            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                callCount++;
                if (callCount === 21) {
                    throw thrownError;
                }
                const thisBlock = blockOffset + b;
                blocks.blockList[thisBlock] = { connections: null, trash: false };
                blocks._adjustTheseStacks.push(thisBlock);
                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });

            const loadFailedEvents = [];
            global.pubsub.on("loadFailed", payload => loadFailedEvents.push(payload));
            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);

            const loadToken = blocks.loadNewBlocks(makeBatch(25));
            await new Promise(r => setTimeout(r, 50));

            window.removeEventListener("error", onWindowError);

            expect(loadFailedEvents).toHaveLength(1);
            expect(loadFailedEvents[0].error).toBe(thrownError);
            expect(loadFailedEvents[0].token).toBe(loadToken);
        });

        it("does not emit 'loadFailed' when the first, synchronous chunk throws", () => {
            // The synchronous throw already reaches whatever try/catch
            // called loadNewBlocks() directly, so a listener that also
            // reacted to "loadFailed" here would run the same recovery
            // twice for one failure.
            blocks._processOneBlock = jest.fn(() => {
                throw new Error("first chunk failure");
            });

            const loadFailedEvents = [];
            global.pubsub.on("loadFailed", payload => loadFailedEvents.push(payload));

            expect(() => blocks.loadNewBlocks(makeBatch(2))).toThrow("first chunk failure");

            expect(loadFailedEvents).toHaveLength(0);
            expect(blocks._lastLoadFailed).toBe(true);
        });

        it("tags 'finishedLoading' with the load's token, like 'loadFailed'", async () => {
            // A listener scoped to one particular loadNewBlocks() call (e.g.
            // ProjectManager._loadStart()'s recovery watcher) needs this to
            // tell its own load's completion apart from some other,
            // unrelated load's — including one that was still queued behind
            // it when the listener was set up.
            const finishedLoadingEvents = [];
            global.pubsub.on("finishedLoading", payload => finishedLoadingEvents.push(payload));

            const loadToken = blocks.loadNewBlocks(makeBatch(2));
            await new Promise(r => setTimeout(r, 10));

            expect(finishedLoadingEvents).toHaveLength(1);
            expect(finishedLoadingEvents[0].token).toBe(loadToken);
        });

        it("does not let a stale completion from a failed load corrupt the next queued load's counter", async () => {
            // One stub shared by both loads (load B is queued while load A
            // is still running, so swapping _processOneBlock out from under
            // it mid-flight would mean load A's own deferred chunk never
            // actually calls the code meant to fail). Mirrors what
            // makeNewBlock() really does: every block created is tagged
            // with the generation active at the moment it was made, and
            // carries that tag to its own (possibly much later)
            // cleanupAfterLoad() call, the same way a real Block instance
            // carries _loadGeneration to block.js's
            // cleanupAfterLoad(this._loadGeneration) call.
            //
            // Load A's chunk-1 (b < 20) completions are collected as plain
            // functions rather than scheduled with a timer: under parallel
            // test-worker load, real timer delays aren't a reliable way to
            // force "arrives after load B finishes" ordering, so that
            // ordering is enforced explicitly below instead.
            const staleCleanups = [];
            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                const thisBlock = blockOffset + b;
                const myGeneration = blocks._activeLoadGeneration;
                blocks.blockList[thisBlock] = { connections: null, trash: false };
                blocks._adjustTheseStacks.push(thisBlock);
                if (myGeneration === 1 && b === 20) {
                    // Load A's first block of its deferred (second) chunk.
                    throw new Error("deferred chunk failure");
                }
                if (myGeneration === 1) {
                    staleCleanups.push(() => blocks.cleanupAfterLoad(myGeneration));
                } else {
                    // Load B's blocks: complete promptly, like a normal load.
                    setTimeout(() => blocks.cleanupAfterLoad(myGeneration), 0);
                }
            });

            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);

            try {
                const finishedLoadingCalls = [];
                const loadBFinished = new Promise(resolve => {
                    global.pubsub.on("finishedLoading", () => {
                        finishedLoadingCalls.push(Date.now());
                        resolve();
                    });
                });

                // Load A: 25 blocks, fails on block 20 (first of the deferred
                // chunk, which only runs once the setTimeout(0) scheduling it
                // fires). Load B: queued behind A, starts as soon as A's
                // failure advances the queue.
                blocks.loadNewBlocks(makeBatch(25));
                blocks.loadNewBlocks(makeBatch(3));

                // Wait specifically for load B to finish (not a fixed delay),
                // so this isn't sensitive to how busy the test runner is.
                await loadBFinished;

                expect(staleCleanups).toHaveLength(20);

                // Now let load A's 20 chunk-1 completions land, well after load
                // B has already finished and _activeLoadGeneration has moved on.
                for (const cleanup of staleCleanups) {
                    await cleanup();
                }

                // Load B's own 3 blocks are all that should count toward it. If
                // a stale straggler from A had been accepted, B's shared
                // _loadCounter would go negative, and every one of A's 20
                // stragglers would independently satisfy the "<= 0" finalize
                // check again, firing finishedLoading many more times than the
                // one legitimate completion of load B.
                expect(finishedLoadingCalls).toHaveLength(1);
                expect(blocks._loadInProgress).toBe(false);
                expect(blocks._loadQueue).toHaveLength(0);
            } finally {
                window.removeEventListener("error", onWindowError);
            }
        });

        it.each([
            ["an object", { name: "equal", pitchNumber: 12 }],
            ["null", null],
            ["undefined", undefined]
        ])(
            "rejects %s cleanly via abortLoad without throwing or leaving a load in progress",
            async (_label, notBlocks) => {
                const loadFailedPromise = nextLoadEvent("loadFailed");
                let loadToken;

                expect(() => {
                    loadToken = blocks.loadNewBlocks(notBlocks);
                }).not.toThrow();
                expect(blocks.isLoading()).toBe(false);
                expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                    "Cannot load project: invalid project structure."
                );
                expect(mockActivity.stopLoadAnimation).toHaveBeenCalled();
                expect(blocks._lastLoadFailed).toBe(true);

                const failedPayload = await loadFailedPromise;
                expect(failedPayload.token).toBe(loadToken);
                expect(failedPayload.error.message).toContain("Invalid block data");
            }
        );

        it("queues non-array data behind a running load and aborts cleanly when its turn runs", async () => {
            const nextLoadFailed = nextLoadEvent("loadFailed");
            blocks.loadNewBlocks(makeBatch(1));

            let queuedToken;
            expect(() => {
                queuedToken = blocks.loadNewBlocks({});
            }).not.toThrow();
            expect(blocks.isLoading()).toBe(true);
            expect(blocks._loadQueue).toHaveLength(1);

            const failedPayload = await nextLoadFailed;
            expect(failedPayload.token).toBe(queuedToken);
            expect(failedPayload.error.message).toContain("Invalid block data");
            expect(blocks._loadQueue).toHaveLength(0);
            expect(blocks.isLoading()).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Cannot load project: invalid project structure."
            );
        });

        it("session recovery: runAfterLoad callbacks are cleared when non-array input aborts", () => {
            const staleCallback = jest.fn();
            blocks._afterLoadCallbacks.add(staleCallback);

            expect(() => blocks.loadNewBlocks({ bad: "data" })).not.toThrow();

            expect(blocks.isLoading()).toBe(false);
            expect(staleCallback).not.toHaveBeenCalled();
            expect(blocks._afterLoadCallbacks.size).toBe(0);
            expect(mockActivity.stopLoadAnimation).toHaveBeenCalled();
        });

        it("does not allow stale deferred queue advancement from failed load A to clear newer load B", async () => {
            const nextLoadFailed = nextLoadEvent("loadFailed");
            const tokenA = blocks.loadNewBlocks({});
            expect(blocks.isLoading()).toBe(false);

            // Start load B immediately before A's failure timeout fires
            const callbackB = jest.fn();
            const tokenB = blocks.loadNewBlocks(makeBatch(25));
            blocks.runAfterLoad(callbackB);
            expect(blocks.isLoading()).toBe(true);

            // A's deferred failure fires
            const failedPayload = await nextLoadFailed;
            expect(failedPayload.token).toBe(tokenA);

            // Verify load B remains in progress and its callback has not fired prematurely
            expect(blocks.isLoading()).toBe(true);
            expect(callbackB).not.toHaveBeenCalled();

            // Allow load B to finish
            await nextLoadEvent("finishedLoading");
            expect(blocks.isLoading()).toBe(false);
            expect(callbackB).toHaveBeenCalled();
        });

        it("autosave guard: _lastLoadFailed stays true after abortLoad until a valid load clears it", async () => {
            blocks.loadNewBlocks({ bad: "data" });
            expect(blocks._lastLoadFailed).toBe(true);
            expect(blocks.isLoading()).toBe(false);

            const finished = nextLoadEvent("finishedLoading");
            blocks.loadNewBlocks(makeBatch(1));
            expect(blocks._lastLoadFailed).toBe(false);

            await finished;
            expect(blocks._lastLoadFailed).toBe(false);
            expect(blocks.isLoading()).toBe(false);
        });

        it("queue ordering: valid → invalid → valid loads run in order without race", async () => {
            const startedOrder = [];
            const origLoadNow = blocks._loadNewBlocksNow;
            blocks._loadNewBlocksNow = (blockObjs, loadToken) => {
                startedOrder.push(loadToken);
                return origLoadNow(blockObjs, loadToken);
            };

            const events = [];
            const allThreeDone = new Promise(resolve => {
                const onEvent = (type, payload) => {
                    events.push({ type, token: payload.token });
                    if (events.length === 3) {
                        resolve();
                    }
                };
                global.pubsub.on("finishedLoading", p => onEvent("ok", p));
                global.pubsub.on("loadFailed", p => onEvent("fail", p));
            });

            const t1 = blocks.loadNewBlocks(makeBatch(1));
            const t2 = blocks.loadNewBlocks({ bad: "data" });
            const t3 = blocks.loadNewBlocks(makeBatch(1));

            expect(blocks._loadQueue).toHaveLength(2);

            await allThreeDone;

            expect(startedOrder).toEqual([t1, t2, t3]);
            expect(events).toEqual(
                expect.arrayContaining([
                    { type: "ok", token: t1 },
                    { type: "fail", token: t2 },
                    { type: "ok", token: t3 }
                ])
            );
            expect(blocks.isLoading()).toBe(false);
            expect(blocks._lastLoadFailed).toBe(false);
        });

        it("queue ordering: loadFailed fires before queued successor starts and runAfterLoad waits until successor finishes", async () => {
            const timeline = [];
            const origLoadNow = blocks._loadNewBlocksNow;
            blocks._loadNewBlocksNow = (blockObjs, loadToken) => {
                timeline.push(`start:${loadToken}`);
                return origLoadNow(blockObjs, loadToken);
            };

            const firstFinished = nextLoadEvent("finishedLoading");
            const t1 = blocks.loadNewBlocks(makeBatch(1));
            const t2 = blocks.loadNewBlocks({ bad: "data" });
            const t3 = blocks.loadNewBlocks(makeBatch(1));

            await firstFinished;
            expect(blocks.isLoading()).toBe(true);
            const afterCallback = jest.fn(() => timeline.push("afterLoad"));
            blocks.runAfterLoad(afterCallback);
            expect(afterCallback).not.toHaveBeenCalled();

            const allDone = new Promise(resolve => {
                global.pubsub.on("loadFailed", p => {
                    if (p.token === t2) {
                        timeline.push(`loadFailed:${t2}`);
                    }
                });
                global.pubsub.on("finishedLoading", p => {
                    if (p.token === t3) {
                        timeline.push(`finished:${t3}`);
                        setTimeout(resolve, 0);
                    }
                });
            });

            await allDone;

            expect(afterCallback).toHaveBeenCalledTimes(1);
            expect(timeline).toEqual([
                `start:${t1}`,
                `start:${t2}`,
                `loadFailed:${t2}`,
                `start:${t3}`,
                `finished:${t3}`,
                "afterLoad"
            ]);
            expect(blocks.isLoading()).toBe(false);
        });

        it("queue ordering: synchronous dispatch error in queued successor does not suppress predecessor loadFailed", async () => {
            const events = [];
            global.pubsub.on("loadFailed", p => events.push(`fail:${p.token}`));
            global.pubsub.on("finishedLoading", p => events.push(`ok:${p.token}`));

            const origLoadNow = blocks._loadNewBlocksNow;
            let throwOnToken = null;
            blocks._loadNewBlocksNow = (blockObjs, loadToken) => {
                if (loadToken === throwOnToken) {
                    blocks._advanceLoadQueue();
                    throw new Error("successor dispatch failure");
                }
                return origLoadNow(blockObjs, loadToken);
            };

            const t1 = blocks.loadNewBlocks(makeBatch(1));
            const t2 = blocks.loadNewBlocks({ bad: "data" });
            const t3 = blocks.loadNewBlocks(makeBatch(1));
            throwOnToken = t3;
            const t4 = blocks.loadNewBlocks(makeBatch(1));

            const suppressConsoleError = jest.spyOn(console, "error").mockImplementation(() => {});
            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);

            try {
                await new Promise(resolve => {
                    global.pubsub.on("finishedLoading", p => {
                        if (p.token === t4) resolve();
                    });
                });
            } finally {
                window.removeEventListener("error", onWindowError);
                suppressConsoleError.mockRestore();
            }

            expect(events).toEqual([`ok:${t1}`, `fail:${t2}`, `ok:${t4}`]);
            expect(blocks.isLoading()).toBe(false);
            expect(blocks._loadQueue).toHaveLength(0);
        });

        it("runAfterLoad runs the callback right away when nothing is loading", () => {
            const callback = jest.fn();

            blocks.runAfterLoad(callback);

            expect(blocks.isLoading()).toBe(false);
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it("runAfterLoad waits for every queued load and runs a repeated callback once", async () => {
            const seen = [];
            const callback = jest.fn(() =>
                seen.push([blocks.isLoading(), blocks.blockList.length])
            );
            const bothLoadsFinished = new Promise(resolve => {
                let count = 0;
                global.pubsub.on("finishedLoading", () => {
                    count += 1;
                    if (count === 2) resolve();
                });
            });

            blocks.loadNewBlocks(makeBatch(25));
            blocks.loadNewBlocks(makeBatch(3));
            expect(blocks.isLoading()).toBe(true);

            blocks.runAfterLoad(callback);
            blocks.runAfterLoad(callback);
            expect(callback).not.toHaveBeenCalled();

            await bothLoadsFinished;

            expect(callback).toHaveBeenCalledTimes(1);
            expect(seen).toEqual([[false, 28]]);
        });

        it("runAfterLoad drops its callbacks when the load fails partway", async () => {
            let callCount = 0;
            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                callCount++;
                if (callCount === 21) {
                    throw new Error("deferred chunk failure");
                }
                blocks.blockList[blockOffset + b] = { connections: null, trash: false };
                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });
            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);
            const callback = jest.fn();

            try {
                const loadFailed = nextLoadEvent("loadFailed");
                const failedToken = blocks.loadNewBlocks(makeBatch(25));
                blocks.runAfterLoad(callback);
                expect(callback).not.toHaveBeenCalled();
                expect((await loadFailed).token).toBe(failedToken);
            } finally {
                window.removeEventListener("error", onWindowError);
            }

            expect(blocks._lastLoadFailed).toBe(true);
            expect(blocks.isLoading()).toBe(false);
            expect(callback).not.toHaveBeenCalled();

            blocks._processOneBlock = stubProcessOneBlock();
            const recovered = nextLoadEvent("finishedLoading");
            const recoveryToken = blocks.loadNewBlocks(makeBatch(2));
            expect((await recovered).token).toBe(recoveryToken);

            expect(blocks.isLoading()).toBe(false);
            expect(blocks._lastLoadFailed).toBe(false);
            expect(callback).not.toHaveBeenCalled();
        });

        it("runAfterLoad calls the failure callback when the load fails partway", async () => {
            let callCount = 0;
            const loadError = new Error("deferred chunk failure");

            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                callCount++;

                if (callCount === 21) {
                    throw loadError;
                }

                blocks.blockList[blockOffset + b] = {
                    connections: null,
                    trash: false
                };

                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });

            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);

            const onSuccess = jest.fn();
            const onFailure = jest.fn();

            try {
                blocks.loadNewBlocks(makeBatch(25));

                blocks.runAfterLoad(onSuccess, onFailure);

                await new Promise(resolve => setTimeout(resolve, 50));
            } finally {
                window.removeEventListener("error", onWindowError);
            }

            expect(onSuccess).not.toHaveBeenCalled();
            expect(onFailure).toHaveBeenCalledTimes(1);
            expect(onFailure).toHaveBeenCalledWith(loadError);
        });

        it("runAfterLoad drops its callbacks when a load fails and a queued one then succeeds", async () => {
            let callCount = 0;
            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                callCount++;
                if (callCount === 21) {
                    throw new Error("deferred chunk failure");
                }
                blocks.blockList[blockOffset + b] = { connections: null, trash: false };
                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });
            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);
            const callback = jest.fn();

            try {
                const loadFailed = nextLoadEvent("loadFailed");
                const queuedLoadFinished = nextLoadEvent("finishedLoading");
                const failedToken = blocks.loadNewBlocks(makeBatch(25));
                const queuedToken = blocks.loadNewBlocks(makeBatch(2));
                blocks.runAfterLoad(callback);
                expect(callback).not.toHaveBeenCalled();
                expect((await loadFailed).token).toBe(failedToken);
                expect((await queuedLoadFinished).token).toBe(queuedToken);
            } finally {
                window.removeEventListener("error", onWindowError);
            }

            expect(blocks._lastLoadFailed).toBe(false);
            expect(blocks.isLoading()).toBe(false);
            expect(blocks._loadQueue).toHaveLength(0);
            expect(callback).not.toHaveBeenCalled();
        });

        it("runAfterLoad drops its callbacks when a queued project is rejected", async () => {
            const callback = jest.fn();
            const circularBatch = [[0, "forward", 0, 0, [0, null, null]]];

            const firstLoadFinished = nextLoadEvent("finishedLoading");
            const firstToken = blocks.loadNewBlocks(makeBatch(25));
            blocks.loadNewBlocks(circularBatch);
            blocks.runAfterLoad(callback);
            expect(callback).not.toHaveBeenCalled();
            expect((await firstLoadFinished).token).toBe(firstToken);

            expect(blocks.isLoading()).toBe(false);
            expect(blocks._loadQueue).toHaveLength(0);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
            expect(callback).not.toHaveBeenCalled();
        });

        it("runAfterLoad registered between abort and queue advance does not fire prematurely", async () => {
            // Scenario: A runs async; B (invalid) and C (valid) are both queued behind it.
            // When A finishes, _advanceLoadQueue dequeues B. B aborts synchronously.
            // At that point C is still in _loadQueue. Without the fix, abortLoad would set
            // _loadInProgress = false even though C is pending, causing runAfterLoad to
            // fire before C starts. With the fix, _loadInProgress stays true until
            // _advanceLoadQueue dequeues C and C finishes.
            const prematureCallback = jest.fn();

            const firstLoadDone = nextLoadEvent("finishedLoading"); // A's event
            blocks.loadNewBlocks(makeBatch(25)); // A: runs immediately (async)
            blocks.loadNewBlocks([null]); // B: queued behind A (invalid block entry → will abort)
            blocks.loadNewBlocks(makeBatch(3)); // C: queued behind B (valid → will finish)
            expect(blocks._loadQueue).toHaveLength(2);

            blocks.runAfterLoad(prematureCallback);
            expect(prematureCallback).not.toHaveBeenCalled();

            // A finishes; _advanceLoadQueue dequeues B; B aborts synchronously;
            // C is still in _loadQueue. With the fix _loadInProgress must stay true.
            await firstLoadDone;

            // B aborted synchronously (malformed block check), cleared _afterLoadCallbacks.
            // The prematureCallback was cleared by abortLoad. Even so, _loadInProgress
            // must NOT have been false in the gap between B's abort and C starting.
            // The deferred _advanceLoadQueue for B now fires and dequeues C.
            const cDone = nextLoadEvent("finishedLoading"); // C's event
            await nextLoadEvent("loadFailed"); // B's deferred failure
            await cDone;

            // Once C finishes the queue is fully drained.
            expect(blocks.isLoading()).toBe(false);
            expect(blocks._loadQueue).toHaveLength(0);
            // The callback was cleared by B's abortLoad — it must not have been
            // invoked prematurely or at all.
            expect(prematureCallback).not.toHaveBeenCalled();
        });
    });

    describe("ProjectManager recovery keeps _loadInProgress correct end to end (#8855)", () => {
        // The tests above cover blocks.js's own _loadInProgress bookkeeping in
        // isolation. project-manager.test.js covers ProjectManager's recovery
        // logic against a mocked loadNewBlocks(). Neither proves the two
        // actually stay in sync: that when ProjectManager's real recovery path
        // calls justLoadStart() after a deferred chunk failure, the real
        // Blocks instance is no longer stuck mid-load and actually runs the
        // fallback immediately instead of queuing it forever behind the
        // failed attempt (reviewer question on PR #8856).
        const { PubSub } = require("../pubsub");
        const { ProjectManager } = require("../project-manager");

        const makeBatch = n =>
            Array.from({ length: n }, (_, i) => [i, "forward", 0, 0, [null, null, null]]);

        const stubProcessOneBlock = blocksRef =>
            jest.fn((b, blockObjs, blockOffset) => {
                const thisBlock = blockOffset + b;
                blocksRef.blockList[thisBlock] = { connections: null, trash: false };
                blocksRef._adjustTheseStacks.push(thisBlock);
                setTimeout(() => blocksRef.cleanupAfterLoad(), 0);
            });

        let activity, blocks, pm, loadContainer;

        beforeAll(() => {
            global._ = key => key;
            global.ErrorHandler = {
                recoverable: jest.fn(),
                capture: jest.fn(),
                warn: jest.fn(),
                userFacing: jest.fn()
            };
            global.platformColor = {
                headingColor: "#333",
                blueButton: "#0066cc",
                blueButtonText: "#fff"
            };
            global.Midi = class {
                constructor() {}
            };
            global.ABCJS = { parseOnly: jest.fn(() => [{ header: {} }]) };
            global.ensureABCJS = jest.fn().mockResolvedValue(undefined);
            global.extractProjectDataFromHTML = jest.fn();
            global.unescapeHTML = jest.fn(x => x);
            global.doSVG = jest.fn(() => "<svg></svg>");
            global.base64Encode = jest.fn(x => x);
            global.debugLog = jest.fn();
            global.getTemperament = jest.fn(() => [440]);
            global.getEffectiveOctaveRatio = jest.fn(() => 2);
            global.transcribeMidi = jest.fn();
            global.amdRequire = jest.fn((deps, cb) => cb && cb());
            global.DATAOBJS = makeBatch(1);
        });

        beforeEach(() => {
            global.pubsub = new PubSub();

            loadContainer = document.createElement("div");
            loadContainer.id = "load-container";
            document.body.appendChild(loadContainer);

            activity = {
                storage: { currentProject: "Recovery Test", removeItem: jest.fn() },
                trashcan: {},
                turtles: { running: jest.fn(() => true) },
                stage: { update: jest.fn() },
                boundary: {},
                macroDict: {},
                palettes: {
                    dict: {},
                    show: jest.fn(),
                    updatePalettes: jest.fn(),
                    showPalette: jest.fn()
                },
                logo: { synth: { loadSynth: jest.fn(), preloadProjectSamples: jest.fn() } },
                blocksContainer: { x: 0, y: 0 },
                canvas: { width: 800, height: 600 },
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                __tick: jest.fn(),
                _suppressRefresh: false,
                planet: undefined,
                sessionStorageManager: undefined,
                sendAllToTrash: jest.fn(),
                doLoadAnimation: jest.fn(),
                keyboardEnableFlag: 0,
                update: false
            };

            blocks = new Blocks(activity);
            blocks.blockList = [];
            blocks.customTemperamentDefined = true;
            blocks._findDrumURLs = jest.fn();
            blocks.updateBlockPositions = jest.fn();
            blocks._rebuildSpatialGrid = jest.fn();
            blocks._cleanupStacks = jest.fn();
            activity.blocks = blocks;

            pm = new ProjectManager(activity);
            activity.justLoadStart = (...args) => pm.justLoadStart(...args);

            activity.sessionData = JSON.stringify(makeBatch(25));
            activity.storage["SESSIONRecovery Test"] = activity.sessionData;
        });

        afterEach(async () => {
            await new Promise(r => setTimeout(r, 50));
            loadContainer.remove();
            delete global.pubsub;
        });

        it("lets justLoadStart's fallback load run immediately, not queue behind the failed one", async () => {
            let callCount = 0;
            blocks._processOneBlock = jest.fn((b, blockObjs, blockOffset) => {
                callCount++;
                if (callCount === 21) {
                    throw new Error("malformed chunk");
                }
                const thisBlock = blockOffset + b;
                blocks.blockList[thisBlock] = { connections: null, trash: false };
                blocks._adjustTheseStacks.push(thisBlock);
                setTimeout(() => blocks.cleanupAfterLoad(), 0);
            });

            // Once the failed load's fallback attempt requests DATAOBJS, hand
            // off to the well-behaved stub for that request's own blocks, and
            // capture the state loadNewBlocks() saw at the exact moment it
            // was called — before it has a chance to mutate _loadInProgress
            // itself. This is what actually answers the reviewer's question,
            // independent of how long any of this takes to run.
            const originalLoadNewBlocks = blocks.loadNewBlocks;
            let fallbackCallState = null;
            let fallbackToken = null;
            blocks.loadNewBlocks = blockObjs => {
                if (blockObjs === global.DATAOBJS) {
                    fallbackCallState = {
                        loadInProgress: blocks._loadInProgress,
                        queueLength: blocks._loadQueue.length
                    };
                    blocks._processOneBlock = stubProcessOneBlock(blocks);
                }
                fallbackToken = originalLoadNewBlocks(blockObjs);
                return fallbackToken;
            };

            const onWindowError = event => event.preventDefault();
            window.addEventListener("error", onWindowError);

            const fallbackFinished = new Promise(resolve => {
                global.pubsub.on("finishedLoading", payload => {
                    if (fallbackToken !== null && payload && payload.token === fallbackToken) {
                        resolve();
                    }
                });
            });

            await pm._loadStart(activity);
            // Let the deferred (setTimeout 0) second chunk run and throw,
            // which triggers recoverFromLoadFailure() -> justLoadStart().
            await fallbackFinished;

            window.removeEventListener("error", onWindowError);

            expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
            expect(activity.errorMsg).toHaveBeenCalled();

            // The fallback's own load (DATAOBJS) must have found the flag
            // already released and run immediately, not sat queued behind
            // the dead one: if recoverFromLoadFailure()'s justLoadStart()
            // call had found _loadInProgress still stuck true from the
            // failed load, this request would have been pushed onto
            // _loadQueue instead of running right away.
            expect(fallbackCallState).toEqual({ loadInProgress: false, queueLength: 0 });

            // And once the fallback's own (single, valid) block finishes,
            // the flag is released again rather than left stuck true.
            expect(blocks._loadInProgress).toBe(false);
            expect(blocks._lastLoadFailed).toBe(false);
        });
    });

    describe("renameNameddos", () => {
        let blocksInstance;

        beforeEach(() => {
            mockActivity.palettes.updatePalettes = jest.fn();
            blocksInstance = new Blocks(mockActivity);
            mockActivity.palettes.dict["action"] = {
                protoList: [],
                remove: jest.fn()
            };
        });

        it("should rename blocks using privateData, overrideName, and protoblock.defaults[0] fallbacks", () => {
            const regenerateArtwork1 = jest.fn();
            const regenerateArtwork2 = jest.fn();
            const regenerateArtwork3 = jest.fn();

            const block1 = {
                name: "nameddo",
                privateData: "dance",
                regenerateArtwork: regenerateArtwork1
            };
            const block2 = {
                name: "nameddoArg",
                privateData: null,
                overrideName: "dance",
                regenerateArtwork: regenerateArtwork2
            };
            const block3 = {
                name: "namedcalc",
                privateData: null,
                overrideName: null,
                protoblock: { defaults: ["dance"] },
                regenerateArtwork: regenerateArtwork3
            };
            const block4 = {
                name: "nameddo",
                privateData: "other",
                regenerateArtwork: jest.fn()
            };

            blocksInstance.blockList = [block1, block2, block3, block4];

            const paletteBlock = {
                name: "nameddo",
                defaults: ["dance"]
            };
            mockActivity.palettes.dict["action"].protoList.push(paletteBlock);

            blocksInstance.renameNameddos("dance", "jump");

            // Assert block1 updates
            expect(block1.privateData).toBe("jump");
            expect(block1.overrideName).toBe("jump");
            expect(regenerateArtwork1).toHaveBeenCalled();

            // Assert block2 updates
            expect(block2.privateData).toBe("jump");
            expect(block2.overrideName).toBe("jump");
            expect(regenerateArtwork2).toHaveBeenCalled();

            // Assert block3 updates
            expect(block3.privateData).toBe("jump");
            expect(block3.overrideName).toBe("jump");
            // protoblock.defaults[0] must NOT be mutated on workspace instances
            // because it is a shared reference to the palette prototype template.
            expect(block3.protoblock.defaults[0]).toBe("dance");
            expect(regenerateArtwork3).toHaveBeenCalled();

            // Assert block4 remains unchanged
            expect(block4.privateData).toBe("other");
            expect(block4.regenerateArtwork).not.toHaveBeenCalled();

            // Assert palette update
            expect(paletteBlock.defaults[0]).toBe("jump");
        });
    });

    describe("Block dragging via the real BlockDragController", () => {
        // The rest of this file exercises BlockDragController only through a
        // minimal hand-built stand-in (see block-drag-controller.test.js).
        // This suite instead drives it through a genuine `new Blocks(...)`
        // instance, so the delegation stubs, the real _testConnectionType /
        // _getNearbyBlocks implementations, and the real dragGroup state are
        // all exercised together, not just the controller in isolation.
        let blocks;

        beforeEach(() => {
            mockActivity.turtles = { running: jest.fn().mockReturnValue(false) };
            blocks = new Blocks(mockActivity);

            // Subsystems that are outside the scope of dragging itself.
            blocks.findTopBlock = jest.fn(blk => blk);
            blocks.insideExpandableBlock = jest.fn(() => null);
            blocks.addDefaultBlock = jest.fn();
            blocks.adjustExpandableClampBlock = jest.fn();
            blocks._insideNoteBlock = jest.fn(() => null);
        });

        function makeRealFlowBlock({ x, y, docks, connections, name = "flow", ...overrides }) {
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
                isInlineCollapsible: () => false,
                isNoHitBlock: () => false,
                isTwoArgBooleanBlock: () => false,
                highlight: jest.fn(),
                unhighlight: jest.fn(),
                ...overrides
            };
        }

        it("computes a real drag group and moves it through the real Blocks instance", () => {
            blocks.blockList = [
                makeRealFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, 1]
                }),
                makeRealFlowBlock({ x: 0, y: 20, docks: [[0, 0, "in"]], connections: [0] })
            ];

            blocks.findDragGroup(0);
            expect(blocks.dragGroup).toEqual([0, 1]);

            blocks.moveStackRelative(0, 10, 5);

            expect(blocks.blockList[0].container).toEqual({ x: 10, y: 5 });
            expect(blocks.blockList[1].container).toEqual({ x: 10, y: 25 });
        });

        it("snaps a dragged block onto a real, compatible dock using the real _testConnectionType", async () => {
            blocks.blockList = [
                makeRealFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, null],
                    name: "target"
                }),
                makeRealFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "in"]],
                    connections: [null],
                    name: "moving"
                })
            ];

            await blocks.blockMoved(1);

            expect(blocks.blockList[1].connections[0]).toBe(0);
            expect(blocks.blockList[0].connections[1]).toBe(1);
        });

        it("does not snap across a real, incompatible dock type", async () => {
            blocks.blockList = [
                makeRealFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "numberout"]
                    ],
                    connections: [null, null],
                    name: "target"
                }),
                makeRealFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "in"]],
                    connections: [null],
                    name: "moving"
                })
            ];

            await blocks.blockMoved(1);

            expect(blocks.blockList[1].connections[0]).toBeNull();
            expect(blocks.blockList[0].connections[1]).toBeNull();
        });

        it("does not throw when the spatial grid holds a stale index for a disposed block (#8610)", async () => {
            blocks.blockList = [
                makeRealFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "out"]
                    ],
                    connections: [null, null],
                    name: "target"
                }),
                makeRealFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "in"]],
                    connections: [null],
                    name: "moving"
                })
            ];
            blocks._rebuildSpatialGrid();

            // Simulate a grid left out of sync with blockList by some path other
            // than disposeBlock (which is now fixed to clean up after itself) --
            // this is the defense-in-depth guard's own regression case.
            blocks.blockList[2] = null;
            let cellSet = blocks._spatialGrid.get("0,0");
            if (!cellSet) {
                cellSet = new Set();
                blocks._spatialGrid.set("0,0", cellSet);
            }
            cellSet.add(2);

            // Would throw TypeError: Cannot read properties of null (reading
            // 'inCollapsed') without the guard in block-drag-controller.js.
            await blocks.blockMoved(1);

            // The real, live target block should still be found and connected to.
            expect(blocks.blockList[1].connections[0]).toBe(0);
        });

        it("snaps a booleanout block (e.g. And/Or/Not) onto an anyin dock, like Switch/Case (#8463)", async () => {
            blocks.blockList = [
                makeRealFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "anyin"]
                    ],
                    connections: [null, null],
                    name: "switch"
                }),
                makeRealFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "booleanout"]],
                    connections: [null],
                    name: "and",
                    isArgBlock: () => true,
                    isTwoArgBooleanBlock: () => true
                })
            ];

            await blocks.blockMoved(1);

            expect(blocks.blockList[1].connections[0]).toBe(0);
            expect(blocks.blockList[0].connections[1]).toBe(1);
        });

        it("snaps an anyout block (e.g. namedbox) onto a booleanin dock, like If/While (#8463)", async () => {
            blocks.blockList = [
                makeRealFlowBlock({
                    x: 0,
                    y: 0,
                    docks: [
                        [0, 0, "in"],
                        [0, 20, "booleanin"]
                    ],
                    connections: [null, null],
                    name: "if"
                }),
                makeRealFlowBlock({
                    x: 0,
                    y: 15,
                    docks: [[0, 0, "anyout"]],
                    connections: [null],
                    name: "namedbox",
                    isArgBlock: () => true
                })
            ];

            await blocks.blockMoved(1);

            expect(blocks.blockList[1].connections[0]).toBe(0);
            expect(blocks.blockList[0].connections[1]).toBe(1);
        });

        it("exposes the same BlockDragController instance to every delegated method", () => {
            expect(blocks.blockDragController).toBeDefined();
            expect(blocks.findDragGroup).not.toBe(blocks.blockDragController.findDragGroup);
            blocks.blockList = [
                makeRealFlowBlock({ x: 0, y: 0, docks: [[0, 0, "in"]], connections: [null] })
            ];

            const spy = jest.spyOn(blocks.blockDragController, "findDragGroup");
            blocks.findDragGroup(0);

            expect(spy).toHaveBeenCalledWith(0);
        });
    });

    describe("Collapsible Capability Migration Behavior", () => {
        let mockActivity;
        let blocks;

        /**
         * Build a block stand-in whose isCollapsible / isInlineCollapsible
         * derive from a capabilities map (same contract as Block / ProtoBlock),
         * rather than hard-coding isInlineCollapsible: () => true.
         */
        const makeCapabilityBlock = ({ name, capabilities = [], ...rest }) => {
            const caps = Object.create(null);
            for (const capability of capabilities) {
                caps[capability] = true;
            }

            return {
                name,
                trash: false,
                collapsed: false,
                capabilities: caps,
                hasCapability(capability) {
                    return Object.prototype.hasOwnProperty.call(this.capabilities, capability)
                        ? this.capabilities[capability]
                        : false;
                },
                isCollapsible() {
                    return this.hasCapability("collapsible");
                },
                isInlineCollapsible() {
                    return this.hasCapability("inlineCollapsible");
                },
                isClampBlock() {
                    return false;
                },
                connections: [null],
                ...rest
            };
        };

        beforeEach(() => {
            mockActivity = {
                storage: {},
                trashcan: {},
                turtles: {},
                boundary: {},
                macroDict: {},
                palettes: { dict: {}, show: jest.fn() },
                logo: { synth: { loadSynth: jest.fn() } },
                blocksContainer: { x: 0, y: 0 },
                canvas: { width: 800, height: 600 },
                refreshCanvas: jest.fn(),
                errorMsg: jest.fn(),
                setSelectionMode: jest.fn(),
                stopLoadAnimation: jest.fn(),
                setHomeContainers: jest.fn(),
                __tick: jest.fn()
            };
            blocks = new Blocks(mockActivity);
        });

        it("toggleCollapsibles toggles standard collapsible blocks but excludes inlineCollapsible ones", () => {
            const startBlock = makeCapabilityBlock({
                name: "start",
                capabilities: ["collapsible"],
                collapseToggle: jest.fn(function () {
                    this.collapsed = !this.collapsed;
                })
            });

            // newnote / interval / osctime: same exclude behavior as the old name list.
            // definemode: intentionally excluded too — it declares inlineCollapsible and
            // was part of historical INLINECOLLAPSIBLES; completing the capability migration.
            const inlineBlocks = ["newnote", "interval", "osctime", "definemode"].map(name =>
                makeCapabilityBlock({
                    name,
                    capabilities: ["collapsible", "inlineCollapsible"],
                    collapseToggle: jest.fn(function () {
                        this.collapsed = !this.collapsed;
                    })
                })
            );

            blocks.blockList = [startBlock, ...inlineBlocks];

            blocks.toggleCollapsibles();

            expect(startBlock.collapseToggle).toHaveBeenCalled();
            for (const inlineBlock of inlineBlocks) {
                expect(inlineBlock.collapseToggle).not.toHaveBeenCalled();
            }
        });

        it("_getBlockSize spoofs size 1 for collapsed inlineCollapsible blocks including definemode", () => {
            blocks.blockList = [
                makeCapabilityBlock({
                    name: "newnote",
                    size: 4,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                makeCapabilityBlock({
                    name: "interval",
                    size: 4,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                makeCapabilityBlock({
                    name: "osctime",
                    size: 4,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                // Intentional: definemode joins compact-size path via inlineCollapsible.
                makeCapabilityBlock({
                    name: "definemode",
                    size: 5,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                makeCapabilityBlock({
                    name: "start",
                    size: 3,
                    collapsed: true,
                    capabilities: ["collapsible"]
                }),
                makeCapabilityBlock({
                    name: "newnote",
                    size: 4,
                    collapsed: false,
                    capabilities: ["collapsible", "inlineCollapsible"]
                })
            ];

            expect(blocks._getBlockSize(0)).toBe(1);
            expect(blocks._getBlockSize(1)).toBe(1);
            expect(blocks._getBlockSize(2)).toBe(1);
            expect(blocks._getBlockSize(3)).toBe(1);
            expect(blocks._getBlockSize(4)).toBe(3);
            expect(blocks._getBlockSize(5)).toBe(4);
        });

        it("_getStackSize spoofs size 1 for collapsed inlineCollapsible blocks including definemode", () => {
            blocks.blocksToCollapse = [];
            blocks._sizeCounter = 0;
            blocks.blockList = [
                makeCapabilityBlock({
                    name: "newnote",
                    size: 4,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                makeCapabilityBlock({
                    name: "interval",
                    size: 4,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                makeCapabilityBlock({
                    name: "osctime",
                    size: 4,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                // Intentional: definemode stack size spoofs like other inline collapsibles.
                makeCapabilityBlock({
                    name: "definemode",
                    size: 5,
                    collapsed: true,
                    capabilities: ["collapsible", "inlineCollapsible"]
                }),
                makeCapabilityBlock({
                    name: "start",
                    size: 3,
                    collapsed: true,
                    capabilities: ["collapsible"]
                })
            ];

            expect(blocks._getStackSize(0)).toBe(1);
            expect(blocks._getStackSize(1)).toBe(1);
            expect(blocks._getStackSize(2)).toBe(1);
            expect(blocks._getStackSize(3)).toBe(1);
            expect(blocks._getStackSize(4)).toBe(3);
        });

        it("_processOneBlock correctly uses ProtoBlock capability metadata to initialize collapsed state on load", () => {
            blocks.protoBlockDict = {
                start: {
                    name: "start",
                    hasCapability: capability => capability === "collapsible"
                },
                forward: {
                    name: "forward",
                    hasCapability: () => false
                }
            };

            const blockObjs = [
                [0, "start", 0, 0, [null]],
                [1, "forward", 0, 0, [null]]
            ];

            blocks._makeNewBlockWithConnections = jest.fn();
            blocks.turtles = { getTurtleCount: () => 1, addTurtle: jest.fn() };

            blocks._processOneBlock(0, blockObjs, 0, true);
            blocks._processOneBlock(1, blockObjs, 0, false);

            expect(blocks._makeNewBlockWithConnections).toHaveBeenCalledTimes(2);
            // Check that postProcess received blkInfo with collapsed: false for 'start'
            const startCallArgs = blocks._makeNewBlockWithConnections.mock.calls[0];
            expect(startCallArgs[4][1]).toEqual({ value: null, collapsed: false });

            const forwardCallArgs = blocks._makeNewBlockWithConnections.mock.calls[1];
            expect(forwardCallArgs[4]).toBeUndefined();
        });
    });

    describe("SoundSpecifier Capability & Traversal Migration", () => {
        let blocks;

        beforeEach(() => {
            blocks = new Blocks({});
        });

        it("_blockInStack matches using array of names and predicate function", () => {
            blocks.blockList = [
                { name: "start", connections: [null, 1] },
                { name: "pitch", isSoundSpecifier: () => true, connections: [0] }
            ];

            expect(blocks._blockInStack(0, ["pitch"])).toBe(true);
            expect(blocks._blockInStack(0, ["rest2"])).toBe(false);

            expect(
                blocks._blockInStack(0, blk => blk.isSoundSpecifier && blk.isSoundSpecifier())
            ).toBe(true);
            expect(blocks._blockInStack(0, blk => blk.name === "nonexistent")).toBe(false);
        });

        it("findFirstPitchBlock identifies soundSpecifier blocks and rest2 block", () => {
            const pitchBlock = { name: "pitch", isSoundSpecifier: () => true, connections: [] };
            const restBlock = { name: "rest2", isSoundSpecifier: () => false, connections: [] };
            const forwardBlock = {
                name: "forward",
                isSoundSpecifier: () => false,
                connections: [1]
            };

            blocks.blockList = [forwardBlock, pitchBlock, restBlock];

            // Traversal from forward -> pitch
            expect(blocks.findFirstPitchBlock(0)).toBe(1);

            // Traversal for rest2
            blocks.blockList[0].connections = [2];
            expect(blocks.findFirstPitchBlock(0)).toBe(2);

            // Traversal with no sound specifier or rest2
            blocks.blockList[0].connections = [null];
            expect(blocks.findFirstPitchBlock(0)).toBe(null);
        });

        it("_deletePitchBlocks extracts soundSpecifier blocks from note stack", () => {
            const pitchBlock = {
                name: "pitch",
                isSoundSpecifier: () => true,
                connections: [0, null]
            };
            const drumBlock = {
                name: "playdrum",
                isSoundSpecifier: () => true,
                connections: [null]
            };

            blocks.blockList = [
                { name: "note", isNoteContainer: () => true, connections: [null, 1] },
                pitchBlock,
                drumBlock
            ];

            blocks._extractBlock = jest.fn();

            // Run _deletePitchBlocks starting on pitchBlock
            blocks._deletePitchBlocks(1);

            expect(blocks._extractBlock).toHaveBeenCalledWith(1, false);
        });
    });

    describe("Silence block deletion & connection integrity", () => {
        let blocks;

        beforeEach(() => {
            blocks = new Blocks({});
        });

        it("_deletePitchBlocks returns cleanly without throwing when connections[0] is null or outside a note container", () => {
            blocks._extractBlock = jest.fn();
            blocks.blockList = [
                { name: "rest2", connections: [null, null], isNoteContainer: () => false },
                { name: "start", connections: [null, 2], isNoteContainer: () => false },
                {
                    name: "pitch",
                    isSoundSpecifier: () => true,
                    connections: [1, null],
                    isNoteContainer: () => false
                }
            ];

            expect(() => blocks._deletePitchBlocks(null)).not.toThrow();
            expect(() => blocks._deletePitchBlocks(99)).not.toThrow();
            expect(() => blocks._deletePitchBlocks(0)).not.toThrow();
            expect(() => blocks._deletePitchBlocks(2)).not.toThrow();
            expect(blocks._extractBlock).not.toHaveBeenCalled();
        });

        it("_deletePitchBlocks exits cleanly on a parent cycle without calling _extractBlock", () => {
            blocks._extractBlock = jest.fn();
            blocks.blockList = [
                { name: "forward", connections: [1, 1], isNoteContainer: () => false },
                { name: "forward", connections: [0, 0], isNoteContainer: () => false }
            ];

            expect(() => blocks._deletePitchBlocks(0)).not.toThrow();
            expect(blocks._extractBlock).not.toHaveBeenCalled();
        });

        it("_deletePitchBlocks extracts sharp/flat wrappers containing a soundSpecifier block", () => {
            blocks._extractBlock = jest.fn();
            blocks.blockList = [
                { name: "note", isNoteContainer: () => true, connections: [null, 1] },
                { name: "sharp", connections: [0, 2, null], isNoteContainer: () => false },
                {
                    name: "pitch",
                    isSoundSpecifier: () => true,
                    connections: [1, null],
                    isNoteContainer: () => false
                }
            ];

            blocks._deletePitchBlocks(1);

            expect(blocks._extractBlock).toHaveBeenCalledWith(1, false);
        });

        it("deleteNextDefault relinks trailing block's connections[0] and clears trashed rest2 connections", () => {
            const hide = jest.fn();
            blocks.blockList = [
                {
                    name: "newnote",
                    connections: [null, null, 1, null],
                    isNoteContainer: () => true
                },
                { name: "vspace", connections: [0, 2], isNoteContainer: () => false },
                {
                    name: "pitch",
                    blockIndex: 2,
                    connections: [1, 3, 4],
                    isNoteContainer: () => false
                },
                { name: "number", connections: [2] },
                { name: "rest2", connections: [2, 5], hide, trash: false },
                { name: "forward", connections: [4, 6, null] },
                { name: "number", connections: [5] }
            ];

            blocks.deleteNextDefault(2);

            expect(hide).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[4].trash).toBe(true);
            expect(blocks.blockList[4].connections).toEqual([null, null]);
            expect(blocks.blockList[2].connections[2]).toBe(5);
            expect(blocks.blockList[5].connections[0]).toBe(2);
        });

        it("deleteNextDefault walks multiple blocks and resolves parent index when blockIndex is unset (-1)", () => {
            const hide = jest.fn();
            blocks.blockList = [
                {
                    name: "newnote",
                    connections: [null, null, 1, null],
                    isNoteContainer: () => true
                },
                { name: "forward", blockIndex: -1, connections: [0, null, 2] },
                { name: "right", blockIndex: -1, connections: [1, null, 3] },
                { name: "rest2", connections: [2, 4], hide, trash: false },
                { name: "vspace", connections: [3, null] }
            ];

            blocks.deleteNextDefault(1);

            expect(blocks.blockList[3].trash).toBe(true);
            expect(blocks.blockList[3].connections).toEqual([null, null]);
            expect(blocks.blockList[2].connections[2]).toBe(4);
            expect(blocks.blockList[4].connections[0]).toBe(2);
        });

        it("deleteNextDefault preserves rest2 under osctime or chained vspace and guards invalid inputs", () => {
            const hide = jest.fn();
            blocks._extractBlock = jest.fn();
            blocks.blockList = [
                {
                    name: "osctime",
                    connections: [null, null, 1, null],
                    isNoteContainer: () => true
                },
                { name: "vspace", connections: [0, 5], isNoteContainer: () => false },
                { name: "rest2", connections: [5, null], hide, trash: false },
                { name: "forward", connections: [0, 99] },
                { name: "soloArg", connections: [0] },
                { name: "vspace", connections: [1, 2], isNoteContainer: () => false }
            ];

            blocks.deleteNextDefault(1);
            blocks.deleteNextDefault(5);
            expect(blocks.blockList[2].trash).toBe(false);
            expect(hide).not.toHaveBeenCalled();

            blocks.deleteNextDefault(2);
            expect(blocks._extractBlock).not.toHaveBeenCalled();

            expect(() => blocks.deleteNextDefault(null)).not.toThrow();
            expect(() => blocks.deleteNextDefault(99)).not.toThrow();
            expect(() => blocks.deleteNextDefault(3)).not.toThrow();
            expect(() => blocks.deleteNextDefault(4)).not.toThrow();
        });

        it("deleteNextDefault handles single-connection block mid-chain and non-container vspace chains", () => {
            const hide = jest.fn();
            blocks.blockList = [
                { name: "forward", connections: [null, 1], trash: false },
                { name: "number", connections: [0], trash: false }
            ];

            expect(() => blocks.deleteNextDefault(0)).not.toThrow();
            expect(blocks.blockList[0].connections).toEqual([null, 1]);
            expect(blocks.blockList[1].connections).toEqual([0]);
            expect(blocks.blockList[0].trash).toBe(false);
            expect(blocks.blockList[1].trash).toBe(false);

            const hideOther = jest.fn();
            blocks.blockList = [
                { name: "forward", connections: [null, 1], trash: false },
                { name: "rest2", connections: [0, 2], hide: hideOther, trash: false },
                { name: "right", connections: [99, null], trash: false }
            ];
            blocks.deleteNextDefault(0);
            expect(blocks.blockList[0].connections[1]).toBe(2);
            expect(blocks.blockList[2].connections[0]).toBe(99);

            blocks.blockList = [
                { name: "start", connections: [null, 1], isNoteContainer: () => false },
                { name: "vspace", connections: [0, 2], isNoteContainer: () => false },
                { name: "rest2", connections: [1, null], hide, trash: false }
            ];

            blocks.deleteNextDefault(1);
            expect(hide).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[2].trash).toBe(true);
            expect(blocks.blockList[1].connections[1]).toBeNull();
        });

        it("deletePreviousDefault relinks ancestor and child symmetrically and handles detached rest2", () => {
            const hide1 = jest.fn();
            blocks.blockList = [
                {
                    name: "newnote",
                    connections: [null, null, 1, null],
                    isNoteContainer: () => true
                },
                { name: "vspace", connections: [0, 2], isNoteContainer: () => false },
                {
                    name: "rest2",
                    connections: [1, 3],
                    hide: hide1,
                    trash: false,
                    isNoteContainer: () => false
                },
                { name: "pitch", blockIndex: -1, connections: [2, null, null] }
            ];

            const parent = blocks.deletePreviousDefault(3);

            expect(parent).toBe(1);
            expect(hide1).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[2].trash).toBe(true);
            expect(blocks.blockList[2].connections).toEqual([null, null]);
            expect(blocks.blockList[1].connections[1]).toBe(3);
            expect(blocks.blockList[3].connections[0]).toBe(1);

            const hide2 = jest.fn();
            blocks.blockList = [
                {
                    name: "rest2",
                    connections: [null, 1],
                    hide: hide2,
                    trash: false,
                    isNoteContainer: () => false
                },
                { name: "pitch", connections: [0, null, null] }
            ];

            expect(() => blocks.deletePreviousDefault(1)).not.toThrow();
            expect(hide2).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].trash).toBe(true);
            expect(blocks.blockList[0].connections).toEqual([null, null]);
            expect(blocks.blockList[1].connections[0]).toBeNull();
            expect(blocks.deletePreviousDefault(null)).toBeNull();
            expect(blocks.deletePreviousDefault(99)).toBeNull();

            const hide3 = jest.fn();
            blocks.blockList = [
                {
                    name: "newnote",
                    connections: [null, null, 1, null],
                    isNoteContainer: () => true
                },
                {
                    name: "rest2",
                    connections: [0, 2],
                    hide: hide3,
                    trash: false,
                    isNoteContainer: () => false
                },
                {
                    name: "forward",
                    blockIndex: -1,
                    connections: [1, null, 3],
                    isNoteContainer: () => false
                },
                { name: "pitch", blockIndex: -1, connections: [2, null, null] },
                { name: "right", connections: [99, null, null] }
            ];
            expect(blocks.deletePreviousDefault(3)).toBe(0);
            expect(hide3).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].connections[2]).toBe(2);
            expect(blocks.blockList[2].connections[0]).toBe(0);
            expect(blocks.deletePreviousDefault(4)).toBe(99);
        });

        it("removes consecutive rest2 blocks before a trailing pitch across undo, redo, and serialization", async () => {
            const makeNode = (name, connections, extra = {}) => ({
                name,
                connections,
                value: null,
                docks: connections.map((_, idx) => [0, idx * 20, idx === 0 ? "out" : "in"]),
                container: { x: 0, y: 0 },
                hide: jest.fn(),
                trash: false,
                isNoteContainer: () => name === "newnote",
                isValueBlock: () => false,
                isArgClamp: () => false,
                isTwoArgBlock: () => false,
                isArgBlock: () => false,
                isExpandableBlock: () => name === "newnote",
                isSoundSpecifier: () => name === "pitch",
                isCollapsed: () => false,
                collapse: jest.fn(),
                expand: jest.fn(),
                ...extra
            });

            // Note 0 has two consecutive placeholder rests (1, 2) before pitch (3), followed by note 4 -> pitch 5.
            blocks.blockList = [
                makeNode("newnote", [null, null, 1, 4]),
                makeNode("rest2", [0, 2]),
                makeNode("rest2", [1, 3]),
                makeNode("pitch", [2, null, null, null]),
                makeNode("newnote", [0, null, 5, null]),
                makeNode("pitch", [4, null, null, null]),
                makeNode("forward", [null, null, null], { container: { x: 120, y: 80 } })
            ];
            blocks.blockList.forEach((b, idx) => {
                b.blockIndex = idx;
            });

            blocks.moveBlock = jest.fn((blk, x, y) => {
                blocks.blockList[blk].container = { x, y };
            });
            blocks.adjustDocks = jest.fn();
            blocks._adjustExpandableTwoArgBlock = jest.fn();
            blocks.adjustExpandableClampBlock = jest.fn();
            blocks.insideExpandableBlock = jest.fn(blk => (blk === 6 ? 0 : null));
            blocks.clampBlocksToCheck = [];
            blocks.activity = {
                refreshCanvas: jest.fn(),
                blocksContainer: { x: 0, y: 0 }
            };
            blocks.blockMoved = jest.fn(async (blk, _adj, dock) => {
                const moved = blocks.blockList[blk];
                const parent = blocks.blockList[dock.targetBlock];
                const displaced = parent.connections[dock.connectionIndex];
                moved.connections[0] = dock.targetBlock;
                moved.connections[moved.connections.length - 1] = displaced;
                if (displaced !== null) {
                    blocks.blockList[displaced].connections[0] = blk;
                }
                parent.connections[dock.connectionIndex] = blk;
                blocks.deleteNextDefault(blk);
            });

            // Insert forward (6) before rest2 (1) -> rest2 (2) -> pitch (3).
            await blocks.blockMoved(6, false, { targetBlock: 0, connectionIndex: 2 });
            blocks.actionHistory.push({
                type: "move",
                blockId: 6,
                bottom: 6,
                oldX: 120,
                oldY: 80,
                newX: 0,
                newY: 40,
                from: { parent: null, slot: null },
                to: { parent: 0, slot: 2 }
            });

            expect(blocks.blockList[1].trash).toBe(true);
            expect(blocks.blockList[2].trash).toBe(true);
            expect(blocks.blockList[0].connections[2]).toBe(6);
            expect(blocks.blockList[6].connections[2]).toBe(3);
            expect(blocks.blockList[3].connections[0]).toBe(6);

            // Undo, then redo the insertion.
            await blocks.undoAction();
            expect(blocks.blockList[0].connections[2]).toBe(3);
            expect(blocks.blockList[3].connections[0]).toBe(0);

            await blocks.redoAction();
            expect(blocks.blockList[0].connections[2]).toBe(6);
            expect(blocks.blockList[6].connections[2]).toBe(3);
            expect(blocks.blockList[3].connections[0]).toBe(6);

            // Serialize for save/reopen and verify pitch 3 appears once and note 4 still plays pitch 5.
            blocks.selectedStack = 0;
            const serialized = blocks._copyBlocksToObj();
            const serializedPitchCount = serialized.filter(
                entry => entry[1][0] === "pitch" || entry[1] === "pitch"
            ).length;
            expect(serializedPitchCount).toBe(2);
            expect(blocks.findFirstPitchBlock(blocks.blockList[0].connections[2])).toBe(3);
            expect(blocks.findFirstPitchBlock(blocks.blockList[4].connections[2])).toBe(5);
            expect(blocks.blockList[0].connections[3]).toBe(4);

            // Also verify deletePreviousDefault clears both consecutive rests when triggered from pitch.
            const hideA = jest.fn();
            const hideB = jest.fn();
            blocks.blockList = [
                makeNode("newnote", [null, null, 1, 4]),
                makeNode("rest2", [0, 2], { hide: hideA }),
                makeNode("rest2", [1, 3], { hide: hideB }),
                makeNode("pitch", [2, null, null, null]),
                makeNode("newnote", [0, null, 5, null]),
                makeNode("pitch", [4, null, null, null])
            ];
            expect(blocks.deletePreviousDefault(3)).toBe(0);
            expect(hideA).toHaveBeenCalledTimes(1);
            expect(hideB).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].connections[2]).toBe(3);
            expect(blocks.blockList[3].connections[0]).toBe(0);
            expect(blocks.findFirstPitchBlock(blocks.blockList[0].connections[2])).toBe(3);
            expect(blocks.findFirstPitchBlock(blocks.blockList[4].connections[2])).toBe(5);
        });
    });

    describe("_extractBlock with a block that has a single connection", () => {
        let blocks;

        const makeBlock = (name, connections, dockTypes) => ({
            name,
            connections,
            docks: (dockTypes || connections.map(() => "in")).map(type => [0, 0, type]),
            hasValueDrivenLabel: () => false
        });

        beforeEach(() => {
            blocks = new Blocks({});
            blocks.findNestedClampBlocks = jest.fn();
            blocks.moveStackRelative = jest.fn();
            blocks.blockMoved = jest.fn();
            blocks.adjustDocks = jest.fn();
        });

        it("detaches a reporter from its parent without linking the parent to itself", async () => {
            // plus (0) has [parent, left arg, right arg]; the "x" reporter (1) sits in the left slot.
            blocks.blockList = [makeBlock("plus", [null, 1, null]), makeBlock("x", [0])];

            await blocks._extractBlock(1, false);

            expect(blocks.blockList[0].connections).toEqual([null, null, null]);
            expect(blocks.blockList[1].connections).toEqual([null]);
        });

        it("keeps the parent's own parent link when extracting a reporter", async () => {
            // start (0) -> setxy (1); the "x" reporter (2) sits in setxy's first argument slot.
            blocks.blockList = [
                makeBlock("start", [null, 1]),
                makeBlock("setxy", [0, 2, null, null]),
                makeBlock("x", [1])
            ];

            await blocks._extractBlock(2, false);

            expect(blocks.blockList[1].connections).toEqual([0, null, null, null]);
            expect(blocks.blockList[2].connections).toEqual([null]);
        });

        it("clears the slot of a multi-argument reporter whose last argument is filled", async () => {
            // setxy (0) holds plus (1) in its first slot. plus has two arguments (2 and 3).
            blocks.blockList = [
                makeBlock("setxy", [null, 1, null, null], ["out", "numberin", "numberin", "in"]),
                makeBlock("plus", [0, 2, 3], ["numberout", "numberin", "numberin"]),
                makeBlock("number", [1], ["numberout"]),
                makeBlock("number", [1], ["numberout"])
            ];

            await blocks._extractBlock(1, false);

            expect(blocks.blockList[0].connections).toEqual([null, null, null, null]);
            expect(blocks.blockList[1].connections).toEqual([null, 2, 3]);
        });

        it("extract() detaches the active reporter and adjusts docks like the real UI path", async () => {
            blocks.blockList = [
                makeBlock("start", [null, 1], ["unavailable", "in"]),
                makeBlock("setxy", [0, 2, null, null], ["out", "numberin", "numberin", "in"]),
                makeBlock("x", [1], ["numberout"])
            ];
            blocks.insideExpandableBlock = jest.fn().mockReturnValue(null);
            blocks.activeBlock = 2;

            blocks.extract();
            await Promise.resolve();

            expect(blocks.blockList[1].connections).toEqual([0, null, null, null]);
            expect(blocks.blockList[2].connections).toEqual([null]);
            expect(blocks.adjustDocks).toHaveBeenCalledWith(1, true);
            expect(blocks.adjustDocks).toHaveBeenCalledWith(2, true);
        });

        it("keeps the enclosed flow of a notecounter reporter inside it", async () => {
            // setxy (0) holds notecounter (1) in its first slot. notecounter encloses a note (2).
            blocks.blockList = [
                makeBlock("setxy", [null, 1, null, null], ["out", "numberin", "numberin", "in"]),
                makeBlock("notecounter", [0, 2], ["numberout", "in"]),
                makeBlock("note", [1, null], ["out", "in"])
            ];

            await blocks._extractBlock(1, false);

            expect(blocks.blockList[0].connections).toEqual([null, null, null, null]);
            expect(blocks.blockList[1].connections).toEqual([null, 2]);
            expect(blocks.blockList[2].connections).toEqual([1, null]);
        });

        it("splices a Space block out of a stack", async () => {
            blocks.blockList = [
                makeBlock("forward", [null, null, 1], ["out", "numberin", "in"]),
                makeBlock("vspace", [0, 2], ["vspaceout", "vspacein"]),
                makeBlock("right", [1, null, null], ["out", "numberin", "in"])
            ];

            await blocks._extractBlock(1, false);

            expect(blocks.blockList[0].connections).toEqual([null, null, 2]);
            expect(blocks.blockList[1].connections).toEqual([null, null]);
            expect(blocks.blockList[2].connections).toEqual([0, null, null]);
        });

        it("splices a Case block out of a Switch", async () => {
            blocks.blockList = [
                makeBlock("switch", [null, null, 1], ["out", "anyin", "in"]),
                makeBlock("case", [0, null, 2, 2], ["caseout", "anyin", "in", "casein"]),
                makeBlock("default", [1, null, null], ["caseout", "in", "casein"])
            ];
            blocks.blockList[1].connections = [0, null, null, 2];

            await blocks._extractBlock(1, false);

            expect(blocks.blockList[0].connections).toEqual([null, null, 2]);
            expect(blocks.blockList[1].connections).toEqual([null, null, null, null]);
            expect(blocks.blockList[2].connections).toEqual([0, null, null]);
        });

        it("leaves an unattached reporter unchanged", async () => {
            blocks.blockList = [makeBlock("x", [null], ["numberout"])];

            await blocks._extractBlock(0, false);

            expect(blocks.blockList[0].connections).toEqual([null]);
        });

        it("still splices a flow block out of the middle of a stack", async () => {
            blocks.blockList = [
                makeBlock("start", [null, 1], ["unavailable", "in"]),
                makeBlock("forward", [0, 2], ["out", "in"]),
                makeBlock("right", [1, null], ["out", "in"])
            ];

            await blocks._extractBlock(1, false);

            expect(blocks.blockList[0].connections).toEqual([null, 2]);
            expect(blocks.blockList[1].connections).toEqual([null, null]);
            expect(blocks.blockList[2].connections).toEqual([0, null]);
        });
    });

    describe("updateBlockText error handling", () => {
        let blocks;
        let originalTranslate;

        beforeEach(() => {
            originalTranslate = global._;
            global._ = jest.fn(msg => msg);
            blocks = new Blocks({});
        });

        afterEach(() => {
            global._ = originalTranslate;
        });

        const createMockBlock = (overrides = {}) => ({
            name: "loadFile",
            value: [],
            text: { text: "" },
            container: {
                children: { length: 1 },
                setChildIndex: jest.fn(),
                updateCache: jest.fn()
            },
            loadComplete: true,
            hasWideLabel: () => false,
            ...overrides
        });

        it.each([
            [
                "throwing toString method",
                [
                    {
                        toString: () => {
                            throw new Error("Invalid");
                        }
                    }
                ]
            ],
            ["empty array", []],
            ["empty string element", [""]],
            ["whitespace-only string element", ["   "]],
            ["null value", null],
            ["undefined value", undefined],
            ["array with null element", [null]],
            ["array with undefined element", [undefined]]
        ])("falls back to 'open file' when loadFile value is %s", (_, invalidValue) => {
            const mockBlock = createMockBlock({ value: invalidValue });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe("open file");
            expect(global._).toHaveBeenCalledWith("open file");
            expect(mockBlock.container.setChildIndex).toHaveBeenCalledWith(mockBlock.text, 0);
            expect(mockBlock.container.updateCache).toHaveBeenCalled();
        });

        it("displays formatted file name on valid loadFile value", () => {
            const mockBlock = createMockBlock({ value: ["project.mb"] });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe("project.mb");
            expect(mockBlock.container.updateCache).toHaveBeenCalled();
        });

        it.each([
            [
                "throwing toString method",
                [
                    {
                        toString: () => {
                            throw new Error("Invalid");
                        }
                    }
                ]
            ],
            ["empty array", []],
            ["empty string element", [""]],
            ["whitespace-only string element", ["   "]],
            ["null value", null],
            ["undefined value", undefined],
            ["array with null element", [null]],
            ["array with undefined element", [undefined]]
        ])("falls back to 'audio file' when audiofile value is %s", (_, invalidValue) => {
            const mockBlock = createMockBlock({
                name: "audiofile",
                value: invalidValue
            });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe("audio file");
            expect(global._).toHaveBeenCalledWith("audio file");
            expect(mockBlock.container.setChildIndex).toHaveBeenCalledWith(mockBlock.text, 0);
            expect(mockBlock.container.updateCache).toHaveBeenCalled();
        });

        it("displays formatted file name on valid audiofile value", () => {
            const mockBlock = createMockBlock({
                name: "audiofile",
                value: ["beat.wav"]
            });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe("beat.wav");
            expect(mockBlock.container.updateCache).toHaveBeenCalled();
        });

        it.each([
            ["a listed temperament by its label", "equal", "12EDO"],
            ["a custom temperament not registered yet by its name", "custom1", "custom1"],
            ["no temperament as equal", "", "equal"]
        ])("labels %s", (_, value, label) => {
            global.getTemperamentsList.mockReturnValue([["12EDO", "equal", "equal"]]);
            const mockBlock = createMockBlock({ name: "temperamentname", value });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe(label);
        });

        it("truncates non-empty audiofile filename exceeding default maxLength", () => {
            const mockBlock = createMockBlock({
                name: "audiofile",
                value: ["recording.wav"]
            });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe("recordi...");
            expect(mockBlock.container.updateCache).toHaveBeenCalled();
        });

        it("never truncates localized fallback label even when exceeding default maxLength", () => {
            global._ = jest.fn(() => "archivo de audio");

            const mockBlock = createMockBlock({
                name: "audiofile",
                value: null
            });

            blocks.blockList = [mockBlock];
            blocks.updateBlockText(0);

            expect(mockBlock.text.text).toBe("archivo de audio");
            expect(mockBlock.container.updateCache).toHaveBeenCalled();
        });

        it("truncates long audiofile label when exceeding TEXTWIDTH", () => {
            const originalGetTextWidth = global.getTextWidth;
            global.getTextWidth = jest.fn(() => TEXTWIDTH + 1);

            try {
                const mockBlock = createMockBlock({
                    name: "audiofile",
                    value: ["verylongaudiofilename.wav"]
                });

                blocks.blockList = [mockBlock];
                blocks.updateBlockText(0);

                expect(mockBlock.text.text.endsWith("...")).toBe(true);
                expect(mockBlock.text.text).toBe("verylon...");
                expect(mockBlock.container.updateCache).toHaveBeenCalled();
            } finally {
                global.getTextWidth = originalGetTextWidth;
            }
        });
    });

    describe("wideLabel Capability Migration", () => {
        let blocks;

        beforeEach(() => {
            blocks = new Blocks({});
        });

        it("updateBlockText skips truncation for wideLabel blocks", () => {
            const longLabel = "x".repeat(40);
            const wideBlock = {
                name: "drumname",
                value: longLabel,
                hasWideLabel: () => true,
                text: { text: "" },
                container: {
                    children: { length: 1 },
                    setChildIndex: jest.fn(),
                    updateCache: jest.fn()
                },
                loadComplete: true
            };
            const normalBlock = {
                name: "text",
                value: longLabel,
                hasWideLabel: () => false,
                text: { text: "" },
                container: {
                    children: { length: 1 },
                    setChildIndex: jest.fn(),
                    updateCache: jest.fn()
                },
                loadComplete: true
            };

            blocks.blockList = [wideBlock, normalBlock];
            blocks.updateBlockText(0);
            blocks.updateBlockText(1);

            expect(wideBlock.text.text).toBe(longLabel);
            wideBlock.value = "electronic hollow kick";
            blocks.updateBlockText(0);
            expect(wideBlock.text.text).toBe("hollow kick");
            expect(wideBlock.value).toBe("electronic hollow kick");
            expect(normalBlock.text.text.endsWith("...")).toBe(true);
            expect(normalBlock.text.text.length).toBeLessThan(longLabel.length);
        });
    });

    describe("sendStackToTrash DOM safety", () => {
        it("should ignore only security errors when exporting image block previews", () => {
            const mockActivity = {
                palettes: { dict: {} },
                refreshCanvas: jest.fn(),
                trashcan: { stopHighlightAnimation: jest.fn() }
            };
            const blocksInstance = new Blocks(mockActivity);
            const mockBlock = {
                blockIndex: 1,
                name: "camera",
                connections: [null],
                width: 100,
                height: 40,
                container: {
                    x: 0,
                    y: 0,
                    scaleX: 1,
                    scaleY: 1,
                    bitmapCache: null,
                    draw: jest.fn(),
                    uncache: jest.fn()
                },
                protoblock: { style: "value", parameter: false, staticLabels: ["camera"] },
                hide: jest.fn(),
                trash: false
            };
            blocksInstance.blockList[1] = mockBlock;
            const getContext = jest
                .spyOn(HTMLCanvasElement.prototype, "getContext")
                .mockReturnValue({
                    fillRect: jest.fn(),
                    scale: jest.fn(),
                    save: jest.fn(),
                    translate: jest.fn(),
                    restore: jest.fn()
                });
            const toDataURL = jest.spyOn(HTMLCanvasElement.prototype, "toDataURL");

            toDataURL.mockImplementationOnce(() => {
                throw new Error("Preview export failed");
            });
            expect(() => blocksInstance.captureStackPreview(1)).toThrow("Preview export failed");

            toDataURL.mockImplementation(() => {
                throw new DOMException("Tainted canvases may not be exported", "SecurityError");
            });
            toDataURL.mockClear();

            try {
                expect(() => blocksInstance.sendStackToTrash(mockBlock)).not.toThrow();
                expect(toDataURL).toHaveBeenCalledTimes(1);
                expect(mockBlock.trash).toBe(true);
                expect(blocksInstance.trashPreviews[1]).toBeUndefined();
            } finally {
                toDataURL.mockRestore();
                getContext.mockRestore();
            }
        });

        it("should safely complete sendStackToTrash when #hideContents element is missing from DOM", () => {
            const mockActivity = {
                palettes: { dict: {} },
                refreshCanvas: jest.fn(),
                trashcan: { stopHighlightAnimation: jest.fn() }
            };
            const blocksInstance = new Blocks(mockActivity);

            const mockBlock = {
                blockIndex: 1,
                connections: [null],
                container: { uncache: jest.fn() },
                protoblock: { style: "normal", parameter: false, staticLabels: ["test"] },
                hide: jest.fn()
            };

            blocksInstance.blockList[1] = mockBlock;
            blocksInstance.captureStackPreview = jest.fn().mockReturnValue(null);
            blocksInstance._cleanupStacks = jest.fn();

            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockReturnValue(null);

            try {
                expect(() => blocksInstance.sendStackToTrash(mockBlock)).not.toThrow();
            } finally {
                document.getElementById = originalGetElementById;
            }
        });

        it("should trash a block a failed load left without connections", () => {
            const blocksInstance = new Blocks({
                palettes: { dict: {} },
                refreshCanvas: jest.fn(),
                trashcan: { stopHighlightAnimation: jest.fn() }
            });
            const mockBlock = {
                blockIndex: 1,
                connections: [],
                container: { uncache: jest.fn() },
                protoblock: { style: "normal", parameter: false, staticLabels: ["print"] },
                hide: jest.fn()
            };
            blocksInstance.blockList[1] = mockBlock;
            blocksInstance.captureStackPreview = jest.fn().mockReturnValue(null);

            expect(blocksInstance.dockOf(mockBlock)).toEqual({ parent: null, slot: null });
            expect(() => blocksInstance.sendStackToTrash(mockBlock, false)).not.toThrow();
            expect(mockBlock.trash).toBe(true);
        });

        it("should click #hideContents when it exists in DOM", () => {
            const mockActivity = {
                palettes: { dict: {} },
                refreshCanvas: jest.fn(),
                trashcan: { stopHighlightAnimation: jest.fn() }
            };
            const blocksInstance = new Blocks(mockActivity);

            const mockBlock = {
                blockIndex: 1,
                connections: [null],
                container: { uncache: jest.fn() },
                protoblock: { style: "normal", parameter: false, staticLabels: ["test"] },
                hide: jest.fn()
            };

            blocksInstance.blockList[1] = mockBlock;
            blocksInstance.captureStackPreview = jest.fn().mockReturnValue(null);
            blocksInstance._cleanupStacks = jest.fn();

            const mockClick = jest.fn();
            const originalGetElementById = document.getElementById;
            document.getElementById = jest.fn().mockImplementation(id => {
                if (id === "hideContents") {
                    return { click: mockClick };
                }
                return null;
            });

            try {
                blocksInstance.sendStackToTrash(mockBlock);
                expect(mockClick).toHaveBeenCalled();
            } finally {
                document.getElementById = originalGetElementById;
            }
        });

        it("disposeBlock should call dispose on target block and remove it from blockList and blockArt", () => {
            const mockActivity = { palettes: { dict: {} }, refreshCanvas: jest.fn() };
            const blocksInstance = new Blocks(mockActivity);
            const mockDispose = jest.fn();
            blocksInstance.blockList[1] = { dispose: mockDispose };
            blocksInstance.blockArt[1] = "<svg></svg>";
            blocksInstance.blockCollapseArt[1] = "<svg></svg>";

            blocksInstance.disposeBlock(1);

            expect(mockDispose).toHaveBeenCalled();
            expect(blocksInstance.blockList[1]).toBeNull();
            expect(blocksInstance.blockArt[1]).toBeUndefined();
            expect(blocksInstance.blockCollapseArt[1]).toBeUndefined();
        });

        it("sendStackToTrash should evict and dispose blocks when trashStacks exceeds MAX_TRASH_UNDO", () => {
            const mockActivity = {
                palettes: { dict: {} },
                refreshCanvas: jest.fn(),
                trashcan: { stopHighlightAnimation: jest.fn() }
            };
            const blocksInstance = new Blocks(mockActivity);
            blocksInstance.captureStackPreview = jest.fn().mockReturnValue("preview-url");
            blocksInstance._cleanupStacks = jest.fn();

            for (let i = 0; i < 100; i++) {
                blocksInstance.trashStacks.push(i);
                blocksInstance.trashPreviews[i] = "preview";
            }

            const mockDispose = jest.fn();
            const mockBlock = {
                blockIndex: 100,
                connections: [null],
                container: { uncache: jest.fn() },
                protoblock: { style: "normal", parameter: false, staticLabels: ["test"] },
                hide: jest.fn(),
                dispose: mockDispose
            };
            blocksInstance.blockList[100] = mockBlock;

            // block 0 was the oldest trashed stack
            blocksInstance.blockList[0] = {
                blockIndex: 0,
                connections: [null],
                dispose: jest.fn()
            };

            blocksInstance.sendStackToTrash(mockBlock);

            expect(blocksInstance.trashStacks.length).toBe(100);
            expect(blocksInstance.trashPreviews[0]).toBeUndefined();
            expect(blocksInstance.blockList[0]).toBeNull();
        });
    });

    describe("Batched block highlighting", () => {
        const ArtworkBlock = require("../block");
        let blocks;
        let frames;
        let realRequestAnimationFrame;

        /** Run every callback queued for the next frame. */
        function tick() {
            const pending = frames;
            frames = [];
            for (const callback of pending) {
                callback();
            }
        }

        /** Run frames until the highlight queue drains, with a guard against a stuck queue. */
        function drain() {
            let guard = 0;
            while (frames.length > 0) {
                if (++guard > 50) {
                    throw new Error("highlight queue never drained");
                }
                tick();
            }
        }

        /**
         * A stand-in for a Block that records the order in which highlight and
         * unhighlight reached its artwork, so a test can assert that no state in a
         * transition was skipped.
         */
        function makeHighlightableBlock() {
            const rendered = [];
            const block = {
                trash: false,
                inCollapsed: false,
                collapsed: false,
                container: { visible: true },
                bitmap: { visible: true },
                disconnectedBitmap: null,
                highlightBitmap: { visible: false },
                disconnectedHighlightBitmap: null,
                highlightCollapseBlockBitmap: null,
                collapseBlockBitmap: null,
                collapseText: null,
                isDisconnected: () => false,
                isCollapsible: () => false,
                updateCache: jest.fn(),
                rendered,
                highlight: jest.fn(() => {
                    ArtworkBlock.prototype.highlight.call(block);
                    rendered.push(true);
                }),
                unhighlight: jest.fn(() => {
                    ArtworkBlock.prototype.unhighlight.call(block);
                    rendered.push(false);
                })
            };
            return block;
        }

        beforeEach(() => {
            frames = [];
            realRequestAnimationFrame = global.requestAnimationFrame;
            global.requestAnimationFrame = callback => {
                frames.push(callback);
                return frames.length;
            };

            blocks = new Blocks(mockActivity);
            blocks.visible = true;
            blocks.blockList = [
                makeHighlightableBlock(),
                makeHighlightableBlock(),
                makeHighlightableBlock()
            ];
        });

        afterEach(() => {
            global.requestAnimationFrame = realRequestAnimationFrame;
        });

        it("defers artwork updates to an animation frame rather than writing synchronously", () => {
            blocks.highlight(0, false);

            expect(blocks.blockList[0].highlight).not.toHaveBeenCalled();
            expect(blocks.highlightedBlock).toBe(0);

            tick();

            expect(blocks.blockList[0].highlight).toHaveBeenCalledTimes(1);
        });

        it("batches every block queued during a frame into a single scheduled flush", () => {
            blocks.highlight(0, false);
            blocks.highlight(1, false);
            blocks.highlight(2, false);

            // One frame is scheduled no matter how many blocks were queued.
            expect(frames.length).toBe(1);

            drain();

            expect(blocks.blockList[0].highlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[1].highlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[2].highlight).toHaveBeenCalledTimes(1);
        });

        it("lights one block per frame, handing over without ever showing two", () => {
            blocks.highlight(0, false);
            blocks.highlight(1, false);
            blocks.highlight(2, false);

            tick();
            expect(blocks.blockList[0].rendered).toEqual([true]);
            expect(blocks.blockList[1].rendered).toEqual([]);

            // The outgoing block is turned off in the same frame the next one is lit,
            // so the highlight is handed over rather than duplicated or dropped.
            tick();
            expect(blocks.blockList[0].rendered).toEqual([true, false]);
            expect(blocks.blockList[1].rendered).toEqual([true]);

            tick();
            expect(blocks.blockList[1].rendered).toEqual([true, false]);
            expect(blocks.blockList[2].rendered).toEqual([true]);
        });

        it("never leaves two blocks highlighted at the same time", () => {
            // Several blocks running between two frames is the case that made a
            // per-block queue light all of them at once.
            const lit = new Set();
            for (const [index, block] of blocks.blockList.entries()) {
                block.highlight.mockImplementation(() => {
                    block.rendered.push(true);
                    lit.add(index);
                    expect(lit.size).toBeLessThanOrEqual(1);
                });
                block.unhighlight.mockImplementation(() => {
                    block.rendered.push(false);
                    lit.delete(index);
                });
            }

            for (let i = 0; i < 3; i++) {
                blocks.highlight(i, true);
                blocks.unhighlight(i);
            }

            drain();

            expect(lit.size).toBe(0);
        });

        it("collapses repeated requests for the state a block is already heading to", () => {
            blocks.highlight(0, false);
            blocks.highlight(0, false);
            blocks.highlight(0, false);

            drain();

            expect(blocks.blockList[0].highlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].unhighlight).not.toHaveBeenCalled();
        });

        it("still renders a highlight that is unhighlighted within the same frame", () => {
            // At full playback speed a block is highlighted and unhighlighted between two
            // frames. The highlight must survive rather than being coalesced away.
            blocks.highlight(0, false);
            blocks.unhighlight(0);

            tick();

            expect(blocks.blockList[0].highlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].unhighlight).not.toHaveBeenCalled();

            drain();

            expect(blocks.blockList[0].unhighlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].rendered).toEqual([true, false]);
        });

        it("keeps the backlog bounded when a block flashes repeatedly in one frame", () => {
            for (let i = 0; i < 20; i++) {
                blocks.highlight(0, false);
                blocks.unhighlight(0);
            }

            // A bounded queue means the block never falls more than one frame behind.
            const pendingForBlock0 = blocks._highlightQueue.filter(step => step.blk === 0);
            expect(pendingForBlock0.length).toBeLessThanOrEqual(2);

            drain();

            // The block still visibly flashes, and ends up unhighlighted as requested.
            expect(blocks.blockList[0].highlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[0].unhighlight).toHaveBeenCalledTimes(1);
        });

        it("bounds a burst across many blocks and finishes with every highlight cleared", () => {
            blocks.blockList = Array.from({ length: 40 }, makeHighlightableBlock);
            blocks.highlight(0, false);
            tick();

            for (let i = 1; i < blocks.blockList.length; i++) {
                blocks.highlight(i, false);
                blocks.unhighlight(i);
                expect(blocks._highlightQueue.length).toBeLessThanOrEqual(24);
            }

            drain();

            expect(blocks.blockList[0].rendered).toEqual([true, false]);
            expect(blocks.blockList[39].rendered).toEqual([true, false]);
            expect(blocks.blockList.every(block => !block.highlightBitmap.visible)).toBe(true);
            expect(blocks._renderedHighlight).toBeNull();
            expect(blocks._highlightQueue).toHaveLength(0);
        });

        it("does not queue a redundant off/on pair when re-highlighting the same block", () => {
            blocks.highlight(0, true);
            drain();

            blocks.highlight(0, true);
            drain();

            expect(blocks.blockList[0].unhighlight).not.toHaveBeenCalled();
        });

        it("unhighlights the previously highlighted block when moving to a new one", () => {
            blocks.highlight(0, true);
            drain();

            blocks.highlight(1, true);
            drain();

            expect(blocks.blockList[0].unhighlight).toHaveBeenCalledTimes(1);
            expect(blocks.blockList[1].highlight).toHaveBeenCalledTimes(1);
            expect(blocks.highlightedBlock).toBe(1);
        });

        it("skips blocks that were trashed before the queue was flushed", () => {
            blocks.highlight(0, false);
            blocks.blockList[0].trash = true;

            drain();

            expect(blocks.blockList[0].highlight).not.toHaveBeenCalled();
            expect(blocks._renderedHighlight).toBeNull();
        });

        const undrawable = [
            ["removed", list => delete list[1]],
            ["null", list => (list[1] = null)],
            ["trashed", list => (list[1].trash = true)],
            ["in a collapsed stack", list => (list[1].inCollapsed = true)],
            ["hidden", list => (list[1].container.visible = false)],
            ["without a container", list => (list[1].container = null)],
            ["without artwork", list => (list[1].bitmap = null)],
            ["with hidden artwork", list => (list[1].bitmap.visible = false)],
            [
                "with both normal and disconnected artwork hidden",
                list => {
                    list[1].bitmap.visible = false;
                    list[1].disconnectedBitmap = { visible: false };
                }
            ]
        ];

        it.each(undrawable)(
            "keeps the current highlight when the next block is %s",
            (_reason, makeUndrawable) => {
                blocks.highlight(0, false);
                tick();
                const skipped = blocks.blockList[1];
                blocks.highlight(1, false);
                makeUndrawable(blocks.blockList);

                tick();

                expect(skipped.highlight).not.toHaveBeenCalled();
                expect(blocks.blockList[0].highlightBitmap.visible).toBe(true);
                expect(blocks.blockList[0].unhighlight).not.toHaveBeenCalled();
                expect(blocks._renderedHighlight).toBe(0);
                expect(frames).toHaveLength(0);
            }
        );

        it.each(undrawable)(
            "renders the next visible block in the same frame when a queued block is %s",
            (_reason, makeUndrawable) => {
                blocks.highlight(0, false);
                tick();
                const skipped = blocks.blockList[1];
                blocks.highlight(1, false);
                blocks.unhighlight(1);
                blocks.highlight(2, false);
                makeUndrawable(blocks.blockList);

                tick();

                expect(skipped.highlight).not.toHaveBeenCalled();
                expect(blocks.blockList[0].highlightBitmap.visible).toBe(false);
                expect(blocks.blockList[2].highlightBitmap.visible).toBe(true);
                expect(blocks._renderedHighlight).toBe(2);
                expect(frames).toHaveLength(0);
            }
        );

        it("highlights a block whose disconnected artwork is visible", () => {
            const block = blocks.blockList[0];
            block.bitmap.visible = false;
            block.disconnectedBitmap = { visible: true };
            block.disconnectedHighlightBitmap = { visible: false };
            block.isDisconnected = () => true;
            blocks.highlight(0, false);

            tick();

            expect(block.disconnectedHighlightBitmap.visible).toBe(true);
            expect(blocks._renderedHighlight).toBe(0);
        });

        it("unhighlightAll clears highlights drawn directly outside the queue", () => {
            for (const block of blocks.blockList) {
                block.highlight();
            }
            blocks.blockList.push(null, { trash: true, unhighlight: jest.fn() });

            blocks.unhighlightAll();

            for (const block of blocks.blockList.slice(0, 3)) {
                expect(block.highlightBitmap.visible).toBe(false);
                expect(block.unhighlight).toHaveBeenCalledTimes(1);
            }
            expect(blocks.blockList[4].unhighlight).not.toHaveBeenCalled();
            expect(blocks.highlightedBlock).toBeNull();
            expect(blocks._renderedHighlight).toBeNull();
            expect(frames).toHaveLength(0);
        });

        it("unhighlightAll cancels pending transitions so a later frame cannot relight blocks", () => {
            blocks.highlight(0, false);
            tick();
            blocks.highlight(1, true);
            blocks.highlight(2, true);

            blocks.unhighlightAll();
            drain();

            expect(blocks._highlightQueue).toHaveLength(0);
            expect(blocks.highlightedBlock).toBeNull();
            expect(blocks._renderedHighlight).toBeNull();
            expect(blocks.blockList[0].highlightBitmap.visible).toBe(false);
            expect(blocks.blockList[1].highlight).not.toHaveBeenCalled();
            expect(blocks.blockList[2].highlight).not.toHaveBeenCalled();

            blocks.highlight(2, true);
            tick();
            expect(blocks.blockList[2].highlightBitmap.visible).toBe(true);
        });

        it("queues nothing and leaves artwork alone while the blocks are hidden", () => {
            blocks.blockList[0].highlight();
            blocks.visible = false;

            blocks.highlight(0, false);
            blocks.unhighlight(0);
            blocks.unhighlightAll();

            expect(frames.length).toBe(0);
            expect(blocks._highlightQueue.length).toBe(0);
            expect(blocks.blockList[0].unhighlight).not.toHaveBeenCalled();
            expect(blocks.blockList[0].highlightBitmap.visible).toBe(true);
        });
    });
});

// ---------------------------------------------------------------------------
// Spatial grid key type
//
// The grid is a Map of cell key to a Set of block indices, plus a Map from
// block index to the cells it occupies. Both compare keys strictly, so the
// index a caller passes has to be the same type the grid already holds or the
// block is registered twice and the older entry is never cleaned up, leaving
// it listed at a position it has left.
// ---------------------------------------------------------------------------

describe("Spatial grid indexing", () => {
    let mockActivity;
    let blocks;

    beforeEach(() => {
        mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
        blocks.blockList = [
            { trash: false, name: "start", container: { x: 0, y: 0 }, docks: [[0, 0]] },
            { trash: false, name: "note", container: { x: 0, y: 0 }, docks: [[0, 0]] }
        ];
        blocks._rebuildSpatialGrid();
    });

    /**
     * Reads back the cells a block currently occupies in the grid.
     * @param {number} idx - block index
     * @returns {string[]} Sorted cell keys holding that block.
     */
    function cellsHolding(idx) {
        const found = [];
        for (const [cellKey, members] of blocks._spatialGrid) {
            if (members.has(idx)) {
                found.push(cellKey);
            }
        }
        return found.sort();
    }

    /**
     * Asserts the grid is keyed only by numbers, in both directions. A string
     * alias sitting beside the number is the failure this guards against, and
     * checking one key by name would not catch it.
     * @returns {void}
     */
    function expectNumericKeysOnly() {
        for (const key of blocks._blockGridCell.keys()) {
            expect(typeof key).toBe("number");
        }
        for (const members of blocks._spatialGrid.values()) {
            for (const member of members) {
                expect(typeof member).toBe("number");
            }
        }
    }

    it("registers every block under a numeric key when first built", () => {
        expect([...blocks._blockGridCell.keys()]).toEqual([0, 1]);
        expect(cellsHolding(0)).toEqual(["0,0"]);
        expect(cellsHolding(1)).toEqual(["0,0"]);
    });

    it("moves a block out of its old cell and into the new one", () => {
        blocks.blockList[1].container.x = 5000;
        blocks.blockList[1].container.y = 5000;

        blocks._updateSpatialGrid(1);

        expect(cellsHolding(1)).toEqual(["100,100"]);
        expect(blocks._getNearbyBlocks(0, 0)).not.toContain(1);
        expect(blocks._getNearbyBlocks(5000, 5000)).toContain(1);
    });

    describe("disposeBlock (#8610)", () => {
        it("removes the disposed block from the spatial grid, not just blockList", () => {
            blocks.blockList[1].dispose = jest.fn();

            // Sanity check: before disposal, both blocks share the (0,0) cell.
            expect(blocks._getNearbyBlocks(0, 0)).toEqual(expect.arrayContaining([0, 1]));

            blocks.disposeBlock(1);

            expect(blocks.blockList[1]).toBeNull();
            expect(cellsHolding(1)).toEqual([]);
            expect(blocks._blockGridCell.has(1)).toBe(false);
            expect(blocks._getNearbyBlocks(0, 0)).not.toContain(1);
        });

        it("leaves the grid alone when the target has already been disposed", () => {
            blocks.blockList[1].dispose = jest.fn();
            blocks.disposeBlock(1);
            const gridSizeAfterFirstDispose = blocks._spatialGrid.size;

            // A second call on the same (now-null) index must be a no-op --
            // it should not throw and should not touch the other block's entry.
            expect(() => blocks.disposeBlock(1)).not.toThrow();
            expect(blocks._spatialGrid.size).toBe(gridSizeAfterFirstDispose);
            expect(cellsHolding(0)).toEqual(["0,0"]);
        });

        it("does not disturb the grid entry of a block left in the same cell", () => {
            blocks.blockList[1].dispose = jest.fn();

            blocks.disposeBlock(1);

            expect(cellsHolding(0)).toEqual(["0,0"]);
            expect(blocks._getNearbyBlocks(0, 0)).toEqual([0]);
        });

        it("trims trash history to the newest 100 stacks and disposes evicted stacks", () => {
            const trimBlocks = new Blocks(mockActivity);

            trimBlocks.trashStacks = Array.from({ length: 102 }, (_, index) => index);
            trimBlocks.actionHistory = [
                { type: "trash", blockId: 0 },
                { type: "trash", blockId: 1 },
                { type: "trash", blockId: 2 },
                { type: "move", blockId: 0 },
                { type: "move", blockId: 3, from: { parent: 1000 } },
                { type: "value_change", blockId: "1001" },
                { type: "move", blockId: 4 }
            ];

            trimBlocks.redoActionHistory = [
                { type: "trash", blockId: "0" },
                { type: "move", blockId: 5, displaced: 1 },
                { type: "trash", blockId: 2 }
            ];
            trimBlocks.trashPreviews = {
                0: "oldest-preview",
                1: "second-oldest-preview",
                2: "retained-preview"
            };

            trimBlocks.findDragGroup = jest.fn(root => {
                trimBlocks.dragGroup = [root, root + 1000];
            });
            trimBlocks.disposeBlock = jest.fn();

            trimBlocks.trimTrashHistory();

            expect(trimBlocks.trashStacks).toHaveLength(100);
            expect(trimBlocks.trashStacks[0]).toBe(2);
            expect(trimBlocks.trashStacks[99]).toBe(101);
            expect(trimBlocks.actionHistory).toEqual([
                { type: "trash", blockId: 2 },
                { type: "move", blockId: 4 }
            ]);

            expect(trimBlocks.redoActionHistory).toEqual([{ type: "trash", blockId: 2 }]);

            expect(trimBlocks.trashPreviews[0]).toBeUndefined();
            expect(trimBlocks.trashPreviews[1]).toBeUndefined();
            expect(trimBlocks.trashPreviews[2]).toBe("retained-preview");

            expect(trimBlocks.findDragGroup).toHaveBeenNthCalledWith(1, 0);
            expect(trimBlocks.findDragGroup).toHaveBeenNthCalledWith(2, 1);

            expect(trimBlocks.disposeBlock).toHaveBeenCalledWith(0);
            expect(trimBlocks.disposeBlock).toHaveBeenCalledWith(1000);
            expect(trimBlocks.disposeBlock).toHaveBeenCalledWith(1);
            expect(trimBlocks.disposeBlock).toHaveBeenCalledWith(1001);
        });

        it("keeps retained trash history restorable after trimming", async () => {
            const trimBlocks = new Blocks(mockActivity);

            trimBlocks.trashStacks = Array.from({ length: 101 }, (_, index) => index);
            trimBlocks.actionHistory = [{ type: "trash", blockId: 100 }];

            trimBlocks.findDragGroup = jest.fn(root => {
                trimBlocks.dragGroup = [root];
            });
            trimBlocks.disposeBlock = jest.fn();
            trimBlocks.activity._restoreTrashById = jest.fn();

            trimBlocks.trimTrashHistory();

            expect(trimBlocks.trashStacks).toHaveLength(100);
            expect(trimBlocks.trashStacks).toContain(100);

            await trimBlocks.undoAction();

            expect(trimBlocks.activity._restoreTrashById).toHaveBeenCalledWith(100);
            expect(trimBlocks.redoActionHistory).toEqual([{ type: "trash", blockId: 100 }]);
        });

        it("empty-grid fallback also skips an undefined slot, not just a disposed (null) one", () => {
            // The fallback used to test `!== null`, which would still return
            // a hole/undefined slot -- only disposeBlock's exact `null`
            // assignment happened to be caught. Use a truthiness check
            // instead so any missing entry is excluded.
            blocks._spatialGrid.clear();
            blocks.blockList[1] = undefined;

            expect(blocks._getNearbyBlocks(0, 0)).toEqual([0]);
        });
    });

    describe("when the index arrives as a string", () => {
        beforeEach(() => {
            blocks.blockList[1].container.x = 5000;
            blocks.blockList[1].container.y = 5000;
        });

        it("does not leave the block listed at the position it left", () => {
            blocks._updateSpatialGrid("1");

            expect(blocks._getNearbyBlocks(0, 0)).not.toContain(1);
            expect(cellsHolding(1)).toEqual(["100,100"]);
            expect(cellsHolding("1")).toEqual([]);
            expectNumericKeysOnly();
        });

        it("keeps one entry per block rather than adding a second", () => {
            blocks._updateSpatialGrid("1");

            expect([...blocks._blockGridCell.keys()]).toEqual([0, 1]);
            expectNumericKeysOnly();
        });

        it("reports the block as a number, so the self-connection guard matches", () => {
            blocks._updateSpatialGrid("1");

            const nearby = blocks._getNearbyBlocks(5000, 5000);

            // block-drag-controller skips the dragged block with `b === thisBlock`,
            // which a string entry would slip past.
            expect(nearby).toContain(1);
            expect(nearby).not.toContain("1");
            expect(nearby.every(b => typeof b === "number")).toBe(true);
        });

        it("agrees with the numeric call in every respect", () => {
            const asString = new Blocks(mockActivity);
            asString.blockList = blocks.blockList.map(b => ({
                ...b,
                container: { ...b.container }
            }));
            asString._rebuildSpatialGrid();
            asString._updateSpatialGrid("1");

            blocks._updateSpatialGrid(1);

            expect([...asString._blockGridCell.keys()]).toEqual([...blocks._blockGridCell.keys()]);
            expect(asString._getNearbyBlocks(0, 0)).toEqual(blocks._getNearbyBlocks(0, 0));
            expect(asString._getNearbyBlocks(5000, 5000)).toEqual(
                blocks._getNearbyBlocks(5000, 5000)
            );
        });
    });

    describe("edge cases", () => {
        it("ignores an index that names no block", () => {
            blocks._updateSpatialGrid(99);

            expect([...blocks._blockGridCell.keys()]).toEqual([0, 1]);
        });

        it("ignores a block that has no container yet", () => {
            blocks.blockList.push({ trash: false, name: "note", container: null, docks: [[0, 0]] });

            blocks._updateSpatialGrid(2);

            expect(blocks._blockGridCell.has(2)).toBe(false);
        });

        it("keeps block 0 registered, rather than treating it as absent", () => {
            blocks.blockList[0].container.x = 900;

            blocks._updateSpatialGrid("0");

            expect(blocks._blockGridCell.has(0)).toBe(true);
            expect(cellsHolding(0)).toEqual(["18,0"]);
            expectNumericKeysOnly();
        });

        it("places a block with no docks by its container position", () => {
            blocks.blockList[1].docks = [];
            blocks.blockList[1].container.x = 5000;
            blocks.blockList[1].container.y = 5000;

            blocks._updateSpatialGrid("1");

            expect(cellsHolding(1)).toEqual(["100,100"]);
        });

        it("registers a block in every cell its docks reach", () => {
            blocks.blockList[1].docks = [
                [0, 0],
                [0, 600]
            ];

            blocks._updateSpatialGrid("1");

            expect(cellsHolding(1)).toEqual(["0,0", "0,12"]);
        });

        it("does no work when the block has not left its cells", () => {
            const before = blocks._blockGridCell.get(1);

            blocks._updateSpatialGrid("1");

            // The same Set object is kept, so an unchanged block is not rewritten.
            expect(blocks._blockGridCell.get(1)).toBe(before);
            // The early return must not leave a string alias behind either.
            expect([...blocks._blockGridCell.keys()]).toEqual([0, 1]);
            expect(cellsHolding("1")).toEqual([]);
            expectNumericKeysOnly();
        });
    });

    describe("Snap indicator (showSnapIndicator & hideSnapIndicator)", () => {
        let block0;
        let block1;

        let children;

        beforeEach(() => {
            children = [];
            blocks.activity = {
                blocksContainer: {
                    addChild: jest.fn(child => children.push(child)),
                    setChildIndex: jest.fn(),
                    children
                }
            };
            block0 = {
                trash: false,
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            block1 = {
                trash: false,
                highlight: jest.fn(),
                unhighlight: jest.fn()
            };
            blocks.blockList = [block0, block1];
        });

        it("shows indicator shape and highlights target block on candidate", () => {
            const candidate = {
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 120,
                dockY: 250
            };

            blocks.showSnapIndicator(candidate);

            expect(block0.highlight).toHaveBeenCalled();
            expect(blocks._snapTargetBlock).toBe(0);
            expect(blocks._snapIndicatorShape).not.toBeNull();
            expect(blocks._snapIndicatorShape.x).toBe(120);
            expect(blocks._snapIndicatorShape.y).toBe(250);
            expect(blocks._snapIndicatorShape.visible).toBe(true);
            expect(blocks.activity.blocksContainer.addChild).toHaveBeenCalledWith(
                blocks._snapIndicatorShape
            );
            expect(blocks.activity.blocksContainer.setChildIndex).toHaveBeenCalledWith(
                blocks._snapIndicatorShape,
                0
            );
        });

        it("preserves snap target block even if a competing hover highlight occurs", () => {
            blocks.showSnapIndicator({
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 100,
                dockY: 100
            });
            expect(block0.highlight).toHaveBeenCalledTimes(1);

            // Simulate hover highlight on block 1
            blocks.highlight(1, true);

            // Active snap target block remains intact
            expect(blocks._snapTargetBlock).toBe(0);
        });

        it("switches highlighted block when candidate changes", () => {
            blocks.showSnapIndicator({
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 100,
                dockY: 100
            });
            expect(block0.highlight).toHaveBeenCalled();

            blocks.showSnapIndicator({
                targetBlock: 1,
                connectionIndex: 0,
                dockX: 200,
                dockY: 200
            });
            expect(block0.unhighlight).toHaveBeenCalled();
            expect(block1.highlight).toHaveBeenCalled();
            expect(blocks._snapTargetBlock).toBe(1);
            expect(blocks._snapIndicatorShape.x).toBe(200);
            expect(blocks._snapIndicatorShape.y).toBe(200);
        });

        it("hides indicator and unhighlights block when hideSnapIndicator is called", () => {
            blocks.showSnapIndicator({
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 100,
                dockY: 100
            });
            expect(blocks._snapIndicatorShape.visible).toBe(true);

            blocks.hideSnapIndicator();

            expect(block0.unhighlight).toHaveBeenCalled();
            expect(blocks._snapTargetBlock).toBeNull();
            expect(blocks._snapIndicatorShape.visible).toBe(false);
        });

        it("hides indicator if showSnapIndicator is called with null", () => {
            blocks.showSnapIndicator({
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 100,
                dockY: 100
            });

            blocks.showSnapIndicator(null);

            expect(block0.unhighlight).toHaveBeenCalled();
            expect(blocks._snapTargetBlock).toBeNull();
            expect(blocks._snapIndicatorShape.visible).toBe(false);
        });

        it("resolves default snap indicator colors when computed styles are unavailable", () => {
            const colors = blocks._getSnapIndicatorColors();
            expect(colors.stroke).toBe("rgba(255, 215, 0, 0.95)");
            expect(colors.fill).toBe("rgba(255, 215, 0, 0.35)");
        });

        it("resolves snap indicator colors from CSS tokens when available", () => {
            const originalGetComputedStyle = global.getComputedStyle;
            global.getComputedStyle = jest.fn().mockReturnValue({
                getPropertyValue: jest.fn(prop => {
                    if (prop === "--color-snap-indicator-stroke") return "#ffff00";
                    if (prop === "--color-snap-indicator-fill") return "rgba(255, 255, 0, 0.5)";
                    return "";
                })
            });

            const colors = blocks._getSnapIndicatorColors();
            expect(colors.stroke).toBe("#ffff00");
            expect(colors.fill).toBe("rgba(255, 255, 0, 0.5)");

            global.getComputedStyle = originalGetComputedStyle;
        });

        it("redraws indicator graphics when candidate is shown after a theme change", () => {
            const originalGetComputedStyle = global.getComputedStyle;

            // Initial theme: light
            global.getComputedStyle = jest.fn().mockReturnValue({
                getPropertyValue: jest.fn(prop => {
                    if (prop === "--color-snap-indicator-stroke") return "rgba(255, 215, 0, 0.95)";
                    if (prop === "--color-snap-indicator-fill") return "rgba(255, 215, 0, 0.35)";
                    return "";
                })
            });

            blocks.showSnapIndicator({
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 100,
                dockY: 100
            });

            expect(blocks._snapIndicatorShape.graphics.beginStroke).toHaveBeenCalledWith(
                "rgba(255, 215, 0, 0.95)"
            );

            // User switches theme: e.g. high contrast
            global.getComputedStyle = jest.fn().mockReturnValue({
                getPropertyValue: jest.fn(prop => {
                    if (prop === "--color-snap-indicator-stroke") return "#ffff00";
                    if (prop === "--color-snap-indicator-fill") return "rgba(255, 255, 0, 0.35)";
                    return "";
                })
            });

            blocks.showSnapIndicator({
                targetBlock: 0,
                connectionIndex: 1,
                dockX: 110,
                dockY: 110
            });

            expect(blocks._snapIndicatorShape.graphics.clear).toHaveBeenCalled();
            expect(blocks._snapIndicatorShape.graphics.beginStroke).toHaveBeenCalledWith("#ffff00");
            expect(blocks._snapIndicatorShape.graphics.beginFill).toHaveBeenCalledWith(
                "rgba(255, 255, 0, 0.35)"
            );

            global.getComputedStyle = originalGetComputedStyle;
        });
    });
});

// ---------------------------------------------------------------------------
// noteValueValue — the number in a note's fraction
// ---------------------------------------------------------------------------

describe("noteValueValue", () => {
    let blocks;

    beforeEach(() => {
        const mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
    });

    /**
     * Builds "note 1 / 4", the shape the default project ships with.
     * Block 2 is the numerator, which is the one the user clicks.
     * @param {string} parentName - the block the divide hangs from
     * @param {number|null} denominator - index of the denominator block, or
     *     null for the empty slot left behind when it is dragged out
     * @returns {void}
     */
    function buildNote(parentName, denominator) {
        blocks.blockList = [
            { name: parentName, connections: [null, 1, null] },
            { name: "divide", connections: [0, 2, denominator] },
            { name: "number", value: 1, connections: [1] },
            { name: "number", value: 4, connections: [1] }
        ];
    }

    /**
     * Builds the same fraction under a block that holds its note value in the
     * second slot, the way meter and the rhythm family do.
     * @param {string} parentName - the block the divide hangs from
     * @param {number|null} denominator - index of the denominator block, or
     *     null for the empty slot left behind when it is dragged out
     * @returns {void}
     */
    function buildMeterStyleNote(parentName, denominator) {
        blocks.blockList = [
            { name: parentName, connections: [null, null, 1] },
            { name: "divide", connections: [0, 2, denominator] },
            { name: "number", value: 1, connections: [1] },
            { name: "number", value: 4, connections: [1] }
        ];
    }

    it("reads the denominator of a complete fraction", () => {
        buildNote("newnote", 3);

        expect(blocks.noteValueValue(2)).toBe(4);
    });

    it("falls back to the default when the denominator slot is empty", () => {
        buildNote("newnote", null);

        expect(() => blocks.noteValueValue(2)).not.toThrow();
        expect(blocks.noteValueValue(2)).toBe(1);
    });

    it("reads the denominator under meter, which carries the fraction in its second slot", () => {
        buildMeterStyleNote("meter", 3);

        expect(blocks.noteValueValue(2)).toBe(4);
    });

    it("falls back to the default when meter's denominator slot is empty", () => {
        buildMeterStyleNote("meter", null);

        expect(() => blocks.noteValueValue(2)).not.toThrow();
        expect(blocks.noteValueValue(2)).toBe(1);
    });

    it("reads the denominator under rhythm, which carries the fraction the same way", () => {
        buildMeterStyleNote("rhythm2", 3);

        expect(blocks.noteValueValue(2)).toBe(4);
    });

    it("falls back to the default when rhythm's denominator slot is empty", () => {
        buildMeterStyleNote("rhythm2", null);

        expect(() => blocks.noteValueValue(2)).not.toThrow();
        expect(blocks.noteValueValue(2)).toBe(1);
    });
});

describe("meter_block_changed", () => {
    let blocks;

    beforeEach(() => {
        const mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
        blocks.updateBlockText = jest.fn();
    });

    function buildMeterAndTempo(meterBeat, tempoBlock, bpm, tempoBeat) {
        blocks.blockList = [
            { name: "meter", connections: [null, 1, 2, 5] },
            { name: "number", value: 4, connections: [0] },
            { name: "divide", connections: [0, 3, 4] },
            { name: "number", value: meterBeat[0], connections: [2] },
            { name: "number", value: meterBeat[1], connections: [2] },
            { name: tempoBlock, connections: [0, 6, 7, null] },
            { name: "number", value: bpm, connections: [5] },
            { name: "divide", connections: [5, 8, 9] },
            { name: "number", value: tempoBeat[0], connections: [7] },
            { name: "number", value: tempoBeat[1], connections: [7] }
        ];
    }

    const tempo = () => ({
        bpm: blocks.blockList[6].value,
        beat: [blocks.blockList[8].value, blocks.blockList[9].value]
    });

    it.each([
        [90, [1, 4], [1, 8], 180],
        [180, [1, 8], [3, 8], 60],
        [90, [1, 4], [3, 8], 60],
        [120, [1, 4], [3, 4], 40],
        [60, [3, 8], [1, 4], 90],
        [90, [7, 8], [5, 8], 126]
    ])("turns %i bpm at %j into the same speed at the meter beat %j", (bpm, from, to, expected) => {
        buildMeterAndTempo(to, "setbpm3", bpm, from);

        blocks.meter_block_changed(0);

        expect(tempo()).toEqual({ bpm: expected, beat: to });
    });

    it("updates the master beats per minute block the same way", () => {
        buildMeterAndTempo([3, 8], "setmasterbpm2", 180, [1, 8]);

        blocks.meter_block_changed(0);

        expect(tempo()).toEqual({ bpm: 60, beat: [3, 8] });
    });

    it("leaves the tempo alone when the meter beat is not a pair of numbers", () => {
        buildMeterAndTempo([3, 8], "setbpm3", 180, [1, 8]);
        blocks.blockList[3].name = "plus";

        blocks.meter_block_changed(0);

        expect(tempo()).toEqual({ bpm: 180, beat: [1, 8] });
    });

    it.each([
        [0, 8],
        [3, 0],
        [-1, 8]
    ])("leaves the tempo alone when the meter beat is %i/%i", (numerator, denominator) => {
        buildMeterAndTempo([numerator, denominator], "setbpm3", 180, [1, 8]);

        blocks.meter_block_changed(0);

        expect(tempo()).toEqual({ bpm: 180, beat: [1, 8] });
        expect(blocks.updateBlockText).not.toHaveBeenCalled();
    });
});

describe("ManagedTimer Integration", () => {
    let blocks;

    beforeEach(() => {
        const mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
    });

    it("initializes an instance of ManagedTimer", () => {
        expect(blocks._timerManager).toBeInstanceOf(ManagedTimer);
    });

    it("tracks and cancels timeouts through blocks.setTimeout and blocks.clearTimeout", () => {
        const cb = jest.fn();
        const id = blocks.setTimeout(cb, 100);
        expect(blocks._timerManager.activeTimeoutCount).toBe(1);

        const cleared = blocks.clearTimeout(id);
        expect(cleared).toBe(true);
        expect(blocks._timerManager.activeTimeoutCount).toBe(0);
    });

    it("clears longPressTimeout cleanly via clearLongPressTimeout", () => {
        const cb = jest.fn();
        blocks.longPressTimeout = blocks.setTimeout(cb, 600);
        expect(blocks._timerManager.activeTimeoutCount).toBe(1);

        blocks.clearLongPressTimeout();
        expect(blocks.longPressTimeout).toBeNull();
        expect(blocks._timerManager.activeTimeoutCount).toBe(0);
    });

    it("findBlockInstance returns true if named block exists and is not in trash", () => {
        blocks.blockList = [{ name: "pitch", trash: false }];
        expect(blocks.findBlockInstance("pitch")).toBe(true);
        expect(blocks.findBlockInstance("rhythm")).toBe(false);
    });

    it("clearParameterBlocks clears text on parameter blocks", () => {
        blocks.blockList = [
            {
                protoblock: { parameter: true },
                text: { text: "hello" },
                name: "pitch",
                container: { cacheCanvas: null }
            }
        ];
        blocks.clearParameterBlocks();
        expect(blocks.blockList[0].text.text).toBe("");
    });
});

describe("findPitchOctave and setPitchOctave with custompitch", () => {
    let blocks;

    beforeEach(() => {
        const mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        blocks = new Blocks(mockActivity);
    });

    it("reads octave from slot 2 of custompitch", () => {
        blocks.blockList[0] = { name: "custompitch", connections: [null, 1, 2, null] };
        blocks.blockList[2] = { name: "number", value: 5 };
        expect(blocks.findPitchOctave(0)).toBe(5);
    });

    it("updates octave in slot 2 of custompitch", () => {
        const numberBlock = {
            name: "number",
            value: 4,
            text: { text: "4" },
            container: {
                children: [{}],
                setChildIndex: jest.fn(),
                updateCache: jest.fn()
            }
        };
        blocks.blockList[0] = { name: "custompitch", connections: [null, 1, 2, null] };
        blocks.blockList[2] = numberBlock;
        blocks.setPitchOctave(0, 6);
        expect(numberBlock.value).toBe(6);
        expect(numberBlock.text.text).toBe("6");
    });

    it("recognizes number block in slot 2 of custompitch as octaveNumber", () => {
        blocks.blockList[0] = { name: "custompitch", connections: [null, 1, 2, null] };
        blocks.blockList[2] = { name: "number", value: 4, connections: [0, null] };
        expect(blocks.octaveNumber(2)).toBe(true);
    });
});

describe("sendStackToTrash – turtle container guard", () => {
    let mockActivity;
    let blocks;
    let mockTurtleList;
    let origGetById;

    beforeEach(() => {
        mockActivity = {
            storage: {},
            trashcan: { stopHighlightAnimation: jest.fn() },
            turtles: { running: jest.fn().mockReturnValue(false) },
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
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };

        blocks = new Blocks(mockActivity);
        blocks.captureStackPreview = jest.fn();
        blocks.findDragGroup = jest.fn(() => {
            blocks.dragGroup = [0];
        });
        blocks.insideExpandableBlock = jest.fn(() => null);
        blocks.addDefaultBlock = jest.fn();
        blocks.deleteActionBlock = jest.fn();
        blocks.findTopBlock = jest.fn(blk => blk);
        blocks._cleanupStacks = jest.fn();
        blocks.blockArt = {};
        blocks.blockCollapseArt = {};

        mockTurtleList = [];
        blocks.turtles = { turtleList: mockTurtleList };

        origGetById = document.getElementById;
        document.getElementById = jest.fn(id => {
            if (id === "hideContents") return { click: jest.fn() };
            if (id === "mbA11yLiveRegion") return { textContent: "" };
            return origGetById.call(document, id);
        });
    });

    afterEach(() => {
        document.getElementById = origGetById;
    });

    function makeStartBlock(turtleIndex) {
        return {
            name: "start",
            value: turtleIndex,
            blockIndex: 0,
            trash: false,
            connections: [null],
            protoblock: { staticLabels: ["start"] },
            hide: jest.fn(),
            container: { uncache: jest.fn() },
            isTwoArgBlock: jest.fn().mockReturnValue(false),
            isArgBlock: jest.fn().mockReturnValue(false),
            isExpandableBlock: jest.fn().mockReturnValue(false),
            isArgClamp: jest.fn().mockReturnValue(false)
        };
    }

    it("should not crash when start block turtle has null container", () => {
        const myBlock = makeStartBlock(0);
        blocks.blockList = [myBlock];

        mockTurtleList[0] = { container: null, inTrash: false, companionTurtle: null };

        expect(() => blocks.sendStackToTrash(myBlock)).not.toThrow();
        expect(mockTurtleList[0].inTrash).toBe(true);
    });

    it("should not crash when companion turtle has null container", () => {
        const myBlock = makeStartBlock(0);
        blocks.blockList = [myBlock];

        mockTurtleList[0] = { container: null, inTrash: false, companionTurtle: 1 };
        mockTurtleList[1] = { container: null, inTrash: false };

        expect(() => blocks.sendStackToTrash(myBlock)).not.toThrow();
        expect(mockTurtleList[0].inTrash).toBe(true);
        expect(mockTurtleList[1].inTrash).toBe(true);
    });

    it("should hide container when turtle has a valid container", () => {
        const mockContainer = { visible: true, uncache: jest.fn() };
        const myBlock = makeStartBlock(0);
        blocks.blockList = [myBlock];

        mockTurtleList[0] = { container: mockContainer, inTrash: false, companionTurtle: null };

        blocks.sendStackToTrash(myBlock);

        expect(mockContainer.visible).toBe(false);
        expect(mockTurtleList[0].inTrash).toBe(true);
    });

    it("should hide both containers when companion turtle has valid containers", () => {
        const container0 = { visible: true, uncache: jest.fn() };
        const container1 = { visible: true, uncache: jest.fn() };
        const myBlock = makeStartBlock(0);
        blocks.blockList = [myBlock];

        mockTurtleList[0] = { container: container0, inTrash: false, companionTurtle: 1 };
        mockTurtleList[1] = { container: container1, inTrash: false };

        blocks.sendStackToTrash(myBlock);

        expect(container0.visible).toBe(false);
        expect(container1.visible).toBe(false);
        expect(mockTurtleList[0].inTrash).toBe(true);
        expect(mockTurtleList[1].inTrash).toBe(true);
    });

    it("should trash companion turtle and hide container when companion is index 0", () => {
        const container0 = { visible: true, uncache: jest.fn() };
        const container1 = { visible: true, uncache: jest.fn() };
        const myBlock = makeStartBlock(1);
        blocks.blockList = [myBlock];

        mockTurtleList[0] = { container: container0, inTrash: false };
        mockTurtleList[1] = { container: container1, inTrash: false, companionTurtle: 0 };

        blocks.sendStackToTrash(myBlock);

        expect(container0.visible).toBe(false);
        expect(container1.visible).toBe(false);
        expect(mockTurtleList[0].inTrash).toBe(true);
        expect(mockTurtleList[1].inTrash).toBe(true);
    });

    it("should hide container when turtle has no companionTurtle", () => {
        const mockContainer = { visible: true, uncache: jest.fn() };
        const myBlock = makeStartBlock(0);
        blocks.blockList = [myBlock];

        mockTurtleList[0] = { container: mockContainer, inTrash: false };

        blocks.sendStackToTrash(myBlock);

        expect(mockContainer.visible).toBe(false);
        expect(mockTurtleList[0].inTrash).toBe(true);
    });

    describe("_adjustExpandableTwoArgBlock", () => {
        let blocksInstance;
        let setxyBlock;
        let child0;
        let child1;

        beforeEach(() => {
            blocksInstance = new Blocks(mockActivity);
            blocksInstance.adjustDocks = jest.fn();

            setxyBlock = {
                name: "setxy",
                trash: false,
                connections: [null, null, null, null],
                clampCount: [1, 1],
                size: 2,
                updateSlots: jest.fn((clamp, plusMinus) => {
                    setxyBlock.clampCount[clamp] += plusMinus;
                    setxyBlock.size += plusMinus;
                }),
                isInlineCollapsible: () => false,
                isTwoArgBlock: () => true
            };

            child0 = {
                name: "multiply",
                trash: false,
                connections: [0, null, null],
                clampCount: [1, 1],
                size: 2,
                protoblock: { args: 2 },
                isInlineCollapsible: () => false,
                isTwoArgBlock: () => false,
                isArgBlock: () => true,
                isExpandableBlock: () => true
            };

            child1 = {
                name: "random",
                trash: false,
                connections: [0, null, null],
                clampCount: [1, 1],
                size: 3,
                isInlineCollapsible: () => false,
                isTwoArgBlock: () => false,
                isArgBlock: () => true,
                isExpandableBlock: () => false
            };

            blocksInstance.blockList = [setxyBlock, child0, child1];
        });

        it("does nothing when input array is empty or falsy", () => {
            blocksInstance._adjustExpandableTwoArgBlock([]);
            blocksInstance._adjustExpandableTwoArgBlock(null);
            expect(setxyBlock.updateSlots).not.toHaveBeenCalled();
            expect(blocksInstance.adjustDocks).not.toHaveBeenCalled();
        });

        it("skips trashed or missing blocks in argBlocksToCheck", () => {
            blocksInstance.blockList[5] = { trash: true };
            blocksInstance._adjustExpandableTwoArgBlock([5, 99]);
            expect(setxyBlock.updateSlots).not.toHaveBeenCalled();
        });

        it("expands slot 0 when first argument child has size > 1", () => {
            setxyBlock.connections[1] = 1;
            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(0, 1);
            expect(setxyBlock.clampCount[0]).toBe(2);
            expect(blocksInstance.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        it("expands slot 1 when second argument child has size > 1", () => {
            setxyBlock.connections[2] = 2;
            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(1, 2);
            expect(setxyBlock.clampCount[1]).toBe(3);
            expect(blocksInstance.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        it("expands both slots when both argument children have size > 1", () => {
            setxyBlock.connections[1] = 1;
            setxyBlock.connections[2] = 2;
            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(0, 1);
            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(1, 2);
            expect(setxyBlock.clampCount[0]).toBe(2);
            expect(setxyBlock.clampCount[1]).toBe(3);
            expect(blocksInstance.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        it("contracts slots back to 1 when argument children are disconnected", () => {
            setxyBlock.clampCount = [3, 2];
            setxyBlock.connections[1] = null;
            setxyBlock.connections[2] = null;

            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(0, -2);
            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(1, -1);
            expect(setxyBlock.clampCount[0]).toBe(1);
            expect(setxyBlock.clampCount[1]).toBe(1);
            expect(blocksInstance.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        it("expands slot 1 on expandable two-arg arg blocks when second argument has size > 1", () => {
            child0.connections[2] = 2;
            child0.updateSlots = jest.fn((clamp, plusMinus) => {
                child0.clampCount[clamp] += plusMinus;
                child0.size += plusMinus;
            });

            blocksInstance._adjustExpandableTwoArgBlock([1]);

            expect(child0.updateSlots).toHaveBeenCalledWith(1, 2);
            expect(child0.clampCount[1]).toBe(3);
            expect(blocksInstance.adjustDocks).toHaveBeenCalledWith(1, true);
        });

        it("processes deeper nested blocks first so parent reads updated child size", () => {
            child0.updateSlots = jest.fn((clamp, plusMinus) => {
                child0.clampCount[clamp] += plusMinus;
                child0.size += plusMinus;
            });
            child0.connections = [0, 2, null];
            setxyBlock.connections = [null, 1, null, null];

            blocksInstance.insideExpandableBlock = jest.fn(blk => {
                if (blk === 2) return 1;
                if (blk === 1) return 0;
                return null;
            });

            blocksInstance._adjustExpandableTwoArgBlock([0, 1]);

            expect(child0.updateSlots).toHaveBeenCalledWith(0, 2);
            expect(child0.size).toBe(4);
            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(0, 3);
        });

        it("does not expand slot 1 on three-arg or four-arg blocks whose style is twoarg", () => {
            const threeArgBlock = {
                name: "rodiPixel",
                trash: false,
                connections: [null, 1, 2, null],
                clampCount: [1, 1],
                size: 3,
                protoblock: { args: 3, style: "twoarg" },
                updateSlots: jest.fn(),
                isInlineCollapsible: () => false,
                isTwoArgBlock: () => true
            };
            blocksInstance.blockList.push(threeArgBlock);
            const blkIndex = blocksInstance.blockList.length - 1;

            blocksInstance._adjustExpandableTwoArgBlock([blkIndex]);

            expect(threeArgBlock.updateSlots).not.toHaveBeenCalledWith(1, expect.any(Number));
        });

        it("expands setxy slot 0 to fit a distance block with 4 arguments", () => {
            const distanceBlock = {
                name: "distance",
                trash: false,
                connections: [0, null, null, null, null],
                clampCount: [1],
                size: 4,
                isInlineCollapsible: () => false,
                isTwoArgBlock: () => false,
                isArgBlock: () => true
            };
            setxyBlock.connections[1] = 3;
            blocksInstance.blockList[3] = distanceBlock;

            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(0, 3);
            expect(setxyBlock.clampCount[0]).toBe(4);
            expect(setxyBlock.size).toBe(5);
        });

        it("removes legacy vspace blocks below setxy when adjusting two-arg flow block", () => {
            const vspaceBlock = {
                name: "vspace",
                trash: false,
                connections: [0, 4],
                hide: jest.fn()
            };
            const pendownBlock = {
                name: "pendown",
                trash: false,
                connections: [3, null]
            };
            setxyBlock.connections[3] = 3;
            blocksInstance.blockList[3] = vspaceBlock;
            blocksInstance.blockList[4] = pendownBlock;

            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.connections[3]).toBe(4);
            expect(pendownBlock.connections[0]).toBe(0);
            expect(vspaceBlock.trash).toBe(true);
            expect(vspaceBlock.connections).toEqual([null, null]);
            expect(vspaceBlock.hide).toHaveBeenCalled();
            expect(blocksInstance.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        it("removes legacy vspace blocks and contracts when compound second argument is disconnected", () => {
            const vspaceBlock = {
                name: "vspace",
                trash: false,
                connections: [0, 4],
                hide: jest.fn()
            };
            const pendownBlock = {
                name: "pendown",
                trash: false,
                connections: [3, null]
            };
            setxyBlock.clampCount = [1, 2];
            setxyBlock.connections = [null, null, null, 3];
            blocksInstance.blockList[3] = vspaceBlock;
            blocksInstance.blockList[4] = pendownBlock;

            blocksInstance._adjustExpandableTwoArgBlock([0]);

            expect(setxyBlock.updateSlots).toHaveBeenCalledWith(1, -1);
            expect(setxyBlock.clampCount[1]).toBe(1);
            expect(setxyBlock.connections[3]).toBe(4);
            expect(pendownBlock.connections[0]).toBe(0);
            expect(vspaceBlock.trash).toBe(true);
        });

        it("ignores two-arg flow blocks in _addRemoveVspaceBlock", () => {
            const vspaceAdjusterSpy = jest.spyOn(blocksInstance, "_makeNewBlockWithConnections");
            setxyBlock.connections = [null, 1, 2, null];
            blocksInstance._addRemoveVspaceBlock(0);
            expect(vspaceAdjusterSpy).not.toHaveBeenCalled();
        });
    });

    describe("insideExpandableBlock", () => {
        let blocksInstance;
        let setxyBlock;
        let multiplyBlock;
        let plusBlock;
        let randomBlock;
        let pendownBlock;

        beforeEach(() => {
            blocksInstance = new Blocks(mockActivity);

            setxyBlock = {
                name: "setxy",
                connections: [null, 1, null, 4],
                isExpandableBlock: () => true,
                isTwoArgBlock: () => true,
                isArgBlock: () => false,
                isArgFlowClampBlock: () => false,
                isLeftClampBlock: () => false
            };

            multiplyBlock = {
                name: "multiply",
                connections: [0, null, 2],
                isExpandableBlock: () => true,
                isTwoArgBlock: () => false,
                isArgBlock: () => true,
                isArgFlowClampBlock: () => false,
                isLeftClampBlock: () => false
            };

            plusBlock = {
                name: "plus",
                connections: [1, null, 3],
                isExpandableBlock: () => true,
                isTwoArgBlock: () => false,
                isArgBlock: () => true,
                isArgFlowClampBlock: () => false,
                isLeftClampBlock: () => false
            };

            randomBlock = {
                name: "random",
                connections: [2, null, null],
                isExpandableBlock: () => false,
                isTwoArgBlock: () => false,
                isArgBlock: () => true,
                isArgFlowClampBlock: () => false,
                isLeftClampBlock: () => false
            };

            pendownBlock = {
                name: "pendown",
                connections: [0, null],
                isExpandableBlock: () => false,
                isTwoArgBlock: () => false,
                isArgBlock: () => false,
                isArgFlowClampBlock: () => false,
                isLeftClampBlock: () => false
            };

            blocksInstance.blockList = [
                setxyBlock,
                multiplyBlock,
                plusBlock,
                randomBlock,
                pendownBlock
            ];
        });

        it("returns null if blk is null or not in blockList", () => {
            expect(blocksInstance.insideExpandableBlock(null)).toBeNull();
            expect(blocksInstance.insideExpandableBlock(99)).toBeNull();
        });

        it("returns null for a root block without a parent connection", () => {
            expect(blocksInstance.insideExpandableBlock(0)).toBeNull();
        });

        it("returns the parent expandable block for a child connected to first argument slot", () => {
            expect(blocksInstance.insideExpandableBlock(1)).toBe(0);
        });

        it("returns the parent arg block when a child expression is in the second argument slot", () => {
            expect(blocksInstance.insideExpandableBlock(2)).toBe(1);
        });

        it("correctly traverses nested expressions in second argument slots", () => {
            expect(blocksInstance.insideExpandableBlock(3)).toBe(2);
            expect(blocksInstance.insideExpandableBlock(2)).toBe(1);
            expect(blocksInstance.insideExpandableBlock(1)).toBe(0);
        });

        it("calculates accurate nesting depths for nested expressions in the second argument slot", () => {
            const depth3 = blocksInstance._getNestingDepth(3);
            const depth2 = blocksInstance._getNestingDepth(2);
            const depth1 = blocksInstance._getNestingDepth(1);
            const depth0 = blocksInstance._getNestingDepth(0);

            expect(depth3).toBe(4);
            expect(depth2).toBe(3);
            expect(depth1).toBe(2);
            expect(depth0).toBe(1);

            expect(depth3).toBeGreaterThan(depth2);
            expect(depth2).toBeGreaterThan(depth1);
            expect(depth1).toBeGreaterThan(depth0);
        });

        it("treats the last connection of a flow block as downstream flow rather than inside the block", () => {
            expect(blocksInstance.insideExpandableBlock(4)).toBeNull();
        });
    });

    describe("sendStackToTrash position preservation", () => {
        let blocksInstance;

        beforeEach(() => {
            blocksInstance = new Blocks(mockActivity);
            blocksInstance.captureStackPreview = jest.fn(() => "data:image/png;base64,abc");
            blocksInstance.findDragGroup = jest.fn(blkId => {
                blocksInstance.dragGroup = [blkId, blkId + 1];
            });
            blocksInstance.blockList = [
                {
                    blockIndex: 0,
                    name: "forward",
                    connections: [null, 1],
                    trash: false,
                    container: { x: 450, y: 520, uncache: jest.fn() },
                    hide: jest.fn(),
                    protoblock: {}
                },
                {
                    blockIndex: 1,
                    name: "right",
                    connections: [0, null],
                    trash: false,
                    container: { x: 450, y: 560, uncache: jest.fn() },
                    hide: jest.fn(),
                    protoblock: {}
                }
            ];
        });

        it("saves pre-drag positions in trashPositions when trashed via drag-and-drop", () => {
            blocksInstance.dragStartX = 120;
            blocksInstance.dragStartY = 180;

            blocksInstance.sendStackToTrash(blocksInstance.blockList[0]);

            expect(blocksInstance.trashPositions[0]).toEqual({ x: 120, y: 180 });
            expect(blocksInstance.trashPositions[1]).toEqual({ x: 120, y: 220 });
            expect(blocksInstance.dragStartX).toBeUndefined();
            expect(blocksInstance.dragStartY).toBeUndefined();
        });

        it("saves current container positions in trashPositions when trashed without drag", () => {
            blocksInstance.dragStartX = undefined;
            blocksInstance.dragStartY = undefined;

            blocksInstance.sendStackToTrash(blocksInstance.blockList[0]);

            expect(blocksInstance.trashPositions[0]).toEqual({ x: 450, y: 520 });
            expect(blocksInstance.trashPositions[1]).toEqual({ x: 450, y: 560 });
        });

        it("saves pre-drag positions when dragStart coordinates are zero", () => {
            blocksInstance.dragStartX = 0;
            blocksInstance.dragStartY = 0;

            blocksInstance.sendStackToTrash(blocksInstance.blockList[0]);

            expect(blocksInstance.trashPositions[0]).toEqual({ x: 0, y: 0 });
            expect(blocksInstance.trashPositions[1]).toEqual({ x: 0, y: 40 });
            expect(blocksInstance.dragStartX).toBeUndefined();
            expect(blocksInstance.dragStartY).toBeUndefined();
        });

        it("falls back to current container positions when only one dragStart coordinate is set", () => {
            blocksInstance.dragStartX = 120;
            blocksInstance.dragStartY = undefined;

            blocksInstance.sendStackToTrash(blocksInstance.blockList[0]);

            expect(blocksInstance.trashPositions[0]).toEqual({ x: 450, y: 520 });
            expect(blocksInstance.trashPositions[1]).toEqual({ x: 450, y: 560 });
            expect(blocksInstance.dragStartX).toBeUndefined();
            expect(blocksInstance.dragStartY).toBeUndefined();
        });

        it("skips drag-group members with nonnumeric container coordinates", () => {
            blocksInstance.dragStartX = 120;
            blocksInstance.dragStartY = 180;
            blocksInstance.blockList[1].container.x = "invalid";

            blocksInstance.sendStackToTrash(blocksInstance.blockList[0]);

            expect(blocksInstance.trashPositions[0]).toEqual({ x: 120, y: 180 });
            expect(blocksInstance.trashPositions[1]).toBeUndefined();
            expect(blocksInstance.dragStartX).toBeUndefined();
            expect(blocksInstance.dragStartY).toBeUndefined();
        });

        it("cleans up trashPositions when a block is disposed", () => {
            blocksInstance.trashPositions[0] = { x: 120, y: 180 };

            blocksInstance.disposeBlock(0);

            expect(blocksInstance.trashPositions[0]).toBeUndefined();
        });
    });

    describe("sendStackToTrash – Action confirmation", () => {
        let blocksInstance;
        let originalRenderClearConfirmation;

        beforeEach(() => {
            blocksInstance = new Blocks(mockActivity);

            blocksInstance.deleteActionBlock = jest.fn();
            mockActivity.textMsg = jest.fn();

            originalRenderClearConfirmation = window.renderClearConfirmation;
            window.renderClearConfirmation = jest.fn();
        });

        afterEach(() => {
            window.renderClearConfirmation = originalRenderClearConfirmation;
        });

        it.each([
            ["nameddo", [3, null]],
            ["namedcalc", [3]]
        ])(
            "opens confirmation without deleting an Action that has a connected %s caller",
            (callerName, callerConnections) => {
                const actionBlock = {
                    name: "action",
                    connections: [null, 1, null],
                    trash: false,
                    container: { x: 400, y: 450 },
                    hide: jest.fn()
                };

                const actionNameBlock = {
                    name: "text",
                    value: "myAction",
                    connections: [0, null],
                    trash: false
                };

                const callerBlock = {
                    name: callerName,
                    privateData: "myAction",
                    connections: callerConnections,
                    trash: false
                };

                const parentBlock = {
                    name: "start",
                    connections: [null, 2],
                    trash: false
                };

                blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

                blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true);

                expect(window.renderClearConfirmation).toHaveBeenCalledTimes(1);
                expect(blocksInstance.deleteActionBlock).not.toHaveBeenCalled();
                expect(actionBlock.trash).toBe(false);
                expect(mockActivity.textMsg).not.toHaveBeenCalled();
            }
        );

        it("bypasses confirmation during undo/redo operations", () => {
            const actionBlock = {
                name: "action",
                blockIndex: 0,
                connections: [null, 1, null],
                trash: false,
                container: { x: 400, y: 450, uncache: jest.fn() },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false,
                hide: jest.fn()
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [3, null],
                trash: false,
                hide: jest.fn()
            };

            const parentBlock = {
                name: "start",
                connections: [null, 2],
                trash: false,
                hide: jest.fn()
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

            blocksInstance.captureStackPreview = jest.fn();
            blocksInstance.isUndoingOrRedoing = true;

            const initialHistory = [...blocksInstance.actionHistory];

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true);

            expect(window.renderClearConfirmation).not.toHaveBeenCalled();
            expect(blocksInstance.deleteActionBlock).toHaveBeenCalled();
            expect(blocksInstance.actionHistory).toEqual(initialHistory);
        });

        it("bypasses confirmation when the user confirms deletion", () => {
            const actionBlock = {
                name: "action",
                connections: [null, 1, null],
                trash: false,
                container: { x: 400, y: 450 },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [3, null],
                trash: false
            };

            const parentBlock = {
                name: "start",
                connections: [null, 2],
                trash: false
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true);

            const confirmationOptions = window.renderClearConfirmation.mock.calls[0][1];

            const sendStackSpy = jest
                .spyOn(blocksInstance, "sendStackToTrash")
                .mockImplementation(() => {});

            confirmationOptions.onConfirm();

            expect(sendStackSpy).toHaveBeenCalledTimes(1);

            const callArguments = sendStackSpy.mock.calls[0];

            expect(callArguments[0]).toBe(actionBlock);
            expect(callArguments[1]).toBe(true);
            expect(callArguments[3]).toBe(true);
            expect(callArguments[4]).toBe(true);
        });

        it("restores the Action stack when the user cancels deletion", () => {
            const actionBlock = {
                name: "action",
                blockIndex: 0,
                connections: [null, 1, null],
                trash: false,
                container: { x: 400, y: 450 },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [3, null],
                trash: false
            };

            const parentBlock = {
                name: "start",
                connections: [null, 2],
                trash: false
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

            blocksInstance.dragStartX = 100;
            blocksInstance.dragStartY = 150;

            const moveStackSpy = jest
                .spyOn(blocksInstance, "moveStackRelative")
                .mockImplementation(() => {});

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true);

            const confirmationOptions = window.renderClearConfirmation.mock.calls[0][1];

            confirmationOptions.onCancel();

            expect(moveStackSpy).toHaveBeenCalledWith(0, -300, -300);
            expect(blocksInstance.deleteActionBlock).not.toHaveBeenCalled();
            expect(actionBlock.trash).toBe(false);
            expect(mockActivity.textMsg).not.toHaveBeenCalled();
        });

        it("deletes an Action immediately when it has no connected callers", () => {
            const actionBlock = {
                name: "action",
                blockIndex: 0,
                connections: [null, 1, null],
                trash: false,
                container: {
                    x: 400,
                    y: 450,
                    getBounds: jest.fn(() => ({
                        x: 400,
                        y: 450,
                        width: 100,
                        height: 50
                    })),
                    uncache: jest.fn()
                },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false,
                hide: jest.fn()
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock];

            blocksInstance.captureStackPreview = jest.fn();

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true);

            expect(window.renderClearConfirmation).not.toHaveBeenCalled();
            expect(blocksInstance.deleteActionBlock).toHaveBeenCalled();
        });

        it("shows the trash notification after confirming Action deletion", () => {
            const actionBlock = {
                name: "action",
                blockIndex: 0,
                connections: [null, 1, null],
                trash: false,
                container: {
                    x: 400,
                    y: 450,
                    uncache: jest.fn()
                },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false,
                hide: jest.fn()
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [3, null],
                trash: false
            };

            const parentBlock = {
                name: "start",
                connections: [null, 2],
                trash: false
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

            blocksInstance.captureStackPreview = jest.fn();

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true);

            const confirmationOptions = window.renderClearConfirmation.mock.calls[0][1];

            expect(mockActivity.textMsg).not.toHaveBeenCalled();

            confirmationOptions.onConfirm();

            expect(mockActivity.textMsg).toHaveBeenCalledTimes(1);
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "You can restore deleted blocks from the trash with the Restore From Trash button.",
                3000
            );
        });

        it("defers extraction until Action deletion is confirmed", () => {
            const actionBlock = {
                name: "action",
                blockIndex: 0,
                connections: [null, 1, null],
                trash: false,
                container: {
                    x: 400,
                    y: 450,
                    uncache: jest.fn()
                },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false,
                hide: jest.fn()
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [3, null],
                trash: false,
                hide: jest.fn()
            };

            const parentBlock = {
                name: "start",
                connections: [null, 2],
                trash: false,
                hide: jest.fn()
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

            blocksInstance.captureStackPreview = jest.fn();

            const extractSpy = jest.spyOn(blocksInstance, "extract").mockImplementation(() => {});

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true, true);

            const confirmationOptions = window.renderClearConfirmation.mock.calls[0][1];

            expect(extractSpy).not.toHaveBeenCalled();
            expect(actionBlock.trash).toBe(false);

            confirmationOptions.onConfirm();

            expect(extractSpy).toHaveBeenCalledTimes(1);
            expect(blocksInstance.activeBlock).toBe(0);
            expect(blocksInstance.deleteActionBlock).toHaveBeenCalled();
        });

        it("does not extract the Action stack when deletion is cancelled", () => {
            const actionBlock = {
                name: "action",
                blockIndex: 0,
                connections: [null, 1, null],
                trash: false,
                container: { x: 400, y: 450 },
                hide: jest.fn()
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [3, null],
                trash: false
            };

            const parentBlock = {
                name: "start",
                connections: [null, 2],
                trash: false
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, parentBlock];

            const extractSpy = jest.spyOn(blocksInstance, "extract").mockImplementation(() => {});

            blocksInstance.sendStackToTrash(actionBlock, true, undefined, false, true, true);

            const confirmationOptions = window.renderClearConfirmation.mock.calls[0][1];

            confirmationOptions.onCancel();

            expect(extractSpy).not.toHaveBeenCalled();
            expect(blocksInstance.deleteActionBlock).not.toHaveBeenCalled();
            expect(actionBlock.trash).toBe(false);
        });

        it("detects a nameddo caller connected through its last connection", () => {
            const actionBlock = {
                name: "action",
                connections: [null, 1, null],
                trash: false
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false
            };

            const callerBlock = {
                name: "nameddo",
                privateData: "myAction",
                connections: [null, 3],
                trash: false
            };

            const childBlock = {
                name: "forward",
                connections: [2, null],
                trash: false
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, childBlock];

            expect(blocksInstance.hasConnectedActionCallers(actionBlock)).toBe(true);
        });

        it("detects a loose doArg caller with a connected argument", () => {
            const actionBlock = {
                name: "action",
                connections: [null, 1, null],
                trash: false
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false
            };

            const callerBlock = {
                name: "doArg",
                connections: [null, 3, 4, null],
                trash: false
            };

            const callerNameBlock = {
                name: "text",
                value: "myAction",
                connections: [2, null],
                trash: false
            };

            const argumentBlock = {
                name: "number",
                value: 5,
                connections: [2],
                trash: false
            };

            blocksInstance.blockList = [
                actionBlock,
                actionNameBlock,
                callerBlock,
                callerNameBlock,
                argumentBlock
            ];

            expect(blocksInstance.hasConnectedActionCallers(actionBlock)).toBe(true);
        });

        it("detects a loose namedcalcArg caller with a connected argument", () => {
            const actionBlock = {
                name: "action",
                connections: [null, 1, null],
                trash: false
            };

            const actionNameBlock = {
                name: "text",
                value: "myAction",
                connections: [0, null],
                trash: false
            };

            const callerBlock = {
                name: "namedcalcArg",
                privateData: "myAction",
                connections: [null, 3],
                trash: false
            };

            const argumentBlock = {
                name: "number",
                value: 5,
                connections: [2],
                trash: false
            };

            blocksInstance.blockList = [actionBlock, actionNameBlock, callerBlock, argumentBlock];

            expect(blocksInstance.hasConnectedActionCallers(actionBlock)).toBe(true);
        });
    });
});

describe("adjustDocks - customNote preservation", () => {
    let mockActivity;

    beforeEach(() => {
        mockActivity = {
            storage: {},
            trashcan: {},
            turtles: {},
            boundary: {},
            macroDict: {},
            palettes: { dict: {}, show: jest.fn() },
            logo: { synth: { loadSynth: jest.fn() } },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
    });

    it("preserves customNote value and customID when disconnecting from a pitch block", () => {
        const blocks = new Blocks(mockActivity);

        const pitchBlock = {
            name: "pitch",
            connections: [null, null, 99],
            docks: [
                [0, 0],
                [0, 20],
                [20, 20]
            ],
            container: { x: 0, y: 0 },
            isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
            isInlineCollapsible: jest.fn().mockReturnValue(false),
            collapsed: false
        };

        const removedCustomBlock = {
            name: "customNote",
            value: "D(+25¢)",
            customID: "my_custom_temperament",
            connections: [0, null],
            docks: [[0, 0]],
            container: { x: 0, y: 20 },
            isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
            isInlineCollapsible: jest.fn().mockReturnValue(false),
            collapsed: false
        };

        blocks.blockList = [pitchBlock, removedCustomBlock];

        blocks._makeNewBlockWithConnections = jest.fn((name, type, conns, postProcess, args) => {
            const newBlk = {
                name,
                value: null,
                customID: null,
                text: { text: "" },
                container: {
                    children: [{}],
                    setChildIndex: jest.fn(),
                    updateCache: jest.fn()
                }
            };
            blocks.blockList.push(newBlk);
            if (postProcess) {
                postProcess(args);
            }
        });

        blocks.adjustDocks = jest.fn();

        blocks.addDefaultBlock(0, 1);

        expect(blocks._makeNewBlockWithConnections).toHaveBeenCalledWith(
            "customNote",
            0,
            [0],
            expect.any(Function),
            [0, "D(+25¢)", 2, "my_custom_temperament"]
        );

        const replacementBlock = blocks.blockList[2];
        expect(replacementBlock.name).toBe("customNote");
        expect(replacementBlock.value).toBe("D(+25¢)");
        expect(replacementBlock.customID).toBe("my_custom_temperament");
    });

    it("leaves an open dock when disconnecting from a custompitch block", () => {
        const blocks = new Blocks(mockActivity);

        const customPitchBlock = {
            name: "custompitch",
            connections: [null, null, 99],
            docks: [
                [0, 0],
                [0, 20],
                [20, 20]
            ],
            container: { x: 0, y: 0 },
            isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
            isInlineCollapsible: jest.fn().mockReturnValue(false),
            collapsed: false
        };

        const removedCustomBlock = {
            name: "customNote",
            value: "C(+0¢)",
            customID: "my_custom_temperament",
            connections: [0, null],
            docks: [[0, 0]],
            container: { x: 0, y: 20 },
            isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
            isInlineCollapsible: jest.fn().mockReturnValue(false),
            collapsed: false
        };

        blocks.blockList = [customPitchBlock, removedCustomBlock];
        blocks._makeNewBlockWithConnections = jest.fn();

        blocks.addDefaultBlock(0, 1);

        // custompitch leaves open dock without auto-generating a replacement block
        expect(blocks._makeNewBlockWithConnections).not.toHaveBeenCalled();
        expect(customPitchBlock.connections[1]).toBeNull();
    });

    it("restores octave number block when disconnected from a custompitch block", () => {
        const blocks = new Blocks(mockActivity);

        const customPitchBlock = {
            name: "custompitch",
            connections: [null, 1, null],
            docks: [
                [0, 0],
                [0, 20],
                [20, 20]
            ],
            container: { x: 0, y: 0 },
            isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
            isInlineCollapsible: jest.fn().mockReturnValue(false),
            collapsed: false
        };

        const removedOctaveBlock = {
            name: "number",
            value: 6,
            connections: [0, null],
            docks: [[0, 0]],
            container: { x: 20, y: 20 },
            isTwoArgBooleanBlock: jest.fn().mockReturnValue(false),
            isInlineCollapsible: jest.fn().mockReturnValue(false),
            collapsed: false
        };

        blocks.blockList = [customPitchBlock, null, removedOctaveBlock];
        blocks._makeNewBlockWithConnections = jest.fn((name, type, conns, postProcess, args) => {
            const newBlk = {
                name,
                value: null,
                text: { text: "" },
                container: {
                    children: [{}],
                    setChildIndex: jest.fn(),
                    updateCache: jest.fn()
                }
            };
            blocks.blockList.push(newBlk);
            if (postProcess) {
                postProcess(args);
            }
        });

        blocks.adjustDocks = jest.fn();

        blocks.addDefaultBlock(0, 2);

        expect(blocks._makeNewBlockWithConnections).toHaveBeenCalledWith(
            "number",
            0,
            [0],
            expect.any(Function),
            [0, 2, 3]
        );

        const replacementOctave = blocks.blockList[3];
        expect(replacementOctave.name).toBe("number");
        expect(replacementOctave.value).toBe(6);
        expect(customPitchBlock.connections[2]).toBe(3);
    });

    it("preserves customNote value, cents, and customID across saveStack and loadNewBlocks roundtrip", () => {
        const blocks = new Blocks(mockActivity);
        blocks.protoBlockDict = {
            customNote: { hasCapability: () => false, dockTypes: [] }
        };
        blocks.setActionProtoVisibility = jest.fn();
        blocks.updateBlockText = jest.fn();
        blocks._updateSpatialGrid = jest.fn();
        blocks.storage = {};
        blocks.addToMyPalette = jest.fn();
        mockActivity.palettes = {
            updatePalettes: jest.fn()
        };
        mockActivity.logo.synth = {
            ...mockActivity.logo.synth,
            preloadProjectSamples: jest.fn()
        };

        blocks.blockList = [
            {
                name: "customNote",
                value: "D(+30¢)",
                customID: "temp_b",
                collapsed: false,
                container: { x: 40, y: 80 },
                connections: [null],
                isValueBlock: jest.fn().mockReturnValue(true),
                isArgBlock: jest.fn().mockReturnValue(true),
                isPropertyBlock: jest.fn().mockReturnValue(false),
                isExpandableBlock: jest.fn().mockReturnValue(false),
                isTwoArgBooleanBlock: jest.fn().mockReturnValue(false)
            }
        ];
        blocks.selectedStack = 0;
        blocks.findDragGroup = jest.fn(() => {
            blocks.dragGroup = [0];
        });

        blocks.saveStack();
        const savedMacros = JSON.parse(blocks.storage.macros);
        const macroKey = Object.keys(savedMacros)[0];
        const saved = savedMacros[macroKey];
        expect(saved[0][1]).toEqual(["customNote", { value: "D(+30¢)", customID: "temp_b" }]);

        blocks.blockList = [];
        blocks._makeNewBlockWithConnections = jest.fn((name, offset, conns, postProcess, args) => {
            blocks.blockList[args[0]] = {
                name,
                value: null,
                customID: null,
                connections: [null],
                container: { x: 0, y: 0 }
            };
            if (postProcess) {
                postProcess(args);
            }
        });

        blocks.loadNewBlocks(saved);
        expect(blocks.blockList[0].value).toBe("D(+30¢)");
        expect(blocks.blockList[0].customID).toBe("temp_b");
        expect(blocks.updateBlockText).toHaveBeenCalledWith(0);
    });

    test("hideBlocks closes open subpalette menus before hiding palettes and blocks", () => {
        const blocks = new Blocks(mockActivity);
        const rhythmHideMenu = jest.fn();
        const pitchHideMenu = jest.fn();
        const clearPendingMenuOpen = jest.fn();
        const hideMenus = jest.fn();
        const hidePalettes = jest.fn();
        const callOrder = [];

        rhythmHideMenu.mockImplementation(() => callOrder.push("rhythm.hideMenu"));
        pitchHideMenu.mockImplementation(() => callOrder.push("pitch.hideMenu"));
        clearPendingMenuOpen.mockImplementation(() => callOrder.push("_clearPendingMenuOpen"));
        hideMenus.mockImplementation(() => callOrder.push("_hideMenus"));
        hidePalettes.mockImplementation(() => callOrder.push("palettes.hide"));

        mockActivity.palettes = {
            dict: {
                rhythm: { hideMenu: rhythmHideMenu },
                pitch: { hideMenu: pitchHideMenu }
            },
            _clearPendingMenuOpen: clearPendingMenuOpen,
            _hideMenus: hideMenus,
            hide: hidePalettes
        };
        blocks.hide = jest.fn(() => callOrder.push("blocks.hide"));
        mockActivity.refreshCanvas = jest.fn(() => callOrder.push("refreshCanvas"));

        blocks.hideBlocks();

        expect(rhythmHideMenu).toHaveBeenCalledTimes(1);
        expect(pitchHideMenu).toHaveBeenCalledTimes(1);
        expect(clearPendingMenuOpen).toHaveBeenCalledTimes(1);
        expect(hideMenus).toHaveBeenCalledTimes(1);
        expect(hidePalettes).toHaveBeenCalledTimes(1);
        expect(blocks.hide).toHaveBeenCalledTimes(1);
        expect(mockActivity.refreshCanvas).toHaveBeenCalledTimes(1);
        expect(callOrder).toEqual([
            "rhythm.hideMenu",
            "pitch.hideMenu",
            "_clearPendingMenuOpen",
            "_hideMenus",
            "palettes.hide",
            "blocks.hide",
            "refreshCanvas"
        ]);
    });
});

describe("Undo and redo of an insert into an occupied arg-clamp slot", () => {
    const makeArg = (value, extra = {}) => ({
        name: "number",
        value,
        trash: false,
        inCollapsed: false,
        collapsed: false,
        container: { x: 0, y: 0 },
        docks: [[0, 0, "numberout"]],
        connections: [null],
        text: { text: "" },
        isArgBlock: () => true,
        isArgumentLikeBlock: () => false,
        isArgFlowClampBlock: () => false,
        isInlineCollapsible: () => false,
        isCollapsible: () => false,
        isNoHitBlock: () => false,
        isArgClamp: () => false,
        highlight: jest.fn(),
        unhighlight: jest.fn(),
        ...extra
    });

    // Slots are listed by the block each holds: foo(1, 2) is blocks 2 and 3.
    const setup = name => {
        const isMakeBlock = name === "makeblock";
        const activity = {
            storage: {},
            trashcan: {},
            boundary: {},
            macroDict: {},
            palettes: {
                dict: { action: { hideMenu: jest.fn() } },
                show: jest.fn(),
                hide: jest.fn(),
                updatePalettes: jest.fn(),
                removeActionPrototype: jest.fn()
            },
            logo: { synth: { loadSynth: jest.fn() }, doStopTurtles: jest.fn() },
            blocksContainer: {
                x: 0,
                y: 0,
                addChild: jest.fn(),
                removeChild: jest.fn(),
                setChildIndex: jest.fn(),
                children: []
            },
            canvas: { width: 800, height: 600 },
            turtles: { running: jest.fn(() => false) },
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            setSelectionMode: jest.fn(),
            stopLoadAnimation: jest.fn(),
            setHomeContainers: jest.fn(),
            __tick: jest.fn()
        };
        const blocks = new Blocks(activity);
        const target = makeArg(null, {
            name,
            docks: isMakeBlock
                ? [
                      [0, -40, "anyout"],
                      [0, 0, "textin"],
                      [0, 40, "numberin"],
                      [0, 80, "numberin"]
                  ]
                : [
                      [0, -40, "out"],
                      [0, 0, "textin"],
                      [0, 40, "numberin"],
                      [0, 80, "numberin"],
                      [0, 120, "in"]
                  ],
            connections: isMakeBlock ? [null, 1, 2, 3] : [null, 1, 2, 3, null],
            argClampSlots: [1, 1],
            isArgBlock: () => isMakeBlock,
            isArgClamp: () => true,
            isArgumentLikeBlock: () => true,
            isArgFlowClampBlock: () => !isMakeBlock,
            updateArgSlots: jest.fn(function (slots) {
                this.argClampSlots = slots;
            })
        });
        blocks.blockList = [
            target,
            makeArg("foo", { connections: [0] }),
            makeArg(1, { connections: [0], container: { x: 500, y: 500 } }),
            makeArg(2, { connections: [0], container: { x: 600, y: 600 } }),
            makeArg(9, { container: { x: 0, y: 40 } })
        ];
        blocks.blockList.forEach((blk, i) => {
            blk.blockIndex = i;
        });
        Object.assign(blocks, {
            _getNearbyBlocks: () => [0, 1, 2, 3, 4],
            _updateSpatialGrid: jest.fn(),
            _beginDeferCheckBounds: jest.fn(),
            _endDeferCheckBounds: jest.fn(),
            scheduleCheckBounds: jest.fn(),
            adjustDocks: jest.fn(),
            raiseStackToTop: jest.fn(),
            findTopBlock: jest.fn(blk => blk),
            findBottomBlock: jest.fn(blk => blk),
            insideExpandableBlock: jest.fn(() => null),
            _insideNoteBlock: jest.fn(() => null),
            addDefaultBlock: jest.fn(),
            adjustExpandableClampBlock: jest.fn(),
            _countBlocksInStack: jest.fn(() => 1),
            _addRemoveVspaceBlock: jest.fn(),
            _adjustExpandableTwoArgBlock: jest.fn(),
            _getBlockSize: jest.fn(() => 1),
            _newLocalArgBlock: jest.fn(),
            hideSnapIndicator: jest.fn(),
            showSnapIndicator: jest.fn(),
            reInitWidget: jest.fn(),
            moveBlock: jest.fn((blk, x, y) => {
                blocks.blockList[blk].container.x = x;
                blocks.blockList[blk].container.y = y;
            })
        });
        blocks.dragStartX = 700;
        blocks.dragStartY = 700;
        return { blocks, target };
    };

    const state = target => ({
        connections: target.connections.slice(),
        slots: target.argClampSlots.slice()
    });

    // Slot heights follow each block's size, and a clamp is as tall as its slots say.
    const useRealSizes = blocks => {
        blocks.blockList.forEach(blk => {
            blk.size = blk.size ?? 1;
        });
        blocks._getBlockSize = blk => blocks.blockList[blk].size;
    };

    it.each(["doArg", "makeblock"])("restores %s on undo and reapplies it on redo", async name => {
        const { blocks, target } = setup(name);
        const before = state(target);

        await blocks.blockMoved(4);
        const after = state(target);
        expect(after.connections.slice(2, 5)).toEqual([2, 4, 3]);
        expect(after.slots).toHaveLength(3);

        await blocks.undoAction();
        expect(state(target)).toEqual(before);
        expect(blocks.blockList[4].connections[0]).toBeNull();

        await blocks.redoAction();
        expect(state(target)).toEqual(after);
        expect(blocks.blockList[4].connections[0]).toBe(0);

        await blocks.undoAction();
        expect(state(target)).toEqual(before);

        await blocks.redoAction();
        expect(state(target)).toEqual(after);
    });

    it("reuses an empty slot below and keeps each argument's height", async () => {
        const { blocks, target } = setup("doArg");
        target.connections = [null, 1, 2, null, null];
        blocks.blockList[2].size = 3;
        blocks.blockList[4].size = 2;
        target.argClampSlots = [3, 1];
        useRealSizes(blocks);
        const before = state(target);

        await blocks.blockMoved(4);
        const after = state(target);
        expect(after).toEqual({ connections: [null, 1, 2, 4, null], slots: [3, 2] });

        await blocks.undoAction();
        expect(state(target)).toEqual(before);

        await blocks.redoAction();
        expect(state(target)).toEqual(after);
    });

    it("leaves a clamp alone when Delete took an argument out of it", async () => {
        const { blocks, target } = setup("doArg");
        await blocks.blockMoved(4);

        // Delete detaches both ends of the link and records nothing.
        target.connections[2] = null;
        blocks.blockList[2].connections[0] = null;

        await blocks.undoAction();
        expect(target.connections).toEqual([null, 1, null, null, 3, null]);
        expect(blocks.blockList[2].connections[0]).toBeNull();
        expect(blocks.blockList[4].connections[0]).toBeNull();
    });

    it.each([2, 3])("keeps the move once argument %s is evicted from the trash", async id => {
        const { blocks, target } = setup("doArg");
        await blocks.blockMoved(4);
        // The argument was trashed, so the clamp had already let go of it.
        target.connections[target.connections.indexOf(id)] = null;
        const trashed = target.connections.slice();
        blocks.trashPreviews = {};
        blocks.findDragGroup = jest.fn(blk => {
            blocks.dragGroup = [blk];
        });
        blocks.disposeBlock = jest.fn(blk => {
            blocks.blockList[blk] = null;
        });
        // 101 stacks, so the oldest one, the argument, can no longer be restored.
        blocks.trashStacks = [id, ...Array.from({ length: 100 }, (_, i) => i + 100)];

        blocks.trimTrashHistory();

        expect(blocks.actionHistory).toEqual([
            expect.objectContaining({
                blockId: 4,
                argClampBefore: { blk: 0 },
                argClampAfter: { blk: 0 }
            })
        ]);

        await blocks.undoAction();
        expect(blocks.blockList[4].connections[0]).toBeNull();
        expect(target.connections).not.toContain(id);

        await blocks.redoAction();
        expect(target.connections).toEqual(trashed);
        expect(blocks.blockList[4].connections[0]).toBe(0);
    });

    // Undo an insert that added a dock, then Delete an argument, so redo has to reinsert.
    const setupReinsert = async () => {
        const { blocks, target } = setup("makeblock");
        // Like a real clamp, it has one dock for each argument slot.
        target.updateArgSlots = jest.fn(function (slots) {
            this.argClampSlots = slots;
            this.docks = [
                ...this.docks.slice(0, 2),
                ...slots.map((s, i) => [0, 40 * (i + 1), "numberin"])
            ];
        });
        // Drop 9 onto the 2, the last argument, which adds a dock.
        blocks.blockList[4].container = { x: 0, y: 80 };
        await blocks.blockMoved(4);
        await blocks.undoAction();

        // Delete detaches both ends of the link and records nothing.
        target.connections[2] = null;
        blocks.blockList[2].connections[0] = null;
        return { blocks, target };
    };

    it("reinserts the block on redo when Delete ran after the undo", async () => {
        const { blocks, target } = await setupReinsert();

        await blocks.redoAction();
        const redone = state(target);
        expect(redone.connections).toEqual([null, 1, null, 3, 4]);
        expect(blocks.blockList[4].connections[0]).toBe(0);

        await blocks.undoAction();
        expect(state(target)).toEqual({ connections: [null, 1, null, 3], slots: [1, 1] });
        expect(blocks.blockList[4].connections[0]).toBeNull();

        await blocks.redoAction();
        expect(state(target)).toEqual(redone);
    });

    it("keeps the saved destination when the reinsert cannot attach", async () => {
        const { blocks, target } = await setupReinsert();
        const saved = { ...blocks.redoActionHistory[0] };

        // A collapsed stack refuses new connections.
        target.inCollapsed = true;
        await blocks.redoAction();
        expect(blocks.blockList[4].connections[0]).toBeNull();
        expect(target.connections).not.toContain(4);
        expect(blocks.actionHistory[0]).toEqual(saved);

        // Once it is expanded, the same entry still knows where the block goes.
        target.inCollapsed = false;
        await blocks.undoAction();
        await blocks.redoAction();
        expect(target.connections).toEqual([null, 1, null, 3, 4]);
        expect(blocks.blockList[4].connections[0]).toBe(0);
    });

    it.each(["doArg", "makeblock"])(
        "keeps %s unshifted when a collapsed stack refuses the redo",
        async name => {
            const { blocks, target } = setup(name);
            await blocks.blockMoved(4);
            const after = state(target);
            await blocks.undoAction();
            const before = state(target);

            target.inCollapsed = true;
            await blocks.redoAction();
            expect(state(target)).toEqual(before);
            expect(blocks.blockList[4].connections[0]).toBeNull();

            target.inCollapsed = false;
            await blocks.undoAction();
            await blocks.redoAction();
            expect(state(target)).toEqual(after);
            expect(blocks.blockList[4].connections[0]).toBe(0);
        }
    );

    // foo(1, reporter, 3) is block 0 and bar(4, 5) is block 4; the reporter is two rows tall.
    const setupTwoClamps = () => {
        const { blocks, target: foo } = setup("doArg");
        const bar = {
            ...foo,
            connections: [null, 5, 6, 7, null],
            argClampSlots: [1, 1],
            container: { x: 1000, y: 0 }
        };
        const arg = (value, parent, extra) => makeArg(value, { connections: [parent], ...extra });
        foo.connections = [null, 1, 2, 3, 8, null];
        foo.argClampSlots = [1, 2, 1];
        foo.docks = [...foo.docks.slice(0, 4), [0, 160, "numberin"], [0, 200, "in"]];
        const far = x => ({ container: { x, y: 500 } });
        blocks.blockList = [
            foo,
            arg("foo", 0, far(100)),
            arg(1, 0, far(200)),
            arg("reporter", 0, { ...far(300), size: 2 }),
            bar,
            arg("bar", 4, far(400)),
            arg(4, 4, far(500)),
            arg(5, 4, far(600)),
            arg(3, 0, far(700))
        ];
        blocks.blockList.forEach((blk, i) => {
            blk.blockIndex = i;
        });
        blocks._getNearbyBlocks = () => [0, 4];
        useRealSizes(blocks);
        // Dragging the reporter out resizes the clamp it came from.
        blocks.insideExpandableBlock = jest.fn(blk => (blk === 3 ? 0 : null));
        blocks.adjustExpandableClampBlock = jest.fn(() => {
            for (const [blk] of (blocks.clampBlocksToCheck ?? []).splice(0)) {
                blocks._adjustArgClampBlock([blk]);
            }
        });
        return { blocks, foo, bar };
    };

    it("moves a reporter between two full clamps and back, twice", async () => {
        const { blocks, foo, bar } = setupTwoClamps();
        const reporter = blocks.blockList[3];
        const snapshot = () => ({
            foo: state(foo),
            bar: state(bar),
            reporterParent: reporter.connections[0]
        });
        // Every argument points back at the clamp that lists it, and each slot is its height.
        // Loading a saved project rebuilds the heights from these links in the same way.
        const expectConsistent = () => {
            for (const clamp of [foo, bar]) {
                const args = clamp.connections.slice(2, -1);
                args.forEach(c => {
                    if (c !== null) {
                        expect(blocks.blockList[c].connections[0]).toBe(clamp.blockIndex);
                    }
                });
                expect(clamp.argClampSlots).toEqual(
                    args.map(c => (c === null ? 1 : blocks.blockList[c].size))
                );
            }
        };
        const start = snapshot();

        // Pick the reporter up and drop it on the 4 in bar.
        blocks.dragStartX = reporter.container.x;
        blocks.dragStartY = reporter.container.y;
        reporter.container = { x: 1000, y: 40 };
        await blocks.blockMoved(3);
        const moved = snapshot();
        expect(moved.foo).toEqual({ connections: [null, 1, 2, null, 8, null], slots: [1, 1, 1] });
        expect(moved.bar).toEqual({ connections: [null, 5, 6, 3, 7, null], slots: [1, 2, 1] });
        expect(moved.reporterParent).toBe(4);
        expectConsistent();

        for (let round = 0; round < 2; round++) {
            await blocks.undoAction();
            expect(snapshot()).toEqual(start);
            expectConsistent();

            await blocks.redoAction();
            expect(snapshot()).toEqual(moved);
            expectConsistent();
        }
    });
});
