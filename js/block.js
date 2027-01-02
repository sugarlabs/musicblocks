// Copyright (c) 2014-21 Walter Bender
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA
//

/* global

   addTemperamentToDictionary, base64Encode,
   ACCIDENTALLABELS, ACCIDENTALNAMES, blockBlocks, COLLAPSEBUTTON, COLLAPSETEXTX, COLLAPSETEXTY,
   createjs, DEFAULTACCIDENTAL, DEFAULTDRUM, DEFAULTEFFECT,
   DEFAULTFILTERTYPE, DEFAULTINTERVAL, DEFAULTINVERT, DEFAULTMODE,
   DEFAULTNOISE, DEFAULTOSCILLATORTYPE, DEFAULTTEMPERAMENT,
   announceToScreenReader, DEFAULTVOICE, DEGREES, delayExecution, deleteTemperamentFromList,
   DISABLEDFILLCOLOR, DISABLEDSTROKECOLOR, docById, DOUBLEFLAT,
   DOUBLESHARP, DRUMNAMES, EASTINDIANSOLFNOTES, EFFECTSNAMES,
    ErrorHandler, EXPANDBUTTON, FILTERTYPES, FLAT, getDrumName, getDrumSynthName,
   getModeNumbers, getNoiseName, getTemperament, getTemperamentKeys,
    getTemperamentsList, getTextWidth, hideDOMLabel, HIGHLIGHTSTROKECOLORS,
    i18nSolfege, INVERTMODES, isCustomTemperament, isEquallyTempered, last, MEDIASAFEAREA,
   NATURAL, NOISENAMES, NSYMBOLS, NUMBERBLOCKDEFAULT, OSCTYPES,
   PALETTEFILLCOLORS, PALETTEHIGHLIGHTCOLORS, PALETTESTROKECOLORS,
   piemenuAccidentals, piemenuBasic, piemenuBlockContext,
   piemenuBoolean, piemenuColor, piemenuCustomNotes, piemenuIntervals,
   piemenuModes, piemenuNoteValue, piemenuNumber, piemenuPitches,
   piemenuVoices, piemenuChords, platformColor, ProtoBlock, RSYMBOLS,
   retryWithBackoff, safeSVG, SCALENOTES, SHARP, SOLFATTRS, SOLFNOTES, splitScaleDegree,
   splitSolfege, STANDARDBLOCKHEIGHT, TEXTX, TEXTY,
    updateTemperaments, VALUETEXTX, DEFAULTCHORD, base64Encode,
   VOICENAMES, WESTERN2EISOLFEGENAMES, _THIS_IS_TURTLE_BLOCKS_,
   widgetWindows, Turtle, ManagedTimer
 */

/*
   Global locations
   - js/utils/utils.js
        _, getTextWidth, docById, safeSVG, delayExecution, hideDOMLabel
   - js/utils/musicutils.js
        getNoiseSynthName, getVoiceSynthName, getDrumSynthName, updateTemperaments,
        getModeNumbers, WESTERN2EISOLFEGENAMES, splitSolfege, i18nSolfege, DEFAULTTEMPERAMENT,
        DEFAULTNOISE, OSCTYPES, DEFAULTOSCILLATORTYPE, FILTERTYPES, DEFAULTFILTERTYPE,
        DEFAULTVOICE, DEFAULTEFFECT, DEFAULTDRUM, INVERTMODES, DEFAULTINVERT, DEFAULTINTERVAL,
        getNoiseName, getDrumName, splitScaleDegree, DEFAULTACCIDENTAL, DEFAULTMODE, SOLFNOTES
        ACCIDENTALLABELS, ACCIDENTALNAMES, SOLFATTRS, EASTINDIANSOLFNOTES, PreDefinedTemperaments,
        DEGREES, NATURAL, DOUBLEFLAT, DOUBLESHARP, FLAT, SHARP, RSYMBOLS, NSYMBOLS, SCALENOTES,
        getTemperamentsList, getTemperament, getTemperamentKeys, addTemperamentToDictionary,
        deleteTemperamentFromList
   - js/utils/synthutils.js
        NOISENAMES, VOICENAMES, DRUMNAMES, EFFECTSNAMES
   - js/turtledefs.js
        NUMBERBLOCKDEFAULT
   - js/artwork.js
        EXPANDBUTTON, COLLAPSEBUTTON, PALETTESTROKECOLORS, PALETTEFILLCOLORS, COLLAPSETEXTY,
        STANDARDBLOCKHEIGHT, COLLAPSETEXTX, MEDIASAFEAREA, VALUETEXTX, TEXTY, TEXTX,
        HIGHLIGHTSTROKECOLORS, PALETTEHIGHLIGHTCOLORS
   - js/protoblocks.js
        ProtoBlock 
   - js/js-export/export.js
   - js/logo.js
   - js/piemenus.js
        piemenuNumber, piemenuColor, piemenuNoteValue, piemenuBasic, piemenuBoolean, piemenuVoices,
        piemenuIntervals, piemenuAccidentals, piemenuModes, piemenuPitches, piemenuCustomNotes
   - js/piemenu-block-context.js
        piemenuBlockContext
   - js/utils/platformstyle.js
        platformColor
 */

/* exported Block */

// Length of a long touch

/**
 * Width of text in pixels.
 * @type {number}
 */
const TEXTWIDTH = 240; // 90

/**
 * Length of a string.
 * @type {number}
 */

const STRINGLEN = 9;
/**
 * Length of a long touch in milliseconds.
 * @type {number}
 */
const LONGPRESSTIME = 1500;

/**
 * Vertical flow dock types (including the switch/case docks), as opposed to argument docks.
 * @type {Set<string>}
 */
const FLOW_DOCK_TYPES = new Set(["in", "out", "vspacein", "vspaceout", "casein", "caseout"]);

/**
 * Formats a localized template containing `%s` placeholders sequentially.
 * @param {string} template - Translated string template.
 * @param {...string} args - Replacement values.
 * @returns {string}
 * @private
 */
const _formatMessage = (template, ...args) => {
    let idx = 0;
    return template.replace(/%s/g, () => (idx < args.length ? args[idx++] : "%s"));
};

// Blocks of the same kind share their artwork, so each distinct SVG is decoded once.
const MAX_ARTWORK_IMAGES = 512;
const _artworkImages = new Map();

/**
 * Get the image for some SVG data, reusing it if the same data was requested before.
 * @param {string} data - SVG data.
 * @returns {{img: HTMLImageElement, status: string}} - status is "loading", "ready" or "failed".
 * @private
 */
const _getArtworkImage = data => {
    let entry = _artworkImages.get(data);
    if (entry) {
        return entry;
    }

    const img = new Image();
    entry = { img, status: "loading" };
    img.onload = () => {
        entry.status = "ready";
        _scheduleDraw();
    };
    img.onerror = () => {
        entry.status = "failed";
        // The cache may have dropped this image and loaded the same SVG again since.
        if (_artworkImages.get(data) === entry) {
            _artworkImages.delete(data);
        }
        _scheduleDraw();
    };

    if (_artworkImages.size >= MAX_ARTWORK_IMAGES) {
        _artworkImages.delete(_artworkImages.keys().next().value);
    }
    _artworkImages.set(data, entry);
    img.src = "data:image/svg+xml;base64," + window.btoa(window.base64Encode(data));
    return entry;
};

// Draws run in request order, so older artwork never replaces newer artwork, and in
// short slices: one task per draw is slow for large projects, one big task freezes the page.
const DRAW_SLICE_MS = 25;
const _drawQueue = [];
let _drawTimer = null;

const _canDraw = () => _drawQueue.length > 0 && _drawQueue[0].entry.status !== "loading";

const _scheduleDraw = () => {
    if (_drawTimer === null && _canDraw()) {
        _drawTimer = setTimeout(_drawArtwork, 0);
    }
};

const _drawArtwork = () => {
    _drawTimer = null;
    // Browsers slow timers down in hidden tabs, where there is also no page to freeze.
    const sliceEnd = document.hidden ? Infinity : performance.now() + DRAW_SLICE_MS;
    try {
        while (_canDraw() && performance.now() < sliceEnd) {
            const { entry, callback, block } = _drawQueue.shift();
            // dispose() clears the container, so there is nothing left to draw on.
            if (entry.status === "ready" && block.container !== null) {
                callback(new createjs.Bitmap(entry.img), block);
            }
        }
    } finally {
        // Also reached when a callback throws, so one bad block cannot stall the rest.
        _scheduleDraw();
    }
};

/**
 * Async function to create bitmap from SVG data.
 * @param {string} data - SVG data.
 * @param {Function} callback - Callback function.
 * @param {Block} block - The block being drawn, passed on to the callback.
 * @private
 */
const _blockMakeBitmap = (data, callback, block) => {
    // Async creation of bitmap from SVG data.
    // Works with Chrome, Safari, Firefox (untested on IE).
    _drawQueue.push({ entry: _getArtworkImage(data), callback, block });
    _scheduleDraw();
};

// Optimization: Cache static DOM elements to avoid repetitive querySelector/getElementById calls
const _domCache = {
    wheelDiv: null,
    contextWheelDiv: null,
    helpfulWheelDiv: null,
    labelDiv: null
};

const _getStatic = id => {
    if (!_domCache[id]) {
        _domCache[id] = docById(id);
    }
    return _domCache[id];
};

/**
 * Define block instance objects and any methods that are intra-block.
 * Represents a block instance with associated methods.
 * @class
 */
class Block {
    /**
     * Creates an instance of Block.
     * @param {object} protoblock - The protoblock object.
     * @param {object} blocks - The blocks object.
     * @param {string} overrideName - The overridden name (if any).
     */
    constructor(protoblock, blocks, overrideName) {
        if (protoblock === null) {
            // console.debug("null protoblock sent to Block");
            return;
        }

        this.protoblock = protoblock;
        this.blocks = blocks;
        this.overrideName = overrideName;

        this.name = protoblock.name;
        this.activity = this.blocks.activity;

        // Cached index in blocks.blockList — set when block is added
        // to blockList. Avoids O(N) blockList.indexOf() lookups that
        // are scattered across the codebase (33+ call sites).
        this.blockIndex = -1;

        this.collapsed = false; // Is this collapsible block collapsed?
        this.inCollapsed = false; // Is this block in a collapsed stack?
        this.trash = false; // Is this block in the trash?
        this._viewportVisible = true; // Is this block within the current viewport?
        this.loadComplete = false; // Has the block finished loading?
        this.label = null; // Editable textview in DOM.
        this.labelattr = null; // Editable textview in DOM.
        this._boundExitKeyPressed = this._exitKeyPressed.bind(this);
        this.text = null; // A dynamically generated text label on block itself.
        this.value = null; // Value for number, text, and media blocks.
        this.privateData = null; // A block may have some private data,
        // e.g., nameboxes use this field to store
        // the box name associated with the block.
        this.customID = null; // Used by custom temperaments.
        this.image = protoblock.image; // The file path of the image.
        this.imageBitmap = null;
        this.controller = null; // Note blocks get a controller

        // All blocks have at a container and least one bitmap.
        this.container = null;
        this.bounds = null;
        this.width = 0;
        this.height = 0;
        this.hitHeight = 0;
        this.bitmap = null;
        this.highlightBitmap = null;
        this.disconnectedBitmap = null;
        this.disconnectedHighlightBitmap = null;

        // The svg from which the bitmaps are generated
        this.artwork = null;
        this.collapseArtwork = null;

        // Start and Action blocks has a collapse button
        this.collapseButtonBitmap = null;
        this.expandButtonBitmap = null;
        this.collapseBlockBitmap = null;
        this.highlightCollapseBlockBitmap = null;
        this.collapseText = null;

        this.size = 1; // Proto size is copied here.
        this.docks = []; // Proto dock is copied here.
        this.connections = [];

        // Keep track of clamp count for blocks with clamps.
        this.clampCount = [1, 1];
        this.argClampSlots = [1];

        // Some blocks have some post process after they are first loaded.
        this.postProcess = null;
        this.postProcessArg = this;

        // Lock on label change
        this._labelLock = false;
        this._piemenuExitTime = null;
        this._triggerLongPress = false;
        this._longPressButton = 0;

        // Don't trigger notes on top of each other.
        this._triggerLock = false;

        // Manual accidental override from pitch pie menu (Issue #9003)
        this.manualAccidental = null;

        // If we update the parameters of a meter block, we have extra
        // actions to attend to.
        this._check_meter_block = null;

        // Mouse position in events
        this.original = { x: 0, y: 0 };
        this.offset = { x: 0, y: 0 };

        // Track temporary drag scaling used when hovering over trash.
        this._trashHoverScaled = false;
        this._trashHoverGroupState = null;
        this._dragPointerDown = false;
        this.accessibleElement = null;
    }

    /**
     * Animate the current drag group scale while hovering over trash.
     * @param {boolean} isOverTrash
     * @param {number} dx
     * @param {number} dy
     * @param {boolean} immediate
     * @returns {void}
     */
    _setDragGroupTrashHoverScale(isOverTrash, dx = 0, dy = 0, immediate = false) {
        const thisBlock = this.blockIndex;
        const duration = immediate ? 0 : 140;
        const shrinkRatio = 0.5;
        const epsilon = 0.001;

        const getGroupOrigin = positions => {
            let originX = Infinity;
            let originY = Infinity;
            positions.forEach(pos => {
                originX = Math.min(originX, pos.x);
                originY = Math.min(originY, pos.y);
            });
            return { x: originX, y: originY };
        };

        // Initialize only when first entering trash; otherwise normal dragging should stay untouched.
        if (isOverTrash && !this._trashHoverGroupState) {
            const activeDragGroup =
                this.blocks.dragGroup && this.blocks.dragGroup.length > 0
                    ? [...this.blocks.dragGroup]
                    : [thisBlock];
            const blockStates = [];
            activeDragGroup.forEach(blockId => {
                const block = this.blocks.blockList[blockId];
                if (!block || !block.container) {
                    return;
                }
                blockStates.push({
                    id: blockId,
                    x: block.container.x,
                    y: block.container.y,
                    scaleX: block.container.scaleX ?? 1,
                    scaleY: block.container.scaleY ?? 1
                });
            });

            if (blockStates.length === 0) {
                return;
            }

            const origin = getGroupOrigin(blockStates);
            this._trashHoverGroupState = {
                ratio: shrinkRatio,
                originX: origin.x,
                originY: origin.y,
                blocks: blockStates
            };
        }

        // Keep logical (unscaled) baseline aligned with user dragging while hover-state exists.
        if (this._trashHoverGroupState) {
            this._trashHoverGroupState.originX += dx;
            this._trashHoverGroupState.originY += dy;
            this._trashHoverGroupState.blocks.forEach(entry => {
                entry.x += dx;
                entry.y += dy;
            });
        }

        if (!this._trashHoverGroupState) {
            return;
        }

        const state = this._trashHoverGroupState;
        state.ratio = shrinkRatio;
        const blocksToApply = state.blocks;

        for (let b = 0; b < blocksToApply.length; b++) {
            const item = blocksToApply[b];
            const blockId = item.id;
            const block = this.blocks.blockList[blockId];
            if (!block || !block.container) {
                continue;
            }

            let targetScaleX;
            let targetScaleY;
            let targetX = block.container.x;
            let targetY = block.container.y;

            if (isOverTrash) {
                targetScaleX = item.scaleX * state.ratio;
                targetScaleY = item.scaleY * state.ratio;
                targetX = state.originX + (item.x - state.originX) * state.ratio;
                targetY = state.originY + (item.y - state.originY) * state.ratio;
            } else {
                targetScaleX = item.scaleX;
                targetScaleY = item.scaleY;
                targetX = item.x;
                targetY = item.y;
            }

            if (
                block._trashHoverScaled === isOverTrash &&
                Math.abs((block.container.scaleX ?? 1) - targetScaleX) < epsilon &&
                Math.abs((block.container.scaleY ?? 1) - targetScaleY) < epsilon &&
                Math.abs(block.container.x - targetX) < epsilon &&
                Math.abs(block.container.y - targetY) < epsilon
            ) {
                continue;
            }

            block._trashHoverScaled = isOverTrash;
            createjs.Tween.get(block.container, { override: true }).to(
                { x: targetX, y: targetY, scaleX: targetScaleX, scaleY: targetScaleY },
                duration
            );
        }

        if (!isOverTrash && immediate) {
            this._trashHoverGroupState = null;
        }

        this.activity.refreshCanvas();
    }

    /**
     * Internal function for creating cache with workaround for a race condition.
     * @private
     * @param {Function} callback - The callback function to execute after creating the cache.
     * @param {Array} args - The arguments to pass to the callback function.
     * @returns {Promise} - A promise that resolves when the cache is created successfully.
     * @throws {Error} - Throws an error if cache creation fails after multiple attempts.
     */
    _createCache(callback, args) {
        const that = this;
        const MAX_RETRIES = 20;
        const INITIAL_DELAY = 50;

        return retryWithBackoff({
            check: () => {
                that.bounds = that.container.getBounds();
                return that.bounds;
            },
            onSuccess: bounds => {
                // Cache at canvas resolution so text and edges stay sharp.
                that.container.cache(
                    bounds.x,
                    bounds.y,
                    bounds.width,
                    bounds.height,
                    that.activity.turtleBlocksScale
                );
                callback(that, args);
            },
            onRetry: () => {
                that.regenerateArtwork(true, []);
            },
            maxRetries: MAX_RETRIES,
            initialDelay: INITIAL_DELAY,
            errorMessage: "COULD NOT CREATE CACHE"
        });
    }

    /**
     * Internal function for updating the cache with workaround for a race condition.
     * @private
     * @returns {Promise} - A promise that resolves when the cache is updated successfully.
     * @throws {Error} - Throws an error if cache update fails after multiple attempts.
     */
    updateCache() {
        const that = this;

        // If the container has no active bitmap cache (e.g., trashed
        // blocks whose cache was freed), skip the update silently.
        if (that.container && !that.container.bitmapCache) {
            return Promise.resolve();
        }

        const MAX_RETRIES = 15;
        const INITIAL_DELAY = 100;

        return retryWithBackoff({
            check: () => that.bounds !== null && that.container && that.container.bitmapCache,
            onSuccess: () => {
                that.container.updateCache();
                that.activity.refreshCanvas();
            },
            maxRetries: MAX_RETRIES,
            initialDelay: INITIAL_DELAY,
            errorMessage: "COULD NOT UPDATE CACHE"
        });
    }

    /**
     * Checks if the block should be ignored for certain operations.
     * @returns {boolean} - Returns true if the block should be ignored, otherwise false.
     */
    ignore() {
        if (this.bitmap === null) {
            return true;
        }

        if (this.name === "hidden") {
            return true;
        }

        if (this.name === "hiddennoflow") {
            return true;
        }

        if (this.trash) {
            return true;
        }

        if (this.inCollapsed) {
            return true;
        }

        if (this.disconnectedBitmap !== null && this.disconnectedHighlightBitmap !== null) {
            if (
                !this.bitmap.visible &&
                (this.highlightBitmap === null || !this.highlightBitmap.visible) &&
                !this.disconnectedBitmap.visible &&
                !this.disconnectedHighlightBitmap.visible
            ) {
                if (this.collapseBlockBitmap === null) {
                    return true;
                } else if (
                    !this.collapseBlockBitmap.visible &&
                    (this.highlightCollapseBlockBitmap === null ||
                        !this.highlightCollapseBlockBitmap.visible)
                ) {
                    return true;
                }
            }
        } else {
            if (
                !this.bitmap.visible &&
                (this.highlightBitmap === null || !this.highlightBitmap.visible)
            ) {
                if (this.collapseBlockBitmap === null) {
                    return true;
                } else if (
                    !this.collapseBlockBitmap.visible &&
                    (this.highlightCollapseBlockBitmap === null ||
                        !this.highlightCollapseBlockBitmap.visible)
                ) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Checks if the block is off-screen based on the provided boundary.
     * @param {object} boundary - The boundary object representing the canvas dimensions.
     * @returns {boolean} - Returns true if the block is off-screen, otherwise false.
     */
    offScreen(boundary) {
        return !this.trash && boundary.offScreen(this.container.x, this.container.y);
    }

    /**
     * Copies the size from the protoblock to the current block.
     * @returns {void}
     */
    copySize() {
        this.size = this.protoblock.size;
    }

    hasCapability(name) {
        if (this.protoblock && typeof this.protoblock.hasCapability === "function") {
            return this.protoblock.hasCapability(name);
        }

        if (
            this.protoblock &&
            this.protoblock.capabilities &&
            Object.prototype.hasOwnProperty.call(this.protoblock.capabilities, name)
        ) {
            return !!this.protoblock.capabilities[name];
        }

        return false;
    }

    getCapability(name) {
        if (this.protoblock && typeof this.protoblock.getCapability === "function") {
            return this.protoblock.getCapability(name);
        }

        if (
            this.protoblock &&
            this.protoblock.capabilities &&
            Object.prototype.hasOwnProperty.call(this.protoblock.capabilities, name)
        ) {
            return this.protoblock.capabilities[name];
        }

        return undefined;
    }

    /**
     * Retrieves information about the block.
     * @returns {string} - Information about the block.
     */
    getInfo() {
        return this.name + " block";
    }

    /**
     * Checks if the block is collapsible.
     * @returns {boolean} - Returns true if the block is collapsible, otherwise false.
     */
    isCollapsible() {
        return this.hasCapability("collapsible");
    }

    /**
     * Checks if the block is inline collapsible.
     * @returns {boolean} - Returns true if the block is inline collapsible, otherwise false.
     */
    isInlineCollapsible() {
        return this.hasCapability("inlineCollapsible");
    }

    /**
     * Clean up and dispose of block resources to prevent memory leaks and circular references
     * @public
     * @returns {void}
     */
    dispose() {
        if (
            Array.isArray(this.connections) &&
            this.blocks &&
            Array.isArray(this.blocks.blockList)
        ) {
            const thisIdx = this.blockIndex;
            for (let i = 0; i < this.connections.length; i++) {
                const connId = this.connections[i];
                if (connId !== null && connId !== undefined && this.blocks.blockList[connId]) {
                    const connBlock = this.blocks.blockList[connId];
                    if (Array.isArray(connBlock.connections)) {
                        for (let j = 0; j < connBlock.connections.length; j++) {
                            if (connBlock.connections[j] === thisIdx) {
                                connBlock.connections[j] = null;
                            }
                        }
                    }
                }
            }
        }
        this.connections = [];

        if (this.label && this.label.parentNode) {
            this.label.parentNode.removeChild(this.label);
        }
        if (this.labelattr && this.labelattr.parentNode) {
            this.labelattr.parentNode.removeChild(this.labelattr);
        }
        this.label = null;
        this.labelattr = null;
        this._removeAccessibleElement();

        if (this.container) {
            if (typeof this.container.removeAllEventListeners === "function") {
                this.container.removeAllEventListeners();
            }
            if (typeof this.container.removeAllChildren === "function") {
                this.container.removeAllChildren();
            }
            if (typeof this.container.uncache === "function") {
                this.container.uncache();
            }
            if (this.container.parent && typeof this.container.parent.removeChild === "function") {
                this.container.parent.removeChild(this.container);
            }
            this.container = null;
        }

        this.bitmap = null;
        this.highlightBitmap = null;
        this.disconnectedBitmap = null;
        this.disconnectedHighlightBitmap = null;
        this.collapseButtonBitmap = null;
        this.expandButtonBitmap = null;
        this.collapseBlockBitmap = null;
        this.highlightCollapseBlockBitmap = null;
        this.imageBitmap = null;

        this.artwork = null;
        this.collapseArtwork = null;
        this.text = null;
        this.value = null;
        this.privateData = null;
        this.postProcessArg = null;
        this.controller = null;

        this.protoblock = null;
        this.blocks = null;
        this.activity = null;
    }

    /**
     * Show the highlight artwork.
     * @public
     * @returns {void}
     */
    highlight() {
        if (this.trash) {
            return;
        }

        if (this.inCollapsed) {
            // In collapsed, so do nothing.
            return;
        }

        if (this.container === null || !this.container.visible) {
            // block is hidden or uninitialized, so do nothing.
            return;
        }

        if (this.disconnectedBitmap !== null) {
            if (!this.bitmap.visible && !this.disconnectedBitmap.visible) {
                // block is hidden, so do nothing.
                return;
            }
        } else if (this.bitmap === null || !this.bitmap.visible) {
            return;
        }

        // Always hide the non-highlighted artwork.
        if (this.container !== null) {
            this.container.visible = true;
        }
        if (this.bitmap !== null) {
            this.bitmap.visible = false;
        }
        if (this.disconnectedBitmap !== null) {
            this.disconnectedBitmap.visible = false;
        }

        // If it is a collapsed collapsable, highlight the collapsed state.
        if (this.collapsed) {
            // Show the highlighted collapsed artwork.
            if (this.highlightCollapseBlockBitmap !== null) {
                this.highlightCollapseBlockBitmap.visible = true;
            }

            if (this.collapseText !== null) {
                this.collapseText.visible = true;
            }

            // and hide the unhighlighted collapsed artwork...
            if (this.collapseBlockBitmap !== null) {
                this.collapseBlockBitmap.visible = false;
            }

            // but not the uncollapsed highlighted artwork.
            if (this.highlightBitmap !== null) {
                this.highlightBitmap.visible = false;
            }
            if (this.disconnectedHighlightBitmap !== null) {
                this.disconnectedHighlightBitmap.visible = false;
            }
        } else {
            // Show the highlighted artwork.
            // If the block is disconnected, use the disconnected bitmap.
            if (this.isDisconnected()) {
                if (this.disconnectedHighlightBitmap !== null) {
                    this.disconnectedHighlightBitmap.visible = true;
                }
                if (this.highlightBitmap !== null) {
                    this.highlightBitmap.visible = false;
                }
            } else {
                if (this.disconnectedHighlightBitmap !== null) {
                    this.disconnectedHighlightBitmap.visible = false;
                }

                if (this.highlightBitmap !== null) {
                    this.highlightBitmap.visible = true;
                }
            }

            // If it is an uncollapsed collapsable, make sure the
            // collapsed artwork is hidden.
            if (this.isCollapsible()) {
                // There could be a race condition when making a
                // new action block.
                if (this.collapseText !== null) {
                    this.collapseText.visible = false;
                }

                if (this.collapseBlockBitmap !== null) {
                    this.collapseBlockBitmap.visible = false;
                }

                if (this.highlightCollapseBlockBitmap !== null) {
                    this.highlightCollapseBlockBitmap.visible = false;
                }
            }
        }

        if (this._viewportVisible !== false) {
            this.updateCache();
        }
    }

    /**
     * Remove highlight from block.
     * @public
     * @returns {void}
     */
    unhighlight() {
        if (this.trash) {
            return;
        }

        if (this.inCollapsed) {
            // In collapsed, so do nothing.
            return;
        }

        if (this.bitmap === null) {
            // console.debug("bitmap not ready");
            return;
        }

        // Always hide the highlighted artwork.
        if (this.highlightBitmap !== null) {
            this.highlightBitmap.visible = false;
        }
        if (this.disconnectedHighlightBitmap !== null) {
            this.disconnectedHighlightBitmap.visible = false;
        }

        if (this.container !== null) {
            this.container.visible = true;
        }

        // If it is a collapsed collapsable, unhighlight the collapsed state.
        if (this.collapsed) {
            // Show the unhighlighted collapsed artwork.'
            // We may have a race condition...
            if (this.collapseBlockBitmap !== null) {
                this.collapseBlockBitmap.visible = true;
            }

            if (this.collapseText !== null) {
                this.collapseText.visible = true;
            }

            // but not the highlighted collapsed artwork...
            if (this.highlightCollapseBlockBitmap !== null) {
                this.highlightCollapseBlockBitmap.visible = false;
            }

            // and not the uncollapsed artwork.
            if (this.bitmap !== null) {
                this.bitmap.visible = false;
            }
        } else {
            // If the block is disconnected, use the disconnected bitmap.
            if (this.isDisconnected()) {
                if (this.disconnectedBitmap !== null) {
                    this.disconnectedBitmap.visible = true;
                }
                if (this.bitmap !== null) {
                    this.bitmap.visible = false;
                }
            } else {
                if (this.disconnectedBitmap !== null) {
                    this.disconnectedBitmap.visible = false;
                }

                if (this.bitmap !== null) {
                    this.bitmap.visible = true;
                }
            }

            if (this.container !== null) {
                this.container.visible = true;
            }

            if (this.isCollapsible()) {
                // There could be a race condition when making a
                // new action block.
                if (this.collapseText !== null) {
                    this.collapseText.visible = false;
                }

                if (this.collapseBlockBitmap !== null) {
                    this.collapseBlockBitmap.visible = false;
                }

                if (this.highlightCollapseBlockBitmap !== null) {
                    this.highlightCollapseBlockBitmap.visible = false;
                }
            }
        }

        if (this._viewportVisible !== false) {
            this.updateCache();
        }
    }

    unhighlightSelectedBlocks(blk, selection) {
        if (selection) {
            this.blocks.unhighlight(blk, true);
            if (!this.collapsed && this.disconnectedBitmap !== null) {
                this.disconnectedBitmap.visible = true;
            }
            this.updateCache();
        }
    }

    /**
     * Resize and update number of slots in argClamp.
     * @public
     * @param slotList - how many slots to use
     * @returns {void}
     */
    updateArgSlots(slotList) {
        this.argClampSlots = slotList;
        this._newArtwork(0);
        this.regenerateArtwork(false);
    }

    /**
     * Resize an expandable block.
     * @public
     * @param clamp - which clamp to update (ifthenelse has 2 clamps)
     * @param plusMinus - how many slots to add or subtract
     * @returns {void}
     */
    updateSlots(clamp, plusMinus) {
        this.clampCount[clamp] += plusMinus;
        this._newArtwork(plusMinus);
        this.regenerateArtwork(false);
    }

    /**
     * If the block scale changes, we need to regenerate the artwork and recalculate the hitarea.
     * @public
     * @param scale - new block scale
     * @returns {void}
     */
    resize(scale) {
        /**
         * After the new artwork is created, this function is used to add decorations.
         * @returns {void}
         * @public
         */
        this.postProcess = () => {
            if (this.imageBitmap !== null) {
                this._positionMedia(
                    this.imageBitmap,
                    this.imageBitmap.image.width,
                    this.imageBitmap.image.height,
                    scale
                );
                const zIndex = this.container.children.length - 1;
                this.container.setChildIndex(this.imageBitmap, zIndex);
            }

            if (this.name === "start") {
                // Rescale the decoration on the start blocks.
                for (let t = 0; t < this.activity.turtles.getTurtleCount(); t++) {
                    if (this.activity.turtles.getTurtle(t).startBlock === this) {
                        this.activity.turtles.getTurtle(t).resizeDecoration(scale, this.width);
                        this._ensureDecorationOnTop();
                        break;
                    }
                }
            } else if (this.isCollapsible()) {
                this._ensureDecorationOnTop();
            }

            this.updateCache();
            this._calculateBlockHitArea();

            // If it is in the trash, make sure it remains hidden.
            if (this.trash) this.hide();
        };

        this.postProcessArg = this;

        this.protoblock.scale = scale;
        this._newArtwork(0);
        this.regenerateArtwork(true, []);

        if (this.text !== null) {
            this._positionText(scale);
        }

        if (this.container !== null) {
            /**
             * After new buttons are creates, they are cached and a new hit are is calculated.
             * @private
             * @param that - = this = container
             * @returns {void}
             */
            const _postProcess = that => {
                that.collapseButtonBitmap.scaleX =
                    that.collapseButtonBitmap.scaleY =
                    that.collapseButtonBitmap.scale =
                        scale / 3;
                that.expandButtonBitmap.scaleX =
                    that.expandButtonBitmap.scaleY =
                    that.expandButtonBitmap.scale =
                        scale / 3;
                that.updateCache();
                that._calculateBlockHitArea();
            };

            if (this.isCollapsible()) {
                this._generateCollapseArtwork(_postProcess);
                const fontSize = 10 * scale;
                this.collapseText.font = fontSize + "px Sans";
                this._positionCollapseLabel(scale);
            }
        }
    }

    /**
     * Create new artwork for a block.
     * @private
     * @param plusMinus - specifies how much a clamp block expands or contracts
     * @returns {void}
     */
    _newArtwork(plusMinus) {
        let proto, obj;
        if (this.isInlineCollapsible()) {
            proto = new ProtoBlock("collapse-note");
            proto.scale = this.protoblock.scale;
            if (this.name === "interval") {
                proto.extraWidth = 80;
            } else {
                proto.extraWidth = 50;
            }
            proto.zeroArgBlock();
            obj = proto.generator();
            this.collapseArtwork = obj[0];
            obj = this.protoblock.generator(this.clampCount[0]);
        } else if (this.isCollapsible()) {
            proto = new ProtoBlock("collapse");
            proto.scale = this.protoblock.scale;
            proto.extraWidth = 50;
            proto.basicBlockCollapsed();
            obj = proto.generator();
            this.collapseArtwork = obj[0];
            obj = this.protoblock.generator(this.clampCount[0]);
        } else if (this.name === "ifthenelse") {
            obj = this.protoblock.generator(this.clampCount[0], this.clampCount[1]);
        } else if (this.protoblock.style === "clamp") {
            obj = this.protoblock.generator(this.clampCount[0]);
        } else if (this.protoblock.style === "argflowclamp") {
            obj = this.protoblock.generator(this.clampCount[0]);
        } else {
            switch (this.name) {
                case "equal":
                case "greater":
                case "less":
                    obj = this.protoblock.generator(this.clampCount[0], this.clampCount[1]);
                    this.size += plusMinus;
                    break;
                case "makeblock":
                case "calcArg":
                case "doArg":
                case "namedcalcArg":
                case "nameddoArg":
                    obj = this.protoblock.generator(this.argClampSlots);
                    this.size = 2;
                    for (let i = 0; i < this.argClampSlots.length; i++) {
                        this.size += this.argClampSlots[i];
                    }
                    this.docks = [];
                    this.docks.push([obj[1][0][0], obj[1][0][1], this.protoblock.dockTypes[0]]);
                    break;
                default:
                    if (this.isArgBlock()) {
                        obj = this.protoblock.generator(this.clampCount[0], this.clampCount[1]);
                    } else if (this.isTwoArgBlock()) {
                        obj = this.protoblock.generator(this.clampCount[0], this.clampCount[1]);
                    } else {
                        obj = this.protoblock.generator();
                    }
                    this.size += plusMinus;
                    break;
            }
        }

        switch (this.name) {
            case "nameddoArg":
                for (let i = 1; i < obj[1].length - 1; i++) {
                    this.docks.push([obj[1][i][0], obj[1][i][1], "anyin"]);
                }
                this.docks.push([obj[1][2][0], obj[1][2][1], "in"]);
                break;
            case "namedcalcArg":
                for (let i = 1; i < obj[1].length; i++) {
                    this.docks.push([obj[1][i][0], obj[1][i][1], "anyin"]);
                }
                break;
            case "doArg":
                this.docks.push([obj[1][1][0], obj[1][1][1], this.protoblock.dockTypes[1]]);
                for (let i = 2; i < obj[1].length - 1; i++) {
                    this.docks.push([obj[1][i][0], obj[1][i][1], "anyin"]);
                }
                this.docks.push([obj[1][3][0], obj[1][3][1], "in"]);
                break;
            case "makeblock":
            case "calcArg":
                this.docks.push([obj[1][1][0], obj[1][1][1], this.protoblock.dockTypes[1]]);
                for (let i = 2; i < obj[1].length; i++) {
                    this.docks.push([obj[1][i][0], obj[1][i][1], "anyin"]);
                }
                break;
            default:
                break;
        }

        // Save new artwork and dock positions.
        this.artwork = obj[0];
        for (let i = 0; i < this.docks.length; i++) {
            this.docks[i][0] = obj[1][i][0];
            this.docks[i][1] = obj[1][i][1];
        }

        this.width = obj[2];
        this.height = obj[3];
        this.hitHeight = obj[4];
        if (this.blockIndex >= 0 && this.blocks._updateViewportGrid) {
            this.blocks._updateViewportGrid(this.blockIndex);
        }
    }

    /**
     * Load any artwork associated with the block and create any extra parts. Image components are
     * loaded asynchronously so most the work happens in callbacks.
     * We also need a text label for some blocks. For number and text blocks, this is the primary
     * label; for parameter blocks, this is used to display the current block value.
     * @public
     * @returns {void}
     */
    imageLoad() {
        const fontSize = 10 * this.protoblock.scale;
        this.text = new createjs.Text("", fontSize + "px Sans", platformColor.blockText);
        this.generateArtwork(true, []);
    }

    /**
     * Add an image to a block.
     * @private
     * @returns {void}
     */
    _addImage() {
        const image = new Image();
        const that = this;

        /**
         * The loader.
         * @private
         * @returns {void}
         */
        image.onload = () => {
            const bitmap = new createjs.Bitmap(image);
            // Don't override the image on a media block.
            if (that.name === "media") {
                for (let i = 0; i < that.container.children.length; i++) {
                    if (that.container.children[i].name === "media") {
                        return;
                    }
                }
            }
            bitmap.name = "media";
            that.container.addChild(bitmap);
            that._positionMedia(bitmap, image.width, image.height, that.protoblock.scale);
            /*
            that._positionMedia(
                bitmap,
                image.width,
                image.height,
                that.protoblock.scale
            );
            */
            that.imageBitmap = bitmap;
            that.updateCache();
        };

        if (this.image.search("xmlns") !== -1) {
            image.src = "data:image/svg+xml;base64," + window.btoa(window.base64Encode(this.image));
        } else {
            image.src = this.image;
        }
    }

    /**
     * Sometimes (in the case of namedboxes and nameddos) we need to regenerate the artwork
     * associated with a block.
     * @public
     * @param collapse -is the collapse artwork also generated?
     * @returns {void}
     */
    regenerateArtwork(collapse) {
        // First we need to remove the old artwork.
        if (this.bitmap !== null) {
            this.container.removeChild(this.bitmap);
        }

        if (this.highlightBitmap !== null) {
            this.container.removeChild(this.highlightBitmap);
        }

        if (this.disconnectedBitmap !== null) {
            this.container.removeChild(this.disconnectedBitmap);
        }

        if (this.disconnectedHighlightBitmap !== null) {
            this.container.removeChild(this.disconnectedHighlightBitmap);
        }

        if (collapse && this.collapseBlockBitmap !== null) {
            this.container.removeChild(this.collapseButtonBitmap);
            this.container.removeChild(this.expandButtonBitmap);
            this.container.removeChild(this.collapseBlockBitmap);
            this.container.removeChild(this.highlightCollapseBlockBitmap);
        }

        // Temporarily remove imageBitmap to prevent it from corrupting bounds during regeneration
        let tempImageBitmap = null;
        if (this.imageBitmap !== null) {
            tempImageBitmap = this.imageBitmap;
            this.container.removeChild(this.imageBitmap);
            this.imageBitmap = null;
        }

        // Then we generate new artwork.
        this.generateArtwork(false);

        // Restore the imageBitmap after artwork generation
        if (tempImageBitmap !== null) {
            this.imageBitmap = tempImageBitmap;
            this.container.addChild(this.imageBitmap);
            this._positionMedia(
                this.imageBitmap,
                this.imageBitmap.image.width,
                this.imageBitmap.image.height,
                this.protoblock.scale
            );
            const zIndex = this.container.children.length - 1;
            this.container.setChildIndex(this.imageBitmap, zIndex);
        }
    }

    /**
     * Generate the artwork for a block.
     * @public
     * @param firstTime - the first time, add the event handlers
     * @returns {void}
     */
    generateArtwork(firstTime) {
        // Get the block labels from the protoblock.
        const that = this;
        const thisBlock = this.blockIndex;
        let block_label = "";

        /**
         * Processes and creates various bitmaps for the block.
         * @param {PIXI.Bitmap} bitmap - The bitmap to process.
         * @param {object} that - Reference to the current object.
         */
        const __processHighlightBitmap = (bitmap, that) => {
            if (that.highlightBitmap !== null) {
                that.container.removeChild(that.highlightBitmap);
            }

            that.highlightBitmap = bitmap;
            that.container.addChild(that.highlightBitmap);
            that.highlightBitmap.x = 0;
            that.highlightBitmap.y = 0;
            that.highlightBitmap.name = "bmp_highlight_" + thisBlock;
            if (!that.activity.logo.runningLilypond) {
                that.highlightBitmap.cursor = "pointer";
            }
            // Hide highlight bitmap to start.
            that.highlightBitmap.visible = false;

            // At me point, it should be safe to calculate the
            // bounds of the container and cache its contents.
            if (!firstTime) {
                that.container.uncache();
            }

            const __callback = (that, firstTime) => {
                that.activity.refreshCanvas();
                const thisBlock = that.blockIndex;

                if (firstTime) {
                    that._loadEventHandlers();
                    if (that.image !== null) {
                        that._addImage();
                    }

                    that._finishImageLoad();
                } else {
                    if (that.isCollapsible()) {
                        that._ensureDecorationOnTop();
                    }

                    // Adjust the docks.
                    that.blocks.adjustDocks(thisBlock, true);

                    // Adjust the text position.
                    that._positionText(that.protoblock.scale);

                    if (that.isCollapsible()) {
                        that.bitmap.visible = !that.collapsed;
                        that.highlightBitmap.visible = false;
                        that.updateCache();
                    }

                    if (that.postProcess !== null) {
                        that.postProcess(that.postProcessArg);
                        that.postProcess = null;
                    }
                }
            };

            that._createCache(__callback, firstTime);
        };

        /**
         * Processes and creates the disconnect highlight bitmap for the block.
         * @param {PIXI.Bitmap} bitmap - The bitmap to process.
         * @param {object} that - Reference to the current object.
         */
        const __processDisconnectedHighlightBitmap = (bitmap, that) => {
            if (that.disconnectedHighlightBitmap !== null) {
                that.container.removeChild(that.disconnectedHighlightBitmap);
            }

            that.disconnectedHighlightBitmap = bitmap;
            that.container.addChild(that.disconnectedHighlightBitmap);
            that.disconnectedHighlightBitmap.x = 0;
            that.disconnectedHighlightBitmap.y = 0;
            that.disconnectedHighlightBitmap.name = "bmp_disconnect_highlight_" + thisBlock;
            if (!that.activity.logo.runningLilypond) {
                that.disconnectedHighlightBitmap.cursor = "pointer";
            }
            // Hide disconnected bitmap to start.
            that.disconnectedHighlightBitmap.visible = false;
            let artwork;
            if (that.protoblock.disabled) {
                artwork = that.artwork
                    .replace(/fill_color/g, DISABLEDFILLCOLOR)
                    .replace(/stroke_color/g, DISABLEDSTROKECOLOR)
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", safeSVG(block_label));
            } else {
                artwork = that.artwork
                    .replace(/fill_color/g, PALETTEHIGHLIGHTCOLORS[that.protoblock.palette.name])
                    .replace(/stroke_color/g, HIGHLIGHTSTROKECOLORS[that.protoblock.palette.name])
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", safeSVG(block_label));
            }

            for (let i = 1; i < that.protoblock.staticLabels.length; i++) {
                artwork = artwork.replace("arg_label_" + i, that.protoblock.staticLabels[i]);
            }

            _blockMakeBitmap(artwork, __processHighlightBitmap, that);
        };

        /**
         * Processes and creates the disconnect bitmap for the block.
         * @param {PIXI.Bitmap} bitmap - The bitmap to process.
         * @param {object} that - Reference to the current object.
         */
        const __processDisconnectedBitmap = (bitmap, that) => {
            if (that.disconnectedBitmap !== null) {
                that.container.removeChild(that.disconnectedBitmap);
            }

            that.disconnectedBitmap = bitmap;
            that.container.addChild(that.disconnectedBitmap);
            that.disconnectedBitmap.x = 0;
            that.disconnectedBitmap.y = 0;
            that.disconnectedBitmap.name = "bmp_disconnect_" + thisBlock;
            if (!that.activity.logo.runningLilypond) {
                that.disconnectedBitmap.cursor = "pointer";
            }
            // Hide disconnected bitmap to start.
            that.disconnectedBitmap.visible = false;
            let artwork;
            if (that.protoblock.disabled) {
                artwork = that.artwork
                    .replace(/fill_color/g, DISABLEDFILLCOLOR)
                    .replace(/stroke_color/g, DISABLEDSTROKECOLOR)
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", safeSVG(block_label));
            } else {
                artwork = that.artwork
                    .replace(
                        /fill_color/g,
                        platformColor.paletteColors[that.protoblock.palette.name][3]
                    )
                    .replace(/stroke_color/g, HIGHLIGHTSTROKECOLORS[that.protoblock.palette.name])
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", safeSVG(block_label));
            }

            for (let i = 1; i < that.protoblock.staticLabels.length; i++) {
                artwork = artwork.replace("arg_label_" + i, that.protoblock.staticLabels[i]);
            }

            _blockMakeBitmap(artwork, __processDisconnectedHighlightBitmap, that);
        };

        /**
         * Processes and creates the bitmap for the block.
         * @param {PIXI.Bitmap} bitmap - The bitmap to process.
         * @param {object} that - Reference to the current object.
         */
        const __processBitmap = (bitmap, that) => {
            if (that.bitmap !== null) {
                that.container.removeChild(that.bitmap);
            }

            that.bitmap = bitmap;
            that.container.addChild(that.bitmap);
            that.bitmap.x = 0;
            that.bitmap.y = 0;
            that.bitmap.name = "bmp_" + thisBlock;
            that.bitmap.cursor = "pointer";
            that.activity.refreshCanvas();
            let artwork;
            if (that.protoblock.disabled) {
                artwork = that.artwork
                    .replace(/fill_color/g, DISABLEDFILLCOLOR)
                    .replace(/stroke_color/g, DISABLEDSTROKECOLOR)
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", safeSVG(block_label));
            } else {
                artwork = that.artwork
                    .replace(/fill_color/g, platformColor.disconnected)
                    .replace(/stroke_color/g, HIGHLIGHTSTROKECOLORS[that.protoblock.palette.name])
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", safeSVG(block_label));
            }

            for (let i = 1; i < that.protoblock.staticLabels.length; i++) {
                artwork = artwork.replace("arg_label_" + i, that.protoblock.staticLabels[i]);
            }

            _blockMakeBitmap(artwork, __processDisconnectedBitmap, that);
        };

        if (this.overrideName && this.name !== "outputtools") {
            if (
                [
                    "namedbox",
                    "storein2",
                    "nameddo",
                    "nameddoArg",
                    "namedcalc",
                    "namedcalcArg"
                ].includes(this.name)
            ) {
                block_label = this.overrideName;
                if (getTextWidth(block_label, "bold 20pt Sans") > TEXTWIDTH) {
                    block_label = block_label.slice(0, STRINGLEN) + "...";
                }
            } else {
                block_label = this.overrideName;
            }
        } else if (this.protoblock.staticLabels.length > 0 && !this.protoblock.image) {
            // Label should be defined inside _().
            if (this.hasValueDrivenLabel()) {
                block_label = "";
            } else {
                block_label = this.protoblock.staticLabels[0];
            }
        }

        while (this.protoblock.staticLabels.length < this.protoblock.args + 1) {
            this.protoblock.staticLabels.push("");
        }

        if (firstTime) {
            // Create artwork and dock.
            this.protoblock.scale = this.blocks.blockScale;

            const obj = this.protoblock.generator();
            this.artwork = obj[0];
            for (let i = 0; i < obj[1].length; i++) {
                this.docks.push([obj[1][i][0], obj[1][i][1], this.protoblock.dockTypes[i]]);
            }

            this.width = obj[2];
            this.height = obj[3];
            this.hitHeight = obj[4];
            if (this.blockIndex >= 0 && this.blocks._updateViewportGrid) {
                this.blocks._updateViewportGrid(this.blockIndex);
            }
        }
        let artwork;
        if (this.protoblock.disabled) {
            artwork = this.artwork
                .replace(/fill_color/g, DISABLEDFILLCOLOR)
                .replace(/stroke_color/g, DISABLEDSTROKECOLOR)
                .replace(/block_text_color/g, platformColor.blockText)
                .replace("block_label", safeSVG(block_label));
        } else {
            artwork = this.artwork
                .replace(/fill_color/g, PALETTEFILLCOLORS[this.protoblock.palette.name])
                .replace(/stroke_color/g, PALETTESTROKECOLORS[this.protoblock.palette.name])
                .replace(/block_text_color/g, platformColor.blockText)
                .replace("block_label", safeSVG(block_label));
        }

        for (let i = 1; i < this.protoblock.staticLabels.length; i++) {
            artwork = artwork.replace("arg_label_" + i, this.protoblock.staticLabels[i]);
        }

        that.blocks.blockArt[that.blockIndex] = artwork;

        _blockMakeBitmap(artwork, __processBitmap, this);
    }

    /**
     * After the block artwork has loaded, update labels, etc.
     * @private
     * @returns {void}
     */
    _finishImageLoad() {
        // const thisBlock = this.blockIndex;
        let proto, obj, label, attr;
        // Value blocks get a modifiable text label.
        if (this.hasValueDrivenLabel()) {
            if (this.value === null) {
                switch (this.name) {
                    case "text":
                        this.value = "---";
                        break;
                    case "solfege":
                    case "eastindiansolfege":
                        this.value = "sol";
                        break;
                    case "scaledegree2":
                        this.value = "5";
                        break;
                    case "customNote":
                        this.value =
                            this.activity.logo.synth.startingPitch.substring(
                                0,
                                this.activity.logo.synth.startingPitch.length - 1
                            ) +
                            "(+0" +
                            CENTSSYMBOL +
                            ")";
                        break;
                    case "notename":
                        this.value = "G";
                        break;
                    case "rest":
                        this.value = "rest";
                        break;
                    case "boolean":
                        this.value = true;
                        break;
                    case "number":
                        this.value = NUMBERBLOCKDEFAULT;
                        break;
                    case "modename":
                        this.value = DEFAULTMODE;
                        break;
                    case "chordname":
                        this.value = DEFAULTCHORD;
                        break;
                    case "accidentalname":
                        this.value = DEFAULTACCIDENTAL;
                        break;
                    case "intervalname":
                        this.value = DEFAULTINTERVAL;
                        break;
                    case "invertmode":
                        this.value = DEFAULTINVERT;
                        break;
                    case "voicename":
                        this.value = DEFAULTVOICE;
                        break;
                    case "noisename":
                        this.value = DEFAULTNOISE;
                        break;
                    case "drumname":
                        this.value = DEFAULTDRUM;
                        break;
                    case "effectsname":
                        this.value = DEFAULTEFFECT;
                        break;
                    case "filtertype":
                        this.value = DEFAULTFILTERTYPE;
                        break;
                    case "oscillatortype":
                        this.value = DEFAULTOSCILLATORTYPE;
                        break;
                    case "temperamentname":
                        this.value = "equal";
                        break;
                    case "grid":
                        this.value = "Cartesian";
                        break;
                    case "wrapmode":
                        this.value = "on";
                        break;
                    case "turtlekey":
                        this.value = "pen size";
                }
            }

            if (this.name === "solfege") {
                obj = splitSolfege(this.value);
                label = i18nSolfege(obj[0]);
                attr = obj[1];

                if (attr !== "♮") {
                    label += attr;
                }
            } else if (this.name === "eastindiansolfege") {
                obj = splitSolfege(this.value);
                label = WESTERN2EISOLFEGENAMES[obj[0]];
                attr = obj[1];

                if (attr !== "♮") {
                    label += attr;
                }
            } else if (this.name === "scaledegree2") {
                obj = splitScaleDegree(this.value);
                label = obj[0];
                attr = obj[1];

                if (attr !== "♮") {
                    label += attr;
                }
            } else if (this.name === "drumname") {
                const drum = DRUMNAMES.find(entry => entry[1] === this.value);
                label = drum?.[5] ?? getDrumName(this.value);
            } else if (this.name === "noisename") {
                label = getNoiseName(this.value);
            } else if (this.name === "outputtools") {
                label = this.overrideName;
                if (label === null || label === undefined) {
                    label = this.protoblock.staticLabels[0];
                }
                label = _(label);
            } else if (this.name === "intervalname") {
                if (this.value !== null) {
                    if (this.value === "perfect 1") {
                        label = _("unison");
                    } else {
                        const parts = this.value.toString().split(" ");
                        if (parts.length === 2) {
                            label = _(parts[0]) + " " + parts[1];
                        } else {
                            label = _(this.value.toString());
                        }
                    }
                } else {
                    label = "???";
                }
            } else if (this.name === "grid") {
                label = _(this.value);
            } else {
                if (this.value !== null) {
                    label = _(this.value.toString());
                } else {
                    label = "???";
                }
            }

            if (!this.hasWideLabel() && getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                label = label.slice(0, STRINGLEN) + "...";
            }

            this.text.text = label;
            this.container.addChild(this.text);
            this._positionText(this.protoblock.scale);
        } else if (this.protoblock.parameter) {
            // Parameter blocks get a text label to show their current value.
            this.container.addChild(this.text);
            this._positionText(this.protoblock.scale);
        }

        if (!this.isCollapsible()) {
            this.loadComplete = true;
            if (this.postProcess !== null) {
                this.postProcess(this.postProcessArg);
                this.postProcess = null;
            }

            // this.activity.refreshCanvas();
            this.blocks.cleanupAfterLoad(this._loadGeneration);
        } else {
            // Some blocks, e.g., Start blocks and Action blocks can
            // collapse, so add an event handler.
            if (this.isInlineCollapsible()) {
                proto = new ProtoBlock("collapse-note");
                proto.scale = this.protoblock.scale;
                if (this.name === "interval") {
                    proto.extraWidth = 80;
                } else {
                    proto.extraWidth = 50;
                }
                proto.zeroArgBlock();
            } else {
                proto = new ProtoBlock("collapse");
                proto.scale = this.protoblock.scale;
                proto.extraWidth = 50;
                proto.basicBlockCollapsed();
            }

            obj = proto.generator();
            this.collapseArtwork = obj[0];

            const postProcess = that => {
                that.loadComplete = true;

                if (that.postProcess !== null) {
                    that.postProcess(that.postProcessArg);
                    that.postProcess = null;
                }

                that.blocks.cleanupAfterLoad(that._loadGeneration);
            };

            if (this.isCollapsible()) {
                this._generateCollapseArtwork(postProcess);
            }
        }

        this.activity.refreshCanvas();
    }

    /**
     * Generate the collapsed artwork.
     * @private
     * @param postProcess - a process to run after the artwork is generated
     * @returns {void}
     */
    _generateCollapseArtwork(postProcess) {
        const thisBlock = this.blockIndex;

        /**
         * Run the postprocess function after the artwork is loaded.
         * @private
         * @returns {void}
         */
        const __finishCollapse = that => {
            if (postProcess !== null) {
                postProcess(that);
            }

            that.activity.refreshCanvas();
            if (that.trash) {
                that.collapseText.visible = false;
                that.collapseButtonBitmap.visible = false;
                that.expandButtonBitmap.visible = false;
            }
        };

        /**
         * Create the artwork for the collapse buttons.
         * @private
         * @param that - = this
         * @returns {void}
         */
        const __processCollapseButton = that => {
            const image = new Image();
            image.onload = () => {
                that.collapseButtonBitmap = new createjs.Bitmap(image);
                that.collapseButtonBitmap.scaleX =
                    that.collapseButtonBitmap.scaleY =
                    that.collapseButtonBitmap.scale =
                        that.protoblock.scale / 3;
                that.container.addChild(that.collapseButtonBitmap);
                that.collapseButtonBitmap.x = 2 * that.protoblock.scale;
                if (that.isInlineCollapsible()) {
                    that.collapseButtonBitmap.y = 4 * that.protoblock.scale;
                } else {
                    that.collapseButtonBitmap.y = 10 * that.protoblock.scale;
                }

                that.collapseButtonBitmap.visible = !that.collapsed;

                __finishCollapse(that);
            };

            image.src =
                "data:image/svg+xml;base64," + window.btoa(window.base64Encode(COLLAPSEBUTTON));
        };

        /**
         * Create the artwork for the expand buttons.
         * @private
         * @param that - = this
         * @returns {void}
         */
        const __processExpandButton = that => {
            const image = new Image();
            image.onload = () => {
                that.expandButtonBitmap = new createjs.Bitmap(image);
                that.expandButtonBitmap.scaleX =
                    that.expandButtonBitmap.scaleY =
                    that.expandButtonBitmap.scale =
                        that.protoblock.scale / 3;

                that.container.addChild(that.expandButtonBitmap);
                that.expandButtonBitmap.visible = that.collapsed;

                that.expandButtonBitmap.x = 2 * that.protoblock.scale;
                if (that.isInlineCollapsible()) {
                    that.expandButtonBitmap.y = 4 * that.protoblock.scale;
                } else {
                    that.expandButtonBitmap.y = 10 * that.protoblock.scale;
                }

                __processCollapseButton(that);
            };

            image.src =
                "data:image/svg+xml;base64," + window.btoa(window.base64Encode(EXPANDBUTTON));
        };

        /**
         * Processing the highlighted collapsed image.
         * @private
         * @param bitmap - highlight artwork
         * @param that - = this
         * @returns {void}
         */
        const __processHighlightCollapseBitmap = (bitmap, that) => {
            that.highlightCollapseBlockBitmap = bitmap;
            that.highlightCollapseBlockBitmap.name = "highlight_collapse_" + thisBlock;
            that.container.addChild(that.highlightCollapseBlockBitmap);
            that.highlightCollapseBlockBitmap.visible = false;

            if (that.collapseText === null) {
                const fontSize = 10 * that.protoblock.scale;
                switch (that.name) {
                    case "action":
                        that.collapseText = new createjs.Text(
                            _("action"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "temperament1":
                        that.collapseText = new createjs.Text(
                            _("temperament"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "start":
                        that.collapseText = new createjs.Text(
                            _("start"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "matrix":
                        that.collapseText = new createjs.Text(
                            _("phrase maker"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "chordbuilder":
                        that.collapseText = new createjs.Text(
                            _("chords"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "status":
                        that.collapseText = new createjs.Text(
                            _("status"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "pitchdrummatrix":
                        that.collapseText = new createjs.Text(
                            _("drum mapper"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "timbre":
                        that.collapseText = new createjs.Text(
                            _("timbre"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "pitchstaircase":
                        that.collapseText = new createjs.Text(
                            _("stair"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "tempo":
                        that.collapseText = new createjs.Text(
                            _("tempo"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "modewidget":
                        that.collapseText = new createjs.Text(
                            _("mode"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "pitchslider":
                        that.collapseText = new createjs.Text(
                            _("slider"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "musickeyboard":
                        that.collapseText = new createjs.Text(
                            _("keyboard"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "drum":
                        that.collapseText = new createjs.Text(
                            _("drum"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "rhythmruler2":
                        that.collapseText = new createjs.Text(
                            _("rhythm maker"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "newnote":
                        that.collapseText = new createjs.Text(
                            _("note value"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "interval":
                        that.collapseText = new createjs.Text(
                            _("scalar interval"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "osctime":
                        that.collapseText = new createjs.Text(
                            _("milliseconds"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "temperament":
                        that.collapseText = new createjs.Text(
                            _("temperament"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    case "definemode":
                        that.collapseText = new createjs.Text(
                            _("mode"),
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                        break;
                    default:
                        that.collapseText = new createjs.Text(
                            "foobar",
                            fontSize + "px Sans",
                            platformColor.blockText
                        );
                }

                that.collapseText.textAlign = "left";
                that.collapseText.textBaseline = "alphabetic";
                that.container.addChild(that.collapseText);
            }

            that._positionCollapseLabel(that.protoblock.scale);
            that.collapseText.visible = that.collapsed;
            that._ensureDecorationOnTop();

            // Save the collapsed block artwork for export.
            that.blocks.blockCollapseArt[that.blockIndex] = that.collapseArtwork
                .replace(/fill_color/g, PALETTEFILLCOLORS[that.protoblock.palette.name])
                .replace(/stroke_color/g, PALETTESTROKECOLORS[that.protoblock.palette.name])
                .replace(/block_text_color/g, platformColor.blockText)
                .replace("block_label", safeSVG(that.collapseText.text));

            __processExpandButton(that);
        };

        /**
         * Processing the collapsed block.
         * @private
         * @param bitmap - block artwork
         * @param that - = this
         * @returns {void}
         */
        const __processCollapseBitmap = (bitmap, that) => {
            that.collapseBlockBitmap = bitmap;
            that.collapseBlockBitmap.name = "collapse_" + thisBlock;
            that.container.addChild(that.collapseBlockBitmap);
            that.collapseBlockBitmap.visible = that.collapsed;
            that.activity.refreshCanvas();

            const artwork = that.collapseArtwork;
            _blockMakeBitmap(
                artwork
                    .replace(/fill_color/g, PALETTEHIGHLIGHTCOLORS[that.protoblock.palette.name])
                    .replace(/stroke_color/g, HIGHLIGHTSTROKECOLORS[that.protoblock.palette.name])
                    .replace(/block_text_color/g, platformColor.blockText)
                    .replace("block_label", ""),
                __processHighlightCollapseBitmap,
                that
            );
        };

        const artwork = this.collapseArtwork
            .replace(/fill_color/g, PALETTEFILLCOLORS[this.protoblock.palette.name])
            .replace(/stroke_color/g, PALETTESTROKECOLORS[this.protoblock.palette.name])
            .replace(/block_text_color/g, platformColor.blockText)
            .replace("block_label", "");
        _blockMakeBitmap(artwork, __processCollapseBitmap, this);
    }

    /**
     * Hide this block.
     * @public
     * @returns {void}
     */
    hide() {
        if (!this.container) {
            return;
        }
        this.container.visible = false;
        if (this.isCollapsible()) {
            // Sometimes these fields are not set.
            if (this.collapseText !== null) {
                this.collapseText.visible = false;
            }
            if (this.expandButtonBitmap !== null) {
                this.expandButtonBitmap.visible = false;
            }
            if (this.collapseButtonBitmap !== null) {
                this.collapseButtonBitmap.visible = false;
            }
        }

        this.activity.refreshCanvas();
        this._removeAccessibleElement();
    }

    /**
     * Is this block disconnected from other blocks?
     * @public
     * @returns {boolean} true if the block is disconnected from other blocks
     */
    isDisconnected() {
        if (this.disconnectedBitmap === null) {
            return false;
        }

        if (this.connections[0] !== null) {
            return false;
        }

        if (this.isCollapsible()) {
            if (!this.isInlineCollapsible()) {
                return false;
            }
        }

        if (this.isArgBlock()) {
            return true;
        }

        if (last(this.connections) === null) {
            return true;
        }

        if (this.blocks.blockList[last(this.connections)].name === "hidden") {
            if (last(this.blocks.blockList[last(this.connections)].connections) === null) {
                return true;
            }
        }

        return false;
    }

    /**
     * Show this block.
     * @public
     * @returns {void}
     */
    show() {
        // If it is not in the trash and not in collapsed, then show it.
        if (!this.trash && !this.inCollapsed && this.container) {
            this.container.visible = true;
            this._viewportVisible = true;
            if (this.blockIndex >= 0 && this.blocks._updateViewportGrid) {
                this.blocks._updateViewportGrid(this.blockIndex);
            }
            if (this.isCollapsible()) {
                if (this.collapsed) {
                    if (this.bitmap !== null) {
                        this.bitmap.visible = false;
                    }
                    if (this.highlightBitmap !== null) {
                        this.highlightBitmap.visible = false;
                    }
                    if (this.collapseBlockBitmap !== null) {
                        this.collapseBlockBitmap.visible = true;
                    }
                    if (this.highlightCollapseBlockBitmap !== null) {
                        this.highlightCollapseBlockBitmap.visible = false;
                    }
                    if (this.collapseText !== null) {
                        this.collapseText.visible = true;
                    }
                    if (this.expandButtonBitmap !== null) {
                        this.expandButtonBitmap.visible = true;
                    }
                    if (this.collapseButtonBitmap !== null) {
                        this.collapseButtonBitmap.visible = false;
                    }
                    if (this.disconnectedBitmap !== null) {
                        this.disconnectedBitmap.visible = false;
                    }

                    if (this.disconnectedHighlightBitmap !== null) {
                        this.disconnectedHighlightBitmap.visible = false;
                    }
                } else {
                    // If the block is disconnected, use the
                    // disconnected bitmap.
                    if (this.isDisconnected()) {
                        if (this.disconnectedBitmap !== null) {
                            this.disconnectedBitmap.visible = true;
                        }
                        if (this.bitmap !== null) {
                            this.bitmap.visible = false;
                        }
                    } else {
                        if (this.disconnectedBitmap !== null) {
                            this.disconnectedBitmap.visible = false;
                        }

                        if (this.bitmap !== null) {
                            this.bitmap.visible = true;
                        }
                    }

                    if (this.highlightBitmap !== null) {
                        this.highlightBitmap.visible = false;
                    }
                    if (this.disconnectedHighlightBitmap !== null) {
                        this.disconnectedHighlightBitmap.visible = false;
                    }

                    if (this.collapseBlockBitmap !== null) {
                        this.collapseBlockBitmap.visible = false;
                    }
                    if (this.highlightCollapseBlockBitmap !== null) {
                        this.highlightCollapseBlockBitmap.visible = false;
                    }
                    if (this.collapseText !== null) {
                        this.collapseText.visible = false;
                    }
                    if (this.expandButtonBitmap !== null) {
                        this.expandButtonBitmap.visible = false;
                    }
                    if (this.collapseButtonBitmap !== null) {
                        this.collapseButtonBitmap.visible = true;
                    }
                }
            } else {
                // If the block is disconnected, use the disconnected bitmap.
                if (this.isDisconnected()) {
                    if (this.disconnectedBitmap !== null) {
                        this.disconnectedBitmap.visible = true;
                    }
                    if (this.bitmap !== null) {
                        this.bitmap.visible = false;
                    }
                } else {
                    if (this.disconnectedBitmap !== null) {
                        this.disconnectedBitmap.visible = false;
                    }

                    if (this.bitmap !== null) {
                        this.bitmap.visible = true;
                    }
                }

                if (this.highlightBitmap !== null) {
                    this.highlightBitmap.visible = false;
                }
                if (this.disconnectedHighlightBitmap !== null) {
                    this.disconnectedHighlightBitmap.visible = false;
                }
            }

            this.updateCache();
            this.activity.refreshCanvas();
            this._setupAccessibleElement();
        }
    }

    /**
     * Checks if the block is a value block.
     * @returns {boolean} - True if the block is a value block, false otherwise.
     */
    isValueBlock() {
        return this.protoblock.style === "value";
    }

    /**
     * Checks if the block is a no-hit block.
     * @returns {boolean} - True if the block is a no-hit block, false otherwise.
     */
    isNoHitBlock() {
        const noHitCapability = this.getCapability("noHit");
        if (noHitCapability !== undefined) {
            return !!noHitCapability;
        }

        return false;
    }

    /**
     * Checks if the block is a note container.
     * @returns {boolean} - True if the block is a note container, false otherwise.
     */
    isNoteContainer() {
        const noteContainerCapability = this.getCapability("noteContainer");
        if (noteContainerCapability !== undefined) {
            return !!noteContainerCapability;
        }

        return false;
    }

    /**
     * Checks if the block specifies a sound element (pitch, frequency, or drum).
     * @returns {boolean} - True if the block has soundSpecifier capability.
     */
    isSoundSpecifier() {
        return this.hasCapability("soundSpecifier");
    }

    /**
     * Checks if the block derives its visible inline label from its value.
     * @returns {boolean} - True if the block has value-driven label behavior.
     */
    hasValueDrivenLabel() {
        return this.hasCapability("valueDrivenLabel");
    }

    /**
     * Checks if the block should keep a wide (untruncated) value label layout.
     * @returns {boolean} - True if the block has wideLabel capability.
     */
    hasWideLabel() {
        return this.hasCapability("wideLabel");
    }

    /**
     * Checks if the block is an argument block.
     * @returns {boolean} - True if the block is an argument block, false otherwise.
     */
    isArgBlock() {
        return this.protoblock.style === "value" || this.protoblock.style === "arg";
    }

    /**
     * Checks if the block behaves like an argument block.
     * Some blocks (e.g., doArg, calcArg, namedcalcArg, makeblock) are not styled
     * strictly as arg/value blocks but are treated as argument blocks in
     * certain contexts.
     * @returns {boolean} - True if the block is argument-like, false otherwise.
     */
    isArgumentLikeBlock() {
        return this.isArgBlock() || this.hasCapability("argumentLike");
    }

    /**
     * Checks if the block is a two-argument block.
     * @returns {boolean} - True if the block is a two-argument block, false otherwise.
     */
    isTwoArgBlock() {
        return this.protoblock.style === "twoarg";
    }

    /**
     * Checks if the block is a two-argument boolean block.
     * @returns {boolean} - True if the block is a two-argument boolean block, false otherwise.
     */
    isTwoArgBooleanBlock() {
        return ["equal", "greater", "less"].includes(this.name);
    }

    /**
     * Checks if the block is a clamp block.
     * @returns {boolean} - True if the block is a clamp block, false otherwise.
     */
    isClampBlock() {
        return (
            this.protoblock.style === "clamp" ||
            this.isDoubleClampBlock() ||
            this.isArgFlowClampBlock()
        );
    }

    /**
     * Checks if the block is an argument flow clamp block.
     * @returns {boolean} - True if the block is an argument flow clamp block, false otherwise.
     */
    isArgFlowClampBlock() {
        return this.protoblock.style === "argflowclamp";
    }

    /**
     * Checks if the block is a left clamp block.
     * @returns {boolean} - True if the block is a left clamp block, false otherwise.
     */
    isLeftClampBlock() {
        return this.protoblock.isLeftClamp;
    }

    /**
     * Checks if the block is a double clamp block.
     * @returns {boolean} - True if the block is a double clamp block, false otherwise.
     */
    isDoubleClampBlock() {
        return this.protoblock.style === "doubleclamp";
    }

    /**
     * Checks if the block is a no-run block.
     * @returns {boolean} - True if the block is a no-run block, false otherwise.
     */
    isNoRunBlock() {
        return this.name === "action";
    }

    /**
     * Checks if the block is an argument clamp block.
     * @returns {boolean} - True if the block is an argument clamp block, false otherwise.
     */
    isArgClamp() {
        return this.protoblock.style === "argclamp" || this.protoblock.style === "argclamparg";
    }

    /**
     * Checks if the block is an expandable block.
     * @returns {boolean} - True if the block is an expandable block, false otherwise.
     */
    isExpandableBlock() {
        return this.protoblock.expandable;
    }

    /**
     * Determines what type of layout update this block requires when a child is connected
     * at the specified connection index.
     *
     * This is a behavioral abstraction that encapsulates the logic of which blocks
     * need pre-layout updates based on their child connections, rather than having
     * the engine infer this from block type categories.
     *
     * @param {number} connectionIndex - The index of the connection where a child was attached
     * @returns {string|null} - "ARG" for argument layout updates, "FLOW" for flow layout updates, null otherwise
     */
    getLayoutUpdateType(connectionIndex) {
        // Guard against invalid indices (can occur during drag/undo/intermediate states)
        if (connectionIndex < 0) {
            return null;
        }

        // Two-argument blocks and expandable argument blocks need ARG layout updates
        // when a child connects to their first or second argument slot (connection index 1 or 2)
        if (connectionIndex === 1 || connectionIndex === 2) {
            if (this.isTwoArgBlock() || (this.isArgBlock() && this.isExpandableBlock())) {
                return "ARG";
            }
        }

        const n = this.connections.length;
        if (
            connectionIndex === n - 2 &&
            !this.isArgClamp() &&
            this.docks[n - 1] &&
            this.docks[n - 1][2] === "in"
        ) {
            return "FLOW";
        }

        return null;
    }

    /**
     * Gets the unique identifier for the block.
     * @returns {string} - The unique identifier for the block.
     */
    getBlockId() {
        // Generate a UID based on the block index into the blockList.
        const number = this.blockIndex;
        return "_" + number.toString();
    }

    /**
     * Removes the child bitmap with the specified name from the block container.
     * @param {string} name - The name of the child bitmap to remove.
     */
    removeChildBitmap(name) {
        for (let child = 0; child < this.container.children.length; child++) {
            if (this.container.children[child].name === name) {
                this.container.removeChild(this.container.children[child]);
                break;
            }
        }
    }

    /**
     * Loads a thumbnail image onto the block.
     * @param {string} imagePath - The path to the image to load as a thumbnail.
     * @param {object} [valueChangeReservation] - Reserved user-selection history entry.
     */
    loadThumbnail(imagePath, valueChangeReservation) {
        // Load an image thumbnail onto block.
        const thisBlock = this.blockIndex;
        const that = this;
        this._thumbnailLoadGeneration = (this._thumbnailLoadGeneration || 0) + 1;
        const loadGeneration = this._thumbnailLoadGeneration;

        if (this.blocks.blockList[thisBlock].value === null && imagePath === null) {
            this.removeChildBitmap("media");
            this.imageBitmap = null;
            this.image = "images/load-media.svg";
            this.updateCache();
            this._addImage();
            return;
        }
        const image = new Image();

        image.onload = () => {
            if (loadGeneration !== that._thumbnailLoadGeneration) {
                return;
            }

            const bitmap = new createjs.Bitmap(image);
            bitmap.name = "media";

            const myContainer = new createjs.Container();
            myContainer.addChild(bitmap);

            // Resize the image to a reasonable maximum.
            const MAXWIDTH = 600;
            const MAXHEIGHT = 450;
            if (image.width > image.height) {
                if (image.width > MAXWIDTH) {
                    bitmap.scaleX = bitmap.scaleY = bitmap.scale = MAXWIDTH / image.width;
                }
            } else {
                if (image.height > MAXHEIGHT) {
                    bitmap.scaleX = bitmap.scaleY = bitmap.scale = MAXHEIGHT / image.height;
                }
            }
            // CRITICAL FIX: PRESERVE GIF
            const src = image.src || "";
            let effectiveValue;

            if (src.startsWith("data:image/gif") || src.toLowerCase().endsWith(".gif")) {
                // DO NOT cache GIF , keeps animation
                effectiveValue = src;
            } else {
                let bounds = myContainer.getBounds();
                if (!bounds) {
                    bounds = {
                        x: 0,
                        y: 0,
                        width: (image.naturalWidth || image.width) * bitmap.scaleX,
                        height: (image.naturalHeight || image.height) * bitmap.scaleY
                    };
                }
                myContainer.cache(bounds.x, bounds.y, bounds.width, bounds.height);
                effectiveValue = myContainer.bitmapCache.getCacheDataURL();
            }

            if (valueChangeReservation) {
                if (!that._completeValueChange(valueChangeReservation, effectiveValue)) {
                    if (loadGeneration === that._thumbnailLoadGeneration) {
                        that.value = valueChangeReservation.action.oldValue;
                    }
                    return;
                }
            }

            if (
                valueChangeReservation &&
                !that.blocks.actionHistory.includes(valueChangeReservation.action)
            ) {
                return;
            }

            // Before adding new artwork, remove any old artwork.
            that.removeChildBitmap("media");
            that.value = effectiveValue;
            that.imageBitmap = bitmap;

            // Next, scale the bitmap for the thumbnail.
            that._positionMedia(
                bitmap,
                bitmap.image.width,
                bitmap.image.height,
                that.protoblock.scale
            );
            that.container.addChild(bitmap);
            that.updateCache();
        };
        image.onerror = () => {
            if (loadGeneration !== that._thumbnailLoadGeneration) {
                return;
            }

            if (valueChangeReservation) {
                that._cancelValueChange(valueChangeReservation);
                that.value = valueChangeReservation.action.oldValue;
            }
        };

        if (imagePath === null) {
            image.src = this.value;
        } else {
            image.src = imagePath;
        }
    }

    /**
     * Records one completed user value change.
     * @param {*} oldValue - Value before the edit.
     * @param {*} newValue - Value after the edit.
     * @param {string|null} oldText - Displayed text before the edit.
     * @param {string|null} newText - Displayed text after the edit.
     */
    _recordValueChange(
        oldValue,
        newValue,
        oldText = null,
        newText = null,
        oldCustomID = undefined,
        newCustomID = undefined,
        oldOctave = undefined,
        newOctave = undefined,
        renamedBoxIds = undefined
    ) {
        const valuesMatch =
            oldValue === newValue ||
            (Array.isArray(oldValue) &&
                Array.isArray(newValue) &&
                oldValue.length === newValue.length &&
                oldValue.every((value, index) => value === newValue[index]));

        const customIDChanged =
            oldCustomID !== undefined && newCustomID !== undefined && oldCustomID !== newCustomID;
        const octaveChanged =
            oldOctave !== undefined && newOctave !== undefined && oldOctave !== newOctave;

        if (
            (valuesMatch && !customIDChanged && !octaveChanged) ||
            !this.blocks.actionHistory ||
            this.blocks.isUndoingOrRedoing ||
            this.blockIndex < 0
        ) {
            return;
        }

        const action = {
            type: "value_change",
            blockId: this.blockIndex,
            oldValue,
            newValue,
            oldText,
            newText
        };
        if (
            this.name === "customNote" &&
            (oldCustomID !== undefined || newCustomID !== undefined)
        ) {
            action.oldCustomID = oldCustomID;
            action.newCustomID = newCustomID;
        }
        if (this.name === "customNote" && octaveChanged) {
            action.oldOctave = oldOctave;
            action.newOctave = newOctave;
        }
        if (renamedBoxIds !== undefined) {
            action.renamedBoxIds = renamedBoxIds;
        }
        this.blocks.actionHistory.push(action);
        this.blocks.redoActionHistory = [];
    }

    /**
     * Reserves a history position while an asynchronous user edit completes.
     * @param {*} oldValue - Value before the edit.
     * @param {*} newValue - Provisional value selected by the user.
     * @returns {object|null} Reserved action and prior redo history.
     */
    _reserveValueChange(oldValue, newValue) {
        if (!this.blocks.actionHistory || this.blocks.isUndoingOrRedoing || this.blockIndex < 0) {
            return null;
        }

        const action = {
            type: "value_change",
            blockId: this.blockIndex,
            oldValue,
            newValue,
            oldText: null,
            newText: null
        };
        const reservation = {
            action,
            redoActionHistory: this.blocks.redoActionHistory
        };
        this.blocks.actionHistory.push(action);
        this.blocks.redoActionHistory = [];
        return reservation;
    }

    /**
     * Completes a reserved value change.
     * @param {object} reservation - Reservation returned by _reserveValueChange.
     * @param {*} newValue - Effective value after asynchronous processing.
     * @returns {boolean} Whether the effective value changed.
     */
    _completeValueChange(reservation, newValue) {
        if (reservation.action.oldValue === newValue) {
            this._cancelValueChange(reservation);
            return false;
        }

        reservation.action.newValue = newValue;
        return true;
    }

    /**
     * Removes an unused reservation and restores redo history when still safe.
     * @param {object} reservation - Reservation returned by _reserveValueChange.
     */
    _cancelValueChange(reservation) {
        const actionIndex = this.blocks.actionHistory.indexOf(reservation.action);
        if (actionIndex === -1) {
            const redoIndex = this.blocks.redoActionHistory.indexOf(reservation.action);
            if (redoIndex !== -1) {
                this.blocks.redoActionHistory.splice(redoIndex, 1);
                if (this.blocks.redoActionHistory.length === 0) {
                    this.blocks.redoActionHistory = reservation.redoActionHistory;
                }
            }
            return;
        }

        const wasLatestAction = actionIndex === this.blocks.actionHistory.length - 1;
        this.blocks.actionHistory.splice(actionIndex, 1);
        if (wasLatestAction && this.blocks.redoActionHistory.length === 0) {
            this.blocks.redoActionHistory = reservation.redoActionHistory;
        }
    }

    /**
     * Opens media for the block.
     * Shows a chooser modal for media blocks that lets the user
     * either select a built-in SVG image or upload from their device.
     * @param {number} thisBlock - Index of the current block.
     */
    _doOpenMedia(thisBlock) {
        const that = this;

        // For non-media blocks (e.g., audiofile, loadFile), use the
        // original file-chooser flow directly.
        if (that.name !== "media") {
            that._doOpenMediaFromDevice(thisBlock);
            return;
        }

        // Show the built-in SVG asset selector modal.
        if (typeof openSvgAssetSelector === "function") {
            openSvgAssetSelector(
                // Callback when a built-in image is selected
                function (dataURL) {
                    const oldValue = that.value;
                    const reservation = that._reserveValueChange(oldValue, dataURL);
                    that.value = dataURL;
                    that.loadThumbnail(null, reservation);
                },
                // Callback when the user chooses to upload from device
                function () {
                    that._doOpenMediaFromDevice(thisBlock);
                }
            );
        } else {
            // Fallback: if the selector module is not loaded,
            // use the original file upload flow.
            that._doOpenMediaFromDevice(thisBlock);
        }
    }

    /**
     * Opens a file chooser to upload media from the local device.
     * This preserves the original upload behavior.
     * @param {number} thisBlock - Index of the current block.
     */
    _doOpenMediaFromDevice(thisBlock) {
        const that = this;
        let fileChooser;
        if (that.name === "media") {
            fileChooser = docById("myMedia");
        } else if (that.name === "audiofile") {
            fileChooser = docById("audioInput");
        } else {
            fileChooser = docById("myOpenAll");
        }

        const __readerAction = () => {
            window.scroll(0, 0);

            const reader = new FileReader();
            reader.onloadend = () => {
                if (reader.result) {
                    if (that.name === "media") {
                        const oldValue = that.value;
                        const reservation = that._reserveValueChange(oldValue, reader.result);
                        that.value = reader.result;
                        that.loadThumbnail(null, reservation);
                        fileChooser.value = "";
                        return;
                    }
                    const oldValue = that.value;
                    const newValue = [fileChooser.files[0].name, reader.result];
                    that.value = newValue;
                    that._recordValueChange(oldValue, newValue);
                    that.blocks.updateBlockText(thisBlock);
                    fileChooser.value = "";
                }
            };
            if (that.name === "media" || that.name === "audiofile") {
                reader.readAsDataURL(fileChooser.files[0]);
            } else {
                reader.readAsText(fileChooser.files[0]);
            }
            fileChooser.removeEventListener("change", __readerAction);
            fileChooser.removeEventListener("cancel", __cancelAction);
        };

        // Dismissing the OS dialog fires "cancel", not "change". Without this the
        // listener stays on the shared input and also runs for the next upload.
        const __cancelAction = () => fileChooser.removeEventListener("change", __readerAction);

        fileChooser.addEventListener("change", __readerAction, false);
        fileChooser.addEventListener("cancel", __cancelAction, { once: true });
        fileChooser.focus();
        fileChooser.click();
        window.scroll(0, 0);
    }

    /**
     * Sets the block to a collapsed state.
     */
    setCollapsedState() {
        // Mark it as in a collapsed block and hide it.
        this.inCollapsed = true;
        this.hide();
    }

    /**
     * Sets the block to an uncollapsed state.
     * @param {number|null} nblk - Index of the block, or null.
     */
    setUncollapsedState(nblk) {
        // It could be a block inside a note block, which may or may
        // not be hidden depending on the collapsed state of the
        // containing note block.
        if (nblk === null) {
            this.inCollapsed = false;
            this.show();
        } else {
            // if we are inside of a collapsed note block, do nothing.
            if (!this.blocks.blockList[nblk].collapsed) {
                this.inCollapsed = false;
                this.show();
            }
        }
    }

    /**
     * Toggles the collapse state of the block.
     */
    collapseToggle() {
        // Find the blocks to collapse/expand inside of a collapable
        // block.
        const thisBlock = this.blockIndex;
        this.blocks.findDragGroup(thisBlock);

        if (this.collapseBlockBitmap === null) {
            // console.debug("collapse bitmap not ready");
            return;
        }

        // Remember the current state.
        const isCollapsed = this.collapsed;
        // Toggle the state.
        this.collapsed = !isCollapsed;

        // These are the buttons to collapse/expand the stack.
        if (this.collapseButtonBitmap !== null) {
            this.collapseButtonBitmap.visible = isCollapsed;
        }
        if (this.expandButtonBitmap !== null) {
            this.expandButtonBitmap.visible = !isCollapsed;
        }

        // These are the collapse-state bitmaps.
        if (this.collapseBlockBitmap !== null) {
            this.collapseBlockBitmap.visible = !isCollapsed;
        }
        if (this.highlightCollapseBlockBitmap !== null) {
            this.highlightCollapseBlockBitmap.visible = false;
        }
        if (this.collapseText !== null) {
            this.collapseText.visible = !isCollapsed;
        }

        if (this.isInlineCollapsible() && this.collapseText !== null && this.collapseText.visible) {
            switch (this.name) {
                case "newnote":
                    this._newNoteLabel();
                    break;
                case "interval":
                    this._intervalLabel();
                    break;
                case "osctime":
                    this._oscTimeLabel();
                    break;
                default:
                    // console.debug("What do we do with a collapsed " + this.name + " block?");
                    break;
            }
        }

        if (this.bitmap !== null) {
            this.bitmap.visible = this.collapsed;
        }
        if (this.highlightBitmap !== null) {
            this.highlightBitmap.visible = false;
        }
        if (this.disconnectedBitmap !== null) {
            this.disconnectedBitmap.visible = false;
        }

        if (this.disconnectedHighlightBitmap !== null) {
            this.disconnectedHighlightBitmap.visible = false;
        }

        if (this.collapseText !== null) {
            if (this.name === "action") {
                // Label the collapsed block with the action label.
                if (this.connections[1] !== null) {
                    let text = this.blocks.blockList[this.connections[1]].value;
                    if (getTextWidth(text, "bold 20pt Sans") > TEXTWIDTH) {
                        text = text.slice(0, STRINGLEN) + "...";
                    }

                    this.collapseText.text = text;
                } else {
                    this.collapseText.text = "";
                }
            }

            // Make sure the text is on top.
            this.container.setChildIndex(this.collapseText, this.container.children.length - 1);
        }

        if (this.isInlineCollapsible()) {
            // Only collapse the contents of the note block.
            this._toggle_inline(thisBlock, isCollapsed);
        } else {
            // Set collapsed state of all of the blocks in the drag group.
            if (this.blocks.dragGroup && this.blocks.dragGroup.length > 0) {
                for (let b = 1; b < this.blocks.dragGroup.length; b++) {
                    const blk = this.blocks.dragGroup[b];
                    if (this.collapsed) {
                        // if (this.blocks.blockList[blk].inCollapsed) {
                        this.blocks.blockList[blk].setCollapsedState();
                    } else {
                        this.blocks.blockList[blk].setUncollapsedState(
                            this.blocks.insideInlineCollapsibleBlock(blk)
                        );
                    }
                }
            }
        }
        //Update visibility of standard vs highlight bitmaps first
        this.unhighlight();

        //Delete the old cache.
        // We must delete it so the engine is forced to calculate the new size.
        if (this.container.cacheID) {
            this.container.uncache();
        }

        //Create a NEW cache.
        this._createCache(that => {
            that.activity.refreshCanvas();
        });

        this.updateCache();
        this.unhighlight();
        if (typeof this.blocks._updateViewportGrid === "function") {
            this.blocks._updateViewportGrid(thisBlock);
        }
        this._updateAccessibleElement();
        this.activity.refreshCanvas();
    }

    /**
     * Labels the collapsed interval block.
     */
    _intervalLabel() {
        // Find pitch and value to display on the collapsed interval
        // block.
        const degrees = DEGREES.split(" ");
        const intervalLabels = {};
        for (let i = 0; i < degrees.length; i++) {
            intervalLabels[i] = degrees[i];
        }

        const intervals = [];
        let i = 0;

        let c = this.blockIndex,
            lastIntervalBlock;
        while (c !== null) {
            lastIntervalBlock = c;
            const n = this.blocks.blockList[c].connections[1];
            const cblock = n === null ? null : this.blocks.blockList[n];
            if (cblock !== null && cblock.name === "number") {
                if (Math.abs(cblock.value) in intervalLabels) {
                    if (cblock.value < 0) {
                        intervals.push("-" + intervalLabels[-cblock.value]);
                    } else {
                        intervals.push("+" + intervalLabels[cblock.value]);
                    }
                } else {
                    if (cblock.value < 0) {
                        intervals.push("-" + cblock.value);
                    } else {
                        intervals.push("+" + cblock.value);
                    }
                }
            } else {
                intervals.push("");
            }

            i += 1;
            if (i > 5) {
                // console.debug("loop?");
                break;
            }

            c = this.blocks.findNestedIntervalBlock(this.blocks.blockList[c].connections[2]);
        }

        let itext = "";
        for (let i = intervals.length; i > 0; i--) {
            itext += " " + intervals[i - 1];
        }

        let v = "";
        const nblk = this.blocks.findNoteBlock(lastIntervalBlock);
        if (nblk === null) {
            this.collapseText.text = _("scalar interval %s").replace(/%s/g, itext);
        } else {
            c = this.blocks.blockList[nblk].connections[1];
            if (c !== null) {
                // Only look for standard form: / 1 4
                if (this.blocks.blockList[c].name === "divide") {
                    const c1 = this.blocks.blockList[c].connections[1];
                    const c2 = this.blocks.blockList[c].connections[2];
                    if (
                        c1 !== null &&
                        c2 !== null &&
                        this.blocks.blockList[c1].name === "number" &&
                        this.blocks.blockList[c2].name === "number"
                    ) {
                        v = this.blocks.blockList[c1].value + "/" + this.blocks.blockList[c2].value;
                        if (this.blocks.blockList[c2].value in NSYMBOLS) {
                            v += NSYMBOLS[this.blocks.blockList[c2].value];
                        }
                    }
                }
            }

            c = this.blocks.findFirstPitchBlock(this.blocks.blockList[nblk].connections[2]);
            const p = this._getPitch(c);
            if (c === null || p === "") {
                this.collapseText.text = _("scalar interval %s").replace(/%s/g, itext);
            } else {
                // Are there more pitch blocks in this note?
                c = this.blocks.findFirstPitchBlock(last(this.blocks.blockList[c].connections));
                // Update the collapsed-block label.
                if (c === null) {
                    this.collapseText.text = p + " | " + v + itext;
                } else {
                    this.collapseText.text = p + "..." + " | " + v + itext;
                }
            }
        }
    }

    /**
     * Generates a new label for the collapsed note value block based on its connections.
     */
    _newNoteLabel() {
        // Find pitch and value to display on the collapsed note value
        // block.
        let v = "";
        let c = this.connections[1];
        let vi = null;
        if (c !== null) {
            // Only look for standard form: / 1 4
            if (this.blocks.blockList[c].name === "divide") {
                const c1 = this.blocks.blockList[c].connections[1];
                const c2 = this.blocks.blockList[c].connections[2];
                if (
                    c1 !== null &&
                    c2 !== null &&
                    this.blocks.blockList[c1].name === "number" &&
                    this.blocks.blockList[c2].name === "number"
                ) {
                    v = this.blocks.blockList[c1].value + "/" + this.blocks.blockList[c2].value;
                    vi = this.blocks.blockList[c2].value;
                    if (vi in NSYMBOLS) {
                        v += NSYMBOLS[vi];
                    }
                }
            }
        }

        c = this.connections[2];
        c = this.blocks.findFirstPitchBlock(c);
        const p = this._getPitch(c);
        if (c === null) {
            if (vi !== null) {
                if (vi in NSYMBOLS) {
                    v = v.replace(NSYMBOLS[vi], RSYMBOLS[vi]);
                }
            }
            this.collapseText.text = `${_("silence")} | ${v}`;
        } else if (p === "" && v === "") {
            this.collapseText.text = _("note value");
        } else {
            if (p === _("silence")) {
                if (vi !== null) {
                    if (vi in NSYMBOLS) {
                        v = v.replace(NSYMBOLS[vi], RSYMBOLS[vi]);
                    }
                }
            }

            // are there more pitch blocks in this note?
            c = this.blocks.findFirstPitchBlock(last(this.blocks.blockList[c].connections));
            // Update the collapsed-block label.
            const pitchLabel = c === null ? p : p + "...";
            if (p === "") {
                this.collapseText.text = v;
            } else if (v === "") {
                this.collapseText.text = pitchLabel;
            } else {
                this.collapseText.text = pitchLabel + " | " + v;
            }
        }
    }

    /**
     * Generates a label for the collapsed block displaying time in milliseconds.
     */
    _oscTimeLabel() {
        // Find Hertz and value to display on the collapsed note value
        // block.
        let v = "";
        let c = this.connections[1];
        if (c !== null) {
            // Only look for standard form: / 1000 / 3 2
            if (this.blocks.blockList[c].name === "divide") {
                const c1 = this.blocks.blockList[c].connections[1];
                const c2 = this.blocks.blockList[c].connections[2];
                if (c1 !== null && c2 !== null && this.blocks.blockList[c2].name === "divide") {
                    const ci = this.blocks.blockList[c2].connections[1];
                    const cii = this.blocks.blockList[c2].connections[2];
                    const b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                    const bi = ci !== null ? this.blocks.blockList[ci] : null;
                    const bii = cii !== null ? this.blocks.blockList[cii] : null;
                    if (
                        b1 &&
                        bi &&
                        bii &&
                        b1.name === "number" &&
                        bi.name === "number" &&
                        bii.name === "number" &&
                        bi.value !== 0
                    ) {
                        const calculated = (b1.value / bi.value) * bii.value;
                        if (Number.isFinite(calculated)) {
                            v = calculated;
                        }
                    }
                }
            }
        }

        c = this.connections[2];
        c = this.blocks.findFirstPitchBlock(c);
        const p = this._getPitch(c);
        const hasValidTime = typeof v === "number" && Number.isFinite(v);
        if (c === null) {
            this.collapseText.text = hasValidTime
                ? `${_("silence")} | ${v.toFixed(0)}`
                : _("silence");
        } else if (p === "" && !hasValidTime) {
            this.collapseText.text = _("note value");
        } else {
            // Are there more pitch blocks in this note?
            c = this.blocks.findFirstPitchBlock(last(this.blocks.blockList[c].connections));
            // Update the collapsed-block label.
            const pitchLabel = c === null ? p : p + "...";
            if (hasValidTime) {
                const formattedTime = v.toFixed(0);
                if (p === "") {
                    this.collapseText.text = formattedTime;
                } else {
                    this.collapseText.text = pitchLabel + " | " + formattedTime;
                }
            } else {
                this.collapseText.text = pitchLabel;
            }
        }
    }

    /**
     * Retrieves the pitch value based on the given connection.
     * @param {number} c - The connection index.
     * @returns {string} - The pitch value.
     */
    _getPitch(c) {
        if (c === null || !this.blocks.blockList[c]) {
            return "";
        }

        let c1, c2, b1, b2;
        switch (this.blocks.blockList[c].name) {
            case "pitch":
                c1 = this.blocks.blockList[c].connections[1];
                c2 = this.blocks.blockList[c].connections[2];
                b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                b2 = c2 !== null ? this.blocks.blockList[c2] : null;
                if (b1 && b2 && b2.name === "number") {
                    if (b1.name === "solfege") {
                        // English reference for logic
                        const solfnotesRef = ["ti", "la", "sol", "fa", "mi", "re", "do"];
                        // Localized notes for display
                        const solfnotesLocalized = _("ti la sol fa mi re do").split(" ");

                        const stripped = b1.value
                            .replace(SHARP, "")
                            .replace(FLAT, "")
                            .replace(DOUBLESHARP, "")
                            .replace(DOUBLEFLAT, "");

                        const i = solfnotesRef.indexOf(stripped);
                        if (i === -1) {
                            // fallback if note not found
                            return stripped + " " + b2.value;
                        }

                        if (b1.value.includes(SHARP)) {
                            return solfnotesLocalized[i] + SHARP + " " + b2.value;
                        } else if (b1.value.includes(FLAT)) {
                            return solfnotesLocalized[i] + FLAT + " " + b2.value;
                        } else if (b1.value.includes(DOUBLESHARP)) {
                            return solfnotesLocalized[i] + DOUBLESHARP + " " + b2.value;
                        } else if (b1.value.includes(DOUBLEFLAT)) {
                            return solfnotesLocalized[i] + DOUBLEFLAT + " " + b2.value;
                        } else {
                            return solfnotesLocalized[i] + " " + b2.value;
                        }
                    } else if (b1.name === "notename") {
                        return b1.value + " " + b2.value;
                    } else if (b1.name === "scaledegree2") {
                        const obj = splitScaleDegree(b1.value);
                        let note = obj[0];
                        if (obj[1] !== NATURAL) {
                            note += obj[1];
                        }
                        return note + " " + b2.value;
                    }
                }
                break;
            case "nthmodalpitch":
                c1 = this.blocks.blockList[c].connections[1];
                c2 = this.blocks.blockList[c].connections[2];
                b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                b2 = c2 !== null ? this.blocks.blockList[c2] : null;
                if (b1 && b2 && b1.name === "number" && b2.name === "number") {
                    const degrees = DEGREES.split(" ");
                    const idx = Math.round(Number(b1.value));
                    if (idx >= 0 && idx < degrees.length) {
                        return degrees[idx] + " " + b2.value;
                    } else {
                        return b1.value + " " + b2.value;
                    }
                }
                break;
            case "hertz":
                c1 = this.blocks.blockList[c].connections[0];
                b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                if (b1 && b1.name === "number") {
                    return b1.value + "HZ";
                }
                c1 = this.blocks.blockList[c].connections[1];
                b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                if (b1 && b1.name === "number") {
                    return b1.value + "HZ";
                }
                break;
            case "steppitch":
                c1 = this.blocks.blockList[c].connections[1];
                b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                if (b1 && b1.name === "number") {
                    if (b1.value < 0) {
                        //.TRANS: scalar step
                        return `${_("down")} ${Math.abs(b1.value)}`;
                    } else {
                        return `${_("up")} ${b1.value}`;
                    }
                }
                break;
            case "pitchnumber":
                c1 = this.blocks.blockList[c].connections[1];
                b1 = c1 !== null ? this.blocks.blockList[c1] : null;
                if (b1 && b1.name === "number") {
                    //.TRANS: pitch number
                    return `${_("pitch")} ${b1.value}`;
                }
                break;
            case "playdrum":
                return _("drum");
            case "rest2":
                return _("silence");
            default:
                return "";
        }
        return "";
    }

    /**
     * Toggles the collapsed state of blocks inside a note (or interval) block and repositions any blocks below it. Also resizes any surrounding clamps.
     * @param {number} thisBlock - The index of the current block.
     * @param {boolean} collapse - The collapse state (true for collapsed, false for expanded).
     */
    _toggle_inline(thisBlock, collapse) {
        // Toggle the collapsed state of blocks inside of a note (or
        // interval) block and reposition any blocks below
        // it. Finally, resize any surrounding clamps.

        // Set collapsed state of note value arg blocks...
        if (this.connections[1] !== null) {
            this.blocks.findDragGroup(this.connections[1]);
            for (let b = 0; b < this.blocks.dragGroup.length; b++) {
                const blk = this.blocks.dragGroup[b];
                const targetBlock = this.blocks.blockList[blk];
                if (targetBlock) {
                    targetBlock.container.visible = collapse;
                    if (collapse) {
                        targetBlock.inCollapsed = false;
                        if (typeof targetBlock._setupAccessibleElement === "function") {
                            targetBlock._setupAccessibleElement();
                        }
                    } else {
                        targetBlock.inCollapsed = true;
                        if (typeof targetBlock._removeAccessibleElement === "function") {
                            targetBlock._removeAccessibleElement();
                        }
                    }
                }
            }
        }

        // and the blocks inside the clamp.
        if (this.connections[2] !== null) {
            this.blocks.findDragGroup(this.connections[2]);
            for (let b = 0; b < this.blocks.dragGroup.length; b++) {
                const blk = this.blocks.dragGroup[b];
                const targetBlock = this.blocks.blockList[blk];
                if (targetBlock) {
                    // Look to see if the local parent block is collapsed.
                    const parent = this.blocks.insideInlineCollapsibleBlock(blk);
                    if (parent === null || !this.blocks.blockList[parent].collapsed) {
                        targetBlock.container.visible = collapse;
                        if (collapse) {
                            targetBlock.inCollapsed = false;
                            if (typeof targetBlock._setupAccessibleElement === "function") {
                                targetBlock._setupAccessibleElement();
                            }
                        } else {
                            targetBlock.inCollapsed = true;
                            if (typeof targetBlock._removeAccessibleElement === "function") {
                                targetBlock._removeAccessibleElement();
                            }
                        }
                    } else {
                        // Parent is collapsed, so keep hidden.
                        targetBlock.container.visible = false;
                        targetBlock.inCollapsed = true;
                        if (typeof targetBlock._removeAccessibleElement === "function") {
                            targetBlock._removeAccessibleElement();
                        }
                    }
                }
            }
        }

        // Reposition the blocks below.
        if (this.connections[3] !== null) {
            // The last connection is flow. The second to last
            // connection is child flow.  FIX ME: This will not work
            // if there is more than one arg, e.g. n > 4.
            const n = this.docks.length;
            let dy;
            if (collapse) {
                dy =
                    this.blocks.blockList[thisBlock].docks[n - 1][1] -
                    this.blocks.blockList[thisBlock].docks[n - 2][1];
            } else {
                dy =
                    this.blocks.blockList[thisBlock].docks[n - 2][1] -
                    this.blocks.blockList[thisBlock].docks[n - 1][1];
            }

            this.blocks.findDragGroup(this.connections[3]);
            for (let b = 0; b < this.blocks.dragGroup.length; b++) {
                this.blocks.moveBlockRelative(this.blocks.dragGroup[b], 0, dy);
            }

            this.blocks.adjustDocks(thisBlock, true);
        }

        // Look to see if we are in a clamp block. If so, readjust.
        const clampList = [];
        this.blocks.findNestedClampBlocks(thisBlock, clampList);
        if (clampList.length > 0) {
            this.blocks.clampBlocksToCheck = clampList;
            this.blocks.adjustExpandableClampBlock();
        }

        this.activity.refreshCanvas();
    }

    /**
     * Position any addition text on a block.
     * @private
     * @param blockscale - used to scale the text
     * @returns {void}
     */
    _positionText(blockScale) {
        this.text.textBaseline = "alphabetic";
        this.text.textAlign = "right";
        const fontSize = 10 * blockScale;
        this.text.font = fontSize + "px Sans";
        this.text.x = Math.floor((TEXTX * blockScale) / 2 + 0.5);
        this.text.y = Math.floor((TEXTY * blockScale) / 2 + 0.5);

        // Some special cases
        if (this.hasValueDrivenLabel()) {
            this.text.textAlign = "center";
            this.text.x = Math.floor((VALUETEXTX * blockScale) / 2 + 10.0);
            if (this.hasWideLabel()) {
                this.text.x = Math.floor(this.text.x * 1.75 + 0.5);
            } else if (this.name === "text") {
                this.text.x = Math.floor(this.width / 2 + 0.5);
            }
        } else if (this.name === "nameddo") {
            this.text.textAlign = "center";
            this.text.x = Math.floor(this.width / 2 + 0.5);
        } else if (this.protoblock.args === 0) {
            // const bounds = this.container.getBounds();
            this.text.x = Math.floor(this.width - 25 + 0.5);
        } else if (this.isCollapsible()) {
            this.text.x += Math.floor(15 * blockScale);
        } else {
            this.text.textAlign = "left";
            if (this.docks[0][2] === "booleanout") {
                this.text.y = Math.floor(this.docks[0][1] + 0.5);
            }
        }

        // Ensure text is on top.
        const zIndex = this.container.children.length - 1;
        this.container.setChildIndex(this.text, zIndex);
        this.updateCache();
    }

    /**
     * Position media artwork on a block.
     * @private
     * @param bitmap - image
     * @param width - width of canvas
     * @param height - height of canvas
     * @param blockscale - scale
     * Position inserted media.
     * @returns {void}
     */
    _positionMedia(bitmap, width, height, blockScale) {
        // Use actual block dimensions instead of MEDIASAFEAREA to ensure image fits
        // Account for padding (approximately 20% of block size for margins)
        const maxWidth = this.width * 0.6; // Leave 40% for block chrome
        const maxHeight = this.height * 0.6; // Leave 40% for block chrome

        // Calculate scale to fit within both dimensions
        const scaleX = maxWidth / width;
        const scaleY = maxHeight / height;

        // Use the minimum to ensure it fits in both dimensions
        bitmap.scaleX = bitmap.scaleY = bitmap.scale = Math.min(scaleX, scaleY);

        // Center the image within the block
        bitmap.x = ((MEDIASAFEAREA[0] - 10) * blockScale) / 2;
        bitmap.y = (MEDIASAFEAREA[1] * blockScale) / 2;
    }
    /**
     * Position the label for a collapsed block.
     * @private
     * @param blockscale - scale
     * @returns {void}
     */
    _positionCollapseLabel(blockScale) {
        if (this.isInlineCollapsible()) {
            this.collapseText.x = Math.floor(
                ((COLLAPSETEXTX + STANDARDBLOCKHEIGHT) * blockScale) / 2 + 0.5
            );
            this.collapseText.y = Math.floor(((COLLAPSETEXTY - 8) * blockScale) / 2 + 0.5);
        } else {
            this.collapseText.x = Math.floor(((COLLAPSETEXTX + 30) * blockScale) / 2 + 0.5);
            this.collapseText.y = Math.floor((COLLAPSETEXTY * blockScale) / 2 + 0.5);
        }

        // Ensure text is on top.
        const zIndex = this.container.children.length - 1;
        this.container.setChildIndex(this.collapseText, zIndex);
    }

    /**
     * Determine the hit area for a block.
     * @deprecated
     * @private
     * @returns {void}
     */
    _calculateBlockHitArea() {
        const hitArea = new createjs.Shape();
        hitArea.graphics
            .beginFill("platformColor.hitAreaGraphicsBeginFill")
            .drawRect(0, 0, this.width, this.hitHeight);
        this.container.hitArea = hitArea;
    }

    /**
     * These are the event handlers for block containers.
     * @private
     * @returns {void}
     */
    _loadEventHandlers() {
        const that = this;
        const thisBlock = this.blockIndex;

        this._calculateBlockHitArea();
        this._setupAccessibleElement();

        this.container.on("mouseover", () => {
            _getStatic("contextWheelDiv").style.display = "none";

            if (!that.activity.logo.runningLilypond) {
                document.body.style.cursor = "pointer";
            }
            if (!that.blocks.selectionModeOn) {
                that.blocks.highlight(thisBlock, true);
            }
            that.blocks.activeBlock = thisBlock;
            // that.activity.refreshCanvas();
        });

        let haveClick = false;
        let moved = false;
        let suppressClickAfterDrag = false;
        let locked = false;
        let getInput = window.hasMouse;

        // Cached drag state: computed once at mousedown, reused during pressmove.
        // This avoids redundant O(N) findDragGroup and O(D) rest2 chain walks
        // on every mouse move event (which fires 60+ times per second).
        let _dragHasRest2 = false;
        let _dragSpatialGridDirty = false;

        /**
         * Handles the click event on the block container.
         * @param {Event} event - The click event.
         */
        this.container.on("click", event => {
            that.activity.closeHelpfulWheel();
            const _scheduleDelayedRun = topBlock => {
                const runCmd = () => {
                    that.activity.logo.runLogoCommands(topBlock);
                    that.activity.toolbar.highlightStop(platformColor.stopIconcolor);
                };
                const timerManager =
                    that.activity && that.activity.logo && that.activity.logo._timerManager;
                if (timerManager && typeof timerManager.setTimeout === "function") {
                    timerManager.setTimeout(runCmd, 250);
                } else if (that.blocks && typeof that.blocks.setTimeout === "function") {
                    that.blocks.setTimeout(runCmd, 250);
                } else {
                    setTimeout(runCmd, 250);
                }
            };
            // We might be able to check which button was clicked.
            if (suppressClickAfterDrag) {
                suppressClickAfterDrag = false;
                return;
            }
            if (that._triggerLongPress) {
                that._triggerLongPress = false;
                if (
                    event.nativeEvent &&
                    typeof event.nativeEvent.stopImmediatePropagation === "function"
                ) {
                    event.nativeEvent.stopImmediatePropagation();
                } else if (typeof event.stopPropagation === "function") {
                    event.stopPropagation();
                }
                return;
            }

            if ("nativeEvent" in event) {
                if ("button" in event.nativeEvent && event.nativeEvent.button === 2) {
                    that.blocks.stageClick = true;
                    _getStatic("wheelDiv").style.display = "none";
                    that.blocks.activeBlock = thisBlock;
                    piemenuBlockContext(that);
                    return;
                } else if ("ctrlKey" in event.nativeEvent && event.nativeEvent.ctrlKey) {
                    that.blocks.activeBlock = thisBlock;
                    piemenuBlockContext(that);
                    return;
                } else if ("shiftKey" in event.nativeEvent && event.nativeEvent.shiftKey) {
                    const topBlock = that.blocks.findTopBlock(thisBlock);
                    if (that.activity.turtles.running()) {
                        that.activity.logo.doStopTurtles();

                        _scheduleDelayedRun(topBlock);
                    } else {
                        that.activity.logo.runLogoCommands(topBlock);
                        that.activity.toolbar.highlightStop(platformColor.stopIconcolor);
                    }

                    return;
                }
            }

            if (that.blocks.getLongPressStatus()) {
                return;
            }

            that.blocks.activeBlock = thisBlock;
            haveClick = true;

            if (locked) {
                return;
            }

            locked = true;
            if (that.blocks && typeof that.blocks.setTimeout === "function") {
                that.blocks.setTimeout(() => {
                    locked = false;
                }, 500);
            } else {
                setTimeout(() => {
                    locked = false;
                }, 500);
            }

            hideDOMLabel();
            that._checkWidgets(false);

            let topBlk;

            const dx = event.stageX / that.activity.turtleBlocksScale - that.container.x;
            if (!moved && that.isCollapsible() && dx < 30 / that.activity.getStageScale()) {
                that.collapseToggle();
            } else if (!moved && (window.hasMouse || getInput)) {
                if (["media", "audiofile", "loadFile"].includes(that.name)) {
                    that._doOpenMedia(thisBlock);
                } else if (that.hasValueDrivenLabel()) {
                    if (!that.trash) {
                        if (that._triggerLongPress) {
                            that._triggerLongPress = false;
                        } else {
                            that._changeLabel();
                        }
                    }
                } else {
                    if (!that.blocks.getLongPressStatus() && !that.blocks.stageClick) {
                        topBlk = that.blocks.findTopBlock(thisBlock);

                        that.activity.runMode = "normal";
                        that.activity.logo.synth.resume();

                        if (that.activity.turtles.running()) {
                            that.activity.logo.doStopTurtles();

                            _scheduleDelayedRun(topBlk);
                        } else {
                            that.activity.logo.runLogoCommands(topBlk);
                            that.activity.toolbar.highlightStop(platformColor.stopIconcolor);
                        }
                    }
                }
            } else if (!moved) {
                if (!that.blocks.getLongPressStatus() && !that.blocks.stageClick) {
                    topBlk = that.blocks.findTopBlock(thisBlock);

                    that.activity.runMode = "normal";
                    that.activity.logo.synth.resume();

                    if (that.activity.turtles.running()) {
                        that.activity.logo.doStopTurtles();

                        _scheduleDelayedRun(topBlk);
                    } else {
                        that.activity.logo.runLogoCommands(topBlk);
                        that.activity.toolbar.highlightStop(platformColor.stopIconcolor);
                    }
                }
            }
        });

        /**
         * Handles the mousedown event on the block container.
         * @param {Event} event - The mousedown event.
         */
        this.container.on("mousedown", event => {
            docById("contextWheelDiv").style.display = "none";

            that._longPressButton =
                event.nativeEvent && typeof event.nativeEvent.button === "number"
                    ? event.nativeEvent.button
                    : 0;

            // Reset any stale hover-scaling state from prior drags.
            this._trashHoverGroupState = null;
            this._dragPointerDown = true;
            _dragSpatialGridDirty = false;

            // Track time for detecting long pause...
            that.blocks.mouseDownTime = new Date().getTime();

            // Record original coordinates for undoing positional changes
            that.blocks.dragStartX = that.container.x;
            that.blocks.dragStartY = that.container.y;

            const onLongPress = () => {
                that.blocks.activeBlock = that.blockIndex;
                that._triggerLongPress = true;
                that.blocks.dragStartX = undefined;
                that.blocks.dragStartY = undefined;
                window._contextWheelIgnoreNextClick = that._longPressButton === 0;
                window._contextWheelIgnoreNextMouseUp = true;
                that.blocks.triggerLongPress();
            };
            if (that.blocks && typeof that.blocks.setTimeout === "function") {
                that.blocks.longPressTimeout = that.blocks.setTimeout(onLongPress, LONGPRESSTIME);
            } else {
                that.blocks.longPressTimeout = setTimeout(onLongPress, LONGPRESSTIME);
            }

            //hide the trash when block is being collapse or expand
            const hasColExpBtns = this.collapseButtonBitmap && this.expandButtonBitmap;

            if (hasColExpBtns) {
                const localPoint = this.container.globalToLocal(event.stageX, event.stageY);
                const isColExpClick =
                    this.collapseButtonBitmap.getBounds().contains(localPoint.x, localPoint.y) ||
                    this.expandButtonBitmap.getBounds().contains(localPoint.x, localPoint.y);

                if (isColExpClick) {
                    that.blocks.dragStartX = undefined;
                    that.blocks.dragStartY = undefined;
                    that.activity.trashcan.hide();
                    return;
                }
            }

            // Always show the trash when there is a block selected,
            that.activity.trashcan.show();

            // Raise entire stack to the top.
            that.blocks.raiseStackToTop(thisBlock);

            // And possibly the collapse button.
            if (that.collapseContainer !== null && that.collapseContainer !== undefined) {
                // Ensure the blocksContainer still exisits.
                if (
                    that.activity.blocksContainer !== null &&
                    that.activity.blocksContainer !== undefined
                ) {
                    that.activity.blocksContainer.setChildIndex(
                        that.collapseContainer,
                        that.activity.blocksContainer.children.length - 1
                    );
                }
            }

            moved = false;
            suppressClickAfterDrag = false;
            getInput =
                window.hasMouse ||
                (typeof that.hasValueDrivenLabel === "function" && that.hasValueDrivenLabel());
            that.original = {
                x: event.stageX / that.activity.turtleBlocksScale,
                y: event.stageY / that.activity.turtleBlocksScale
            };

            that.offset = {
                x: Math.round(that.container.x - that.original.x),
                y: Math.round(that.container.y - that.original.y)
            };

            // Cache the drag group once on mousedown instead of
            // recomputing the tree traversal on every pressmove.
            that.blocks.cacheDragGroup(thisBlock);
            // Track the drag group for viewport culling exemption during drag,
            // so off-screen stack siblings remain visible while being dragged
            // into view (avoids "pop-in" on release).
            const group = that.blocks._cachedDragGroup;
            if (group && group.length > 0) {
                that.blocks._dragActiveGroup = new Set(group);
            }
            // Invalidate the top-block cache since a drag may
            // disconnect blocks, changing the topology.
            that.blocks.invalidateTopBlockCache();

            // Pre-compute whether the chain below contains a rest2 block.
            // This avoids walking the entire connection chain on every
            // mouse move event.
            _dragHasRest2 = false;
            let checkBlock = that.blocks.blockList[that.connections[1]];
            while (checkBlock !== null && checkBlock !== undefined) {
                if (checkBlock?.name === "rest2") {
                    _dragHasRest2 = true;
                    break;
                }
                checkBlock = checkBlock?.blocks.blockList[checkBlock.connections[1]];
            }
        });

        /**
         * Handles the pressmove event on the block container.
         * Performance-optimized: uses cached drag group, batched block
         * moves, throttled edge scroll, and a single deferred
         * checkBounds + refreshCanvas per frame.
         * @param {Event} event - The pressmove event.
         */
        this.container.on("pressmove", event => {
            // Prevent the browser's default drag behavior
            event.nativeEvent.preventDefault();

            // A long press opens the context menu instead of starting a drag.
            if (that._triggerLongPress || that.blocks.getLongPressStatus()) {
                return;
            }

            // Don't allow silence block to be dragged out of a note.
            if (that.name === "rest2") {
                return;
            }

            // Do not allow a vspace block attached to a silence block to be dragged out of a note.
            if (
                that?.name === "vspace" &&
                that.blocks.blockList[that.connections[1]]?.name === "rest2"
            ) {
                return;
            }

            // Use the cached rest2 check from mousedown instead of
            // walking the chain on every mouse move event.
            if (_dragHasRest2) {
                this.activity.errorMsg(_("Silence block cannot be removed."), that);
                return;
            }

            // Do not move blocks while a pie menu is visible.
            const wheelDiv = typeof docById === "function" ? docById("wheelDiv") : null;
            if (wheelDiv && wheelDiv.style && wheelDiv.style.display !== "none") {
                return;
            }

            const stageScale = that.activity.turtleBlocksScale;
            const movedDx = Math.abs(event.stageX / stageScale - that.original.x);
            const movedDy = Math.abs(event.stageY / stageScale - that.original.y);
            if (movedDx > 0 || movedDy > 0) {
                that._clearLongPress();
            }
            const hasValueLabel =
                typeof that.hasValueDrivenLabel === "function" && that.hasValueDrivenLabel();
            const dragDistance = hasValueLabel ? Math.hypot(movedDx, movedDy) : 0;

            if (window.hasMouse) {
                const hitThreshold = hasValueLabel ? dragDistance > 8 : movedDx + movedDy > 5;
                if (hitThreshold) {
                    moved = true;
                    if (hasValueLabel) {
                        suppressClickAfterDrag = true;
                    }
                    // Announce block drag to screen readers (screen reader only, no visual message)
                    if (!that._announced) {
                        that._announced = true;
                        const blockLabel =
                            (that.protoblock.staticLabels && that.protoblock.staticLabels[0]) ||
                            that.name;
                        announceToScreenReader(_("picked up") + " " + blockLabel);
                    }
                } else if (hasValueLabel && !moved) {
                    return;
                }
            } else {
                // Keep small click jitter on value-driven pie-menu blocks from moving the block.
                if (hasValueLabel && dragDistance <= 8 && !moved) {
                    return;
                }

                // On touch, mark moved & suppress input as soon as the gesture crosses the
                // checkMoved/drag threshold so flicks under 200 ms cannot trigger click or
                // pressup input simulation upon release.
                if (movedDx + movedDy > 20 || (hasValueLabel && dragDistance > 8)) {
                    getInput = false;
                    moved = true;
                    if (hasValueLabel) {
                        suppressClickAfterDrag = true;
                    }
                }

                // Make it easier to select text on mobile.
                const checkMoved = () => {
                    if (!that._dragPointerDown || moved) {
                        return;
                    }
                    getInput = true;
                };
                if (that.blocks && typeof that.blocks.setTimeout === "function") {
                    that.blocks.setTimeout(checkMoved, 200);
                } else {
                    setTimeout(checkMoved, 200);
                }
            }

            const oldX = that.container.x;
            const oldY = that.container.y;

            const dx = Math.round(
                event.stageX / that.activity.turtleBlocksScale + that.offset.x - oldX
            );
            let dy = Math.round(
                event.stageY / that.activity.turtleBlocksScale + that.offset.y - oldY
            );

            const finalPos = oldY + dy;
            if (that.activity.blocksContainer.y === 0 && finalPos < 45) {
                dy += 45 - finalPos;
            }

            // Edge-scroll: throttled to ~60fps (16ms) to avoid
            // running moveAllBlocksExcept on every mouse event.
            const now = Date.now();
            // Compare in CSS pixels: stageX is in canvas pixels.
            const pointerX = event.stageX / that.activity.turtleBlocksScale;
            const pointerY = event.stageY / that.activity.turtleBlocksScale;
            if (now - that.blocks._lastEdgeScrollTime >= 16) {
                if (pointerX < 10 && that.activity.scrollBlockContainer) {
                    that.blocks.moveAllBlocksExcept(that, 10, 0);
                    that.blocks._lastEdgeScrollTime = now;
                } else if (
                    pointerX > window.innerWidth - 10 &&
                    that.activity.scrollBlockContainer
                ) {
                    that.blocks.moveAllBlocksExcept(that, -10, 0);
                    that.blocks._lastEdgeScrollTime = now;
                } else if (pointerY > window.innerHeight - 10) {
                    that.blocks.moveAllBlocksExcept(that, 0, -10);
                    that.blocks._lastEdgeScrollTime = now;
                } else if (pointerY < 60) {
                    that.blocks.moveAllBlocksExcept(that, 0, 10);
                    that.blocks._lastEdgeScrollTime = now;
                }
            }

            that._clearLongPress(true);

            if (!moved && that.label !== null) {
                that.label.style.display = "none";
            }

            // Move the dragged block itself (batched — no checkBounds).
            that.blocks.moveBlockRelativeBatched(thisBlock, dx, dy, true);
            _dragSpatialGridDirty ||= dx !== 0 || dy !== 0;

            // If we are over the trash, warn the user.
            const overTrash = that.activity.trashcan.overTrashcan(
                event.stageX / that.activity.turtleBlocksScale,
                event.stageY / that.activity.turtleBlocksScale
            );
            if (overTrash) {
                that.activity.trashcan.startHighlightAnimation();
            } else {
                that.activity.trashcan.stopHighlightAnimation();
            }

            // Visual dock snap indicator (throttled to ~60fps).
            // 16ms corresponds to one frame at ~60fps (1000ms / 60 ≈ 16.6ms), preventing
            // expensive spatial dock candidate scans on every high-frequency pointer move event.
            const SNAP_CHECK_INTERVAL_MS = 16;
            if (!overTrash && typeof that.blocks.findDockCandidate === "function") {
                if (
                    !that.blocks._lastSnapCheckTime ||
                    now - that.blocks._lastSnapCheckTime >= SNAP_CHECK_INTERVAL_MS
                ) {
                    that.blocks._lastSnapCheckTime = now;
                    const candidate = that.blocks.findDockCandidate(thisBlock);
                    if (candidate && typeof that.blocks.showSnapIndicator === "function") {
                        that.blocks.showSnapIndicator(candidate);
                    } else if (typeof that.blocks.hideSnapIndicator === "function") {
                        that.blocks.hideSnapIndicator();
                    }
                }
            } else if (typeof that.blocks.hideSnapIndicator === "function") {
                that.blocks._lastSnapCheckTime = 0;
                that.blocks.hideSnapIndicator();
            }

            if (that.isValueBlock() && that.name !== "media") {
                // Ensure text is on top
                that.container.setChildIndex(that.text, that.container.children.length - 1);
            }

            // Move connected blocks using the cached drag group
            // (computed once on mousedown, not every pressmove).
            const cachedGroup = that.blocks._cachedDragGroup;
            if (cachedGroup !== null && cachedGroup.length > 0) {
                for (let b = 0; b < cachedGroup.length; b++) {
                    const blk = cachedGroup[b];
                    if (blk !== thisBlock) {
                        that.blocks.moveBlockRelativeBatched(blk, dx, dy, true);
                    }
                }
            } else {
                // Fallback: recompute if cache is missing
                that.blocks.findDragGroup(thisBlock);
                if (that.blocks.dragGroup.length > 0) {
                    for (let b = 0; b < that.blocks.dragGroup.length; b++) {
                        const blk = that.blocks.dragGroup[b];
                        if (b !== 0) {
                            that.blocks.moveBlockRelativeBatched(blk, dx, dy, true);
                        }
                    }
                }
            }

            // Single deferred checkBounds + single canvas refresh per frame
            that.blocks.scheduleCheckBounds();
            that._setDragGroupTrashHoverScale(overTrash, dx, dy);
            that.activity.refreshCanvas();
        });

        /**
         * Defines the event handler for mouseout event on the container.
         * If a long press is not detected, triggers the mouseout callback.
         * Otherwise, clears the long press status and timeout.
         * Unhighlights the block and resets the active block.
         * @param {Event} event - The mouseout event object.
         */
        this.container.on("mouseout", event => {
            // Ignore transient mouseout while actively dragging.
            if (that._dragPointerDown) {
                that._clearLongPress();
                return;
            }

            if (!that.blocks.isBlockMoving && typeof that.blocks.hideSnapIndicator === "function") {
                that.blocks.hideSnapIndicator();
            }

            if (!that.blocks.getLongPressStatus()) {
                that._mouseoutCallback(event, moved, haveClick, false, false, false, getInput);
            } else {
                that._clearLongPress();
            }
            if (!that.blocks.selectionModeOn) {
                that.blocks.unhighlight(thisBlock, true);
            }
            that.blocks.activeBlock = null;
            // Release cached drag group and top-block map
            that.blocks.clearCachedDragGroup();
            that.blocks.invalidateTopBlockCache();

            // Clear cached drag state.
            _dragHasRest2 = false;
            moved = false;
        });

        /**
         * Defines the event handler for pressup event on the container.
         * If a long press is not detected, triggers the mouseout callback.
         * Otherwise, clears the long press status and timeout.
         * Unhighlights the block and resets the active block.
         * @param {Event} event - The pressup event object.
         */
        this.container.on("pressup", event => {
            that._dragPointerDown = false;
            that.blocks._lastSnapCheckTime = 0;

            if (typeof that.blocks.hideSnapIndicator === "function") {
                that.blocks.hideSnapIndicator();
            }

            if (!that.blocks.getLongPressStatus()) {
                that._mouseoutCallback(
                    event,
                    moved,
                    haveClick,
                    false,
                    true,
                    _dragSpatialGridDirty,
                    getInput
                );
            } else {
                that._clearLongPress();
            }

            that.blocks.unhighlight(thisBlock, true);
            that.blocks.activeBlock = null;
            // Release cached drag group and top-block map
            that.blocks.clearCachedDragGroup();
            that.blocks.invalidateTopBlockCache();

            // Clear cached drag state.
            _dragHasRest2 = false;
            _dragSpatialGridDirty = false;
            moved = false;
            that._announced = false;
        });
    }

    /**
     * Cancels any pending long-press timer and resets long-press state.
     * @private
     * @param {boolean} [onlyWhenActive=false] - Skip clearLongPress when no timer was pending.
     * @returns {void}
     */
    _clearLongPress(onlyWhenActive = false) {
        if (!this.blocks) {
            return;
        }
        // eslint-disable-next-line eqeqeq
        const hasPendingTimeout = this.blocks.longPressTimeout != null;
        if (hasPendingTimeout) {
            if (typeof this.blocks.clearTimeout === "function") {
                this.blocks.clearTimeout(this.blocks.longPressTimeout);
            } else {
                clearTimeout(this.blocks.longPressTimeout);
            }
            this.blocks.longPressTimeout = null;
        }
        if (
            (!onlyWhenActive || hasPendingTimeout) &&
            typeof this.blocks.clearLongPress === "function"
        ) {
            this.blocks.clearLongPress();
        }
    }

    /**
     * Handles mouseout events and processes related actions.
     * @private
     * @param {Event} event - The mouse event.
     * @param {boolean} moved - Indicates if the cursor moved.
     * @param {boolean} haveClick - Indicates if a click event occurred.
     * @param {boolean} hideDOM - Indicates whether to hide DOM elements.
     * @param {boolean} dragEnded - Indicates whether this callback is from drag release.
     * @param {boolean} spatialGridDirty - Indicates whether grid reconciliation was deferred.
     * @param {boolean} allowTouchInput - Whether touch input simulation is allowed on release.
     * Sets cursor style to default.
     * @returns {void}
     */
    _mouseoutCallback(
        event,
        moved,
        haveClick,
        hideDOM,
        dragEnded = false,
        spatialGridDirty = false,
        allowTouchInput = true
    ) {
        const thisBlock = this.blockIndex;
        if (!this.activity.logo.runningLilypond) {
            document.body.style.cursor = "default";
        }

        // Restore drag scaling only when drag interaction actually ends.
        if (dragEnded) {
            this._setDragGroupTrashHoverScale(false, 0, 0, true);
        }

        if (spatialGridDirty) {
            this.blocks.syncDragGroupSpatialGrid();
            this.blocks._updateViewportCulling();
        }

        // Always hide the trash when there is no block selected.
        if (!moved || dragEnded) {
            this.activity.trashcan.hide();
        }

        this._clearLongPress(true);

        if (moved && dragEnded) {
            // Check if block is in the trash.
            if (
                this.activity.trashcan.overTrashcan(
                    event.stageX / this.activity.turtleBlocksScale,
                    event.stageY / this.activity.turtleBlocksScale
                )
            ) {
                this.blocks.sendStackToTrash(this);
                this.activity.textMsg(
                    _(
                        "You can restore deleted blocks from the trash with the Restore From Trash button."
                    ),
                    3000
                );
            } else {
                // Otherwise, process move.
                // Also, keep track of the time of the last move.
                this.blocks.mouseDownTime = new Date().getTime();
                const moveResult = this.blocks.blockMoved(thisBlock);
                if (moveResult && typeof moveResult.then === "function") {
                    moveResult.then(() => {
                        if (!this.blocks || !this.blocks.blockList || this.blockIndex < 0) {
                            return;
                        }
                        const topBlock =
                            typeof this.blocks.findTopBlock === "function"
                                ? this.blocks.findTopBlock(this.blockIndex)
                                : this.blockIndex;
                        this.blocks.adjustDocks(topBlock ?? this.blockIndex, true);
                    });
                } else {
                    this.blocks.adjustDocks(this.blockIndex, true);
                }
            }
        } else if (this.hasValueDrivenLabel() || ["media", "loadFile"].includes(this.name)) {
            const canOpenTouchInput = ["media", "loadFile"].includes(this.name) || allowTouchInput;
            if (!haveClick && !window.hasMouse && canOpenTouchInput) {
                // Simulate click on Android.
                if (new Date().getTime() - this.blocks.mouseDownTime < 500) {
                    if (!this.trash) {
                        this.blocks.mouseDownTime = new Date().getTime();
                        if (this.name === "media" || this.name === "loadFile") {
                            this._doOpenMedia(thisBlock);
                        } else {
                            this._changeLabel();
                        }
                    }
                }
            }
        }

        if (dragEnded) {
            this.blocks.dragStartX = undefined;
            this.blocks.dragStartY = undefined;
        }

        if (hideDOM) {
            // Did the mouse move out off the block? If so, hide the
            // label DOM element.
            if (
                event.stageX / this.activity.turtleBlocksScale < this.container.x ||
                event.stageX / this.activity.turtleBlocksScale > this.container.x + this.width ||
                event.stageY / this.activity.turtleBlocksScale < this.container.y ||
                event.stageY / this.activity.turtleBlocksScale > this.container.y + this.hitHeight
            ) {
                // There are lots of special cases where we want to
                // use piemenus. Make sure this is not one of them.
                if (!this._usePiemenu()) {
                    this._labelChanged(true, true);
                    hideDOMLabel();
                    this._checkWidgets(false);
                }

                this.blocks.unhighlight(null);
                this.activity.refreshCanvas();
            }

            this.blocks.activeBlock = null;
        }
    }

    /**
     * Checks if a pie menu should be used for this block.
     * @private
     * @returns {boolean} - Indicates whether a pie menu should be used.
     */
    _usePiemenu() {
        // Check on all the special cases were we want to use a pie menu.
        this._check_meter_block = null;

        // Special pie menus
        if (this.hasCapability("discreteChoice")) {
            return true;
        }

        // Numeric pie menus
        const blk = this.blockIndex;

        if (this.blocks.octaveNumber(blk)) {
            return true;
        }

        if (this.blocks.noteValueNumber(blk, 2)) {
            return true;
        }

        if (this.blocks.noteValueNumber(blk, 1)) {
            return true;
        }

        if (this.blocks.octaveModifierNumber(blk)) {
            return true;
        }

        if (this.blocks.intervalModifierNumber(blk)) {
            return true;
        }

        if (this._usePieNumberC3()) {
            return true;
        }

        if (this._usePieNumberC2()) {
            return true;
        }

        if (this._usePieNumberC1()) {
            return true;
        }

        return false;
    }

    /**
     * Checks if a pie menu should be used for this block based on Connection 1.
     * @private
     * @returns {boolean} - Indicates whether a pie menu should be used.
     */
    _usePieNumberC1() {
        // Dynamic numeric pie menus are inherited from the connected parent
        // block via piemenuValuesC1 metadata on its protoblock.
        const cblk = this.connections[0];

        if (cblk === null || cblk === undefined) {
            return false;
        }

        if (
            (this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC1?.length ?? 0) ===
            0
        ) {
            return false;
        }

        return this.blocks.blockList[cblk].connections[1] === this.blockIndex;
    }

    /**
     * Determines if this number block plugs into Connection 2 of a block that uses a pie menu.
     * @returns {boolean} - True if the block plugs into Connection 2 of a pie menu block, false otherwise.
     */
    _usePieNumberC2() {
        // Dynamic numeric pie menus are inherited from the connected parent
        // block via piemenuValuesC2 metadata on its protoblock.
        const cblk = this.connections[0];

        if (cblk === null || cblk === undefined) {
            return false;
        }

        if (
            (this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC2?.length ?? 0) ===
            0
        ) {
            return false;
        }

        return this.blocks.blockList[cblk].connections[2] === this.blockIndex;
    }

    /**
     * Determines if this number block plugs into Connection 3 of a block that uses a pie menu.
     * @returns {boolean} - True if the block plugs into Connection 3 of a pie menu block, false otherwise.
     */
    _usePieNumberC3() {
        // Dynamic numeric pie menus are inherited from the connected parent
        // block via piemenuValuesC3 metadata on its protoblock.
        const cblk = this.connections[0];

        if (cblk === null || cblk === undefined) {
            return false;
        }

        if (
            (this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC3?.length ?? 0) ===
            0
        ) {
            return false;
        }

        return this.blocks.blockList[cblk].connections[3] === this.blockIndex;
    }

    /**
     * Ensures that the decoration is on top of the block.
     */
    _ensureDecorationOnTop() {
        // Find the turtle decoration and move it to the top.
        for (let child = 0; child < this.container.children.length; child++) {
            if (this.container.children[child].name === "decoration") {
                // Drum block in collapsed state is less wide.
                // Deprecated
                let dx = 0;
                if (this.name === "drum" && this.collapsed) {
                    dx = (25 * this.protoblock.scale) / 2;
                }

                for (let t = 0; t < this.activity.turtles.getTurtleCount(); t++) {
                    if (this.activity.turtles.getTurtle(t).startBlock === this) {
                        this.activity.turtles.getTurtle(t).decorationBitmap.x =
                            this.width - dx - (30 * this.protoblock.scale) / 2;
                        break;
                    }
                }

                this.container.setChildIndex(
                    this.container.children[child],
                    this.container.children.length - 1
                );
                break;
            }
        }

        this.container.setChildIndex(this.bitmap, 0);
        this.container.setChildIndex(this.highlightBitmap, 0);
        if (this.disconnectedBitmap !== null) {
            this.container.setChildIndex(this.disconnectedBitmap, 0);
        }

        this.updateCache();
    }

    /**
     * Change the label in a parameter block.
     * @private
     * @returns {void}
     */
    _changeLabel() {
        const that = this;
        this._capturedInitialValue = this.value;
        this._capturedInitialText = this.text ? this.text.text : null;
        const x = this.container.x;
        const y = this.container.y;

        const canvasLeft = this.activity.canvas.offsetLeft + 28 * this.blocks.blockScale;
        const canvasTop = this.activity.canvas.offsetTop + 6 * this.blocks.blockScale;

        const selectorWidth = 150;

        let movedStage = false;
        let fromY,
            labelValue,
            obj,
            selectedNote,
            selectedAttr,
            selectedAccidental,
            selectedMode,
            selectedChord,
            selectedInvert,
            selectedInterval,
            selectedDrum,
            selectedEffect,
            selectedVoice,
            selectedNoise,
            selectedTemperament,
            selectedValue,
            selectedType,
            selectedWrap;
        if (!window.hasMouse && this.activity.blocksContainer.y + y > 75) {
            movedStage = true;
            fromY = this.activity.blocksContainer.y;
            this.activity.blocksContainer.y = -y + 75;
        }

        // A place in the DOM to put modifiable labels (textareas).
        if (this.label !== null) {
            labelValue = this.label.value;
        } else {
            labelValue = this.value;
        }

        const labelElem = _getStatic("labelDiv");

        if (this.name === "text") {
            // Create a new input element for this block
            const el = document.createElement("input");
            el.id = "textLabel";
            el.style.position = "absolute";
            el.style.webkitUserSelect = "text";
            el.style.mozUserSelect = "text";
            el.style.msUserSelect = "text";
            el.className = "text";
            el.type = "text";

            // Ensure it is the child of labelElem
            labelElem.textContent = "";
            labelElem.appendChild(el);

            this.label = el;
            this.label.value = labelValue;
            this.label.style.display = "";
            labelElem.classList.add("hasKeyboard");

            // set the position of cursor to the end (for text value)
            const valueLength = this.label.value.length;
            this.label.setSelectionRange(valueLength, valueLength);
        } else if (this.name === "solfege") {
            obj = splitSolfege(this.value);
            // solfnotes_ is used in the interface for internationalization.
            //.TRANS: the note names must be separated by single spaces
            const solfnotes_ = _("ti la sol fa mi re do").split(" ");

            if (this.piemenuOKtoLaunch()) {
                piemenuPitches(this, solfnotes_, SOLFNOTES, SOLFATTRS, obj[0], obj[1]);
            }
        } else if (this.name === "scaledegree2") {
            obj = splitScaleDegree(this.value);
            const scalenotes_ = "7 6 5 4 3 2 1".split(" ");
            if (this.piemenuOKtoLaunch()) {
                piemenuPitches(this, scalenotes_, SCALENOTES, SOLFATTRS, obj[0], obj[1]);
            }
        } else if (this.name === "customNote") {
            const keys = getTemperamentKeys();
            const noteLabels = {};
            const customLabels = [];
            for (let i = 0; i < keys.length; i++) {
                const temperament = getTemperament(keys[i]);
                // Only add valid custom temperaments with note definitions to noteLabels
                if (
                    isCustomTemperament(keys[i]) &&
                    temperament &&
                    !isEquallyTempered(keys[i]) &&
                    temperament["0"] &&
                    Array.isArray(temperament["0"])
                ) {
                    customLabels.push(keys[i]);
                    noteLabels[keys[i]] = temperament;
                }
            }
            if (!customLabels.length) {
                const defaultCustom = {
                    0: [1, "C", 4],
                    1: [1.189, "D#", 4],
                    2: [1.334, "F", 4],
                    3: [1.498, "G", 4],
                    4: [1.781, "A#", 4],
                    pitchNumber: 5
                };
                customLabels.push("custom");
                noteLabels["custom"] = defaultCustom;
                const currentCustom = getTemperament("custom");
                if (!currentCustom || !currentCustom["0"] || !Array.isArray(currentCustom["0"])) {
                    addTemperamentToDictionary("custom", defaultCustom);
                }
            }
            let selectedCustom;
            const activeTemperament =
                this.activity &&
                this.activity.logo &&
                this.activity.logo.synth &&
                this.activity.logo.synth.inTemperament;
            if (this.customID !== null && customLabels.includes(this.customID)) {
                selectedCustom = this.customID;
            } else if (activeTemperament && customLabels.includes(activeTemperament)) {
                selectedCustom = activeTemperament;
            } else {
                selectedCustom = customLabels[0];
            }

            if (this.value !== null) {
                selectedNote = this.value;
            } else {
                // Ensure we have a valid temperament before accessing its properties
                const selectedTemperament =
                    noteLabels[selectedCustom] || getTemperament(selectedCustom);
                if (
                    selectedTemperament &&
                    selectedTemperament["0"] &&
                    selectedTemperament["0"][1]
                ) {
                    selectedNote = selectedTemperament["0"][1];
                } else {
                    // Fallback to a default note
                    selectedNote = "C";
                }
            }

            if (this.piemenuOKtoLaunch()) {
                piemenuCustomNotes(this, noteLabels, customLabels, selectedCustom, selectedNote);
            }
        } else if (this.name === "eastindiansolfege") {
            obj = splitSolfege(this.value);
            selectedNote = obj[0];
            selectedAttr = obj[1];

            if (this.piemenuOKtoLaunch()) {
                piemenuPitches(this, EASTINDIANSOLFNOTES, SOLFNOTES, SOLFATTRS, obj[0], obj[1]);
            }
        } else if (this.name === "notename") {
            const NOTENOTES = ["B", "A", "G", "F", "E", "D", "C"];
            if (this.value !== null) {
                selectedNote = this.value[0];
                if (this.value.length === 1) {
                    selectedAttr = "♮";
                } else if (this.value.length === 2) {
                    selectedAttr = this.value[1];
                } else {
                    selectedAttr = this.value[1] + this.value[2];
                }
            } else {
                selectedNote = "G";
                selectedAttr = "♮";
            }

            if (selectedAttr === "") {
                selectedAttr = "♮";
            }

            if (this.piemenuOKtoLaunch()) {
                piemenuPitches(this, NOTENOTES, NOTENOTES, SOLFATTRS, selectedNote, selectedAttr);
            }
        } else if (this.name === "modename") {
            if (this.value !== null) {
                selectedMode = this.value;
            } else {
                selectedMode = DEFAULTMODE;
            }

            piemenuModes(this, selectedMode);
        } else if (this.name === "chordname") {
            if (this.value !== null) {
                selectedChord = this.value;
            } else {
                selectedChord = DEFAULTCHORD;
            }

            piemenuChords(this, selectedChord);
        } else if (this.name === "accidentalname") {
            if (this.value !== null) {
                selectedAccidental = this.value;
            } else {
                selectedAccidental = DEFAULTACCIDENTAL;
            }

            if (this.piemenuOKtoLaunch()) {
                piemenuAccidentals(this, ACCIDENTALLABELS, ACCIDENTALNAMES, selectedAccidental);
            }
        } else if (this.name === "intervalname") {
            if (this.value !== null) {
                selectedInterval = this.value;
            } else {
                selectedInterval = DEFAULTINTERVAL;
            }

            if (this.piemenuOKtoLaunch()) {
                piemenuIntervals(this, selectedInterval);
            }
        } else if (this.name === "invertmode") {
            if (this.value !== null) {
                selectedInvert = this.value;
            } else {
                selectedInvert = DEFAULTINVERT;
            }

            const invertLabels = [];
            const invertValues = [];

            for (let i = 0; i < INVERTMODES.length; i++) {
                invertLabels.push(_(INVERTMODES[i][1]));
                invertValues.push(INVERTMODES[i][1]);
            }

            if (this.piemenuOKtoLaunch()) {
                piemenuBasic(this, invertLabels, invertValues, selectedInvert);
            }
        } else if (this.name === "drumname") {
            if (this.value !== null) {
                selectedDrum = this.value;
            } else {
                selectedDrum = DEFAULTDRUM;
            }

            const drumLabels = [];
            const drumValues = [];
            const categories = [];
            const categoriesList = [];
            for (let i = 0; i < DRUMNAMES.length; i++) {
                if (!EFFECTSNAMES.includes(DRUMNAMES[i][1])) {
                    const label = DRUMNAMES[i][5] ?? _(DRUMNAMES[i][1]);
                    if (getTextWidth(label, "bold 30pt Sans") > 400) {
                        drumLabels.push(label.slice(0, 8) + "...");
                    } else {
                        drumLabels.push(label);
                    }

                    drumValues.push(DRUMNAMES[i][1]);

                    if (!categoriesList.includes(DRUMNAMES[i][4])) {
                        categoriesList.push(DRUMNAMES[i][4]);
                    }

                    categories.push(categoriesList.indexOf(DRUMNAMES[i][4]));
                }
            }

            piemenuVoices(this, drumLabels, drumValues, categories, selectedDrum);
        } else if (this.name === "effectsname") {
            if (this.value !== null) {
                selectedDrum = this.value;
            } else {
                selectedEffect = DEFAULTEFFECT;
            }

            const effectLabels = [];
            const effectValues = [];
            const effectcategories = [];
            const effectcategoriesList = [];
            for (let i = 0; i < DRUMNAMES.length; i++) {
                if (EFFECTSNAMES.includes(DRUMNAMES[i][1])) {
                    const label = _(DRUMNAMES[i][1]);
                    if (getTextWidth(label, "Bold 30pt Sans") > 400) {
                        effectLabels.push(label.slice(0, 8) + "...");
                    } else {
                        effectLabels.push(label);
                    }

                    effectValues.push(DRUMNAMES[i][1]);

                    if (!effectcategoriesList.includes(DRUMNAMES[i][4])) {
                        effectcategoriesList.push(DRUMNAMES[i][4]);
                    }

                    effectcategories.push(effectcategoriesList.indexOf(DRUMNAMES[i][4]));
                }
            }

            piemenuVoices(this, effectLabels, effectValues, effectcategories, selectedEffect);
        } else if (this.name === "filtertype") {
            if (this.value !== null) {
                selectedType = this.value;
            } else {
                selectedType = DEFAULTFILTERTYPE;
            }

            const filterLabels = [];
            const filterValues = [];
            for (let i = 0; i < FILTERTYPES.length; i++) {
                filterLabels.push(_(FILTERTYPES[i][0]));
                filterValues.push(FILTERTYPES[i][1]);
            }

            piemenuBasic(
                this,
                filterLabels,
                filterValues,
                selectedType,
                platformColor.piemenuBasic
            );
        } else if (this.name === "oscillatortype") {
            if (this.value !== null) {
                selectedType = this.value;
            } else {
                selectedType = DEFAULTOSCILLATORTYPE;
            }

            const oscLabels = [];
            const oscValues = [];
            for (let i = 0; i < OSCTYPES.length; i++) {
                oscLabels.push(_(OSCTYPES[i][1]));
                oscValues.push(OSCTYPES[i][1]);
            }

            piemenuBasic(this, oscLabels, oscValues, selectedType, platformColor.piemenuBasic);
        } else if (this.name === "voicename") {
            if (this.value !== null) {
                selectedVoice = this.value;
            } else {
                selectedVoice = DEFAULTVOICE;
            }

            const voiceLabels = [];
            const voiceValues = [];
            const categories = [];
            const categoriesList = [];
            for (let i = 0; i < VOICENAMES.length; i++) {
                // Skip custom voice in Beginner Mode.
                if (this.activity.beginnerMode && VOICENAMES[i][1] === "custom") {
                    continue;
                }

                const label = _(VOICENAMES[i][1]);
                if (getTextWidth(label, "bold 30pt Sans") > 400) {
                    voiceLabels.push(label.slice(0, 8) + "...");
                } else {
                    voiceLabels.push(label);
                }

                voiceValues.push(VOICENAMES[i][1]);

                if (!categoriesList.includes(VOICENAMES[i][3])) {
                    categoriesList.push(VOICENAMES[i][3]);
                }

                categories.push(categoriesList.indexOf(VOICENAMES[i][3]));
            }

            piemenuVoices(this, voiceLabels, voiceValues, categories, selectedVoice);
        } else if (this.name === "noisename") {
            if (this.value !== null) {
                selectedNoise = this.value;
            } else {
                selectedNoise = DEFAULTNOISE;
            }

            const noiseLabels = [];
            const noiseValues = [];
            const categories = [];
            const categoriesList = [];
            for (let i = 0; i < NOISENAMES.length; i++) {
                const label = NOISENAMES[i][0];
                if (getTextWidth(label, "bold 30pt Sans") > 600) {
                    noiseLabels.push(label.slice(0, 16) + "...");
                } else {
                    noiseLabels.push(label);
                }

                noiseValues.push(NOISENAMES[i][1]);

                if (!categoriesList.includes(NOISENAMES[i][3])) {
                    categoriesList.push(NOISENAMES[i][3]);
                }

                categories.push(categoriesList.indexOf(NOISENAMES[i][3]));
            }

            piemenuVoices(this, noiseLabels, noiseValues, categories, selectedNoise, 90);
        } else if (this.name === "temperamentname") {
            if (this.value !== null) {
                selectedTemperament = this.value;
            } else {
                selectedTemperament = DEFAULTTEMPERAMENT;
            }

            const temperamentLabels = [];
            const temperamentValues = [];
            const temperamentsList = getTemperamentsList();
            for (let i = 0; i < temperamentsList.length; i++) {
                // Skip custom temperament in Beginner Mode.
                if (this.activity.beginnerMode && temperamentsList[i][1] === "custom") {
                    continue;
                }

                if (temperamentsList[i][0].length === 0) {
                    temperamentLabels.push(temperamentsList[i][2]);
                } else {
                    temperamentLabels.push(temperamentsList[i][0]);
                }

                temperamentValues.push(temperamentsList[i][1]);
            }

            piemenuBasic(
                this,
                temperamentLabels,
                temperamentValues,
                selectedTemperament,
                platformColor.piemenuBasic
            );
        } else if (this.name === "boolean") {
            if (this.value !== null) {
                selectedValue = this.value;
            } else {
                selectedValue = true;
            }

            const booleanLabels = [_("true"), _("false")];
            const booleanValues = [true, false];

            piemenuBoolean(this, booleanLabels, booleanValues, selectedValue);
        } else if (this.name === "grid") {
            selectedValue = this.value;

            let gridLabels = [];
            let gridValues = [];
            if (_THIS_IS_TURTLE_BLOCKS_) {
                gridLabels = [_("Cartesian"), _("polar"), _("Cartesian/Polar"), _("none")];
                gridValues = ["Cartesian", "polar", "Cartesian/Polar", "none"];
            } else {
                gridLabels = [
                    _("Cartesian"),
                    _("polar"),
                    _("Cartesian/Polar"),
                    _("treble"),
                    _("grand staff"),
                    _("mezzo-soprano"),
                    _("alto"),
                    _("tenor"),
                    _("bass"),
                    _("none")
                ];
                gridValues = [
                    "Cartesian",
                    "polar",
                    "Cartesian/Polar",
                    "treble",
                    "grand staff",
                    "mezzo-soprano",
                    "alto",
                    "tenor",
                    "bass",
                    "none"
                ];
            }

            piemenuBasic(this, gridLabels, gridValues, selectedValue, platformColor.piemenuBasic);
        } else if (this.name === "outputtools") {
            selectedValue = this.privateData;
            let values;
            let labels;
            if (this.activity.beginnerMode) {
                values = this.protoblock.extraSearchTerms.slice(0, 6);
                labels = this.protoblock.piemenuLabels.slice(0, 6);
            } else {
                values = this.protoblock.extraSearchTerms;
                labels = this.protoblock.piemenuLabels;
            }
            if (!values.includes(selectedValue)) {
                selectedValue = values[3]; // letter class
            }
            piemenuBasic(this, labels, values, selectedValue, platformColor.piemenuBasic);
        } else if (this.name === "wrapmode") {
            if (this.value !== null) {
                selectedWrap = this.value;
            } else {
                selectedWrap = "on";
            }

            const wrapLabels = [];
            const wrapValues = [];

            const WRAPMODES = [
                // .TRANS: on2 should be translated as "on" as in on and off
                [_("on2"), "on"],
                // .TRANS: off should be translated as "off" as in on and off
                [_("off"), "off"]
            ];

            for (let i = 0; i < WRAPMODES.length; i++) {
                wrapLabels.push(_(WRAPMODES[i][1]));
                wrapValues.push(WRAPMODES[i][1]);
            }
            piemenuBasic(this, wrapLabels, wrapValues, selectedWrap);
        } else if (this.name === "turtlekey") {
            const keys = Turtle.DictActions.TurtleKeys();
            piemenuBasic(
                this,
                keys.map(key => _(key)),
                keys,
                this.value !== null ? this.value : "pen size"
            );
        } else {
            // If the number block is connected to a pitch block, then
            // use the pie menu for octaves. Other special cases as well.
            const blk = this.blockIndex;
            if (this.blocks.octaveNumber(blk)) {
                piemenuNumber(this, [8, 7, 6, 5, 4, 3, 2, 1], this.value);
            } else if (this.blocks.noteValueNumber(blk, 2)) {
                let cblk = this.connections[0];
                if (cblk !== null) {
                    cblk = this.blocks.blockList[cblk].connections[0];
                    if (
                        cblk !== null &&
                        ["rhythm2", "stuplet"].includes(this.blocks.blockList[cblk].name)
                    ) {
                        piemenuNumber(this, [2, 4, 8, 16], this.value);
                    } else {
                        piemenuNoteValue(this, this.value);
                    }
                } else {
                    piemenuNoteValue(this, this.value);
                }
            } else if (this.blocks.noteValueNumber(blk, 1)) {
                const d = this.blocks.noteValueValue(blk);
                let values;
                if (d === 1) {
                    values = [8, 7, 6, 5, 4, 3, 2, 1];
                } else {
                    values = [];
                    for (let i = 0; i < Math.min(d, 16); i++) {
                        values.push(i + 1);
                    }
                }

                let cblk = this.connections[0];
                if (cblk !== null) {
                    cblk = this.blocks.blockList[cblk].connections[0];
                    if (
                        cblk !== null &&
                        ["neighbor", "neighbor2", "rhythm2", "stuplet"].includes(
                            this.blocks.blockList[cblk].name
                        )
                    ) {
                        values = [3, 2, 1];
                    }
                }

                piemenuNumber(this, values, this.value);
            } else if (this.blocks.octaveModifierNumber(blk)) {
                piemenuNumber(this, [-2, -1, 0, 1, 2], this.value);
            } else if (this.blocks.intervalModifierNumber(blk)) {
                piemenuNumber(
                    this,
                    this.blocks.blockList[this.blocks.blockList[this.connections[0]].connections[0]]
                        .protoblock.piemenuValuesC1,
                    this.value
                );
            } else if (this._usePieNumberC3()) {
                piemenuNumber(
                    this,
                    this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC3,
                    this.value
                );
            } else if (this._usePieNumberC2()) {
                piemenuNumber(
                    this,
                    this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC2,
                    this.value
                );
            } else if (this._usePieNumberC1()) {
                switch (this.blocks.blockList[this.connections[0]].name) {
                    case "setturtlecolor":
                    case "setcolor":
                    case "sethue":
                    case "setshade":
                    case "settranslucency":
                    case "setgrey":
                        piemenuColor(
                            this,
                            this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC1,
                            this.value,
                            this.blocks.blockList[this.connections[0]].name
                        );
                        break;
                    case "pitchnumber":
                        // eslint-disable-next-line no-case-declarations
                        let temperament;
                        for (let i = 0; i < this.blocks.blockList.length; i++) {
                            if (
                                this.blocks.blockList[i]?.name === "settemperament" &&
                                this.blocks.blockList[i].connections[0] !== null
                            ) {
                                const index = this.blocks.blockList[i].connections[1];
                                temperament = this.blocks.blockList[index].value;
                            }
                        }

                        if (temperament === undefined) {
                            temperament = "equal";
                        }

                        if (temperament === "equal") {
                            piemenuNumber(
                                this,
                                [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
                                this.value
                            );
                        } else {
                            const pitchNumbers = [];
                            for (let i = 0; i < getTemperament(temperament)["pitchNumber"]; i++) {
                                pitchNumbers.push(i);
                            }
                            piemenuNumber(this, pitchNumbers, this.value);
                        }
                        break;
                    default:
                        piemenuNumber(
                            this,
                            this.blocks.blockList[this.connections[0]].protoblock.piemenuValuesC1,
                            this.value
                        );
                        break;
                }
            } else {
                // Create a new input element for this block
                const el = document.createElement("input");
                el.id = "numberLabel";
                el.style.position = "absolute";
                el.style.webkitUserSelect = "text";
                el.style.mozUserSelect = "text";
                el.style.msUserSelect = "text";
                el.className = "number";
                el.type = "number";
                el.step = "any";

                // Ensure it is the child of labelElem
                labelElem.textContent = "";
                labelElem.appendChild(el);

                this.label = el;
                this.label.value = labelValue;
                labelElem.classList.add("hasKeyboard");

                // set the position of cursor to the end (for number value)
                const valueLength = this.label.value.length;
                const originalType = this.label.type;
                this.label.type = "text";
                this.label.setSelectionRange(valueLength, valueLength);
                this.label.type = originalType;
            }
        }

        // const blk = this.blockIndex;
        if (!this._usePiemenu()) {
            let focused = false;

            /**
             * Handles blur event for input elements.
             * @private
             * @param {Event} event - The blur event object.
             * @returns {void}
             */
            const __blur = event => {
                // Not sure why the change in the input is not available
                // immediately in FireFox. We need a workaround if hardware
                // acceleration is enabled.
                if (!focused) {
                    return;
                }

                that._labelChanged(true, true);

                event.preventDefault();

                labelElem.classList.remove("hasKeyboard");

                window.scroll(0, 0);

                that.label.removeEventListener("keypress", __keypress);

                if (movedStage) {
                    that.activity.blocksContainer.y = fromY;
                    that.activity.blocksContainer.update();
                }
            };

            /**
             * Handles input event for input elements.
             * @private
             * @returns {void}
             */
            const __input = () => {
                that._labelChanged(false, true);
            };

            if (this.name === "text" || this.name === "number") {
                this.label.addEventListener("blur", __blur);
                this.label.addEventListener("input", __input);
            }

            /**
             * Keypress handler for exit key (Tab and Enter).
             * @private
             * @param {Event} event - The keypress event object.
             * @returns {void}
             */
            let __keypress = event => {
                if (["Enter", "Tab"].includes(event.key)) {
                    __blur(event);
                }
            };

            this.label.addEventListener("keypress", __keypress);

            this.label.addEventListener("change", () => {
                that._labelChanged(false, true);
            });

            // Use GPU acceleration (transform) instead of left/top to avoid layout thrashing
            const left = Math.round(
                (x + this.activity.blocksContainer.x) * this.activity.getStageScale() + canvasLeft
            );
            const top = Math.round(
                (y + this.activity.blocksContainer.y) * this.activity.getStageScale() + canvasTop
            );

            this.label.style.transform = `translate3d(${left}px, ${top}px, 0)`;
            this.label.style.left = "0px";
            this.label.style.top = "0px";
            this.label.style.width =
                Math.round((selectorWidth * this.blocks.blockScale * this.protoblock.scale) / 2) +
                "px";

            this.label.style.fontSize =
                Math.round((20 * this.blocks.blockScale * this.protoblock.scale) / 2) + "px";
            this.label.style.display = "";
            this.label.focus();
            if (this.labelattr !== null) {
                this.labelattr.style.display = "";
            }

            // Firefox fix
            const focusLabel = () => {
                that.label.style.display = "";
                that.label.focus();
                focused = true;
            };
            if (this.blocks && typeof this.blocks.setTimeout === "function") {
                this.blocks.setTimeout(focusLabel, 100);
            } else {
                setTimeout(focusLabel, 100);
            }
        }
    }

    /**
     * Keypress handler. Handles exit key (Tab and Enter) press.
     * @private
     * @param event - KeyPress event object
     * @returns {void}
     */
    _exitKeyPressed(event) {
        if (["Enter", "Tab"].includes(event.key)) {
            this._labelChanged(true, false);
            event.preventDefault();
            this.label.removeEventListener(
                "keypress",
                this._boundExitKeyPressed || this._exitKeyPressed
            );
            docById("labelDiv").classList.remove("hasKeyboard");
        }
    }

    /**
     * Checks if pie menu is okay to launch.
     * @public
     * @returns {boolean} - True if pie menu is okay to launch, false otherwise.
     */
    piemenuOKtoLaunch() {
        // The drawing libraries are fetched in the background once the app is
        // up (see loadPieMenuLibs in loader.js). Declining here for the short
        // window before they land keeps an early click harmless: this method
        // already exists to say "not right now".
        if (typeof wheelnav === "undefined" || typeof Raphael === "undefined") {
            return false;
        }

        if (this._piemenuExitTime === null) {
            return true;
        }

        return new Date().getTime() - this._piemenuExitTime > 200;
    }

    /**
     * Reinitialize an open widget when a block in its stack changes.
     * Uses widgetWindows.REINIT_WIDGET_TITLES; only locks after a real
     * title/staticLabels match so unrelated open widgets cannot block.
     * @param {boolean} closeInput - Skip when true.
     */
    _checkWidgets(closeInput) {
        const thisBlock = this.blockIndex;
        const topBlock = this.blocks.findTopBlock(thisBlock);
        const widgetTitle = document.getElementsByClassName("wftTitle");
        let lockInit = false;
        if (closeInput === false) {
            const topProto = this.blocks.blockList[topBlock].protoblock;
            const topLabel =
                topProto && topProto.staticLabels ? topProto.staticLabels[0] : undefined;
            for (let i = 0; i < widgetTitle.length; i++) {
                if (lockInit) {
                    break;
                }
                const title = widgetTitle[i].textContent;
                if (widgetWindows.isReinitWidgetTitle(title) && topLabel === title) {
                    lockInit = true;
                    this.blocks.reInitWidget(topBlock, 1500);
                }
            }
        }
    }

    /**
     * Updates block values as they change in the DOM label.
     * @param {boolean} closeInput - Flag indicating whether to close input.
     * @param {boolean} [notPieMenu] - Flag indicating whether to close pie menu.
     */
    _labelChanged(closeInput, notPieMenu) {
        // Update the block values as they change in the DOM label.

        // Instead, we do this when we hide the DOM element.
        // this._checkWidgets(closeInput);

        if (this === null || this.label === null) {
            this._labelLock = false;
            return;
        }

        this._labelLock = true;

        const hasInitialValue = typeof this._capturedInitialValue !== "undefined";
        const oldValue = hasInitialValue ? this._capturedInitialValue : this.value;
        const oldText = hasInitialValue
            ? this._capturedInitialText
            : this.text
              ? this.text.text
              : null;
        const commitLabelEdit = closeInput || notPieMenu === false;

        if (closeInput) {
            this.label.style.display = "none";
            if (this.labelattr !== null) {
                this.labelattr.style.display = "none";
            }
            docById("wheelDiv").style.display = "none";
            delete this._capturedInitialValue;
        }

        // The pie menu may be visible too, so hide it.
        if (notPieMenu === undefined) {
            docById("wheelDiv").style.display = "none";
        }

        let newValue = this.label.value;

        // Trim a Store in / Box name when the edit is committed. Leave the
        // field alone while typing so a name like "my box" can still be entered.
        if (closeInput && this.name === "text" && typeof newValue === "string") {
            const parentIndex = this.connections[0];
            const parent =
                parentIndex !== null && this.blocks && this.blocks.blockList
                    ? this.blocks.blockList[parentIndex]
                    : null;
            if (
                parent &&
                (parent.name === "storein" || parent.name === "box") &&
                parent.connections &&
                parent.connections[1] === this.blockIndex
            ) {
                const trimmed = newValue.trim();
                if (trimmed.length > 0 && trimmed !== newValue) {
                    newValue = trimmed;
                    this.label.value = trimmed;
                }
            }
        }

        if (this.labelattr !== null) {
            const attrValue = this.labelattr.value;
            switch (attrValue) {
                case "𝄪":
                case "♯":
                case "𝄫":
                case "♭":
                    newValue = newValue + attrValue;
                    break;
                default:
                    break;
            }
        }

        let c = this.connections[0];

        if (oldValue === newValue && this.value === newValue) {
            // Nothing to do in this case.
            this._labelLock = false;

            const isText = this.name === "text";
            const parentBlock = c !== null ? this.blocks.blockList[c] : null;
            const parentName = parentBlock ? parentBlock.name : "";
            const requiresUpdate = isText && (parentName === "storein" || parentName === "action");

            if (!requiresUpdate) {
                if (commitLabelEdit) {
                    delete this._capturedInitialValue;
                    delete this._capturedInitialText;
                }
                return;
            }
        }

        c = this.connections[0];
        // Capture the value the user actually typed before any collision resolution
        // so the second action switch can always detect a user-initiated rename.
        const typedActionValue = newValue;
        if (this.name === "text" && c !== null) {
            const cblock = this.blocks.blockList[c];
            let uniqueValue;
            switch (cblock.name) {
                case "action":
                    {
                        const isNameChanged = oldValue !== newValue;
                        if (isNameChanged && commitLabelEdit) {
                            this.blocks.palettes.removeActionPrototype(oldValue);
                        }

                        // Ensure new name is unique upon committing the edit.
                        if (commitLabelEdit) {
                            const validatedName = this.blocks.findUniqueActionName(newValue, c);
                            if (validatedName !== newValue) {
                                // Notify the user that their chosen name was already taken.
                                this.activity.errorMsg(
                                    `${_("Renaming")} "${newValue}" ${_("to avoid name collision")}: "${validatedName}"`
                                );
                                newValue = validatedName;
                                this.value = newValue;
                                let label = this.value.toString();
                                if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                                    label = label.slice(0, STRINGLEN) + "...";
                                }
                                this.text.text = label;
                                this.label.value = newValue;
                                this.updateCache();
                            }
                        }
                    }
                    break;
                case "pitch":
                    // In case of custom temperament, rename the entry
                    // in the temperament dictionary. NOTE: only works
                    // if the custom temperament has not been renamed.
                    uniqueValue = this.blocks.findUniqueCustomName(newValue);
                    newValue = uniqueValue;
                    // eslint-disable-next-line no-case-declarations
                    const customTemperament = getTemperament("custom");
                    // eslint-disable-next-line no-case-declarations
                    let modifiedTemperament = false;
                    for (const pitchNumber in customTemperament) {
                        if (pitchNumber !== "pitchNumber") {
                            if (oldValue === customTemperament[pitchNumber][1]) {
                                customTemperament[pitchNumber][1] = newValue;
                                modifiedTemperament = true;
                            }
                        }
                    }
                    if (modifiedTemperament) {
                        addTemperamentToDictionary("custom", customTemperament);
                    }
                    this.value = newValue;
                    // eslint-disable-next-line no-case-declarations
                    let label = this.value.toString();
                    if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                        label = label.slice(0, STRINGLEN) + "...";
                    }
                    this.text.text = label;
                    this.label.value = newValue;
                    this.updateCache();
                    break;
                default:
                    break;
            }
        }

        // Update the block value and block text.
        if (this.name === "number") {
            const cblk1 = this.connections[0];
            let cblk2;

            if (cblk1 !== null) {
                cblk2 = this.blocks.blockList[cblk1].connections[0];
            } else {
                cblk2 = null;
            }

            if (this.value === "-") {
                this.value = -1;
            } else if (
                cblk2 !== null &&
                newValue < 0 &&
                (this.blocks.blockList[cblk1].name === "newnote" ||
                    this.blocks.blockList[cblk2].name === "newnote")
            ) {
                this.label.value = 0;
                this.value = 0;
            } else {
                this.value = Number(newValue);
            }

            if (isNaN(this.value)) {
                const thisBlock = this.blockIndex;
                this.activity.errorMsg(`${newValue}: ${_("Not a number")}`, thisBlock);
                this.activity.refreshCanvas();
                this.value = oldValue;
            }

            if (
                cblk1 !== null &&
                this.blocks.blockList[cblk1].name === "pitch" &&
                (this.value > 8 || this.value < 1)
            ) {
                const thisBlock = this.blockIndex;
                this.activity.errorMsg(_("Octave value must be between 1 and 8."), thisBlock);
                this.activity.refreshCanvas();
                this.label.value = oldValue;
                this.value = oldValue;
            }

            if (String(this.value).length > 10) {
                const thisBlock = this.blockIndex;
                this.activity.errorMsg(_("Numbers can have at most 10 digits."), thisBlock);
                this.activity.refreshCanvas();
                this.label.value = oldValue;
                this.value = oldValue;
            }
        } else {
            this.value = newValue;
        }

        let obj;
        let label;
        let attr;

        if (this.name === "solfege") {
            obj = splitSolfege(this.value);
            label = i18nSolfege(obj[0]);
            attr = obj[1];

            if (attr !== "♮") {
                label += attr;
            }
        } else if (this.name === "eastindiansolfege") {
            obj = splitSolfege(this.value);
            label = WESTERN2EISOLFEGENAMES[obj[0]];
            attr = obj[1];

            if (attr !== "♮") {
                label += attr;
            }
        } else if (this.name === "modename") {
            label = this.value + " " + getModeNumbers(this.value);
        } else {
            label = _(this.value.toString());
        }

        if (!this.hasWideLabel() && getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
            let slen = label.length - 5;
            let nlabel = "" + label.slice(0, slen) + "...";
            while (getTextWidth(nlabel, "bold 20pt Sans") > TEXTWIDTH) {
                slen -= 1;
                nlabel = "" + label.slice(0, slen) + "...";
                // const foo = getTextWidth(nlabel, "bold 20pt Sans");
                if (slen <= STRINGLEN) {
                    break;
                }
            }

            label = nlabel;
        }

        this.text.text = label;

        if (closeInput) {
            // and hide the DOM textview...
            this.label.style.display = "none";
            docById("wheelDiv").style.display = "none";
        }

        // Make sure text is on top.
        this.container.setChildIndex(this.text, this.container.children.length - 1);
        this.updateCache();

        let renamedBoxIds;
        if (this.name === "text" && c !== null) {
            const cblock = this.blocks.blockList[c];
            switch (cblock.name) {
                case "action":
                    {
                        // Use typedActionValue so a collision-resolved rename (where the
                        // resolved name equals oldValue) still triggers a palette refresh.
                        const isNameChanged = oldValue !== typedActionValue;
                        if (isNameChanged && closeInput) {
                            this.blocks.renameDos(oldValue, newValue);

                            const metadata = this.blocks.actionMetadata(c);
                            const isDefaultAction =
                                oldValue === _("action") || oldValue === "action";

                            this.blocks.newNameddoBlock(
                                newValue,
                                metadata.hasReturn,
                                metadata.hasArgs
                            );

                            if (isDefaultAction) {
                                this.blocks.setActionProtoVisibility(false);
                            }

                            const blockPalette = this.blocks.palettes.dict["action"];
                            for (let blk = 0; blk < blockPalette.protoList.length; blk++) {
                                const block = blockPalette.protoList[blk];
                                if (isDefaultAction) {
                                    if (block.name === "nameddo" && block.defaults.length === 0) {
                                        block.hidden = true;
                                    }
                                } else {
                                    if (
                                        block.name === "nameddo" &&
                                        block.defaults[0] === oldValue
                                    ) {
                                        blockPalette.remove(block, oldValue);
                                    }
                                }
                            }

                            this.blocks.renameNameddos(oldValue, newValue);
                            this.blocks.palettes.hide();
                            this.blocks.palettes.updatePalettes("action");
                            this.blocks.palettes.show();
                            this.activity.refreshCanvas();
                        }
                        // Force-open the action palette so the newly created
                        // action block is immediately visible to the user.
                        if (closeInput) {
                            this.blocks.palettes.updatePalettes("action");
                            this.blocks.palettes.showPalette("action");
                        }
                    }
                    break;
                case "storein":
                    // Check to see which connection we are using in
                    // cblock.  We only do something if blk is attached to
                    // the name connection (1).
                    if (cblock.connections[1] === this.blockIndex && closeInput) {
                        // If the label was the name of a storein, update the
                        // associated box this.blocks and the palette buttons.
                        if (this.value !== "box") {
                            // this.blocks.newStoreinBlock(this.value);
                            this.blocks.newStorein2Block(this.value);
                            this.blocks.newNamedboxBlock(this.value);
                        }

                        // Rename both box <- name and namedbox blocks.
                        const collect = result => (Array.isArray(result) ? result : []);
                        renamedBoxIds = [
                            ...new Set([
                                ...collect(this.blocks.renameBoxes(oldValue, newValue)),
                                ...collect(this.blocks.renameNamedboxes(oldValue, newValue)),
                                ...collect(this.blocks.renameStoreinBoxes(oldValue, newValue)),
                                ...collect(this.blocks.renameStorein2Boxes(oldValue, newValue))
                            ])
                        ];

                        this.blocks.palettes.hide();
                        this.blocks.palettes.updatePalettes("boxes");
                        this.blocks.palettes.show();
                    }
                    break;
                case "setdrum":
                case "playdrum":
                    if (newValue.slice(0, 4) === "http") {
                        this.activity.logo.synth.loadSynth(0, newValue);
                    }
                    break;
                case "temperament1":
                    // eslint-disable-next-line no-case-declarations
                    const temptemperament = getTemperament(oldValue);
                    deleteTemperamentFromList(oldValue);
                    addTemperamentToDictionary(newValue, temptemperament);
                    updateTemperaments();
                    break;
                default:
                    break;
            }
        }

        // We are done changing the label, so unlock.
        this._labelLock = false;

        // Load the synth for the selected drum.
        if (["drumname", "effectsname", "voicename", "noisename"].includes(this.name)) {
            this.activity.logo.synth.loadSynth(0, getDrumSynthName(this.value));
        }

        if (commitLabelEdit) {
            this._recordValueChange(
                oldValue,
                this.value,
                oldText,
                this.text ? this.text.text : null,
                undefined,
                undefined,
                undefined,
                undefined,
                renamedBoxIds
            );
            delete this._capturedInitialValue;
            delete this._capturedInitialText;
        }
        this._updateAccessibleElement();
    }

    /**
     * Get or create the accessible container for workspace blocks.
     * @static
     * @returns {HTMLElement|null}
     */
    static getAccessibleContainer() {
        if (typeof document === "undefined" || !document.getElementById) {
            return null;
        }
        let container = document.getElementById("accessibleBlocks");
        if (!container && typeof document.createElement === "function") {
            container = document.createElement("div");
            container.id = "accessibleBlocks";
            container.className = "visually-hidden";
            container.setAttribute("role", "region");
            container.style.cssText =
                "position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;";
            const parent = document.getElementById("canvasContainer") || document.body;
            if (parent && typeof parent.appendChild === "function") {
                parent.appendChild(container);
            }
        }
        // index.html ships the region with an English label, so translate it
        // whether it was found or made here.
        if (container && typeof container.setAttribute === "function") {
            container.setAttribute(
                "aria-label",
                typeof _ === "function" ? _("Workspace Blocks") : "Workspace Blocks"
            );
        }
        return container;
    }

    /**
     * Get an accessible descriptive label for assistive technology.
     * @returns {string}
     */
    getAccessibleLabel() {
        const name =
            (this.overrideName && this.name !== "outputtools" && this.overrideName) ||
            (this.protoblock && this.protoblock.staticLabels && this.protoblock.staticLabels[0]) ||
            this.name ||
            _("block");
        // A start block carries its turtle number, which means nothing to a listener.
        if (this.name === "start") {
            return _formatMessage(_("%s block"), name);
        }
        // A file block holds [filename, contents], and the contents can be a data URL or the
        // whole text of the file, so announce only the filename.
        let value = this.value;
        if (["audiofile", "loadFile"].includes(this.name) && Array.isArray(value)) {
            value = value.slice(0, 1);
        }
        // Other blocks can hold a list of values, such as a sample's [name, dataURL, pitch,
        // octave]. Announce every part except empty ones and data: or blob: URLs (a recorded
        // sample keeps its blob: URL as both name and data).
        const parts = (Array.isArray(value) ? value : [value]).filter(
            part =>
                part !== null &&
                part !== undefined &&
                part !== "" &&
                !(typeof part === "string" && /^(data|blob):/.test(part))
        );
        if (parts.length > 0) {
            // TRANS: screen-reader label of a block that holds a value, e.g. "forward, value: 100". %1 is the block, %2 is the value; they can be reordered.
            return _("%1, value: %2").replace(/%[12]/g, match =>
                match === "%1" ? name : parts.join(", ")
            );
        }
        // TRANS: screen-reader label of a block, e.g. "forward block". %s is the block.
        return _formatMessage(_("%s block"), name);
    }

    /**
     * Programmatically activate this block (simulates canvas click).
     * @returns {void}
     */
    activate() {
        if (!this.container) {
            return;
        }
        // Synthesized pointer events are in canvas pixels, like EaselJS's.
        const scale = (this.activity && this.activity.turtleBlocksScale) || 1;
        const event = {
            type: "click",
            stageX: ((this.container.x || 0) + 50) * scale,
            stageY: ((this.container.y || 0) + 10) * scale,
            nativeEvent: {}
        };
        if (typeof this.container.dispatchEvent === "function") {
            this.container.dispatchEvent(event);
        }
    }

    /**
     * Announces a message to screen readers when the announcer helper is available.
     * @param {string} msg - Message to announce.
     * @param {{interrupt?: boolean}} [options] - Passed to announceToScreenReader.
     * @private
     * @returns {void}
     */
    _announceScreenReader(msg, options = { interrupt: false }) {
        if (typeof announceToScreenReader === "function") {
            announceToScreenReader(msg, options);
        }
    }

    /**
     * Checks whether a block can currently receive workspace keyboard focus.
     * @param {number} blockIndex
     * @private
     * @returns {boolean}
     */
    _isKeyboardNavigableBlock(blockIndex) {
        const block = this.blocks?.blockList?.[blockIndex];
        return Boolean(
            block &&
            block.name !== "hidden" &&
            block.name !== "hiddennoflow" &&
            !block.inCollapsed &&
            !block.trash &&
            block.accessibleElement
        );
    }

    /**
     * Resolves a connection through hidden flow connectors to its first focusable block.
     * @param {number|null} blockIndex
     * @param {Set<number>} visited
     * @private
     * @returns {number|null}
     */
    _getVisibleKeyboardChildIndex(blockIndex, visited) {
        const blockList = this.blocks && this.blocks.blockList;
        if (
            blockIndex === null ||
            blockIndex === undefined ||
            !Array.isArray(blockList) ||
            visited.has(blockIndex) ||
            !blockList[blockIndex]
        ) {
            return null;
        }

        visited.add(blockIndex);
        const block = blockList[blockIndex];
        if (block.name !== "hidden" && block.name !== "hiddennoflow") {
            return this._isKeyboardNavigableBlock(blockIndex) ? blockIndex : null;
        }
        if (!Array.isArray(block.connections) || !Array.isArray(block.docks)) {
            return null;
        }

        for (let i = 1; i < block.connections.length; i++) {
            if (!FLOW_DOCK_TYPES.has(block.docks[i] && block.docks[i][2])) {
                continue;
            }
            const childIndex = this._getVisibleKeyboardChildIndex(block.connections[i], visited);
            if (childIndex !== null) {
                return childIndex;
            }
        }
        return null;
    }

    /**
     * Finds the parent block connected to this block.
     * @private
     * @returns {number|null}
     */
    _getKeyboardParentIndex() {
        if (!Array.isArray(this.connections) || this.connections.length === 0) {
            return null;
        }

        let parentIndex = this.connections[0];
        const visited = new Set();
        while (
            parentIndex !== null &&
            parentIndex !== undefined &&
            this.blocks &&
            this.blocks.blockList &&
            this.blocks.blockList[parentIndex] &&
            !visited.has(parentIndex)
        ) {
            visited.add(parentIndex);
            const parent = this.blocks.blockList[parentIndex];
            if (
                parent.name !== "hidden" &&
                parent.name !== "hiddennoflow" &&
                this._isKeyboardNavigableBlock(parentIndex)
            ) {
                return parentIndex;
            }
            parentIndex =
                Array.isArray(parent.connections) && parent.connections.length > 0
                    ? parent.connections[0]
                    : null;
        }
        return null;
    }

    /**
     * Finds the first focusable child of this block.
     * @private
     * @returns {number|null}
     */
    _getKeyboardChildIndex() {
        if (!Array.isArray(this.connections) || !this.blocks || !this.blocks.blockList) {
            return null;
        }

        for (let i = 1; i < this.connections.length; i++) {
            const childIndex = this._getVisibleKeyboardChildIndex(this.connections[i], new Set());

            if (childIndex !== null) {
                return childIndex;
            }
        }

        return null;
    }

    _getKeyboardSiblingIndex(direction) {
        const parentIndex = this._getKeyboardParentIndex();
        if (
            parentIndex === null ||
            !this.blocks ||
            !Array.isArray(this.blocks.blockList) ||
            !this.blocks.blockList[parentIndex]
        ) {
            return null;
        }

        const parent = this.blocks.blockList[parentIndex];
        if (!Array.isArray(parent.connections)) {
            return null;
        }

        const siblings = [];
        for (let i = 1; i < parent.connections.length; i++) {
            if (!FLOW_DOCK_TYPES.has(parent.docks?.[i]?.[2])) {
                continue;
            }

            const siblingIndex = this._getVisibleKeyboardChildIndex(
                parent.connections[i],
                new Set()
            );
            if (siblingIndex !== null) {
                siblings.push(siblingIndex);
            }
        }

        const currentPosition = siblings.indexOf(this.blockIndex);
        if (currentPosition === -1) {
            return null;
        }

        const offset = direction === "previous" ? -1 : 1;
        const siblingIndex = siblings[currentPosition + offset];
        return siblingIndex === undefined ? null : siblingIndex;
    }

    /**
     * Moves keyboard focus through the block structure and announces the destination.
     * DOM-element neighbors remain a fallback for detached blocks and existing projects.
     * @param {"parent"|"child"|"previous"|"next"} direction
     * @param {HTMLElement} element
     * @private
     * @returns {void}
     */
    _navigateKeyboardStructure(direction, element) {
        let targetIndex = null;
        if (direction === "parent") {
            targetIndex = this._getKeyboardParentIndex();
        } else if (direction === "child") {
            targetIndex = this._getKeyboardChildIndex();
        } else {
            targetIndex = this._getKeyboardSiblingIndex(direction);
        }

        let targetElement = null;
        if (targetIndex !== null) {
            targetElement = document.getElementById("accessible-block-" + targetIndex);
        }
        const structuralTarget = Boolean(
            targetElement && typeof targetElement.focus === "function"
        );
        const hasConnectedStructure =
            Array.isArray(this.connections) &&
            this.connections.some(connection => connection !== null && connection !== undefined);

        if (!structuralTarget && (targetIndex !== null || !hasConnectedStructure)) {
            const neighbor =
                direction === "parent" || direction === "previous"
                    ? element.previousElementSibling
                    : element.nextElementSibling;
            if (neighbor && typeof neighbor.focus === "function") {
                targetElement = neighbor;
            }
        }

        if (targetElement && typeof targetElement.focus === "function") {
            targetElement.focus();
            const targetLabel = structuralTarget
                ? this.blocks.blockList[targetIndex].getAccessibleLabel()
                : targetElement.getAttribute("aria-label");
            if (targetLabel) {
                if (structuralTarget) {
                    const labels = {
                        parent: _("Parent: %s"),
                        child: _("Child: %s"),
                        previous: _("Previous sibling: %s"),
                        next: _("Next sibling: %s")
                    };
                    this._announceScreenReader(_formatMessage(labels[direction], targetLabel), {
                        interrupt: true
                    });
                } else {
                    this._announceScreenReader(targetLabel, { interrupt: true });
                }
            }
            return;
        }

        const boundaries = {
            parent: _("No parent block."),
            child: _("No child block."),
            previous: _("No previous sibling."),
            next: _("No next sibling.")
        };
        this._announceScreenReader(boundaries[direction], { interrupt: true });
    }

    /**
     * Formats a keyboard drop target into a whole-sentence screen-reader label.
     * @param {{ targetBlock?: number, connectionIndex?: number, ownStack?: boolean }} target
     * @private
     * @returns {string}
     */
    _formatKeyboardDropTarget(target) {
        if (!target) {
            return "";
        }
        if (target.stay) {
            return _("where it is now");
        }
        if (target.ownStack) {
            return _("on its own, as a new stack");
        }
        const blockList = this.blocks && this.blocks.blockList;
        const targetBlock = blockList ? blockList[target.targetBlock] : null;
        if (!targetBlock) {
            return "";
        }
        const labelOf = block =>
            typeof block.getAccessibleLabel === "function"
                ? block.getAccessibleLabel()
                : block.name || "block";
        // A hidden connector has no artwork and no accessible element, and a spacer (vspace)
        // has no readable name, so name the block it hangs from, which is what the listener
        // can find in the workspace.
        let labelBlock = targetBlock;
        // The slot of labelBlock that the connector we walked up from hangs in.
        let slotIndex = target.connectionIndex;
        let walked = false;
        for (
            let guard = 0;
            guard < 10 &&
            labelBlock &&
            ["hidden", "hiddennoflow", "vspace"].includes(labelBlock.name) &&
            labelBlock.connections &&
            blockList[labelBlock.connections[0]];
            guard++
        ) {
            const parent = blockList[labelBlock.connections[0]];
            const slot = parent.connections
                ? parent.connections.indexOf(blockList.indexOf(labelBlock))
                : -1;
            slotIndex = slot === -1 ? slotIndex : slot;
            walked = true;
            labelBlock = parent;
        }
        const targetLabel = labelOf(labelBlock);
        const dock = targetBlock.docks && targetBlock.docks[target.connectionIndex];
        const dockType = dock ? dock[2] : "";

        if (FLOW_DOCK_TYPES.has(dockType)) {
            // A connector that opens a clamp body is announced as inside that clamp, not after
            // it: the slot it hangs in on the block we named is what tells them apart.
            const owner = walked ? labelBlock : targetBlock;
            const ownerSlot = walked ? slotIndex : target.connectionIndex;
            const ownerDock = owner.docks && owner.docks[ownerSlot];
            if (
                ownerSlot === owner.connections.length - 1 ||
                !ownerDock ||
                !FLOW_DOCK_TYPES.has(ownerDock[2])
            ) {
                //.TRANS: where a moved block will go, e.g., after note block
                return _formatMessage(_("after %s"), targetLabel);
            }
            let bodyCount = 0;
            let bodyIndex = 0;
            for (let i = 1; i < owner.connections.length - 1; i++) {
                const candidateDock = owner.docks && owner.docks[i];
                if (candidateDock && FLOW_DOCK_TYPES.has(candidateDock[2])) {
                    bodyCount += 1;
                    if (i === ownerSlot) {
                        bodyIndex = bodyCount;
                    }
                }
            }
            if (bodyCount > 1) {
                return _formatMessage(
                    //.TRANS: where a moved block will go, e.g., inside if then else block, section 2, at the start
                    _("inside %s, section %s, at the start"),
                    targetLabel,
                    String(bodyIndex)
                );
            }
            //.TRANS: where a moved block will go, e.g., inside repeat block, at the start
            return _formatMessage(_("inside %s, at the start"), targetLabel);
        }

        let argNum = 0;
        for (let i = 1; i <= target.connectionIndex; i++) {
            const candidateDock = targetBlock.docks && targetBlock.docks[i];
            if (!candidateDock || !FLOW_DOCK_TYPES.has(candidateDock[2])) {
                argNum += 1;
            }
        }
        const occupantIdx = targetBlock.connections
            ? targetBlock.connections[target.connectionIndex]
            : null;
        const occupant =
            occupantIdx !== null &&
            occupantIdx !== undefined &&
            occupantIdx !== this.blockIndex &&
            blockList
                ? blockList[occupantIdx]
                : null;
        if (occupant) {
            const occupantLabel =
                typeof occupant.getAccessibleLabel === "function"
                    ? occupant.getAccessibleLabel()
                    : occupant.name || "block";
            // An argument clamp keeps the occupant and puts the new block in the slot below it;
            // only its name slot (connection 1) is a true replacement.
            const insertsBelow =
                typeof targetBlock.isArgClamp === "function" &&
                targetBlock.isArgClamp() &&
                !(
                    typeof targetBlock.isArgumentLikeBlock === "function" &&
                    targetBlock.isArgumentLikeBlock() &&
                    target.connectionIndex === 1
                );
            if (insertsBelow) {
                return _formatMessage(
                    //.TRANS: where a moved block will go, e.g., argument 3 of calculate block, below number 4
                    _("argument %s of %s, below %s"),
                    String(argNum + 1),
                    targetLabel,
                    occupantLabel
                );
            }
            return _formatMessage(
                //.TRANS: where a moved block will go, e.g., argument 1 of repeat block, replacing number 4
                _("argument %s of %s, replacing %s"),
                String(argNum),
                targetLabel,
                occupantLabel
            );
        }
        //.TRANS: where a moved block will go, e.g., argument 1 of repeat block
        return _formatMessage(_("argument %s of %s"), String(argNum), targetLabel);
    }

    /**
     * Updates the canvas snap indicator for the currently selected keyboard drop target.
     * @param {{ targetBlock?: number, connectionIndex?: number, ownStack?: boolean } | null} target
     * @private
     * @returns {void}
     */
    _updateKeyboardMoveIndicator(target) {
        if (!this.blocks) {
            return;
        }
        if (!target || target.ownStack) {
            if (typeof this.blocks.hideSnapIndicator === "function") {
                this.blocks.hideSnapIndicator();
            }
        } else if (typeof this.blocks.showSnapIndicator === "function") {
            this.blocks.showSnapIndicator(target);
        }
        // The indicator moves without anything else asking for a frame.
        if (this.activity && typeof this.activity.refreshCanvas === "function") {
            this.activity.refreshCanvas();
        }
    }

    /**
     * Enters keyboard carrying mode for this block if valid drop targets exist.
     * @private
     * @returns {void}
     */
    _startKeyboardMove() {
        if (!this.blocks || typeof this.blocks.findKeyboardDropTargets !== "function") {
            return;
        }
        // A drop can still be settling its connections; moving again now could leave a block
        // linked to two parents.
        if (this.blocks._keyboardDropPending) {
            return;
        }
        const targets = this.blocks.findKeyboardDropTargets(this.blockIndex);
        if (!targets || targets.length === 0) {
            this._announceScreenReader(_("Nowhere to move this block."), { interrupt: true });
            return;
        }

        this.blocks._keyboardMove = { blk: this.blockIndex, targets, index: 0 };
        const firstTarget = targets[0];
        this._updateKeyboardMoveIndicator(firstTarget);

        const label = this.getAccessibleLabel();
        // Only the blocks that follow in the stack count, not this block's own arguments.
        const belowCount =
            typeof this.blocks.countBlocksBelow === "function"
                ? this.blocks.countBlocksBelow(this.blockIndex)
                : 0;
        let pickupMsg;
        if (belowCount === 0) {
            pickupMsg = _formatMessage(
                //.TRANS: said when a block is picked up to move with the keyboard, e.g., Picked up forward block. ...
                _(
                    "Picked up %s. Use the arrow keys to choose a place, Enter to drop, Escape to cancel."
                ),
                label
            );
        } else if (belowCount === 1) {
            pickupMsg = _formatMessage(
                //.TRANS: e.g., Picked up forward block and 1 block below. ...
                _(
                    "Picked up %s and 1 block below. Use the arrow keys to choose a place, Enter to drop, Escape to cancel."
                ),
                label
            );
        } else {
            pickupMsg = _formatMessage(
                //.TRANS: e.g., Picked up forward block and 2 blocks below. ...
                _(
                    "Picked up %s and %s blocks below. Use the arrow keys to choose a place, Enter to drop, Escape to cancel."
                ),
                label,
                String(belowCount)
            );
        }
        this._announceScreenReader(pickupMsg, { interrupt: true });
        this._announceScreenReader(this._formatKeyboardDropTarget(firstTarget));
    }

    /**
     * Cancels keyboard carrying mode without moving any blocks.
     * @private
     * @returns {void}
     */
    _cancelKeyboardMove() {
        if (!this.blocks || !this.blocks._keyboardMove) {
            return;
        }
        this.blocks._keyboardMove = null;
        this._updateKeyboardMoveIndicator(null);
        this._announceScreenReader(_("Move cancelled."), { interrupt: true });
    }

    /**
     * Drops the carried block at the selected target and restores focus to its element.
     * @param {{ blk: number, targets: Array, index: number }} moveState
     * @private
     * @returns {Promise<void>}
     */
    async _confirmKeyboardDrop(moveState) {
        const { blk, targets, index } = moveState;
        const target = targets[index];
        this.blocks._keyboardMove = null;
        // Describe the target now: once the block is dropped the structure around it changes.
        const targetLabel = this._formatKeyboardDropTarget(target);
        const focusBefore = typeof document !== "undefined" ? document.activeElement : null;
        let dropped = true;
        if (typeof this.blocks.dropBlockAtTarget === "function") {
            this.blocks._keyboardDropPending = true;
            try {
                dropped = await this.blocks.dropBlockAtTarget(blk, target);
            } finally {
                this.blocks._keyboardDropPending = false;
            }
        }
        // The result replaces any choice or connection message still waiting to be read.
        if (dropped === false) {
            this._announceScreenReader(_("That place is no longer available. Move cancelled."), {
                interrupt: true
            });
        } else if (target && target.stay) {
            this._announceScreenReader(_("Left where it was."), { interrupt: true });
        } else if (target && target.ownStack) {
            this._announceScreenReader(_("Moved to its own stack."), { interrupt: true });
        } else if (targetLabel) {
            this._announceScreenReader(
                //.TRANS: said after a keyboard move, e.g., Dropped forward block: after right block.
                _formatMessage(_("Dropped %s: %s."), this.getAccessibleLabel(), targetLabel),
                { interrupt: true }
            );
        }
        // Give focus back to the moved block unless the user has already moved on.
        if (typeof document !== "undefined" && document.getElementById) {
            const active = document.activeElement;
            const stillHere = !active || active === document.body || active === focusBefore;
            const updatedEl = document.getElementById("accessible-block-" + blk);
            if (stillHere && updatedEl && typeof updatedEl.focus === "function") {
                updatedEl.focus();
            }
        }
    }

    /**
     * Set up an off-screen accessible mirror element for this block.
     * @private
     * @returns {HTMLElement|null}
     */
    _setupAccessibleElement() {
        if (typeof document === "undefined" || !document.createElement) {
            return null;
        }
        this._removeAccessibleElement();

        // Hidden connector blocks have no size and no artwork (see ignore()), so
        // they must not become empty keyboard and screen-reader stops.
        if (this.name === "hidden" || this.name === "hiddennoflow") {
            return null;
        }

        const container = Block.getAccessibleContainer();
        if (!container || typeof container.appendChild !== "function") {
            return null;
        }

        const el = document.createElement("div");
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.className = "accessible-workspace-block";
        if (this.blockIndex !== -1 && this.blockIndex !== undefined) {
            el.id = "accessible-block-" + this.blockIndex;
        }

        el.setAttribute("aria-label", this.getAccessibleLabel());
        this._syncAccessibleExpanded(el);

        // The value is often set after this element is created (project load, undo,
        // programmatic changes), so refresh the label when the block gains focus.
        el.addEventListener("focus", () => this._updateAccessibleElement());

        el.addEventListener("keydown", event => {
            // A drop is still settling; Enter or Space now would activate the block instead.
            if (this.blocks && this.blocks._keyboardDropPending && event.key !== "Tab") {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            const moveState = this.blocks ? this.blocks._keyboardMove : null;
            if (moveState && moveState.blk === this.blockIndex) {
                if (event.key === "Tab") {
                    this._cancelKeyboardMove();
                    return;
                }
                const isConfirmKey =
                    event.key === "Enter" || event.key === " " || event.key === "Spacebar";
                if (event.key === "ArrowDown" || event.key === "ArrowRight") {
                    event.preventDefault();
                    event.stopPropagation();
                    moveState.index = (moveState.index + 1) % moveState.targets.length;
                    const nextTarget = moveState.targets[moveState.index];
                    this._updateKeyboardMoveIndicator(nextTarget);
                    this._announceScreenReader(this._formatKeyboardDropTarget(nextTarget), {
                        interrupt: true
                    });
                } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
                    event.preventDefault();
                    event.stopPropagation();
                    moveState.index =
                        (moveState.index - 1 + moveState.targets.length) % moveState.targets.length;
                    const prevTarget = moveState.targets[moveState.index];
                    this._updateKeyboardMoveIndicator(prevTarget);
                    this._announceScreenReader(this._formatKeyboardDropTarget(prevTarget), {
                        interrupt: true
                    });
                } else if (isConfirmKey) {
                    event.preventDefault();
                    event.stopPropagation();
                    // A failure here would otherwise be an unhandled rejection the user never hears.
                    Promise.resolve(this._confirmKeyboardDrop(moveState)).catch(error => {
                        if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                            ErrorHandler.recoverable(error, { operation: "keyboardBlockMove" });
                        }
                        this._announceScreenReader(_("Could not move the block."), {
                            interrupt: true
                        });
                    });
                } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    this._cancelKeyboardMove();
                } else if (
                    (event.key === "m" || event.key === "M") &&
                    !event.ctrlKey &&
                    !event.altKey &&
                    !event.metaKey
                ) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                return;
            }

            const isActivateKey =
                event.key === "Enter" || event.key === " " || event.key === "Spacebar";
            if (isActivateKey && event.shiftKey && this.isCollapsible()) {
                // Shift+Enter / Shift+Space collapses or expands the block, the way the
                // collapse button does for a pointer. Plain Enter / Space still activates it.
                event.preventDefault();
                event.stopPropagation();
                this.collapseToggle();
            } else if (isActivateKey) {
                event.preventDefault();
                event.stopPropagation();
                this.activate();
            } else if (
                (event.key === "m" || event.key === "M") &&
                !event.ctrlKey &&
                !event.altKey &&
                !event.metaKey
            ) {
                event.preventDefault();
                event.stopPropagation();
                this._startKeyboardMove();
            } else if (event.key === "ArrowDown") {
                event.preventDefault();
                this._navigateKeyboardStructure("child", el);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                this._navigateKeyboardStructure("next", el);
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                this._navigateKeyboardStructure("parent", el);
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                this._navigateKeyboardStructure("previous", el);
            }
        });

        el.addEventListener("blur", () => {
            if (
                this.blocks &&
                this.blocks._keyboardMove &&
                this.blocks._keyboardMove.blk === this.blockIndex
            ) {
                this._cancelKeyboardMove();
            }
        });

        container.appendChild(el);
        this.accessibleElement = el;
        return el;
    }

    /**
     * Remove the accessible mirror element from the DOM.
     * @private
     * @returns {void}
     */
    _removeAccessibleElement() {
        if (
            this.blocks &&
            this.blocks._keyboardMove &&
            this.blocks._keyboardMove.blk === this.blockIndex
        ) {
            this._cancelKeyboardMove();
        }
        if (this.accessibleElement) {
            if (this.accessibleElement.parentNode) {
                this.accessibleElement.parentNode.removeChild(this.accessibleElement);
            }
            this.accessibleElement = null;
        }
    }

    /**
     * Update the accessible mirror element's attributes.
     * @private
     * @returns {void}
     */
    _updateAccessibleElement() {
        if (!this.accessibleElement) {
            return;
        }
        if (this.blockIndex !== -1 && this.blockIndex !== undefined) {
            this.accessibleElement.id = "accessible-block-" + this.blockIndex;
        }
        this.accessibleElement.setAttribute("aria-label", this.getAccessibleLabel());
        this._syncAccessibleExpanded(this.accessibleElement);
    }

    /**
     * Tell assistive technology whether a collapsible block is expanded.
     * Blocks that cannot collapse carry no aria-expanded attribute.
     * @private
     * @param {HTMLElement} el - The accessible mirror element.
     * @returns {void}
     */
    _syncAccessibleExpanded(el) {
        if (this.isCollapsible()) {
            el.setAttribute("aria-expanded", String(!this.collapsed));
        } else {
            el.removeAttribute("aria-expanded");
        }
    }
}

// Track mouse presence
window.hasMouse = false;
// Mousemove is not emulated for touch
document.addEventListener(
    "mousemove",
    () => {
        window.hasMouse = true;
    },
    { once: true }
);

if (typeof module !== "undefined" && module.exports) {
    module.exports = Block;
    module.exports._blockMakeBitmap = _blockMakeBitmap;
}
