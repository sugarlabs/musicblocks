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

const { CallGraphWidget } = require("../CallGraphWidget.js");
const { CallGraphAnalyzer } = require("../CallGraphAnalyzer.js");
const { CallGraphLayout } = require("../CallGraphLayout.js");

global.CallGraphAnalyzer = CallGraphAnalyzer;
global.CallGraphLayout = CallGraphLayout;
global._ = msg => msg;

describe("CallGraphWidget", () => {
    let activity, widgetWin, body, frame, createdWidgets, pubsubHandlers;

    beforeEach(() => {
        createdWidgets = [];
        pubsubHandlers = new Map();
        global.pubsub = {
            on: jest.fn((event, fn) => {
                if (!pubsubHandlers.has(event)) {
                    pubsubHandlers.set(event, new Set());
                }
                pubsubHandlers.get(event).add(fn);
            }),
            off: jest.fn((event, fn) => {
                pubsubHandlers.get(event)?.delete(fn);
            }),
            emit: jest.fn((event, payload) => {
                for (const fn of pubsubHandlers.get(event) || []) {
                    fn(payload);
                }
            })
        };
        body = document.createElement("div");
        frame = document.createElement("div");

        widgetWin = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            addButton: jest.fn().mockImplementation(() => document.createElement("div")),
            onclose: null,
            onmaximize: null,
            getWidgetBody: jest.fn().mockReturnValue(body),
            getWidgetFrame: jest.fn().mockReturnValue(frame)
        };

        window.widgetWindows = {
            windowFor: jest.fn(widgetInstance => {
                if (widgetInstance) {
                    createdWidgets.push(widgetInstance);
                }
                return widgetWin;
            }),
            isOpen: jest.fn().mockReturnValue(false)
        };

        activity = {
            blocks: {
                blockList: [
                    { id: 0, name: "start", connections: [null, 1], trash: false },
                    {
                        id: 1,
                        name: "nameddo",
                        privateData: "melody",
                        connections: [0],
                        trash: false
                    },
                    {
                        id: 10,
                        name: "action",
                        connections: [null, 11, 12],
                        trash: false,
                        container: { x: 200, y: 150 }
                    },
                    { id: 11, name: "text", value: "melody", connections: [10], trash: false },
                    { id: 12, name: "forward", connections: [10], trash: false }
                ]
            },
            blocksContainer: { x: 0, y: 0 },
            canvas: { width: 800, height: 600 },
            refreshCanvas: jest.fn(),
            stage: { update: jest.fn() }
        };

        // Add highlight methods to mock blocks
        for (const blk of activity.blocks.blockList) {
            blk.highlight = jest.fn();
            blk.unhighlight = jest.fn();
        }
    });

    afterEach(() => {
        while (createdWidgets.length > 0) {
            createdWidgets.pop().destroy();
        }
        jest.useRealTimers();
    });

    test("initializes window, toolbar controls, and renders nodes", () => {
        const widget = new CallGraphWidget(activity);
        expect(widget.isOpen).toBe(true);
        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(widget, "Code Map", "code map");
        expect(widgetWin.addButton).toHaveBeenCalledTimes(2); // Reload, Fit to view

        // Check header bar and search
        expect(widget.searchInput).toBeDefined();
        expect(widget.summaryBadge).toBeDefined();
        expect(widget.summaryBadge.textContent).toContain("1 Action");
        expect(widget.summaryBadge.textContent).toContain("1 Call");

        // Check SVG nodes
        const nodes = widget.graphRoot.querySelectorAll(".codemap-node");
        expect(nodes.length).toBe(2); // Start + melody
    });

    test("renders empty state message when workspace contains no actions or starts", () => {
        activity.blocks.blockList = [];
        const widget = new CallGraphWidget(activity);
        const emptyText = widget.graphRoot.querySelector(".codemap-empty-text");
        expect(emptyText).not.toBeNull();
        expect(emptyText.textContent).toContain("No action definitions");
    });

    test("displays warning badge in summary when recursion exists", () => {
        // Create direct recursion A -> A
        activity.blocks.blockList = [
            { id: 10, name: "action", connections: [null, 11, 12], trash: false },
            { id: 11, name: "text", value: "loop", connections: [10], trash: false },
            { id: 12, name: "nameddo", privateData: "loop", connections: [10], trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        expect(widget.summaryBadge.textContent).toContain("Recursive");
        expect(widget.summaryBadge.className).toContain("codemap-summary-warning");

        const recNode = widget.graphRoot.querySelector(".codemap-node-recursive");
        expect(recNode).not.toBeNull();
    });

    describe("repeated calls", () => {
        beforeEach(() => {
            // jsdom doesn't implement SVG path geometry.
            SVGElement.prototype.getTotalLength = () => 100;
            SVGElement.prototype.getPointAtLength = distance => ({ x: 200, y: 82 + distance });
        });

        afterEach(() => {
            delete SVGElement.prototype.getTotalLength;
            delete SVGElement.prototype.getPointAtLength;
        });

        test("moves the count to the new caller on refresh without changing totals", () => {
            const blocks = [
                { id: 0, name: "start", connections: [null, 1] },
                { id: 1, name: "nameddo", privateData: "step", connections: [0, 2] },
                { id: 2, name: "do", connections: [1, 3, null] },
                { id: 3, name: "text", value: "step", connections: [2] },
                { id: 4, name: "start", connections: [null, 5] },
                { id: 5, name: "nameddo", privateData: "step", connections: [4, null] },
                { id: 6, name: "action", connections: [null, 7, 8] },
                { id: 7, name: "text", value: "step", connections: [6] },
                { id: 8, name: "forward", connections: [6, null] }
            ];
            activity.blocks.blockList = blocks;
            const widget = new CallGraphWidget(activity);
            const checkCounts = caller => {
                const root = widget.graphRoot;
                expect(widget.currentAnalysis.edges).toHaveLength(3);
                expect(widget.summaryBadge.textContent).toContain("3 Calls");
                expect(root.querySelector(".codemap-badge-text").textContent).toBe("3");
                expect(root.querySelectorAll(".codemap-edge")).toHaveLength(2);
                expect(root.querySelectorAll(".codemap-edge-count")).toHaveLength(1);
                expect(root.querySelector(".codemap-edge-count").textContent).toBe("×2");
                const repeated = widget.currentLayout.routedEdges.find(e => e.calls.length === 2);
                expect(repeated.source).toBe(caller);
                expect(repeated.calls.map(c => c.callType)).toEqual(["nameddo", "do"]);
                const path = root.querySelector(".codemap-edge[aria-label]");
                expect(path.getAttribute("aria-label")).toBe(`${caller} → action:step: 2 Calls`);
                expect(path.querySelector("title").textContent).toContain("nameddo, do");
            };
            checkCounts("start:0");
            blocks[1].connections[1] = null;
            blocks[5].connections[1] = 2;
            blocks[2].connections[0] = 5;
            widget.refresh();
            checkCounts("start:4");

            blocks[5].connections[1] = null;
            widget.refresh();
            expect(widget.graphRoot.querySelector(".codemap-edge-count")).toBeNull();
            expect(widget.summaryBadge.textContent).toContain("2 Calls");
        });

        test("shifts the label along the path when a card covers its midpoint", () => {
            const widget = new CallGraphWidget(activity);
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            const card = { x: 200, y: 132, width: 140, height: 24 };
            const badge = widget._edgeCountBadge(path, 12, [card]);
            expect(badge.getAttribute("transform")).toBe("translate(200,102)");
            expect(badge.textContent).toBe("×12");
        });

        test("keeps a repeated self-call recursive and labels it once", () => {
            activity.blocks.blockList = [
                { id: 0, name: "action", connections: [null, 1, 2] },
                { id: 1, name: "text", value: "loop", connections: [0] },
                { id: 2, name: "nameddo", privateData: "loop", connections: [0, 3] },
                { id: 3, name: "nameddo", privateData: "loop", connections: [2, null] }
            ];
            const widget = new CallGraphWidget(activity);
            expect(widget.graphRoot.querySelectorAll(".codemap-edge-recursive")).toHaveLength(1);
            expect(widget.graphRoot.querySelector(".codemap-edge-count").textContent).toBe("×2");
            expect(widget.summaryBadge.textContent).toContain("1 Recursive");
        });
    });

    test("filters nodes dynamically by search text", () => {
        activity.blocks.blockList = [
            { id: 10, name: "action", connections: [null, 11, 12], trash: false },
            { id: 11, name: "text", value: "chorus", connections: [10], trash: false },
            { id: 12, name: "forward", connections: [10], trash: false },
            { id: 20, name: "action", connections: [null, 21, 22], trash: false },
            { id: 21, name: "text", value: "verse", connections: [20], trash: false },
            { id: 22, name: "forward", connections: [20], trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        widget.searchInput.value = "chor";
        widget.searchInput.dispatchEvent(new Event("input"));

        const chorusEl = widget.graphRoot.querySelector("[data-node-id='action:chorus']");
        const verseEl = widget.graphRoot.querySelector("[data-node-id='action:verse']");

        expect(chorusEl.classList.contains("codemap-node-dimmed")).toBe(false);
        expect(verseEl.classList.contains("codemap-node-dimmed")).toBe(true);
    });

    test("focuses action block in workspace on node click", () => {
        jest.useFakeTimers();
        const widget = new CallGraphWidget(activity);
        const actionNode = widget.currentLayout.positionedNodes.find(n => n.id === "action:melody");

        const success = widget.focusNode(actionNode);
        expect(success).toBe(true);

        const targetBlock = activity.blocks.blockList.find(b => b.id === 10);
        // Canvas width 800, targetBlock.x 200 -> blocksContainer.x = 400 - 200 = 200
        expect(activity.blocksContainer.x).toBe(200);
        // Canvas height 600, targetBlock.y 150 -> blocksContainer.y = 300 - 150 = 150
        expect(activity.blocksContainer.y).toBe(150);

        expect(targetBlock.highlight).toHaveBeenCalled();
        expect(activity.refreshCanvas).toHaveBeenCalled();

        // Advance timer for unhighlight
        jest.advanceTimersByTime(1500);
        expect(targetBlock.unhighlight).toHaveBeenCalled();
        jest.useRealTimers();
    });

    test("triggers node focus on Enter and Space keydown", () => {
        const widget = new CallGraphWidget(activity);
        const nodeEl = widget.graphRoot.querySelector(".codemap-node-action");
        const focusSpy = jest.spyOn(widget, "focusNode");

        nodeEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        expect(focusSpy).toHaveBeenCalledTimes(1);

        nodeEl.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
        expect(focusSpy).toHaveBeenCalledTimes(2);
    });

    test("fitToView updates SVG transform based on bounding box", () => {
        const widget = new CallGraphWidget(activity);
        widget.fitToView();
        expect(widget.transform.scale).toBeGreaterThan(0);
        expect(widget.graphRoot.getAttribute("transform")).toContain("scale(");
    });

    test("handles pan and zoom interactions", () => {
        const widget = new CallGraphWidget(activity);
        const initialScale = widget.transform.scale;

        // Zoom via wheel
        widget.viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true }));
        expect(widget.transform.scale).toBeGreaterThan(initialScale);

        // Guard against invalid scale in wheel zoom
        widget.transform.scale = 0;
        widget.viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true }));
        expect(widget.transform.scale).toBe(0);
        widget.transform.scale = initialScale;

        // Drag to pan
        const dragStartX = widget.transform.x;
        const dragStartY = widget.transform.y;
        const dragStartScale = widget.transform.scale;
        const transformBeforeDrag = widget.graphRoot.getAttribute("transform");

        widget.svg.dispatchEvent(
            new MouseEvent("mousedown", { clientX: 100, clientY: 100, bubbles: true })
        );
        expect(widget.isPanning).toBe(true);
        expect(widget.svg.style.cursor).toBe("grabbing");

        window.dispatchEvent(
            new MouseEvent("mousemove", { clientX: 150, clientY: 120, bubbles: true })
        );
        window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

        expect(widget.isPanning).toBe(false);
        expect(widget.svg.style.cursor).toBe("grab");
        expect(widget.transform.x).toBe(dragStartX + 50);
        expect(widget.transform.y).toBe(dragStartY + 20);
        expect(widget.transform.scale).toBe(dragStartScale);
        expect(widget.graphRoot.getAttribute("transform")).not.toBe(transformBeforeDrag);
        expect(widget.graphRoot.getAttribute("transform")).toBe(
            `translate(${dragStartX + 50}, ${dragStartY + 20}) scale(${dragStartScale})`
        );

        // Touch drag to pan
        const touchStartX = widget.transform.x;
        const touchStartY = widget.transform.y;
        const touchStartEvt = new Event("touchstart", { bubbles: true });
        touchStartEvt.touches = [{ clientX: 50, clientY: 60 }];
        widget.svg.dispatchEvent(touchStartEvt);
        expect(widget.isPanning).toBe(true);

        const touchMoveEvt = new Event("touchmove", { bubbles: true, cancelable: true });
        touchMoveEvt.touches = [{ clientX: 80, clientY: 85 }];
        window.dispatchEvent(touchMoveEvt);
        window.dispatchEvent(new Event("touchend", { bubbles: true }));
        expect(widget.isPanning).toBe(false);
        expect(widget.transform.x).toBe(touchStartX + 30);
        expect(widget.transform.y).toBe(touchStartY + 25);
    });

    test("manages activity.isInputON and stops keydown propagation on search input", () => {
        activity.isInputON = false;
        const widget = new CallGraphWidget(activity);

        widget.searchInput.dispatchEvent(new FocusEvent("focus"));
        expect(activity.isInputON).toBe(true);

        const keySpy = jest.fn();
        window.addEventListener("keydown", keySpy);
        try {
            widget.searchInput.dispatchEvent(
                new KeyboardEvent("keydown", { key: "r", bubbles: true })
            );
            expect(keySpy).not.toHaveBeenCalled();
        } finally {
            window.removeEventListener("keydown", keySpy);
        }

        // Destroy while focused resets isInputON cleanly
        widget.destroy();
        expect(activity.isInputON).toBe(false);

        // Unrelated widget focus is preserved if search did not own focus
        const widget2 = new CallGraphWidget(activity);
        activity.isInputON = true;
        widget2.searchInput.dispatchEvent(new FocusEvent("focus"));
        widget2.searchInput.dispatchEvent(new FocusEvent("blur"));
        expect(activity.isInputON).toBe(false);
        activity.isInputON = true;
        widget2.destroy();
        expect(activity.isInputON).toBe(true);
    });

    test("preserves activity.isInputON on blur and destroy when another lock or editable element is active", () => {
        const previousWidgetWindows = window.widgetWindows;
        const otherInput = document.createElement("textarea");
        document.body.appendChild(otherInput);
        try {
            // Case 1: another lock-owning widget window is active
            window.widgetWindows = {
                ...previousWidgetWindows,
                hasActiveInputLock: jest.fn(() => true),
                isEditableElement: jest.fn(() => false)
            };
            activity.isInputON = true;
            const widget = new CallGraphWidget(activity);
            widget.searchInput.dispatchEvent(new FocusEvent("focus"));
            widget.searchInput.dispatchEvent(new FocusEvent("blur"));
            expect(window.widgetWindows.hasActiveInputLock).toHaveBeenCalledWith(
                widget.widgetWindow
            );
            expect(activity.isInputON).toBe(true);

            widget.searchInput.dispatchEvent(new FocusEvent("focus"));
            widget.destroy();
            expect(activity.isInputON).toBe(true);

            // Case 2: focus moves straight into another editable element (relatedTarget)
            window.widgetWindows = {
                ...previousWidgetWindows,
                hasActiveInputLock: jest.fn(() => false),
                isEditableElement: jest.fn(el => el === otherInput)
            };
            const widget2 = new CallGraphWidget(activity);
            activity.isInputON = false;
            widget2.searchInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);
            widget2.searchInput.dispatchEvent(
                new FocusEvent("blur", { relatedTarget: otherInput })
            );
            expect(activity.isInputON).toBe(true);

            // Case 3: destroy while external editable element holds focus preserves lock
            otherInput.focus();
            widget2.searchInput.dispatchEvent(new FocusEvent("focus"));
            widget2.destroy();
            expect(activity.isInputON).toBe(true);

            // Case 4: blur to non-editable element with no other lock releases isInputON
            document.body.focus();
            const widget3 = new CallGraphWidget(activity);
            widget3.searchInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);
            widget3.searchInput.dispatchEvent(
                new FocusEvent("blur", { relatedTarget: document.body })
            );
            expect(activity.isInputON).toBe(false);

            // Case 5: blur -> external editable (fallback tracking) -> body releases isInputON
            widget3.searchInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);
            widget3.searchInput.dispatchEvent(
                new FocusEvent("blur", { relatedTarget: otherInput })
            );
            expect(activity.isInputON).toBe(true);
            otherInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
            expect(activity.isInputON).toBe(false);
            widget3.destroy();
        } finally {
            otherInput.remove();
            window.widgetWindows = previousWidgetWindows;
        }
    });

    test("reconciles isInputON across Code Map -> BPM/AI textarea -> canvas and null relatedTarget -> second widget", () => {
        const previousWidgetWindows = window.widgetWindows;
        const prevDocById = global.docById;
        const prevMakeAccessible = global.makeKeyboardAccessible;
        global.docById = id => document.getElementById(id);
        global.makeKeyboardAccessible = require("../../utils/dom-helpers").makeKeyboardAccessible;

        const floatingWindows = document.createElement("div");
        floatingWindows.id = "floatingWindows";
        const bpmInput = document.createElement("input");
        bpmInput.type = "text";
        const aiTextarea = document.createElement("textarea");
        const secondWidgetInput = document.createElement("input");
        secondWidgetInput.type = "search";
        document.body.append(floatingWindows, bpmInput, aiTextarea, secondWidgetInput);

        require("../widgetWindows.js");
        const origWindowFor = window.widgetWindows.windowFor;
        window.widgetWindows.openWindows = {};
        window.widgetWindows.windowFor = jest.fn(() => widgetWin);

        try {
            const widget = new CallGraphWidget(activity);
            secondWidgetInput.addEventListener("focus", () => {
                activity.isInputON = true;
            });

            // 1. Code Map search -> Tempo BPM input -> AI textarea -> canvas click away
            widget.searchInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);

            bpmInput.focus();
            widget.searchInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: bpmInput }));
            expect(activity.isInputON).toBe(true);

            aiTextarea.focus();
            bpmInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: aiTextarea }));
            expect(activity.isInputON).toBe(true);

            document.body.focus();
            aiTextarea.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
            expect(activity.isInputON).toBe(false);

            // 2. Blur with null relatedTarget: preserves if activeElement moved to editable,
            // or clears cleanly to body and re-enables lock when focusing another widget input.
            widget.searchInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);
            bpmInput.focus();
            widget.searchInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: null }));
            expect(activity.isInputON).toBe(true);

            document.body.focus();
            bpmInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: null }));
            expect(activity.isInputON).toBe(false);

            secondWidgetInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);
            widget.destroy();

            // 3. Code Map search -> AI text field -> close Code Map -> blur AI field to canvas
            const widget2 = new CallGraphWidget(activity);
            activity.isInputON = false;
            widget2.searchInput.dispatchEvent(new FocusEvent("focus"));
            expect(activity.isInputON).toBe(true);

            aiTextarea.focus();
            widget2.searchInput.dispatchEvent(
                new FocusEvent("blur", { relatedTarget: aiTextarea })
            );
            expect(activity.isInputON).toBe(true);

            // Closing Code Map while AI text field is focused must preserve lock
            widget2.destroy();
            expect(activity.isInputON).toBe(true);

            // Blurring the AI text field back to the canvas must still release lock
            aiTextarea.blur();
            aiTextarea.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
            expect(activity.isInputON).toBe(false);
        } finally {
            window.widgetWindows.windowFor = origWindowFor;
            window.widgetWindows = previousWidgetWindows;
            global.docById = prevDocById;
            global.makeKeyboardAccessible = prevMakeAccessible;
            floatingWindows.remove();
            bpmInput.remove();
            aiTextarea.remove();
            secondWidgetInput.remove();
        }
    });

    test("destroy removes listeners and cleans up references", () => {
        const widget = new CallGraphWidget(activity);
        activity.codeMapWidget = widget;

        // Start a pan before destroying so mousemove would mutate transform if still bound
        widget.svg.dispatchEvent(
            new MouseEvent("mousedown", { clientX: 100, clientY: 100, bubbles: true })
        );
        expect(widget.isPanning).toBe(true);

        const transformBeforeDestroy = { ...widget.transform };
        const attrBeforeDestroy = widget.graphRoot.getAttribute("transform");

        widget.destroy();
        expect(widget.isOpen).toBe(false);
        expect(widgetWin.destroy).toHaveBeenCalled();
        expect(activity.codeMapWidget).toBeNull();

        window.dispatchEvent(
            new MouseEvent("mousemove", { clientX: 240, clientY: 190, bubbles: true })
        );
        widget.viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: -120, bubbles: true }));

        expect(widget.transform).toEqual(transformBeforeDestroy);
        expect(widget.graphRoot.getAttribute("transform")).toBe(attrBeforeDestroy);
    });

    test("focusNode handles null, missing block, or trashed block safely", () => {
        const widget = new CallGraphWidget(activity);
        expect(widget.focusNode(null)).toBe(false);
        expect(widget.focusNode({})).toBe(false);
        expect(widget.focusNode({ blockId: 9999 })).toBe(false);

        // Trashed block
        activity.blocks.blockList.push({ id: 50, name: "action", trash: true });
        expect(widget.focusNode({ blockId: 50 })).toBe(false);
    });

    test("focusNode resolves live Block instances by blockIndex without explicit id", () => {
        const widget = new CallGraphWidget(activity);
        const liveBlock = {
            blockIndex: 4,
            name: "action",
            trash: false,
            container: { x: 350, y: 220 },
            highlight: jest.fn(),
            unhighlight: jest.fn()
        };
        // live Block instances in workspace do not have an .id property
        activity.blocks.blockList[4] = liveBlock;

        const mockNodeEl = document.createElement("g");
        mockNodeEl.className = "codemap-node";
        mockNodeEl.dataset.nodeId = "node-4";
        widget.graphRoot.appendChild(mockNodeEl);

        const success = widget.focusNode({ id: "node-4", blockId: 4 });
        expect(success).toBe(true);
        expect(mockNodeEl.classList.contains("codemap-node-selected")).toBe(true);
        expect(activity.blocksContainer.x).toBe(Math.round(800 / 2 - 350));
        expect(activity.blocksContainer.y).toBe(Math.round(600 / 2 - 220));
        expect(liveBlock.highlight).toHaveBeenCalled();
    });

    test("fitToView allows scales below 0.2 for large graphs and wheel zoom supports lower fit scale", () => {
        const widget = new CallGraphWidget(activity);
        widget.currentLayout = {
            bounds: { minX: 0, minY: 0, maxX: 4000, maxY: 3000, width: 4000, height: 3000 }
        };
        widget.viewport.getBoundingClientRect = () => ({
            width: 450,
            height: 300,
            left: 0,
            top: 0
        });

        widget.fitToView();
        // (300 - 40) / 3000 = 260 / 3000 = 0.08666... (< 0.2)
        expect(widget.transform.scale).toBeLessThan(0.2);
        expect(widget.transform.scale).toBeGreaterThanOrEqual(0.05);

        const currentScale = widget.transform.scale;
        // Wheel zoom out should decrease scale below 0.2 without being clamped to 0.2
        widget.viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true }));
        expect(widget.transform.scale).toBeLessThan(currentScale);
        expect(widget.transform.scale).toBeGreaterThanOrEqual(0.05);
    });

    test("wires window buttons: reload, fit to view, and onclose callback", () => {
        let reloadCb, fitCb;
        widgetWin.addButton = jest.fn().mockImplementation((icon, size, title) => {
            const btn = { onclick: null };
            if (icon === "reload.svg") reloadCb = btn;
            if (icon === "icon-expand.svg") fitCb = btn;
            return btn;
        });

        const widget = new CallGraphWidget(activity);
        const refreshSpy = jest.spyOn(widget, "refresh");
        const fitSpy = jest.spyOn(widget, "fitToView");
        const destroySpy = jest.spyOn(widget, "destroy");

        reloadCb.onclick();
        expect(refreshSpy).toHaveBeenCalled();

        fitCb.onclick();
        expect(fitSpy).toHaveBeenCalled();

        widgetWin.onclose();
        expect(destroySpy).toHaveBeenCalled();
    });

    test("handles mousedown on node without starting pan, and direct node click", () => {
        const widget = new CallGraphWidget(activity);
        const nodeG = widget.graphRoot.querySelector(".codemap-node");
        const focusSpy = jest.spyOn(widget, "focusNode");

        // Click directly on node element
        nodeG.onclick();
        expect(focusSpy).toHaveBeenCalled();

        // Mousedown on node target should not start pan
        const evt = new MouseEvent("mousedown", { bubbles: true });
        Object.defineProperty(evt, "target", { value: nodeG });
        widget.svg.dispatchEvent(evt);
        expect(widget.isPanning).toBe(false);
    });

    test("renders badges and icons for missing calls, dynamic calls, and multiple callers", () => {
        activity.blocks.blockList = [
            { id: 1, name: "start", connections: [null, 2], trash: false },
            { id: 2, name: "nameddo", privateData: "ghost", connections: [1], trash: false },
            { id: 3, name: "start", connections: [null, 4], trash: false },
            { id: 4, name: "nameddo", privateData: "ghost", connections: [3], trash: false },
            { id: 5, name: "start", connections: [null, 6], trash: false },
            { id: 6, name: "do", connections: [5, 7], trash: false },
            { id: 7, name: "box", value: 123, trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        expect(widget.summaryBadge.textContent).toContain("Missing");

        const missingNode = widget.graphRoot.querySelector(".codemap-node-missing");
        expect(missingNode).not.toBeNull();
        expect(missingNode.textContent).toContain("?");

        const dynamicNode = widget.graphRoot.querySelector(".codemap-node-dynamic");
        expect(dynamicNode).not.toBeNull();
        expect(dynamicNode.textContent).toContain("~");

        // Called by count badge when calledByCount > 1
        const badgeBg = widget.graphRoot.querySelector(".codemap-badge-bg");
        const badgeText = widget.graphRoot.querySelector(".codemap-badge-text");
        expect(badgeBg).not.toBeNull();
        expect(badgeText).not.toBeNull();
        expect(badgeText.textContent).toBe("2");
    });

    test("refreshes stage via activity.stage.update fallback when refreshCanvas is absent", () => {
        delete activity.refreshCanvas;
        const widget = new CallGraphWidget(activity);
        const targetNode = widget.currentLayout.positionedNodes.find(n => n.id === "action:melody");
        const success = widget.focusNode(targetNode);
        expect(success).toBe(true);
        expect(activity.stage.update).toHaveBeenCalled();
    });

    test("handles missing dependencies gracefully and guards against null layout or graphRoot", () => {
        const origDebugLog = global.debugLog;
        global.debugLog = jest.fn();
        const widget = new CallGraphWidget(activity);

        const origAnalyzer = global.CallGraphAnalyzer;
        delete global.CallGraphAnalyzer;
        jest.isolateModules(() => {
            jest.doMock("../CallGraphAnalyzer.js", () => ({ CallGraphAnalyzer: null }));
            const { CallGraphWidget: ModWidget } = require("../CallGraphWidget.js");
            const w = new ModWidget(activity);
            w.refresh();
            expect(global.debugLog).toHaveBeenCalledWith("Code Map dependencies not loaded.");
        });
        global.CallGraphAnalyzer = origAnalyzer;
        global.debugLog = origDebugLog;

        // Calling fitToView with null currentLayout
        widget.currentLayout = null;
        widget.fitToView();

        // Calling _applyFilter when graphRoot is null
        widget.graphRoot = null;
        widget._applyFilter();

        // Calling _updateSummary when summaryBadge is null
        widget.summaryBadge = null;
        widget._updateSummary({}, []);
    });

    test("triggers fitToView on window maximize", () => {
        jest.useFakeTimers();
        const widget = new CallGraphWidget(activity);
        const fitSpy = jest.spyOn(widget, "fitToView");

        widgetWin.onmaximize();
        jest.advanceTimersByTime(150);
        expect(fitSpy).toHaveBeenCalled();
        jest.useRealTimers();
    });

    test("exercises AMD define branch when define is available", () => {
        const origDefine = global.define;
        let registeredFactory;
        global.define = jest.fn(factory => {
            registeredFactory = factory;
        });
        global.define.amd = true;

        jest.isolateModules(() => {
            require("../CallGraphWidget.js");
        });

        expect(global.define).toHaveBeenCalled();
        if (registeredFactory) {
            const exported = registeredFactory();
            expect(exported.CallGraphWidget).toBeDefined();
        }
        global.define = origDefine;
    });

    test("applies .codemap-node-selected to rendered SVG nodes and handles special characters in IDs", () => {
        activity.blocks.blockList = [
            {
                id: 0,
                name: "start",
                connections: [null, 1],
                trash: false,
                container: { x: 50, y: 60 }
            },
            {
                id: 1,
                name: "nameddo",
                privateData: 'riff"quote',
                connections: [0],
                trash: false
            },
            {
                id: 10,
                name: "action",
                connections: [null, 11, null],
                trash: false,
                container: { x: 200, y: 150 }
            },
            { id: 11, name: "text", value: 'riff"quote', connections: [10], trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        const startEl = widget.graphRoot.querySelector(".codemap-node-start");
        const actionEl = widget.graphRoot.querySelector(".codemap-node-action");
        const actionNode = widget.currentLayout.positionedNodes.find(
            n => n.id === 'action:riff"quote'
        );
        const startNode = widget.currentLayout.positionedNodes.find(n => n.id === "start:0");

        expect(widget.focusNode(startNode)).toBe(true);
        expect(startEl.classList.contains("codemap-node-selected")).toBe(true);
        expect(actionEl.classList.contains("codemap-node-selected")).toBe(false);

        expect(widget.focusNode(actionNode)).toBe(true);
        expect(startEl.classList.contains("codemap-node-selected")).toBe(false);
        expect(actionEl.classList.contains("codemap-node-selected")).toBe(true);
    });

    test("synchronizes CSS theme custom properties from MusicBlocks paletteColors and computes contrast", () => {
        expect(CallGraphWidget._getContrastTextColor(null)).toBe("#1f2937");
        expect(CallGraphWidget._getContrastTextColor("not-a-color")).toBe("#1f2937");
        expect(CallGraphWidget._getContrastTextColor("#fc0")).toBe("#1f2937");
        expect(CallGraphWidget._getContrastTextColor("#FFFF00", true)).toBe("#000000");
        expect(CallGraphWidget._getContrastTextColor("#00838F")).toBe("#ffffff");

        window.platformColor = {
            paletteColors: {
                action: ["#FF8F00", "#FF6F00", "#FF6F00", "#FFE082"],
                drum: ["#00838F", "#005662", "#005662", "#4DD0E1"],
                widgets: ["#2E7D32", "#1B5E20", "#1B5E20", "#81C784"]
            }
        };

        try {
            const widget = new CallGraphWidget(activity);
            expect(widget.svg.style.getPropertyValue("--codemap-start-fill")).toBe("#FF8F00");
            expect(widget.svg.style.getPropertyValue("--codemap-start-stroke")).toBe("#FF6F00");
            expect(widget.svg.style.getPropertyValue("--codemap-action-fill")).toBe("#FF8F00");
            expect(widget.svg.style.getPropertyValue("--codemap-drum-fill")).toBe("#00838F");
            expect(widget.svg.style.getPropertyValue("--codemap-drum-text")).toBe("#ffffff");
            expect(widget.svg.style.getPropertyValue("--codemap-widgets-fill")).toBe("#2E7D32");
            expect(widget.svg.style.getPropertyValue("--codemap-widgets-text")).toBe("#ffffff");

            // Fallback path via PALETTEFILLCOLORS / PALETTESTROKECOLORS
            delete window.platformColor;
            global.PALETTEFILLCOLORS = { action: "#F3C800", drum: "#3EDCDD", widgets: "#7CD622" };
            global.PALETTESTROKECOLORS = {
                action: "#DAAF30",
                drum: "#1DBCBD",
                widgets: "#57AD02"
            };
            document.body.classList.add("highcontrast");
            widget._syncThemeColors();
            expect(widget.svg.style.getPropertyValue("--codemap-start-fill")).toBe("#F3C800");
            expect(widget.svg.style.getPropertyValue("--codemap-start-text")).toBe("#000000");

            // Null-guard check when svg is absent
            widget.svg = null;
            expect(() => widget._syncThemeColors()).not.toThrow();
        } finally {
            document.body.classList.remove("highcontrast");
            delete window.platformColor;
            delete global.PALETTEFILLCOLORS;
            delete global.PALETTESTROKECOLORS;
        }
    });

    test("renders root category classes, localized tooltips, and preserves action class on recursive nodes", () => {
        activity.blocks.blockList = [
            { id: 0, name: "start", connections: [null, 1], trash: false },
            { id: 1, name: "setdrum", connections: [0, null, null, 2], trash: false },
            { id: 2, name: "nameddo", privateData: "beatA", connections: [1], trash: false },
            { id: 3, name: "status", connections: [null, null], trash: false },
            { id: 4, name: "oscilloscope", connections: [null, null], trash: false },
            { id: 5, name: "start", connections: [null, 6], trash: false },
            { id: 6, name: "nameddo", privateData: "missingOne", connections: [5], trash: false },
            { id: 10, name: "action", connections: [null, 11, 12], trash: false },
            { id: 11, name: "text", value: "beatA", connections: [10], trash: false },
            { id: 12, name: "nameddo", privateData: "beatA", connections: [10], trash: false },
            { id: 20, name: "action", connections: [null, 21, 22], trash: false },
            { id: 21, name: "text", value: "beatB", connections: [20], trash: false },
            { id: 22, name: "nameddo", privateData: "beatB", connections: [20], trash: false },
            { id: 23, name: "nameddo", privateData: "missingTwo", connections: [22], trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        expect(widget.graphRoot.querySelector(".codemap-node-root-drum")).not.toBeNull();
        expect(widget.graphRoot.querySelector(".codemap-node-root-status")).not.toBeNull();
        expect(widget.graphRoot.querySelector(".codemap-node-root-oscilloscope")).not.toBeNull();

        const recNode = widget.graphRoot.querySelector(".codemap-node-recursive");
        expect(recNode.classList.contains("codemap-node-action")).toBe(true);
        expect(recNode.querySelector("title").textContent).toContain("Action, Recursive");

        const missingNode = widget.graphRoot.querySelector(".codemap-node-missing");
        expect(missingNode.querySelector("title").textContent).toContain(
            "No definition block in workspace"
        );

        expect(widget.summaryBadge.textContent).toContain("2 Actions");
        expect(widget.summaryBadge.textContent).toContain("2 Recursive");
        expect(widget._getNodeTypeLabel({ type: "customType" })).toBe("customType");
    });

    test("reapplies filter on refresh, updates theme colors without resetting viewport, and truncates long labels", () => {
        activity.blocks.blockList = [
            { id: 10, name: "action", connections: [null, 11, 12], trash: false },
            {
                id: 11,
                name: "text",
                value: "extremelyLongActionNameThatShouldTruncateCleanly",
                connections: [10],
                trash: false
            },
            { id: 12, name: "forward", connections: [10], trash: false },
            { id: 20, name: "action", connections: [null, 21, 22], trash: false },
            { id: 21, name: "text", value: "verseSection", connections: [20], trash: false },
            { id: 22, name: "forward", connections: [20], trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        const longEl = widget.graphRoot.querySelector(
            "[data-node-id='action:extremelyLongActionNameThatShouldTruncateCleanly']"
        );
        const svgText = longEl.querySelector(".codemap-node-text").textContent;
        expect(svgText.endsWith("…")).toBe(true);
        expect(longEl.querySelector("title").textContent).toContain(
            "extremelyLongActionNameThatShouldTruncateCleanly"
        );
        expect(longEl.getAttribute("aria-label")).toContain(
            "extremelyLongActionNameThatShouldTruncateCleanly"
        );

        // Active filter persists across refresh()
        widget.searchInput.value = "extreme";
        widget.searchInput.dispatchEvent(new Event("input"));
        widget.refresh();

        const verseAfterRefresh = widget.graphRoot.querySelector(
            "[data-node-id='action:verseSection']"
        );
        const longAfterRefresh = widget.graphRoot.querySelector(
            "[data-node-id='action:extremelyLongActionNameThatShouldTruncateCleanly']"
        );
        expect(verseAfterRefresh.classList.contains("codemap-node-dimmed")).toBe(true);
        expect(longAfterRefresh.classList.contains("codemap-node-dimmed")).toBe(false);

        // refreshThemeColors preserves custom viewport transform and rendered SVG transform
        widget.transform = { x: 77, y: -33, scale: 0.85 };
        widget._updateTransform();
        expect(widget.graphRoot.getAttribute("transform")).toBe("translate(77, -33) scale(0.85)");
        window.platformColor = {
            paletteColors: {
                action: ["#FF8F00", "#FF6F00", "#FF6F00", "#FFE082"],
                drum: ["#00838F", "#005662", "#005662", "#4DD0E1"],
                widgets: ["#2E7D32", "#1B5E20", "#1B5E20", "#81C784"]
            }
        };
        try {
            widget.refreshThemeColors();
            expect(widget.svg.style.getPropertyValue("--codemap-start-fill")).toBe("#FF8F00");
            expect(widget.svg.style.getPropertyValue("--codemap-action-fill")).toBe("#FF8F00");
            expect(widget.transform).toEqual({ x: 77, y: -33, scale: 0.85 });
            expect(widget.graphRoot.getAttribute("transform")).toBe(
                "translate(77, -33) scale(0.85)"
            );
        } finally {
            delete window.platformColor;
        }

        // Control action attributes are stamped on window toolbar buttons
        const refreshBtn = widgetWin.addButton.mock.results[0].value;
        const fitBtn = widgetWin.addButton.mock.results[1].value;
        expect(refreshBtn.dataset.codemapAction).toBe("refresh");
        expect(fitBtn.dataset.codemapAction).toBe("fit");
    });

    test("stops keyboard propagation for Enter/Space and manages highlight & maximize timers safely", () => {
        jest.useFakeTimers();
        const parentHost = document.createElement("div");
        const parentKeyHandler = jest.fn();
        parentHost.addEventListener("keydown", parentKeyHandler);
        parentHost.appendChild(body);
        document.body.appendChild(parentHost);

        try {
            const widget = new CallGraphWidget(activity);
            const nodeEl = widget.graphRoot.querySelector(".codemap-node-action");

            nodeEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            nodeEl.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
            expect(parentKeyHandler).not.toHaveBeenCalled();

            nodeEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            expect(parentKeyHandler).toHaveBeenCalledTimes(1);

            const actionNode = widget.currentLayout.positionedNodes.find(
                n => n.id === "action:melody"
            );
            const targetBlock = activity.blocks.blockList.find(b => b.id === 10);
            targetBlock.unhighlight.mockClear();

            // Re-clicking same node at 1000ms replaces first highlight timer
            widget.focusNode(actionNode);
            jest.advanceTimersByTime(1000);
            expect(targetBlock.unhighlight).not.toHaveBeenCalled();

            widget.focusNode(actionNode);
            jest.advanceTimersByTime(600);
            expect(targetBlock.unhighlight).not.toHaveBeenCalled();

            jest.advanceTimersByTime(900);
            expect(targetBlock.unhighlight).toHaveBeenCalledTimes(1);

            // Re-focus and trigger maximize, then destroy before timers expire
            targetBlock.unhighlight.mockClear();
            const fitSpy = jest.spyOn(widget, "fitToView");
            widget.focusNode(actionNode);
            widgetWin.onmaximize();
            widgetWin.onmaximize();
            widget.destroy();

            expect(targetBlock.unhighlight).toHaveBeenCalledTimes(1);
            jest.advanceTimersByTime(2000);
            expect(fitSpy).not.toHaveBeenCalled();
            expect(targetBlock.unhighlight).toHaveBeenCalledTimes(1);
        } finally {
            parentHost.remove();
        }
    });

    test("expands collapsed containing stack on focusNode or falls back to visible ancestor", () => {
        const collapsedParent = {
            id: 50,
            blockIndex: 50,
            name: "action",
            collapsed: true,
            inCollapsed: false,
            connections: [null, 51, 52],
            trash: false,
            container: { x: 120, y: 140, visible: true },
            highlight: jest.fn(),
            unhighlight: jest.fn()
        };
        const nestedCall = {
            id: 52,
            blockIndex: 52,
            name: "do",
            inCollapsed: true,
            connections: [50, 53],
            trash: false,
            container: { x: 180, y: 260, visible: false },
            highlight: jest.fn(),
            unhighlight: jest.fn()
        };
        collapsedParent.collapseToggle = jest.fn(() => {
            collapsedParent.collapsed = false;
            nestedCall.inCollapsed = false;
            nestedCall.container.visible = true;
        });

        activity.blocks.blockList = [
            { id: 0, name: "start", connections: [null, null], trash: false },
            collapsedParent,
            { id: 51, name: "text", value: "collapsedAct", connections: [50], trash: false },
            nestedCall,
            { id: 53, name: "box", value: "v", connections: [52], trash: false }
        ];

        const widget = new CallGraphWidget(activity);
        const dynNode = widget.currentLayout.positionedNodes.find(n => n.type === "dynamic");
        expect(widget.currentLayout.routedEdges).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ source: "action:collapsedAct", target: dynNode.id })
            ])
        );
        expect(widget.focusNode(dynNode)).toBe(true);
        expect(collapsedParent.collapseToggle).toHaveBeenCalledTimes(1);
        expect(nestedCall.highlight).toHaveBeenCalledTimes(1);
        expect(activity.blocksContainer.x).toBe(Math.round(800 / 2 - 180));

        // When inner block stays unexpandable, fall back to visible ancestor
        nestedCall.inCollapsed = true;
        nestedCall.container.visible = false;
        collapsedParent.collapsed = false;
        collapsedParent.highlight.mockClear();
        expect(widget.focusNode(dynNode)).toBe(true);
        expect(collapsedParent.highlight).toHaveBeenCalledTimes(1);
        expect(activity.blocksContainer.x).toBe(Math.round(800 / 2 - 120));

        // When even ancestors are hidden/cyclic, return false cleanly
        collapsedParent.inCollapsed = true;
        collapsedParent.container.visible = false;
        collapsedParent.connections = [52, 51, 52];
        expect(widget.focusNode(dynNode)).toBe(false);

        // Guard null blockId in helper and closed-state inside pending timer callback
        expect(widget._resolveBlockById(null)).toBeNull();
        jest.useFakeTimers();
        const visibleNode = widget.currentLayout.positionedNodes.find(n => n.id === "start:0");
        const startBlk = activity.blocks.blockList[0];
        startBlk.container = { x: 10, y: 20, visible: true };
        startBlk.highlight = jest.fn();
        startBlk.unhighlight = jest.fn();
        expect(widget.focusNode(visibleNode)).toBe(true);
        widget.isOpen = false;
        jest.advanceTimersByTime(1600);
        expect(startBlk.unhighlight).not.toHaveBeenCalled();
    });

    test("truncates long Unicode/emoji labels on grapheme boundaries without surrogate corruption", () => {
        const emojiName = "abcdefghijklmnopqrstu🎵extraText";
        activity.blocks.blockList = [
            { id: 10, name: "action", connections: [null, 11, null], trash: false },
            { id: 11, name: "text", value: emojiName, connections: [10], trash: false }
        ];
        const widget = new CallGraphWidget(activity);
        const nodeEl = widget.graphRoot.querySelector(`[data-node-id="action:${emojiName}"]`);
        const labelText = nodeEl.querySelector(".codemap-node-text").textContent;

        expect(labelText).toBe("abcdefghijklmnopqrstu🎵…");
        expect(labelText).not.toContain("\uFFFD");
        expect(nodeEl.getAttribute("aria-label")).toContain(emojiName);
        expect(nodeEl.querySelector("title").textContent).toContain(emojiName);

        // Verify fallback when Intl.Segmenter is unavailable (including combining marks & ZWJ)
        const origSegmenter = Intl.Segmenter;
        Intl.Segmenter = undefined;
        try {
            const fallbackText = widget._formatNodeLabel("", emojiName, 220);
            expect(fallbackText).toBe("abcdefghijklmnopqrstu🎵…");
            expect(fallbackText).not.toContain("\uFFFD");

            const combiningName = "abcdefghijklmnopqrstue\u0301extra";
            expect(widget._formatNodeLabel("", combiningName, 220)).toBe(
                "abcdefghijklmnopqrstue\u0301…"
            );

            const zwjName = "abcdefghijklmnopqrstu👩‍💻extra";
            expect(widget._formatNodeLabel("", zwjName, 220)).toBe("abcdefghijklmnopqrstu👩‍💻…");
        } finally {
            Intl.Segmenter = origSegmenter;
        }
    });

    test("preserves playback-owned highlights across focus timer expiry and widget destroy, and ignores idle mousemove", () => {
        jest.useFakeTimers();
        const widget = new CallGraphWidget(activity);
        const beforeTransform = { ...widget.transform };

        // Idle mousemove (not panning) leaves transform unchanged
        window.dispatchEvent(new MouseEvent("mousemove", { clientX: 250, clientY: 180 }));
        expect(widget.transform).toEqual(beforeTransform);

        const actionNode = widget.currentLayout.positionedNodes.find(n => n.id === "action:melody");
        const targetBlock = activity.blocks.blockList.find(b => b.id === 10);
        const targetIdx = activity.blocks.blockList.indexOf(targetBlock);
        targetBlock.unhighlight.mockClear();

        // Production logo._currentlyHighlightedBlock stores a block index (js/logo.js)
        expect(widget.focusNode(actionNode)).toBe(true);
        activity.logo = { _currentlyHighlightedBlock: targetIdx };

        jest.advanceTimersByTime(1600);
        expect(targetBlock.unhighlight).not.toHaveBeenCalled();

        // Also protected on widget destroy while playback owns the highlight (object or index)
        expect(widget.focusNode(actionNode)).toBe(true);
        widget.destroy();
        expect(targetBlock.unhighlight).not.toHaveBeenCalled();
    });

    test("omits button role, tabindex, and activation handlers on missing targets", () => {
        activity.blocks.blockList = [
            {
                id: 0,
                name: "start",
                connections: [null, 1],
                trash: false,
                container: { x: 100, y: 120 },
                highlight: jest.fn(),
                unhighlight: jest.fn()
            },
            { id: 1, name: "nameddo", privateData: "unimplemented", connections: [0], trash: false }
        ];
        const widget = new CallGraphWidget(activity);

        const missingEl = widget.graphRoot.querySelector('[data-node-id="missing:unimplemented"]');
        expect(missingEl).not.toBeNull();
        expect(missingEl.getAttribute("role")).toBeNull();
        expect(missingEl.getAttribute("tabindex")).toBeNull();
        expect(missingEl.onclick).toBeNull();
        expect(missingEl.onkeydown).toBeNull();
        expect(missingEl.getAttribute("aria-label")).toContain("unimplemented");

        const startEl = widget.graphRoot.querySelector('[data-node-id="start:0"]');
        expect(startEl.getAttribute("role")).toBe("button");
        expect(startEl.getAttribute("tabindex")).toBe("0");
        startEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        expect(startEl.classList.contains("codemap-node-selected")).toBe(true);
        expect(activity.blocks.blockList[0].highlight).toHaveBeenCalledTimes(1);
    });

    test("rolls back window and global listeners if constructor refresh throws", () => {
        const removeSpy = jest.spyOn(window, "removeEventListener");
        const analyzeSpy = jest.spyOn(CallGraphAnalyzer, "analyze").mockImplementationOnce(() => {
            throw new Error("analysis failed");
        });

        expect(() => new CallGraphWidget(activity)).toThrow("analysis failed");

        const finishedCb = global.pubsub.on.mock.calls.find(c => c[0] === "finishedLoading")[1];
        const failedCb = global.pubsub.on.mock.calls.find(c => c[0] === "loadFailed")[1];
        expect(widgetWin.destroy).toHaveBeenCalledTimes(1);
        expect(removeSpy).toHaveBeenCalledWith("mousemove", expect.any(Function));
        expect(removeSpy).toHaveBeenCalledWith("mouseup", expect.any(Function));
        expect(pubsubHandlers.get("finishedLoading").has(finishedCb)).toBe(false);
        expect(pubsubHandlers.get("loadFailed").has(failedCb)).toBe(false);
        expect(activity.codeMapWidget).toBeNull();

        analyzeSpy.mockRestore();
        removeSpy.mockRestore();
    });

    test("defers refresh across in-flight, queued, and failed loads using Blocks loader state and cleans up subscriptions", async () => {
        const analyzeSpy = jest.spyOn(CallGraphAnalyzer, "analyze");
        const makeLoaderBlocks = (loadingInitially = false) => {
            let loading = loadingInitially;
            const afterLoadCbs = new Set();
            return {
                blockList: [{ id: 0, name: "start", connections: [null, null], trash: false }],
                _loadCounter: 0,
                isLoading: jest.fn(() => loading),
                runAfterLoad: jest.fn(cb => {
                    if (!loading) {
                        cb();
                    } else {
                        afterLoadCbs.add(cb);
                    }
                }),
                setLoading: val => {
                    loading = val;
                },
                flushAfterLoad: () => {
                    loading = false;
                    const cbs = [...afterLoadCbs];
                    afterLoadCbs.clear();
                    cbs.forEach(cb => cb());
                },
                clearAfterLoad: () => {
                    afterLoadCbs.clear();
                }
            };
        };

        // 1. Opening AFTER a failed load whose _loadCounter stayed > 0 must NOT get stuck waiting,
        //    and when constructed idle it subscribes to finishedLoading for future updates
        activity.blocks = makeLoaderBlocks(false);
        activity.blocks._loadCounter = 3;
        const staleCounterWidget = new CallGraphWidget(activity);
        expect(analyzeSpy).toHaveBeenCalledTimes(1);
        expect(staleCounterWidget.summaryBadge.textContent).not.toBe("Loading project...");
        activity.blocks.blockList = [
            { id: 40, name: "action", connections: [null, 41, null], trash: false },
            {
                id: 41,
                name: "text",
                value: "constructedIdleUpdate",
                connections: [40],
                trash: false
            }
        ];
        global.pubsub.emit("finishedLoading");
        await Promise.resolve();
        expect(analyzeSpy).toHaveBeenCalledTimes(2);
        expect(
            staleCounterWidget.graphRoot.querySelector(
                '[data-node-id="action:constructedIdleUpdate"]'
            )
        ).not.toBeNull();
        staleCounterWidget.destroy();

        // 2. Fresh widget opened during load stays in Loading until finishedLoading triggers runAfterLoad
        analyzeSpy.mockClear();
        const loaderBlocks = makeLoaderBlocks(true);
        activity.blocks = loaderBlocks;
        const callsBeforeFresh = global.pubsub.on.mock.calls.length;
        const freshWidget = new CallGraphWidget(activity);
        const freshCalls = global.pubsub.on.mock.calls.slice(callsBeforeFresh);
        const finishedCb = freshCalls.find(c => c[0] === "finishedLoading")[1];
        const failedCb = freshCalls.find(c => c[0] === "loadFailed")[1];
        expect(pubsubHandlers.get("finishedLoading").has(finishedCb)).toBe(true);
        expect(pubsubHandlers.get("loadFailed").has(failedCb)).toBe(true);
        expect(analyzeSpy).not.toHaveBeenCalled();
        expect(freshWidget.summaryBadge.textContent).toBe("Loading project...");
        expect(loaderBlocks.runAfterLoad).toHaveBeenCalledTimes(1);

        // Manual refresh during active load still preserves Loading state
        freshWidget.refresh();
        expect(analyzeSpy).not.toHaveBeenCalled();
        expect(freshWidget.summaryBadge.textContent).toBe("Loading project...");

        const chainLength = 500;
        const blocks = [];
        for (let i = 0; i < chainLength; i++) {
            const actId = i * 3 + 1;
            const nameId = i * 3 + 2;
            const callId = i * 3 + 3;
            blocks.push({
                id: actId,
                name: "action",
                connections: [null, nameId, i + 1 < chainLength ? callId : null],
                trash: false
            });
            blocks.push({
                id: nameId,
                name: "text",
                value: `step_${String(i).padStart(4, "0")}`,
                connections: [actId],
                trash: false
            });
            if (i + 1 < chainLength) {
                blocks.push({
                    id: callId,
                    name: "nameddo",
                    privateData: `step_${String(i + 1).padStart(4, "0")}`,
                    connections: [actId],
                    trash: false
                });
            }
        }
        loaderBlocks.blockList = blocks;

        global.pubsub.emit("finishedLoading");
        loaderBlocks.flushAfterLoad();
        await Promise.resolve();
        expect(analyzeSpy).toHaveBeenCalledTimes(1);
        expect(freshWidget.currentAnalysis.nodes.filter(n => n.type === "action")).toHaveLength(
            chainLength
        );

        // 2b. Idle open widget updates automatically after finishedLoading without manual refresh/flush
        analyzeSpy.mockClear();
        loaderBlocks.blockList = [
            { id: 50, name: "action", connections: [null, 51, null], trash: false },
            { id: 51, name: "text", value: "idleUpdated", connections: [50], trash: false }
        ];
        global.pubsub.emit("finishedLoading");
        await Promise.resolve();
        expect(analyzeSpy).toHaveBeenCalledTimes(1);
        expect(
            freshWidget.graphRoot.querySelector('[data-node-id="action:idleUpdated"]')
        ).not.toBeNull();

        // 3. Subsequent queued load while idle: Refresh during new load defers until load completes;
        //    failed earlier load with queued follow-up stays deferred until follow-up succeeds
        analyzeSpy.mockClear();
        loaderBlocks.setLoading(true);
        freshWidget.refresh();
        expect(analyzeSpy).not.toHaveBeenCalled();
        expect(freshWidget.summaryBadge.textContent).toBe("Loading project...");

        // Simulate earlier load failure while queued load keeps isLoading() === true
        loaderBlocks.clearAfterLoad();
        global.pubsub.emit("loadFailed");
        await Promise.resolve();
        expect(analyzeSpy).not.toHaveBeenCalled();

        // Queued follow-up completes successfully -> resets failure flag and renders workspace
        loaderBlocks.blockList = [
            { id: 60, name: "action", connections: [null, 61, null], trash: false },
            { id: 61, name: "text", value: "queuedRecovered", connections: [60], trash: false }
        ];
        global.pubsub.emit("finishedLoading");
        loaderBlocks.flushAfterLoad();
        await Promise.resolve();
        expect(analyzeSpy).toHaveBeenCalledTimes(1);
        expect(
            freshWidget.graphRoot.querySelector('[data-node-id="action:queuedRecovered"]')
        ).not.toBeNull();

        freshWidget.destroy();
        expect(pubsubHandlers.get("finishedLoading").has(finishedCb)).toBe(false);
        expect(pubsubHandlers.get("loadFailed").has(failedCb)).toBe(false);

        // 4. Standalone loadFailed with idle loader does NOT analyze partial blocks; renders load error state
        analyzeSpy.mockClear();
        loaderBlocks.blockList = [
            { id: 70, name: "start", connections: [null, 71], trash: false },
            {
                id: 71,
                name: "nameddo",
                privateData: "notYetLoadedAction",
                connections: [70],
                trash: false
            }
        ];
        loaderBlocks.setLoading(true);
        const failedWidget = new CallGraphWidget(activity);
        expect(failedWidget.summaryBadge.textContent).toBe("Loading project...");
        loaderBlocks.clearAfterLoad();
        loaderBlocks.setLoading(false);
        global.pubsub.emit("loadFailed");
        await Promise.resolve();
        expect(analyzeSpy).not.toHaveBeenCalled();
        expect(failedWidget.summaryBadge.textContent).toBe("Project load failed.");
        expect(failedWidget.graphRoot.querySelector(".codemap-empty-text").textContent).toBe(
            "Project load failed."
        );

        analyzeSpy.mockClear();
        global.pubsub.emit("finishedLoading");
        failedWidget.destroy();
        await Promise.resolve();
        expect(analyzeSpy).not.toHaveBeenCalled();

        // 5. Stale loadFailed token from earlier chunked load does not overwrite newer finishedLoading token
        analyzeSpy.mockClear();
        loaderBlocks.setLoading(false);
        loaderBlocks.blockList = [
            { id: 80, name: "action", connections: [null, 81, null], trash: false },
            { id: 81, name: "text", value: "tokenTwoSuccess", connections: [80], trash: false }
        ];
        const tokenWidget = new CallGraphWidget(activity);
        analyzeSpy.mockClear();
        global.pubsub.emit("finishedLoading", { token: 2 });
        global.pubsub.emit("loadFailed", { token: 1 });
        await Promise.resolve();
        expect(analyzeSpy).toHaveBeenCalledTimes(1);
        expect(tokenWidget.summaryBadge.textContent).not.toBe("Project load failed.");
        expect(
            tokenWidget.graphRoot.querySelector('[data-node-id="action:tokenTwoSuccess"]')
        ).not.toBeNull();

        // Stale finishedLoading token does not overwrite newer loadFailed token
        global.pubsub.emit("loadFailed", { token: 3 });
        global.pubsub.emit("finishedLoading", { token: 2 });
        await Promise.resolve();
        expect(tokenWidget.summaryBadge.textContent).toBe("Project load failed.");
        tokenWidget.destroy();

        analyzeSpy.mockRestore();
    });

    test("ignores non-finite pointer coordinates and resolves playback highlight by block ID", () => {
        jest.useFakeTimers();
        const blockObj = {
            id: 42,
            name: "action",
            connections: [null, 43, null],
            trash: false,
            container: { x: 100, y: 120 },
            highlight: jest.fn(),
            unhighlight: jest.fn()
        };
        const nameObj = {
            id: 43,
            name: "text",
            value: "reordered",
            connections: [42],
            trash: false
        };
        // Place blockObj at index 0 while its id is 42 so blockList[42] !== blockObj
        activity.blocks.blockList = [blockObj, nameObj];
        const widget = new CallGraphWidget(activity);
        const beforeTransform = { ...widget.transform };

        // Non-finite pointer coords on touchstart (empty touches -> clientX undefined) are ignored
        const badTouchStart = new Event("touchstart", { bubbles: true });
        badTouchStart.touches = [];
        widget.svg.dispatchEvent(badTouchStart);
        expect(widget.isPanning).toBe(false);

        // Non-finite pointer coords during active panning leave transform untouched
        widget.svg.dispatchEvent(
            new MouseEvent("mousedown", { clientX: 10, clientY: 20, bubbles: true })
        );
        expect(widget.isPanning).toBe(true);
        const badTouchMove = new Event("touchmove");
        badTouchMove.touches = [];
        window.dispatchEvent(badTouchMove);
        expect(widget.transform).toEqual(beforeTransform);
        window.dispatchEvent(new MouseEvent("mouseup"));

        // Playback highlight stored by block ID (resolved via _resolveBlockById) is preserved
        const node = widget.currentLayout.positionedNodes.find(n => n.id === "action:reordered");
        expect(widget.focusNode(node)).toBe(true);
        activity.logo = { _currentlyHighlightedBlock: 42 };
        jest.advanceTimersByTime(1600);
        expect(blockObj.unhighlight).not.toHaveBeenCalled();

        widget.destroy();
        expect(blockObj.unhighlight).not.toHaveBeenCalled();
    });

    test("adjusts frame geometry for narrow viewports and restores desktop sizing on resize", () => {
        const origW = window.innerWidth;
        const origH = window.innerHeight;
        window.widgetWindows._getToolbarBottom = jest.fn(() => 140);

        Object.defineProperty(window, "innerWidth", { value: 375, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 667, configurable: true });

        const widget = new CallGraphWidget(activity);
        expect(frame.style.left).toBe("0px");
        expect(frame.style.top).toBe("140px");
        expect(frame.style.width).toBe("100vw");
        expect(frame.style.minWidth).toBe("0px");
        expect(frame.style.height).toBe("527px");

        // Rolled state skips resize reflow
        widgetWin._rolled = true;
        frame.style.height = "29px";
        widgetWin.onresize();
        expect(frame.style.height).toBe("29px");
        widgetWin._rolled = false;

        // Desktop restore resets mobile dimensions when not maximized
        Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
        widgetWin.onresize();
        expect(frame.style.width).toBe("auto");
        expect(frame.style.minWidth).toBe("470px");

        // Maximized desktop window is left alone
        widgetWin._maximized = true;
        frame.style.width = "100vw";
        widgetWin.onresize();
        expect(frame.style.width).toBe("100vw");
        widgetWin._maximized = false;

        // Destroyed widget ignores late onresize callbacks
        widget.destroy();
        widgetWin.onresize();

        // Missing frame or closed widget is a safe no-op
        widgetWin.getWidgetFrame = () => null;
        widget._syncResponsiveLayout();

        Object.defineProperty(window, "innerWidth", { value: origW, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: origH, configurable: true });
    });
});
