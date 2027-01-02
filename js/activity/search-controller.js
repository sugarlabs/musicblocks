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

/* global _, $j, docByClass, STANDARDBLOCKHEIGHT, announceToScreenReader */

/* exported setupSearchController, SearchController */

class SearchController {
    constructor(activity, searchUI) {
        this.activity = activity;
        this.searchUI = searchUI || activity.searchUI || null;

        this.searchSuggestions = [];
        this._searchCache = Object.create(null);
        this._searchCloseListener = null;
        this._searchEscapeListener = null;
        this.isHelpfulSearchWidgetOn = false;
        this.searchBlockPosition = [100, 100];
        this.deprecatedBlockNames = [];
        this.helpfulSearchDiv = null;
    }

    /**
     * Builds the block list used for search bar autocompletion.
     * Reads from activity.blocks.protoBlockDict and populates
     * searchSuggestions and deprecatedBlockNames.
     */
    prepSearchWidget() {
        this.searchBlockPosition = [100, 100];
        this.searchSuggestions = [];
        this._searchCache = Object.create(null);
        this.deprecatedBlockNames = [];

        const activity = this.activity;
        if (!activity.blocks || !activity.blocks.protoBlockDict) {
            console.debug("prepSearchWidget: blocks not yet initialized, skipping");
            return;
        }

        for (const i in activity.blocks.protoBlockDict) {
            const block = activity.blocks.protoBlockDict[i];
            const blockLabel = block.staticLabels.join(" ");
            const artwork = block.palette.model.makeBlockInfo(0, block, block.name, block.name)[
                "artwork64"
            ];
            if (blockLabel || block.extraSearchTerms !== undefined) {
                if (block.deprecated) {
                    this.deprecatedBlockNames.push(blockLabel);
                } else {
                    // staticLabels holds the block name followed by its
                    // argument names; show them apart so results stay short.
                    // A box named with a number gets the number itself as its
                    // label, so turn each label into a string before trimming.
                    const argLabels = block.staticLabels
                        .slice(1)
                        .map(argLabel => String(argLabel ?? "").trim())
                        .filter(argLabel => argLabel.length > 0)
                        .join(", ");
                    let label = String(block.staticLabels[0] ?? "").trim();
                    if (label.length === 0) {
                        label = _(block.name);
                        switch (block.name) {
                            case "scaledegree2":
                                label = _("scale degree");
                                break;
                            case "voicename":
                                label = _("voice name");
                                break;
                            case "invertmode":
                                label = _("invert mode");
                                break;
                            case "outputtools":
                                label = _("output tools");
                                break;
                            case "customNote":
                                label = _("custom note");
                                break;
                            case "accidentalname":
                                label = _("accidental name");
                                break;
                            case "eastindiansolfege":
                                label = _("east indian solfege");
                                break;
                            case "notename":
                                label = _("note name");
                                break;
                            case "temperamentname":
                                label = _("temperament name");
                                break;
                            case "modename":
                                label = _("mode name");
                                break;
                            case "chordname":
                                label = _("chord name");
                                break;
                            case "intervalname":
                                label = _("interval name");
                                break;
                            case "filtertype":
                                label = _("filter type");
                                break;
                            case "oscillatortype":
                                label = _("oscillator type");
                                break;
                            case "audiofile":
                                label = _("audio file");
                                break;
                            case "noisename":
                                label = _("noise name");
                                break;
                            case "drumname":
                                label = _("drum name");
                                break;
                            case "effectsname":
                                label = _("effects name");
                                break;
                            case "wrapmode":
                                label = _("wrap mode");
                                break;
                            case "turtlekey":
                                label = _("turtle key");
                                break;
                            case "loadFile":
                                label = _("load file");
                                break;
                        }
                    }

                    const searchTerms = [];
                    if (label && label.length > 0) {
                        searchTerms.push(label.toLowerCase());
                    }
                    if (block.extraSearchTerms && Array.isArray(block.extraSearchTerms)) {
                        for (let j = 0; j < block.extraSearchTerms.length; j++) {
                            const term = block.extraSearchTerms[j];
                            if (typeof term === "string" && term.length > 0) {
                                searchTerms.push(term.toLowerCase());
                            }
                        }
                    }
                    if (argLabels.length > 0) {
                        searchTerms.push(argLabels.toLowerCase());
                    }

                    this.searchSuggestions.push({
                        label: label,
                        argLabels: argLabels,
                        value: block.name,
                        specialDict: block,
                        artwork: artwork,
                        searchTerms: searchTerms
                    });
                }
            }
        }

        this.searchSuggestions = this.searchSuggestions.reverse();
    }

    /**
     * Ranks how well a suggestion matches a search term; lower is better.
     * Matches in the block name beat matches in extra search terms or
     * argument names, and exact and prefix matches beat the rest.
     * @param {object} item - A searchSuggestions entry.
     * @param {string} term - Lowercased, trimmed search term.
     * @returns {number} 0-4 for a match, -1 for no match.
     */
    _matchRank(item, term) {
        const label = typeof item.label === "string" ? item.label.toLowerCase() : "";
        if (label === term) return 0;
        if (label.startsWith(term)) return 1;
        if (label.split(/\s+/).some(word => word.startsWith(term))) return 2;
        if (label.indexOf(term) !== -1) return 3;
        if (
            Array.isArray(item.searchTerms) &&
            item.searchTerms.some(t => t && t.indexOf(term) !== -1)
        ) {
            return 4;
        }
        return -1;
    }

    /**
     * Filters searchSuggestions against a query term, best matches first.
     * Returns matching items, respecting the result cache.
     * @param {string} term - Lowercased, trimmed search term.
     * @returns {Array}
     */
    filterSuggestions(term) {
        if (this._searchCache[term] !== undefined) {
            return this._searchCache[term];
        }

        let results;
        if (!term || term.length === 0) {
            results = this.searchSuggestions.slice();
        } else {
            results = this.searchSuggestions
                .map(item => ({ item, rank: this._matchRank(item, term) }))
                .filter(entry => entry.rank !== -1)
                .sort((a, b) => a.rank - b.rank)
                .map(entry => entry.item);
        }

        this._searchCache[term] = results;
        return results;
    }

    /**
     * Hides the main search widget.
     */
    hideSearchWidget() {
        const obj = docByClass("ui-menu");
        if (obj.length > 0) {
            obj[0].style.visibility = "hidden";
        }

        if (this._searchCloseListener) {
            this.activity.removeEventListener(document, "mousedown", this._searchCloseListener);
            this._searchCloseListener = null;
        }

        if (this._searchEscapeListener) {
            this.activity.removeEventListener(document, "keydown", this._searchEscapeListener);
            this._searchEscapeListener = null;
        }

        this.activity.searchWidget.style.visibility = "hidden";
        this.activity.searchWidget.idInput_custom = "";
        this._hideSearchDragHandle();
        const closeButton = document.getElementById("searchCloseButton");
        if (closeButton) {
            closeButton.style.display = "none";
        }
    }

    /**
     * Shows or toggles the main search widget.
     */
    showSearchWidget() {
        const activity = this.activity;
        activity.searchWidget.style.zIndex = 1001;
        activity.searchWidget.style.border = "2px solid lightblue";
        if (this.helpfulSearchDiv) {
            this._hideHelpfulSearchWidget();
        }
        if (activity.searchWidget.style.visibility === "visible") {
            this.hideSearchWidget();
        } else {
            const obj = docByClass("ui-menu");
            if (obj.length > 0) {
                obj[0].style.visibility = "visible";
            }

            if (activity.searchWidget) {
                activity.searchWidget.value = null;
                activity.searchWidget.style.visibility = "visible";
                const searchPos = activity.palettes.getSearchPos();
                activity.searchWidget.style.left = searchPos.x + "px";
                activity.searchWidget.style.top = searchPos.y + "px";
                this._addSearchDragHandle();
                this._addSearchCloseButton();
            }

            this.searchBlockPosition = [100, 100];
            this.prepSearchWidget();

            const that = this;
            const closeListener = e => {
                const searchEl = document.getElementById("search");
                const menuEl = document.getElementById("ui-id-1");
                const dragHandleEl = document.getElementById("searchDragHandle");
                const paletteRowEl = document.querySelector("#palette tbody tr");
                const closeButtonEl = document.getElementById("searchCloseButton");

                if (
                    (searchEl && (e.target === searchEl || searchEl.contains(e.target))) ||
                    (dragHandleEl &&
                        (e.target === dragHandleEl || dragHandleEl.contains(e.target))) ||
                    (closeButtonEl &&
                        (e.target === closeButtonEl || closeButtonEl.contains(e.target))) ||
                    (menuEl &&
                        menuEl.style.display !== "none" &&
                        (e.target === menuEl || menuEl.contains(e.target))) ||
                    (paletteRowEl && paletteRowEl.contains(e.target))
                ) {
                    // do nothing when clicked inside search input, menu, drag handle, or palette row
                } else {
                    that.hideSearchWidget();
                }
            };

            this._searchCloseListener = closeListener;
            activity.addEventListener(document, "mousedown", closeListener);

            const escapeListener = event => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    this.hideSearchWidget();
                }
            };

            this._searchEscapeListener = escapeListener;
            activity.addEventListener(document, "keydown", escapeListener);

            activity.searchWidget.focus();
            this.doSearch();
            this._positionSearchDragHandle();
        }
    }

    /**
     * Sets up jQuery autocomplete on the main search input and executes a search.
     */
    doSearch() {
        const activity = this.activity;
        if (!activity.searchWidget) {
            console.debug("doSearch: searchWidget not yet initialized, skipping");
            return;
        }

        const $j = window.jQuery;
        if (this.searchSuggestions.length === 0) {
            this.prepSearchWidget();
        }

        const that = this;
        const $search = $j("#search");

        if (!$search.data("autocomplete-init")) {
            $search.autocomplete({
                source: (request, response) => {
                    const term = (request.term || "").toLowerCase().trim();
                    response(
                        that.searchUI.wrapEmptySearchResults(
                            term,
                            that.filterSuggestions(term),
                            request.term
                        )
                    );
                },
                delay: 400,
                appendTo: "body",
                select: (event, ui) => {
                    event.preventDefault();
                    if (that.searchUI.isEmptySearchResult(ui.item)) {
                        return false;
                    }
                    activity.searchWidget.value = ui.item.label;
                    activity.searchWidget.idInput_custom = ui.item.value;
                    activity.searchWidget.protoblk = ui.item.specialDict;
                    that.doSearch();
                    if (event.key === "Enter") activity.searchWidget.style.visibility = "visible";
                },
                focus: event => {
                    event.preventDefault();
                }
            });

            // Anchor the dropdown to the search input now that the widget
            // exists — see window.fixSearchAutocompletePosition in
            // js/utils/jquery-setup.js (issue #8069).
            if (typeof window.fixSearchAutocompletePosition === "function") {
                window.fixSearchAutocompletePosition();
            }

            const instance = $search.autocomplete("instance");
            if (instance) {
                instance._renderItem = (ul, item) => {
                    if (that.searchUI.isEmptySearchResult(item)) {
                        return that.searchUI.renderEmptySearchItem($j, ul, item);
                    }
                    const li = $j("<li></li>");

                    const img = document.createElement("img");
                    img.src = item.artwork || "";
                    img.height = 20;
                    img.style.cursor = "grab";

                    // Drag-and-drop: mirrors the palette drag pattern in
                    // palette.js _showMenuItems(). Keep both in sync.
                    img.ondragstart = () => false;

                    const down = event => {
                        event.stopPropagation();
                        event.stopImmediatePropagation();
                        event.preventDefault();

                        const posit = img.style.position;
                        const zInd = img.style.zIndex;
                        img.style.position = "absolute";
                        img.style.zIndex = 10000;

                        $j("#search").autocomplete("close");

                        document.body.appendChild(img);

                        const moveAt = (pageX, pageY) => {
                            img.style.left = pageX - img.offsetWidth / 2 + "px";
                            img.style.top = pageY - img.offsetHeight / 2 + "px";
                        };

                        let rAFId = null;
                        let ticking = false;
                        let lastX, lastY;
                        const onMouseMove = e => {
                            e.preventDefault();
                            if (e.type === "touchstart" || e.type === "touchmove") {
                                const touch = e.touches && e.touches[0];
                                if (touch) {
                                    lastX = touch.pageX !== undefined ? touch.pageX : touch.clientX;
                                    lastY = touch.pageY !== undefined ? touch.pageY : touch.clientY;
                                }
                            } else {
                                lastX = e.pageX;
                                lastY = e.pageY;
                            }
                            if (!ticking) {
                                ticking = true;
                                rAFId = window.requestAnimationFrame(() => {
                                    moveAt(lastX, lastY);
                                    ticking = false;
                                });
                            }
                        };
                        onMouseMove(event);

                        document.addEventListener("touchmove", onMouseMove, { passive: false });
                        document.addEventListener("mousemove", onMouseMove);

                        let cancel;
                        const up = (event, cancelled = false) => {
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
                            if (img.parentNode === document.body) {
                                document.body.removeChild(img);
                            }

                            if (cancelled) return;
                            if (isNaN(x) && isNaN(y)) return;

                            const protoblk = item.specialDict;
                            const paletteName = protoblk.palette.name;
                            const protoName = item.value;

                            activity.palettes.dict[paletteName].makeBlockFromSearch(
                                protoblk,
                                protoName,
                                newBlock => {
                                    activity.blocks.moveBlock(
                                        newBlock,
                                        (x || activity.blocksContainer.x + 100) -
                                            activity.blocksContainer.x,
                                        (y || activity.blocksContainer.y + 100) -
                                            activity.blocksContainer.y
                                    );
                                }
                            );
                        };
                        cancel = () => up(null, true);

                        document.addEventListener("mouseup", up, { once: true });
                        document.addEventListener("touchend", up, { once: true });
                        document.addEventListener("touchcancel", cancel, { once: true });
                    };

                    li[0].addEventListener("mousedown", down, true);
                    li[0].addEventListener("touchstart", down, {
                        capture: true,
                        passive: false
                    });

                    li.append(img);
                    that.searchUI.appendSuggestionLabel(li, item);

                    return li.appendTo(
                        ul.css({
                            "z-index": 35000,
                            "max-height": "200px",
                            "overflow-y": "auto"
                        })
                    );
                };
            }
            $search.data("autocomplete-init", true);
        }

        const searchInput = activity.searchWidget.idInput_custom;
        if (!searchInput || searchInput.length <= 0) {
            if (activity.searchWidget.value && activity.searchWidget.value.length > 0) {
                $search.autocomplete("search", activity.searchWidget.value);
            }
            return;
        }

        const protoblk = activity.searchWidget.protoblk;
        const paletteName = protoblk.palette.name;
        const protoName = protoblk.name;

        if (Object.prototype.hasOwnProperty.call(activity.blocks.protoBlockDict, protoName)) {
            const addedLabel = activity.searchWidget.value || protoName;
            activity.palettes.dict[paletteName].makeBlockFromSearch(
                protoblk,
                protoName,
                newBlock => {
                    activity.blocks.moveBlock(
                        newBlock,
                        100 + that.searchBlockPosition[0] - activity.blocksContainer.x,
                        that.searchBlockPosition[1] - activity.blocksContainer.y
                    );
                    that._announceBlockAdded(newBlock, addedLabel);
                }
            );

            this.searchBlockPosition[0] += STANDARDBLOCKHEIGHT;
            this.searchBlockPosition[1] += STANDARDBLOCKHEIGHT;
        } else if (this.deprecatedBlockNames.indexOf(searchInput) > -1) {
            activity.errorMsg(_("This block is deprecated."));
        } else {
            activity.errorMsg(_("Block cannot be found."));
        }

        activity.searchWidget.value = "";
        activity.update = true;
    }

    /**
     * Announces a block added from search using the same phrasing as palette adds.
     * @param {number} blockId - Newly created block ID.
     * @param {string} fallbackLabel - Readable label captured before clearing the input.
     */
    _announceBlockAdded(blockId, fallbackLabel) {
        if (typeof announceToScreenReader !== "function") return;
        const blockList = this.activity.blocks && this.activity.blocks.blockList;
        const block = blockList && blockList[blockId];
        const label =
            (block && typeof block.getAccessibleLabel === "function"
                ? block.getAccessibleLabel()
                : "") || fallbackLabel;
        if (label) {
            announceToScreenReader(_("Added %s on its own").replace(/%s/g, () => label));
        }
    }

    /**
     * Creates and positions a close button for the main search input.
     */
    _addSearchCloseButton() {
        const searchWidget = this.activity.searchWidget;
        if (!searchWidget) return;

        let closeButton = document.getElementById("searchCloseButton");

        if (!closeButton) {
            closeButton = document.createElement("button");
            closeButton.id = "searchCloseButton";
            closeButton.type = "button";
            closeButton.textContent = "×";
            closeButton.setAttribute("aria-label", _("Close search"));
            closeButton.style.cssText =
                "position:absolute;width:28px;height:28px;border:0;" +
                "border-radius:50%;background:transparent;color:inherit;" +
                "font-size:22px;line-height:28px;cursor:pointer;" +
                "z-index:2002;display:flex;align-items:center;" +
                "justify-content:center;padding:0;";

            closeButton.addEventListener("click", () => {
                this.hideSearchWidget();
            });

            document.body.appendChild(closeButton);
        }

        closeButton.style.display = "flex";
        this._positionSearchCloseButton();
    }

    /**
     * Keeps the close button aligned with the right edge of #search.
     */
    _positionSearchCloseButton() {
        const searchWidget = this.activity.searchWidget;
        const closeButton = document.getElementById("searchCloseButton");

        if (!searchWidget || !closeButton) return;
        if (typeof searchWidget.getBoundingClientRect !== "function") return;

        const rect = searchWidget.getBoundingClientRect();

        closeButton.style.left = rect.right - 36 + "px";
        closeButton.style.top = rect.top + (rect.height - 28) / 2 + "px";
    }

    /**
     * Creates (once) and positions a drag handle for the classic #search
     * input, so it can be dragged the same way helpfulSearchDiv can.
     */
    _addSearchDragHandle() {
        const activity = this.activity;
        let handle = document.getElementById("searchDragHandle");

        if (!handle) {
            handle = document.createElement("div");
            handle.id = "searchDragHandle";
            handle.style.cssText =
                "position:absolute;width:16px;height:38px;cursor:grab;z-index:2001;" +
                "display:flex;align-items:center;justify-content:center;" +
                "color:rgba(150,150,150,0.8);font-size:18px;user-select:none;";
            handle.textContent = "⠿";
            document.body.appendChild(handle);

            let dragStartX, dragStartY, dragStartLeft, dragStartTop;

            handle.addEventListener("pointerdown", e => {
                dragStartX = e.clientX;
                dragStartY = e.clientY;
                dragStartLeft = parseInt(activity.searchWidget.style.left, 10) || 0;
                dragStartTop = parseInt(activity.searchWidget.style.top, 10) || 0;
                activity.searchWidget.style.transition = "none";
                handle.setPointerCapture(e.pointerId);
                handle.style.cursor = "grabbing";
            });

            handle.addEventListener("pointermove", e => {
                if (!handle.hasPointerCapture(e.pointerId)) return;
                const newLeft = dragStartLeft + e.clientX - dragStartX;
                const newTop = dragStartTop + e.clientY - dragStartY;
                activity.searchWidget.style.left = newLeft + "px";
                activity.searchWidget.style.top = newTop + "px";
                this._positionSearchDragHandle();
                this._positionSearchCloseButton();
            });

            handle.addEventListener("pointerup", e => {
                handle.releasePointerCapture(e.pointerId);
                handle.style.cursor = "grab";
                activity.searchWidget.style.transition = "";
            });
        }

        handle.style.display = "flex";
        this._positionSearchDragHandle();
    }

    /**
     * Keeps the drag handle glued to the left edge of #search.
     */
    _positionSearchDragHandle() {
        const activity = this.activity;
        const handle = document.getElementById("searchDragHandle");
        if (!handle || !activity.searchWidget) return;
        if (typeof activity.searchWidget.getBoundingClientRect !== "function") return;
        const rect = activity.searchWidget.getBoundingClientRect();
        handle.style.left = rect.left + 4 + "px";
        handle.style.top = rect.top + (rect.height - 38) / 2 + "px";
    }

    /**
     * Hides the drag handle when the classic search widget is hidden.
     */
    _hideSearchDragHandle() {
        const handle = document.getElementById("searchDragHandle");
        if (handle) handle.style.display = "none";
    }

    /**
     * Creates the helpfulSearchDiv container and appends it to the body.
     */
    setHelpfulSearchDiv() {
        const activity = this.activity;
        if (document.getElementById("helpfulSearchDiv")) {
            document
                .getElementById("helpfulSearchDiv")
                .parentNode.removeChild(document.getElementById("helpfulSearchDiv"));
        }
        this.helpfulSearchDiv = document.createElement("div");
        this.helpfulSearchDiv.setAttribute("id", "helpfulSearchDiv");
        this.helpfulSearchDiv.style.position = "fixed";

        document.body.appendChild(this.helpfulSearchDiv);

        const closeButtonDiv = document.createElement("div");
        closeButtonDiv.style.cssText =
            "position: absolute; top: 50%; right: 10px; transform: translateY(-50%); cursor: pointer;";

        const closeButton = document.createElement("button");
        closeButton.textContent = "×";
        closeButton.id = "crossButton";
        closeButton.style.cssText =
            "background:rgba(80,80,80,0.6);border:none;border-radius:50%;width:22px;height:22px;font-size:14px;cursor:pointer;color:white;line-height:22px;text-align:center;";

        closeButtonDiv.appendChild(closeButton);

        this.helpfulSearchDiv.appendChild(closeButtonDiv);

        const dragHandle = document.createElement("div");
        dragHandle.style.cssText =
            "position:absolute;left:8px;top:50%;transform:translateY(-50%);width:16px;height:80%;cursor:grab;z-index:1002;display:flex;align-items:center;justify-content:center;color:rgba(150,150,150,0.8);font-size:18px;user-select:none;";
        dragHandle.textContent = "⠿";
        let dragStartX, dragStartY, dragStartLeft, dragStartTop;
        dragHandle.addEventListener("pointerdown", e => {
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            dragStartLeft = parseInt(this.helpfulSearchDiv.style.left, 10) || 0;
            dragStartTop = parseInt(this.helpfulSearchDiv.style.top, 10) || 0;
            dragHandle.setPointerCapture(e.pointerId);
            dragHandle.style.cursor = "grabbing";
        });
        dragHandle.addEventListener("pointermove", e => {
            if (!dragHandle.hasPointerCapture(e.pointerId)) return;
            this.helpfulSearchDiv.style.left = dragStartLeft + e.clientX - dragStartX + "px";
            this.helpfulSearchDiv.style.top = dragStartTop + e.clientY - dragStartY + "px";
        });
        dragHandle.addEventListener("pointerup", e => {
            dragHandle.releasePointerCapture(e.pointerId);
            dragHandle.style.cursor = "grab";
        });
        this.helpfulSearchDiv.appendChild(dragHandle);

        const modeButton = document.getElementById("begIconText");
        activity.addEventListener(closeButton, "click", this._hideHelpfulSearchWidget.bind(this));
        activity.addEventListener(modeButton, "click", this._hideHelpfulSearchWidget.bind(this));

        this.helpfulSearchDiv.appendChild(activity.helpfulSearchWidget);
    }

    /**
     * Positions and displays the helpfulSearchDiv on the canvas.
     */
    _displayHelpfulSearchDiv() {
        const helpfulWheelDivReset = document.getElementById("helpfulWheelDiv");
        if (helpfulWheelDivReset) helpfulWheelDivReset.style.display = "";
        this.setHelpfulSearchDiv();
        const helpfulWheelDiv = document.getElementById("helpfulWheelDiv");
        this.helpfulSearchDiv.style.left = Math.max(0, (window.innerWidth - 320) / 2) + "px";
        this.helpfulSearchDiv.style.top = "80px";

        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        this.helpfulSearchDiv.style.display = "block";
        const menuWidth = this.helpfulSearchDiv.offsetWidth;
        const menuHeight = this.helpfulSearchDiv.offsetHeight;

        if (this.helpfulSearchDiv.offsetLeft + menuWidth > windowWidth) {
            this.helpfulSearchDiv.style.left = windowWidth - menuWidth + "px";
        }
        if (this.helpfulSearchDiv.offsetTop + menuHeight > windowHeight) {
            this.helpfulSearchDiv.style.top = windowHeight - menuHeight + "px";
        }

        this.showHelpfulSearchWidget();
        this.isHelpfulSearchWidgetOn = true;
    }

    /**
     * Hides and removes the helpfulSearchDiv from the DOM.
     */
    _hideHelpfulSearchWidget() {
        this.activity.closeHelpfulWheel();
        if (this.helpfulSearchDiv && this.helpfulSearchDiv.parentNode) {
            this.helpfulSearchDiv.parentNode.removeChild(this.helpfulSearchDiv);
        }
        this.isHelpfulSearchWidgetOn = false;
        this.activity.__tick();
    }
    /**
     * Shows the helpfulSearchWidget input and triggers doHelpfulSearch.
     */
    showHelpfulSearchWidget() {
        const $j = window.jQuery;
        if ($j("#helpfulSearch")) {
            try {
                $j("#helpfulSearch").autocomplete("destroy");
                $j("#helpfulSearch").removeData("autocomplete-init");
            } catch {
                //
            }
        }
        const activity = this.activity;
        activity.helpfulSearchWidget.style.zIndex = 1001;
        activity.helpfulSearchWidget.idInput_custom = "";
        if (this.helpfulSearchDiv.style.display === "block") {
            activity.helpfulSearchWidget.value = null;
            activity.helpfulSearchWidget.style.visibility = "visible";
            activity.closeHelpfulWheel();
            this.searchBlockPosition = [100, 100];
            this.prepSearchWidget();
            const that = this;
            setTimeout(() => {
                activity.helpfulSearchWidget.focus();
                that.doHelpfulSearch();
            }, 500);
        }
    }

    /**
     * Sets up jQuery autocomplete on the helpful search input and executes a search.
     */
    doHelpfulSearch() {
        const $j = window.jQuery;
        if (this.searchSuggestions.length === 0) {
            this.prepSearchWidget();
        }

        const that = this;
        const activity = this.activity;
        const $helpfulSearch = $j("#helpfulSearch");

        if (!$helpfulSearch.data("autocomplete-init")) {
            $helpfulSearch.autocomplete({
                source: (request, response) => {
                    const term = (request.term || "").toLowerCase().trim();
                    response(
                        that.searchUI.wrapEmptySearchResults(
                            term,
                            that.filterSuggestions(term),
                            request.term
                        )
                    );
                },
                delay: 400,
                appendTo: "body",
                select: (event, ui) => {
                    event.preventDefault();
                    if (that.searchUI.isEmptySearchResult(ui.item)) {
                        return false;
                    }
                    activity.helpfulSearchWidget.value = ui.item.label;
                    activity.helpfulSearchWidget.idInput_custom = ui.item.value;
                    activity.helpfulSearchWidget.protoblk = ui.item.specialDict;
                    that.doHelpfulSearch();
                },
                focus: event => {
                    event.preventDefault();
                }
            });

            const instance = $helpfulSearch.autocomplete("instance");
            if (instance) {
                instance._renderItem = (ul, item) => {
                    if (that.searchUI.isEmptySearchResult(item)) {
                        return that.searchUI.renderEmptySearchItem($j, ul, item);
                    }
                    const li = $j("<li></li>");
                    const img = document.createElement("img");
                    img.src = item.artwork || "";
                    img.height = 20;
                    li.append(img);
                    that.searchUI.appendSuggestionLabel(li, item);
                    return li.appendTo(ul.css("z-index", 35000));
                };
            }
            $helpfulSearch.data("autocomplete-init", true);
        }

        const searchInput = activity.helpfulSearchWidget.idInput_custom;
        if (!searchInput || searchInput.length <= 0) {
            if (
                activity.helpfulSearchWidget.value &&
                activity.helpfulSearchWidget.value.length > 0
            ) {
                $helpfulSearch.autocomplete("search", activity.helpfulSearchWidget.value);
            }
            return;
        }

        const protoblk = activity.helpfulSearchWidget.protoblk;
        const paletteName = protoblk.palette.name;
        const protoName = protoblk.name;

        if (Object.prototype.hasOwnProperty.call(activity.blocks.protoBlockDict, protoName)) {
            const addedLabel = activity.helpfulSearchWidget.value || protoName;
            activity.palettes.dict[paletteName].makeBlockFromSearch(
                protoblk,
                protoName,
                newBlock => {
                    activity.blocks.moveBlock(
                        newBlock,
                        100 + that.searchBlockPosition[0] - activity.blocksContainer.x,
                        that.searchBlockPosition[1] - activity.blocksContainer.y
                    );
                    that._announceBlockAdded(newBlock, addedLabel);
                }
            );

            this.searchBlockPosition[0] += STANDARDBLOCKHEIGHT;
            this.searchBlockPosition[1] += STANDARDBLOCKHEIGHT;
        } else if (this.deprecatedBlockNames.indexOf(searchInput) > -1) {
            activity.errorMsg(_("This block is deprecated."));
        } else {
            activity.errorMsg(_("Block cannot be found."));
        }

        activity.helpfulSearchWidget.value = "";
        document.getElementById("helpfulSearchDiv").style.display = "none";
        activity.update = true;
    }
}

/**
 * Creates a SearchController and attaches it to the activity.
 * Installs delegation methods on activity so external callers
 * (palette.js, planetInterface.js) continue to work unchanged.
 * @param {object} activity - The Activity instance.
 * @param {object} [searchUI] - SearchUI that owns empty-state rendering.
 */
const setupSearchController = (activity, searchUI) => {
    activity.searchController = new SearchController(activity, searchUI || activity.searchUI);
};

if (typeof define === "function" && define.amd) {
    define(function () {
        window.setupSearchController = setupSearchController;
        window.SearchController = SearchController;
        return { setupSearchController, SearchController };
    });
} else if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupSearchController, SearchController };
}
