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

/*
   global

   docById, _, pubsub, debugLog, CallGraphAnalyzer, CallGraphLayout, PALETTEFILLCOLORS, PALETTESTROKECOLORS
 */

/* exported CallGraphWidget */

const _t = msg => (typeof _ === "function" ? _(msg) : msg);

/**
 * Interactive Code Map Widget for Sugar Labs MusicBlocks.
 *
 * Renders an interactive SVG call-graph visualizer representing Action
 * dependencies, roots, dynamic/unresolved calls, missing definitions,
 * and direct/indirect recursion with click-to-focus workspace navigation.
 */
class CallGraphWidget {
    /**
     * @param {Object} activity - The global MusicBlocks Activity instance.
     */
    constructor(activity) {
        this.activity = activity;
        this.isOpen = true;
        this.currentFilter = "";
        this._maximizeTimer = null;
        this._highlightTimers = new Map();

        // Transform state for pan and zoom
        this.transform = {
            x: 0,
            y: 0,
            scale: 1
        };
        this.isPanning = false;
        this.startPanPoint = { x: 0, y: 0 };
        this._searchFocused = false;
        this._pendingLoadRefresh = false;
        this._lastLoadFailed = false;
        this._latestLoadToken = -Infinity;

        this._flushDeferredRefresh = () => {
            if (!this.isOpen) {
                return;
            }
            if (this._isProjectLoading()) {
                this._deferRefreshAfterLoad();
                return;
            }
            if (this._pendingLoadRefresh) {
                this._pendingLoadRefresh = false;
                if (this._lastLoadFailed) {
                    this._renderLoadFailedState();
                } else {
                    this.refresh();
                }
            }
        };

        this._onProjectLoadFinished = data => {
            if (typeof data?.token === "number") {
                if (data.token < this._latestLoadToken) {
                    return;
                }
                this._latestLoadToken = data.token;
            }
            this._lastLoadFailed = false;
            this._pendingLoadRefresh = true;
            Promise.resolve().then(this._flushDeferredRefresh);
        };

        this._onProjectLoadFailed = data => {
            if (typeof data?.token === "number") {
                if (data.token < this._latestLoadToken) {
                    return;
                }
                this._latestLoadToken = data.token;
            }
            this._lastLoadFailed = true;
            this._pendingLoadRefresh = true;
            Promise.resolve().then(this._flushDeferredRefresh);
        };

        try {
            this._setupWindow();
            this._buildUI();
            if (typeof pubsub !== "undefined" && typeof pubsub.on === "function") {
                pubsub.on("finishedLoading", this._onProjectLoadFinished);
                pubsub.on("loadFailed", this._onProjectLoadFailed);
            }
            this.refresh();
            if (typeof this.widgetWindow?.sendToCenter === "function") {
                this.widgetWindow.sendToCenter();
            }
            this._syncResponsiveLayout();
            this.fitToView();
        } catch (err) {
            this.destroy();
            throw err;
        }
    }

    /**
     * Checks whether the block loader currently reports an active project load.
     *
     * @private
     * @returns {boolean}
     */
    _isProjectLoading() {
        const blocks = this.activity?.blocks;
        return typeof blocks?.isLoading === "function" ? Boolean(blocks.isLoading()) : false;
    }

    /**
     * Registers a deferred refresh callback via the loader when available.
     *
     * @private
     */
    _deferRefreshAfterLoad() {
        this._pendingLoadRefresh = true;
        if (typeof this.activity?.blocks?.runAfterLoad === "function") {
            this.activity.blocks.runAfterLoad(this._flushDeferredRefresh);
        }
    }

    /**
     * Initializes the widget window via MusicBlocks' widgetWindows system.
     *
     * @private
     */
    _setupWindow() {
        const title = _t("Code Map");
        this.widgetWindow = window.widgetWindows.windowFor(this, title, "code map");
        this.widgetWindow.clear();
        this.widgetWindow.show();
        if (
            typeof this.widgetWindow.getWidgetFrame === "function" &&
            this.widgetWindow.getWidgetFrame()
        ) {
            this.widgetWindow.getWidgetFrame().classList.add("codemap-widget-frame");
        }

        // Window controls
        const refreshBtn = this.widgetWindow.addButton("reload.svg", 24, _t("Refresh"));
        if (refreshBtn && refreshBtn.dataset) {
            refreshBtn.dataset.codemapAction = "refresh";
        }
        refreshBtn.onclick = () => {
            this.refresh();
        };

        const fitBtn = this.widgetWindow.addButton("icon-expand.svg", 24, _t("Fit to View"));
        if (fitBtn && fitBtn.dataset) {
            fitBtn.dataset.codemapAction = "fit";
        }
        fitBtn.onclick = () => {
            this.fitToView();
        };

        this.widgetWindow.onclose = () => {
            this.destroy();
        };

        this.widgetWindow.onmaximize = () => {
            if (this._maximizeTimer !== null) {
                clearTimeout(this._maximizeTimer);
            }
            this._maximizeTimer = setTimeout(() => {
                this._maximizeTimer = null;
                if (this.isOpen) {
                    this.fitToView();
                }
            }, 100);
        };

        this.widgetWindow.onresize = () => {
            if (!this.isOpen) {
                return;
            }
            this._syncResponsiveLayout();
            this.fitToView();
        };
    }

    /**
     * Adjusts floating window geometry on narrow mobile viewports so the frame
     * sits cleanly below the (possibly wrapped) toolbar without horizontal or
     * vertical overflow.
     *
     * @private
     */
    _syncResponsiveLayout() {
        const frame =
            typeof this.widgetWindow?.getWidgetFrame === "function"
                ? this.widgetWindow.getWidgetFrame()
                : null;
        if (!frame || !frame.style || typeof window === "undefined") {
            return;
        }
        if (this.widgetWindow._rolled) {
            return;
        }
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        if (vw > 0 && vw <= 600) {
            const winBottom =
                typeof window.widgetWindows?._getToolbarBottom === "function"
                    ? window.widgetWindows._getToolbarBottom()
                    : 0;
            const toolbarEl =
                typeof document !== "undefined" ? document.getElementById("toolbars") : null;
            const elBottom =
                toolbarEl && typeof toolbarEl.getBoundingClientRect === "function"
                    ? toolbarEl.getBoundingClientRect().bottom || 0
                    : 0;
            const toolbarBottom = Math.max(winBottom, elBottom, 64);
            const availH = Math.max(180, vh - toolbarBottom);
            this._wasNarrowViewport = true;
            frame.style.left = "0px";
            frame.style.setProperty("top", `${toolbarBottom}px`, "important");
            frame.style.setProperty("height", `${availH}px`, "important");
            frame.style.setProperty("max-height", `${availH}px`, "important");
            frame.style.width = "100vw";
            frame.style.minWidth = "0px";
            frame.style.maxWidth = "100vw";
            frame.style.minHeight = "0px";
        } else if (!this.widgetWindow._maximized) {
            const wasNarrow = Boolean(this._wasNarrowViewport);
            this._wasNarrowViewport = false;
            if (wasNarrow) {
                frame.style.removeProperty("top");
                frame.style.removeProperty("height");
                frame.style.removeProperty("max-height");
            }
            frame.style.width = "auto";
            frame.style.height = "auto";
            frame.style.minWidth = "470px";
            frame.style.maxWidth = "";
            frame.style.minHeight = "420px";
            frame.style.maxHeight = "";
            if (wasNarrow && typeof this.widgetWindow?.sendToCenter === "function") {
                this.widgetWindow.sendToCenter();
            }
        }
    }

    /**
     * Constructs the widget UI elements inside the window body.
     *
     * @private
     */
    _buildUI() {
        const body = this.widgetWindow.getWidgetBody();
        body.replaceChildren();
        body.className = "wfbWidget codemap-widget-body";

        // Top control & status bar
        const headerBar = document.createElement("div");
        headerBar.className = "codemap-header-bar";

        // Search input
        const searchContainer = document.createElement("div");
        searchContainer.className = "codemap-search-container";

        const searchInput = document.createElement("input");
        searchInput.type = "search";
        searchInput.className = "codemap-search-input";
        searchInput.placeholder = _t("Filter actions...");
        searchInput.setAttribute("aria-label", _t("Filter actions"));
        searchInput.oninput = e => {
            this.currentFilter = (e.target.value || "").trim().toLowerCase();
            this._applyFilter();
        };
        searchInput.onfocus = () => {
            this._searchFocused = true;
            if (this.activity) {
                this.activity.isInputON = true;
            }
        };
        searchInput.onblur = e => {
            if (
                this._searchFocused &&
                this.activity &&
                this._canReleaseInputLock(e?.relatedTarget || null, searchInput)
            ) {
                this.activity.isInputON = false;
            }
            this._searchFocused = false;
        };
        searchInput.onkeydown = e => {
            if (typeof e.stopPropagation === "function") {
                e.stopPropagation();
            }
        };
        this.searchInput = searchInput;
        searchContainer.appendChild(searchInput);

        // Status summary badge
        const summaryBadge = document.createElement("div");
        summaryBadge.className = "codemap-summary-badge";
        summaryBadge.setAttribute("role", "status");
        summaryBadge.setAttribute("aria-live", "polite");
        this.summaryBadge = summaryBadge;

        headerBar.appendChild(searchContainer);
        headerBar.appendChild(summaryBadge);
        body.appendChild(headerBar);

        // SVG Viewport Container
        const viewport = document.createElement("div");
        viewport.className = "codemap-viewport";
        this.viewport = viewport;

        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "codemap-svg");
        svg.setAttribute("tabindex", "0");
        svg.setAttribute("role", "application");
        svg.setAttribute("aria-label", _t("Action Call Graph"));
        this.svg = svg;

        // SVG Defs (Markers)
        const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");

        // Normal Arrow Marker
        const markerNormal = document.createElementNS("http://www.w3.org/2000/svg", "marker");
        markerNormal.setAttribute("id", "arrow-normal");
        markerNormal.setAttribute("viewBox", "0 0 10 10");
        markerNormal.setAttribute("refX", "9");
        markerNormal.setAttribute("refY", "5");
        markerNormal.setAttribute("markerWidth", "6");
        markerNormal.setAttribute("markerHeight", "6");
        markerNormal.setAttribute("orient", "auto-start-reverse");
        const pathNormal = document.createElementNS("http://www.w3.org/2000/svg", "path");
        pathNormal.setAttribute("d", "M 0 1 L 10 5 L 0 9 z");
        pathNormal.setAttribute("class", "codemap-arrow-normal");
        pathNormal.setAttribute("fill", "#64748b");
        markerNormal.appendChild(pathNormal);
        defs.appendChild(markerNormal);

        // Recursive Arrow Marker
        const markerRec = document.createElementNS("http://www.w3.org/2000/svg", "marker");
        markerRec.setAttribute("id", "arrow-recursive");
        markerRec.setAttribute("viewBox", "0 0 10 10");
        markerRec.setAttribute("refX", "9");
        markerRec.setAttribute("refY", "5");
        markerRec.setAttribute("markerWidth", "7");
        markerRec.setAttribute("markerHeight", "7");
        markerRec.setAttribute("orient", "auto-start-reverse");
        const pathRec = document.createElementNS("http://www.w3.org/2000/svg", "path");
        pathRec.setAttribute("d", "M 0 1 L 10 5 L 0 9 z");
        pathRec.setAttribute("class", "codemap-arrow-recursive");
        pathRec.setAttribute("fill", "#dc2626");
        markerRec.appendChild(pathRec);
        defs.appendChild(markerRec);

        svg.appendChild(defs);

        // Graph Root Group (for panning & zooming)
        const graphRoot = document.createElementNS("http://www.w3.org/2000/svg", "g");
        graphRoot.setAttribute("class", "codemap-root-group");
        this.graphRoot = graphRoot;
        svg.appendChild(graphRoot);

        viewport.appendChild(svg);
        body.appendChild(viewport);

        // Bind Pan and Zoom
        this._bindInteractions();
    }

    /**
     * Binds pointer and wheel events for pan/zoom navigation.
     *
     * @private
     */
    _bindInteractions() {
        const getCoords = e => {
            const point = e.touches?.[0] || e.changedTouches?.[0] || e;
            return { x: point.clientX, y: point.clientY };
        };

        this._onMouseDown = e => {
            if (e.target?.closest && e.target.closest(".codemap-node")) {
                return; // Allow node click/tap
            }
            const pt = getCoords(e);
            if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
                return;
            }
            this.isPanning = true;
            this.startPanPoint = {
                x: pt.x - this.transform.x,
                y: pt.y - this.transform.y
            };
            this.svg.style.cursor = "grabbing";
        };

        this._onMouseMove = e => {
            if (!this.isPanning) {
                return;
            }
            if (e.touches && typeof e.preventDefault === "function") {
                e.preventDefault();
            }
            const pt = getCoords(e);
            if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
                return;
            }
            this.transform.x = pt.x - this.startPanPoint.x;
            this.transform.y = pt.y - this.startPanPoint.y;
            this._updateTransform();
        };

        this._onMouseUp = () => {
            this.isPanning = false;
            if (this.svg) {
                this.svg.style.cursor = "grab";
            }
        };

        this._onWheel = e => {
            e.preventDefault();
            if (
                !this.viewport ||
                !Number.isFinite(this.transform.scale) ||
                this.transform.scale <= 0
            ) {
                return;
            }
            const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
            const newScale = Math.max(0.05, Math.min(3.0, this.transform.scale * zoomFactor));

            // Zoom towards mouse position
            const rect = this.viewport.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            this.transform.x =
                mouseX - (mouseX - this.transform.x) * (newScale / this.transform.scale);
            this.transform.y =
                mouseY - (mouseY - this.transform.y) * (newScale / this.transform.scale);
            this.transform.scale = newScale;

            this._updateTransform();
        };

        this.svg.addEventListener("mousedown", this._onMouseDown);
        this.svg.addEventListener("touchstart", this._onMouseDown, { passive: true });
        window.addEventListener("mousemove", this._onMouseMove);
        window.addEventListener("touchmove", this._onMouseMove, { passive: false });
        window.addEventListener("mouseup", this._onMouseUp);
        window.addEventListener("touchend", this._onMouseUp);
        window.addEventListener("touchcancel", this._onMouseUp);
        this.viewport.addEventListener("wheel", this._onWheel, { passive: false });
    }

    /**
     * Re-analyzes the current workspace blocks and renders the updated graph.
     */
    refresh() {
        if (this._isProjectLoading()) {
            if (this.summaryBadge) {
                this.summaryBadge.textContent = _t("Loading project...");
            }
            this._deferRefreshAfterLoad();
            return;
        }
        this._pendingLoadRefresh = false;
        this._lastLoadFailed = false;
        const blocks = this.activity?.blocks?.blockList || [];
        const Analyzer =
            typeof CallGraphAnalyzer !== "undefined"
                ? CallGraphAnalyzer
                : typeof require === "function"
                  ? require("./CallGraphAnalyzer.js").CallGraphAnalyzer
                  : null;
        const Layout =
            typeof CallGraphLayout !== "undefined"
                ? CallGraphLayout
                : typeof require === "function"
                  ? require("./CallGraphLayout.js").CallGraphLayout
                  : null;

        if (!Analyzer || !Layout) {
            if (typeof debugLog === "function") {
                debugLog("Code Map dependencies not loaded.");
            }
            return;
        }

        const analysis = Analyzer.analyze(blocks);
        const layout = Layout.compute(analysis);

        this.currentAnalysis = analysis;
        this.currentLayout = layout;

        this._renderGraph(analysis, layout);
        this._applyFilter();
        this._updateSummary(analysis.summary, analysis.cycles);
        this.fitToView();
    }

    /**
     * Re-applies active palette theme CSS custom properties without rebuilding
     * the graph or resetting the user's pan/zoom viewport.
     */
    refreshThemeColors() {
        this._syncThemeColors();
    }

    /**
     * Computes accessible dark/light text fill for a hex background color.
     *
     * @param {string} hexColor
     * @param {boolean} [isHighContrast=false]
     * @returns {string}
     */
    static _getContrastTextColor(hexColor, isHighContrast = false) {
        const darkText = isHighContrast ? "#000000" : "#1f2937";
        if (typeof hexColor !== "string") {
            return darkText;
        }
        const parseLuminance = value => {
            const c = value.trim().replace(/^#/, "");
            const full =
                c.length === 3
                    ? c
                          .split("")
                          .map(ch => ch + ch)
                          .join("")
                    : c;
            if (!/^[0-9a-fA-F]{6}$/.test(full)) {
                return null;
            }
            const toLinear = ch => {
                const s = parseInt(ch, 16) / 255;
                return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            };
            return (
                0.2126 * toLinear(full.slice(0, 2)) +
                0.7152 * toLinear(full.slice(2, 4)) +
                0.0722 * toLinear(full.slice(4, 6))
            );
        };
        const lum = parseLuminance(hexColor);
        if (lum === null) {
            return darkText;
        }
        const darkLum = parseLuminance(darkText);
        const contrastDark = (Math.max(lum, darkLum) + 0.05) / (Math.min(lum, darkLum) + 0.05);
        const contrastLight = (1.0 + 0.05) / (lum + 0.05);
        return contrastDark >= contrastLight ? darkText : "#ffffff";
    }

    /**
     * Synchronizes SVG node CSS variables with MusicBlocks' active palette theme.
     *
     * @private
     */
    _syncThemeColors() {
        if (!this.svg || !this.svg.style) {
            return;
        }

        const pc =
            typeof window !== "undefined" &&
            window.platformColor &&
            window.platformColor.paletteColors
                ? window.platformColor.paletteColors
                : null;
        const fillFallback = typeof PALETTEFILLCOLORS !== "undefined" ? PALETTEFILLCOLORS : null;
        const strokeFallback =
            typeof PALETTESTROKECOLORS !== "undefined" ? PALETTESTROKECOLORS : null;

        if (!pc && !fillFallback) {
            return;
        }

        const isHC =
            typeof document !== "undefined" &&
            Boolean(document.body?.classList?.contains("highcontrast"));

        const categoryMappings = [
            { prefix: "start", key: "action", fillIdx: 0 },
            { prefix: "action", key: "action", fillIdx: 0 },
            { prefix: "drum", key: "drum", fillIdx: 0 },
            { prefix: "widgets", key: "widgets", fillIdx: 0 }
        ];

        for (const { prefix, key, fillIdx } of categoryMappings) {
            const paletteEntry = pc && Array.isArray(pc[key]) ? pc[key] : null;
            const fill =
                (paletteEntry && (paletteEntry[fillIdx] || paletteEntry[0])) ||
                (fillFallback && fillFallback[key]);
            const stroke =
                (paletteEntry && paletteEntry[1]) || (strokeFallback && strokeFallback[key]);
            if (fill) {
                this.svg.style.setProperty(`--codemap-${prefix}-fill`, fill);
                this.svg.style.setProperty(
                    `--codemap-${prefix}-text`,
                    CallGraphWidget._getContrastTextColor(fill, isHC)
                );
            }
            if (stroke) {
                this.svg.style.setProperty(`--codemap-${prefix}-stroke`, stroke);
            }
        }
    }

    /**
     * Renders a centered status/empty message inside the graph SVG.
     *
     * @private
     * @param {string} msg
     */
    _renderEmptyMessage(msg) {
        this.graphRoot.replaceChildren();
        const emptyText = document.createElementNS("http://www.w3.org/2000/svg", "text");
        emptyText.setAttribute("x", "300");
        emptyText.setAttribute("y", "200");
        emptyText.setAttribute("text-anchor", "middle");
        emptyText.setAttribute("class", "codemap-empty-text");
        emptyText.textContent = msg;
        this.graphRoot.appendChild(emptyText);
    }

    /**
     * Displays a load-error state instead of analyzing a partial blockList after load failure.
     *
     * @private
     */
    _renderLoadFailedState() {
        const failedMsg = _t("Project load failed.");
        this._syncThemeColors();
        if (this.summaryBadge) {
            this.summaryBadge.textContent = failedMsg;
        }
        this._renderEmptyMessage(failedMsg);
    }

    /**
     * Resolves a human-readable, localized category label for a graph node.
     *
     * @private
     * @param {Object} node
     * @returns {string}
     */
    _getNodeTypeLabel(node) {
        if (node.type === "start") {
            const rootMap = {
                drum: "Drum",
                status: "Status",
                oscilloscope: "Oscilloscope"
            };
            return _t(rootMap[node.rootType] || "Start");
        }
        if (node.type === "action") {
            const base = _t("Action");
            return node.isRecursive ? `${base}, ${_t("Recursive")}` : base;
        }
        if (node.type === "missing") {
            return _t("Missing Action");
        }
        if (node.type === "dynamic") {
            return _t("Dynamic Call");
        }
        return node.type;
    }

    /**
     * Place the count on the routed curve in graph coordinates, so it follows
     * pan and zoom. Try nearby points when the midpoint is already occupied.
     */
    _edgeCountBadge(path, count, occupied) {
        const label = `×${count}`;
        const width = 12 + 8 * label.length;
        const height = 20;
        const length = path.getTotalLength();
        let point;
        for (const fraction of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
            const candidate = path.getPointAtLength(length * fraction);
            const overlaps = occupied.some(
                box =>
                    Math.abs(candidate.x - box.x) < (width + box.width) / 2 + 2 &&
                    Math.abs(candidate.y - box.y) < (height + box.height) / 2 + 2
            );
            if (!overlaps) {
                point = candidate;
                break;
            }
        }
        point ??= path.getPointAtLength(length / 2);
        occupied.push({ x: point.x, y: point.y, width, height });

        const ns = "http://www.w3.org/2000/svg";
        const badge = document.createElementNS(ns, "g");
        badge.setAttribute("class", "codemap-edge-count");
        badge.setAttribute("transform", `translate(${point.x},${point.y})`);
        badge.setAttribute("aria-hidden", "true");
        badge.setAttribute("pointer-events", "none");

        const background = document.createElementNS(ns, "rect");
        background.setAttribute("x", String(-width / 2));
        background.setAttribute("y", String(-height / 2));
        background.setAttribute("width", String(width));
        background.setAttribute("height", String(height));
        background.setAttribute("rx", String(height / 2));
        background.setAttribute("fill", "var(--color-text-primary)");
        badge.appendChild(background);

        const text = document.createElementNS(ns, "text");
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("dominant-baseline", "central");
        text.setAttribute("font-size", "13");
        text.setAttribute("font-weight", "700");
        text.setAttribute("fill", "var(--color-bg-primary)");
        text.textContent = label;
        badge.appendChild(text);
        return badge;
    }

    /**
     * Renders SVG elements for all nodes and edges based on computed layout.
     *
     * @private
     * @param {Object} analysis
     * @param {Object} layout
     */
    _renderGraph(analysis, layout) {
        this._syncThemeColors();
        this.graphRoot.replaceChildren();

        const { positionedNodes = [], routedEdges = [] } = layout;

        // Render Empty State if no nodes exist
        if (positionedNodes.length === 0) {
            this._renderEmptyMessage(
                _t("No action definitions or start stacks found in workspace.")
            );
            return;
        }

        // 1. Render Edges Group
        const edgesGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        edgesGroup.setAttribute("class", "codemap-edges-group");
        const counts = document.createDocumentFragment();
        const occupied = [...positionedNodes];

        for (const edge of routedEdges) {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("d", edge.pathD);
            path.setAttribute(
                "class",
                `codemap-edge ${edge.isRecursive ? "codemap-edge-recursive" : ""}`
            );
            path.setAttribute("marker-end", `url(#${edge.markerType})`);

            // Tooltip title
            const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
            const recSuffix = edge.isRecursive ? ` (${_t("Recursive")})` : "";
            if (edge.calls.length > 1) {
                const count = _t("%s Calls").replace("%s", edge.calls.length);
                const types = [...new Set(edge.calls.map(call => call.callType))].join(", ");
                const description = `${edge.source} → ${edge.target}: ${count}${recSuffix}`;
                title.textContent = `${description} (${types})`;
                path.setAttribute("role", "img");
                path.setAttribute("aria-label", description);
                counts.appendChild(this._edgeCountBadge(path, edge.calls.length, occupied));
            } else {
                title.textContent = `${edge.callType}: ${edge.source} -> ${edge.target}${recSuffix}`;
            }
            path.appendChild(title);

            edgesGroup.appendChild(path);
        }
        edgesGroup.appendChild(counts);
        this.graphRoot.appendChild(edgesGroup);

        // 2. Render Nodes Group
        const nodesGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        nodesGroup.setAttribute("class", "codemap-nodes-group");

        for (const node of positionedNodes) {
            const nodeG = document.createElementNS("http://www.w3.org/2000/svg", "g");
            const rootClass =
                node.type === "start" && node.rootType
                    ? `codemap-node-root-${String(node.rootType).replace(/[^a-z0-9_-]/gi, "")}`
                    : "";
            const nodeClasses = [
                "codemap-node",
                `codemap-node-${node.type}`,
                rootClass,
                node.isRecursive ? "codemap-node-recursive" : "",
                node.isIncomplete ? "codemap-node-incomplete" : "",
                node.isDuplicate ? "codemap-node-duplicate" : ""
            ]
                .filter(Boolean)
                .join(" ");

            const typeLabel = this._getNodeTypeLabel(node);
            const hasWorkspaceTarget =
                node.type !== "missing" && node.blockId !== null && node.blockId !== undefined;
            nodeG.setAttribute("class", nodeClasses);
            if (hasWorkspaceTarget) {
                nodeG.setAttribute("tabindex", "0");
                nodeG.setAttribute("role", "button");
            }
            nodeG.setAttribute("aria-label", `${typeLabel}: ${node.label}`);
            nodeG.dataset.nodeId = node.id;
            nodeG.dataset.label = (node.label || "").toLowerCase();

            const rectX = node.x - node.width / 2;
            const rectY = node.y - node.height / 2;

            // Background rect
            const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
            rect.setAttribute("x", String(rectX));
            rect.setAttribute("y", String(rectY));
            rect.setAttribute("width", String(node.width));
            rect.setAttribute("height", String(node.height));
            rect.setAttribute("rx", "12");
            rect.setAttribute("ry", "12");
            rect.setAttribute("class", "codemap-node-rect");
            nodeG.appendChild(rect);

            // Icon prefix
            let iconText = "";
            if (node.type === "start") {
                iconText = "▶ ";
            } else if (node.isRecursive) {
                iconText = "↻ ";
            } else if (node.type === "missing") {
                iconText = "? ";
            } else if (node.type === "dynamic") {
                iconText = "~ ";
            }

            // Node Label
            const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
            text.setAttribute("x", String(node.x));
            text.setAttribute("y", String(node.y + 1));
            text.setAttribute("text-anchor", "middle");
            text.setAttribute("dominant-baseline", "central");
            text.setAttribute("class", "codemap-node-text");
            text.textContent = this._formatNodeLabel(iconText, node.label, node.width);
            nodeG.appendChild(text);

            // Call count badge if called
            if (node.calledByCount > 1) {
                const badge = document.createElementNS("http://www.w3.org/2000/svg", "circle");
                badge.setAttribute("cx", String(rectX + node.width - 6));
                badge.setAttribute("cy", String(rectY + 6));
                badge.setAttribute("r", "8");
                badge.setAttribute("class", "codemap-badge-bg");
                nodeG.appendChild(badge);

                const badgeText = document.createElementNS("http://www.w3.org/2000/svg", "text");
                badgeText.setAttribute("x", String(rectX + node.width - 6));
                badgeText.setAttribute("y", String(rectY + 7));
                badgeText.setAttribute("text-anchor", "middle");
                badgeText.setAttribute("dominant-baseline", "central");
                badgeText.setAttribute("class", "codemap-badge-text");
                badgeText.textContent = String(node.calledByCount);
                nodeG.appendChild(badgeText);
            }

            // Accessibility tooltip
            const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
            const focusHint = hasWorkspaceTarget
                ? _t("Click to focus block in workspace")
                : _t("No definition block in workspace");
            title.textContent = `${node.label} (${typeLabel})\n${focusHint}`;
            nodeG.appendChild(title);

            // Click and keyboard focus handlers (only for nodes backed by a workspace block)
            if (hasWorkspaceTarget) {
                nodeG.onclick = () => {
                    this.focusNode(node);
                };

                nodeG.onkeydown = e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (typeof e.stopPropagation === "function") {
                            e.stopPropagation();
                        }
                        this.focusNode(node);
                    }
                };
            }

            nodesGroup.appendChild(nodeG);
        }
        this.graphRoot.appendChild(nodesGroup);
    }

    /**
     * Updates the status summary badge with counts and recursion alerts.
     *
     * @private
     * @param {Object} summary
     * @param {Array<Array<string>>} cycles
     */
    _updateSummary(summary) {
        if (!this.summaryBadge) {
            return;
        }

        const totalActions = summary.totalActions || 0;
        const totalCalls = summary.totalCalls || 0;
        const recCount = summary.recursiveActionsCount || 0;

        const actionLabel =
            totalActions === 1 ? _t("1 Action") : _t("%s Actions").replace("%s", totalActions);
        const callLabel =
            totalCalls === 1 ? _t("1 Call") : _t("%s Calls").replace("%s", totalCalls);

        let statusText = `${actionLabel} • ${callLabel}`;
        if (recCount > 0) {
            statusText += ` • ⚠️ ${_t("%s Recursive").replace("%s", recCount)}`;
            this.summaryBadge.className = "codemap-summary-badge codemap-summary-warning";
        } else {
            this.summaryBadge.className = "codemap-summary-badge";
        }

        if (summary.missingTargetsCount > 0) {
            statusText += ` • ${_t("%s Missing").replace("%s", summary.missingTargetsCount)}`;
        }

        this.summaryBadge.textContent = statusText;
    }

    /**
     * Applies filter text to node visibility in the SVG.
     *
     * @private
     */
    _applyFilter() {
        if (!this.graphRoot) {
            return;
        }

        const nodeElements = this.graphRoot.querySelectorAll(".codemap-node");
        for (const el of nodeElements) {
            const label = el.dataset.label || "";
            if (!this.currentFilter || label.includes(this.currentFilter)) {
                el.classList.remove("codemap-node-dimmed");
            } else {
                el.classList.add("codemap-node-dimmed");
            }
        }
    }

    /**
     * Truncates a node card's visible SVG text so it remains within card bounds.
     * Full untruncated labels are kept on the SVG tooltip and aria-label.
     *
     * @private
     * @param {string} iconText
     * @param {string} label
     * @param {number} cardWidth
     * @returns {string}
     */
    _formatNodeLabel(iconText, label, cardWidth) {
        const fullText = `${iconText || ""}${label || ""}`;
        const availableWidth = Math.max(80, (cardWidth || 160) - 24);
        const maxChars = Math.max(8, Math.floor(availableWidth / 8.5));
        let graphemes;
        if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
            graphemes = Array.from(
                new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(fullText),
                s => s.segment
            );
        } else {
            graphemes =
                fullText.match(
                    /\p{RI}{2}|\P{M}[\p{M}\p{Emoji_Modifier}]*(?:\u200d\P{M}[\p{M}\p{Emoji_Modifier}]*)*/gu
                ) || Array.from(fullText);
        }
        if (graphemes.length <= maxChars) {
            return fullText;
        }
        return `${graphemes.slice(0, maxChars - 1).join("")}…`;
    }

    /**
     * Checks whether playback currently owns the highlight on the given block.
     * `logo._currentlyHighlightedBlock` stores a block index (or block in tests).
     *
     * @private
     * @param {Object} block
     * @returns {boolean}
     */
    _isPlaybackHighlighted(block) {
        const active = this.activity?.logo?._currentlyHighlightedBlock;
        if (active === null || active === undefined || !block) {
            return false;
        }
        const blockList = this.activity?.blocks?.blockList;
        if (active === block || (blockList && blockList[active] === block)) {
            return true;
        }
        return this._resolveBlockById(active) === block;
    }

    /**
     * Resolves a workspace block instance from blockList by block ID or index.
     *
     * @private
     * @param {number|string} blockId
     * @returns {Object|null}
     */
    _resolveBlockById(blockId) {
        const blockList = this.activity?.blocks?.blockList;
        if (blockId === null || blockId === undefined || !blockList) {
            return null;
        }
        const direct = blockList[blockId];
        const isDirectMatch =
            direct &&
            (direct.blockIndex === blockId ||
                direct.id === blockId ||
                (direct.id === undefined && direct.blockIndex === undefined));
        if (isDirectMatch) {
            return direct;
        }
        const list = Array.isArray(blockList) ? blockList : Object.values(blockList);
        return list.find(b => b && (b.blockIndex === blockId || b.id === blockId)) || null;
    }

    /**
     * Ensures a block nested inside a collapsed stack is revealed (by expanding
     * collapsed ancestors top-down) or falls back to the nearest visible ancestor.
     *
     * @private
     * @param {Object} block
     * @returns {Object|null}
     */
    _resolveVisibleTargetBlock(block) {
        if (!block || block.trash) {
            return null;
        }

        const isBlockHidden = b =>
            Boolean(b.inCollapsed) || (b.container ? b.container.visible === false : false);

        if (!isBlockHidden(block)) {
            return block.container ? block : null;
        }

        // Collect parent chain to expand any collapsed ancestors outermost-first
        const ancestors = [];
        const seen = new Set([block]);
        let curr = block;
        while (curr && Array.isArray(curr.connections)) {
            const parentId = curr.connections[0];
            if (parentId === null || parentId === undefined) {
                break;
            }
            const parentBlock = this._resolveBlockById(parentId);
            if (!parentBlock || seen.has(parentBlock)) {
                break;
            }
            seen.add(parentBlock);
            ancestors.push(parentBlock);
            curr = parentBlock;
        }

        for (let i = ancestors.length - 1; i >= 0; i--) {
            const anc = ancestors[i];
            if (anc.collapsed && typeof anc.collapseToggle === "function") {
                anc.collapseToggle();
            }
        }

        if (!isBlockHidden(block) && block.container) {
            return block;
        }

        for (const anc of ancestors) {
            if (!anc.trash && anc.container && !isBlockHidden(anc)) {
                return anc;
            }
        }

        return null;
    }

    /**
     * Panning / focusing workspace on a given block.
     *
     * @param {Object} node - Target node object.
     * @returns {boolean} True if successfully navigated.
     */
    focusNode(node) {
        if (
            !node ||
            node.blockId === null ||
            node.blockId === undefined ||
            !this.activity?.blocks?.blockList
        ) {
            return false;
        }

        const rawBlock = this._resolveBlockById(node.blockId);
        const block = this._resolveVisibleTargetBlock(rawBlock);

        if (!block || !block.container) {
            return false;
        }

        // Highlight selected node in Code Map SVG
        if (this.graphRoot) {
            const nodeEls = this.graphRoot.querySelectorAll(".codemap-node");
            for (const el of nodeEls) {
                el.classList.toggle("codemap-node-selected", el.dataset?.nodeId === node.id);
            }
        }

        // Center block in canvas viewport
        const canvas = this.activity.canvas || docById("myCanvas");
        if (canvas && this.activity.blocksContainer) {
            this.activity.blocksContainer.x = Math.round(canvas.width / 2 - block.container.x);
            this.activity.blocksContainer.y = Math.round(canvas.height / 2 - block.container.y);
        }

        // Temporary visual highlight
        if (typeof block.highlight === "function") {
            const existingTimer = this._highlightTimers.get(block);
            if (existingTimer !== undefined) {
                clearTimeout(existingTimer);
                this._highlightTimers.delete(block);
            }
            block.highlight();
            this._refreshStage();

            const timerId = setTimeout(() => {
                this._highlightTimers.delete(block);
                if (!this.isOpen || this._isPlaybackHighlighted(block)) {
                    return;
                }
                if (typeof block.unhighlight === "function") {
                    block.unhighlight();
                    this._refreshStage();
                }
            }, 1500);
            this._highlightTimers.set(block, timerId);
        }

        return true;
    }

    /**
     * Refreshes the EaselJS canvas stage.
     *
     * @private
     */
    _refreshStage() {
        if (typeof this.activity?.refreshCanvas === "function") {
            this.activity.refreshCanvas();
        } else if (this.activity?.stage && typeof this.activity.stage.update === "function") {
            this.activity.stage.update();
        }
    }

    /**
     * Auto-fits and centers the graph within the viewport.
     */
    fitToView() {
        if (!this.currentLayout || !this.currentLayout.bounds || !this.viewport) {
            return;
        }

        const { bounds } = this.currentLayout;
        const minX = Number.isFinite(bounds.minX) ? bounds.minX : 0;
        const maxX = Number.isFinite(bounds.maxX) ? bounds.maxX : 600;
        const minY = Number.isFinite(bounds.minY) ? bounds.minY : 0;
        const maxY = Number.isFinite(bounds.maxY) ? bounds.maxY : 400;

        const graphW = Math.max(50, maxX - minX + 40);
        const graphH = Math.max(50, maxY - minY + 40);

        const vRect = this.viewport.getBoundingClientRect();
        const vWidth = Math.max(100, vRect.width || 600);
        const vHeight = Math.max(100, vRect.height || 400);

        const availableW = Math.max(20, vWidth - 40);
        const availableH = Math.max(20, vHeight - 40);

        const rawScale = Math.min(availableW / graphW, availableH / graphH);
        const scale = Number.isFinite(rawScale) ? Math.max(0.05, Math.min(1.2, rawScale)) : 1;

        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;

        const tx = Math.round(vWidth / 2 - centerX * scale);
        const ty = Math.round(vHeight / 2 - centerY * scale);

        this.transform = { x: tx, y: ty, scale };
        this._updateTransform();
    }

    /**
     * Updates the SVG transform attribute for pan & zoom.
     *
     * @private
     */
    _updateTransform() {
        if (this.graphRoot) {
            this.graphRoot.setAttribute(
                "transform",
                `translate(${this.transform.x}, ${this.transform.y}) scale(${this.transform.scale})`
            );
        }
    }

    /**
     * Returns true when releasing this widget's search input lock will not
     * clobber another lock-owning window or an active editable element.
     *
     * Delegates to window.widgetWindows.canReleaseInputLock() in production
     * (which also tracks DOM removal). The fallback below is only used when
     * widgetWindows.js is not loaded or is replaced by a partial test mock
     * providing only hasActiveInputLock / isEditableElement.
     *
     * @private
     * @param {Element|null} [nextFocused=null] - Element receiving focus (e.g. blur event.relatedTarget).
     * @param {Element|null} [excludedEl=null] - Element losing focus / being destroyed.
     * @param {Object|null} [excludeWin=this.widgetWindow] - Window to exclude from lock checks.
     * @returns {boolean}
     */
    _canReleaseInputLock(nextFocused = null, excludedEl = null, excludeWin = this.widgetWindow) {
        const ww = typeof window !== "undefined" ? window.widgetWindows : null;
        if (ww && typeof ww.canReleaseInputLock === "function") {
            return ww.canReleaseInputLock(this.activity, excludeWin, nextFocused, excludedEl);
        }
        // Fallback for standalone/mocked widgetWindows without canReleaseInputLock.
        const lockedByOtherWindow = Boolean(
            ww && typeof ww.hasActiveInputLock === "function" && ww.hasActiveInputLock(excludeWin)
        );
        const active = typeof document !== "undefined" ? document.activeElement : null;
        const candidate = nextFocused || (active && active !== excludedEl ? active : null);
        const isEditable = Boolean(
            candidate &&
            (ww && typeof ww.isEditableElement === "function"
                ? ww.isEditableElement(candidate)
                : candidate.tagName === "INPUT" ||
                  candidate.tagName === "TEXTAREA" ||
                  candidate.isContentEditable)
        );
        if (candidate && candidate !== excludedEl && isEditable) {
            if (typeof candidate.addEventListener === "function") {
                this._trackedBlurListeners ??= new WeakMap();
                const prev = this._trackedBlurListeners.get(candidate);
                if (prev && typeof candidate.removeEventListener === "function") {
                    candidate.removeEventListener("blur", prev);
                }
                const onBlur = e2 => {
                    this._trackedBlurListeners.delete(candidate);
                    if (
                        this.activity &&
                        this._canReleaseInputLock(e2?.relatedTarget || null, candidate, null)
                    ) {
                        this.activity.isInputON = false;
                    }
                };
                this._trackedBlurListeners.set(candidate, onBlur);
                candidate.addEventListener("blur", onBlur, { once: true });
            }
            return false;
        }
        return !lockedByOtherWindow;
    }

    /**
     * Cleans up event listeners, pending timers, and destroys the widget window.
     */
    destroy() {
        this.isOpen = false;
        if (
            this._searchFocused &&
            this.activity &&
            this._canReleaseInputLock(null, this.searchInput)
        ) {
            this.activity.isInputON = false;
        }
        this._searchFocused = false;

        if (this._maximizeTimer !== null) {
            clearTimeout(this._maximizeTimer);
            this._maximizeTimer = null;
        }

        if (this._highlightTimers && this._highlightTimers.size > 0) {
            let released = false;
            for (const [block, timerId] of this._highlightTimers.entries()) {
                clearTimeout(timerId);
                if (
                    block &&
                    typeof block.unhighlight === "function" &&
                    !this._isPlaybackHighlighted(block)
                ) {
                    block.unhighlight();
                    released = true;
                }
            }
            this._highlightTimers.clear();
            if (released) {
                this._refreshStage();
            }
        }

        if (this.svg && this._onMouseDown) {
            this.svg.removeEventListener("mousedown", this._onMouseDown);
            this.svg.removeEventListener("touchstart", this._onMouseDown);
        }
        if (this._onMouseMove) {
            window.removeEventListener("mousemove", this._onMouseMove);
            window.removeEventListener("touchmove", this._onMouseMove);
        }
        if (this._onMouseUp) {
            window.removeEventListener("mouseup", this._onMouseUp);
            window.removeEventListener("touchend", this._onMouseUp);
            window.removeEventListener("touchcancel", this._onMouseUp);
        }
        if (this.viewport && this._onWheel) {
            this.viewport.removeEventListener("wheel", this._onWheel);
        }
        if (typeof pubsub !== "undefined" && typeof pubsub.off === "function") {
            if (this._onProjectLoadFinished) {
                pubsub.off("finishedLoading", this._onProjectLoadFinished);
            }
            if (this._onProjectLoadFailed) {
                pubsub.off("loadFailed", this._onProjectLoadFailed);
            }
        }

        if (this.widgetWindow && typeof this.widgetWindow.destroy === "function") {
            this.widgetWindow.destroy();
        }

        if (this.activity) {
            this.activity.codeMapWidget = null;
        }
    }
}

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.CallGraphWidget = CallGraphWidget;
        return { CallGraphWidget };
    });
} else if (typeof module !== "undefined" && module.exports) {
    module.exports = { CallGraphWidget };
}
