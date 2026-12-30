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

const _paletteIconCache = new Map();

/* global
   docById, LEADING, DEFAULTPALETTE, MULTIPALETTES, platformColor,
   PALETTEICONS, MULTIPALETTEICONS, MULTIPALETTENAMES, SKIPPALETTES, toTitleCase,
   i18nSolfege, NUMBERBLOCKDEFAULT, TEXTWIDTH, STRINGLEN,
   DEFAULTBLOCKSCALE, MINIMUMDOCKDISTANCE, SVG, DISABLEDFILLCOLOR, DISABLEDSTROKECOLOR,
   PALETTEFILLCOLORS, PALETTESTROKECOLORS, last, getTextWidth,
   STANDARDBLOCKHEIGHT, CLOSEICON, BUILTINPALETTES, base64Encode,
   safeSVG, blockIsMacro, getMacroExpansion, StatusMatrix, Blocks,
   activity, cameraPALETTE, mediaPALETTE, videoPALETTE, makeKeyboardAccessible,
   announceToScreenReader, ErrorHandler, pubsub
*/

/* exported Palettes, initPalettes */

// All things related to palettes

const PALETTE_SCALE_FACTOR = 0.5;
const PALETTE_WIDTH_FACTOR = 3;

const paletteBlockButtonPush = (blocks, name, arg) => {
    const blk = blocks.makeBlock(name, arg);
    return blk;
};

// There are several components to the palette system:
//
// loadPaletteButtonHandler is the event handler for palette buttons.
//
// (2) A menu (in the Palettes.dict dictionary) is the palette
// itself. It consists of a title bar (with an icon, label, and close
// button), and individual containers for each protoblock on the
// menu. There is a background behind each protoblock that is part of
// the palette container.
//
// loadPaletteMenuItemHandler is the event handler for the palette menu.

const makePaletteIcons = (data, width, height) => {
    const key = `${data}_${width}_${height}`;
    let src;
    if (_paletteIconCache.has(key)) {
        src = _paletteIconCache.get(key);
    } else {
        src = "data:image/svg+xml;base64," + window.btoa(base64Encode(data));
        if (_paletteIconCache.size > 500) {
            _paletteIconCache.clear();
        }
        _paletteIconCache.set(key, src);
    }

    const img = new Image();
    img.src = src;
    // Decorative icon: the parent element (palette tab, button, etc.)
    // already carries an aria-label/role, so mark this image as
    // presentational to avoid duplicate/empty announcements for
    // screen reader users (WCAG 1.1.1 Non-text Content).
    img.alt = "";
    img.setAttribute("role", "presentation");
    if (width) img.width = width;
    if (height) img.height = height;
    return img;
};

const buildPaletteImageMap = () => {
    const map = {};
    if (typeof mediaPALETTE !== "undefined") map.media = mediaPALETTE;
    if (typeof cameraPALETTE !== "undefined") map.camera = cameraPALETTE;
    if (typeof videoPALETTE !== "undefined") map.video = videoPALETTE;
    return map;
};

class Palettes {
    constructor(activity) {
        this.activity = activity;
        // this.blocks = null;
        this.cellSize = Math.floor(this.activity.cellSize * PALETTE_SCALE_FACTOR + 0.5);
        this.collapsed = false;
        this.paletteWidth = 55 * PALETTE_WIDTH_FACTOR;
        this.scrollDiff = 0;
        this.originalSize = 55; // this is the original svg size
        this.firstTime = true;
        this.background = null;
        this.mouseOver = false;
        this.activePalette = null;
        this.paletteObject = null;
        this.paletteVisible = false;
        this.pluginsDeleteStatus = false;
        this.visible = true;
        this.scale = 1.0;
        this.mobile = false;
        // Top of the palette
        this.top = 55 + 20 + LEADING;
        this.current = DEFAULTPALETTE;
        this.x = []; // We track x and y for each of the multipalettes
        this.y = [];

        this.pluginMacros = {}; // some macros are defined in plugins

        // The collection of palettes.
        this.dict = {};
        this.selectorButtonsOff = []; // Select between palettes
        this.selectorButtonsOn = []; // Select between palettes in their on state
        this.buttons = {}; // The toolbar button for each palette.
        this.labels = {}; // The label for each button.
        this.pluginPalettes = []; // List of palettes not in multipalette list

        // Keyboard navigation state
        this._navSection = "type"; // 'type', 'search', 'blocks', or 'palette'
        this._navTypeIndex = 0;
        this._navBlockIndex = 0;
        this._navPaletteBlockIndex = 0; // For navigating actual blocks in the right panel
        this._keyboardNavActive = false;
        // The workspace block the keyboard user last had focus on, and whether the next block
        // made from the palette should be placed next to it (see _placeBlockForKeyboard).
        this._lastWorkspaceBlock = null;
        this._keyboardPlaceRequested = false;
        // The block that keyboard placement still means to move focus to, if the user has not
        // gone anywhere else in the meantime.
        this._pendingKeyboardFocus = null;
        this._menuOpenTimeout = null;
        // Tracks whether the palette was collapsed before Tab focus entered,
        // so we can restore its state when focus leaves.
        this._wasCollapsedBeforeFocus = false;
        this._expandedForKeyboardFocus = false;

        this._searchResultIndex = 0;
        this._searchNavInitialized = false;
        this._handleSearchKeydown = this._handleSearchKeydown.bind(this);
    }

    init() {
        this.halfCellSize = Math.floor(this.cellSize / 2);
    }

    init_selectors() {
        for (let i = 0; i < MULTIPALETTES.length; i++) {
            this._makeSelectorButton(i);
        }
        this._setupPaletteKeyboardNav();
        this._setupSearchKeyboardNav();
    }

    /**
     * Sets up keyboard navigation for the palette.
     * - Left/Right arrows: navigate between type selector icons
     * - Up/Down arrows: move between sections (type -> search -> blocks)
     */
    _setupPaletteKeyboardNav() {
        const palette = docById("palette");
        if (!palette) return;

        // Make palette focusable
        palette.setAttribute("tabindex", "0");

        // Remember which workspace block was focused last, so a block added from the palette
        // can be placed next to it.
        document.addEventListener("focusin", event => {
            const match = /^accessible-block-(\d+)$/.exec((event.target && event.target.id) || "");
            if (match) {
                this._lastWorkspaceBlock = Number(match[1]);
            }
            // Focus going anywhere but to the block we were about to focus cancels that move.
            if (
                this._pendingKeyboardFocus !== null &&
                (!match || Number(match[1]) !== this._pendingKeyboardFocus)
            ) {
                this._pendingKeyboardFocus = null;
            }
        });

        palette.addEventListener("keydown", event => {
            const key = event.key;

            // Exit palette keyboard navigation without allowing Escape to reach
            // the global play shortcut.
            const isEscape = key === "Escape" || key === "Esc";
            if (isEscape) {
                const searchWidget = document.getElementById("search");
                if (searchWidget && document.activeElement === searchWidget) return;

                event.preventDefault();
                event.stopPropagation();
                this.resetKeyboardNavigation({ closeMenus: true, blur: true });

                if (
                    typeof window !== "undefined" &&
                    window._focusCycleManager &&
                    typeof window._focusCycleManager.exitKeyboardNavigation === "function"
                ) {
                    window._focusCycleManager.exitKeyboardNavigation();
                }
                return;
            }

            if (
                ![
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowUp",
                    "ArrowDown",
                    "Enter",
                    " ",
                    "Spacebar"
                ].includes(key)
            ) {
                return;
            }

            // Don't handle keyboard events if search widget is focused
            const searchWidget = document.getElementById("search");
            if (searchWidget && document.activeElement === searchWidget) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            this._keyboardNavActive = true;

            const tr = palette.children[0]?.children[0]?.children[0]?.children[0];
            const typeCount = tr ? tr.children.length : MULTIPALETTES.length;
            const listBody = docById("palette")?.children[0]?.children[1]?.children[1];
            const blockRows = listBody ? Array.from(listBody.children) : [];

            if (key === "ArrowLeft" || key === "ArrowRight") {
                // Navigate within type section or between blocks list and palette
                if (this._navSection === "type") {
                    if (key === "ArrowLeft") {
                        this._navTypeIndex = (this._navTypeIndex - 1 + typeCount) % typeCount;
                    } else {
                        this._navTypeIndex = (this._navTypeIndex + 1) % typeCount;
                    }
                    this._updateKeyboardFocus(tr, blockRows);
                    // Trigger the palette change
                    this.showSelection(this._navTypeIndex, tr);
                    this.makePalettes(this._navTypeIndex);
                } else if (this._navSection === "blocks" && key === "ArrowRight") {
                    // Move from block categories to palette blocks panel
                    const paletteBlocks = this._getPaletteBlocks();
                    if (paletteBlocks.length > 0) {
                        this._navSection = "palette";
                        this._navPaletteBlockIndex = 0;
                        this._updateKeyboardFocus(tr, blockRows);
                    }
                } else if (this._navSection === "palette" && key === "ArrowLeft") {
                    // Move from palette blocks back to block categories
                    this._navSection = "blocks";
                    this._updateKeyboardFocus(tr, blockRows);
                }
            } else if (key === "ArrowDown") {
                if (this._navSection === "type") {
                    this._navSection = "search";
                    this._navBlockIndex = 0;
                    // Close any open block menus when moving to search
                    this._hideMenus();
                } else if (this._navSection === "search") {
                    // Move to first block category (skip search at index 0)
                    if (blockRows.length > 1) {
                        this._navSection = "blocks";
                        this._navBlockIndex = 1;
                        this._navPaletteBlockIndex = 0; // Reset palette block index
                        // Auto-open the palette for this category
                        const row = blockRows[this._navBlockIndex];
                        if (row) {
                            const paletteName = this._getPaletteNameFromRow(row);
                            if (paletteName) {
                                this.showPalette(paletteName);
                            }
                        }
                    }
                } else if (this._navSection === "blocks") {
                    if (this._navBlockIndex < blockRows.length - 1) {
                        this._navBlockIndex++;
                        this._navPaletteBlockIndex = 0; // Reset palette block index
                        // Auto-open the palette for this category
                        const row = blockRows[this._navBlockIndex];
                        if (row) {
                            const paletteName = this._getPaletteNameFromRow(row);
                            if (paletteName) {
                                this.showPalette(paletteName);
                            }
                        }
                    }
                } else if (this._navSection === "palette") {
                    // Navigate within palette blocks
                    const paletteBlocks = this._getPaletteBlocks();
                    if (this._navPaletteBlockIndex < paletteBlocks.length - 1) {
                        this._navPaletteBlockIndex++;
                    }
                }
                this._updateKeyboardFocus(tr, blockRows);
            } else if (key === "ArrowUp") {
                if (this._navSection === "blocks") {
                    if (this._navBlockIndex > 1) {
                        this._navBlockIndex--;
                        this._navPaletteBlockIndex = 0; // Reset palette block index
                        // Auto-open the palette for this category
                        const row = blockRows[this._navBlockIndex];
                        if (row) {
                            const paletteName = this._getPaletteNameFromRow(row);
                            if (paletteName) {
                                this.showPalette(paletteName);
                            }
                        }
                    } else {
                        this._navSection = "search";
                        this._navBlockIndex = 0;
                        // Close any open block menus when moving to search
                        this._hideMenus();
                    }
                } else if (this._navSection === "search") {
                    this._navSection = "type";
                    // Close any open block menus when moving to type section
                    this._hideMenus();
                } else if (this._navSection === "palette") {
                    // Navigate within palette blocks
                    if (this._navPaletteBlockIndex > 0) {
                        this._navPaletteBlockIndex--;
                    }
                }
                this._updateKeyboardFocus(tr, blockRows);
            } else if (key === "Enter" || key === " " || key === "Spacebar") {
                this._activateCurrentNavItem(blockRows);
            }
        });

        // Auto-expand the palette when it receives Tab focus (if it was collapsed),
        // and restore the previous state when focus leaves.
        palette.addEventListener("focus", () => {
            // Mouse clicks can also focus the palette container. Only auto-expand
            // when focus was entered via keyboard navigation.
            if (!this._keyboardNavActive) {
                this._wasCollapsedBeforeFocus = false;
                this._expandedForKeyboardFocus = false;
                return;
            }

            // Record the state at the moment Tab focus enters.
            this._wasCollapsedBeforeFocus = this.collapsed;
            this._expandedForKeyboardFocus = false;

            // If the palette is collapsed, open it so the user can see it.
            if (this.collapsed) {
                this.toggleCollapse();
                this._expandedForKeyboardFocus = true;
            }
        });

        palette.addEventListener("focusout", event => {
            // relatedTarget is where focus is moving to.
            // If it's still inside the palette, do nothing.
            if (palette.contains(event.relatedTarget)) return;
            // Restore the palette to the state it was in before Tab focus entered.
            if (
                this._expandedForKeyboardFocus &&
                this._wasCollapsedBeforeFocus &&
                !this.collapsed
            ) {
                this.toggleCollapse();
            }
            this._wasCollapsedBeforeFocus = false;
            this._expandedForKeyboardFocus = false;
        });

        // Clear keyboard nav highlight on mouse movement and restore mouse hover
        palette.addEventListener("mousemove", () => {
            if (this._keyboardNavActive) {
                this._keyboardNavActive = false;
                this._clearKeyboardFocus();
            }
        });
    }

    /**
     * Gets the list of actual block elements in the currently open palette panel
     */
    _getPaletteBlocks() {
        const paletteBody = docById("PaletteBody_items");
        if (!paletteBody) return [];
        return Array.from(paletteBody.getElementsByTagName("tr"));
    }

    /**
     * Extracts the palette name from a category row
     */
    _getPaletteNameFromRow(row) {
        // Get the label cell (second cell in the row)
        const labelCell = row.cells[1];
        if (!labelCell) return null;

        // Get the text content and convert to lowercase (palette names are lowercase)
        const text = labelCell.textContent.trim().toLowerCase();
        return text;
    }

    /**
     * Sets up keyboard navigation for the search widget.
     * Attaches a single keydown listener to the search input.
     */
    _setupSearchKeyboardNav() {
        const searchWidget = document.getElementById("search");
        if (searchWidget && !this._searchNavInitialized) {
            searchWidget.addEventListener("keydown", this._handleSearchKeydown);
            this._searchNavInitialized = true;
        }
    }

    /**
     * Handles keydown events on the search widget for result navigation.
     * @param {KeyboardEvent} event
     */
    _handleSearchKeydown(event) {
        if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
            // Preserve native caret movement without triggering document shortcuts.
            event.stopPropagation();
            return;
        }

        const exitKeys = ["Escape"];
        if (exitKeys.includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            this.activity.hideSearchWidget();

            // Return focus to palette
            const palette = docById("palette");
            if (palette) {
                palette.focus();
                this._navSection = "search";
                const tr = palette.children[0]?.children[0]?.children[0]?.children[0];
                const listBody = docById("palette")?.children[0]?.children[1]?.children[1];
                const blockRows = listBody ? Array.from(listBody.children) : [];
                this._updateKeyboardFocus(tr, blockRows);
            }
        } else if (["ArrowUp", "ArrowDown"].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();

            const searchResults = document.querySelectorAll(".ui-menu-item");
            if (searchResults.length === 0) return;

            // Navigate through search results
            searchResults.forEach(row => {
                row.classList.remove("ui-state-active");
                row.classList.remove("ui-state-focus");
                row.style.backgroundColor = "";
                delete row.dataset.keyboardFocus;
            });

            if (event.key === "ArrowDown") {
                this._searchResultIndex = Math.min(
                    this._searchResultIndex + 1,
                    searchResults.length - 1
                );
            } else if (event.key === "ArrowUp") {
                this._searchResultIndex = Math.max(this._searchResultIndex - 1, 0);
            }

            const currentResult = searchResults[this._searchResultIndex];
            if (currentResult) {
                currentResult.classList.add("ui-state-active");
                currentResult.style.backgroundColor = platformColor.hoverColor;
                currentResult.dataset.keyboardFocus = "true";
                currentResult.scrollIntoView({
                    block: "nearest",
                    behavior: "smooth"
                });
            }
        } else if (event.key === "Enter") {
            const searchResults = document.querySelectorAll(".ui-menu-item");

            if (searchResults[this._searchResultIndex]) {
                event.preventDefault();
                event.stopPropagation();

                // Trigger click on the item to select it
                searchResults[this._searchResultIndex].click();

                // Close search and return focus to palette
                this.activity.hideSearchWidget();
                const palette = docById("palette");
                if (palette) {
                    palette.focus();
                    this._navSection = "search";
                    const tr = palette.children[0]?.children[0]?.children[0]?.children[0];
                    const listBody = docById("palette")?.children[0]?.children[1]?.children[1];
                    const blockRows = listBody ? Array.from(listBody.children) : [];
                    this._updateKeyboardFocus(tr, blockRows);
                }
            }
        }
    }

    /**
     * Updates visual focus for keyboard navigation
     */
    _updateKeyboardFocus(tr, blockRows) {
        this._clearKeyboardFocus();

        if (this._navSection === "type" && tr) {
            const td = tr.children[this._navTypeIndex];
            if (td) {
                // Use the same selection color as mouse hover (dark blue)
                td.style.backgroundColor = platformColor.paletteLabelSelected;
                td.dataset.keyboardFocus = "true";
                td.tabIndex = 0;
                td.focus({ preventScroll: true });
            }
        } else if (this._navSection === "search" && blockRows.length > 0) {
            const searchRow = blockRows[0];
            if (searchRow) {
                searchRow.style.backgroundColor = platformColor.hoverColor;
                searchRow.dataset.keyboardFocus = "true";
                searchRow.tabIndex = 0;
                searchRow.focus({ preventScroll: true });
            }
        } else if (this._navSection === "blocks" && blockRows[this._navBlockIndex]) {
            const row = blockRows[this._navBlockIndex];
            row.style.backgroundColor = platformColor.hoverColor;
            row.dataset.keyboardFocus = "true";
            row.tabIndex = 0;
            row.focus({ preventScroll: true });
        } else if (this._navSection === "palette") {
            // Highlight the focused block in the palette panel
            const paletteBlocks = this._getPaletteBlocks();
            if (paletteBlocks[this._navPaletteBlockIndex]) {
                const blockRow = paletteBlocks[this._navPaletteBlockIndex];
                blockRow.style.backgroundColor = platformColor.hoverColor;
                blockRow.dataset.keyboardFocus = "true";
                blockRow.tabIndex = 0;
                blockRow.focus({ preventScroll: true });
                // Scroll into view if needed
                blockRow.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
        }
    }

    /**
     * Clears keyboard navigation focus highlights
     */
    _clearKeyboardFocus() {
        const focused = document.querySelectorAll('[data-keyboard-focus="true"]');
        focused.forEach(el => {
            el.style.backgroundColor = platformColor.paletteBackground;
            delete el.dataset.keyboardFocus;
            if (typeof el.hasAttribute === "function" && el.hasAttribute("tabindex")) {
                el.tabIndex = -1;
            }
        });
    }

    /**
     * Clears any delayed hover-triggered palette open so it cannot fire
     * after keyboard focus has already moved to another zone.
     */
    _clearPendingMenuOpen() {
        if (this._menuOpenTimeout !== null) {
            clearTimeout(this._menuOpenTimeout);
            this._menuOpenTimeout = null;
        }
    }

    /**
     * Resets palette keyboard navigation and optionally closes open menus.
     * Used when focus leaves the palette via Tab or mouse interaction.
     *
     * @param {{closeMenus?: boolean, blur?: boolean}} options
     * @returns {void}
     */
    resetKeyboardNavigation(options = {}) {
        const { closeMenus = false, blur = false } = options;

        this._keyboardNavActive = false;
        this._navSection = "type";
        this._navTypeIndex = 0;
        this._navBlockIndex = 0;
        this._navPaletteBlockIndex = 0;
        if (this.activePalette !== null) {
            this.lastActivePalette = this.activePalette;
        }
        this.activePalette = null;
        this._clearPendingMenuOpen();
        this._clearKeyboardFocus();

        if (closeMenus) {
            for (const name in this.dict) {
                if (this.dict[name] && typeof this.dict[name].hideMenu === "function") {
                    this.dict[name].hideMenu();
                }
            }
            this._hideMenus();
        }

        if (blur) {
            docById("palette")?.blur?.();
        }
    }

    /**
     * Activates the currently focused navigation item
     */
    _activateCurrentNavItem(blockRows) {
        if (this._navSection === "search") {
            this._hideMenus();
            this.activity.showSearchWidget();
            this._searchResultIndex = 0;
        } else if (this._navSection === "blocks" && blockRows[this._navBlockIndex]) {
            const row = blockRows[this._navBlockIndex];
            if (row && row.onclick) {
                row.click();
            }
        } else if (this._navSection === "palette") {
            // Create the focused block on the workspace
            const paletteBlocks = this._getPaletteBlocks();
            if (paletteBlocks[this._navPaletteBlockIndex]) {
                const blockRow = paletteBlocks[this._navPaletteBlockIndex];
                // Trigger a click on the block image to create it
                const blockImg = blockRow.querySelector("img");
                if (blockImg) {
                    // Simulate a mousedown and mouseup to trigger block creation
                    const mouseDownEvent = new MouseEvent("mousedown", {
                        bubbles: true,
                        cancelable: true,
                        view: window,
                        clientX: 100,
                        clientY: 100
                    });
                    const mouseUpEvent = new MouseEvent("mouseup", {
                        bubbles: true,
                        cancelable: true,
                        view: window,
                        clientX: 200,
                        clientY: 200
                    });
                    blockImg.dispatchEvent(mouseDownEvent);
                    // The block is made when the mouse is released; ask for it to be placed
                    // by the keyboard rules instead of wherever the pointer happened to be.
                    this._keyboardPlaceRequested = true;
                    setTimeout(() => {
                        blockImg.dispatchEvent(mouseUpEvent);
                        this._keyboardPlaceRequested = false;
                    }, 50);
                }
            }
        }
    }

    /**
     * The last block of the stack the keyboard user was working in, when a new block can be
     * attached below it. From a value block this climbs to the flow block it belongs to.
     * @private
     * @returns {number|null} Block index, or null when there is no such stack.
     */
    _findKeyboardAnchor() {
        const blocks = this.activity.blocks;
        const blockList = blocks && blocks.blockList;
        if (!blockList || !Number.isInteger(this._lastWorkspaceBlock)) {
            return null;
        }
        const flowBottom = ["in", "vspacein", "casein"];
        const lastDockOf = b => {
            if (!b || b.trash || !b.docks || !b.connections) return -1;
            const last = Math.min(b.connections.length, b.docks.length) - 1;
            return last >= 1 && b.docks[last] && flowBottom.includes(b.docks[last][2]) ? last : -1;
        };

        let idx = this._lastWorkspaceBlock;
        for (let guard = 0; guard < blockList.length; guard++) {
            const b = blockList[idx];
            if (!b || b.trash) return null;
            if (lastDockOf(b) !== -1) break;
            const parent = b.connections && b.connections[0];
            if (parent === null || parent === undefined) return null;
            idx = parent;
        }
        for (let guard = 0; guard < blockList.length; guard++) {
            const last = lastDockOf(blockList[idx]);
            const next = last === -1 ? null : blockList[idx].connections[last];
            if (next === null || next === undefined) {
                break;
            }
            // Step onto it even when it ends the flow (Stop and the like): nothing can be added
            // after it, and adding before it would change the stack the user was in.
            idx = next;
        }
        return lastDockOf(blockList[idx]) === -1 ? null : idx;
    }

    /**
     * Find free space inside the visible workspace for the block `blk` and its group, clear of
     * the other blocks and of the palette.
     * @param {number} blk - Block index.
     * @private
     * @returns {{ dx: number, dy: number }} How far to move the group from where it is now.
     */
    _findKeyboardFreeSpot(blk) {
        const blocks = this.activity.blocks;
        const group = new Set(blocks.dragGroup || []);
        group.add(blk);
        const boxOf = b => ({
            left: b.container.x,
            top: b.container.y,
            right: b.container.x + (b.width || 0),
            bottom: b.container.y + (b.height || 0)
        });
        // Measure the whole group, since a macro is several connected blocks.
        const mineBox = [...group]
            .map(id => blocks.blockList[id])
            .filter(b => b && b.container)
            .map(boxOf)
            .reduce(
                (acc, box) => ({
                    left: Math.min(acc.left, box.left),
                    top: Math.min(acc.top, box.top),
                    right: Math.max(acc.right, box.right),
                    bottom: Math.max(acc.bottom, box.bottom)
                }),
                { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
            );
        const width = mineBox.right - mineBox.left;
        const height = mineBox.bottom - mineBox.top;
        const others = [];
        for (let b = 0; b < blocks.blockList.length; b++) {
            const other = blocks.blockList[b];
            if (!other || other.trash || !other.container || group.has(b)) continue;
            others.push(boxOf(other));
        }
        const view =
            typeof blocks._getWorkspaceViewport === "function"
                ? blocks._getWorkspaceViewport()
                : null;
        const margin = 20;
        // The palette covers the left of the screen, so measure from the visible left edge, which
        // moves when the workspace has been panned.
        const left = (view ? view.left : 0) + this.activity.palettes.paletteWidth * 2 + margin;
        const top = (view ? view.top : 0) + margin;
        const step = Math.max(height, 40) + margin;
        // blockMoved() snaps a block to a compatible dock that is close, and throws it 40 to 60
        // pixels away from an incompatible one. Either would undo the placement, or replace an
        // argument, so keep our own dock clear of every other dock.
        const root = blocks.blockList[blk];
        const ownDock = root.docks && root.docks[0] ? root.docks[0] : [0, 0];
        // The distance within which blockMoved() snaps to a compatible dock grows with the block
        // scale, so take it from the same constants, and keep the fixed bounce distance too.
        const snapDistance =
            typeof MINIMUMDOCKDISTANCE === "number" &&
            typeof DEFAULTBLOCKSCALE === "number" &&
            blocks.blockScale
                ? Math.sqrt((MINIMUMDOCKDISTANCE / DEFAULTBLOCKSCALE) * blocks.blockScale)
                : 0;
        const safeDock = Math.max(30, Math.ceil(snapDistance) + 5);
        const nearDock = (x, y) => {
            const px = x + (root.container.x - mineBox.left) + ownDock[0];
            const py = y + (root.container.y - mineBox.top) + ownDock[1];
            for (let b = 0; b < blocks.blockList.length; b++) {
                const other = blocks.blockList[b];
                if (!other || other.trash || !other.container || !other.docks || group.has(b)) {
                    continue;
                }
                for (let d = 1; d < other.docks.length; d++) {
                    const dx = other.container.x + other.docks[d][0] - px;
                    const dy = other.container.y + other.docks[d][1] - py;
                    if (dx * dx + dy * dy < safeDock * safeDock) return true;
                }
            }
            return false;
        };
        const isClear = (x, y) =>
            !nearDock(x, y) &&
            !others.some(
                o =>
                    x < o.right + margin &&
                    x + width > o.left - margin &&
                    y < o.bottom + margin &&
                    y + height > o.top - margin
            );
        let x0 = null;
        let top0 = top;
        for (let row = 0; row < 40 && x0 === null; row++) {
            const y = top + row * step;
            if (view && y + height > view.bottom) break;
            for (let col = 0; col < 40; col++) {
                const x = left + col * (width + margin);
                if (view && x + width > view.right) break;
                if (isClear(x, y)) {
                    x0 = x;
                    top0 = y;
                    break;
                }
            }
        }
        if (x0 === null && view) {
            // The visible area is crowded. Overlapping a block is fine, so look for any visible
            // spot away from every dock.
            for (let y = top; y + height <= view.bottom && x0 === null; y += 10) {
                for (let x = left; x + width <= view.right; x += 10) {
                    if (!nearDock(x, y)) {
                        x0 = x;
                        top0 = y;
                        break;
                    }
                }
            }
        }
        if (x0 === null) {
            // Nothing visible is safe: go just to the right of everything instead.
            x0 = Math.max(left, ...others.map(o => o.right + 2 * margin));
        }
        return { dx: x0 - mineBox.left, dy: top0 - mineBox.top };
    }

    /**
     * Place a block just made from the palette by keyboard: below the last block of the stack
     * the user was in when it fits there, otherwise in free space on the screen. Tells the
     * user where it went and moves focus to it.
     * @param {number} blk - Index of the new block (its drag group is already computed).
     * @private
     * @returns {Promise<void>}
     */
    async _placeBlockForKeyboard(blk) {
        const blocks = this.activity.blocks;
        const block = blocks.blockList[blk];
        if (!block || !block.container) return;
        this._pendingKeyboardFocus = blk;

        // A macro is built in chunks; wait until all of it exists and is connected.
        for (let tries = 0; blocks._loadCounter > 0 && tries < 100; tries++) {
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        // Undo may have trashed this stack while the wait ran.
        if (block.trash) {
            if (this._pendingKeyboardFocus === blk) this._pendingKeyboardFocus = null;
            return;
        }

        const moveGroup = (dx, dy) => {
            blocks.findDragGroup(blk);
            for (const id of blocks.dragGroup) {
                blocks.moveBlockRelative(id, dx, dy);
            }
        };

        // blockMoved() reads and clears the start of the drag in progress, which belongs to whoever
        // is dragging a block, not to this placement. Set it aside so the placement neither makes
        // an undo record from it nor takes it away from the drag.
        const moveWithoutDragStart = async () => {
            const { dragStartX, dragStartY } = blocks;
            blocks.dragStartX = undefined;
            blocks.dragStartY = undefined;
            try {
                await blocks.blockMoved(blk);
            } finally {
                if (blocks.dragStartX === undefined && blocks.dragStartY === undefined) {
                    blocks.dragStartX = dragStartX;
                    blocks.dragStartY = dragStartY;
                }
            }
        };

        const anchor = this._findKeyboardAnchor();
        let attachedTo = null;
        // Only a block that joins a stack from above fits the anchor's bottom dock. A value block
        // moved there could land on, and replace, an argument of some other block.
        const flowTop = ["out", "vspaceout", "caseout"];
        if (
            anchor !== null &&
            block.docks &&
            block.docks[0] &&
            flowTop.includes(block.docks[0][2])
        ) {
            const anchorBlock = blocks.blockList[anchor];
            const dock = anchorBlock.docks[anchorBlock.docks.length - 1];
            moveGroup(
                anchorBlock.container.x + dock[0] - (block.container.x + block.docks[0][0]),
                anchorBlock.container.y + dock[1] - (block.container.y + block.docks[0][1])
            );
            await moveWithoutDragStart();
            if (block.connections && block.connections[0] === anchor) {
                attachedTo = anchor;
            }
        }
        if (attachedTo === null) {
            blocks.findDragGroup(blk);
            const { dx, dy } = this._findKeyboardFreeSpot(blk);
            moveGroup(dx, dy);
            await moveWithoutDragStart();
        }

        this._lastWorkspaceBlock = blk;
        if (typeof announceToScreenReader === "function") {
            const label =
                typeof block.getAccessibleLabel === "function" ? block.getAccessibleLabel() : "";
            // A stack ends in a hidden connector with no accessible element, so name the visible
            // block it hangs from.
            let labelBlock = attachedTo !== null ? blocks.blockList[attachedTo] : null;
            for (
                let guard = 0;
                guard < 10 &&
                labelBlock &&
                ["hidden", "hiddennoflow"].includes(labelBlock.name) &&
                blocks.blockList[labelBlock.connections[0]];
                guard++
            ) {
                labelBlock = blocks.blockList[labelBlock.connections[0]];
            }
            const anchorLabel =
                labelBlock && typeof labelBlock.getAccessibleLabel === "function"
                    ? labelBlock.getAccessibleLabel()
                    : "";
            announceToScreenReader(
                attachedTo !== null
                    ? _("Added %s, after %s").replace("%s", label).replace("%s", anchorLabel)
                    : _("Added %s on its own").replace("%s", label)
            );
        }
        // The accessible element is made after the artwork loads, so wait a little for it. Stop if
        // the block is gone or the user has already moved on to another block.
        const focusWhenReady = tries => {
            if (block.trash || this._pendingKeyboardFocus !== blk) return;
            const el = document.getElementById("accessible-block-" + blk);
            if (el && typeof el.focus === "function") {
                el.focus();
                this._pendingKeyboardFocus = null;
            } else if (tries < 40) {
                setTimeout(() => focusWhenReady(tries + 1), 50);
            }
        };
        setTimeout(() => focusWhenReady(0), 0);
    }

    deltaY(dy) {
        // Cache DOM element reference to avoid multiple lookups and forced reflow
        const palette = document.getElementById("palette");
        const curr = parseInt(palette.style.top, 10);
        palette.style.top = curr + dy + "px";
    }

    toggleCollapse() {
        const palette = document.getElementById("palette");

        if (!palette) return;

        this.collapsed = !this.collapsed;

        if (this.collapsed) {
            palette.style.transform = "translateX(-100%)";
            document.getElementById("paletteToggle").textContent = "▶";
            document.getElementById("paletteToggle").setAttribute("aria-expanded", "false");
            palette.style.transition = "transform 0.3s ease";
            this.paletteWidth = 0;
        } else {
            palette.style.transform = "translateX(0)";
            document.getElementById("paletteToggle").textContent = "◀";
            document.getElementById("paletteToggle").setAttribute("aria-expanded", "true");
            this.paletteWidth = 55 * PALETTE_WIDTH_FACTOR;
        }
    }

    _makeSelectorButton(i) {
        if (!document.getElementById("palette")) {
            const element = document.createElement("div");
            element.id = "palette";
            element.setAttribute("class", "disable_highlighting");
            element.classList.add("flex-palette");

            element.setAttribute("role", "region");
            element.setAttribute("aria-label", _("Block Palettes"));

            element.style.position = "absolute";
            element.style.zIndex = "1000";
            element.style.left = "0px";
            element.style.top = this.top + "px";
            element.style.transition = "transform 0.3s ease";

            const containerDiv = document.createElement("div");
            containerDiv.style.height = "fit-content";

            const table1 = document.createElement("table");
            table1.setAttribute("width", 1.5 * this.cellSize);
            table1.setAttribute("bgcolor", "white");
            table1.setAttribute("role", "presentation");
            const thead1 = document.createElement("thead");
            thead1.setAttribute("role", "presentation");
            const tr1 = document.createElement("tr");
            tr1.setAttribute("role", "tablist");
            tr1.setAttribute("aria-label", _("Palette Categories"));
            thead1.appendChild(tr1);
            table1.appendChild(thead1);
            containerDiv.appendChild(table1);

            const table2 = document.createElement("table");
            table2.setAttribute("width", 4.5 * this.cellSize);
            table2.setAttribute("bgcolor", "white");
            const thead2 = document.createElement("thead");
            const tr2 = document.createElement("tr");
            const td2 = document.createElement("td");
            td2.style.width = "28px";
            tr2.appendChild(td2);
            thead2.appendChild(tr2);
            const tbody2 = document.createElement("tbody");
            table2.appendChild(thead2);
            table2.appendChild(tbody2);
            containerDiv.appendChild(table2);

            element.appendChild(containerDiv);
            element.childNodes[0].style.border = `1px solid ${platformColor.selectorSelected}`;

            document.body.appendChild(element);

            const toggleBtn = document.createElement("div");
            toggleBtn.textContent = "◀";
            toggleBtn.id = "paletteToggle";
            toggleBtn.setAttribute("role", "button");
            toggleBtn.setAttribute("aria-label", _("Toggle Palette"));
            toggleBtn.setAttribute("aria-expanded", "true");
            toggleBtn.tabIndex = 0;

            toggleBtn.style.position = "absolute";
            toggleBtn.style.top = "10px";
            toggleBtn.style.right = "-30px";
            toggleBtn.style.width = "30px";
            toggleBtn.style.height = "30px";
            toggleBtn.style.display = "flex";
            toggleBtn.style.alignItems = "center";
            toggleBtn.style.justifyContent = "center";
            toggleBtn.style.cursor = "pointer";

            toggleBtn.style.color = "white";
            toggleBtn.style.backgroundColor = platformColor.paletteBackground;
            toggleBtn.addEventListener("mouseover", () => {
                toggleBtn.style.backgroundColor = platformColor.selectorSelected;
            });
            toggleBtn.addEventListener("mouseout", () => {
                toggleBtn.style.backgroundColor = platformColor.paletteLabelBackground;
            });

            toggleBtn.style.borderRadius = "0 4px 4px 0";
            toggleBtn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";

            toggleBtn.onclick = () => this.toggleCollapse();

            element.appendChild(toggleBtn);
            toggleBtn.style.position = "absolute";
            toggleBtn.style.top = "50%";
            toggleBtn.style.right = "-25px";
            toggleBtn.style.transform = "translateY(-50%)";

            toggleBtn.style.height = "52px";
            toggleBtn.style.width = "24px";

            toggleBtn.style.display = "flex";
            toggleBtn.style.alignItems = "center";
            toggleBtn.style.justifyContent = "center";

            toggleBtn.style.cursor = "pointer";
            toggleBtn.style.background = platformColor.paletteLabelBackground;
            toggleBtn.style.color = "white";

            toggleBtn.style.borderRadius = "0 30px 30px 0";
            toggleBtn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";

            toggleBtn.style.fontWeight = "bold";
            toggleBtn.style.fontSize = "14px";

            makeKeyboardAccessible(toggleBtn, _("Toggle Palette"));
        }

        const tr = docById("palette").children[0].children[0].children[0].children[0];

        const td = tr.insertCell();
        td.width = 1.5 * this.cellSize;
        td.height = 1.5 * this.cellSize;
        td.style.position = "relative";
        td.style.backgroundColor = platformColor.paletteBackground;
        td.setAttribute("role", "tab");
        td.setAttribute("aria-label", MULTIPALETTENAMES[i]);
        if (MULTIPALETTENAMES[i]) {
            td.title = toTitleCase(MULTIPALETTENAMES[i]);
        }
        td.setAttribute("aria-selected", i === 0 ? "true" : "false");
        td.tabIndex = i === 0 ? 0 : -1; // Make only the first tab focusable by default

        td.appendChild(
            makePaletteIcons(
                PALETTEICONS[MULTIPALETTEICONS[i]]
                    .replace("background_fill_color", platformColor.paletteLabelBackground)
                    .replace(/stroke_color/g, platformColor.strokeColor)
                    .replace(/fill_color/g, platformColor.fillColor),
                1.5 * this.cellSize,
                1.5 * this.cellSize
            )
        );

        const cover = document.createElement("div");
        cover.style.position = "absolute";
        cover.style.zIndex = "10";
        cover.style.top = "0";
        cover.classList.add("mb-w-full");
        cover.style.height = "1px";
        cover.style.background = platformColor.paletteLabelBackground;

        td.appendChild(cover);

        // Mouse hover for type selectors - only if not in keyboard nav mode
        td.onmouseover = () => {
            if (!this._keyboardNavActive) {
                this.showSelection(i, tr);
                this.makePalettes(i);
            }
        };

        // Update keyboard nav state when clicked
        td.onclick = () => {
            this._navSection = "type";
            this._navTypeIndex = i;
        };
    }

    showSelection(i, tr) {
        //selector menu design.
        for (let j = 0; j < MULTIPALETTES.length; j++) {
            let img;
            if (j === i) {
                img = makePaletteIcons(
                    PALETTEICONS[MULTIPALETTEICONS[j]]
                        .replace("background_fill_color", platformColor.paletteLabelSelected)
                        .replace(/stroke_color/g, platformColor.strokeColor)
                        .replace(/fill_color/g, platformColor.fillColor),
                    this.cellSize,
                    this.cellSize
                );
                tr.children[j].children[1].style.background = platformColor.paletteLabelSelected;
            } else {
                img = makePaletteIcons(
                    PALETTEICONS[MULTIPALETTEICONS[j]]
                        .replace("background_fill_color", platformColor.paletteLabelBackground)
                        .replace(/stroke_color/g, platformColor.strokeColor)
                        .replace(/fill_color/g, platformColor.fillColor),
                    this.cellSize,
                    this.cellSize
                );
                tr.children[j].children[1].style.background = platformColor.paletteLabelBackground;
            }
            tr.children[j].setAttribute("aria-selected", j === i ? "true" : "false");
            tr.children[j].children[0].src = img.src;
        }
    }

    setSize(size) {
        this.cellSize = Math.floor(size * PALETTE_SCALE_FACTOR + 0.5);
        return this;
    }

    setMobile(mobile) {
        this.mobile = mobile;
        if (mobile) {
            this._hideMenus();
        }

        return this;
    }

    setSearch(show, hide) {
        this.activity.showSearchWidget = show;
        this.activity.hideSearchWidget = hide;
        return this;
    }

    getSearchPos() {
        return {
            x: this.cellSize * this.activity.getStageScale() * 1.5,
            y:
                (this.top + this.cellSize * 0.95 + (this.activity.toolbarHeight || 0)) *
                this.activity.getStageScale()
        };
    }

    getPluginMacroExpansion(blkname, x, y) {
        const obj = this.pluginMacros[blkname];
        // A macro is a non-empty block list in which every row is a block
        // array with a connections array (index 4). Reject anything else
        // (undefined, null rows, 0, [[]], [[0]], ...) before touching the
        // coordinates, so the caller never loads invalid data.
        if (!Array.isArray(obj)) {
            return null;
        }

        // The loader strips trailing deprecated playback-queue rows and legacy
        // Turtle Blocks metadata rows (see Blocks.isPlaybackQueueEntry and
        // Blocks.isLegacyMetadataEntry), so allow them here too.
        let end = obj.length;
        while (
            end > 0 &&
            (Blocks.isLegacyMetadataEntry(obj[end - 1]) ||
                Blocks.isPlaybackQueueEntry(obj[end - 1]))
        ) {
            end--;
        }

        if (
            end === 0 ||
            !obj.slice(0, end).every(row => Array.isArray(row) && Array.isArray(row[4]))
        ) {
            return null;
        }

        obj[0][2] = x;
        obj[0][3] = y;

        return obj;
    }

    countProtoBlocks(name) {
        // How many protoblocks are in palette name?
        let n = 0;
        for (const b in this.activity.blocks.protoBlockDict) {
            if (
                this.activity.blocks.protoBlockDict[b].palette !== null &&
                this.activity.blocks.protoBlockDict[b].palette.name === name
            ) {
                n += 1;
            }
        }

        return n;
    }

    getProtoNameAndPalette(name) {
        for (const b in this.activity.blocks.protoBlockDict) {
            // Don't return deprecated blocks.
            if (
                name === this.activity.blocks.protoBlockDict[b].name &&
                !this.activity.blocks.protoBlockDict[b].hidden
            ) {
                return [
                    b,
                    this.activity.blocks.protoBlockDict[b].palette.name,
                    this.activity.blocks.protoBlockDict[b].name
                ];
            } else if (name === b && !this.activity.blocks.protoBlockDict[b].hidden) {
                return [
                    b,
                    this.activity.blocks.protoBlockDict[b].palette.name,
                    this.activity.blocks.protoBlockDict[b].name
                ];
            }
        }

        return [null, null, null];
    }

    makePalettes(i) {
        const palette = docById("palette");
        let listBody = palette.children[0].children[1].children[1];
        listBody.parentNode.removeChild(listBody);
        listBody = palette.children[0].children[1].appendChild(document.createElement("tbody"));
        // Make an icon/button for each palette
        this.makeSearchButton(
            "search",
            makePaletteIcons(PALETTEICONS["search"], this.cellSize, this.cellSize),
            listBody
        );
        for (const name of MULTIPALETTES[i]) {
            if (this.activity.beginnerMode && SKIPPALETTES.includes(name)) {
                continue;
            }
            if (name === "myblocks") {
                if (this.countProtoBlocks("myblocks") === 0) continue;
            }
            this.makeButton(
                name,
                makePaletteIcons(PALETTEICONS[name], this.cellSize, this.cellSize),
                listBody
            );
        }
    }

    makeSearchButton(name, icon, listBody) {
        const row = listBody.insertRow(-1);
        const img = row.insertCell(-1);
        const label = row.insertCell(-1);
        img.appendChild(icon);
        img.style.padding = "4px";
        img.style.boxSizing = "content-box";
        img.style.width = `${this.cellSize}px`;
        img.style.height = `${this.cellSize}px`;
        img.style.flexShrink = "0";
        label.textContent = toTitleCase(_(name));
        row.title = label.textContent;
        label.style.color = platformColor.paletteText;
        row.style.borderBottom = "1px solid #0CAFFF";
        let kanaPreference;
        try {
            kanaPreference = localStorage.kanaPreference;
        } catch (e) {
            kanaPreference = undefined;
        }
        label.style.fontSize = kanaPreference === "kana" ? "12px" : "16px";
        label.style.padding = "4px";
        label.style.overflow = "hidden";
        label.style.textOverflow = "ellipsis";
        label.style.whiteSpace = "nowrap";
        label.style.maxWidth = "75px";
        label.style.display = "inline-block";
        row.style.display = "flex";
        row.style.flexDirection = "row";
        row.style.alignItems = "center";
        row.style.width = "126px";
        row.style.backgroundColor = platformColor.paletteBackground;

        // Mouse hover - only work if not in keyboard navigation mode
        row.addEventListener("mouseover", () => {
            if (!this._keyboardNavActive && !row.dataset.keyboardFocus) {
                row.style.backgroundColor = platformColor.hoverColor;
            }
        });
        row.addEventListener("mouseout", () => {
            if (!row.dataset.keyboardFocus) {
                row.style.backgroundColor = platformColor.paletteBackground;
            }
        });

        // Update keyboard nav state when clicked
        row.addEventListener("click", () => {
            this._navSection = "search";
            this._navBlockIndex = 0;
        });

        this._loadPaletteButtonHandler(name, row);
    }

    makeButton(name, icon, listBody) {
        const row = listBody.insertRow(-1);
        const img = row.insertCell(-1);
        const label = row.insertCell(-1);
        img.appendChild(icon);
        img.style.padding = "4px";
        img.style.boxSizing = "content-box";
        img.style.width = `${this.cellSize}px`;
        img.style.height = `${this.cellSize}px`;
        img.style.flexShrink = "0";
        label.textContent = toTitleCase(_(name));
        row.title = label.textContent;
        label.style.color = platformColor.paletteText;
        let kanaPreference;
        try {
            kanaPreference = localStorage.kanaPreference;
        } catch (e) {
            kanaPreference = undefined;
        }
        label.style.fontSize = kanaPreference === "kana" ? "12px" : "16px";
        label.style.padding = "4px";
        label.style.overflow = "hidden";
        label.style.textOverflow = "ellipsis";
        label.style.whiteSpace = "nowrap";
        label.style.maxWidth = "75px";
        label.style.display = "inline-block";
        row.style.display = "flex";
        row.style.flexDirection = "row";
        row.style.alignItems = "center";
        row.style.width = "126px";
        row.style.backgroundColor = platformColor.paletteBackground;

        // Mouse hover - only work if not in keyboard navigation mode
        row.addEventListener("mouseover", () => {
            if (!this._keyboardNavActive && !row.dataset.keyboardFocus) {
                row.style.backgroundColor = platformColor.hoverColor;
            }
        });
        row.addEventListener("mouseout", () => {
            if (!row.dataset.keyboardFocus) {
                row.style.backgroundColor = platformColor.paletteBackground;
            }
        });

        // Update keyboard nav state when clicked - need to get the index
        row.addEventListener("click", () => {
            const listBody = row.parentNode;
            if (listBody) {
                const rowIndex = Array.from(listBody.children).indexOf(row);
                this._navSection = "blocks";
                this._navBlockIndex = rowIndex;
            }
        });

        this._loadPaletteButtonHandler(name, row);
    }

    showPalette(name) {
        if (this.mobile) {
            return;
        }
        // In order to open the search widget and palette menu simultaneously
        // this.activity.hideSearchWidget(true);
        this.dict[name].showMenu(true);
        this.activePalette = name; // used to delete plugins
    }

    _showMenus() {}

    _hideMenus() {
        // Hide the menu buttons and the palettes themselves.

        this.activity.hideSearchWidget(true);
        if (this.activePalette !== null) {
            this.lastActivePalette = this.activePalette;
        }
        this.activePalette = null;

        if (docById("PaletteBody"))
            docById("PaletteBody").parentNode.removeChild(docById("PaletteBody"));
    }

    getInfo() {
        for (const key in this.dict) {
            console.debug(this.dict[key].getInfo());
        }
    }

    updatePalettes(showPalette) {
        if (showPalette !== null && showPalette !== undefined) {
            // Show the action palette after adding/deleting new
            // nameddo blocks.
            if (showPalette in this.dict) {
                let wasOpen = false;
                if (docById("PaletteBody")) {
                    wasOpen = true;
                }

                this.dict[showPalette].hideMenu();

                if (wasOpen) {
                    this.dict[showPalette].show();
                }
            }
        }
        if (this.mobile) {
            this.hide();
        }
    }

    hide() {
        docById("palette").style.visibility = "hidden";
    }

    show() {
        docById("palette").style.visibility = "visible";
    }

    reinitialize(palettes) {
        // First hide all palettes
        for (const name in this.dict) {
            if (Object.prototype.hasOwnProperty.call(this.dict, name)) {
                const palette = this.dict[name];
                if (palette && typeof palette.hideMenu === "function") {
                    palette.hideMenu();
                }
            }
        }

        // Remove the palette DOM element if it exists
        const paletteElement = docById("palette");
        if (paletteElement) {
            paletteElement.parentNode.removeChild(paletteElement);
        }

        // Clear the dictionary and reset state
        this.dict = {};
        this.visible = false;
        this.activePalette = null;
        this.paletteObject = null;

        // Initialize palettes
        initPalettes(palettes);

        // Reset palette collapsed state
        this.collapsed = false;
    }

    setBlocks(blocks) {
        this.blocks = blocks;
        return this;
    }

    add(name) {
        this.dict[name] = new Palette(this, name);
        return this;
    }

    // Palette Button event handlers
    _loadPaletteButtonHandler(name, row) {
        row.onmouseover = () => {
            if (name === "search") {
                document.body.style.cursor = "text";
            } else {
                document.body.style.cursor = "pointer";
                this._clearPendingMenuOpen();
                this._menuOpenTimeout = setTimeout(() => {
                    this._menuOpenTimeout = null;
                    this.showPalette(name);
                }, 400);
            }
        };

        row.onmouseout = () => this._clearPendingMenuOpen();

        row.onclick = () => {
            if (name === "search") {
                this._hideMenus();
                this.activity.showSearchWidget();
            } else {
                this.showPalette(name);
            }
        };

        row.onmouseup = () => {
            document.body.style.cursor = "default";
        };

        row.onmouseleave = () => {
            document.body.style.cursor = "default";
        };
    }

    removeActionPrototype(actionName) {
        let blockRemoved = false;
        for (let blk = 0; blk < this.dict["action"].protoList.length; blk++) {
            const actionBlock = this.dict["action"].protoList[blk];
            if (
                ["nameddo", "namedcalc", "nameddoArg", "namedcalcArg"].indexOf(actionBlock.name) !==
                    -1 &&
                actionBlock.defaults[0] === actionName
            ) {
                // Remove the palette protoList entry for this block.
                this.dict["action"].remove(actionBlock, actionName);

                // And remove it from the protoBlock dictionary.
                if (this.activity.blocks.protoBlockDict["myDo_" + actionName]) {
                    delete this.activity.blocks.protoBlockDict["myDo_" + actionName];
                } else if (this.activity.blocks.protoBlockDict["myCalc_" + actionName]) {
                    delete this.activity.blocks.protoBlockDict["myCalc_" + actionName];
                } else if (this.activity.blocks.protoBlockDict["myDoArg_" + actionName]) {
                    delete this.activity.blocks.protoBlockDict["myDoArg_" + actionName];
                } else if (this.activity.blocks.protoBlockDict["myCalcArg_" + actionName]) {
                    delete this.activity.blocks.protoBlockDict["myCalcArg_" + actionName];
                }
                blockRemoved = true;
                break;
            }
        }

        // Force an update if a block was removed.
        if (blockRemoved) {
            this.updatePalettes("action");
        }
    }

    clearCustomBoxPrototypes() {
        const boxesPalette = this.dict["boxes"];
        const protoBlockDict = this.activity?.blocks?.protoBlockDict;
        if (!protoBlockDict) {
            return;
        }

        let blockRemoved = false;
        for (const key of Object.keys(protoBlockDict)) {
            let boxName = null;
            if (key.startsWith("yourStorein2_")) {
                boxName = key.slice("yourStorein2_".length);
            } else if (key.startsWith("myBox_")) {
                boxName = key.slice("myBox_".length);
            } else {
                continue;
            }

            const protoBlock = protoBlockDict[key];
            if (boxesPalette && typeof boxesPalette.remove === "function") {
                boxesPalette.remove(protoBlock, boxName);
            }
            delete protoBlockDict[key];
            blockRemoved = true;
        }

        if (blockRemoved && boxesPalette && this.activePalette === "boxes") {
            this.updatePalettes("boxes");
        }
    }
}

// Kind of a model, but it only keeps a list of SVGs
class PaletteModel {
    constructor(palette, palettes, name) {
        this.palette = palette;
        this.palettes = palettes;
        this.activity = palettes.activity;
        this.name = name;
        this.blocks = [];
    }

    update() {
        this.blocks = [];
        for (const blk in this.palette.protoList) {
            const block = this.palette.protoList[blk];
            // Don't show hidden blocks on the menus
            // But we still make them.
            // if (block.hidden) {
            //     continue;
            // }

            // Create a proto block for each palette entry.
            this.blocks.push(this.makeBlockInfo(blk, block, block.name, block.name));
        }
    }

    makeBlockInfo(blk, block, blkname, modname) {
        let arg;
        switch (blkname) {
            // Use the name of the action in the label
            case "storein":
                modname = "store in " + block.defaults[0];
                arg = block.defaults[0];
                break;
            case "storein2":
                modname = "store in2 " + block.staticLabels[0];
                arg = block.staticLabels[0];
                break;
            case "box":
                modname = block.defaults[0];
                arg = block.defaults[0];
                break;
            case "namedbox":
                if (block.defaults[0] === undefined) {
                    modname = "namedbox";
                    arg = _("box");
                } else {
                    modname = block.defaults[0];
                    arg = block.defaults[0];
                }
                break;
            case "namedarg":
                if (block.defaults[0] === undefined) {
                    modname = "namedarg";
                    arg = "1";
                } else {
                    modname = block.defaults[0];
                    arg = block.defaults[0];
                }
                break;
            case "nameddo":
                if (block.defaults[0] === undefined) {
                    modname = "nameddo";
                    arg = _("action");
                } else {
                    modname = block.defaults[0];
                    arg = block.defaults[0];
                }
                break;
            case "nameddoArg":
                if (block.defaults[0] === undefined) {
                    modname = "nameddoArg";
                    arg = _("action");
                } else {
                    modname = block.defaults[0];
                    arg = block.defaults[0];
                }
                break;
            case "namedcalc":
                if (block.defaults[0] === undefined) {
                    modname = "namedcalc";
                    arg = _("action");
                } else {
                    modname = block.defaults[0];
                    arg = block.defaults[0];
                }
                break;
            case "namedcalcArg":
                if (block.defaults[0] === undefined) {
                    modname = "namedcalcArg";
                    arg = _("action");
                } else {
                    modname = block.defaults[0];
                    arg = block.defaults[0];
                }
                break;
        }

        const protoBlock = this.activity.blocks.protoBlockDict[blkname];

        if (protoBlock === null) {
            return;
        }

        let label = "";
        switch (protoBlock.name) {
            case "grid":
                label = _("Grid").toLowerCase();
                break;
            case "turtlekey":
                label = _("pen size");
                break;
            case "text":
                label = _("text");
                break;
            case "drumname":
                label = _("drum");
                break;
            case "effectsname":
                label = _("effect");
                break;
            case "solfege":
                label = i18nSolfege("sol");
                break;
            case "eastindiansolfege":
                label = _("sargam");
                break;
            case "scaledegree2":
                label = _("scale degree");
                break;
            case "modename":
                label = _("mode name");
                break;
            case "invertmode":
                label = _("invert mode");
                break;
            case "voicename":
                label = _("voice name");
                break;
            case "customNote":
                label = _("custom pitch");
                break;
            case "temperamentname":
                //TRANS: https://en.wikipedia.org/wiki/Musical_temperament
                label = _("temperament");
                break;
            case "accidentalname":
                //TRANS: accidental refers to sharps, flats, etc.
                label = _("accidental");
                break;
            case "notename":
                label = "G";
                break;
            case "intervalname":
                label = _("interval name");
                break;
            case "boolean":
                label = _("true");
                break;
            case "number":
                label = NUMBERBLOCKDEFAULT.toString();
                break;
            case "less":
            case "greater":
            case "equal":
                // Label should be inside _() when defined.
                label = protoBlock.staticLabels[0];
                break;
            case "namedarg":
                label = "arg " + arg;
                break;
            case "outputtools":
                label = _("pitch converter");
                break;
            default:
                if (blkname !== modname) {
                    // Override label for do, storein, box, and namedarg
                    if (blkname === "storein" && block.defaults[0] === _("box")) {
                        label = _("store in");
                    } else if (blkname === "storein2") {
                        if (block.staticLabels[0] === _("store in box")) {
                            label = _("store in box");
                        } else {
                            label = `${_("store in")} ${block.staticLabels[0]}`;
                        }
                    } else {
                        label = _(block.defaults[0]);
                    }
                } else if (protoBlock.staticLabels.length > 0) {
                    label = protoBlock.staticLabels[0];
                    if (label === "") {
                        if (blkname === "loadFile") {
                            label = _("open file");
                        } else {
                            label = blkname;
                        }
                    }
                } else {
                    label = blkname;
                }
        }

        if (
            [
                "do",
                "nameddo",
                "namedbox",
                "namedcalc",
                "doArg",
                "calcArg",
                "nameddoArg",
                "namedcalcArg"
            ].indexOf(protoBlock.name) !== -1 &&
            label !== null &&
            label !== undefined
        ) {
            if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                label = label.slice(0, STRINGLEN) + "...";
            }
        }

        // Don't display the label on image blocks.
        if (protoBlock.image) {
            label = "";
        }

        const saveScale = protoBlock.scale;
        protoBlock.scale = DEFAULTBLOCKSCALE;

        // Finally, the SVGs!
        let svg;
        let artwork;
        let docks;
        let height;
        switch (protoBlock.name) {
            case "namedbox":
            case "namedarg":
                // So the label will fit...
                svg = new SVG();
                svg.setScale(protoBlock.scale);
                svg.setExpand(60, 0, 0, 0);
                svg.setOutie(true);
                artwork = svg.basicBox();
                docks = svg.docks;
                height = svg.getHeight();
                break;
            case "nameddo":
                // So the label will fit...
                svg = new SVG();
                svg.setScale(protoBlock.scale);
                svg.setExpand(60, 0, 0, 0);
                artwork = svg.basicBlock();
                docks = svg.docks;
                height = svg.getHeight();
                break;
            default:
                // eslint-disable-next-line no-case-declarations
                const obj = protoBlock.generator();
                artwork = obj[0];
                docks = obj[1];
                height = obj[3];
                break;
        }

        protoBlock.scale = saveScale;

        if (protoBlock.disabled) {
            artwork = artwork
                .replace(/fill_color/g, DISABLEDFILLCOLOR)
                .replace(/stroke_color/g, DISABLEDSTROKECOLOR)
                .replace(/block_text_color/g, platformColor.blockText)
                .replace("block_label", safeSVG(label));
        } else {
            artwork = artwork
                .replace(/fill_color/g, PALETTEFILLCOLORS[protoBlock.palette.name])
                .replace(/stroke_color/g, PALETTESTROKECOLORS[protoBlock.palette.name])
                .replace(/block_text_color/g, platformColor.blockText)
                .replace("block_label", safeSVG(label));
        }

        for (let i = 0; i <= protoBlock.args; i++) {
            artwork = artwork.replace("arg_label_" + i, protoBlock.staticLabels[i] || "");
        }

        return {
            blk,
            blkname,
            modname,
            height: STANDARDBLOCKHEIGHT,
            actualHeight: height,
            label,
            artwork,
            artwork64: "data:image/svg+xml;base64," + window.btoa(base64Encode(artwork)),
            docks,
            image: block.image,
            scale: block.scale,
            palettename: this.palette.name,
            hidden: block.hidden,
            protoblock: block
        };
    }
}

// Define objects for individual palettes.
class Palette {
    constructor(palettes, name) {
        this.palettes = palettes;
        this.activity = palettes.activity;
        this.name = name;
        this.model = new PaletteModel(this, palettes, name);
        this.visible = false;
        this.menuContainer = null;
        this.protoList = [];
        this.protoContainers = {};
        this.protoHeights = {};
        this.background = null;
        this.size = 0;
        this.columns = 0;
        this.draggingProtoBlock = false;
        this.mouseHandled = false;
        this.upButton = null;
        this.downButton = null;
        this.fadedUpButton = null;
        this.fadedDownButton = null;
        this.count = 0;
        this._outsideClickListener = null;
        this._paletteImageMap = null;
    }

    _getPaletteImageForBlockName(blkname) {
        if (!this._paletteImageMap) {
            this._paletteImageMap = buildPaletteImageMap();
        }
        return this._paletteImageMap[blkname] || null;
    }

    hide() {
        this.hideMenu();
    }

    show() {
        this.showMenu(true);
    }

    hideMenu() {
        this.palettes._cancelPlacement?.();
        docById("palette").childNodes[0].style.borderRight =
            `1px solid ${platformColor.selectorSelected}`;
        if (this._outsideClickListener) {
            document.removeEventListener("click", this._outsideClickListener);
            this._outsideClickListener = null;
        }
        this._hideMenuItems();
    }

    /**
     * Vertical scroll offset of the open block list, negative when scrolled
     * down. Kept in the sign convention of the pre-HTML palette so the
     * keyboard controller's Home handler (which passes -scrollDiff) still
     * scrolls back to the top.
     * @returns {number}
     */
    get scrollDiff() {
        const items = docById("PaletteBody_items");
        return items ? -items.scrollTop : 0;
    }

    /**
     * Scroll the open block list. A positive direction moves the list down
     * (revealing blocks above), a negative one moves it up.
     * @param {number} direction - signed pixel amount
     * @param {number} scrollSpeed - multiplier
     * @returns {void}
     */
    scrollEvent(direction, scrollSpeed) {
        const items = docById("PaletteBody_items");
        if (!items) {
            return;
        }
        items.scrollTop -= direction * scrollSpeed;
    }

    showMenu(createHeader) {
        const palDiv = docById("palette");
        palDiv.childNodes[0].style.borderRight = "0";
        const existingPalBody = docById("PaletteBody");
        if (existingPalBody) {
            existingPalBody.remove();
        }
        const palBody = document.createElement("table");
        palBody.id = "PaletteBody";
        const palBodyHeight = window.innerHeight - this.palettes.top - this.palettes.cellSize - 26;

        const thead = document.createElement("thead");
        thead.style.boxSizing = "border-box";
        thead.style.padding = "8px";

        const tbody = document.createElement("tbody");
        tbody.id = "PaletteBody_items";
        tbody.className = "PalScrol";
        tbody.style.boxSizing = "border-box";
        tbody.style.padding = "8px";
        tbody.style.display = "block";
        tbody.classList.add("mb-w-full");
        tbody.style.height = "auto";
        tbody.style.maxHeight = `${palBodyHeight}px`;
        tbody.style.overflow = "auto";
        tbody.style.overflowX = "hidden";

        palBody.appendChild(thead);
        palBody.appendChild(tbody);

        palBody.style.minWidth = "180px";
        palBody.style.background = platformColor.paletteBackground;
        palBody.style.float = "left";
        palBody.style.position = "fixed";
        palBody.style.left = `${palDiv.offsetLeft + palDiv.children[0].offsetWidth}px`;
        palBody.style.top = `${palDiv.offsetTop}px`;
        palBody.style.zIndex = palDiv.style.zIndex;
        palBody.style.border = `1px solid ${platformColor.selectorSelected}`;

        palDiv.parentNode.appendChild(palBody);

        this.menuContainer = palBody;

        if (createHeader) {
            const headerTable = thead.insertRow ? thead : this.menuContainer.children[0];
            const headerRow = headerTable.insertRow();
            headerRow.style.backgroundColor = platformColor.paletteLabelBackground;
            const headerCell = document.createElement("td");
            headerCell.style.cssText =
                "width: 100%; height: 42px; box-sizing: border-box; display: flex; flex-direction: row; align-items: center; justify-content: space-between;";
            headerCell.style.padding = "8px";
            headerRow.appendChild(headerCell);

            const labelImg = makePaletteIcons(
                PALETTEICONS[this.name],
                this.palettes.cellSize,
                this.palettes.cellSize
            );
            labelImg.style.borderRadius = "4px";
            labelImg.style.padding = "2px";
            labelImg.style.backgroundColor = platformColor.paletteBackground;
            headerCell.appendChild(labelImg);

            const label = document.createElement("span");
            label.textContent = toTitleCase(_(this.name));
            label.style.fontWeight = "bold";
            label.style.color = platformColor.textColor;
            headerCell.appendChild(label);

            const closeDownImg = document.createElement("span");
            closeDownImg.style.height = `${this.palettes.cellSize}px`;
            const closeImg = makePaletteIcons(
                CLOSEICON.replace("fill_color", platformColor.selectorSelected),
                this.palettes.cellSize,
                this.palettes.cellSize
            );
            // This icon is functional (closes the menu), not decorative,
            // so override the default presentational/empty-alt markup
            // applied in makePaletteIcons with a real accessible name.
            closeImg.removeAttribute("role");
            closeImg.alt = _("Close");
            closeImg.setAttribute("role", "button");
            closeImg.tabIndex = 0;
            closeImg.onclick = () => this.hideMenu();
            makeKeyboardAccessible(closeImg, _("Close"));
            closeImg.onmouseover = () => (document.body.style.cursor = "pointer");
            closeImg.onmouseleave = () => (document.body.style.cursor = "default");
            closeDownImg.appendChild(closeImg);
            headerCell.appendChild(closeDownImg);
        }

        this._showMenuItems();
        if (this.palettes.mobile) {
            return;
        }
        const paletteItems = docById("PaletteBody_items");
        if (paletteItems) {
            const height = `calc(100vh - ${paletteItems.getBoundingClientRect().top}px)`;
            paletteItems.style.height = height;
            paletteItems.style.maxHeight = height;
        }

        // Close palette menu on outside click.
        // Only one menu is open at a time, so drop the listener of every
        // palette, not just this one. Otherwise the menu that was open before
        // still listens, and the click that opened this one closes it again.
        for (const name in this.palettes.dict) {
            const palette = this.palettes.dict[name];
            if (palette && palette._outsideClickListener) {
                document.removeEventListener("click", palette._outsideClickListener);
                palette._outsideClickListener = null;
            }
        }

        this._outsideClickListener = event => {
            if (this.menuContainer && this.menuContainer.contains(event.target)) {
                return;
            }

            this.hideMenu();
            document.removeEventListener("click", this._outsideClickListener);
            this._outsideClickListener = null;
        };
        // Delay attachment to avoid capturing the opening click
        setTimeout(() => {
            document.addEventListener("click", this._outsideClickListener);
        }, 0);
    }

    _hideMenuItems() {
        if (this.name === "search" && this.activity.hideSearchWidget !== null) {
            this.activity.hideSearchWidget(true);
        }
        const palBody = docById("PaletteBody");
        if (palBody) {
            palBody.remove();
        }
    }

    _selectForPlacement(protoblk, preview, img) {
        const blocks = this.activity.blocks;
        const type = protoblk.dockTypes?.[0];
        if (!type || blocks.isLoading()) return false;
        const { canvas, stage, blocksContainer } = this.activity;
        const overlay = document.createElement("div");
        overlay.dataset.tapPlacement = "true";
        Object.assign(overlay.style, {
            position: "fixed",
            inset: "0",
            zIndex: "1100",
            pointerEvents: "none"
        });
        const previewLabel = _(preview.staticLabels?.[0] || preview.name || preview.blkname);
        const outline = img.style.outline;
        const row = img.closest("tr");
        const previousFocus = document.activeElement;
        const focusOrigin = previousFocus === document.body ? row : previousFocus;
        img.style.outline = "3px solid #2563eb";
        row?.setAttribute("aria-pressed", "true");
        const cancel = () => {
            const restoreFocus = overlay.contains(document.activeElement);
            overlay.remove();
            img.style.outline = outline;
            row?.removeAttribute("aria-pressed");
            document.removeEventListener("pointerdown", outside, true);
            document.removeEventListener("keydown", escape, true);
            window.removeEventListener("resize", cancel);
            window.removeEventListener("scroll", cancel, true);
            stage?.removeEventListener("drawend", refresh);
            this.palettes._cancelPlacement = null;
            if (restoreFocus && focusOrigin?.isConnected)
                focusOrigin.focus({ preventScroll: true });
        };
        const outside = event => {
            if (event.target !== canvas && !overlay.contains(event.target)) cancel();
        };
        const escape = event => {
            if (event.key !== "Escape") return;
            if (overlay.contains(event.target)) {
                event.preventDefault();
                event.stopPropagation();
            }
            cancel();
        };
        this.palettes._cancelPlacement = cancel;
        const render = () => {
            const hadFocus = overlay.contains(document.activeElement);
            overlay.replaceChildren();
            const rect = canvas.getBoundingClientRect();
            const controls = ["palette", "PaletteBody", "toolbars", "compactModeToggle"]
                .map(docById)
                .filter(Boolean)
                .map(panel => panel.getBoundingClientRect());
            const scale = blocks.blockScale / DEFAULTBLOCKSCALE;
            const screenScaleX = rect.width / canvas.width;
            const screenScaleY = rect.height / canvas.height;
            const acceptedRects = [];
            const anchorX = Number.isFinite(this.activity.stageX)
                ? rect.left + this.activity.stageX * screenScaleX
                : rect.left + rect.width / 2;
            const anchorY = Number.isFinite(this.activity.stageY)
                ? rect.top + this.activity.stageY * screenScaleY
                : rect.top + rect.height / 2;
            const placements = blocks.blockDragController
                .getEmptyDockTargets(type)
                .map(target => {
                    const block = blocks.blockList[target.targetBlock];
                    const dock = block.docks[target.connectionIndex];
                    const point = block.container.localToGlobal(
                        dock[0] - preview.docks[0][0] * scale,
                        dock[1] - preview.docks[0][1] * scale
                    );
                    const left = rect.left + point.x * screenScaleX;
                    const top = rect.top + point.y * screenScaleY;
                    return {
                        target,
                        block,
                        left,
                        top,
                        distance: (left - anchorX) ** 2 + (top - anchorY) ** 2
                    };
                })
                .filter(
                    ({ left, top }) =>
                        left >= rect.left &&
                        left < rect.right &&
                        top >= rect.top &&
                        top < rect.bottom
                )
                .sort((a, b) => a.distance - b.distance);
            for (const { target, block, left, top } of placements) {
                if (acceptedRects.length === 8) break;
                const button = document.createElement("button");
                button.type = "button";
                button.setAttribute(
                    "aria-label",
                    _("Place") +
                        " " +
                        previewLabel +
                        " — " +
                        _(block.protoblock?.staticLabels?.[0] || block.name)
                );
                Object.assign(button.style, {
                    position: "absolute",
                    left: left + "px",
                    top: top + "px",
                    minWidth: "64px",
                    minHeight: "48px",
                    padding: "4px",
                    border: "3px dashed #0f766e",
                    borderRadius: "10px",
                    background: "rgba(204, 251, 241, 0.85)",
                    cursor: "pointer",
                    pointerEvents: "auto",
                    touchAction: "manipulation"
                });
                const ghost = img.cloneNode();
                ghost.style.cssText = "display:block;opacity:0.55;pointer-events:none";
                button.appendChild(ghost);
                overlay.appendChild(button);
                const buttonRect = button.getBoundingClientRect();
                const intersects = other =>
                    buttonRect.left < other.right &&
                    buttonRect.right > other.left &&
                    buttonRect.top < other.bottom &&
                    buttonRect.bottom > other.top;
                if (
                    buttonRect.left < rect.left ||
                    buttonRect.right > rect.right ||
                    buttonRect.top < rect.top ||
                    buttonRect.bottom > rect.bottom ||
                    controls.some(intersects) ||
                    acceptedRects.some(intersects)
                ) {
                    button.remove();
                    continue;
                }
                acceptedRects.push(buttonRect);
                button.onclick = event => {
                    event.stopPropagation();
                    cancel();
                    if (blocks.isLoading()) {
                        this.activity.textMsg(_("Please wait for blocks to finish loading."));
                        return;
                    }
                    if (
                        !blocks.blockDragController
                            .getEmptyDockTargets(type, target.targetBlock)
                            .some(candidate => candidate.connectionIndex === target.connectionIndex)
                    ) {
                        this.activity.textMsg(_("The selected connection is no longer available."));
                        return;
                    }
                    this.hideMenu();
                    this._makeBlockFromProtoblock(
                        protoblk,
                        true,
                        preview.modname,
                        null,
                        0,
                        0,
                        newBlock => this._placeAtDock(newBlock, target)
                    );
                };
            }
            if (hadFocus) overlay.firstElementChild?.focus({ preventScroll: true });
        };
        const workspacePosition = () =>
            `${blocksContainer?.x},${blocksContainer?.y},${blocks.blockScale}`;
        let position = workspacePosition();
        const refresh = () => {
            const nextPosition = workspacePosition();
            if (position !== nextPosition) {
                position = nextPosition;
                render();
            }
        };

        document.body.appendChild(overlay);
        render();
        if (!overlay.childElementCount) {
            cancel();
            return false;
        }
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("keydown", escape, true);
        window.addEventListener("resize", cancel);
        window.addEventListener("scroll", cancel, true);
        stage?.addEventListener("drawend", refresh);
        overlay.firstElementChild.focus({ preventScroll: true });
        return true;
    }

    _placeAtDock(newBlock, target) {
        const blocks = this.activity.blocks;
        const source = blocks.blockList[newBlock];
        if (!source || source.trash) return;
        const valid = blocks.blockDragController.getEmptyDockTargets(
            source.docks[0][2],
            target.targetBlock
        );
        if (
            !valid.some(
                candidate =>
                    candidate.targetBlock === target.targetBlock &&
                    candidate.connectionIndex === target.connectionIndex
            )
        ) {
            this.activity.textMsg(_("The selected connection is no longer available."));
            return;
        }
        const destination = blocks.blockList[target.targetBlock];
        const dock = destination.docks[target.connectionIndex];
        const dx = destination.container.x + dock[0] - source.container.x - source.docks[0][0];
        const dy = destination.container.y + dock[1] - source.container.y - source.docks[0][1];
        blocks.moveStackRelative(newBlock, dx, dy);
        blocks.blockMoved(newBlock, false, { ...target, requireEmpty: true });
        blocks.checkBounds();
    }

    _showMenuItems() {
        this.model.update();
        const paletteList = docById("PaletteBody_items");

        const blocks = this.model.blocks;
        blocks.reverse();
        const protoListScope = [...this.protoList];
        if (last(blocks).blkname !== last(protoListScope).name) protoListScope.reverse();
        const fragment = document.createDocumentFragment();
        for (const blk in blocks) {
            const b = blocks[blk];

            if (b.hidden) {
                continue;
            }
            const itemRow = document.createElement("tr");
            itemRow.setAttribute("role", "button");
            itemRow.setAttribute("aria-label", _(b.name || b.blkname));
            itemRow.tabIndex = -1;

            const itemCell = document.createElement("td");
            itemRow.appendChild(itemCell);
            let img = makePaletteIcons(b.artwork);

            if (b.image) {
                const paletteImage = this._getPaletteImageForBlockName(b.blkname);
                if (paletteImage) {
                    img = makePaletteIcons(paletteImage);
                } else {
                    // or use the plugin image...
                    img = makePaletteIcons(this.activity.pluginsImages[b.blkname]);
                }
            }

            img.onmouseover = () => (document.body.style.cursor = "pointer");
            img.onmouseleave = () => (document.body.style.cursor = "default");

            // Image Drag initiates a browser defined drag, which needs to be stopped.
            img.ondragstart = () => false;

            const down = event => {
                if (event.button > 0 || (event.touches && event.touches.length !== 1)) return;
                this.palettes._cancelPlacement?.();
                const first = event.touches?.[0] || event;
                const touchId = event.touches ? first.identifier : null;
                const startX = first.pageX ?? first.clientX;
                const startY = first.pageY ?? first.clientY;
                let dragged = false;
                // (1) prepare to moving: make absolute and on top by z-index
                const posit = img.style.position;
                const zInd = img.style.zIndex;
                img.style.position = "absolute";
                img.style.zIndex = 1000;

                // move it out of any current parents directly into body
                // to make it positioned relative to the body
                document.body.appendChild(img);

                // Cache dimensions once to avoid forced layout on every mousemove
                const halfW = img.offsetWidth / 2;
                const halfH = img.offsetHeight / 2;

                // centers the img at (pageX, pageY) coordinates
                const moveAt = (pageX, pageY) => {
                    img.style.left = pageX - halfW + "px";
                    img.style.top = pageY - halfH + "px";
                };

                let rAFId = null;
                let ticking = false;
                let lastX, lastY;
                const onMouseMove = e => {
                    const point =
                        touchId === null
                            ? e
                            : Array.from(e.touches || []).find(
                                  touch => touch.identifier === touchId
                              );
                    if (!point) return;
                    e.preventDefault();
                    lastX = point.pageX ?? point.clientX;
                    lastY = point.pageY ?? point.clientY;
                    dragged ||= Math.hypot(lastX - startX, lastY - startY) > 8;
                    if (!ticking) {
                        ticking = true;
                        rAFId = window.requestAnimationFrame(() => {
                            moveAt(lastX, lastY);
                            ticking = false;
                        });
                    }
                };
                onMouseMove(event);

                if (touchId === null) {
                    document.addEventListener("mousemove", onMouseMove);
                } else {
                    document.addEventListener("touchmove", onMouseMove, { passive: false });
                }

                const that = this;
                let cancel;
                const up = (event, cancelled = false) => {
                    if (
                        touchId !== null &&
                        !Array.from(event.changedTouches || []).some(
                            touch => touch.identifier === touchId
                        )
                    )
                        return;
                    document.body.style.cursor = "default";
                    document.removeEventListener("mousemove", onMouseMove);
                    document.removeEventListener("touchmove", onMouseMove);
                    document.removeEventListener("mouseup", up);
                    document.removeEventListener("touchend", up);
                    document.removeEventListener("touchcancel", cancel);

                    if (rAFId) {
                        window.cancelAnimationFrame(rAFId);
                        rAFId = null;
                        ticking = false;
                        moveAt(lastX, lastY);
                    }

                    const x = parseInt(img.style.left, 10);
                    const y = parseInt(img.style.top, 10);

                    img.style.position = posit;
                    img.style.zIndex = zInd;
                    document.body.removeChild(img);
                    itemCell.appendChild(img);

                    if (cancelled) return;
                    if (
                        !dragged &&
                        document.body.classList.contains("compact-edit") &&
                        event.type === "touchend" &&
                        event.isTrusted &&
                        this._selectForPlacement(protoListScope[blk], b, img)
                    )
                        return;

                    // if (!x || !y) return;

                    that._makeBlockFromProtoblock(
                        protoListScope[blk],
                        true,
                        b.modname,
                        event,
                        (x || that.activity.blocksContainer.x + 100) -
                            that.activity.blocksContainer.x,
                        (y || that.activity.blocksContainer.y + 100) -
                            that.activity.blocksContainer.y
                    );
                };
                cancel = event => up(event, true);

                document.addEventListener("mouseup", up);
                document.addEventListener("touchend", up);
                document.addEventListener("touchcancel", cancel);
            };

            img.ontouchstart = down;
            img.onmousedown = down;

            itemCell.style.width = `${img.width}px`;
            itemCell.style.paddingRight = `${this.palettes.cellSize}px`;
            itemCell.appendChild(img);
            fragment.appendChild(itemRow);
        }

        paletteList.appendChild(fragment);

        if (this.palettes.mobile) {
            this.hide();
        }
    }

    setupGrabScroll(paletteList) {
        let posY, top;

        const mouseUpGrab = () => {
            // paletteList.onmousemove = null;
            document.body.style.cursor = "default";
        };

        const mouseMoveGrab = event => {
            const dy = event.clientY - posY;
            paletteList.scrollTop = top - dy;
            document.body.style.cursor = "grabbing";
        };

        const mouseDownGrab = event => {
            posY = event.clientY;
            top = paletteList.scrollTop;

            paletteList.onmousemove = mouseMoveGrab;
            paletteList.onmouseup = mouseUpGrab;
            paletteList.onmouseleave = mouseUpGrab;
        };

        paletteList.onmousedown = mouseDownGrab;
    }

    getInfo() {
        let returnString = this.name + " palette:";
        for (const thisBlock in this.protoList) {
            returnString += " " + this.protoList[thisBlock].name;
        }
        return returnString;
    }

    remove(protoblock, name) {
        // Remove the protoblock and its associated artwork container.
        const i = this.protoList.indexOf(protoblock);
        if (i !== -1) {
            this.protoList.splice(i, 1);
        }

        for (let i = 0; i < this.model.blocks.length; i++) {
            const modelBlock = this.model.blocks[i];
            if (modelBlock.protoblock !== undefined) {
                if (modelBlock.protoblock === protoblock) {
                    this.model.blocks.splice(i, 1);
                    break;
                }
                continue;
            }
            if (
                ["nameddo", "nameddoArg", "namedcalc", "namedcalcArg"].includes(
                    modelBlock.blkname
                ) &&
                modelBlock.modname === name
            ) {
                this.model.blocks.splice(i, 1);
                break;
            } else if (
                ["storein"].includes(modelBlock.blkname) &&
                modelBlock.modname === `${_("store in")} ${name}`
            ) {
                this.model.blocks.splice(i, 1);
                break;
            } else if (
                protoblock?.name === "storein2" &&
                modelBlock.blkname === "storein2" &&
                modelBlock.modname === `store in2 ${name}`
            ) {
                this.model.blocks.splice(i, 1);
                break;
            } else if (
                protoblock?.name === "namedbox" &&
                modelBlock.blkname === "namedbox" &&
                String(modelBlock.modname) === String(name)
            ) {
                this.model.blocks.splice(i, 1);
                break;
            }
        }
    }

    add(protoblock, top) {
        // Add a new palette entry to the end of the list (default) or
        // to the top.
        if (!this.protoList.includes(protoblock)) {
            if (top) this.protoList.push(protoblock);
            else this.protoList.push(protoblock);
        }
        return this;
    }

    makeBlockFromSearch(protoblk, blkname, callback) {
        this._makeBlockFromPalette(protoblk, blkname, callback);
        this.activity.hideSearchWidget();
    }

    _makeBlockFromPalette(protoblk, blkname, callback) {
        if (protoblk === null) {
            return;
        }

        let newBlk;
        let arg;
        switch (protoblk.name) {
            case "do":
                blkname = "do " + protoblk.defaults[0];
                newBlk = protoblk.name;
                arg = protoblk.defaults[0];
                break;
            case "storein":
                // Use the name of the box in the label
                blkname = "store in " + protoblk.defaults[0];
                newBlk = protoblk.name;
                arg = protoblk.defaults[0];
                break;
            case "storein2":
                // Use the name of the box in the label

                blkname = "store in2 " + protoblk.defaults[0];
                newBlk = protoblk.name;
                arg = protoblk.staticLabels[0];
                break;
            case "box":
                // Use the name of the box in the label
                blkname = protoblk.defaults[0];
                newBlk = protoblk.name;
                arg = protoblk.defaults[0];
                break;
            case "namedbox":
                // Use the name of the box in the label
                if (protoblk.defaults[0] === undefined) {
                    blkname = "namedbox";
                    arg = _("box");
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            case "namedarg":
                // Use the name of the arg in the label
                if (protoblk.defaults[0] === undefined) {
                    blkname = "namedarg";
                    arg = "1";
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            case "nameddo":
                // Use the name of the action in the label
                if (protoblk.defaults[0] === undefined) {
                    blkname = "nameddo";
                    arg = _("action");
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            case "nameddoArg":
                // Use the name of the action in the label
                if (protoblk.defaults[0] === undefined) {
                    blkname = "nameddoArg";
                    arg = _("action");
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            case "namedcalc":
                // Use the name of the action in the label
                if (protoblk.defaults[0] === undefined) {
                    blkname = "namedcalc";
                    arg = _("action");
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            case "namedcalcArg":
                // Use the name of the action in the label
                if (protoblk.defaults[0] === undefined) {
                    blkname = "namedcalcArg";
                    arg = _("action");
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            case "outputtools":
                if (protoblk.defaults[0] === undefined) {
                    blkname = "outputtools";
                    arg = "letter class";
                } else {
                    blkname = protoblk.defaults[0];
                    arg = protoblk.defaults[0];
                }
                newBlk = protoblk.name;
                break;
            default:
                if (blkname === "nameddo") {
                    arg = _("action");
                } else {
                    arg = "__NOARG__";
                }

                newBlk = blkname;
                break;
        }

        const lastBlock = this.activity.blocks.blockList.length;

        if (
            !["namedbox", "nameddo", "namedcalc", "nameddoArg", "namedcalcArg"].includes(
                protoblk.name
            ) &&
            blockIsMacro(this.activity, blkname)
        ) {
            if (this._makeBlockFromProtoblock(protoblk, true, blkname, null, 100, 100) === false) {
                // The macro was rejected, so no block exists at lastBlock.
                return null;
            }
            callback(lastBlock);
        } else if (
            !["namedbox", "nameddo", "namedcalc", "nameddoArg", "namedcalcArg"].includes(
                protoblk.name
            ) &&
            blkname in this.palettes.pluginMacros
        ) {
            if (this._makeBlockFromProtoblock(protoblk, true, blkname, null, 100, 100) === false) {
                // The plugin macro was rejected, so no block exists at lastBlock.
                return null;
            }
            callback(lastBlock);
            return lastBlock;
        } else {
            if (this.activity.blocks.isLoading?.()) {
                return null;
            }
            const newBlock = paletteBlockButtonPush(this.activity.blocks, newBlk, arg);
            callback(newBlock);
            return newBlock;
        }
    }

    _makeBlockFromProtoblock(protoblk, moved, blkname, event, saveX, saveY, onCreated = null) {
        // Prevent block creation from triggering a 'move' undo action
        // by clearing the palette block's drag start coordinates
        this.activity.blocks.dragStartX = undefined;
        this.activity.blocks.dragStartY = undefined;

        // Consume the request made by _activateCurrentNavItem, so a later mouse drag is unaffected.
        const placeByKeyboard = Boolean(this.palettes && this.palettes._keyboardPlaceRequested);
        if (this.palettes) {
            this.palettes._keyboardPlaceRequested = false;
        }

        const blocks = this.activity.blocks;
        const finishCreation = blockId => {
            if (blocks.actionHistory && !blocks.isUndoingOrRedoing) {
                blocks.actionHistory.push({ type: "restore", blockId });
                blocks.redoActionHistory = [];
            }
            if (onCreated) blocks.runAfterLoad(() => onCreated(blockId));
        };
        const __myCallback = newBlock => {
            if (onCreated) return;
            // Move the drag group under the cursor.
            this.activity.blocks.findDragGroup(newBlock);
            for (const blockId of this.activity.blocks.dragGroup) {
                this.activity.blocks.moveBlockRelative(blockId, saveX, saveY);
            }
            if (placeByKeyboard) {
                placeForKeyboard(newBlock);
            } else {
                // Dock with other blocks if needed
                this.activity.blocks.blockMoved(newBlock);
            }
            this.activity.blocks.checkBounds();
        };
        const placeForKeyboard = blk => {
            this.palettes._placeBlockForKeyboard(blk).catch(error => {
                if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                    ErrorHandler.recoverable(error, { operation: "keyboardPaletteBlockPlace" });
                }
            });
        };
        // A macro asked for while another load is running is only queued, so the stack found right
        // after the call is some other one. Wait for this load to finish, then find its own root,
        // and use that one root for everything done with the new stack.
        const withMacroRoot = (queued, loadToken, run) => {
            const blocks = this.activity.blocks;
            // Straight after loadNewBlocks() the new stack is the last block. Later, other blocks
            // may have been added, so use the block the loader says its load started at.
            const rootNow = firstBlock =>
                blocks.findTopBlock(
                    Number.isInteger(firstBlock) ? firstBlock : blocks.blockList.length - 1
                );
            if (!queued) {
                run(rootNow());
                return;
            }
            const stopWaiting = () => {
                pubsub.off("finishedLoading", onFinished);
                pubsub.off("loadFailed", onFailed);
            };
            const onFinished = data => {
                if (!data || data.token !== loadToken) return;
                stopWaiting();
                run(rootNow(data.firstBlock));
            };
            const onFailed = data => {
                if (data && data.token === loadToken) stopWaiting();
            };
            pubsub.on("finishedLoading", onFinished);
            pubsub.on("loadFailed", onFailed);
        };
        const initializeStatusMatrix = topBlk => {
            if (blkname !== "status") {
                return;
            }

            if (this.activity.logo.statusMatrix === null) {
                this.activity.logo.statusMatrix = new StatusMatrix();
            }

            this.activity.logo.statusFields = [];

            const saveStatus = this.activity.logo.inStatusMatrix;
            this.activity.logo.inStatusMatrix = true;

            const registerMonitors = blk => {
                if (blk === null || !(blk in this.activity.blocks.blockList)) {
                    return;
                }

                const block = this.activity.blocks.blockList[blk];

                if (block.name === "print") {
                    const arg = block.connections[1];
                    if (arg !== null && arg in this.activity.blocks.blockList) {
                        try {
                            this.activity.logo.parseArg(this.activity.logo, 0, arg);
                        } catch (e) {
                            // turtle not yet initialized; skip field registration
                        }
                    }
                }

                if (block.name === "status") {
                    for (let i = 1; i < block.connections.length; i++) {
                        const child = block.connections[i];
                        if (child === null || !(child in this.activity.blocks.blockList)) {
                            continue;
                        }

                        const childBlock = this.activity.blocks.blockList[child];
                        if (childBlock.name === "hidden") {
                            registerMonitors(childBlock.connections[1]);
                        } else if (childBlock.name !== "hiddennoflow") {
                            registerMonitors(child);
                        }
                    }

                    return;
                }

                if (
                    block.connections.length > 2 &&
                    block.connections[block.connections.length - 1] !== null
                ) {
                    registerMonitors(block.connections[block.connections.length - 1]);
                }
            };

            registerMonitors(topBlk);
            this.activity.logo.inStatusMatrix = saveStatus;

            const seen = new Set();
            this.activity.logo.statusFields = this.activity.logo.statusFields.filter(
                ([fieldBlk, fieldName]) => {
                    const key = fieldBlk + ":" + fieldName;
                    if (seen.has(key)) {
                        return false;
                    }

                    seen.add(key);
                    return true;
                }
            );

            this.activity.logo.statusMatrix.init(this.activity);
            this.activity.logo.inStatusMatrix = false;
            this.activity.logo.statusMatrix.updateAll();
        };

        if (moved) {
            moved = false;
            this.draggingProtoBlock = false;

            let macroExpansion = null;

            if (protoblk.name === "status") {
                // Check if a status block already exists
                for (let blk = 0; blk < this.activity.blocks.blockList.length; blk++) {
                    const block = this.activity.blocks.blockList[blk];
                    if (block?.name === "status" && !block.trash) {
                        return;
                    }
                }
                macroExpansion = getMacroExpansion(this.activity, blkname, saveX, saveY);
            } else if (
                !["namedbox", "nameddo", "namedcalc", "nameddoArg", "namedcalcArg"].includes(
                    protoblk.name
                )
            ) {
                macroExpansion = getMacroExpansion(this.activity, blkname, saveX, saveY);
                if (macroExpansion === null) {
                    // Maybe it is a plugin macro?
                    if (blkname in this.palettes.pluginMacros) {
                        macroExpansion = this.palettes.getPluginMacroExpansion(
                            blkname,
                            saveX,
                            saveY
                        );
                        if (macroExpansion === null && this.name !== "myblocks") {
                            // The plugin macro data was rejected. Stop here: falling
                            // through reaches _makeBlockFromPalette, which sees the
                            // name in pluginMacros and calls back into this method,
                            // forever. Report the rejection to the caller. On the
                            // My Blocks palette, fall through to the saved macro.
                            return false;
                        }
                    }
                }
            }

            if (macroExpansion !== null) {
                const queued = Boolean(this.activity.blocks._loadInProgress);
                const loadToken = this.activity.blocks.loadNewBlocks(macroExpansion);
                withMacroRoot(queued, loadToken, topBlk => {
                    // Ensure that the newly created block is not under
                    // the palette.
                    if (
                        !placeByKeyboard &&
                        this.activity.blocks.blockList[topBlk].container.x <
                            this.activity.palettes.paletteWidth * 2
                    ) {
                        this.activity.blocks.moveBlock(
                            topBlk,
                            this.activity.palettes.paletteWidth * 2,
                            this.activity.blocks.blockList[topBlk].container.y
                        );
                    }
                    if (placeByKeyboard) {
                        placeForKeyboard(topBlk);
                    }

                    initializeStatusMatrix(topBlk);

                    finishCreation(topBlk);
                });
            } else if (this.name === "myblocks") {
                // If we are on the myblocks palette, it is a macro.
                const macroName = blkname.replace("macro_", "");

                // We need to copy the macro data so it is not overwritten.
                const obj = [];
                for (let b = 0; b < this.activity.macroDict[macroName].length; b++) {
                    const valueEntry = this.activity.macroDict[macroName][b][1];
                    let newValue = [];
                    if (typeof valueEntry === "string") {
                        newValue = valueEntry;
                    } else if (typeof valueEntry[1] === "string") {
                        if (valueEntry[0] === "number") {
                            newValue = [valueEntry[0], Number(valueEntry[1])];
                        } else {
                            newValue = [valueEntry[0], valueEntry[1]];
                        }
                    } else if (typeof valueEntry[1] === "number") {
                        if (valueEntry[0] === "number") {
                            newValue = [valueEntry[0], valueEntry[1]];
                        } else {
                            newValue = [valueEntry[0], valueEntry[1].toString()];
                        }
                    } else {
                        if (valueEntry[0] === "number") {
                            newValue = [valueEntry[0], Number(valueEntry[1]["value"])];
                        } else {
                            newValue = [valueEntry[0], { value: valueEntry[1]["value"] }];
                        }
                    }

                    const entry = [
                        this.activity.macroDict[macroName][b][0],
                        newValue,
                        this.activity.macroDict[macroName][b][2],
                        this.activity.macroDict[macroName][b][3],
                        this.activity.macroDict[macroName][b][4]
                    ];
                    obj.push(entry);
                }

                // Set the position of the top block in the stack
                // before loading.
                obj[0][2] = saveX;
                obj[0][3] = saveY;
                const queued = Boolean(this.activity.blocks._loadInProgress);
                const loadToken = this.activity.blocks.loadNewBlocks(obj);

                withMacroRoot(queued, loadToken, topBlk => {
                    // Ensure that the newly created block is not under
                    // the palette.
                    if (
                        !placeByKeyboard &&
                        this.activity.blocks.blockList[topBlk].container.x <
                            this.activity.palettes.paletteWidth * 2
                    ) {
                        this.activity.blocks.moveBlock(
                            topBlk,
                            this.activity.palettes.paletteWidth * 2,
                            this.activity.blocks.blockList[topBlk].container.y
                        );
                    }
                    if (placeByKeyboard) {
                        placeForKeyboard(topBlk);
                    }
                    // Ensure collapse state of new stack is set properly. If the user has already
                    // collapsed or expanded it by then, leave their choice alone.
                    const newStack = this.activity.blocks.blockList[topBlk];
                    const collapsedAtStart = newStack.collapsed;
                    setTimeout(() => {
                        if (!newStack.trash && newStack.collapsed === collapsedAtStart) {
                            newStack.collapseToggle();
                        }
                    }, 500);

                    finishCreation(topBlk);
                });
            } else {
                if (blocks.isLoading?.()) return;
                const newBlock = this._makeBlockFromPalette(protoblk, blkname, __myCallback);
                // Ensure that the newly created block is not under
                // the palette.
                if (
                    !placeByKeyboard &&
                    this.activity.blocks.blockList[newBlock].container.x <
                        this.activity.palettes.paletteWidth * 2
                ) {
                    this.activity.blocks.moveBlock(
                        newBlock,
                        this.activity.palettes.paletteWidth * 2,
                        this.activity.blocks.blockList[newBlock].container.y
                    );
                }

                finishCreation(newBlock);
            }
        }
    }
}

const initPalettes = async palettes => {
    // Instantiate the palettes object on first load.

    for (let i = 0; i < BUILTINPALETTES.length; i++) {
        palettes.add(BUILTINPALETTES[i]);
    }

    palettes.init_selectors();
    palettes.makePalettes(0);

    palettes.show();
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = { Palettes, initPalettes };
}
