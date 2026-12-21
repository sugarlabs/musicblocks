/*
   exported LegoWidget
*/

/*
   global

   _, ManagedTimer, LegoBricksRows, LegoBricksLayout, LegoBricksExport, LegoBricksMedia,
   LegoBricksEyeDropper, LegoBricksColor, LegoBricksPlayback, LegoBricksVisualization
*/
/*
    Globals location
    - js/utils/utils.js
        _
    - js/utils/ManagedTimer.js
        ManagedTimer
    - js/widgets/LegoBricksRows.js, LegoBricksLayout.js, LegoBricksExport.js,
      LegoBricksMedia.js, LegoBricksEyeDropper.js, LegoBricksColor.js,
      LegoBricksPlayback.js, LegoBricksVisualization.js
        LegoBricksRows, LegoBricksLayout, LegoBricksExport, LegoBricksMedia,
        LegoBricksEyeDropper, LegoBricksColor, LegoBricksPlayback, LegoBricksVisualization
*/

/** AMD module dependencies for lazy loading. */
LegoWidget.dependencies = [
    "widgets/LegoBricksRows",
    "widgets/LegoBricksLayout",
    "widgets/LegoBricksExport",
    "widgets/LegoBricksMedia",
    "widgets/LegoBricksEyeDropper",
    "widgets/LegoBricksColor",
    "widgets/LegoBricksPlayback",
    "widgets/LegoBricksVisualization",
    "widgets/legobricks"
];

/**
 * Represents a LEGO Bricks Widget with Phrase Maker functionality.
 * @constructor
 */
function LegoWidget() {
    LegoWidget.installModules(this);

    // Matrix data structure with pitch mappings
    this.matrixData = {
        rows: [
            {
                type: "pitch",
                label: "High C (Do)",
                icon: "HighC.png",
                color: "pitch-row",
                note: "C5"
            },
            { type: "pitch", label: "B (Ti)", icon: "B.png", color: "pitch-row", note: "B4" },
            { type: "pitch", label: "A (La)", icon: "A.png", color: "pitch-row", note: "A4" },
            { type: "pitch", label: "G (So)", icon: "G.png", color: "pitch-row", note: "G4" },
            { type: "pitch", label: "F (Fa)", icon: "F.png", color: "pitch-row", note: "F4" },
            { type: "pitch", label: "E (Mi)", icon: "E.png", color: "pitch-row", note: "E4" },
            { type: "pitch", label: "D (Re)", icon: "D.png", color: "pitch-row", note: "D4" },
            {
                type: "pitch",
                label: "Middle C (Do)",
                icon: "MiddleC.png",
                color: "pitch-row",
                note: "C4"
            },
            {
                type: "pitch",
                label: "B (Low Ti)",
                icon: "LowB.png",
                color: "pitch-row",
                note: "B3"
            },
            {
                type: "pitch",
                label: "Low C (Low Do)",
                icon: "LowC.png",
                color: "pitch-row",
                note: "C3"
            },
            { type: "pitch", label: "Zoom Controls", icon: "LowC.png", color: "pitch-row" }
        ],
        columns: 8,
        selectedCells: new Set()
    };

    // Widget properties
    this.widgetWindow = null;
    this.activity = null;
    this.isPlaying = false;
    this.isDragging = false;
    this.currentZoom = 1;
    this.verticalSpacing = 50;
    this.imageWrapper = null;
    this.synth = null;
    this.selectedInstrument = "electronic synth";
    this.hasGeneratedVisualization = false; // Flag to prevent double PNG downloads
    this._polyphonicTimeout = null;
    this._resolvePolyphonicWait = null;
    this._playingNotes = new Set();
    this._polyphonicPlaybackId = 0;
    this._fileInput = null;
    this._animationFrameId = null;

    /**
     * Timer manager for managing all widget timeouts safely.
     * @type {ManagedTimer|null}
     * @private
     */
    this._timerManager = typeof ManagedTimer !== "undefined" ? new ManagedTimer() : null;

    /**
     * Fallback timeout tracking for test/runtime environments where ManagedTimer is unavailable.
     * @type {Set<number>}
     * @private
     */
    this._activeTimeouts = new Set();

    // Eye dropper and background color properties
    this.eyeDropperMode = false;
    this.selectedBackgroundColor = { name: "green", hue: 120 }; // Default green background
    this.eyeDropperCursor = null;

    // Drag handler references for cleanup
    this._dragMoveHandler = null;
    this._dragUpHandler = null;

    // Off-screen canvas for pixel sampling — created once per media load and
    // reused across all animation frames to avoid per-frame canvas allocations.
    this._offscreenCanvas = null;
    this._offscreenCtx = null;
    this._offscreenIsVideo = false;
    this._offscreenMediaElement = null;

    // Pitch block handling properties (similar to PhraseMaker)
    this.rowLabels = [];
    this.rowArgs = [];
    this._rowBlocks = [];
    this._rowMap = [];
    this._rowOffset = [];
    this._notesToPlay = []; // Array to store notes for action block export

    /**
     * Stops active playback, timers, media, and listeners, disposes synth instruments,
     * and resets transient session state. Shared by window close and re-initialization.
     *
     * @private
     * @returns {void}
     */
    this._cleanupResources = function () {
        this._stopPlayback();
        this._clearWidgetTimers();
        this._stopWebcam();
        this._deactivateEyeDropper();
        this._cleanupDragListeners();
        if (this._animationFrameId !== null) {
            cancelAnimationFrame(this._animationFrameId);
            this._animationFrameId = null;
        }
        if (this._fileInput !== null) {
            if (this._fileInput.parentNode) {
                this._fileInput.parentNode.removeChild(this._fileInput);
            }
            this._fileInput = null;
        }
        if (this.synth && typeof this.synth.disposeOwnedInstruments === "function") {
            this.synth.disposeOwnedInstruments();
        }
        this.synth = null;
        this.isDragging = false;
        this.eyeDropperMode = false;
        this.eyeDropperCursor = null;
        this.imageWrapper = null;
        this.webcamVideo = null;
        this._offscreenCanvas = null;
        this._offscreenCtx = null;
        this._offscreenIsVideo = false;
        this._offscreenMediaElement = null;
        this.scanningLines = null;
        this.colorData = [];
        this._notesToPlay = [];
        this.hasGeneratedVisualization = false;
        if (this._playingNotes) {
            this._playingNotes.clear();
        }
        if (this.matrixData && this.matrixData.selectedCells) {
            this.matrixData.selectedCells.clear();
        }
        this._clearRowScanHighlights();
    };

    /**
     * Highlights or clears a pitch row header in `rowHeaderTable` during
     * scanning or polyphonic playback to show the currently active color.
     *
     * @private
     * @param {number} rowIndex - Index into `matrixData.rows` / `rowHeaderTable.rows`.
     * @param {string|null} colorName - Detected color family name, or null to clear.
     * @returns {void}
     */
    this._setRowScanHighlight = function (rowIndex, colorName) {
        if (!this.rowHeaderTable || !this.rowHeaderTable.rows) return;
        const row = this.rowHeaderTable.rows[rowIndex];
        if (!row || !row.cells || !row.cells[0]) return;
        const rowData = this.matrixData && this.matrixData.rows && this.matrixData.rows[rowIndex];
        if (rowData && rowData.type !== "pitch") return;

        const labelCell = row.cells[0];
        const canQuery = typeof labelCell.querySelector === "function";
        const swatch = canQuery ? labelCell.querySelector('[data-role="row-swatch"]') : null;
        const existingBadge = canQuery ? labelCell.querySelector('[data-scan-badge="true"]') : null;
        const bgName = this.selectedBackgroundColor && this.selectedBackgroundColor.name;

        if (!colorName || colorName === bgName) {
            if (row.dataset) {
                delete row.dataset.activeColor;
            }
            if (labelCell.style) {
                labelCell.style.boxShadow = "";
            }
            if (swatch && swatch.style) {
                swatch.style.backgroundColor = "#fff";
                swatch.style.border = "";
                swatch.style.transform = "";
            }
            if (existingBadge) {
                existingBadge.remove();
            }
            return;
        }

        const hex = this._getColorHex(colorName);
        const contrast = this._getContrastColor(colorName);
        if (row.dataset) {
            row.dataset.activeColor = colorName;
        }
        if (labelCell.style) {
            labelCell.style.boxShadow = "inset 0 0 0 3px " + hex;
        }
        if (swatch && swatch.style) {
            swatch.style.backgroundColor = hex;
            swatch.style.border = "2px solid " + contrast;
            swatch.style.transform = "scale(1.15)";
        }

        const badge = existingBadge || document.createElement("span");
        if (!existingBadge) {
            badge.dataset.scanBadge = "true";
            badge.style.marginLeft = "auto";
            badge.style.padding = "2px 6px";
            badge.style.borderRadius = "10px";
            badge.style.fontSize = "11px";
            badge.style.lineHeight = "1.2";
            badge.style.textTransform = "uppercase";
            labelCell.appendChild(badge);
        }
        badge.textContent = colorName;
        badge.style.backgroundColor = hex;
        badge.style.color = contrast;
    };

    /**
     * Clears all active scan/playback highlights from the pitch row headers.
     *
     * @private
     * @returns {void}
     */
    this._clearRowScanHighlights = function () {
        if (!this.rowHeaderTable || !this.rowHeaderTable.rows) return;
        for (let i = 0; i < this.rowHeaderTable.rows.length; i++) {
            this._setRowScanHighlight(i, null);
        }
    };

    /**
     * Initializes the LEGO Widget with Phrase Maker functionality.
     * @param {object} activity - The activity object.
     * @returns {void}
     */
    this.init = function (activity) {
        if (this.running) {
            this._cleanupResources();
        }

        this.activity = activity;
        this.running = true;

        // Initialize audio synthesizer
        this._initAudio();

        const widgetWindow = this._createWidgetWindow();
        this._createToolbarButtons(widgetWindow);

        // Create main container
        this.createMainContainer();

        widgetWindow.sendToCenter();
        this.widgetWindow = widgetWindow;

        // Generate rows based on pitch blocks
        this._generateRowsFromPitchBlocks();

        // Re-initialize row headers with the dynamic rows
        this._initializeRowHeaders();

        this._scale();
        this.activity.textMsg(
            _(
                "LEGO Bricks - Phrase Maker with %s pitch rows (sorted by frequency, Instrument)"
            ).replace(/%s/g, this.rowLabels.length.toString())
        );
    };

    /**
     * Shows the widget.
     * @returns {void}
     */
    this.show = function () {
        if (this.widgetWindow) {
            this.widgetWindow.show();
        }
    };

    /**
     * Updates widget parameters.
     * @param {object} params - The parameters to update.
     * @returns {void}
     */
    this.updateParams = function (params) {
        // Handle parameter updates if needed
        if (params && params.zoom && this.zoomSlider) {
            this.zoomSlider.value = params.zoom;
            this._handleZoom();
        }
    };
}

LegoWidget.ICONSIZE = 32;
LegoWidget.WIDGETWIDTH = 1200;
LegoWidget.WIDGETHEIGHT = 700;
LegoWidget.ROW_HEIGHT = 40; // Fixed row height for both matrix and image canvas

// Hex codes for the color families used by the eye dropper and color
// detection visualization.
LegoWidget.COLOR_HEX_MAP = {
    red: "#FF0000",
    orange: "#FFA500",
    yellow: "#FFFF00",
    green: "#00FF00",
    blue: "#0000FF",
    purple: "#800080",
    pink: "#FFC0CB",
    cyan: "#00FFFF",
    magenta: "#FF00FF",
    white: "#FFFFFF",
    black: "#000000",
    gray: "#808080"
};

/**
 * Creates a thin vertical separator span used between toolbar control groups.
 * @returns {HTMLElement} The separator element.
 */
LegoWidget.createControlSeparator = () => {
    const separator = document.createElement("span");
    separator.textContent = "|";
    separator.style.margin = "0 8px";
    separator.style.color = "#888";
    return separator;
};

/**
 * Creates an absolutely-positioned, draggable-ready wrapper div for
 * displaying an uploaded image or webcam feed.
 * @returns {HTMLElement} The wrapper element.
 */
LegoWidget.createImageWrapper = () => {
    const wrapper = document.createElement("div");
    wrapper.style.position = "absolute";
    wrapper.style.left = "0px";
    wrapper.style.top = "0px";
    wrapper.style.transformOrigin = "top left";
    wrapper.style.cursor = "grab";
    return wrapper;
};

/**
 * Sets the methods of the LEGO Bricks modules (LegoBricksRows.js, LegoBricksLayout.js,
 * LegoBricksExport.js, LegoBricksMedia.js, LegoBricksEyeDropper.js, LegoBricksColor.js,
 * LegoBricksPlayback.js and LegoBricksVisualization.js) on a widget instance. Each module is a
 * function that assigns its methods to `this`, the same way the constructor used to, so the
 * methods stay own properties of the widget.
 *
 * RequireJS loads the modules before the widget is created (see LegoWidget.dependencies), so they
 * are always defined by the time the constructor runs.
 * @param {LegoWidget} widget - The widget being constructed.
 * @returns {void}
 * @throws {Error} If any module is missing. The error names the missing modules, and no module
 *     is installed, so a half-built widget is never returned.
 */
LegoWidget.installModules = function (widget) {
    const modules = {
        LegoBricksRows: typeof LegoBricksRows !== "undefined" ? LegoBricksRows : null,
        LegoBricksLayout: typeof LegoBricksLayout !== "undefined" ? LegoBricksLayout : null,
        LegoBricksExport: typeof LegoBricksExport !== "undefined" ? LegoBricksExport : null,
        LegoBricksMedia: typeof LegoBricksMedia !== "undefined" ? LegoBricksMedia : null,
        LegoBricksEyeDropper:
            typeof LegoBricksEyeDropper !== "undefined" ? LegoBricksEyeDropper : null,
        LegoBricksColor: typeof LegoBricksColor !== "undefined" ? LegoBricksColor : null,
        LegoBricksPlayback: typeof LegoBricksPlayback !== "undefined" ? LegoBricksPlayback : null,
        LegoBricksVisualization:
            typeof LegoBricksVisualization !== "undefined" ? LegoBricksVisualization : null
    };
    const missing = Object.keys(modules).filter(name => typeof modules[name] !== "function");
    if (missing.length > 0) {
        throw new Error("LegoWidget: LEGO Bricks module not loaded: " + missing.join(", "));
    }

    for (const name in modules) {
        modules[name].call(widget);
    }
};

if (typeof module !== "undefined") {
    module.exports = LegoWidget;
}
